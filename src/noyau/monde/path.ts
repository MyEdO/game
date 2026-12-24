/** Déplacement : cases atteignables et chemins par parcours en largeur sur une grille, par l'espace de la scène au
 *  déplacement libre (`espaceDeLaScene.ts`). Le mode se tranche ici, jamais chez l'appelant. */
import { Scene, isWalkable, edgeOf, surfaceLink, climbEdgeBetween, wallIsOpen, heightAt, solSepare, tileAt } from './scene';
import { passageDeLaCase } from './passages';
import { STEP_MAX_M } from './relief';
import { hasAutoClimb, hasClimbFullSpeed } from '../../engine/traits/dispatch';
import { mouvementDeVol } from '../../engine/encumbrance';
import type { Combatant } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { DIR8_DELTA, DIR8_ORDER } from '../../geometry/dir8';
import { echelleDe, sceneMetresPerTile, type Echelle, estContinue } from '../../geometry/grid';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { chebyshev, distanceEntre, porteeEnCases } from '../../engine/grid';
import { espaceDeLaScene, memeNiveau, type CheminsLibres, type CorpsEnPlace, type MarcheDansLEspace } from './espaceDeLaScene';
import { type Corps, EN_DECA_M, footprintN, pointDeContact, rayonDuCorps } from './footprint';

export interface Pt {
  x: number;
  y: number;
  /** Couche d'empilement (cf. `Scene.layers`). Absent = base (z=0). La traversée verticale s'auto-dérive
   *  du delta de hauteur entre cases voisines (`surfaceLink`), sans escalier explicite. */
  z?: number;
}

const pz = (p: Pt) => p.z ?? 0;
const SANS_OBSTACLE: Set<string> = new Set();
/** Construit une case en omettant `z` quand il vaut 0 : une case au sol s'écrit `{x,y}`, comme sa clé
 *  sans suffixe (`tileKey`). */
export const pointDeCase = (x: number, y: number, z = 0): Pt => (z ? { x, y, z } : { x, y });
/** Clé de case. CONVENTION : z=0 omet le suffixe (« x,y ») → byte-identique aux ensembles `blocked`
 *  2D que bâtissent les appelants (occupied(), héros au sol) ; z>0 → « x,y,z » distinct. Une seule
 *  fonction de clé partout (pas de double schéma). */
const key = (x: number, y: number, z = 0) => (z ? `${x},${y},${z}` : `${x},${y}`);
/** SOURCE UNIQUE de la convention de clé de case (interne = `key`) — réexportée pour les bâtisseurs
 *  d'ensembles `blocked` côté combat (`occupied`/`cannotStopOn`), qui doivent suivre EXACTEMENT ce
 *  schéma (z=0 → « x,y », z>0 → « x,y,z ») pour rester comparables au `footFits` du BFS. */
export { key as tileKey };
/** Réciproque de `tileKey` : « x,y » → `{x,y}`, « x,y,z » → `{x,y,z}` (même convention que `pt`). */
export const tileFromKey = (k: string): Pt => {
  const [x, y, z = 0] = k.split(',').map(Number);
  return pointDeCase(x, y, z);
};
/** 4-cardinaux — SAUTS en ligne droite (Saut LDB 15 : on franchit un gouffre tout droit). */
const CARDINALS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** 8-voisins — DÉPLACEMENT à pied. La diagonale est RAW-légale (LDB 15 « Déplacement » l.10-16 : la grille
 *  optionnelle « compte les cases », aucune règle de diagonale) et coûte 1 pas (Chebyshev), cohérent avec
 *  `chebyshev()` (portée de combat). Garde anti coupe-de-coin dans `neighborsOf`. SOURCE UNIQUE de
 *  connectivité : explo + clic + POV + combat + IA (aucune divergence). */
