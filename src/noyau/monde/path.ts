/** Déplacement : cases atteignables et chemins par parcours en largeur sur une grille, par l'espace de la scène au
 *  déplacement libre (`espaceDeLaScene.ts`). Le mode se tranche ici, jamais chez l'appelant. */
import {
  Scene,
  isWalkable,
  obstacleSolide,
  edgeOf,
  surfaceLink,
  climbEdgeBetween,
  wallIsOpen,
  heightAt,
  solSepare,
  tileAt,
  plancherPresent,
  dansLaZoneJouable,
} from './scene';
import { entityBlockedAt } from './sceneRules';
import { decorDuTerrain, terrainDeCoque, terrainOpaque } from './terrain';
import { gradeBetween } from './relief';
import { grilleDesMasses, masseOcculte } from './opacite';
import { pasDansLeVide } from '../fallMove';
import { passageDeLaCase } from './passages';
import { STEP_MAX_M } from './relief';
import { hasAutoClimb, hasClimbFullSpeed, hasLeap, traverseLesSolides } from '../../engine/traits/dispatch';
import { mouvementDeVol } from '../../engine/encumbrance';
import { eauxProfondes } from '../../engine/nage';
import { passiveMods } from '../../engine/trauma';
import type { Combatant } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { DIR8_DELTA, DIR8_ORDER } from '../../geometry/dir8';
import { echelleDe, sceneMetresPerTile, type Echelle, estContinue } from '../../geometry/grid';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { chebyshev, distanceEntre, pasDuTrajet, porteeEnCases } from '../../engine/grid';
import { cleDeTraversee, espaceDeLaScene, memeNiveau, type CheminsLibres, type CorpsEnPlace, type MarcheDansLEspace } from './espaceDeLaScene';
import { type Corps, EN_DECA_M, footprintN, footprintTiles, pointDeContact, rayonDuCorps } from './footprint';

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

/** Cases STRICTEMENT entre `a` et `b` (supercover simple sur grille carrée), à l'étage de `a`. */
export function tilesBetween(a: Pt, b: Pt): Pt[] {
  const steps = chebyshev(a, b);
  const out: Pt[] = [];
  for (let i = 1; i < steps; i++) {
    out.push(pointDeCase(pasDuTrajet(a.x, b.x, i, steps), pasDuTrajet(a.y, b.y, i, steps), a.z));
  }
  return out;
}

/** Le trajet droit de `de` à `a`, bouts compris, tel que le lisent les zones traversées (`priseDeLaTraversee`). */
export const trajetDroit = (scene: Scene, de: Pt, a: Pt): Pt[] =>
  scene.deplacement === 'libre' ? [{ ...de }, { ...a }] : [{ ...de }, ...tilesBetween(de, a), { ...a }];

/** Capacités de TRAVERSÉE du mover, au-delà du pas normal, dérivées UNE fois (`traverseeDe`), jamais le `Combatant`
 *  entier. */
export interface TraverseCapability {
  /** Une arête `WallSeg.climb` devient traversable (mur ET falaise `surfaceLink` bypassés) ; au déplacement libre, un mur
   *  de terrasse (`Soutenement`). */
  climb?: boolean;
  /** Coût de la traversée = pas NORMAL (1 case), pas la ½ vitesse du Talent Grimpeur joueur
   *  (LDB 15 l.55). Sans ce flag, la traversée n'est PAS activée ici (coût variable non représentable dans ce
   *  BFS à pas uniforme — aucune capacité actuelle ne combine `climb` sans `climbFullSpeed`). */
  climbFullSpeed?: boolean;
  /** Murs, portes et cases d'obstacle solide (`obstacleSolide`) se traversent, sans s'y arrêter. DPG 34 l.255 ; LDB 85 l.134 ; CRB 115 l.100 */
  solides?: boolean;
  /** Tout ce qui s'interpose se passe en ligne droite : au `vol`, seul chemin ; au `bond`, quand il est plus court que la
   *  marche. LDB 85 l.63, l.433 ; CRB 115 l.37, l.108 */
  airs?: 'vol' | 'bond';
}

/** La surface `b` est-elle reliée à pied à sa voisine `a` : on s'y tient (`isWalkable`), aucune arête murée ne les sépare à
 *  la couche la plus haute des deux, aucun plancher (`solEntre`), aucune falaise (`surfaceLink`). `solides` (`TraverseCapability`) : un obstacle
 *  solide y tient lieu de sol et aucune arête murée n'arrête. LDB 15 l.12 ; DPG 34 l.255 */
function relieeAPied(scene: Scene, a: Pt, b: Pt, edges: Set<string>, cat: Catalogue, swim?: ReadonlySet<string>, solides?: boolean): boolean {
  return (isWalkable(scene, b.x, b.y, pz(b), swim, cat) || (!!solides && obstacleSolide(scene, b.x, b.y, pz(b), cat)))
    && (solides || !walled(edges, a.x, a.y, b.x, b.y, Math.max(pz(a), pz(b))))
    && !solEntre(scene, a, b, cat) && (surfaceLink(scene, a, b)?.grade ?? 'cliff') !== 'cliff';
}

/** La colonne `flanc` d'une diagonale de `a` à `b` se passe-t-elle à pied : elle porte une surface, à l'une quelconque des
 *  couches, reliée à pied (`relieeAPied`) aux DEUX extrémités du pas. Lu par la marche et par la projection d'un corps. LDB 15 l.12 */
export function flancRelie(scene: Scene, a: Pt, flanc: Pt, b: Pt, cat: Catalogue, edges: Set<string> = wallEdges(scene), swim?: ReadonlySet<string>, solides?: boolean): boolean {
  return scene.layers.some(({ z }) => {
    const f = { x: flanc.x, y: flanc.y, z };
    return relieeAPied(scene, a, f, edges, cat, swim, solides) && relieeAPied(scene, f, b, edges, cat, swim, solides);
  });
}

