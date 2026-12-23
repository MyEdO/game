/** Déplacement sur grille : BFS pour cases atteignables et chemins. */
import { Scene, isWalkable, edgeOf, surfaceLink, climbEdgeBetween, wallIsOpen, heightAt, solSepare } from './scene';
import { STEP_MAX_M } from './relief';
import { hasAutoClimb, hasClimbFullSpeed } from '../../engine/traits/dispatch';
import { mouvementDeVol } from '../../engine/encumbrance';
import type { Combatant } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { DIR8_ORDER } from '../../geometry/dir8';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { chebyshev } from '../../engine/grid';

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

/** La case `p` est un espace clos : ses voisines fermées (`walkNeighbors`) atteignent le seuil maison `espace-clos-seuil`.
 *  Lu pour l'attaquant (`attackEnv`), pour le pareur (`defenseEnv`) et pour l'Encerclé (`estEncerclee`). LDB 14 l.74 ;
 *  CRB 036 l.168, l.195 */
export function estUnEspaceClos(scene: Scene, p: Pt, cat: Catalogue): boolean {
  return DIR8_ORDER.length - walkNeighbors(scene, p, cat).length >= regle('espace-clos-seuil', cat);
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
function jumpNeighbors(scene: Scene, p: Pt, jump: number, blocked: Set<string>, foot: number, edges: Set<string>, cat: Catalogue, swim?: ReadonlySet<string>): Pt[] {
  if (jump < 2) return [];
  const z = pz(p);
  const out: Pt[] = [];
  for (const [dx, dy] of CARDINALS) {
    for (let d = 1; d <= jump; d++) {
      const avant = { x: p.x + dx * (d - 1), y: p.y + dy * (d - 1), z };
      if (pasMure(edges, avant, dx, dy, foot)) break;
      const x = p.x + dx * d, y = p.y + dy * d;
      if (!footFits(scene, x, y, z, foot, SANS_OBSTACLE, cat, swim)) continue;
      if (d > 1 && footFits(scene, x, y, z, foot, blocked, cat, swim) && Math.abs(heightAt(scene, x, y, z) - heightAt(scene, p.x, p.y, z)) <= STEP_MAX_M) out.push(pointDeCase(x, y, z));
      break;
    }
  }
  return out;
}

/** Les atterrissages de SAUT depuis `depart` (`jumpNeighbors`), sous les mêmes contraintes que `pathTo` : la garde
 *  d'un saut demandé hors du pathfinder (`marcheDuGroupe.sauter`, `noyau/saut.ts`). */
export function atterrissagesDeSaut(scene: Scene, depart: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Pt[] {
  return jumpNeighbors(scene, depart, env.jump ?? 0, env.blocked, env.foot ?? 1, wallEdges(scene), cat, env.swim);
}

/**
 * L'empreinte N×N ancrée en (x, y, z) (coin NO) tient-elle ? Toutes ses tuiles (au même étage)
 * doivent être walkable (terrain/bâtiment) ET non bloquées. Pour `foot=1`, vérifie juste la tuile.
 * Permet à une grande créature de NE PAS se faufiler dans un couloir d'1 tuile (LDB 15 l.12).
 */
export function footFits(scene: Scene, x: number, y: number, z: number, foot: number, blocked: Set<string>, cat: Catalogue, swim?: ReadonlySet<string>): boolean {
  if (foot <= 1) return isWalkable(scene, x, y, z, swim, cat) && !blocked.has(key(x, y, z));
  for (let dy = 0; dy < foot; dy++)
    for (let dx = 0; dx < foot; dx++) {
      if (!isWalkable(scene, x + dx, y + dy, z, swim, cat) || blocked.has(key(x + dx, y + dy, z))) return false;
    }
  return true;
}

/**
 * Contraintes de déplacement d'un mover sur la grille. Objet UNIQUE passé en dernier argument à
 * toutes les fonctions de portée/chemin — chacune lit le sous-ensemble pertinent, les champs inertes
 * sont ignorés. Côté combat, assemblé en UN point par `moveEnv(battle, mover)` (combatGeometry).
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
 *               Assemblé par `moveEnv(battle, mover)` via `requiredTerrains(mover)`.
 * - `traverse`: capacités de TRAVERSÉE (`TraverseCapability` — Grimpant) — `reachable`/`pathTo` seulement.
 *               Assemblée par `moveEnv(battle, mover)` via `climbTraverseFor(mover.traits)`.
 */
export interface MoveEnv {
  blocked: Set<string>;
  foot?: number;
  noStop?: Set<string>;
  jump?: number;
  sautPermis?: (de: Pt, vers: Pt) => boolean;
  swim?: ReadonlySet<string>;
  traverse?: TraverseCapability;
}

/** `TraverseCapability` d'un mover, dérivée UNE fois de ses traits (Grimpant) — SOURCE UNIQUE consommée
 *  par `moveEnv`. undefined = aucune capacité de traversée (le sol nu byte-identique à l'ancien `MoveEnv`). */
export function climbTraverseFor(traits: Combatant['traits'], cat: Catalogue = catalogueDuProcessus()): TraverseCapability | undefined {
  return hasAutoClimb(traits, cat) ? { climb: true, climbFullSpeed: hasClimbFullSpeed(traits, cat) } : undefined;
}

/**
 * Cases atteignables depuis `start` en au plus `range` pas, en évitant les
 * cases occupées par `env.blocked`. Retourne une map clé→distance.
 */
export function reachable(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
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
  const { blocked, foot = 1, swim, traverse } = env;
  const out: [string, Pt][] = [];
  for (const n of neighborsOf(scene, p, cat, swim, traverse)) {
    const k = key(n.x, n.y, pz(n));
    if (!vus.has(k) && footFits(scene, n.x, n.y, pz(n), foot, blocked, cat, swim)) out.push([k, n]);
  }
  return out;
}

/** Distances de marche jusqu'au plus proche des `buts`, sous `env` : `vers(clé)`, ou undefined hors de portée. */
export interface DistancesDeMarche {
  vers(k: string): number | undefined;
}

/** Distances de marche de toute case au plus proche des `buts` sous `env` : UN parcours en largeur parti de tous les buts
 *  à la fois (l'arête marchable est symétrique, `walkComponentsUncached` : la distance d'une case OÙ L'EMPREINTE TIENT aux
 *  buts est celle des buts à elle ; un départ où elle ne tient pas, que `reachable` pose à 0, n'est jamais atteint :
 *  sa distance est 1 + celle du plus proche de ses voisins de pas). Un but où l'empreinte ne tient pas, ou interdit à
 *  l'arrêt (`env.noStop`), n'en est pas un ; `distance` : ce qui reste à faire de lui, 0 sans elle. Borné par la demande : le parcours n'avance que jusqu'à la case demandée, et une case hors de la composante des buts l'épuise.
 *  `env.noStop` : traversées, jamais rendues. PUR. */
export function distancesDeMarcheVers(scene: Scene, buts: readonly (Pt & { distance?: number })[], env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): DistancesDeMarche {
  const { blocked, foot = 1, noStop, swim } = env;
  const dist = new Map<string, number>();
  const file: Pt[] = [];
  const graines = buts.filter((b) => !noStop?.has(key(b.x, b.y, pz(b))) && footFits(scene, b.x, b.y, pz(b), foot, blocked, cat, swim))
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

/**
 * Vol (LDB 85 l.433) : destinations en LIGNE DIRECTE jusqu'à `range` cases — « elle ignore tous les
 * terrains, obstacles et personnages qui s'interposent » ; seul l'ATTERRISSAGE exige une empreinte
 * praticable et libre. Coût = distance de Tchebychev (déplacement libre dans les airs).
 */
export function flyReachable(scene: Scene, start: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  const { blocked, foot = 1, noStop, swim } = env;
  const dist = new Map<string, number>();
  const sz = pz(start); // le vol reste à l'étage du voltigeur (l'atterrissage doit y tenir)
  dist.set(key(start.x, start.y, sz), 0);
  for (let dy = -range; dy <= range; dy++)
    for (let dx = -range; dx <= range; dx++) {
      if (!dx && !dy) continue;
      const nx = start.x + dx;
      const ny = start.y + dy;
      if (!footFits(scene, nx, ny, sz, foot, blocked, cat, swim)) continue; // l'atterrissage doit tenir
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

/** Le sens d'une poussée : le pas de grille de `from` vers `target` (signe de dx/dy), nul quand ils se superposent. */
export const sensDepuis = (from: Pt, target: Pt): { gx: number; gy: number } => ({ gx: Math.sign(target.x - from.x), gy: Math.sign(target.y - from.y) });

/**
 * POUSSÉE en ligne : la cible recule de `tiles` cases d'un pas de grille `sens` (`sensDepuis`, `DIR8_DELTA`), en
 * s'arrêtant devant la première case infranchissable ou qu'un plancher sépare de la précédente (`solEntre`)
 * (`heurte: 'obstacle'`), ou occupée (`'occupant'`). Renvoie la case
 * d'arrivée et le nombre de cases parcourues. LDB 47 l.479
 */
export function pushAway(
  scene: Scene, sens: { gx: number; gy: number }, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): { dest: Pt; pushed: number; heurte: 'obstacle' | 'occupant' | null } {
  const { blocked } = env;
  const tz = pz(target); // la poussée glisse au même étage que la cible
  if ((!sens.gx && !sens.gy) || tiles <= 0) return { dest: { ...target }, pushed: 0, heurte: null };
  let cur = { x: target.x, y: target.y };
  let pushed = 0;
  for (let i = 0; i < tiles; i++) {
    const next = { x: cur.x + sens.gx, y: cur.y + sens.gy };
    const heurte = !isWalkable(scene, next.x, next.y, tz, undefined, cat) || solEntre(scene, { ...cur, z: tz }, { ...next, z: tz }, cat) ? 'obstacle' : blocked.has(key(next.x, next.y, tz)) ? 'occupant' : null;
    if (heurte) return { dest: pointDeCase(cur.x, cur.y, tz), pushed, heurte };
    cur = next;
    pushed++;
  }
  return { dest: pointDeCase(cur.x, cur.y, tz), pushed, heurte: null };
}

/** Symétrique de `pushAway` : tire `target` VERS `anchor` (Langue préhensile, LDB 85 l.213 — la proie de
 *  Taille inférieure est « entraînée vers la créature »). Avance pas à pas le long de la ligne target→anchor,
 *  jusqu'à `tiles` cases, en s'arrêtant AVANT la case de l'anchor (rester adjacent) et AVANT tout obstacle, plancher
 *  (`solEntre`) ou case occupée (donc avant l'empreinte d'un grand anchor, dont les tuiles sont dans `env.blocked`). Pur. */
export function pullToward(
  scene: Scene, anchor: Pt, target: Pt, tiles: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus(),
): { dest: Pt; pulled: number } {
  const { blocked } = env;
  const sx = Math.sign(anchor.x - target.x);
  const sy = Math.sign(anchor.y - target.y);
  const tz = pz(target); // la traction glisse au même étage que la proie
  if ((!sx && !sy) || tiles <= 0) return { dest: { ...target }, pulled: 0 };
  let cur = { x: target.x, y: target.y };
  let pulled = 0;
  for (let i = 0; i < tiles; i++) {
    const next = { x: cur.x + sx, y: cur.y + sy };
    if ((next.x === anchor.x && next.y === anchor.y) || !isWalkable(scene, next.x, next.y, tz, undefined, cat)
      || solEntre(scene, { ...cur, z: tz }, { ...next, z: tz }, cat) || blocked.has(key(next.x, next.y, tz))) break;
    cur = next;
    pulled++;
  }
  return { dest: pointDeCase(cur.x, cur.y, tz), pulled };
}

/** Le pas de `from` à `to` n'approche-t-il pas `foe` (Tchebychev) ? LDB 15 l.68 ; CRB 021 l.278 */
export const nApprochePas = (from: Pt, to: Pt, foe: Pt): boolean => chebyshev(to, foe) >= chebyshev(from, foe);

/** Cases atteignables pour une FUITE (LDB 15 l.68 : « dans la direction OPPOSÉE à celle de
 *  votre adversaire ») : la portée de Course (`range`) restreinte aux cases qui n'APPROCHENT PAS `foe` —
 *  leur distance de Tchebychev à l'adversaire doit être ≥ à celle de la case de départ. Pur. */
export function fleeReachable(scene: Scene, from: Pt, foe: Pt, range: number, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  return new Map([...reachable(scene, from, range, env, cat)].filter(([k]) => nApprochePas(from, tileFromKey(k), foe)));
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
 *  est validé en amont.) PUR. */
export function cheminsDepuis(scene: Scene, depart: Pt, env: MoveEnv, cat: Catalogue = catalogueDuProcessus()): CheminsDepuis {
  const { blocked, foot = 1, jump = 0, sautPermis, swim, traverse } = env;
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
      if (foot > 1 && !footFits(scene, n.x, n.y, pz(n), foot, blocked, cat, swim)) continue;
      came.set(k, de);
      if (foot > 1 || !blocked.has(k)) file.push(n);
    }
    for (const n of jumpNeighbors(scene, p, jump, blocked, foot, edges, cat, swim)) {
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

export function manhattan(a: Pt, b: Pt): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