const NEIGHBORS = [
  ...CARDINALS,
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** Arêtes BARRIÈRES prébâties pour le BFS : clé « x,y,side,z » (même canonique que `wallBetween`).
 *  Réutilise `wallIsOpen` (SOURCE UNIQUE porte OU structure, `scene.ts`) — une porte reste une porte
 *  quel que soit son matériau : `door: true` suit son état RUNTIME (`doorIsOpen`) même si elle porte
 *  une structure intacte (la structure n'AJOUTE que la destructibilité, elle ne retire jamais la
 *  nature de porte). Une arête SANS `door` portant une structure reste barrière tant qu'elle n'est
 *  pas ABATTUE (`structureIsDown` — mur/rempart destructible). */
function wallEdgesUncached(scene: Scene): Set<string> {
  const s = new Set<string>();
  for (const w of scene.walls ?? []) {
    const open = wallIsOpen(scene, w);
    if (!open) s.add(`${w.x},${w.y},${w.side},${w.z ?? 0}`);
  }
  return s;
}
/** Mémoïsé par IDENTITÉ de `scene` (`memoByRef`) — keyé sur `scene`, PAS `scene.walls` : dépend aussi
 *  de `scene.flags` (`wallIsOpen`/`structureIsDown`), donc ouvrir une porte (nouvelle réf `scene`,
 *  jamais de mutation en place) doit invalider le cache — une clé sur `scene.walls` seul le raterait. */
const wallEdges = memoByRef(wallEdgesUncached);
/** Un mur sépare-t-il (ax,ay) de (bx,by) au même étage ? (cardinal seulement.) */
function walled(edges: Set<string>, ax: number, ay: number, bx: number, by: number, z: number): boolean {
  if (!edges.size) return false;
  const e = edgeOf(ax, ay, bx, by);
  return e ? edges.has(`${e.x},${e.y},${e.side},${z}`) : false;
}

/** Un plancher sépare-t-il les cases `a` et `b` : `solSepare` de la plus basse, à la hauteur de la plus haute. */
function solEntre(scene: Scene, a: Pt, b: Pt, cat: Catalogue): boolean {
  const ha = heightAt(scene, a.x, a.y, pz(a)), hb = heightAt(scene, b.x, b.y, pz(b));
  return ha <= hb ? solSepare(scene, a, hb, cat) : solSepare(scene, b, ha, cat);
}

/** Capacités de TRAVERSÉE du mover consommées par le BFS, au-delà du pas normal (petit objet dérivé
 *  UNE fois par l'appelant — jamais le `Combatant` entier). Grimpant (LDB 85 l.160-162) aujourd'hui
 *  (`climb`/`climbFullSpeed`) ; conçu pour accueillir plus tard Fouissement (autre flag, un autre
 *  prédicat géométrique que `climbEdgeBetween`) — SANS l'implémenter ici. */
export interface TraverseCapability {
  /** Une arête `WallSeg.climb` devient traversable (mur ET falaise `surfaceLink` bypassés). */
  climb?: boolean;
  /** Coût de la traversée = pas NORMAL (1 case), pas la ½ vitesse du Talent Grimpeur joueur
   *  (LDB 15 l.55). Sans ce flag, la traversée n'est PAS activée ici (coût variable non représentable dans ce
   *  BFS à pas uniforme — aucune capacité actuelle ne combine `climb` sans `climbFullSpeed`). */
  climbFullSpeed?: boolean;
}

/** Voisins MARCHABLES d'une case : pour chacune des 8 cases adjacentes, la/les couche(s) où elle forme
 *  une SURFACE réelle reliée à pied — `surfaceLink` flat/ramp (|Δhauteur| ≤ STEP_MAX), une arête murée
 *  à la couche la PLUS HAUTE du pas coupant le passage. C'est l'auto-connexion du relief : un même
 *  pas peut changer de couche là où une rampe rejoint un tablier (hauteurs coïncidentes), sans
 *  escalier explicite. Une falaise (Δhauteur > STEP_MAX) n'est PAS un voisin à pied (chute/Escalade),
 *  SAUF une arête `WallSeg.climb` que `traverse` (Grimpant) autorise à franchir au pas normal. Un plancher
 *  entre les deux cases (`solEntre`) coupe le pas, hors arête d'escalade. */
function neighborsOfUncached(scene: Scene, p: Pt, edges: Set<string>, cat: Catalogue, swim?: ReadonlySet<string>, traverse?: TraverseCapability): Pt[] {
  const z = pz(p);
  const out: Pt[] = [];
  for (const [dx, dy] of NEIGHBORS) {
    const nx = p.x + dx, ny = p.y + dy;
    for (const layer of scene.layers) {
      const nz = layer.z;
      if (!isWalkable(scene, nx, ny, nz, swim, cat)) continue; // pas de surface réelle sur cette couche ici
      // Les DEUX COUCHES qu'engage ce pas — départ `z` et arrivée `nz` — et elles seules : cet ensemble,
      // où `flankOn` cherche le flanc d'une diagonale, est le même quel que soit le SENS de parcours
      // (l'aller {z,nz} et le retour {nz,z} sont le même ensemble) ⇒ flanc symétrique par construction.
      const layersOfStep: number[] = nz === z ? [z] : [z, nz];
      /** Un mur n'arrête le pas qu'à la HAUTEUR où on le franchit : l'arête qui borne la couche la PLUS
       *  HAUTE du pas. Celle de la couche du dessous passe SOUS les pieds — une rampe qui atteint la cote
       *  de l'étage enjambe la cloison du rez qu'elle survole, comme une passerelle enjambe un mur de
       *  cour. Le `max` est symétrique : monter et descendre voient la même arête. */
      const barred = (ax: number, ay: number, bx: number, by: number) =>
        walled(edges, ax, ay, bx, by, Math.max(z, nz));
      // Pas DIAGONAL : garde anti coupe-de-coin — les DEUX chemins en L (p→A→D et p→B→D) doivent être
      // ouverts : case flanquante marchable, et les deux arêtes du L (départ→flanc, flanc→cible) non
      // barrées. Un flanc de diagonale INTER-COUCHES n'a pas d'étage propre (le sommet d'une rampe jouxte
      // des cases qui n'existent QUE sur la couche basse) : il est donc cherché sur l'UNION des deux
      // couches du pas — le flanc compte s'il forme une surface réelle sur l'une OU l'autre.
      if (dx !== 0 && dy !== 0) {
        const flankOn = (x: number, y: number) => layersOfStep.some((lz) => isWalkable(scene, x, y, lz, swim, cat));
        const okA = flankOn(p.x + dx, p.y) && !barred(p.x, p.y, p.x + dx, p.y) && !barred(p.x + dx, p.y, nx, ny);
        const okB = flankOn(p.x, p.y + dy) && !barred(p.x, p.y, p.x, p.y + dy) && !barred(p.x, p.y + dy, nx, ny);
        if (!okA || !okB) continue; // saute cette couche seulement (pas toutes)
      }
      const wallBlocked = barred(p.x, p.y, nx, ny);
      const climbed = traverse?.climb && traverse?.climbFullSpeed
        ? climbEdgeBetween(scene, { x: p.x, y: p.y, z }, { x: nx, y: ny, z: nz }, cat)
        : undefined;
      if (climbed) { out.push(pointDeCase(nx, ny, nz)); continue; } // Grimpant : mur ET falaise bypassés, coût normal
      if (wallBlocked || solEntre(scene, p, { x: nx, y: ny, z: nz }, cat)) continue;
      const link = surfaceLink(scene, p, { x: nx, y: ny, z: nz });
      if (link && link.grade !== 'cliff') out.push(pointDeCase(nx, ny, nz));
    }
  }
  return out;
}

/** Voisins retenus de `neighborsOfUncached`, sous les arêtes `wallEdges(scene)` : par identité de la scène (`memoByRef`)
 *  et du catalogue, par CONTENU de la capacité de traversée (`swim` trié, drapeaux de `traverse`), puis par case. */
const voisinsRetenus = memoByRef((_scene: Scene) => memoParIdentite((_cat: Catalogue) => new Map<string, Map<string, readonly Pt[]>>()));
function neighborsOf(scene: Scene, p: Pt, cat: Catalogue, swim?: ReadonlySet<string>, traverse?: TraverseCapability): readonly Pt[] {
  const capacite = `${swim ? [...swim].sort().join(',') : '-'}|${traverse?.climb ? 1 : 0}${traverse?.climbFullSpeed ? 1 : 0}`;
  const parCapacite = voisinsRetenus(scene)(cat);
  let parCase = parCapacite.get(capacite);
  if (!parCase) parCapacite.set(capacite, (parCase = new Map()));
  const k = key(p.x, p.y, pz(p));
  let voisins = parCase.get(k);
  if (!voisins) parCase.set(k, (voisins = neighborsOfUncached(scene, p, wallEdges(scene), cat, swim, traverse)));
  return voisins;
}

/** Voisins 8-connexes MARCHABLES d'une case (toutes couches reliées à pied : surface `flat`/`ramp`,
 *  arête non murée) — wrapper PUBLIC de `neighborsOf`, valeur partagée. SOURCE
 *  UNIQUE de connectivité réutilisée par le pas clavier d'exploration (`exploreStepDest`) : strictement
 *  la même que celle du BFS (`pathTo`), zéro ambiguïté de z. */
export function walkNeighbors(scene: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus()): readonly Pt[] {
  return neighborsOf(scene, p, cat);
}

/** Le rayon (m) du mobile sous `env`, celui d'un homme par défaut. */
const rayonDuMobile = (scene: Scene, { rayonM }: Pick<MoveEnv, 'rayonM'>, cat: Catalogue): number => rayonM ?? rayonDuCorps({}, sceneMetresPerTile(scene), cat);

/** La marche du mobile sous `env` sur une scène au déplacement libre. */
const marcheLibre = (scene: Scene, env: Pick<MoveEnv, 'rayonM'>, cat: Catalogue): MarcheDansLEspace =>
  espaceDeLaScene(scene, cat).pour(rayonDuMobile(scene, env, cat));

/** Le point à `distance` unités de `p` dans la direction (`dx`, `dy`). */
const aDistance = (p: Pt, dx: number, dy: number, distance: number): Pt => {
  const l = Math.hypot(dx, dy);
  return { x: p.x + dx * distance / l, y: p.y + dy * distance / l };
};

/** Les pas d'une unité ouverts autour de `p`, au plus un par cap : ses voisines à pied (`walkNeighbors`), au déplacement
 *  libre les points où un homme va droit. */
export function pasAutour(scene: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus()): readonly Pt[] {
  if (scene.deplacement !== 'libre') return walkNeighbors(scene, p, cat);
  const marche = marcheLibre(scene, {}, cat);
  return DIR8_ORDER.flatMap((cap) => marche.trajet(p, aDistance(p, DIR8_DELTA[cap].gx, DIR8_DELTA[cap].gy, 1)) ?? []);
}

/** Va-t-on de `de` à `vers` d'un seul pas de marche : une voisine à pied (`walkNeighbors`), au déplacement libre un trajet
 *  droit ou une vis ? */
export function dUnPas(scene: Scene, de: Pt, vers: Pt, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (scene.deplacement !== 'libre') return walkNeighbors(scene, de, cat).some((n) => n.x === vers.x && n.y === vers.y && pz(n) === pz(vers));
  const marche = marcheLibre(scene, {}, cat), bout = marche.trajet(de, vers);
  return (!!bout && memeNiveau(scene, bout, vers, cat)) || marche.cheminsDepuis(de).vers(vers)?.length === 2;
}

/** La case `p` est un espace clos : son terrain est un passage (`terrains.json › passage`, LSS 38 l.17, l.27), ou ses
 *  voisines fermées (`pasAutour`) atteignent le seuil maison `espace-clos-seuil`. Lu pour l'attaquant (`attackEnv`), pour le pareur (`defenseEnv`) et pour l'Encerclé (`estEncerclee`). LDB 14 l.74 ;
 *  CRB 036 l.168, l.195 */
export function estUnEspaceClos(scene: Scene, p: Pt, cat: Catalogue): boolean {
  return passageDeLaCase(scene, p, cat) !== undefined
    || DIR8_ORDER.length - pasAutour(scene, p, cat).length >= regle('espace-clos-seuil', cat);
}

/** Étiquetage des COMPOSANTES CONNEXES marchables d'une scène : chaque case marchable reçoit le numéro
 *  du bloc de cases qu'on peut parcourir à pied depuis elle (`walkNeighbors` — la SOURCE UNIQUE de
 *  connectivité ; l'arête marchable est symétrique par construction, cf. `neighborsOf`). Répond en O(1)
 *  à « existe-t-il un chemin de A à B ? » quand l'environnement de traversée est nu (aucune case
 *  bloquée, empreinte 1×1, ni saut ni nage ni escalade) : même étiquette = même composante. Le mémo
 *  (`walkComponentsOf`) dépend de l'identité de la scène et du catalogue des terrains et des décors. */
function walkComponentsUncached(scene: Scene, cat: Catalogue): Map<string, number> {
  const label = new Map<string, number>();
  const { w, h } = scene.dimensions;
  let nextId = 0;
  for (const layer of scene.layers) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = key(x, y, layer.z);
      if (label.has(k) || !isWalkable(scene, x, y, layer.z, undefined, cat)) continue;
      const id = nextId++;
      label.set(k, id);
      const queue: Pt[] = [pointDeCase(x, y, layer.z)];
      for (let i = 0; i < queue.length; i++) {
        for (const n of walkNeighbors(scene, queue[i], cat)) {
          const nk = key(n.x, n.y, pz(n));
          if (label.has(nk)) continue;
          label.set(nk, id);
          queue.push(n);
        }
      }
    }
  }
  return label;
}
const composantesRetenues = memoByRefDeps<Scene, Map<string, number>>();
const walkComponentsOf = (scene: Scene, cat: Catalogue) => composantesRetenues(scene, [cat], () => walkComponentsUncached(scene, cat));