/** Voisins MARCHABLES d'une case : dans chacune des 8 colonnes adjacentes, les surfaces reliées à pied (`relieeAPied`),
 *  toutes couches confondues : un même pas change de couche là où une rampe rejoint un tablier. Une diagonale ne coupe pas
 *  de coin : chacune de ses deux colonnes de flanc se passe à pied (`flancRelie`). Une arête `WallSeg.climb` que `traverse`
 *  (Grimpant) autorise se franchit au pas normal, mur, falaise et plancher compris ; ses `solides` se traversent (`relieeAPied`). */
function neighborsOfUncached(scene: Scene, p: Pt, edges: Set<string>, cat: Catalogue, swim?: ReadonlySet<string>, traverse?: TraverseCapability): Pt[] {
  const out: Pt[] = [];
  const grimpe = traverse?.climb && traverse.climbFullSpeed;
  for (const [dx, dy] of NEIGHBORS) {
    const flancs = dx && dy ? [{ x: p.x + dx, y: p.y }, { x: p.x, y: p.y + dy }] : [];
    for (const { z } of scene.layers) {
      const n = pointDeCase(p.x + dx, p.y + dy, z);
      const ouvert = relieeAPied(scene, p, n, edges, cat, swim, traverse?.solides) && flancs.every((c) => flancRelie(scene, p, c, n, cat, edges, swim, traverse?.solides));
      if (ouvert || (grimpe && isWalkable(scene, n.x, n.y, z, swim, cat) && climbEdgeBetween(scene, { ...p, z: pz(p) }, { ...n, z }, cat))) out.push(n);
    }
  }
  return out;
}

/** Voisins retenus de `neighborsOfUncached`, sous les arêtes `wallEdges(scene)` : par identité de la scène (`memoByRef`)
 *  et du catalogue, par CONTENU de la capacité de traversée (`swim` trié, drapeaux de `traverse`), puis par case. */
const voisinsRetenus = memoByRef((_scene: Scene) => memoParIdentite((_cat: Catalogue) => new Map<string, Map<string, readonly Pt[]>>()));
function neighborsOf(scene: Scene, p: Pt, cat: Catalogue, swim?: ReadonlySet<string>, traverse?: TraverseCapability): readonly Pt[] {
  const capacite = `${swim ? [...swim].sort().join(',') : '-'}|${cleDeTraversee(traverse)}`;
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
export function walkNeighbors(scene: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus(), swim?: MoveEnv['swim']): readonly Pt[] {
  return neighborsOf(scene, p, cat, swim);
}

/** Le rayon (m) du mobile sous `env`, celui d'un homme par défaut. */
const rayonDuMobile = (scene: Scene, { rayonM }: Pick<MoveEnv, 'rayonM'>, cat: Catalogue): number => rayonM ?? rayonDuCorps({}, sceneMetresPerTile(scene), cat);

/** La marche du mobile sous `env` sur une scène au déplacement libre. */
export const marcheLibre = (scene: Scene, env: Pick<MoveEnv, 'rayonM' | 'traverse'>, cat: Catalogue): MarcheDansLEspace =>
  espaceDeLaScene(scene, cat).pour(rayonDuMobile(scene, env, cat), undefined, env.traverse);

/** Le point à `distance` unités de `p` dans la direction (`dx`, `dy`). */
const aDistance = (p: Pt, dx: number, dy: number, distance: number): Pt => {
  const l = Math.hypot(dx, dy);
  return { x: p.x + dx * distance / l, y: p.y + dy * distance / l };
};

/** Les pas d'une unité ouverts autour de `p`, au plus un par cap : ses voisines à pied (`walkNeighbors`), au déplacement
 *  libre les points où un homme va droit. `swim` : les sols qui lui sont ouverts de plus (`MoveEnv.swim`). */
export function pasAutour(scene: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus(), swim?: MoveEnv['swim']): readonly Pt[] {
  if (scene.deplacement !== 'libre') return walkNeighbors(scene, p, cat, swim);
  const marche = marcheLibre(scene, {}, cat);
  return DIR8_ORDER.flatMap((cap) => marche.trajet(p, aDistance(p, DIR8_DELTA[cap].gx, DIR8_DELTA[cap].gy, 1)) ?? []);
}

/** Va-t-on de `de` à `vers` d'un seul pas de marche : une voisine à pied (`walkNeighbors`), au déplacement libre un trajet
 *  droit ou une vis ? */
export function dUnPas(scene: Scene, de: Pt, vers: Pt, cat: Catalogue = catalogueDuProcessus(), swim?: MoveEnv['swim']): boolean {
  if (scene.deplacement !== 'libre') return walkNeighbors(scene, de, cat, swim).some((n) => n.x === vers.x && n.y === vers.y && pz(n) === pz(vers));
  const marche = marcheLibre(scene, {}, cat), bout = marche.trajet(de, vers);
  return (!!bout && memeNiveau(scene, bout, vers, cat)) || marche.cheminsDepuis(de).vers(vers)?.length === 2;
}

/** Les eaux profondes, ouvertes à qui est déjà dans l'une d'elles en `p` ; au déplacement libre, aucune (`sceneSchema`). LDB 09 l.374 ; CRB 032 l.47 */
function eauxDuNageur(scene: Scene, p: Pt, cat: Catalogue): ReadonlySet<string> | undefined {
  const eaux = scene.deplacement === 'libre' ? undefined : eauxProfondes(cat);
  return eaux?.has(tileAt(scene, p.x, p.y, pz(p), cat)) ? eaux : undefined;
}

/** La case `p` est un espace clos : son terrain est un passage (`terrains.json › passage`, LSS 38 l.17, l.27), ou ses
 *  voisines fermées (`pasAutour`), l'eau ouverte à qui y nage (`eauxDuNageur`), atteignent le seuil maison
 *  `espace-clos-seuil`. Lu pour l'attaquant (`attackEnv`), pour le pareur (`defenseEnv`), pour l'Encerclé (`estEncerclee`) et pour les Conditions d'un Talent (`conditionsTenues`).
 *  LDB 14 l.74 ; CRB 036 l.168, l.195 */
export function estUnEspaceClos(scene: Scene, p: Pt, cat: Catalogue): boolean {
  return passageDeLaCase(scene, p, cat) !== undefined
    || DIR8_ORDER.length - pasAutour(scene, p, cat, eauxDuNageur(scene, p, cat)).length >= regle('espace-clos-seuil', cat);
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
 *  lieu de sauter par-dessus), comme un mur en travers ; au `bond` (`TraverseCapability.airs`), rien n'interrompt. Les sauts retournés sont DÉJÀ validés (atterrissage praticable et
 *  libre, à la hauteur du décollage à un pas près, `STEP_MAX_M`) ; `jump<2` = aucun saut (un pas d'1 case n'est jamais un
 *  saut). La portée sans Test et le Test se décident à `planJump` — ici on ne fait que l'atteignabilité géométrique.
 *  LDB 15 l.76 ; CRB 032 l.39 ; CRB 115 l.37 */