/** Numéro de composante marchable de la case (`walkComponentsUncached`), ou `null` si elle n'est pas
 *  marchable. Deux cases de même numéro sont reliées à pied, deux numéros distincts ne le sont pas. */
export function walkComponentAt(scene: Scene, x: number, y: number, z = 0, cat: Catalogue = catalogueDuProcessus()): number | null {
  return walkComponentsOf(scene, cat).get(key(x, y, z)) ?? null;
}

/** Composantes marchables ATTEINTES depuis `from` : la sienne s'il est marchable, sinon celles de ses
 *  voisins immédiats — exactement les cases d'où une exploration à pied serait partie (un départ non
 *  marchable, jeton posé sur un obstacle, n'annule pas ses voisins). SOURCE UNIQUE du verdict
 *  « joignable depuis `from` » : `walkComponentAt(p) ∈ walkComponentsFrom(from)`. */
export function walkComponentsFrom(scene: Scene, from: Pt, cat: Catalogue = catalogueDuProcessus()): Set<number> {
  const z = pz(from);
  const own = walkComponentAt(scene, from.x, from.y, z, cat);
  if (own !== null) return new Set([own]);
  const out = new Set<number>();
  for (const n of walkNeighbors(scene, pointDeCase(from.x, from.y, z), cat)) {
    const id = walkComponentAt(scene, n.x, n.y, pz(n), cat);
    if (id !== null) out.add(id);
  }
  return out;
}

/** Cases atteignables À PIED depuis `from`, sans borne de portée — l'ÉNUMÉRATION de `walkComponentsFrom`
 *  (là où le prédicat suffit, l'appeler lui, pas ceci : il répond en O(1) sans parcourir la carte).
 *  `from` en fait toujours partie, comme un chemin de longueur nulle, même s'il n'est pas marchable. */
export function walkReachableFrom(scene: Scene, from: Pt, cat: Catalogue = catalogueDuProcessus()): Pt[] {
  const z = pz(from);
  const ids = walkComponentsFrom(scene, from, cat);
  const out: Pt[] = [pointDeCase(from.x, from.y, z)];
  const startKey = key(from.x, from.y, z);
  for (const [k, id] of walkComponentsOf(scene, cat)) {
    if (!ids.has(id) || k === startKey) continue;
    out.push(tileFromKey(k));
  }
  return out;
}

/** Un pas `dx,dy` de l'empreinte `foot` ancrée en `p` traverse-t-il un mur ? */
const pasMure = (edges: Set<string>, p: Pt, dx: number, dy: number, foot: number): boolean =>
  Array.from({ length: foot }, (_, o) => ({
    x: p.x + (dx > 0 ? foot - 1 : dx < 0 ? 0 : o),
    y: p.y + (dy > 0 ? foot - 1 : dy < 0 ? 0 : o),
  })).some(({ x, y }) => walled(edges, x, y, x + dx, y + dy, pz(p)));

/** Sauts : atterrissages possibles en franchissant un GOUFFRE — des cases où l'empreinte ne tient pas au même étage, en
 *  ligne droite — jusqu'à `jump` cases de distance. Une case intermédiaire où elle tient interrompt (on s'y poserait au
 *  lieu de sauter par-dessus), comme un mur en travers. Les sauts retournés sont DÉJÀ validés (atterrissage praticable et
 *  libre, à la hauteur du décollage à un pas près, `STEP_MAX_M`) ; `jump<2` = aucun saut (un pas d'1 case n'est jamais un
 *  saut). La portée sans Test et le Test se décident à `planJump` — ici on ne fait que l'atteignabilité géométrique.
 *  LDB 15 l.76 ; CRB 032 l.39 */