function jumpNeighbors(scene: Scene, p: Pt, env: MoveEnv, edges: Set<string>, cat: Catalogue): Pt[] {
  const { jump = 0, foot = 1 } = env, bondit = env.traverse?.airs === 'bond';
  if (jump < 2) return [];
  const z = pz(p);
  // L'eau où il nage n'est pas un appui.
  const sec = auSec(env), out: Pt[] = [], sansObstacle = { ...sec, blocked: SANS_OBSTACLE };
  for (const [dx, dy] of CARDINALS) {
    for (let d = 1; d <= jump; d++) {
      const avant = { x: p.x + dx * (d - 1), y: p.y + dy * (d - 1), z };
      if (!bondit && pasMure(edges, avant, dx, dy, foot)) break;
      const x = p.x + dx * d, y = p.y + dy * d;
      if (!footFits(scene, x, y, z, sansObstacle, cat)) continue;
      if (d > 1 && footFits(scene, x, y, z, sec, cat) && Math.abs(heightAt(scene, x, y, z) - heightAt(scene, p.x, p.y, z)) <= STEP_MAX_M) out.push(pointDeCase(x, y, z));
      if (!bondit) break;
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
 * Permet à une grande créature de NE PAS se faufiler dans un couloir d'1 tuile (LDB 15 l.12). `enPassant` : elle n'y
 * fait que passer, les solides que `env` traverse compris.
 */
export function footFits(scene: Scene, x: number, y: number, z: number, env: MoveEnv, cat: Catalogue, enPassant = false): boolean {
  const { blocked, foot = 1, swim } = env;
  for (let dy = 0; dy < foot; dy++)
    for (let dx = 0; dx < foot; dx++) {
      if (blocked.has(key(x + dx, y + dy, z)) || !admisSurLaCase(scene, x + dx, y + dy, z, env, cat)) return false;
      if (!isWalkable(scene, x + dx, y + dy, z, swim, cat) && !(enPassant && env.traverse?.solides && obstacleSolide(scene, x + dx, y + dy, z, cat))) return false;
    }
  return true;
}

/** Le terrain de la case admet-il le mover de `env` (`terrainsFermes`) ? */
const admisSurLaCase = (scene: Scene, x: number, y: number, z: number, env: MoveEnv, cat: Catalogue): boolean =>
  !env.terrainsFermes?.has(tileAt(scene, x, y, z, cat));

/** Le corps poussé de la case `de` heurte-t-il la colonne voisine `vers`, où aucune surface ne lui est reliée à pied ? Un mur
 *  ou un garde-corps à l'arête, le bord de la zone jouable, une masse qui le dépasse (`masseOcculte`), une dalle, un décor ou
 *  un terrain plein à sa hauteur, une falaise qui monte. Une eau ou un vide n'en est pas un. LDB 47 l.479 */
function heurteLaColonne(scene: Scene, de: Pt, vers: Pt, cat: Catalogue): boolean {
  if (pasDansLeVide(scene, de, vers, cat).barrent.length || !dansLaZoneJouable(scene, vers.x, vers.y)) return true;
  const pied = heightAt(scene, de.x, de.y, pz(de));
  if (masseOcculte(grilleDesMasses(scene, cat), vers.y * scene.dimensions.w + vers.x, pied)) return true;
  const planchers = scene.layers.filter(({ z }) => plancherPresent(scene, vers.x, vers.y, z, cat)).map(({ z }) => ({ z, h: heightAt(scene, vers.x, vers.y, z) }));
  const aSaHauteur = planchers.filter(({ h }) => gradeBetween(pied, h) !== 'cliff');
  if (!aSaHauteur.length) return planchers.length > 0 && planchers.every(({ h }) => h > pied);
  return aSaHauteur.some(({ z }) => {
    const terrain = tileAt(scene, vers.x, vers.y, z, cat);
    return isWalkable(scene, vers.x, vers.y, z, undefined, cat) || entityBlockedAt(scene, vers.x, vers.y, z, cat)
      || terrainOpaque(terrain, cat) || terrain === terrainDeCoque(cat) || !!decorDuTerrain(terrain, vers.x, vers.y, z, cat);
  });
}

/** Le pas forcé `sens` (poussée, traction) d'un corps de côté `env.foot` ancré en `p`, auquel il reste `reste` cases de
 *  course : la case où il passe, son empreinte entière reliée à pied sur une même couche, la plus proche de sa hauteur ;
 *  sinon celle où il TOMBE, tout entier au pied du bord, et de combien de mètres (`chute`), quand sa course porte son centre
 *  au-delà du bord ; sinon ce qu'il heurte (`heurteLaColonne`, un occupant de la case voisine), `null` quand le bord le
 *  retient, un corps tenant déjà son pied (`blocked`, `noStop`) ou le mover n'y tenant pas (`terrainsFermes`). Une diagonale passe le flanc qui se marche (`flancRelie`) ;
 *  un mur ou une falaise qui monte à l'autre l'arrête, un vide ou un sol plus bas non. LDB 15 l.12, l.80 */
function pasForce(
  scene: Scene, p: Pt, { gx, gy }: { gx: number; gy: number }, reste: number, env: MoveEnv, cat: Catalogue,
): { p: Pt; chute?: number } | { heurte: 'obstacle' | 'occupant' | null } {
  const { blocked, foot = 1, noStop } = env;
  const eaux = eauxDuNageur(scene, p, cat), edges = wallEdges(scene), cases = footprintTiles(p, foot).map((c): Pt => ({ ...c, z: p.z })), pied = heightAt(scene, p.x, p.y, pz(p));
  const apres = ({ x, y }: Pt, pas: number): Pt => ({ x: x + pas * gx, y: y + pas * gy, z: pz(p) });
  const libre = (sur: readonly Pt[], tenues: Set<string>) => sur.every((c) => !tenues.has(key(c.x, c.y, pz(c))));
  const flancsPleins = (c: Pt, n: Pt): Pt[] => (!gx || !gy ? [] : [{ x: n.x, y: c.y }, { x: c.x, y: n.y }].filter((f) => !flancRelie(scene, c, f, n, cat, edges)));
  const falaiseAuCoin = (c: Pt, n: Pt): boolean => flancsPleins(c, n).some((f) => heurteLaColonne(scene, c, f, cat)
    && !scene.layers.some(({ z }) => plancherPresent(scene, f.x, f.y, z, cat) && gradeBetween(heightAt(scene, c.x, c.y, pz(c)), heightAt(scene, f.x, f.y, z)) !== 'cliff'));
  const passe = (c: Pt, z: number): boolean => {
    const n = { ...apres(c, 1), z }, haut = Math.max(pz(p), z);
    return relieeAPied(scene, c, n, edges, cat, eaux) && admisSurLaCase(scene, n.x, n.y, z, env, cat) && !falaiseAuCoin(c, n)
      && flancsPleins(c, n).every((f) => !walled(edges, c.x, c.y, f.x, f.y, haut) && !walled(edges, f.x, f.y, n.x, n.y, haut));
  };
  const ecart = (z: number) => Math.abs(heightAt(scene, p.x + gx, p.y + gy, z) - pied);
  const [couche] = scene.layers.map(({ z }) => z).filter((z) => cases.every((c) => passe(c, z)))
    .sort((a, b) => ecart(a) - ecart(b) || Math.abs(a - pz(p)) - Math.abs(b - pz(p)));
  if (couche !== undefined) return libre(cases.map((c) => ({ ...apres(c, 1), z: couche })), blocked) ? { p: pointDeCase(p.x + gx, p.y + gy, couche) } : { heurte: 'occupant' };
  const recu = (c: Pt, n: Pt): Pt => {
    const { appui } = pasDansLeVide(scene, c, n, cat);
    return appui.kind === 'surface' ? appui.to : n;
  };
  if (cases.some((c) => !scene.layers.some(({ z }) => passe(c, z))
    && (heurteLaColonne(scene, c, apres(c, 1), cat) || falaiseAuCoin(c, recu(c, apres(c, 1)))))) return { heurte: 'obstacle' };
  if (reste < foot / 2) return { heurte: null };
  const appuis: Pt[] = [];
  for (const c of cases) for (let pas = 1; pas <= foot; pas++) {
    const { appui, barrent } = pasDansLeVide(scene, apres(c, pas - 1), apres(c, pas), cat, heightAt(scene, c.x, c.y, pz(c)));
    if (pas > 1 && barrent.length) return { heurte: 'obstacle' };
    if (pas < foot) continue;
    if (appui.kind !== 'surface' || gradeBetween(pied, appui.hauteur) !== 'cliff' || pz(appui.to) !== pz(appuis[0] ?? appui.to)) return { heurte: null };
    appuis.push(appui.to);
  }
  if (!libre(appuis, blocked) || !appuis.every(({ x, y, z }) => admisSurLaCase(scene, x, y, pz({ x, y, z }), env, cat)) || (noStop && !libre(appuis, noStop))) return { heurte: null };
  const [{ x, y, z }] = appuis;
  return { p: pointDeCase(x, y, z), chute: pied - heightAt(scene, x, y, z) };
}

/**
 * Contraintes de déplacement d'un mover sur la grille. Objet UNIQUE passé en dernier argument à
 * toutes les fonctions de portée/chemin — chacune lit le sous-ensemble pertinent, les champs inertes
 * sont ignorés. Côté combat, assemblé en UN point par `moveEnv` (combatGeometry).
 *
 * - `blocked` : cases infranchissables (TRANSIT) — TOUTES les fonctions.
 * - `foot`    : côté d'empreinte N×N (défaut 1) — portée + `pathTo`.
 * - `noStop`  : « soft-block », cases TRAVERSABLES mais interdites à l'ARRÊT (on les franchit pendant
 *               le BFS, mais elles sont retirées des destinations) — portée, et pied d'une chute (`pasForce`). Sert à passer à
 *               travers une créature plus petite sans finir sur sa case (LDB 85 l.373-374 vs « on ne
 *               finit jamais sur la case d'une autre créature »).
 * - `jump`    : portée de Saut (défaut 0) — `pathTo` seulement. LDB 15 l.76 ; CRB 032 l.39
 * - `sautPermis` : le saut `de` → `vers` se joue-t-il (`planJump` lui trouve une réception) — `pathTo` seulement.
 * - `swim`    : terrains d'ÉLECTION du mover (op `offTerrainMod` — `eau` pour Aquatique/Amphibie/Créature
 *               marine) qu'il TRAVERSE bien que `walkable:false` (RAW « pleine vitesse dans l'eau ») —
 *               toutes les fonctions de mouvement PROPRE (reachable/fly/pathTo) ; absent = terrain nu.
 *               Assemblé par `moveEnv` via `requiredTerrains(mover)`.
 * - `nage`    : ceux de ses `swim` où il nage hors de son élection, et ce que coûte d'y entrer (`eauxOuvertes`). LDB 09 l.374-376 ; CRB 032 l.47
 * - `terrainsFermes` : terrains à `passage` où le mover ne tient pas dans sa posture (`terrainsFermesA`,
 *               `passages.ts`) — toutes les fonctions. LSS 38 l.15, l.25
 * - `traverse`: capacités de TRAVERSÉE (`TraverseCapability`) — portée, distances et chemins seulement : le corps projeté
 *               ne les a pas. Assemblée par `moveEnv` via `traverseeDe`.
 * - `enElan`  : celles de sa Charge et de sa Course, quand elles ne sont pas les mêmes (`enCourant`).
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
  nage?: { terrains: ReadonlySet<string>; cout: number };
  terrainsFermes?: ReadonlySet<string>;
  traverse?: TraverseCapability;
  enElan?: TraverseCapability;
  corps?: readonly CorpsEnPlace[];
  corpsTraverses?: readonly CorpsEnPlace[];
  corpsEcartes?: readonly CorpsEnPlace[];
  rayonM?: number;
}

/** `TraverseCapability` de `mover`, SOURCE UNIQUE consommée par `moveEnv` : Grimpant ; les solides qu'Éthéré passe à toute
 *  allure, et l'op `traverserLesObstacles` à la seule Marche, d'un corps d'une case ; le Vol que ses États lui laissent
 *  (`mouvementDeVol`) ; le Bond de qui est `enElan`, en Charge ou en Course. `undefined` sans aucune.
 *  LDB 85 l.63, l.134, l.160-162, l.433 ; CRB 115 l.37, l.100, l.108 ; DPG 34 l.255 */
export function traverseeDe(mover: Combatant, enElan: boolean, cat: Catalogue = catalogueDuProcessus()): TraverseCapability | undefined {
  const { traits } = mover;
  const airs = mouvementDeVol(mover, cat) !== null ? 'vol' : enElan && hasLeap(traits, cat) ? 'bond' : undefined;
  const solides = traverseLesSolides(traits, cat)
    || (!enElan && footprintN(mover, cat) === 1 && passiveMods(mover, cat).some(({ op }) => op.op === 'traverserLesObstacles'));
  const traversee: TraverseCapability = {
    ...(hasAutoClimb(traits, cat) ? { climb: true, climbFullSpeed: hasClimbFullSpeed(traits, cat) } : {}),
    ...(solides ? { solides } : {}), ...(airs ? { airs } : {}),
  };
  return Object.keys(traversee).length ? traversee : undefined;
}

/** Ce que `mover` traverse quand il saute : un saut pris sur le Mouvement a son élan. CRB 032 l.39 ; CRB 115 l.37 */
export const traverseeDuSaut = (mover: Combatant, cat: Catalogue): TraverseCapability | undefined =>
  traverseeDe(mover, !!entreeDe('regles', 'saut', cat)?.sautAuMouvement, cat);

/** Les contraintes `env` d'un mover en Charge ou en Course : la traversée de son élan (`MoveEnv.enElan`). LDB 85 l.63 ; CRB 115 l.37 ; DPG 34 l.255 */
export const enCourant = ({ enElan, ...env }: MoveEnv): MoveEnv => (enElan ? { ...env, traverse: enElan } : env);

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

/** De combien (unités) va-t-on droit de `de` à `but` par les `airs` de `env` : `undefined` sans eux, ou quand le corps ne tient
 *  pas au bout. LDB 85 l.63, l.433 ; CRB 115 l.37, l.108 */
export function droitAuBut(scene: Scene, de: Pt, but: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  if (!env.traverse?.airs) return undefined;
  const d = distanceEntre(echelleDe(scene), de, but);
  if (!d && pz(de) === pz(but)) return 0;
  if (!memeNiveau(scene, de, but, cat)) return undefined;
  const tient = scene.deplacement === 'libre' ? marcheLibre(scene, env, cat).tient(but, corpsInterdits(env))
    : footFits(scene, but.x, but.y, pz(but), env, cat) && !env.noStop?.has(key(but.x, but.y, pz(but)));
  return tient ? d : undefined;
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

/** La moins longue de deux atteintes, en chaque point. */
function porteesReunies(a: Map<string, number>, b: Map<string, number>): Map<string, number> {
  if (a instanceof PorteeLibre) {
    const cout = (p: Pt) => { const k = key(p.x, p.y, pz(p)), [ca, cb] = [a.get(k), b.get(k)]; return ca === undefined || cb === undefined ? ca ?? cb : Math.min(ca, cb); };
    return new PorteeLibre(cout, [...a.keys(), ...b.keys()].map(tileFromKey), a.range);
  }
  const reunies = new Map(a);
  for (const [k, d] of b) reunies.set(k, Math.min(d, reunies.get(k) ?? d));
  return reunies;
}

/**
 * Où va le mobile de `env` depuis `start` en au plus `range` pas : une map clé→distance. À pied, en évitant `env.blocked` et
 * au travers de ses `solides` ; par les `airs`, tout droit (`porteeDroite`). SEULE lecture de « où peut-il aller ».
 */
export function reachable(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  const { airs, solides } = env.traverse ?? {};
  if (airs === 'vol') return porteeDroite(scene, start, range, env, cat);
  if (scene.deplacement === 'libre') {
    const { portees } = marchesRetenues(scene)(cat)(env), cle = `${key(start.x, start.y, pz(start))}|${range}`;
    const retenue = portees.get(cle);
    if (retenue) return retenue;
    const aPied = porteeAPied(scene, start, range, env, cat);
    const portee = airs ? porteesReunies(aPied, porteeDroite(scene, start, range, env, cat)) as PorteeLibre : aPied;
    portees.set(cle, portee);
    return portee;
  }
  const dist = new Map<string, number>();
  const sz = pz(start);
  dist.set(key(start.x, start.y, sz), 0);
  const parCout: Pt[][] = [[{ x: start.x, y: start.y, z: sz }]];
  for (let d = 0; d < range && d < parCout.length; d++) for (const p of parCout[d] ?? []) {
    if (dist.get(key(p.x, p.y, pz(p)))! < d) continue;
    for (const [k, n, cout] of pasDeMarche(scene, p, env, dist, cat, d)) {
      if (cout > 1 && d + cout > range) continue;
      dist.set(k, d + cout);
      (parCout[d + cout] ??= []).push(n); // franchie pour l'expansion même si interdite à l'arrêt (`noStop`)
    }
  }
  if (env.noStop?.size) for (const k of env.noStop) dist.delete(k); // traversées, jamais des destinations
  if (solides) for (const [k, d] of dist) if (d && !sArreteSurLaCase(scene, k, env, cat)) dist.delete(k);
  return airs ? porteesReunies(dist, porteeDroite(scene, start, range, env, cat)) : dist;
}

/** Le corps de `env` tient-il à l'arrêt sur la case de clé `k`, hors des solides qu'il traverse ? */
const sArreteSurLaCase = (scene: Scene, k: string, env: MoveEnv, cat: Catalogue): boolean => {
  const { x, y, z = 0 } = tileFromKey(k);
  return footFits(scene, x, y, z, env, cat);
};

/** `env` sans les eaux où il nage. */
export function auSec(env: MoveEnv): MoveEnv {
  const { nage, ...reste } = env;
  return nage ? { ...reste, swim: new Set([...env.swim ?? []].filter((t) => !nage.terrains.has(t))) } : env;
}

/** `env` nage-t-il sur la case `p` ? LDB 09 l.374 ; CRB 032 l.47 */
export const aLaNage = (scene: Scene, p: Pt, { nage }: MoveEnv, cat: Catalogue): boolean => !!nage?.terrains.has(tileAt(scene, p.x, p.y, pz(p), cat));

/** Ce que coûte d'entrer sur la case `p` : un pas, celui de la nage dans l'eau où `env` nage. CRB 032 l.47 */
const coutDuPas = (scene: Scene, p: Pt, env: MoveEnv, cat: Catalogue): number => (env.nage && aLaNage(scene, p, env, cat) ? env.nage.cout : 1);

/** Range `p`, à la distance `d`, à son rang de `file` au-delà de `tete` : en queue tant que chaque pas coûte le même. */
function ranger(file: Pt[], tete: number, p: Pt, d: number, distance: (p: Pt) => number): void {
  let i = file.length;
  while (i > tete && distance(file[i - 1]) > d) i--;
  file.splice(i, 0, p);
}

/** Le PAS commun des marches (`reachable`, `distancesDeMarcheVers`) : les voisins de `p` (`neighborsOf`), à `d` du départ,
 *  que `vus` n'atteint pas aussi court et où l'empreinte entière du mover tient (`footFits`, LDB 15 l.12), avec leur clé et
 *  le coût d'y entrer, ou celui d'entrer en `p` d'une marche remontée (`versLeDepart`). */
function pasDeMarche(scene: Scene, p: Pt, env: MoveEnv, vus: ReadonlyMap<string, number>, cat: Catalogue, d: number, versLeDepart = false): [string, Pt, number][] {
  const { swim, traverse } = env;
  const out: [string, Pt, number][] = [];
  for (const n of neighborsOf(scene, p, cat, swim, traverse)) {
    const k = key(n.x, n.y, pz(n));
    const cout = env.nage ? coutDuPas(scene, versLeDepart ? p : n, env, cat) : 1;
    if ((vus.get(k) ?? Infinity) > d + cout && footFits(scene, n.x, n.y, pz(n), env, cat, true)) out.push([k, n, cout]);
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
  const airs = env.traverse?.airs;
  const route: DistancesDeMarche = {
    vers(k) {
      if (!connues.has(k)) {
        const depuis = tileFromKey(k);
        const droits = airs ? atteints.flatMap((b) => { const d = droitAuBut(scene, depuis, b, env, cat); return d === undefined ? [] : [d + (b.distance ?? 0)]; }) : [];
        const couts = airs === 'vol' ? droits : [...droits, ...parReste.flatMap(({ reste, metres }) => { const cout = metres(depuis); return cout === null ? [] : [reste + porteeEnCases(cout, echelleDe(scene))]; })];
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
 *  `env.noStop` : traversées, jamais rendues. Par les `airs`, la ligne droite, quel que soit l'étage du but. PUR. */
export function distancesDeMarcheVers(scene: Scene, buts: readonly (Pt & { distance?: number })[], env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): DistancesDeMarche {
  if (scene.deplacement === 'libre') return distancesLibresVers(scene, buts, env, cat);
  const { noStop } = env, { airs, solides } = env.traverse ?? {};
  const dist = new Map<string, number>();
  const file: Pt[] = [];
  const graines = buts.filter((b) => !noStop?.has(key(b.x, b.y, pz(b))) && footFits(scene, b.x, b.y, pz(b), env, cat))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  const enVol = (k: string): number | undefined => {
    const de = tileFromKey(k);
    return airs && graines.length ? Math.min(...graines.map((b) => chebyshev(de, b) + (b.distance ?? 0))) : undefined;
  };
  if (airs === 'vol') return { vers: enVol };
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
  const distanceDe = (p: Pt): number => dist.get(key(p.x, p.y, pz(p)))!;
  /** La distance de `k` peut-elle encore baisser : un pas de nage a pu l'atteindre avant un pas de marche. */
  const provisoire = (k: string): boolean => !!env.nage && tete < file.length && distanceDe(file[tete]) + 1 < dist.get(k)!;
  return {
    vers(k) {
      while (!dist.has(k) || provisoire(k)) {
        if (tete === file.length) {
          if (semees === graines.length) break;
          semer(graines[semees].distance ?? 0);
          continue;
        }
        const p = file[tete++];
        const d = distanceDe(p);
        semer(d + 1);
        for (const [nk, n, cout] of pasDeMarche(scene, p, env, dist, cat, d, true)) {
          dist.set(nk, d + cout);
          ranger(file, tete, n, d + cout, distanceDe);
        }
      }
      if (noStop?.has(k) || (solides && !sArreteSurLaCase(scene, k, env, cat))) return undefined;
      const [aPied, droit] = [dist.get(k), enVol(k)];
      return aPied === undefined || droit === undefined ? aPied ?? droit : Math.min(aPied, droit);
    },
  };
}

/** `porteeDroite` au déplacement libre : ses positions utiles sont le contact de chaque corps et des points sur seize caps. */
function porteeDroiteLibre(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue): PorteeLibre {
  const marche = marcheLibre(scene, env, cat), corps = tousLesCorps(env), espace = espaceDeLaScene(scene, cat), cote = espace.coteDe(start) ?? 0;
  const auSol = (p: Pt): Pt[] => { const sol = marche.sol(p, cote); return sol === null ? [] : [{ ...p, z: espace.pointA(p, sol).z }]; };
  const limite = range - porteeEnCases(EN_DECA_M, echelleDe(scene));
  return new PorteeLibre((p) => {
    return distanceEntre(echelleDe(scene), start, p) <= range ? droitAuBut(scene, start, p, env, cat) : undefined;
  }, [
    start,
    ...RAYONNEMENT.flatMap((d) => [1, 0.5].flatMap((part) => auSol(aDistance(start, d.x, d.y, limite * part)))),
    ...corps.flatMap((c) => [...RAYONNEMENT.map((d) => ({ x: c.p.x + d.x, y: c.p.y + d.y })), start].flatMap((vers) => pointDeContact(scene, c, rayonDuMobile(scene, env, cat), vers, cat) ?? [])),
  ], range);
}

/** Les destinations que le mobile de `env` gagne en ligne droite (`droitAuBut`) depuis `start` jusqu'à `range` : seul
 *  l'arrêt exige une empreinte praticable et libre, à l'étage du départ. LDB 85 l.63, l.433 ; CRB 115 l.37, l.108 */
function porteeDroite(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue): Map<string, number> {
  if (scene.deplacement === 'libre') return porteeDroiteLibre(scene, start, range, env, cat);
  const dist = new Map<string, number>();
  for (let dy = -range; dy <= range; dy++)
    for (let dx = -range; dx <= range; dx++) {
      const p = pointDeCase(start.x + dx, start.y + dy, pz(start)), d = droitAuBut(scene, start, p, env, cat);
      if (d !== undefined) dist.set(key(p.x, p.y, pz(p)), d);
    }
  return dist;
}

/** Les destinations d'une Téléportation (`crochetDeTeleportation`) : celles d'un vol de `range`. */
export const flyReachable = (scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> =>
  porteeDroite(scene, start, range, { ...env, traverse: { ...env.traverse, airs: 'vol' } }, cat);

/** Le sens d'une poussée de `from` vers `target`, nul quand ils se superposent : le pas de grille (signe de dx/dy), sur une
 *  échelle continue le vecteur réel. */
export const sensDepuis = (from: Pt, target: Pt, echelle?: Echelle): { gx: number; gy: number } => {
  const [gx, gy] = [target.x - from.x, target.y - from.y];
  return estContinue(echelle) ? { gx, gy } : { gx: Math.sign(gx), gy: Math.sign(gy) };
};

/** Où s'arrête un corps projeté : sa place, les cases (au déplacement libre les unités) parcourues, ce qu'il heurte, son
 *  chemin tel que le lisent les zones traversées (`priseDeLaTraversee`) : les cases où il entre, étage compris, au déplacement libre
 *  les points de sa ligne, départ compris ; `chute`, les mètres dont il tombe au bout. */
interface Projection { dest: Pt; parcouru: number; heurte: 'obstacle' | 'occupant' | null; chemin: Pt[]; chute?: number }

/** La PROJECTION d'un corps posé en `depart` sur `distance` cases du pas de grille `sens`, pas forcé après pas forcé
 *  (`pasForce`) ; au déplacement libre, sa glissade (`MarcheDansLEspace.glisser`) dans cette direction, à l'écart de tous les
 *  corps d'`env`. Seule projection de la poussée et de la traction. LDB 47 l.479 ; LDB 15 l.80 */
function projeter(scene: Scene, depart: Pt, sens: { gx: number; gy: number }, distance: number, env: MoveEnv, cat: Catalogue): Projection {
  if ((!sens.gx && !sens.gy) || distance <= 0) return { dest: { ...depart }, parcouru: 0, heurte: null, chemin: [] };
  if (scene.deplacement === 'libre') {
    const { p, heurte, chute } = marcheLibre(scene, { rayonM: env.rayonM }, cat).glisser(depart, aDistance(depart, sens.gx, sens.gy, distance), tousLesCorps(env));
    const [bord, dest] = [p, chute?.p ?? p].map((q) => pointDeCase(q.x, q.y, pz(q))), parcouru = distanceEntre(echelleDe(scene), depart, dest);
    return { dest, parcouru: distance - parcouru < 1e-6 ? distance : parcouru, heurte, chemin: [{ ...depart }, bord, ...(chute ? [dest] : [])], ...(chute && { chute: chute.metres }) };
  }
  let dest = pointDeCase(depart.x, depart.y, pz(depart));
  const chemin: Pt[] = [];
  for (let parcouru = 0; parcouru < distance; parcouru++) {
    const pas = pasForce(scene, dest, sens, distance - parcouru, env, cat);
    if ('heurte' in pas) return { dest, parcouru, heurte: pas.heurte, chemin };
    dest = pas.p;
    chemin.push(dest);
    if (pas.chute !== undefined) return { dest, parcouru: Math.min(distance, parcouru + (env.foot ?? 1)), heurte: null, chemin, chute: pas.chute };
  }
  return { dest, parcouru: distance, heurte: null, chemin };
}

/** POUSSÉE en ligne : la cible recule de `tiles` cases d'un pas de grille `sens` (`sensDepuis`, `DIR8_DELTA`), au
 *  déplacement libre du vecteur `sens` (`projeter`). LDB 47 l.479 */
export function pushAway(
  scene: Scene, sens: { gx: number; gy: number }, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): Omit<Projection, 'parcouru'> & { pushed: number } {
  const { parcouru, ...r } = projeter(scene, target, sens, tiles, env, cat);
  return { ...r, pushed: parcouru };
}

/** Symétrique de `pushAway` : tire `target` VERS `anchor` de `tiles` cases au plus (Langue préhensile, LDB 85 l.213), sans
 *  jamais entrer dans la colonne d'`anchor`. Pur. */
export function pullToward(
  scene: Scene, anchor: Pt, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): Omit<Projection, 'parcouru' | 'heurte'> & { pulled: number } {
  const sens = sensDepuis(target, anchor, echelleDe(scene));
  const libre = scene.deplacement === 'libre', course = libre ? Math.min(tiles, Math.hypot(sens.gx, sens.gy)) : tiles;
  const blocked = libre ? env.blocked : new Set([...env.blocked, ...scene.layers.map(({ z }) => key(anchor.x, anchor.y, z))]);
  const { parcouru, heurte: _, ...r } = projeter(scene, target, sens, course, { ...env, blocked }, cat);
  return { ...r, pulled: parcouru };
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
 *  est validé en amont.) Au déplacement libre, ceux de l'espace de la scène. Tout droit quand `env` le permet
 *  (`droitAuBut`). PUR. */
export function cheminsDepuis(scene: Scene, depart: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): CheminsDepuis {
  const airs = env.traverse?.airs, aPied = airs === 'vol' ? null : cheminsAPied(scene, depart, env, cat);
  if (aPied && !airs) return aPied;
  return {
    depart,
    vers: (but) => (airs === 'vol' || droitAuBut(scene, depart, but, env, cat) !== undefined
      ? trajetDroit(scene, depart, but).map((p) => (p.z === undefined && depart.z ? { ...p, z: depart.z } : p)) : aPied!.vers(but)),
  };
}

/** Les chemins de marche de `cheminsDepuis`, au travers des `solides` sur une grille. */
function cheminsAPied(scene: Scene, depart: Pt, env: MoveEnv, cat: Catalogue): CheminsDepuis {
  if (scene.deplacement === 'libre') return marcheLibre(scene, env, cat).cheminsDepuis(depart, { corps: env.corps });
  const { blocked, foot = 1, sautPermis, swim, traverse } = env;
  const edges = wallEdges(scene);
  const debut = pointDeCase(depart.x, depart.y, pz(depart));
  const came = new Map<string, string | null>([[key(debut.x, debut.y, pz(debut)), null]]), couts = new Map([[key(debut.x, debut.y, pz(debut)), 0]]);
  const file: Pt[] = [debut];
  let tete = 0;
  const coutDe = (p: Pt): number => couts.get(key(p.x, p.y, pz(p)))!;
  const etendre = (p: Pt): void => {
    const de = key(p.x, p.y, pz(p));
    for (const n of neighborsOf(scene, p, cat, swim, traverse)) {
      const k = key(n.x, n.y, pz(n)), cout = couts.get(de)! + (env.nage ? coutDuPas(scene, n, env, cat) : 1);
      if ((couts.get(k) ?? Infinity) <= cout) continue;
      if (foot > 1 ? !footFits(scene, n.x, n.y, pz(n), env, cat, true) : !admisSurLaCase(scene, n.x, n.y, pz(n), env, cat)) continue;
      came.set(k, de);
      couts.set(k, cout);
      if (foot > 1 || !blocked.has(k)) ranger(file, tete, n, cout, coutDe);
    }
    for (const n of jumpNeighbors(scene, p, env, edges, cat)) {
      const k = key(n.x, n.y, pz(n)), cout = couts.get(de)! + 1;
      if (came.has(k) || (sautPermis && !sautPermis(p, n))) continue;
      came.set(k, de);
      couts.set(k, cout);
      ranger(file, tete, n, cout, coutDe);
    }
  };
  return {
    depart,
    vers(but) {
      const k = key(but.x, but.y, pz(but));
      while (tete < file.length && (!came.has(k) || (env.nage && coutDe(file[tete]) + 1 < couts.get(k)!))) etendre(file[tete++]);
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