function jumpNeighbors(scene: Scene, p: Pt, env: MoveEnv, edges: Set<string>, cat: Catalogue): Pt[] {
  const { jump = 0, foot = 1 } = env;
  if (jump < 2) return [];
  const z = pz(p);
  const out: Pt[] = [], sansObstacle = { ...env, blocked: SANS_OBSTACLE };
  for (const [dx, dy] of CARDINALS) {
    for (let d = 1; d <= jump; d++) {
      const avant = { x: p.x + dx * (d - 1), y: p.y + dy * (d - 1), z };
      if (pasMure(edges, avant, dx, dy, foot)) break;
      const x = p.x + dx * d, y = p.y + dy * d;
      if (!footFits(scene, x, y, z, sansObstacle, cat)) continue;
      if (d > 1 && footFits(scene, x, y, z, env, cat) && Math.abs(heightAt(scene, x, y, z) - heightAt(scene, p.x, p.y, z)) <= STEP_MAX_M) out.push(pointDeCase(x, y, z));
      break;
    }
  }
  return out;
}

/** Les atterrissages de SAUT depuis `depart` (`jumpNeighbors`), sous les mêmes contraintes que `pathTo` : la garde
 *  d'un saut demandé hors du pathfinder (`marcheDuGroupe.sauter`, `noyau/saut.ts`). Aucun au déplacement libre. */
export function atterrissagesDeSaut(scene: Scene, depart: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Pt[] {
  if (scene.deplacement === 'libre') return [];
  return jumpNeighbors(scene, depart, env, wallEdges(scene), cat);
}

/**
 * L'empreinte N×N ancrée en (x, y, z) (coin NO) tient-elle ? Toutes ses tuiles (au même étage)
 * doivent être walkable (terrain/bâtiment), non bloquées et admettre le mover (`terrainsFermes`). Pour `foot=1`, vérifie juste la tuile.
 * Permet à une grande créature de NE PAS se faufiler dans un couloir d'1 tuile (LDB 15 l.12).
 */
export function footFits(scene: Scene, x: number, y: number, z: number, env: MoveEnv, cat: Catalogue): boolean {
  const { blocked, foot = 1, swim } = env;
  for (let dy = 0; dy < foot; dy++)
    for (let dx = 0; dx < foot; dx++) {
      if (!isWalkable(scene, x + dx, y + dy, z, swim, cat) || blocked.has(key(x + dx, y + dy, z)) || !admisSurLaCase(scene, x + dx, y + dy, z, env, cat)) return false;
    }
  return true;
}

/** Le terrain de la case admet-il le mover de `env` (`terrainsFermes`) ? */
const admisSurLaCase = (scene: Scene, x: number, y: number, z: number, env: MoveEnv, cat: Catalogue): boolean =>
  !env.terrainsFermes?.has(tileAt(scene, x, y, z, cat));

/** Ce qui arrête le pas forcé (poussée, traction) `sens` d'une empreinte de côté `foot` ancrée en `p` : un `obstacle` (une de
 *  ses cases infranchissable, ou qu'un mur ou un plancher sépare de la sienne, ou dont le terrain n'admet pas le mover ; en diagonale, un mur sur l'un des deux
 *  chemins en L), sinon un `occupant`, sinon `null`. LDB 15 l.12 */
function arretDuPasForce(scene: Scene, p: Pt, sens: { gx: number; gy: number }, env: MoveEnv, cat: Catalogue): 'obstacle' | 'occupant' | null {
  const { blocked, foot = 1 } = env;
  const z = pz(p);
  const edges = wallEdges(scene);
  const mure = (x: number, y: number) => [[x + sens.gx, y], [x, y + sens.gy]].some(([fx, fy]) =>
    walled(edges, x, y, fx, fy, z) || walled(edges, fx, fy, x + sens.gx, y + sens.gy, z));
  let occupe = false;
  for (let dy = 0; dy < foot; dy++)
    for (let dx = 0; dx < foot; dx++) {
      const x = p.x + dx, y = p.y + dy, nx = x + sens.gx, ny = y + sens.gy;
      if (!isWalkable(scene, nx, ny, z, undefined, cat) || !admisSurLaCase(scene, nx, ny, z, env, cat) || mure(x, y) || solEntre(scene, { x, y, z }, { x: nx, y: ny, z }, cat)) return 'obstacle';
      occupe ||= blocked.has(key(nx, ny, z));
    }
  return occupe ? 'occupant' : null;
}

/**
 * Contraintes de déplacement d'un mover sur la grille. Objet UNIQUE passé en dernier argument à
 * toutes les fonctions de portée/chemin — chacune lit le sous-ensemble pertinent, les champs inertes
 * sont ignorés. Côté combat, assemblé en UN point par `moveEnv` (combatGeometry).
 *
 * - `blocked` : cases infranchissables (TRANSIT) — TOUTES les fonctions.
 * - `foot`    : côté d'empreinte N×N (défaut 1) — portée + `pathTo`.
 * - `noStop`  : « soft-block », cases TRAVERSABLES mais interdites à l'ARRÊT (on les franchit pendant
 *               le BFS, mais elles sont retirées des destinations) — portée seulement. Sert à passer à
 *               travers une créature plus petite sans finir sur sa case (LDB 85 l.373-374 vs « on ne
 *               finit jamais sur la case d'une autre créature »).
 * - `jump`    : portée de Saut (défaut 0) — `pathTo` seulement. LDB 15 l.76 ; CRB 032 l.39
 * - `sautPermis` : le saut `de` → `vers` se joue-t-il (`planJump` lui trouve une réception) — `pathTo` seulement.
 * - `swim`    : terrains d'ÉLECTION du mover (op `offTerrainMod` — `eau` pour Aquatique/Amphibie/Créature
 *               marine) qu'il TRAVERSE bien que `walkable:false` (RAW « pleine vitesse dans l'eau ») —
 *               toutes les fonctions de mouvement PROPRE (reachable/fly/pathTo) ; absent = terrain nu.
 *               Assemblé par `moveEnv` via `requiredTerrains(mover)`.
 * - `terrainsFermes` : terrains à `passage` où le mover ne tient pas dans sa posture (`terrainsFermesA`,
 *               `passages.ts`) — toutes les fonctions. LSS 38 l.15, l.25
 * - `traverse`: capacités de TRAVERSÉE (`TraverseCapability` — Grimpant) — `reachable`/`pathTo` seulement.
 *               Assemblée par `moveEnv` via `climbTraverseFor(mover.traits)`.
 * - `corps`, `corpsTraverses`, `rayonM` : au déplacement libre, ce que `blocked`, `noStop` et `foot` disent en cases : les
 *               corps qu'on contourne, ceux qu'on traverse sans s'y arrêter, et le rayon (m) du mover ; `corpsEcartes` :
 *               ceux qu'il dégage en arrivant (`displaceSmaller`).
 */
export interface MoveEnv {
  blocked: Set<string>;
  foot?: number;
  noStop?: Set<string>;
  jump?: number;
  sautPermis?: (de: Pt, vers: Pt) => boolean;
  swim?: ReadonlySet<string>;
  terrainsFermes?: ReadonlySet<string>;
  traverse?: TraverseCapability;
  corps?: readonly CorpsEnPlace[];
  corpsTraverses?: readonly CorpsEnPlace[];
  corpsEcartes?: readonly CorpsEnPlace[];
  rayonM?: number;
}

/** `TraverseCapability` d'un mover, dérivée UNE fois de ses traits (Grimpant) — SOURCE UNIQUE consommée
 *  par `moveEnv`. undefined = aucune capacité de traversée (le sol nu byte-identique à l'ancien `MoveEnv`). */
export function climbTraverseFor(traits: Combatant['traits'], cat: Catalogue = catalogueDuProcessus()): TraverseCapability | undefined {
  return hasAutoClimb(traits, cat) ? { climb: true, climbFullSpeed: hasClimbFullSpeed(traits, cat) } : undefined;
}

/** L'atteinte d'un corps au déplacement libre, dans un budget de `range` unités : `get` et `has` répondent pour tout point
 *  (`tileKey`), l'énumération rend ses positions utiles. `fuiDevant` : l'adversaire dont elle ne rapproche pas
 *  (`fleeReachable`). */
export class PorteeLibre extends Map<string, number> {
  constructor(private readonly coutDe: (p: Pt) => number | undefined, utiles: Iterable<Pt>, readonly range: number, readonly fuiDevant?: Pt) {
    super();
    for (const p of utiles) {
      const cout = coutDe(p);
      if (cout !== undefined) this.set(key(p.x, p.y, pz(p)), cout);
    }
  }
  override get(k: string): number | undefined { return super.get(k) ?? this.coutDe(tileFromKey(k)); }
  override has(k: string): boolean { return this.get(k) !== undefined; }
  /** Celle des seuls points que `garde` retient. */
  filtree(garde: (k: string) => boolean, fuiDevant?: Pt): PorteeLibre {
    return new PorteeLibre((p) => (garde(key(p.x, p.y, pz(p))) ? this.get(key(p.x, p.y, pz(p))) : undefined), [...this.keys()].map(tileFromKey), this.range, fuiDevant);
  }
}

/** `portee` réduite aux points que `garde` retient : ses entrées filtrées, et sa condition au déplacement libre
 *  (`PorteeLibre`). */
export const porteeFiltree = (portee: ReadonlyMap<string, number>, garde: (k: string) => boolean): Map<string, number> =>
  portee instanceof PorteeLibre ? portee.filtree(garde) : new Map([...portee].filter(([k]) => garde(k)));

/** Les atteintes et les routes d'un même `env`, que les énumérations d'une décision de l'IA redemandent. */
const marchesRetenues = memoByRef((_scene: Scene) => memoParIdentite((_cat: Catalogue) =>
  memoParIdentite((_env: MoveEnv) => ({ portees: new Map<string, PorteeLibre>(), routes: new Map<string, DistancesDeMarche>() }))));

/** Les corps sur lesquels un mobile sous `env` ne s'arrête pas. */
const corpsInterdits = ({ corps = [], corpsTraverses = [] }: MoveEnv): CorpsEnPlace[] => [...corps, ...corpsTraverses];
/** Tous les corps que porte `env`. */
const tousLesCorps = (env: MoveEnv): CorpsEnPlace[] => [...corpsInterdits(env), ...env.corpsEcartes ?? []];

/** Les caps d'où se cherchent les positions utiles d'une atteinte. */
const RAYONNEMENT = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * Math.PI / 8), y: Math.sin(i * Math.PI / 8) }));

/** Les points au contact de `cible` (`pointDeContact`) autour d'elle et du côté de `depart`, puis de face pour qui y vient
 *  au plus court par `chemins`. */
export function abordsDuCorps(scene: Scene, cible: CorpsEnPlace, rayonM: number, chemins: CheminsLibres, cat: Catalogue): { p: Pt; cout: number }[] {
  const abord = (vers: Pt) => {
    const p = pointDeContact(scene, cible, rayonM, vers, cat), cout = p && chemins.cout(p);
    return p && cout !== null ? [{ p, cout }] : [];
  };
  const autour = [...RAYONNEMENT.map((d) => ({ x: cible.p.x + d.x, y: cible.p.y + d.y })), chemins.depart].flatMap(abord);
  if (!autour.length) return [];
  const auPlusCourt = chemins.vers(autour.reduce((a, b) => (b.cout < a.cout ? b : a)).p), coude = auPlusCourt?.[auPlusCourt.length - 2];
  return coude ? [...autour, ...abord(coude)] : autour;
}

/** L'atteinte à pied au déplacement libre : ses positions utiles sont les coins et passages du bâti, le contact de chaque
 *  corps et le bout de chaque chemin au budget. */
function porteeAPied(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue): PorteeLibre {
  const mpt = sceneMetresPerTile(scene), marche = marcheLibre(scene, env, cat), corps = tousLesCorps(env);
  const chemins = marche.cheminsDepuis(start, { corps: env.corps, budget: range * mpt });
  const limite = range - porteeEnCases(EN_DECA_M, echelleDe(scene)), depart = key(start.x, start.y, pz(start));
  const auBout = (p: Pt, d: { x: number; y: number }, reste: number): Pt[] => {
    const bout = reste > 0 && (d.x || d.y) ? marche.trajet(p, aDistance(p, d.x, d.y, reste)) : null;
    return bout ? [bout] : [];
  };
  function* utiles(): Iterable<Pt> {
    yield start;
    for (const { p, cout, de } of chemins.portee()) if (de) {
      yield p;
      yield* auBout(p, { x: p.x - de.x, y: p.y - de.y }, limite - porteeEnCases(cout, echelleDe(scene)));
    }
    for (const d of RAYONNEMENT) for (let part = 1; part > 0.1; part /= 2) yield* auBout(start, d, limite * part);
    for (const c of corps) for (const { p } of abordsDuCorps(scene, c, rayonDuMobile(scene, env, cat), chemins, cat)) yield p;
  }
  return new PorteeLibre((p) => {
    if (key(p.x, p.y, pz(p)) === depart) return 0;
    if (env.corpsTraverses?.length && !marche.tient(p, env.corpsTraverses)) return undefined;
    const cout = chemins.cout(p);
    return cout === null ? undefined : porteeEnCases(cout, echelleDe(scene));
  }, utiles(), range);
}

/**
 * Cases atteignables depuis `start` en au plus `range` pas, en évitant les
 * cases occupées par `env.blocked`. Retourne une map clé→distance.
 */
export function reachable(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  if (scene.deplacement === 'libre') {
    const { portees } = marchesRetenues(scene)(cat)(env), cle = `${key(start.x, start.y, pz(start))}|${range}`;
    return portees.get(cle) ?? portees.set(cle, porteeAPied(scene, start, range, env, cat)).get(cle)!;
  }
  const dist = new Map<string, number>();
  const sz = pz(start);
  dist.set(key(start.x, start.y, sz), 0);
  let frontier: Pt[] = [{ x: start.x, y: start.y, z: sz }];
  for (let step = 0; step < range && frontier.length; step++) {
    const next: Pt[] = [];
    for (const p of frontier) for (const [k, n] of pasDeMarche(scene, p, env, dist, cat)) {
      dist.set(k, step + 1);
      next.push(n); // franchie pour l'expansion même si interdite à l'arrêt (`noStop`)
    }
    frontier = next;
  }
  if (env.noStop?.size) for (const k of env.noStop) dist.delete(k); // traversées, jamais des destinations
  return dist;
}

/** Le PAS commun des marches (`reachable`, `distancesDeMarcheVers`) : les voisins de `p` (`neighborsOf`) absents de
 *  `vus` où l'empreinte entière du mover tient (`footFits`, LDB 15 l.12), avec leur clé. */
function pasDeMarche(scene: Scene, p: Pt, env: MoveEnv, vus: ReadonlyMap<string, number>, cat: Catalogue): [string, Pt][] {
  const { swim, traverse } = env;
  const out: [string, Pt][] = [];
  for (const n of neighborsOf(scene, p, cat, swim, traverse)) {
    const k = key(n.x, n.y, pz(n));
    if (!vus.has(k) && footFits(scene, n.x, n.y, pz(n), env, cat)) out.push([k, n]);
  }
  return out;
}

/** Distances de marche jusqu'au plus proche des `buts`, sous `env` : `vers(clé)`, ou undefined hors de portée. */
export interface DistancesDeMarche {
  vers(k: string): number | undefined;
}

/** `distancesDeMarcheVers` au déplacement libre : un trajet se fait dans les deux sens, plus ce qui reste à faire du but
 *  (`distance`). */
function distancesLibresVers(scene: Scene, buts: readonly (Pt & { distance?: number })[], env: MoveEnv, cat: Catalogue): DistancesDeMarche {
  const { routes } = marchesRetenues(scene)(cat)(env), cle = buts.map((b) => `${key(b.x, b.y, pz(b))}+${b.distance ?? 0}`).join('|'), deja = routes.get(cle);
  if (deja) return deja;
  const marche = marcheLibre(scene, env, cat), corps = corpsInterdits(env), connues = new Map<string, number | undefined>();
  const atteints = buts.filter((b) => marche.tient(b, corps));
  const parReste = [...new Set(atteints.map((b) => b.distance ?? 0))].map((reste) =>
    ({ reste, metres: marche.metresVers(atteints.filter((b) => (b.distance ?? 0) === reste), env.corps) }));
  const route: DistancesDeMarche = {
    vers(k) {
      if (!connues.has(k)) {
        const depuis = tileFromKey(k);
        const couts = parReste.flatMap(({ reste, metres }) => { const cout = metres(depuis); return cout === null ? [] : [reste + porteeEnCases(cout, echelleDe(scene))]; });
        connues.set(k, couts.length ? Math.min(...couts) : undefined);
      }
      return connues.get(k);
    },
  };
  routes.set(cle, route);
  return route;
}

/** Les places d'où un corps `mobile` prendrait `cible` à sa `portee` de mêlée, que l'appelant juge : toute case de chaque
 *  couche autour d'elle ; au déplacement libre, seize points autour d'elle (`pointDeContact`). LDB 62 l.163-164 */
export function placesAPortee(scene: Scene, mobile: Pick<Combatant, 'size' | 'footprint'>, cible: Corps, portee: number, cat: Catalogue = catalogueDuProcessus()): Pt[] {
  const t = cible.pos;
  if (scene.deplacement === 'libre') {
    const mpt = sceneMetresPerTile(scene), corps = { p: t, rayonM: rayonDuCorps(cible, mpt, cat) }, rayonM = rayonDuCorps(mobile, mpt, cat);
    return RAYONNEMENT.flatMap((d) => pointDeContact(scene, corps, rayonM, { x: t.x + d.x, y: t.y + d.y }, cat, portee) ?? []);
  }
  const de = portee + footprintN(mobile, cat) - 1, a = footprintN(cible, cat) - 1 + portee, places: Pt[] = [];
  for (const { z } of scene.layers) for (let y = t.y - de; y <= t.y + a; y++) for (let x = t.x - de; x <= t.x + a; x++) places.push(pointDeCase(x, y, z));
  return places;
}

/** Ce qu'il reste à un tireur ou un lanceur pour approcher `cible` : l'écart en ligne droite sur une grille ; au
 *  déplacement libre, la route de marche jusqu'aux `places` de son contact, la ligne droite faute de route. */
export function distancesDeTirVers(scene: Scene, cible: Pt, places: () => Pt[], env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): DistancesDeMarche {
  const droite = (k: string): number => manhattan(tileFromKey(k), cible, echelleDe(scene));
  if (scene.deplacement !== 'libre') return { vers: droite };
  const route = distancesLibresVers(scene, places(), env, cat);
  return { vers: (k) => route.vers(k) ?? droite(k) };
}

/** Une approche qui laisse `reste` à fermer vaut-elle son pas, depuis un point qui en laisse `ici` : toujours sur une
 *  grille ; sur une échelle continue, quand elle ferme plus que l'en-deçà d'un arrêt (`EN_DECA_M`). */
export const approcheUtile = (echelle: Echelle, ici: number | undefined, reste: number): boolean =>
  !estContinue(echelle) || ici === undefined || ici - reste > porteeEnCases(EN_DECA_M, echelle);

/** Distances de marche de toute case au plus proche des `buts` sous `env` : UN parcours en largeur parti de tous les buts
 *  à la fois (l'arête marchable est symétrique, `walkComponentsUncached` : la distance d'une case OÙ L'EMPREINTE TIENT aux
 *  buts est celle des buts à elle ; un départ où elle ne tient pas, que `reachable` pose à 0, n'est jamais atteint :
 *  sa distance est 1 + celle du plus proche de ses voisins de pas). Un but où l'empreinte ne tient pas, ou interdit à
 *  l'arrêt (`env.noStop`), n'en est pas un ; `distance` : ce qui reste à faire de lui, 0 sans elle. Borné par la demande : le parcours n'avance que jusqu'à la case demandée, et une case hors de la composante des buts l'épuise.
 *  `env.noStop` : traversées, jamais rendues. PUR. */
export function distancesDeMarcheVers(scene: Scene, buts: readonly (Pt & { distance?: number })[], env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): DistancesDeMarche {
  if (scene.deplacement === 'libre') return distancesLibresVers(scene, buts, env, cat);
  const { noStop } = env;
  const dist = new Map<string, number>();
  const file: Pt[] = [];
  const graines = buts.filter((b) => !noStop?.has(key(b.x, b.y, pz(b))) && footFits(scene, b.x, b.y, pz(b), env, cat))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  let semees = 0;
  /** Met en file les buts qui ne sont pas plus loin que `d`, avant que la vague n'aille au-delà. */
  const semer = (d: number): void => {
    for (; semees < graines.length && (graines[semees].distance ?? 0) <= d; semees++) {
      const { x, y, z, distance = 0 } = graines[semees];
      const k = key(x, y, z ?? 0);
      if (dist.has(k)) continue;
      dist.set(k, distance);
      file.push({ x, y, z });
    }
  };
  let tete = 0;
  return {
    vers(k) {
      while (!dist.has(k)) {
        if (tete === file.length) {
          if (semees === graines.length) break;
          semer(graines[semees].distance ?? 0);
          continue;
        }
        const p = file[tete++];
        const d = dist.get(key(p.x, p.y, pz(p)))! + 1;
        semer(d);
        for (const [nk, n] of pasDeMarche(scene, p, env, dist, cat)) {
          dist.set(nk, d);
          file.push(n);
        }
      }
      return noStop?.has(k) ? undefined : dist.get(k);
    },
  };
}

/** `flyReachable` au déplacement libre : ses positions utiles sont le contact de chaque corps et des points sur seize caps. */
function porteeEnVol(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue): PorteeLibre {
  const marche = marcheLibre(scene, env, cat), corps = tousLesCorps(env), espace = espaceDeLaScene(scene, cat), cote = espace.coteDe(start) ?? 0;
  const auSol = (p: Pt): Pt[] => { const sol = marche.sol(p, cote); return sol === null ? [] : [{ ...p, z: espace.pointA(p, sol).z }]; };
  const limite = range - porteeEnCases(EN_DECA_M, echelleDe(scene));
  return new PorteeLibre((p) => {
    const d = distanceEntre(echelleDe(scene), start, p);
    return !d && pz(p) === pz(start) ? 0 : d <= range && memeNiveau(scene, start, p, cat) && marche.tient(p, corpsInterdits(env)) ? d : undefined;
  }, [
    start,
    ...RAYONNEMENT.flatMap((d) => [1, 0.5].flatMap((part) => auSol(aDistance(start, d.x, d.y, limite * part)))),
    ...corps.flatMap((c) => [...RAYONNEMENT.map((d) => ({ x: c.p.x + d.x, y: c.p.y + d.y })), start].flatMap((vers) => pointDeContact(scene, c, rayonDuMobile(scene, env, cat), vers, cat) ?? [])),
  ], range);
}

/**
 * Vol (LDB 85 l.433) : destinations en LIGNE DIRECTE jusqu'à `range` cases — « elle ignore tous les
 * terrains, obstacles et personnages qui s'interposent » ; seul l'ATTERRISSAGE exige une empreinte
 * praticable et libre. Coût = distance de Tchebychev (déplacement libre dans les airs).
 */
export function flyReachable(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  if (scene.deplacement === 'libre') return porteeEnVol(scene, start, range, env, cat);
  const { noStop } = env;
  const dist = new Map<string, number>();
  const sz = pz(start); // le vol reste à l'étage du voltigeur (l'atterrissage doit y tenir)
  dist.set(key(start.x, start.y, sz), 0);
  for (let dy = -range; dy <= range; dy++)
    for (let dx = -range; dx <= range; dx++) {
      if (!dx && !dy) continue;
      const nx = start.x + dx;
      const ny = start.y + dy;
      if (!footFits(scene, nx, ny, sz, env, cat)) continue; // l'atterrissage doit tenir
      if (noStop?.has(key(nx, ny, sz))) continue; // ne peut pas atterrir sur une autre créature
      dist.set(key(nx, ny, sz), chebyshev({ x: nx, y: ny }, start));
    }
  return dist;
}

/**
 * Portée de déplacement d'un combattant : le VOL que ses États lui laissent (`mouvementDeVol`, trait natif OU
 * accordé par un sort) → `flyReachable` (survole murs/obstacles, l'atterrissage doit tenir) ; sinon BFS au sol.
 */
export function moveReachFor(
  mover: Combatant,
  scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): Map<string, number> {
  return (mouvementDeVol(mover, cat) != null ? flyReachable : reachable)(scene, start, range, env, cat);
}

/** Le sens d'une poussée de `from` vers `target`, nul quand ils se superposent : le pas de grille (signe de dx/dy), sur une
 *  échelle continue le vecteur réel. */
export const sensDepuis = (from: Pt, target: Pt, echelle?: Echelle): { gx: number; gy: number } => {
  const [gx, gy] = [target.x - from.x, target.y - from.y];
  return estContinue(echelle) ? { gx, gy } : { gx: Math.sign(gx), gy: Math.sign(gy) };
};

/** La glissade de `p` sur `distance` unités au plus dans la direction (`dx`, `dy`), à l'écart de tous les corps d'`env`, et
 *  ce qu'elle a parcouru. */
function glisseDe(scene: Scene, p: Pt, dx: number, dy: number, distance: number, env: MoveEnv, cat: Catalogue) {
  const { p: arret, heurte } = marcheLibre(scene, env, cat).glisser(p, aDistance(p, dx, dy, distance), tousLesCorps(env));
  return { dest: pointDeCase(arret.x, arret.y, pz(arret)), parcouru: heurte ? distanceEntre(echelleDe(scene), p, arret) : distance, heurte };
}

/**
 * POUSSÉE en ligne : la cible recule de `tiles` cases d'un pas de grille `sens` (`sensDepuis`, `DIR8_DELTA`), en
 * s'arrêtant au premier pas que son empreinte (`env.foot`) ne franchit pas (`arretDuPasForce`, rendu par `heurte`). Renvoie la
 * case d'arrivée et le nombre de cases parcourues. Au déplacement libre elle glisse droit (`glisseDe`), jusqu'au mur, au corps
 * ou au bord du sol. LDB 47 l.479
 */
export function pushAway(
  scene: Scene, sens: { gx: number; gy: number }, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): { dest: Pt; pushed: number; heurte: 'obstacle' | 'occupant' | null } {
  const tz = pz(target); // la poussée glisse au même étage que la cible
  if ((!sens.gx && !sens.gy) || tiles <= 0) return { dest: { ...target }, pushed: 0, heurte: null };
  if (scene.deplacement === 'libre') {
    const { dest, parcouru, heurte } = glisseDe(scene, target, sens.gx, sens.gy, tiles, env, cat);
    return { dest, pushed: parcouru, heurte };
  }
  let cur = { x: target.x, y: target.y };
  let pushed = 0;
  for (let i = 0; i < tiles; i++) {
    const heurte = arretDuPasForce(scene, { ...cur, z: tz }, sens, env, cat);
    if (heurte) return { dest: pointDeCase(cur.x, cur.y, tz), pushed, heurte };
    cur = { x: cur.x + sens.gx, y: cur.y + sens.gy };
    pushed++;
  }
  return { dest: pointDeCase(cur.x, cur.y, tz), pushed, heurte: null };
}

/** Symétrique de `pushAway` : tire `target` VERS `anchor` (Langue préhensile, LDB 85 l.213 — la proie de
 *  Taille inférieure est « entraînée vers la créature »). Avance pas à pas le long de la ligne target→anchor,
 *  jusqu'à `tiles` cases, en s'arrêtant AVANT la case de l'anchor (rester adjacent) et AVANT le premier pas que son empreinte
 *  (`env.foot`) ne franchit pas (`arretDuPasForce`, donc avant l'empreinte d'un grand anchor, dont les tuiles sont dans
 *  `env.blocked`). Au déplacement libre, `glisseDe`. Pur. */
export function pullToward(
  scene: Scene, anchor: Pt, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): { dest: Pt; pulled: number } {
  const foot = env.foot ?? 1;
  const sens = { gx: Math.sign(anchor.x - target.x), gy: Math.sign(anchor.y - target.y) };
  const tz = pz(target); // la traction glisse au même étage que la proie
  if ((!sens.gx && !sens.gy) || tiles <= 0) return { dest: { ...target }, pulled: 0 };
  if (scene.deplacement === 'libre') {
    const [dx, dy] = [anchor.x - target.x, anchor.y - target.y], { dest, parcouru } = glisseDe(scene, target, dx, dy, Math.min(tiles, Math.hypot(dx, dy)), env, cat);
    return { dest, pulled: parcouru };
  }
  let cur = { x: target.x, y: target.y };
  let pulled = 0;
  for (let i = 0; i < tiles; i++) {
    const next = { x: cur.x + sens.gx, y: cur.y + sens.gy };
    const surLAncre = anchor.x >= next.x && anchor.x < next.x + foot && anchor.y >= next.y && anchor.y < next.y + foot;
    if (surLAncre || arretDuPasForce(scene, { ...cur, z: tz }, sens, env, cat)) break;
    cur = next;
    pulled++;
  }
  return { dest: pointDeCase(cur.x, cur.y, tz), pulled };
}

/** Le pas de `from` à `to` n'approche-t-il pas `foe`, en ligne droite (`distanceEntre`) ? LDB 15 l.68 ; CRB 021 l.278 */
export const nApprochePas = (echelle: Echelle, from: Pt, to: Pt, foe: Pt): boolean => distanceEntre(echelle, to, foe) >= distanceEntre(echelle, from, foe);

/** Cases atteignables pour une FUITE (LDB 15 l.68 : « dans la direction OPPOSÉE à celle de
 *  votre adversaire ») : la portée de Course (`range`) restreinte aux cases qui n'APPROCHENT PAS `foe` —
 *  leur distance à l'adversaire (`distanceEntre`) doit être ≥ à celle de la case de départ. Pur. */
export function fleeReachable(scene: Scene, from: Pt, foe: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  const echelle = echelleDe(scene), course = reachable(scene, from, range, env, cat), sEloigne = (k: string) => nApprochePas(echelle, from, tileFromKey(k), foe);
  return course instanceof PorteeLibre ? course.filtree(sEloigne, foe) : porteeFiltree(course, sEloigne);
}

/** Les plus courts chemins (BFS) depuis une case, sous un `MoveEnv` : `vers(but)` rend le chemin de `depart` à `but`
 *  (départ et but compris), ou null. */
export interface CheminsDepuis {
  depart: Pt;
  vers(but: Pt): Pt[] | null;
}

/** Les plus courts chemins (BFS) depuis `depart` sous `env` : UN parcours, poussé juste assez loin pour chaque but
 *  demandé, sert tous les buts qu'on lui demande. Empreinte > 1 : chaque pas, arrivée comprise, tient entier
 *  (`footFits`). Empreinte 1×1 : une case occupée (`env.blocked`) se gagne sans se traverser, on s'arrête au contact
 *  d'un ennemi. Les sauts (`jumpNeighbors`) rejoignent des atterrissages déjà validés. (`env.noStop` ignoré : le but
 *  est validé en amont.) Au déplacement libre, ceux de l'espace de la scène. PUR. */
export function cheminsDepuis(scene: Scene, depart: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): CheminsDepuis {
  if (scene.deplacement === 'libre') return marcheLibre(scene, env, cat).cheminsDepuis(depart, { corps: env.corps });
  const { blocked, foot = 1, sautPermis, swim, traverse } = env;
  const edges = wallEdges(scene);
  const debut = pointDeCase(depart.x, depart.y, pz(depart));
  const came = new Map<string, string | null>([[key(debut.x, debut.y, pz(debut)), null]]);
  const file: Pt[] = [debut];
  let tete = 0;
  const etendre = (p: Pt): void => {
    const de = key(p.x, p.y, pz(p));
    for (const n of neighborsOf(scene, p, cat, swim, traverse)) {
      const k = key(n.x, n.y, pz(n));
      if (came.has(k)) continue;
      if (foot > 1 ? !footFits(scene, n.x, n.y, pz(n), env, cat) : !admisSurLaCase(scene, n.x, n.y, pz(n), env, cat)) continue;
      came.set(k, de);
      if (foot > 1 || !blocked.has(k)) file.push(n);
    }
    for (const n of jumpNeighbors(scene, p, env, edges, cat)) {
      const k = key(n.x, n.y, pz(n));
      if (came.has(k) || (sautPermis && !sautPermis(p, n))) continue;
      came.set(k, de);
      file.push(n);
    }
  };
  return {
    depart,
    vers(but) {
      const k = key(but.x, but.y, pz(but));
      while (!came.has(k) && tete < file.length) etendre(file[tete++]);
      if (!came.has(k)) return null;
      const chemin: Pt[] = [];
      for (let cur: string | null = k; cur !== null; cur = came.get(cur) ?? null) chemin.unshift(tileFromKey(cur));
      return chemin;
    },
  };
}

/** Plus court chemin (BFS) de `start` à `goal`, ou null (`cheminsDepuis`). */
export function pathTo(scene: Scene, start: Pt, goal: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Pt[] | null {
  return cheminsDepuis(scene, start, env, cat).vers(goal);
}

/** Où s'arrête, sur `chemin`, une course de `range` au plus dans l'atteinte `portee` : le chemin couru et son coût, `null` si
 *  rien ne s'en court. Au dernier point atteint, au déplacement libre au milieu d'un segment. LDB 15 l.41 */
export function arretSurLeChemin(
  scene: Scene, chemin: readonly Pt[], portee: ReadonlyMap<string, number>, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): { chemin: Pt[]; cout: number } | null {
  const cle = (p: Pt) => key(p.x, p.y, pz(p));
  let i = chemin.length - 1;
  while (i >= 0 && !portee.has(cle(chemin[i]))) i--;
  if (i < 0) return null;
  const couru = chemin.slice(0, i + 1), cout = portee.get(cle(chemin[i]))!, suivant = chemin[i + 1];
  if (scene.deplacement !== 'libre' || !suivant) return { chemin: couru, cout };
  const marche = marcheLibre(scene, env, cat), reste = Math.min(range - cout, distanceEntre(echelleDe(scene), chemin[i], suivant));
  const arret = reste > 0 ? marche.trajet(chemin[i], aDistance(chemin[i], suivant.x - chemin[i].x, suivant.y - chemin[i].y, reste)) : null;
  return arret && marche.tient(arret, corpsInterdits(env)) ? { chemin: [...couru, arret], cout: cout + reste } : { chemin: couru, cout };
}

/** L'écart en ligne droite de deux points du plan : par ses côtés sur une grille, euclidien sur une échelle continue. */
export function manhattan(a: Pt, b: Pt, echelle?: Echelle): number {
  return estContinue(echelle) ? distanceEntre(echelle, a, b) : Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

