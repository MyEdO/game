/**
 * BUILDER de TOITS — produit les éléments `roof` du pivot (cf. ./types) en PANS CONTINUS, DÉRIVÉS
 * d'une MASSE de bâtiment (#823 : remplace le toit authoré à la main — rectangles+axe+égout+pente
 * écrits par l'auteur). L'auteur ne déclare que l'INTENTION (`BuildingMass` : emprise, niveaux,
 * profil, pente en DEGRÉS, matériau) ; la géométrie entière (pans, faîte, noues, croupes, pignons) se
 * DÉRIVE d'une formule UNIQUE :
 *   `hauteur(case) = hauteurÉgout + distance(case, bord de la masse) × métresParCase × tan(pente)`
 * — `hip` mesure la distance de TCHEBYCHEV au bord de l'emprise RÉELLE (pas sa boîte englobante) :
 * un pan plan par côté d'emprise, arêtiers à 45° aux angles sortants et noues à 45° aux angles
 * rentrants — le squelette droit d'une emprise rectiligne, y compris sur un corps en L ; `gable`/`shed` mesurent la distance UNIQUEMENT
 * perpendiculairement à l'axe de faîtage (portée LOCALE par tranche le long du faîtage — une jupe plus
 * étroite qu'une aile voisine obtient sa propre portée) ; un `shed` d'égout `cour` mesure la distance de
 * Tchebychev aux seuls bords de ses cours (`coursDe`) : un appentis qui en fait le tour, égout côté cour,
 * faîte contre le bord extérieur, noues à 45° aux angles. La distance se mesure sur le DOMAINE du
 * GROUPE DE NAPPE (`resolveNappes` : masses d'un même corps, même `z`, même égout mesuré, cellules
 * 4-adjacentes), qui vaut l'emprise de la masse dès qu'elle est seule — au joint de deux masses d'un
 * groupe, le versant continue au lieu de retomber deux fois à l'égout. Une masse dont le profil
 * diffère de celui du groupe garde aussi le SIEN : sa hauteur est le plus haut des deux champs
 * (`ChampDeCases.propre`), et la noue suit leur intersection.
 *
 * Les cellules coplanaires ADJACENTES fusionnent en UN polygone de pan, et les cellules-SELLES (non
 * planes, aux arêtiers/noues diagonaux) sont SCINDÉES en 2 triangles le long de la diagonale de crête,
 * chaque triangle rejoignant le pan de son côté → arêtiers nets, UNE teinte par pan. Expose aussi les
 * VÉRITÉS DE SCÈNE (visible, roofOccupied — cutaway). PUR et projection-agnostique : géométrie en
 * unités de GRILLE + MÈTRES (`GP`).
 *
 * Une nappe à VERSANTS DROITS (`gable`, `shed`) émet aussi ses FERMETURES DE COMBLE (`gableEnds`) —
 * une croupe (`hip`) n'en a aucune, ses rampants rejoignent déjà chaque bord. Ce sont des
 * pièces de la NAPPE — même `rule` de dégagement que ses pans, donc jamais un pignon qui reste quand
 * son toit part — dont la MATIÈRE est celle du MUR qu'elles prolongent (`closureAppearance`, face
 * `domain:'structure'`), lue à l'apparence d'arête du noyau (`apparenceDArete`, `../facades`). Ce module tient
 * aussi le voisinage d'arête (`WALL_NB`), SOURCE UNIQUE relue par `./ornements.ts`.
 */
import {
  heightAt,
  type ArchitectureBody,
  type CellSide,
  type BuildingMass,
  type Scene,
  type SceneDesToits,
  type WallSeg,
  type WallSide,
} from '../scene';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { memoByRef, memoByRefDeps } from '../sceneMemo';
import { aretesA } from '../wallIndex';
import { coursDe, effectiveArchitecture, localCrossSpans, penteDeComble, toitureEffective } from '../../sceneEdit';
import { roofMaterial } from './matieres';
import { buildingRoofMaterial, massFootprintCells } from '../buildings';
import { aveugles, casesCouvertes, empriseResolue } from './emprises';
import { trianglesDuPolygone } from './worldTris';
import { coupeSelonLEcart, pointDEcartNul } from '../../../geometry/contour';
import { apparenceDArete, edgeKey, facadeEdges, facadeWallFeatureAppearance } from '../facades';
import { WALL_H_M } from '../iso';
import { roomTilesById, isRoomZone, occupiedRoomIds, roomTiles } from '../rooms';
import { cutawayForSection, spaceCellKey, type ClearedSpace } from './architectureVisibility';
import type { Face, GP, RoofEl } from './types';
import { viewedBuilder, type Viewed, type ViewRule } from './viewTruth';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { parUnitesDeCode } from '../../../lib/ordre.mjs';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';

const EPS = 1e-9;

/** VOLUME de l'avant-toit piloté par la DONNÉE matériau (`RoofMaterialDef`) : `overhang` = run du
 *  soffite au-delà de l'égout, en CASES (`buildRoofs` y convertit `eaveOverhangM` par `metresPerTile`) ;
 *  sa chute suit la pente du pan qu'il prolonge, coplanaire. `fasciaDrop` = hauteur (m) de la planche de
 *  rive verticale (0 ⇒ pas de fascia). Les TONS (soffite/fascia) se résolvent par `part` à la matière —
 *  le builder ne produit que la GÉOMÉTRIE (faces `part:'soffite'`/`'fascia'`). */
export interface EaveSpec {
  overhang: number;
  fasciaDrop: number;
  /** La case `(x, y)` que couvre le toit d'un voisin du même niveau, assez haut pour que le débord le perce : l'égout
   *  qui la borde ne déborde pas, aucun débord ne s'y prolonge (le toit bute sur son mitoyen). MyEdO/game#6515 */
  mitoyen?: (x: number, y: number) => boolean;
}

/** Forme RÉSOLUE (jamais l'authoring brut) : `ridge` toujours tranché (défaut = long axe appliqué par
 *  l'appelant), `pitch` toujours en MÈTRES PAR CASE de distance (dérivé de l'angle authoré × échelle de
 *  scène par l'appelant — `roofPans` ne connaît que la géométrie, jamais les degrés). `eaveSide` ne sert
 *  qu'à `shed` (côté d'égout bas déclaré, ou `cour`, sans défaut deviné). */
export interface RoofShapeSpec {
  profile: 'gable' | 'hip' | 'shed' | 'flat';
  ridge: 'x' | 'y';
  pitch: number;
  eaveHeightM: number;
  eaveSide?: BuildingMass['eaveSide'];
}

type VXY = { x: number; y: number };
const vk = (x: number, y: number) => `${x},${y}`;

/** Axe de faîtage RÉSOLU : celui authoré, sinon le LONG axe de l'emprise réelle (jamais sa boîte
 *  englobante seule — mais bbox et emprise coïncident sur l'axe qui compte ici). Une masse carrée sans
 *  `ridge` authoré est refusée EN AMONT (`validateBuildingMasses`, `noyau/mapSpec.ts`) : ce repli 'x' ne
 *  sert qu'à ne jamais planter sur une donnée déjà validée. */
export function resolveMassRidge(mass: Pick<BuildingMass, 'ridge'>, cells: ReadonlySet<string>): 'x' | 'y' {
  if (mass.ridge) return mass.ridge;
  const coords = [...cells].map((k) => k.split(',').map(Number) as [number, number]);
  const w = Math.max(...coords.map(([x]) => x)) - Math.min(...coords.map(([x]) => x));
  const h = Math.max(...coords.map(([, y]) => y)) - Math.min(...coords.map(([, y]) => y));
  return w >= h ? 'x' : 'y';
}

// ── Dérivation de HAUTEUR : une seule formule, trois lectures de « distance au bord » ────────────────
type Dir = readonly [number, number];
const ALL4: Dir[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Arête de BORD de l'emprise : le côté d'une case dont la voisine est DEHORS. C'est la ligne
 *  d'égout, celle d'où la nappe monte. */
interface BoundarySeg { x0: number; y0: number; x1: number; y1: number }

/** Arêtes de BORD d'une emprise quelconque (L, U, anneau — chacune de leurs lignes d'égout) : les côtés de ses cases
 *  dont la voisine est `dehors`, hors de l'emprise à défaut. */
function boundarySegs(cells: ReadonlySet<string>, dehors: (key: string) => boolean = (key) => !cells.has(key)): BoundarySeg[] {
  const segs: BoundarySeg[] = [];
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    if (dehors(vk(x, y - 1))) segs.push({ x0: x, y0: y, x1: x + 1, y1: y });
    if (dehors(vk(x, y + 1))) segs.push({ x0: x, y0: y + 1, x1: x + 1, y1: y + 1 });
    if (dehors(vk(x - 1, y))) segs.push({ x0: x, y0: y, x1: x, y1: y + 1 });
    if (dehors(vk(x + 1, y))) segs.push({ x0: x + 1, y0: y, x1: x + 1, y1: y + 1 });
  }
  return segs;
}

/** Arêtes de bord d'une emprise qui entourent ses COURS (`coursDe`) : les lignes d'égout d'un appentis de cour. */
function segsDeCour(cells: ReadonlySet<string>): BoundarySeg[] {
  const cours = coursDe(cells);
  return boundarySegs(cells, (key) => cours.has(key));
}

/** La forme est-elle un appentis de COUR : un `shed` dont l'égout fait le tour des cours de son emprise ? */
const estDeCour = (shape: Pick<RoofShapeSpec, 'profile' | 'eaveSide'>): boolean => shape.profile === 'shed' && shape.eaveSide === 'cour';

/** Profondeur (en cases) d'un point QUELCONQUE sous une croupe ou un appentis de cour : sa distance de Tchebychev à la
 *  ligne d'égout la plus proche, la seule lecture de profondeur du module. `Infinity` sans ligne d'égout. */
function depthToEave(v: VXY, segs: readonly BoundarySeg[]): number {
  let best = Infinity;
  for (const s of segs) {
    const dx = s.x0 === s.x1 ? Math.abs(v.x - s.x0) : Math.max(0, s.x0 - v.x, v.x - s.x1);
    const dy = s.y0 === s.y1 ? Math.abs(v.y - s.y0) : Math.max(0, s.y0 - v.y, v.y - s.y1);
    best = Math.min(best, Math.max(dx, dy));
  }
  return best;
}

/** Portée locale ENCADRANT un sommet de grille `v` : union des tranches de part et d'autre (`along−1`,
 *  `along`) — un sommet est le coin de deux tranches, sa montée se lit sur la plus enveloppante. */
function crossSpanAt(v: VXY, rows: Map<number, { lo: number; hi: number }>, axis: 'x' | 'y'): { lo: number; hi: number } {
  // Un sommet ENTIER est le coin de deux tranches (`along-1`, `along`) ; un point INTERMÉDIAIRE
  // n'appartient qu'à la sienne — `ceil-1`/`floor` rendent l'une et l'autre sans cas particulier.
  const along = axis === 'x' ? v.x : v.y;
  const cands = [rows.get(Math.ceil(along) - 1), rows.get(Math.floor(along))]
    .filter((r): r is { lo: number; hi: number } => !!r);
  return { lo: Math.min(...cands.map((r) => r.lo)), hi: Math.max(...cands.map((r) => r.hi)) };
}

/** Montée (m) d'un sommet de grille `v` pour l'emprise `cells` — LA formule (doc de tête), lue selon le
 *  profil : `hip` = distance de Tchebychev au bord ; `gable` = portée locale ⊥ `ridge`, DEUX côtés ; `shed` =
 *  portée locale ⊥ à l'axe d'égout déclaré, UN SEUL côté (0 à l'égout, montée vers l'intérieur), ou, d'égout `cour`,
 *  distance de Tchebychev au bord des cours de l'emprise (0 sans cour) ; `flat` = 0 partout. SOURCE UNIQUE — toute hauteur de toit y passe, par le champ d'une nappe (`fieldHeightAt`). */
export function riseAt(v: VXY, cells: ReadonlySet<string>, shape: RoofShapeSpec, cache?: ChampDeCases['cache']): number {
  if (shape.profile === 'flat') return 0;
  if (shape.profile === 'hip') return depthToEave(v, cache?.segs ?? boundarySegs(cells)) * shape.pitch;
  if (shape.profile === 'gable') {
    const rows = cache?.rows ?? localCrossSpans(cells, shape.ridge);
    const { lo, hi } = crossSpanAt(v, rows, shape.ridge);
    const cross = shape.ridge === 'x' ? v.y : v.x;
    return Math.min(cross - lo, hi - cross) * shape.pitch;
  }
  if (shape.eaveSide === 'cour') {
    const profondeur = depthToEave(v, cache?.segs ?? segsDeCour(cells));
    return Number.isFinite(profondeur) ? profondeur * shape.pitch : 0;
  }
  // shed : l'axe croisé est celui perpendiculaire au côté d'égout déclaré (N/S ⇒ axe 'x', E/O ⇒ 'y').
  const axis: 'x' | 'y' = shape.eaveSide === 'N' || shape.eaveSide === 'S' ? 'x' : 'y';
  const rows = cache?.rows ?? localCrossSpans(cells, axis);
  const { lo, hi } = crossSpanAt(v, rows, axis);
  const cross = axis === 'x' ? v.y : v.x;
  const lowIsSmallSide = shape.eaveSide === 'N' || shape.eaveSide === 'O';
  return (lowIsSmallSide ? cross - lo : hi - cross) * shape.pitch;
}

/** CHAMP DE HAUTEUR d'une nappe : le DOMAINE sur lequel la hauteur se lit, la forme qui la lit, et le
 *  cache de la lecture. Le domaine est DISTINCT des cellules qu'une masse PAVE : plusieurs masses
 *  d'un même groupe de nappe (`resolveNappes`) émettent chacune leurs pans sur LEURS cellules en
 *  lisant le MÊME champ — au joint, le versant continue et la noue s'ouvre à l'angle rentrant du domaine. Domaine = cellules
 *  de la masse ⇒ le champ est exactement `riseAt(v, cells, shape)`.
 *
 *  `propre` = le champ SOLO d'une masse dont le profil diffère de celui de son groupe (un `gable` ou un
 *  `shed` dans un champ `hip`) : sur l'emprise de cette masse, la hauteur est le plus haut des deux
 *  champs — ses pignons montent à SA pente, et la noue suit l'intersection des deux nappes. */
export interface ChampDeCases {
  domain: ReadonlySet<string>;
  shape: RoofShapeSpec;
  cache: { rows?: Map<number, { lo: number; hi: number }>; segs?: readonly BoundarySeg[] };
  propre?: ChampDeCases;
  /** Le pavage RAFFINE-t-il au demi-pas (cf. `roofPans`) ? Décidé UNE fois pour tout le domaine : toutes les
   *  masses d'un groupe coupent leurs cases aux mêmes demi-sommets, sans quoi une arête commune ne serait
   *  vue que d'un côté (fente). */
  demiPas: boolean;
}

/** Une case de pavage est-elle PLATE sous la hauteur `h` (ses quatre coins à la même cote) ? */
const caseAPlat = (h: (v: VXY) => number, x: number, y: number): boolean => {
  const h0 = h({ x, y });
  return [[1, 0], [0, 1], [1, 1]].every(([dx, dy]) => Math.abs(h({ x: x + dx, y: y + dy }) - h0) < EPS);
};

/** Le demi-pas d'un domaine : une forme pentue dont une case au moins est plate sous la hauteur de la masse
 *  qui la pave (`hauteurDe`) — le faîtage d'une portée IMPAIRE tombe alors entre deux sommets entiers. */
function demiPasDu(profile: RoofShapeSpec['profile'], cells: Iterable<string>, hauteurDe: (key: string) => (v: VXY) => number): boolean {
  if (profile === 'flat') return false;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    if (caseAPlat(hauteurDe(key), x, y)) return true;
  }
  return false;
}

/** Champ d'un domaine + d'une forme. */
function roofField(domain: ReadonlySet<string>, shape: RoofShapeSpec): ChampDeCases {
  const cache: ChampDeCases['cache'] = shape.profile === 'hip' ? { segs: boundarySegs(domain) }
    : shape.profile === 'gable' ? { rows: localCrossSpans(domain, shape.ridge) }
    : estDeCour(shape) ? { segs: segsDeCour(domain) }
    : shape.profile === 'shed' ? { rows: localCrossSpans(domain, shape.eaveSide === 'N' || shape.eaveSide === 'S' ? 'x' : 'y') }
    : {};
  const field: ChampDeCases = { domain, shape, cache, demiPas: false };
  const h = (v: VXY) => fieldHeightAt(field, v);
  return { ...field, demiPas: demiPasDu(shape.profile, domain, () => h) };
}

/** Forme d'un champ de CONTOUR : un pignon dont le faîte fait l'angle `faiteDeg` (°, de +x vers +y), à `pitch` mètres
 *  de montée par case de distance au faîte, sur l'égout `eaveHeightM` (m). */
export interface FormeDeContour {
  profile: 'gable';
  faiteDeg: number;
  pitch: number;
  eaveHeightM: number;
}

/** CHAMP DE CONTOUR d'une nappe d'emprise (`Scene.emprises`) : le contour de l'emprise et sa ligne de faîtage (de `de`
 *  à `a`), au repère des coins de case, sa demi-portée (cases) et sa forme. La hauteur y est l'égout plus la pente fois
 *  ce qui reste de la demi-portée à la distance de la ligne de faîtage (`fieldHeightAt`). */
export interface ChampDeContour {
  contour: readonly VXY[];
  faite: { de: VXY; a: VXY };
  demiPortee: number;
  shape: FormeDeContour;
}

/** CHAMP DE HAUTEUR d'une nappe : de cases (`ChampDeCases`, une masse de corps) ou de contour (`ChampDeContour`, une
 *  emprise). */
export type RoofField = ChampDeCases | ChampDeContour;

/** La forme que SUIT la nappe : celle d'un champ de contour ; sur un champ de cases, la sienne quand la masse garde son
 *  profil en enveloppe, celle du champ commun sinon — c'est elle que portent les éléments de toit et le cap d'un
 *  ornement de faîte. */
export function formeDeLaNappe(field: ChampDeCases): RoofShapeSpec;
export function formeDeLaNappe(field: RoofField): RoofShapeSpec | FormeDeContour;
export function formeDeLaNappe(field: RoofField): RoofShapeSpec | FormeDeContour {
  return 'contour' in field ? field.shape : (field.propre ?? field).shape;
}

/** Distance signée (cases) du point `v` à la ligne de faîtage `faite`, positive à gauche de `de` → `a`. */
function auFaite(faite: ChampDeContour['faite'], v: VXY): number {
  const [dx, dy] = [faite.a.x - faite.de.x, faite.a.y - faite.de.y];
  return ((v.y - faite.de.y) * dx - (v.x - faite.de.x) * dy) / Math.hypot(dx, dy);
}

/** Le point `v` (repère des coins de case) touche-t-il une case de `cells` ? */
const toucheLesCases = (cells: ReadonlySet<string>, v: VXY): boolean => {
  for (const x of new Set([Math.ceil(v.x) - 1, Math.floor(v.x)]))
    for (const y of new Set([Math.ceil(v.y) - 1, Math.floor(v.y)])) if (cells.has(vk(x, y))) return true;
  return false;
};

/** Hauteur (m) du champ commun, sans le champ `propre` — l'une des deux nappes d'une enveloppe. */
const heightOfBase = (field: ChampDeCases, v: VXY): number =>
  field.shape.eaveHeightM + riseAt(v, field.domain, field.shape, field.cache);

/** Hauteur (m) d'un point de grille DANS un champ — LA lecture unique des consommateurs de hauteur
 *  de toit (pavage, pignons, ornements de faîte `./ornements.ts`, décors posés sur le toit `../facades`). */
export function fieldHeightAt(field: RoofField, v: VXY): number {
  if ('contour' in field) return field.shape.eaveHeightM + field.shape.pitch * Math.max(0, field.demiPortee - Math.abs(auFaite(field.faite, v)));
  const base = heightOfBase(field, v);
  return field.propre && toucheLesCases(field.propre.domain, v) ? Math.max(base, fieldHeightAt(field.propre, v)) : base;
}

/** Écart (m) entre les deux nappes d'une enveloppe au point `v` — positif là où le champ commun domine.
 *  `undefined` hors enveloppe : le champ n'a qu'une nappe. */
function ecartDEnveloppe(field: ChampDeCases, v: VXY): number | undefined {
  return field.propre ? heightOfBase(field, v) - fieldHeightAt(field.propre, v) : undefined;
}

/** Un pan servi : sa face de pente (`face`), ses faces (la sienne, puis les soffites et fascias de ses rives et
 *  égouts) et le GRADIENT de son plan (`gx`, `gy` : montée en mètres par case vers +x et +y). */
export interface RoofPanGeometry {
  id: string;
  face: Face;
  faces: Face[];
  gx: number;
  gy: number;
}

/** Pièce PLANE du pavage (quad de cellule coplanaire, ou triangle issu d'une selle), sommets en ordre
 *  HORAIRE grille + gradient du plan (montée par +x / +y). */
interface Piece {
  pts: VXY[];
  gx: number;
  gy: number;
}

/** Orientation de la pente DESCENDANTE d'un plan (teinte du pan) : gx>0 : monte vers +x ⇒ descend
 *  vers l'ouest ; plat ⇒ 'N'. */
const partOf = (gx: number, gy: number): CellSide =>
  Math.abs(gx) >= Math.abs(gy) ? (gx > EPS ? 'O' : gx < -EPS ? 'E' : 'N') : gy > 0 ? 'N' : 'S';

/** Gradient du plan passant par 3 points (hauteurs comprises) — exact, det ≠ 0 (triangles de grille). */
function grad3(p0: VXY & { h: number }, p1: VXY & { h: number }, p2: VXY & { h: number }): { gx: number; gy: number } {
  const ux = p1.x - p0.x, uy = p1.y - p0.y, uh = p1.h - p0.h;
  const vx = p2.x - p0.x, vy = p2.y - p0.y, vh = p2.h - p0.h;
  const det = ux * vy - uy * vx;
  return { gx: (uh * vy - uy * vh) / det, gy: (ux * vh - uh * vx) / det };
}

/** Retire les sommets intermédiaires COLINÉAIRES d'une boucle (une arête d'égout de 4 crans devient un
 *  seul côté ; `h` suit automatiquement, linéaire sur le plan du pan). La colinéarité se juge à `EPS`
 *  près, en sinus : un sommet de noue est CALCULÉ (`pointDEcartNul`), colinéaire à l'arrondi près. */
function simplifyLoop(loop: VXY[]): VXY[] {
  const n = loop.length;
  const out: VXY[] = [];
  for (let i = 0; i < n; i++) {
    const p = loop[(i + n - 1) % n], c = loop[i], q = loop[(i + 1) % n];
    const ax = c.x - p.x, ay = c.y - p.y, bx = q.x - c.x, by = q.y - c.y;
    if (Math.abs(ax * by - ay * bx) > EPS * Math.hypot(ax, ay) * Math.hypot(bx, by) || ax * bx + ay * by <= 0) out.push(c);
  }
  return out;
}

type VXYH = VXY & { h: number };

/** Les BOUCLES DE BORD de pièces planes jointives parcourues dans un même sens : un côté que deux pièces partagent,
 *  parcouru par elles en sens opposés, s'annule ; le reste se chaîne en boucles simplifiées (`simplifyLoop`). Une par
 *  pan, plusieurs pour un pan annulaire pathologique (toit en anneau à plat), chacune devenant sa propre face. */
function bouclesDuBord(pieces: readonly (readonly VXY[])[]): VXY[][] {
  const dirSet = new Map<string, [VXY, VXY]>();
  for (const pts of pieces)
    pts.forEach((a, j) => {
      const b = pts[(j + 1) % pts.length];
      const rev = `${vk(b.x, b.y)}>${vk(a.x, a.y)}`;
      if (dirSet.has(rev)) dirSet.delete(rev);
      else dirSet.set(`${vk(a.x, a.y)}>${vk(b.x, b.y)}`, [a, b]);
    });
  const nextOf = new Map<string, VXY[]>();
  for (const [a, b] of dirSet.values()) {
    const ka = vk(a.x, a.y);
    (nextOf.get(ka) ?? nextOf.set(ka, []).get(ka)!).push(b);
  }
  const loops: VXY[][] = [];
  for (const [start, outs] of nextOf) {
    while (outs.length) {
      const loop: VXY[] = [];
      let cur = outs.pop()!;
      while (vk(cur.x, cur.y) !== start) {
        loop.push(cur);
        cur = nextOf.get(vk(cur.x, cur.y))!.pop()!;
      }
      loop.push(cur);
      loops.push(simplifyLoop(loop));
    }
  }
  return loops;
}

/** Fusionne les tronçons d'ÉGOUT CONTIGUS d'une même droite (bords de case : axe x ou y) — un égout de
 *  façade = UN segment. La pente le long de la droite doit aussi être la même : les deux rampants d'un
 *  pignon partagent sa droite mais montent en CHEVRON, ils restent deux segments. */
function mergeEaves(segs: { a: VXYH; b: VXYH }[]): { a: VXYH; b: VXYH }[] {
  const buckets = new Map<string, { t0: number; t1: number; a: VXYH; b: VXYH }[]>();
  for (const s of segs) {
    const selonX = s.a.y === s.b.y;
    const [a, b] = (selonX ? s.a.x <= s.b.x : s.a.y <= s.b.y) ? [s.a, s.b] : [s.b, s.a];
    const key = selonX ? `y${a.y}` : `x${a.x}`; // droite porteuse
    const t = (p: VXY) => (selonX ? p.x : p.y);
    (buckets.get(key) ?? buckets.set(key, []).get(key)!).push({ t0: t(a), t1: t(b), a, b });
  }
  const slope = (s: { t0: number; t1: number; a: VXYH; b: VXYH }) => (s.b.h - s.a.h) / (s.t1 - s.t0);
  const out: { a: VXYH; b: VXYH }[] = [];
  for (const list of buckets.values()) {
    list.sort((p, q) => p.t0 - q.t0);
    let cur = list[0];
    for (let i = 1; i < list.length; i++) {
      const s = list[i];
      if (s.t0 === cur.t1 && Math.abs(slope(s) - slope(cur)) < EPS) cur = { ...cur, t1: s.t1, b: s.b };
      else { out.push(cur); cur = s; }
    }
    out.push(cur);
  }
  return out;
}

/** PANS CONTINUS d'un toit couvrant `cells` (clés « x,y », forme quelconque), pour `shape` (profil/faîtage
 *  RÉSOLUS, pente en m/case, hauteur d'égout). CŒUR PUR (testable sur un L) consommé par `buildRoofs` :
 *  hauteurs de sommet par le champ (`fieldHeightAt`, LA formule, doc de tête), pavage en pièces PLANES
 *  (quads coplanaires / selles scindées / pièces coupées à la noue d'une enveloppe), fusion des pièces
 *  adjacentes de même plan (annulation d'arêtes internes → polygone de bord), puis l'avant-toit de chaque
 *  égout (arête de bord du domaine).
 *
 *  `field` dissocie le DOMAINE de hauteur des cellules PAVÉES (`resolveNappes`) : les cellules restent
 *  celles de la masse (identité des pans, exclusions, cutaway), la hauteur se lit sur le domaine du
 *  groupe. Une arête de bord de `cells` INTÉRIEURE au domaine n'est alors pas un égout — la nappe
 *  continue chez la masse voisine, qui pave la suite. Absent ⇒ domaine = `cells`. */
export function roofPans(
  cells: ReadonlySet<string>,
  matId: string,
  eave: EaveSpec | undefined,
  shape: RoofShapeSpec,
  field?: ChampDeCases,
): { faces: Face[]; pans: RoofPanGeometry[] } {
  if (!cells.size) return { faces: [], pans: [] };
  const cellCoords = [...cells].map((key) => key.split(',').map(Number) as [number, number]);
  const minCellX = Math.min(...cellCoords.map(([x]) => x));
  const maxCellX = Math.max(...cellCoords.map(([x]) => x)) + 1;
  const minCellY = Math.min(...cellCoords.map(([, y]) => y));
  const maxCellY = Math.max(...cellCoords.map(([, y]) => y)) + 1;

  const fld = field ?? roofField(cells, shape);
  const wholeDomain = fld.domain.size === cells.size; // domaine élargi ⇒ le pré-cut de bbox ne vaut plus
  const rectangular = wholeDomain && cells.size === (maxCellX - minCellX) * (maxCellY - minCellY);
  const hV = (v: VXY): number => fieldHeightAt(fld, v);
  const withH = (v: VXY) => ({ ...v, h: hV(v) });

  // ── Pavage en pièces PLANES : quad si la cellule est plane (h_TL + h_BR = h_TR + h_BL), sinon
  //    CELLULE-SELLE scindée le long de la diagonale de CRÊTE — celle au plus grand écart de hauteur
  //    (elle relie le coin bas à la pointe haute : l'arêtier/la noue) ; chaque triangle est plan.
  const pieces: Piece[] = [];
  const splitX: number[] = [];
  const splitY: number[] = [];
  // Pré-cut au faîtage GLOBAL réservé au cas RECTANGULAIRE (emprise == boîte englobante : la portée
  // locale coïncide partout avec la bbox, la ligne de faîte est donc unique et globale). Sur une forme
  // irrégulière, imposer une coupe globale désaligne le pavage de la vraie portée LOCALE (`riseAt`) — le
  // pavage par cellule (branche `else` ci-dessous) suit alors `hV` cellule par cellule, sans pré-cut.
  if (rectangular && (shape.profile === 'gable' || shape.profile === 'hip')) {
    if (shape.ridge === 'x') {
      const mid = (minCellY + maxCellY) / 2;
      splitY.push(mid);
      if (shape.profile === 'hip') {
        const inset = Math.min((maxCellY - minCellY) / 2, (maxCellX - minCellX) / 2);
        splitX.push(minCellX + inset, maxCellX - inset);
      }
    } else {
      const mid = (minCellX + maxCellX) / 2;
      splitX.push(mid);
      if (shape.profile === 'hip') {
        const inset = Math.min((maxCellX - minCellX) / 2, (maxCellY - minCellY) / 2);
        splitY.push(minCellY + inset, maxCellY - inset);
      }
    }
  }
  const cuts = (lo: number, hi: number, splits: number[]) =>
    [...new Set([lo, ...splits.filter((value) => value > lo + EPS && value < hi - EPS), hi])]
      .sort((a, b) => a - b);
  const addPiece = (raw: VXY[]) => {
    const pts = raw.filter((point, index) => index === 0 || point.x !== raw[index - 1].x || point.y !== raw[index - 1].y);
    if (pts.length > 2 && pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y) pts.pop();
    const lifted = pts.map(withH);
    for (let i = 1; i + 1 < lifted.length; i++) {
      const det = (lifted[i].x - lifted[0].x) * (lifted[i + 1].y - lifted[0].y)
        - (lifted[i].y - lifted[0].y) * (lifted[i + 1].x - lifted[0].x);
      if (Math.abs(det) < EPS) continue;
      pieces.push({ pts, ...grad3(lifted[0], lifted[i], lifted[i + 1]) });
      return;
    }
  };
  // Polygone CONVEXE à hauteurs posées : une pièce s'il est plan, sinon un éventail de triangles (une part
  // de noue dont la nappe n'est pas plane sur la case, une selle d'arêtier y passant).
  const addPlanes = (lifted: VXYH[]) => {
    const tris: { pts: VXYH[]; gx: number; gy: number }[] = [];
    for (let i = 1; i + 1 < lifted.length; i++) {
      const tri = [lifted[0], lifted[i], lifted[i + 1]];
      const det = (tri[1].x - tri[0].x) * (tri[2].y - tri[0].y) - (tri[1].y - tri[0].y) * (tri[2].x - tri[0].x);
      if (Math.abs(det) > EPS * EPS) tris.push({ pts: tri, ...grad3(tri[0], tri[1], tri[2]) });
    }
    if (!tris.length) return;
    const { gx, gy } = tris[0];
    const p0 = lifted[0];
    if (lifted.every((p) => Math.abs(p0.h + gx * (p.x - p0.x) + gy * (p.y - p0.y) - p.h) < EPS)) pieces.push({ pts: lifted, gx, gy });
    else pieces.push(...tris);
  };
  if (rectangular) {
    const TL = { x: minCellX, y: minCellY }, TR = { x: maxCellX, y: minCellY };
    const BR = { x: maxCellX, y: maxCellY }, BL = { x: minCellX, y: maxCellY };
    if (shape.profile === 'flat' || shape.profile === 'shed') addPiece([TL, TR, BR, BL]);
    else if (shape.ridge === 'x') {
      const mid = (minCellY + maxCellY) / 2;
      const inset = shape.profile === 'hip'
        ? Math.min((maxCellY - minCellY) / 2, (maxCellX - minCellX) / 2)
        : 0;
      const RW = { x: minCellX + inset, y: mid }, RE = { x: maxCellX - inset, y: mid };
      addPiece([TL, TR, RE, RW]);
      if (shape.profile === 'hip') addPiece([TR, BR, RE]);
      addPiece([RW, RE, BR, BL]);
      if (shape.profile === 'hip') addPiece([TL, RW, BL]);
    } else {
      const mid = (minCellX + maxCellX) / 2;
      const inset = shape.profile === 'hip'
        ? Math.min((maxCellX - minCellX) / 2, (maxCellY - minCellY) / 2)
        : 0;
      const RN = { x: mid, y: minCellY + inset }, RS = { x: mid, y: maxCellY - inset };
      addPiece([TL, RN, RS, BL]);
      if (shape.profile === 'hip') addPiece([TL, TR, RN]);
      addPiece([RN, TR, BR, RS]);
      if (shape.profile === 'hip') addPiece([BL, RS, BR]);
    }
  } else {
    // Le pavage n'échantillonne `hV` qu'aux sommets ENTIERS. Sur une portée IMPAIRE, le faîtage tombe
    // ENTRE deux sommets : la nappe s'y aplatirait en une bande de cellules toutes plates, peinte comme
    // une face à part (#947). Le cas rectangulaire coupe déjà au vrai milieu (`splitX`/`splitY`) ; sur une emprise
    // irrégulière, on raffine au DEMI-PAS — sur TOUT le domaine du champ, décidé une fois pour toutes ses
    // masses (`ChampDeCases.demiPas`), pour qu'aucune arête de cellule ne reste face à deux demi-arêtes
    // (T-jonction, donc fente).
    const halfStep = fld.demiPas;
    for (const k of cells) {
      const [x, y] = k.split(',').map(Number);
      const xs = cuts(x, x + 1, halfStep ? [x + 0.5] : splitX);
      const ys = cuts(y, y + 1, halfStep ? [y + 0.5] : splitY);
      for (let yi = 0; yi + 1 < ys.length; yi++)
        for (let xi = 0; xi + 1 < xs.length; xi++) {
          const TL = withH({ x: xs[xi], y: ys[yi] });
          const TR = withH({ x: xs[xi + 1], y: ys[yi] });
          const BR = withH({ x: xs[xi + 1], y: ys[yi + 1] });
          const BL = withH({ x: xs[xi], y: ys[yi + 1] });
          const quad = [TL, TR, BR, BL];
          // Sous une ENVELOPPE, la pièce que traverse la noue se coupe le long de l'intersection des deux
          // nappes. La case se scinde d'abord en pièces où le champ commun est PLAN (le long de sa diagonale de
          // crête, comme une selle) : l'écart y est linéaire, la coupe tombe sur la noue exacte, et chaque part
          // suit SA nappe.
          const ecarts = quad.map((p) => ecartDEnveloppe(fld, p));
          if (ecarts.some((d) => d !== undefined && d > EPS) && ecarts.some((d) => d !== undefined && d < -EPS)) {
            const [b0, b1, b2, b3] = quad.map((p) => heightOfBase(fld, p));
            const plans = Math.abs(b0 + b2 - b1 - b3) < EPS ? [quad]
              : Math.abs(b0 - b2) >= Math.abs(b1 - b3) ? [[TL, TR, BR], [TL, BR, BL]] : [[TL, TR, BL], [TR, BR, BL]];
            for (const plan of plans) {
              const d = plan.map((p) => ecartDEnveloppe(fld, p)!);
              const parts = d.some((e) => e > EPS) && d.some((e) => e < -EPS) ? coupeSelonLEcart(plan, d) : [plan];
              for (const part of parts) addPlanes(part.map(withH));
            }
          } else if (Math.abs(TL.h + BR.h - TR.h - BL.h) < EPS) {
            pieces.push({ pts: [TL, TR, BR, BL], gx: (TR.h - TL.h) / (TR.x - TL.x), gy: (BL.h - TL.h) / (BL.y - TL.y) });
          } else {
            const tris = Math.abs(TL.h - BR.h) >= Math.abs(TR.h - BL.h)
              ? [[TL, TR, BR], [TL, BR, BL]]
              : [[TL, TR, BL], [TR, BR, BL]];
            for (const triangle of tris) pieces.push({ pts: triangle, ...grad3(triangle[0], triangle[1], triangle[2]) });
          }
        }
    }
  }

  // ── Fusion en PANS : deux pièces partageant une arête ET de même gradient sont coplanaires (l'arête
  //    commune ancre le plan) → union-find. Les arêtes recensent aussi leurs propriétaires (égouts).
  const parent = pieces.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const ek = (a: VXY, b: VXY) => [vk(a.x, a.y), vk(b.x, b.y)].sort().join('|');
  const edgeOwners = new Map<string, number[]>();
  pieces.forEach((p, i) =>
    p.pts.forEach((a, j) => {
      const key = ek(a, p.pts[(j + 1) % p.pts.length]);
      (edgeOwners.get(key) ?? edgeOwners.set(key, []).get(key)!).push(i);
    }),
  );
  for (const owners of edgeOwners.values())
    if (owners.length === 2) {
      const [a, b] = owners;
      if (Math.abs(pieces[a].gx - pieces[b].gx) < EPS && Math.abs(pieces[a].gy - pieces[b].gy) < EPS) parent[find(a)] = find(b);
    }
  const groups = new Map<number, number[]>();
  pieces.forEach((_, i) => {
    const r = find(i);
    (groups.get(r) ?? groups.set(r, []).get(r)!).push(i);
  });

  // ── Bord de chaque pan : annulation des arêtes internes (parcours horaire cohérent → toute arête
  //    partagée dans le groupe apparaît dans les deux sens), chaînage en boucle(s), simplification.
  const toGP = (v: VXY) => ({ x: v.x - 0.5, y: v.y - 0.5, h: hV(v) });
  const faces: Face[] = [];
  const gradients = new Map<Face, { gx: number; gy: number }>();
  for (const members of groups.values()) {
    const { gx, gy } = pieces[members[0]];
    const part = partOf(gx, gy);
    for (const loop of bouclesDuBord(members.map((i) => pieces[i].pts))) {
      const face: Face = { poly: loop.map(toGP), material: { domain: 'roof', id: matId, part }, oriented: false }; // nappe OUVERTE
      faces.push(face);
      gradients.set(face, { gx, gy });
    }
  }

  // ── ÉGOUTS : arêtes de bord du toit (une seule pièce), fusionnées par droite. Une arête de bord qui
  //    reste INTÉRIEURE au domaine du champ n'en est pas un : la nappe s'y poursuit chez la masse voisine
  //    du groupe, sans avant-toit. Un appentis de cour n'a d'égout qu'au bord de ses cours : son bord
  //    extérieur est un faîte adossé.
  const onDomainEdge = (a: VXY, b: VXY): boolean => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const [c0, c1] = a.x === b.x
      ? [{ x: a.x - 1, y: Math.floor(my) }, { x: a.x, y: Math.floor(my) }]
      : [{ x: Math.floor(mx), y: a.y - 1 }, { x: Math.floor(mx), y: a.y }];
    return !fld.domain.has(vk(c0.x, c0.y)) || !fld.domain.has(vk(c1.x, c1.y));
  };
  const bords: { a: VXYH; b: VXYH }[] = [];
  for (const [key, owners] of edgeOwners) {
    if (owners.length !== 1) continue;
    const [a, b] = key.split('|').map((k) => { const [x, y] = k.split(',').map(Number); return withH({ x, y }); });
    if (estDeCour(fld.shape) && depthToEave({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, fld.cache.segs!) > EPS) continue;
    if (wholeDomain || onDomainEdge(a, b)) bords.push({ a, b });
  }
  const egouts = mergeEaves(bords).map((s) => ({
    a: { x: s.a.x - 0.5, y: s.a.y - 0.5, h: s.a.h },
    b: { x: s.b.x - 0.5, y: s.b.y - 0.5, h: s.b.h },
  }));

  // ── AVANT-TOIT (VOLUME) : chaque ÉGOUT (jamais un arêtier/faîte) projette un SOFFITE coplanaire au pan
  //    (le débord PROLONGE la nappe vers l'extérieur, en CONTINUANT sa pente → son bord extérieur descend
  //    de `overhang` × la pente du pan sous l'égout) + une FASCIA verticale pendant sous ce bord. ADDITIF :
  //    posé APRÈS le pavage et la fusion, il ne perturbe pas les pans. Un égout est
  //    axis-aligné (empreinte = union de cellules) et sa normale SORTANTE (⊥ à l'égout, vers la case hors
  //    du domaine) coïncide avec la ligne de plus grande pente du pan → soffite COPLANAIRE.
  //    Les bouts sont prolongés d'`overhang` LE LONG de l'égout, à sa pente (nulle sur un égout, celle du
  //    rampant sur une rive de pignon, dont le débord reste ainsi dans le plan de son pan) : aux angles
  //    convexes, deux soffites/fascias voisins se RECOUVRENT (même ton) au lieu de laisser un trou — coin
  //    fermé, net à toute vue. Un bout que continue un autre égout de la même droite (le sommet d'un
  //    pignon, où ses deux rampants se rejoignent en chevron) ne se prolonge pas. Le long d'un mitoyen
  //    (`EaveSpec.mitoyen`), l'égout ne déborde pas et aucun bout ne s'y prolonge. À un angle RENTRANT (une
  //    noue, l'angle d'une cour), le bout reste à l'angle et le bord extérieur du débord recule d'`overhang` :
  //    les deux soffites se coupent en onglet sous la noue, sans rien qui dépasse sous la nappe voisine.
  if (eave && eave.overhang > EPS) {
    const e = eave.overhang;
    const continue_ = (s: { a: GP; b: GP }, p: GP): boolean => egouts.some((o) => o !== s
      && ((o.a.x === p.x && o.a.y === p.y) || (o.b.x === p.x && o.b.y === p.y))
      && Math.abs((o.b.x - o.a.x) * (s.b.y - s.a.y) - (o.b.y - o.a.y) * (s.b.x - s.a.x)) < EPS);
    const mitoyen = (x: number, y: number): boolean => eave.mitoyen?.(Math.round(x), Math.round(y)) ?? false;
    for (const s of egouts) {
      const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
      const len = Math.hypot(dx, dy);
      if (len < EPS) continue;
      const ux = dx / len, uy = dy / len; // le long de l'égout
      let nx = -uy, ny = ux; // normale
      // Orientée vers l'EXTÉRIEUR : la case qu'elle désigne au milieu de l'égout (repère GP : centre de case entier) est
      // hors du domaine ; une case du domaine la retourne, quelle que soit la forme de l'emprise (L, U, cour).
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
      if (fld.domain.has(vk(Math.round(mx + nx * 0.5), Math.round(my + ny * 0.5)))) { nx = -nx; ny = -ny; }
      // Le bout `p` (vers `sens` le long de l'égout) est-il à un angle rentrant : la case au-delà, côté dehors, est du domaine ?
      const rentrant = (p: GP, sens: 1 | -1): boolean => fld.domain.has(vk(Math.round(p.x + (sens * ux + nx) * 0.5), Math.round(p.y + (sens * uy + ny) * 0.5)));
      // Les tronçons de l'égout qui ne bordent aucun mitoyen, coupé aux bords de case ; un bout coupé par un mitoyen ne
      // se prolonge pas.
      const auPas = (t: number): GP => ({ x: s.a.x + ux * t, y: s.a.y + uy * t, h: s.a.h + ((s.b.h - s.a.h) * t) / len });
      const [depart, sens] = Math.abs(ux) > EPS ? [s.a.x, ux] : [s.a.y, uy];
      const premier = Math.abs((sens > 0 ? Math.floor(depart + 0.5 + EPS) + 0.5 : Math.ceil(depart - 0.5 - EPS) - 0.5) - depart);
      const coupes = [0];
      for (let t = premier; t < len - EPS; t++) coupes.push(t);
      coupes.push(len);
      const troncons: { a: GP; b: GP; libreA: boolean; libreB: boolean }[] = [];
      for (let k = 0; k + 1 < coupes.length; k++) {
        const [t0, t1] = [coupes[k], coupes[k + 1]];
        if (mitoyen(s.a.x + ux * ((t0 + t1) / 2) + nx * 0.5, s.a.y + uy * ((t0 + t1) / 2) + ny * 0.5)) continue;
        const dernier = troncons[troncons.length - 1];
        const fin = k + 2 === coupes.length;
        if (dernier && Math.hypot(dernier.b.x - auPas(t0).x, dernier.b.y - auPas(t0).y) < EPS) Object.assign(dernier, { b: auPas(t1), libreB: fin });
        else troncons.push({ a: auPas(t0), b: auPas(t1), libreA: k === 0, libreB: fin });
      }
      for (const { a, b, libreA, libreB } of troncons) {
        const plane = pieces.find((piece) => {
          const p0 = piece.pts[0];
          const onPlane = (point: GP) =>
            Math.abs(hV(p0) + piece.gx * (point.x + 0.5 - p0.x) + piece.gy * (point.y + 0.5 - p0.y) - point.h) < EPS;
          return onPlane(a) && onPlane(b);
        });
        const lift = e * ((plane?.gx ?? 0) * nx + (plane?.gy ?? 0) * ny);
        const pente = (s.b.h - s.a.h) / len;
        // Prolongement de chaque bout le long de l'égout : au bord intérieur, puis au bord extérieur du débord.
        const [ia, oa] = !libreA || continue_(s, a) || mitoyen(a.x - (ux + nx) * 0.5, a.y - (uy + ny) * 0.5) ? [0, 0] : rentrant(a, -1) ? [0, -e] : [e, e];
        const [ib, ob] = !libreB || continue_(s, b) || mitoyen(b.x + (ux - nx) * 0.5, b.y + (uy - ny) * 0.5) ? [0, 0] : rentrant(b, 1) ? [0, -e] : [e, e];
        const a2: GP = { x: a.x - ux * ia, y: a.y - uy * ia, h: a.h - pente * ia };
        const b2: GP = { x: b.x + ux * ib, y: b.y + uy * ib, h: b.h + pente * ib };
        const aO: GP = { x: a.x - ux * oa + nx * e, y: a.y - uy * oa + ny * e, h: a.h - pente * oa + lift };
        const bO: GP = { x: b.x + ux * ob + nx * e, y: b.y + uy * ob + ny * e, h: b.h + pente * ob + lift };
        faces.push({ poly: [a2, b2, bO, aO], material: { domain: 'roof', id: matId, part: 'soffite' }, oriented: false });
        if (eave.fasciaDrop > EPS) {
          const aF: GP = { x: aO.x, y: aO.y, h: aO.h - eave.fasciaDrop };
          const bF: GP = { x: bO.x, y: bO.y, h: bO.h - eave.fasciaDrop };
          faces.push({ poly: [aO, bO, bF, aF], material: { domain: 'roof', id: matId, part: 'fascia' }, oriented: false });
        }
      }
    }
  }

  const slopeFaces = faces.filter((face) => ['N', 'E', 'S', 'O'].includes(face.material.part!));
  const planeOf = (face: Face) => {
    const [p0, p1] = face.poly;
    for (let i = 2; i < face.poly.length; i++) {
      const p2 = face.poly[i];
      const det = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
      if (Math.abs(det) < EPS) continue;
      const gx = ((p1.h - p0.h) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.h - p0.h)) / det;
      const gy = ((p1.x - p0.x) * (p2.h - p0.h) - (p1.h - p0.h) * (p2.x - p0.x)) / det;
      return (p: GP) => Math.abs(p0.h + gx * (p.x - p0.x) + gy * (p.y - p0.y) - p.h) < EPS;
    }
    return (p: GP) => Math.abs(p.h - p0.h) < EPS;
  };
  const partCounts = new Map<string, number>();
  const pans = slopeFaces.map((face) => {
    const part = face.material.part!;
    const n = partCounts.get(part) ?? 0;
    partCounts.set(part, n + 1);
    const onPlane = planeOf(face);
    return {
      id: `${part.toLowerCase()}-${n}`,
      face,
      ...gradients.get(face)!,
      faces: [
        face,
        ...faces.filter((candidate) => candidate !== face
          && (candidate.material.part === 'soffite' || candidate.material.part === 'fascia')
          && candidate.poly.slice(0, 2).every(onPlane)),
      ],
    };
  });
  return { faces, pans };
}

/** FERMETURE DE COMBLE (pignon) à une extrémité du faîtage — le volume que ni les rampants (qui
 *  s'arrêtent à l'égout) ni le mur d'étage (qui ne monte que jusqu'à sa hauteur de base) ne produisent,
 *  laissant VOIR À TRAVERS le comble. Géométrie PURE, déduite du MÊME champ de hauteur que `roofPans`
 *  (`riseAt`) — aucune donnée d'auteur nouvelle : base au sommet des murs (`eaveHeightM`), arête haute
 *  suivant la nappe sommet par sommet (triangle pour un `gable` de portée paire, polygone exact sinon,
 *  rampe pour un `shed`). `hip`/`flat` n'en ont aucune (`[]`). Un appentis de cour, sans bout de faîtage, ferme son
 *  ADOSSEMENT : chaque tronçon de son bord extérieur, du sommet des murs à la nappe.
 *
 *  L'étendue suit les cellules RÉELLES qui touchent cette extrémité (jamais la bbox) — un corps en L
 *  ferme à SA largeur. Et la JOINTURE se tranche CASE PAR CASE (`covered`), jamais sur un échantillon :
 *  une extrémité dont quelques cases sont déjà couvertes par une autre nappe ferme TOUT le reste, en
 *  autant de fermetures qu'elle compte de tronçons ouverts contigus.
 *
 *  Une case couverte par une autre nappe (`voisine` rend son champ) n'est pas un joint muet : quand la nappe y monte
 *  plus haut que sa voisine (une masse qui garde son profil en enveloppe, `ChampDeCases.propre`, ou le toit plus haut
 *  d'un bâtiment mitoyen), la MARCHE entre les deux se ferme par un pignon ÉMERGENT, limité à l'écart — de la nappe
 *  voisine à la sienne. */
export interface GableEnd {
  /** Polygone de fermeture (ordre monde : profil haut de gauche à droite, puis retour par la base). */
  poly: GP[];
  /** Arêtes de mur que la fermeture PROLONGE — une par case de son étendue : c'est là que se lit sa
   *  MATIÈRE (`closureAppearance`), jamais un id en dur. */
  edges: { x: number; y: number; side: 'N' | 'E' }[];
  /** Cases couvertes par la nappe, côté INTÉRIEUR de la fermeture (une par case d'étendue). */
  inside: { x: number; y: number }[];
  /** Cases juste au-delà, côté EXTÉRIEUR (hors de l'empreinte de cette masse). */
  outside: { x: number; y: number }[];
}

/** Retire les sommets consécutifs CONFONDUS (base et profil se rejoignent aux deux bouts d'un pignon
 *  triangulaire : sans ça le triangle porterait 5 points dont 2 doublons). */
function dedupeLoop(loop: GP[]): GP[] {
  const same = (a: GP, b: GP) => a.x === b.x && a.y === b.y && Math.abs(a.h - b.h) < EPS;
  const out: GP[] = [];
  for (const p of loop) if (!out.length || !same(out[out.length - 1], p)) out.push(p);
  while (out.length > 1 && same(out[0], out[out.length - 1])) out.pop();
  return out;
}

export function gableEnds(
  cells: ReadonlySet<string>,
  shape: RoofShapeSpec,
  covered?: (x: number, y: number) => boolean,
  field?: ChampDeCases,
  voisine?: (x: number, y: number) => ChampDeCases | undefined,
): GableEnd[] {
  if (shape.profile !== 'gable' && shape.profile !== 'shed') return [];
  const coords = [...cells].map((key) => key.split(',').map(Number) as [number, number]);
  if (!coords.length) return [];
  const fld = field ?? roofField(cells, shape); // même repli que `roofPans` : le champ SOLO de l'emprise
  const minCellX = Math.min(...coords.map(([x]) => x));
  const maxCellX = Math.max(...coords.map(([x]) => x)) + 1;
  const minCellY = Math.min(...coords.map(([, y]) => y));
  const maxCellY = Math.max(...coords.map(([, y]) => y)) + 1;

  // BOUTS à fermer : les deux extrémités du faîtage ; pour un appentis de cour, chaque droite de son bord extérieur
  // (`ridge` y est l'axe perpendiculaire à la droite, celui dont elle est un bout).
  const bouts: { ridge: 'x' | 'y'; along: number; isMin: boolean; cols: number[] }[] = [];
  if (estDeCour(shape)) {
    const cours = coursDe(cells);
    const parDroite = new Map<string, (typeof bouts)[number]>();
    const dehors = (x: number, y: number) => !cells.has(vk(x, y)) && !cours.has(vk(x, y));
    const noter = (ridge: 'x' | 'y', along: number, isMin: boolean, col: number) => {
      const key = `${ridge}|${along}|${isMin}`;
      (parDroite.get(key) ?? parDroite.set(key, { ridge, along, isMin, cols: [] }).get(key)!).cols.push(col);
    };
    for (const [cx, cy] of coords) {
      if (dehors(cx - 1, cy)) noter('x', cx, true, cy);
      if (dehors(cx + 1, cy)) noter('x', cx + 1, false, cy);
      if (dehors(cx, cy - 1)) noter('y', cy, true, cx);
      if (dehors(cx, cy + 1)) noter('y', cy + 1, false, cx);
    }
    bouts.push(...parDroite.values());
  } else {
    (shape.ridge === 'x' ? [minCellX, maxCellX] : [minCellY, maxCellY]).forEach((along, i) => {
      const isMin = i === 0;
      const cols: number[] = [];
      for (const [cx, cy] of coords) {
        const onEnd = shape.ridge === 'x' ? (isMin ? cx === along : cx + 1 === along) : (isMin ? cy === along : cy + 1 === along);
        if (onEnd) cols.push(shape.ridge === 'x' ? cy : cx);
      }
      bouts.push({ ridge: shape.ridge, along, isMin, cols });
    });
  }
  const out: GableEnd[] = [];
  bouts.forEach(({ ridge, along, isMin, cols }) => {
    if (!cols.length) return;
    cols.sort((a, b) => a - b);
    const insideOf = (c: number) => (ridge === 'x'
      ? { x: isMin ? along : along - 1, y: c }
      : { x: c, y: isMin ? along : along - 1 });
    const outsideOf = (c: number) => (ridge === 'x'
      ? { x: isMin ? along - 1 : along, y: c }
      : { x: c, y: isMin ? along - 1 : along });
    // L'arête PHYSIQUE prolongée : la droite porteuse est en `along − 0.5`, soit le côté 'E' de la case
    // `along−1` (faîtage x) ou le côté 'N' de la case `along` (faîtage y). L'ancrage se lit sur l'ARÊTE
    // et non sur la case intérieure : à l'extrémité MIN celle-ci est du mauvais côté du plan de pignon,
    // et un pignon qui désigne l'arête du voisin y cherche sa matière et sa profondeur de tri.
    const edgeOf = (c: number): GableEnd['edges'][number] =>
      (ridge === 'x' ? { x: along - 1, y: c, side: 'E' } : { x: c, y: along, side: 'N' });

    // Tronçons contigus : OUVERTS (rien au-delà), ou JOINTIFS d'une nappe voisine (`voisine`). Une case couverte
    // par un volume sans nappe est une JOINTURE muette (aucun mur entre deux volumes).
    const runs: { cols: number[]; bas?: ChampDeCases }[] = [];
    for (const c of cols) {
      const o = outsideOf(c);
      const bas = covered?.(o.x, o.y) ? voisine?.(o.x, o.y) : undefined;
      if (covered?.(o.x, o.y) && !bas) continue;
      const last = runs[runs.length - 1];
      if (last && last.cols[last.cols.length - 1] === c - 1 && last.bas === bas) last.cols.push(c);
      else runs.push({ cols: [c], bas });
    }
    const pointAt = (t: number) => (ridge === 'x' ? { x: along, y: t } : { x: t, y: along });
    const gp = (t: number, h: number): GP => { const v = pointAt(t); return { x: v.x - 0.5, y: v.y - 0.5, h }; };
    const ridgeT = (cols[0] + cols[cols.length - 1] + 1) / 2; // faîte : milieu de la portée LOCALE
    /** Profil d'une hauteur le long de l'extrémité, DÉBARRASSÉ de ses points COLINÉAIRES : un versant est
     *  droit, il ne doit pas coûter un sommet par case — un pignon de 6 cases reste le triangle à 3 points
     *  que sa nappe dessine. */
    const profil = (ts: readonly number[], h: (t: number) => number): GP[] => {
      const sampled = ts.map((t) => ({ t, gp: gp(t, h(t)) }));
      return sampled.filter((p, k) => {
        if (k === 0 || k === sampled.length - 1) return true;
        const prev = sampled[k - 1], next = sampled[k + 1];
        const lerp = prev.gp.h + ((next.gp.h - prev.gp.h) * (p.t - prev.t)) / (next.t - prev.t);
        return Math.abs(p.gp.h - lerp) > EPS;
      }).map((p) => p.gp);
    };
    for (const { cols: run, bas } of runs) {
      const a = run[0];
      const b = run[run.length - 1] + 1;
      // Échantillons : chaque sommet du pavage sur cette arête — sommets de grille, faîte, demi-pas, et
      // points de NOUE des nappes en enveloppe (les mêmes que `roofPans`, `pointDEcartNul`).
      const ts = new Set<number>();
      for (let t = a; t <= b; t++) ts.add(t);
      if (fld.demiPas) for (let t = a; t < b; t++) ts.add(t + 0.5);
      if (shape.profile === 'gable' && ridgeT > a + EPS && ridgeT < b - EPS) ts.add(ridgeT);
      const grille = [...ts].sort((p, q) => p - q);
      for (const f of bas ? [fld, bas] : [fld])
        for (let k = 0; k + 1 < grille.length; k++) {
          const p = pointAt(grille[k]), q = pointAt(grille[k + 1]);
          const dp = ecartDEnveloppe(f, p), dq = ecartDEnveloppe(f, q);
          if (dp === undefined || dq === undefined || !((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS))) continue;
          const c = pointDEcartNul(p, dp, q, dq);
          ts.add(ridge === 'x' ? c.y : c.x);
        }
      const echantillons = [...ts].sort((p, q) => p - q);
      const haut = (t: number) => fieldHeightAt(fld, pointAt(t));
      const dessus = profil(echantillons, haut);
      if (!bas) {
        if (dessus.every((p) => Math.abs(p.h - shape.eaveHeightM) < EPS)) continue; // plan de la nappe = sommet des murs : rien à fermer
        out.push({
          poly: dedupeLoop([...dessus, gp(b, shape.eaveHeightM), gp(a, shape.eaveHeightM)]),
          edges: run.map(edgeOf),
          inside: run.map(insideOf),
          outside: run.map(outsideOf),
        });
        continue;
      }
      const sous = (t: number) => Math.min(haut(t), fieldHeightAt(bas, pointAt(t)));
      if (echantillons.every((t) => haut(t) - sous(t) < EPS)) continue; // les deux nappes se rejoignent : aucune marche
      out.push({
        poly: dedupeLoop([...dessus, ...profil(echantillons, sous).reverse()]),
        edges: run.map(edgeOf),
        inside: run.map(insideOf),
        outside: run.map(outsideOf),
      });
    }
  });
  return out;
}

// ── MATIÈRE d'une fermeture : le MUR qu'elle prolonge ────────────────────────────────────────────────
/** Case VOISINE de l'autre côté d'une arête de mur (diagonales : la case elle-même). SOURCE UNIQUE
 *  partagée avec `./ornements.ts` (`outwardSide`) — deux tables qui divergent, c'est un mur qui change de camp. */
export const WALL_NB: Record<WallSide, [number, number]> = { N: [0, -1], E: [1, 0], '\\': [0, 0], '/': [0, 0] };

/** Murs de scène indexés par CASE BORDÉE (`x,y,z`) — mémoïsé par scène. L'index par ARÊTE, lui, est le
 *  PARTAGÉ (`noyau/monde/wallIndex.ts`, même clé `x,y,side,z` qu'`edgeKey`) : `aretesA` rend la liste des
 *  segments d'une arête, `[0]` le premier au sens du document. Mesure sur les 65 scènes livrées
 *  (37 scénarios + 4 campagnes, 3 143 murs) : ZÉRO arête porte plus d'un segment — premier et dernier
 *  sont le même mur, le verdict est celui d'ici. */
const wallCellIndexOf = memoByRef((scene: Pick<Scene, 'walls'>) => {
  const byCell = new Map<string, WallSeg[]>();
  for (const seg of scene.walls ?? []) {
    const z = seg.z ?? 0;
    const [nx, ny] = WALL_NB[seg.side];
    for (const [x, y] of [[seg.x, seg.y], [seg.x + nx, seg.y + ny]] as [number, number][]) {
      const key = `${x},${y},${z}`;
      (byCell.get(key) ?? byCell.set(key, []).get(key)!).push(seg);
    }
  }
  return { byCell };
});

/** Apparence DOMINANTE des murs bordant un ensemble de cases `x,y,z` (ordre d'id à égalité : verdict
 *  déterministe, jamais dépendant de l'ordre d'itération). */
function dominantAppearance(
  scene: Pick<Scene, 'architecture'>,
  index: { byCell: Map<string, WallSeg[]> },
  space: Iterable<string>,
): string | undefined {
  const tally = new Map<string, number>();
  const seen = new Set<WallSeg>();
  for (const key of space)
    for (const seg of index.byCell.get(key) ?? []) {
      if (seen.has(seg)) continue;
      seen.add(seg);
      const id = apparenceDArete(scene, seg);
      tally.set(id, (tally.get(id) ?? 0) + 1);
    }
  return [...tally].sort((a, b) => b[1] - a[1] || parUnitesDeCode(a[0], b[0]))[0]?.[0];
}

/** MATIÈRE d'une fermeture d'architecture (pignon de comble, joint de nappes) — elle PROLONGE un mur,
 *  elle en prend donc la matière. Aucun repli sur un id en dur (#877) ; quatre lectures, de la plus
 *  précise à la plus large, toutes tirées de la DONNÉE de la scène :
 *   1. la FAÇADE authorée sur l'une des arêtes, quand elle route une feature `gable` ;
 *   2. le MUR PHYSIQUE porté par l'une de ces arêtes (du niveau haut vers le bas) ;
 *   3. à défaut, l'apparence DOMINANTE des murs du VOLUME fermé (emprise × niveaux) ;
 *   4. puis celle des murs du CORPS entier — un pignon prolonge SON bâtiment.
 *  `undefined` = ce corps ne porte AUCUN mur : il n'y a pas de bâti à fermer, et rien ne se peint. */
export function closureAppearance(
  scene: Pick<Scene, 'architecture' | 'walls'>,
  edges: readonly { x: number; y: number; side: WallSide; z: number }[],
  space: Iterable<string>,
  bodySpace: Iterable<string>,
): string | undefined {
  const facades = facadeEdges(scene);
  const index = wallCellIndexOf(scene);
  for (const edge of edges) {
    const facade = facades.get(edgeKey(edge));
    const routed = facade && facadeWallFeatureAppearance(facade.appearance, 'gable');
    if (routed) return routed;
  }
  for (const edge of edges) {
    const seg = aretesA(scene, edge.x, edge.y, edge.side, edge.z)[0];
    if (seg) return apparenceDArete(scene, seg);
  }
  return dominantAppearance(scene, index, space)
    ?? dominantAppearance(scene, index, bodySpace);
}

/** Vérité de JEU pilotant le cutaway (PAS une caméra) : positions des ALLIÉS, ÉTAGE COMPRIS. Le `z`
 *  (défaut 0) n'est pas décoratif — c'est lui qui tranche la PIÈCE où se tient l'allié : deux pièces
 *  superposées portent des zones DISTINCTES, et une masse ne couvre que la plage `z-levels+1..z`. */
export interface RoofView {
  allies?: { x: number; y: number; z?: number }[];
}

function panCells(face: Face, all: { x: number; y: number }[]): { x: number; y: number }[] {
  const inside = (x: number, y: number) => {
    let hit = false;
    for (let i = 0, j = face.poly.length - 1; i < face.poly.length; j = i++) {
      const a = face.poly[i], b = face.poly[j];
      const cross = (x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x);
      const dot = (x - a.x) * (x - b.x) + (y - a.y) * (y - b.y);
      if (Math.abs(cross) < EPS && dot <= EPS) return true;
      if (a.y > y !== b.y > y && x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)) hit = !hit;
    }
    return hit;
  };
  const selected = all.filter((cell) => inside(cell.x, cell.y));
  if (selected.length) return selected;
  const cx = face.poly.reduce((sum, point) => sum + point.x, 0) / face.poly.length;
  const cy = face.poly.reduce((sum, point) => sum + point.y, 0) / face.poly.length;
  return [[...all].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0]];
}

/** `roomZoneIds` DÉRIVÉS (#823, plus de redistribution manuelle) : les zones INTÉRIEURES de
 *  `scene.effectZones` dont au moins une case tombe dans l'emprise de la masse, à l'un des étages
 *  qu'elle couvre (`z` = plancher sommet, `levels` niveaux DEPUIS `z` en descendant — une masse de 2
 *  niveaux à z=1 couvre z=0 ET z=1, comme l'ancien `RoofSection.roomZoneIds` authoré à la main pour un
 *  toit à étage). */
export function massRoomZoneIds(scene: Pick<Scene, 'effectZones'>, mass: BuildingMass, cells: ReadonlySet<string>): string[] {
  const zMin = mass.z - mass.levels + 1;
  const ids = new Set<string>();
  for (const zone of scene.effectZones ?? []) {
    if (!isRoomZone(zone)) continue;
    const z = zone.z ?? 0;
    if (z < zMin || z > mass.z) continue;
    if (roomTiles(zone).some((t) => cells.has(vk(t.x, t.y)))) ids.add(zone.id);
  }
  return [...ids];
}

/** Cases de l'ESPACE d'une masse : son emprise, à CHACUN des niveaux qu'elle couvre (`levels`
 *  niveaux depuis `z` en descendant). C'est ce que la masse enferme, et donc ce que la loi de
 *  dégagement (`cutawayForSection`) compare à l'espace dégagé. */
export function massSpaceCells(mass: Pick<BuildingMass, 'z' | 'levels'>, cells: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (let z = mass.z - mass.levels + 1; z <= mass.z; z++) for (const key of cells) out.push(`${key},${z}`);
  return out;
}

/** SOUS COUVERT — la définition de référence : cette masse coiffe-t-elle la case `x,y` au niveau `z` ?
 *  Son emprise contient la case, et sa nappe est au niveau de la case ou au-dessus. Un niveau
 *  STRICTEMENT plus haut que la nappe est dehors (on est monté sur le toit) ; tout ce qui est dessous
 *  est abrité, qu'il soit enfermé dans le volume (`levels`) ou seulement coiffé (porche, passage
 *  couvert). Consommée par le DÉGAGEMENT (`clearedSpace` ci-dessous) et par la MÉTÉO volumique
 *  (`shelterField`) : deux lecteurs, une vérité — sans quoi il pleuvrait dans la taverne. La
 *  GÉOMÉTRIE de toit, elle, tient SA propre carte de cases coiffées PAR NIVEAU (`roofedAtZ`, dans
 *  `buildRoofs`) pour savoir quel bord de pignon fermer (`gableEnds`) : un index de DESSIN, pas un
 *  second verdict d'abri. */
export function massCovers(mass: Pick<BuildingMass, 'z'>, cells: ReadonlySet<string>, x: number, y: number, z: number): boolean {
  return z <= mass.z && cells.has(vk(x, y));
}

/** Le COUVERT d'une colonne `x,y` : le niveau de la nappe la plus haute qui la coiffe, la cote
 *  MÉTRIQUE d'égout la plus haute — le point bas du toit, donc la hauteur sous laquelle plus rien ne
 *  tombe du ciel — et la SECTION à laquelle appartient CETTE cote.
 *
 *  `sectionId` suit `ceilingM`, PAS `topZ`. Les deux peuvent désigner deux masses différentes sur une
 *  même colonne : une masse basse posée sur une butte a son égout plus HAUT qu'une masse haute posée
 *  dans le creux. C'est l'égout qui ARRÊTE la pluie (`isSheltered`), donc c'est SA masse que la météo
 *  doit interroger — sinon la vue répond pour une autre nappe et la pluie s'arrête encore en l'air
 *  (#1247). `sectionId` est la MASSE (`mass.id`), ou `toit` pour une emprise, la clé même des éléments de toit
 *  (`RoofEl.sectionId`) : aucun second verdict n'est reposé. */
export interface ShelterColumn { topZ: number; ceilingM: number; sectionId: string }

/** Le couvert bâti de `scene` (`shelterField`), calculé. */
function couvertDe(scene: Scene, cat: Catalogue): ReadonlyMap<string, ShelterColumn> {
  const out = new Map<string, ShelterColumn>();
  for (const nappe of resolveNappes(scene, cat).values())
    for (const key of nappe.cells) {
      const prev = out.get(key);
      const arreteLaPluie = !prev || nappe.shape.eaveHeightM > prev.ceilingM; // l'égout le plus HAUT
      out.set(key, {
        topZ: Math.max(prev?.topZ ?? -Infinity, nappe.z),
        ceilingM: Math.max(prev?.ceilingM ?? -Infinity, nappe.shape.eaveHeightM),
        sectionId: arreteLaPluie ? ('mass' in nappe ? nappe.mass.id : SECTION_D_EMPRISE) : prev.sectionId,
      });
    }
  return out;
}

/** COUVERT BÂTI de la scène, par colonne — l'agrégat de `massCovers` sur toutes les nappes
 *  (`resolveNappes`, la source unique des hauteurs de toit). Il ne dépend NI de la
 *  vue NI du dégagement : une nappe levée par le cutaway reste un toit, et il n'y pleut pas dessous.
 *  Mémoïsé par scène et catalogue : tout plan modifié — l'éditeur qui retire une masse
 *  (`noyau/sceneEdit.ts`) — recalcule son couvert. Aucun mécanisme de PARTIE n'abat de masse :
 *  `structureDown` (`noyau/monde/scene.ts`) porte sur les arêtes de mur. */
const couvertRetenu = memoByRefDeps<Scene, ReadonlyMap<string, ShelterColumn>>();

export function shelterField(scene: Scene, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, ShelterColumn> {
  return couvertRetenu(scene, [cat], () => couvertDe(scene, cat));
}

/** La case `x,y` est-elle SOUS COUVERT à la cote `hM` ? Sous l'égout de la nappe qui la coiffe. */
export function isSheltered(field: ReadonlyMap<string, ShelterColumn>, x: number, y: number, hM: number): boolean {
  const col = field.get(vk(Math.round(x), Math.round(y)));
  return !!col && hM < col.ceilingM;
}

/** La SECTION qui COIFFE la case `x,y`, ou `null` si elle est à ciel ouvert — le même index et la
 *  même vérité qu'`isSheltered`, lus par la clé de la loi de dégagement. C'est la couture par
 *  laquelle la météo volumique demande à la VUE ce qu'elle fait du toit qui l'arrête (#1247). */
export function shelterSectionAt(field: ReadonlyMap<string, ShelterColumn>, x: number, y: number): string | null {
  return field.get(vk(Math.round(x), Math.round(y)))?.sectionId ?? null;
}

const espaceRetenu = memoByRefDeps<SceneDesToits, ClearedSpace>();

/** ESPACE DÉGAGÉ par les alliés (#818), résolution UNIQUE de la scène — consommée par la loi
 *  `cutawayForSection` (`./architectureVisibility.ts`) pour les toits ICI et pour les arêtes de mur
 *  (`../aretes.ts`) : une seule vérité, jamais deux qui pourraient diverger.
 *
 *  Un allié dégage l'ESPACE HABITÉ où il se tient, à l'échelle entière de cet espace : la PIÈCE quand
 *  il en occupe une (toutes ses cases, quel que soit le nombre de travées de charpente qui la
 *  traversent — le découpage de charpente est une vérité de SILHOUETTE, il ne découpe pas ce que le
 *  joueur a le droit de voir). Le bâti n'est pas zoné partout — un auteur trace ses murs avant de
 *  poser ses pièces (mesuré sur La Diligence : 119 des 959 cases couvertes par une masse
 *  n'appartiennent à aucune zone intérieure) : sans pièce déclarée, l'espace de l'allié est
 *  l'EMPRISE de la masse qui l'abrite, à l'un des niveaux qu'elle couvre.
 *
 *  Il dégage AUSSI le COUVERCLE (`overheadCells`) : les cases de toute masse dont l'emprise le
 *  surplombe, aux niveaux strictement au-dessus du sien, et l'emprise de sa pièce sur chaque couche
 *  au-dessus de la sienne — l'étage posé sur une salle que nulle masse ne porte. Une masse peut le coiffer sans qu'il en
 *  occupe aucun niveau — mesuré sur La Diligence : sous le passage couvert (17,12,z0), la seule
 *  masse qui porte l'étage est `diligence-auto-z1-l1-0` (z=1, levels=1), et l'allié y était DEHORS
 *  pour la loi de dégagement : 0 nappe levée sur 76.
 *
 *  Un allié à ciel ouvert ne dégage rien — aucune pièce, aucune emprise ne le contient ni ne le coiffe.
 *
 *  Le couvercle de chaque allié, sous la clé `x,y,z` de sa case (`spaceCellKey`), se lit dans `overheadCellsByAlly`
 *  (MyEdO/game#6953).
 *
 *  Résolu une fois par scène, par catalogue et par cases des alliés (`memoByRefDeps`) : ses lecteurs d'un même pas (nappes,
 *  arêtes, couvercle) reçoivent le même espace. */
export function clearedSpace(scene: SceneDesToits, allies: readonly { x: number; y: number; z?: number }[], cat: Catalogue = catalogueDuProcessus()): ClearedSpace {
  return espaceRetenu(scene, [cat, ...allies.flatMap((a) => [a.x, a.y, a.z])], () => espaceDegage(scene, allies, cat));
}

function espaceDegage(scene: SceneDesToits, allies: readonly { x: number; y: number; z?: number }[], cat: Catalogue): ClearedSpace {
  const zoneIds = new Set<string>();
  const zoneCells = new Map<string, ReadonlySet<string>>();
  const roomlessCells = new Set<string>();
  const overheadCells = new Set<string>();
  const overheadCellsByAlly = new Map<string, ReadonlySet<string>>();
  if (!allies.length) return { zoneIds, zoneCells, roomlessCells, overheadCells, overheadCellsByAlly };
  const masses = effectiveArchitecture(scene, cat).flatMap((body) =>
    body.masses.map((mass) => ({ mass, cells: massFootprintCells(mass.footprint) })));
  const tilesById = roomTilesById(scene); // les cases d'une pièce : UNE dérivation (`noyau/monde/rooms`)
  const couches = scene.layers.map((layer) => layer.z);
  for (const ally of allies) {
    const x = Math.round(ally.x);
    const y = Math.round(ally.y);
    const z = ally.z ?? 0;
    const dessus = new Set<string>();
    const rooms = occupiedRoomIds(scene, [{ x, y, z }]);
    for (const id of rooms) zoneIds.add(id);
    for (const id of rooms)
      for (const key of tilesById.get(id) ?? []) {
        const [rx, ry] = key.split(',');
        for (const lz of couches) if (lz > z) dessus.add(`${rx},${ry},${lz}`);
      }
    for (const { mass, cells } of masses) {
      if (!massCovers(mass, cells, x, y, z)) continue;
      const bottom = mass.z - mass.levels + 1;
      if (!rooms.size && z >= bottom) for (const key of massSpaceCells(mass, cells)) roomlessCells.add(key);
      for (let mz = Math.max(z + 1, bottom); mz <= mass.z; mz++)
        for (const key of cells) dessus.add(`${key},${mz}`);
    }
    for (const key of dessus) overheadCells.add(key);
    overheadCellsByAlly.set(spaceCellKey(x, y, z), dessus);
  }
  for (const id of zoneIds) zoneCells.set(id, tilesById.get(id) ?? new Set<string>());
  return { zoneIds, zoneCells, roomlessCells, overheadCells, overheadCellsByAlly };
}

/** Forme résolue + emprise + `roomZoneIds` dérivés d'une masse — calcul PARTAGÉ par les nappes
 *  (`resolveNappes`), l'éditeur (`noyau/sceneEdit.ts`) et la validation de scène (`noyau/validateScene.ts`) :
 *  une seule dérivation, jamais deux formules qui pourraient diverger. */
export function resolveMass(scene: Pick<Scene, 'dimensions' | 'effectZones' | 'layers' | 'metresPerTile'>, mass: BuildingMass): { cells: Set<string>; shape: RoofShapeSpec; roomZoneIds: string[] } {
  const cells = massFootprintCells(mass.footprint);
  const ridge = resolveMassRidge(mass, cells);
  const pitch = sceneMetresPerTile(scene) * Math.tan((mass.pitchDeg * Math.PI) / 180);
  // Hauteur d'égout ABSOLUE (`GP.h`) : le toit repose sur le SOMMET des murs de l'étage `mass.z`, et un
  // mur se dresse du RELIEF de SA case (`piedDeLArete`, `../scene` : `heightAt`) sur `WALL_H_M`. L'égout se lit donc sur la MÊME source — la cote métrique du plancher sous
  // l'emprise, jamais une cote déduite de l'index d'étage : un bâtiment sur une butte, une terrasse ou
  // un quai surélevé garde son toit sur ses murs. `levels` ne compte que les niveaux COUVERTS vers le
  // bas (`massRoomZoneIds`) et ne dit RIEN de l'altitude.
  //
  // EMPRISE NON PLANE (cage d'escalier, bâtiment à cheval sur un dénivelé) : l'égout est UNE cote et se
  // prend au point HAUT. C'est le seul choix cohérent avec les murs : au point BAS, la nappe passerait
  // SOUS le sommet des murs des cases hautes — le grief même qu'on corrige — et jusque SOUS leur
  // plancher quand le dénivelé atteint une hauteur de mur. Au point haut, aucun mur porté n'est
  // traversé et le volume coiffé garde au moins un étage de hauteur partout.
  let topFloorM = -Infinity;
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    topFloorM = Math.max(topFloorM, heightAt(scene, x, y, mass.z));
  }
  const eaveHeightM = topFloorM + WALL_H_M;
  const shape: RoofShapeSpec = { profile: mass.profile, ridge, pitch, eaveHeightM, eaveSide: mass.eaveSide };
  return { cells, shape, roomZoneIds: massRoomZoneIds(scene, mass, cells) };
}

/** Ce que porte toute NAPPE : son niveau (`z`, la couche qu'elle coiffe), sa couverture (id du domaine `roof` de
 *  `materials.json`), les cases qu'elle couvre et son groupe ; chaque porteur y ajoute sa forme (`shape`) et le champ de
 *  hauteur qu'elle lit (`field`). */
interface NappeCommune {
  z: number;
  couverture: string;
  cells: Set<string>;
  groupId: string;
}

/** NAPPE d'une masse : ce qu'elle PAVE (`cells`, sa forme propre — les traitements d'EXTRÉMITÉ, cf.
 *  `gableEnds`) et le CHAMP de hauteur qu'elle LIT, celui de son GROUPE. Un groupe réunit les masses
 *  d'un même corps, au même `z`, de même égout MESURÉ, dont les cellules sont 4-adjacentes et que
 *  `mayShareNappe` autorise à partager une pente : leur champ court sur l'union de leurs emprises, si
 *  bien qu'au joint le versant CONTINUE (la noue s'ouvre à l'angle rentrant du domaine) au lieu de retomber deux fois à
 *  l'égout. Un groupe impose UNE pente, refittée sur la portée de l'union (`groupField`) : y entrer
 *  coûte sa pente propre, ce qu'une masse DÉRIVÉE peut payer et une masse AUTHORÉE non. Une masse dont
 *  le profil n'est pas celui du champ commun garde le sien en ENVELOPPE (`ChampDeCases.propre`). Un
 *  groupe d'UNE masse : domaine = ses cellules, forme = la sienne — le champ est alors exactement
 *  `riseAt(v, cells, shape)`. */
export interface NappeDeCorps extends NappeCommune {
  bodyId: string;
  mass: BuildingMass;
  shape: RoofShapeSpec;
  roomZoneIds: string[];
  field: ChampDeCases;
}

/** NAPPE d'une emprise (`Scene.emprises`) : ses cases couvertes (`casesCouvertes`), un pignon sur le faîte de son
 *  emprise résolue (`empriseResolue`), à l'égout du haut de son dernier étage, seule de son groupe. */
export interface NappeDEmprise extends NappeCommune {
  empriseId: string;
  shape: FormeDeContour;
  field: ChampDeContour;
}

/** NAPPE de toit, de son porteur : une masse d'un corps (`NappeDeCorps`) ou une emprise (`NappeDEmprise`). */
export type MassNappe = NappeDeCorps | NappeDEmprise;

type ResolvedMass = { mass: BuildingMass; cells: Set<string>; shape: RoofShapeSpec; roomZoneIds: string[] };

/** Champ COMMUN d'un groupe de plusieurs masses : domaine = union des emprises, sous le profil COMMUN —
 *  `gable` de leur faîtage quand toutes sont des `gable` de même faîtage, `hip` (distance de Tchebychev au bord)
 *  sinon — et UNE pente refittée sur la portée du domaine (`penteDeComble`, `noyau/sceneEdit.ts` —
 *  la borne de comble #947 est celle du corps, jamais une seconde copie ; sans arrondi, puisque rien ne l'écrit). La portée que cette borne lit
 *  est celle que la montée franchit à `portée/2` : la plus large tranche ⊥ au faîtage (`localCrossSpans`)
 *  pour un `gable`, `2 × profondeur` pour une croupe. */
function groupField(scene: Pick<Scene, 'metresPerTile' | 'roofDefaults'>, body: ArchitectureBody, group: readonly ResolvedMass[], cat: Catalogue): ChampDeCases {
  const domain = new Set<string>();
  for (const r of group) for (const key of r.cells) domain.add(key);
  const ridge = group[0].shape.ridge;
  const gable = group.every((r) => r.mass.profile === 'gable' && r.shape.ridge === ridge);
  let portee = 0;
  if (gable) for (const { lo, hi } of localCrossSpans(domain, ridge).values()) portee = Math.max(portee, hi - lo);
  else {
    const segs = boundarySegs(domain);
    for (const key of domain) {
      const [x, y] = key.split(',').map(Number);
      for (const v of [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }]) portee = Math.max(portee, 2 * depthToEave(v, segs));
    }
  }
  const metresPerTile = sceneMetresPerTile(scene);
  const pitchDeg = penteDeComble(
    portee,
    metresPerTile,
    Math.max(...group.map((r) => r.mass.pitchDeg)),
    toitureEffective(scene, body, cat).riseMaxStoreys,
  );
  return roofField(domain, {
    profile: gable ? 'gable' : 'hip',
    ridge: gable ? ridge : resolveMassRidge({}, domain),
    pitch: metresPerTile * Math.tan((pitchDeg * Math.PI) / 180),
    eaveHeightM: group[0].shape.eaveHeightM,
  });
}

/** Deux masses voisines peuvent-elles lire UN champ commun ? Entrer dans un groupe, c'est céder sa
 *  pente au refit du domaine union (`groupField`). Une masse DÉRIVÉE (`derived`) ne
 *  porte aucun geste d'auteur — sa pente est déjà calculée, la recalculer ne jette rien. Une masse
 *  AUTHORÉE porte une intention : elle ne rejoint que ce qui a EXACTEMENT son profil et sa pente, et
 *  jamais si ce profil est `flat` (terrasse) ou `shed` (mono-pente ou appentis de cour), qu'un champ `hip` détruirait. */
const mayShareNappe = (a: ResolvedMass, b: ResolvedMass): boolean => {
  if (a.mass.derived && b.mass.derived) return true;
  for (const r of [a, b])
    if (!r.mass.derived && (r.mass.profile === 'flat' || r.mass.profile === 'shed')) return false;
  return a.mass.profile === b.mass.profile && a.mass.pitchDeg === b.mass.pitchDeg;
};

function nappesOfBody(scene: Pick<Scene, 'dimensions' | 'effectZones' | 'layers' | 'metresPerTile' | 'roofDefaults'>, body: ArchitectureBody, cat: Catalogue): NappeDeCorps[] {
  const resolved: ResolvedMass[] = body.masses.map((mass) => ({ mass, ...resolveMass(scene, mass) }));
  const owner = new Map<string, number>();
  resolved.forEach((r, i) => { for (const key of r.cells) if (!owner.has(key)) owner.set(key, i); });
  const parent = resolved.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  resolved.forEach((r, i) => {
    for (const key of r.cells) {
      const [x, y] = key.split(',').map(Number);
      for (const [dx, dy] of ALL4) {
        const j = owner.get(vk(x + dx, y + dy));
        if (j === undefined || j === i) continue;
        const o = resolved[j];
        if (r.mass.z === o.mass.z && Math.abs(r.shape.eaveHeightM - o.shape.eaveHeightM) < EPS && mayShareNappe(r, o))
          parent[find(i)] = find(j);
      }
    }
  });
  const comps = new Map<number, number[]>();
  resolved.forEach((_, i) => {
    const root = find(i);
    (comps.get(root) ?? comps.set(root, []).get(root)!).push(i);
  });
  const out: NappeDeCorps[] = [];
  const communs = (mass: BuildingMass) => ({ z: mass.z, couverture: mass.material.id });
  for (const members of comps.values()) {
    const group = members.map((i) => resolved[i]);
    const groupId = `${body.id}:${group.map((r) => r.mass.id).join('+')}`;
    if (group.length === 1) {
      out.push({ bodyId: body.id, ...communs(group[0].mass), ...group[0], field: roofField(group[0].cells, group[0].shape), groupId });
      continue;
    }
    const commun = groupField(scene, body, group, cat);
    const champs = group.map((r) => (r.shape.profile === commun.shape.profile ? commun : { ...commun, propre: roofField(r.cells, r.shape) }));
    // Le demi-pas se décide sur TOUT le domaine, chaque case sous la hauteur de la masse qui la pave.
    const champDe = new Map<string, ChampDeCases>();
    group.forEach((r, i) => { for (const key of r.cells) if (!champDe.has(key)) champDe.set(key, champs[i]); });
    const demiPas = demiPasDu(commun.shape.profile, commun.domain, (key) => (v) => fieldHeightAt(champDe.get(key)!, v));
    const communRaffine = { ...commun, demiPas };
    group.forEach((r, i) => {
      const field = champs[i] === commun ? communRaffine : { ...communRaffine, propre: champs[i].propre };
      out.push({ bodyId: body.id, ...communs(r.mass), ...r, field, groupId });
    });
  }
  return out;
}

/** Clé d'indexation d'une nappe — `bodyId` compris : deux corps peuvent nommer leurs masses pareil. */
export const nappeKey = (bodyId: string, massId: string): string => `${bodyId}|${massId}`;

const nappesRetenues = memoByRefDeps<SceneDesToits, ReadonlyMap<string, MassNappe>>();

/** Le porteur d'une nappe d'emprise au sens de `nappeKey` et des éléments de toit (`RoofEl.bodyId`), préfixé pour ne
 *  jamais rencontrer un id de corps, et la section de sa nappe (`RoofEl.sectionId`). */
const corpsDeLEmprise = (id: string): string => `emprise/${id}`;
const SECTION_D_EMPRISE = 'toit';

/** Nappes de la scène, par `nappeKey` — SOURCE UNIQUE de la hauteur de toit : `buildRoofs` (pans et
 *  pignons), `./ornements.ts` (ornements de faîte) et `../facades` (décors posés sur le toit) lisent LE MÊME champ.
 *  Une nappe par masse de corps (`nappesOfBody`), puis une par emprise qui couvre une case (`casesCouvertes`), sous la
 *  clé `nappeKey('emprise/<id>', 'toit')`, au niveau 0 où se pose son sol (`empriseResolue`) : un pignon au faîte de son
 *  emprise résolue, couvert de
 *  la couverture de son type (`buildingRoofMaterial`), sinon de celle de la scène. Mémoïsées par scène et catalogue. */
export function resolveNappes(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, MassNappe> {
  return nappesRetenues(scene, [cat], () => {
    const out = new Map<string, MassNappe>();
    for (const body of effectiveArchitecture(scene, cat))
      for (const nappe of nappesOfBody(scene, body, cat)) out.set(nappeKey(body.id, nappe.mass.id), nappe);
    const couvertes = casesCouvertes(scene);
    const coin = (p: VXY): VXY => ({ x: p.x + 0.5, y: p.y + 0.5 });
    for (const emprise of scene.emprises ?? []) {
      const cases = couvertes.get(emprise.id) ?? [];
      if (!cases.length) continue;
      const { etages, penteDeg, faite } = empriseResolue(scene, emprise, cat);
      const dernier = etages[etages.length - 1];
      const shape: FormeDeContour = {
        profile: 'gable',
        faiteDeg: faite.angleDeg,
        pitch: sceneMetresPerTile(scene) * Math.tan((penteDeg * Math.PI) / 180),
        eaveHeightM: dernier.piedM + dernier.hauteurM,
      };
      const corps = corpsDeLEmprise(emprise.id);
      out.set(nappeKey(corps, SECTION_D_EMPRISE), {
        empriseId: emprise.id,
        z: 0,
        couverture: (buildingRoofMaterial(emprise.style, cat) ?? scene.roofDefaults.material).id,
        cells: new Set(cases.map((c) => vk(c.x, c.y))),
        shape,
        field: { contour: emprise.contour.map(coin), faite: { de: coin(faite.de), a: coin(faite.a) }, demiPortee: faite.demiPortee, shape },
        groupId: corps,
      });
    }
    return out;
  });
}

/** La nappe de corps de clé `cle` (`nappeKey`) de `nappes`. Une clé tirée d'un corps et de l'une de ses masses désigne
 *  toujours une nappe de corps : toute autre est une erreur de l'appelant. */
export function nappeDeCorps(nappes: ReadonlyMap<string, MassNappe>, cle: string): NappeDeCorps {
  const nappe = nappes.get(cle);
  if (!nappe || !('mass' in nappe)) throw new Error(`nappeDeCorps : aucune nappe de corps sous la clé ${cle}`);
  return nappe;
}

/** Les pans de chaque nappe de `scene`, par `nappeKey` : `roofPans` de ses cellules sur le champ de son groupe, à
 *  l'avant-toit de sa couverture (`eaveOverhangM` en cases, `fasciaDropM`). SOURCE UNIQUE des pans que servent
 *  `buildRoofs` et des faîtes qu'en tire `../piecesDeToit.ts`. Mémoïsés par scène et catalogue. */
export function pansDesNappes(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, RoofPanGeometry[]> {
  return pansRetenus(scene, [cat], () => calculerLesPans(scene, cat));
}

const pansRetenus = memoByRefDeps<SceneDesToits, ReadonlyMap<string, RoofPanGeometry[]>>();

function calculerLesPans(scene: SceneDesToits, cat: Catalogue): ReadonlyMap<string, RoofPanGeometry[]> {
  const out = new Map<string, RoofPanGeometry[]>();
  const nappes = resolveNappes(scene, cat);
  const parCase = nappesParCase(nappes);
  for (const [cle, nappe] of nappes) {
    const def = roofMaterial(nappe.couverture, cat);
    const overhang = (def.eaveOverhangM ?? 0) / sceneMetresPerTile(scene);
    const fasciaDrop = def.fasciaDropM ?? 0;
    if (!('mass' in nappe)) {
      const emprise = scene.emprises!.find((e) => e.id === nappe.empriseId)!;
      out.set(cle, pansDuContour(nappe.field, nappe.couverture, { overhang, fasciaDrop }, aveugles(scene, emprise)));
      continue;
    }
    const eave = {
      overhang,
      fasciaDrop,
      // Le toit voisin qui naît à son égout ou plus haut : son débord le percerait.
      mitoyen: (x: number, y: number) => {
        const voisine = parCase.get(nappe.z)?.get(vk(x, y));
        return !!voisine && voisine !== nappe && voisine.shape.eaveHeightM >= nappe.shape.eaveHeightM - EPS;
      },
    };
    out.set(cle, roofPans(nappe.cells, nappe.couverture, eave, nappe.field.shape, nappe.field).pans);
  }
  return out;
}

/** Le point où le segment `p`→`q` croise la ligne de faîtage `faite`, ses deux bouts pris dans un ordre CANONIQUE : deux
 *  pièces qui partagent le segment le parcourent en sens opposés et doivent rendre le MÊME point au bit près. */
function coupeAuFaite(faite: ChampDeContour['faite'], p: VXY, q: VXY): VXY {
  const [a, b] = q.x < p.x || (q.x === p.x && q.y < p.y) ? [q, p] : [p, q];
  const [da, db] = [auFaite(faite, a), auFaite(faite, b)];
  const t = da / (da - db);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Les PANS d'un champ de contour (`ChampDeContour`), couverts de `matId` : le contour triangulé
 *  (`trianglesDuPolygone`), chaque triangle coupé à la ligne de faîtage, les morceaux de chaque versant fusionnés en
 *  boucles de bord (`bouclesDuBord`), levées par `fieldHeightAt`. Puis l'AVANT-TOIT de chaque côté du contour que
 *  `aveugle` ne dit pas mitoyen, coupé au faîtage : un soffite qui prolonge le plan de son versant de `eave.overhang`
 *  cases vers le dehors et sa fascia, servis avec le premier pan de ce versant. Comme pour `roofPans`, un bout de
 *  soffite se prolonge le long de son côté à un angle saillant, reste à l'angle rentrant où son bord extérieur
 *  s'arrête à l'onglet des deux débords, et ne se prolonge ni au faîtage ni contre un côté mitoyen. PUR. */
function pansDuContour(field: ChampDeContour, matId: string, eave: Omit<EaveSpec, 'mitoyen'>, aveugle: readonly boolean[]): RoofPanGeometry[] {
  const { contour, faite, shape } = field;
  const d = (v: VXY) => auFaite(faite, v);
  const long = Math.hypot(faite.a.x - faite.de.x, faite.a.y - faite.de.y);
  const u = { x: (faite.a.x - faite.de.x) / long, y: (faite.a.y - faite.de.y) / long };
  const VERSANTS = [1, -1] as const;
  // Le versant `s` est le côté du faîte où `d` a le signe de `s` : h = égout + pente × (demi-portée − s × d).
  const plan = (s: 1 | -1, v: VXY) => shape.eaveHeightM + shape.pitch * (field.demiPortee - s * d(v));
  const gradient = (s: 1 | -1) => ({ gx: s * shape.pitch * u.y, gy: -s * shape.pitch * u.x });
  const enEspace = contour.map((p) => ({ x: p.x, y: 0, z: p.y }));
  const rang = new Map(enEspace.map((p, i) => [p, i]));
  const morceaux = new Map<1 | -1, VXY[][]>(VERSANTS.map((s) => [s, []]));
  for (const tri of trianglesDuPolygone(enEspace)) {
    const pts = tri.map((p) => contour[rang.get(p)!]);
    for (const s of VERSANTS) {
      const morceau: VXY[] = [];
      pts.forEach((p, l) => {
        const q = pts[(l + 1) % 3];
        if (s * d(p) >= 0) morceau.push(p);
        if (d(p) * d(q) < 0) morceau.push(coupeAuFaite(faite, p, q));
      });
      if (morceau.length >= 3) morceaux.get(s)!.push(morceau);
    }
  }
  const comptes = new Map<string, number>();
  const pans = new Map<1 | -1, RoofPanGeometry[]>(VERSANTS.map((s) => {
    const { gx, gy } = gradient(s);
    const part = partOf(gx, gy);
    return [s, bouclesDuBord(morceaux.get(s)!).map((loop): RoofPanGeometry => {
      const n = comptes.get(part) ?? 0;
      comptes.set(part, n + 1);
      const face: Face = { poly: loop.map((v) => ({ x: v.x - 0.5, y: v.y - 0.5, h: fieldHeightAt(field, v) })), material: { domain: 'roof', id: matId, part }, oriented: false };
      return { id: `${part.toLowerCase()}-${n}`, face, faces: [face], gx, gy };
    })];
  }));
  const e = eave.overhang;
  if (e > EPS) {
    const nb = contour.length;
    let aire = 0;
    contour.forEach((p, k) => { const q = contour[(k + 1) % nb]; aire += p.x * q.y - q.x * p.y; });
    const sens = Math.sign(aire);
    const direction = (k: number) => {
      const [p, q] = [contour[k], contour[(k + 1) % nb]];
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      return { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
    };
    const dehors = (t: VXY) => ({ x: sens * t.y, y: -sens * t.x });
    // Ce dont le bord intérieur et le bord extérieur du soffite du côté `k` débordent son sommet `sommet` le long du
    // côté : prolongés à un angle saillant, arrêtés au sommet contre un côté mitoyen, le bord extérieur reculé jusqu'à
    // l'onglet des deux débords à un angle rentrant.
    const auSommet = (k: number, sommet: number): [number, number] => {
      const voisin = sommet === k ? (k + nb - 1) % nb : (k + 1) % nb;
      if (aveugle[voisin]) return [0, 0];
      const [t, tv] = [direction(k), direction(voisin)];
      const [entrant, sortant] = sommet === k ? [tv, t] : [t, tv];
      if (Math.sign(entrant.x * sortant.y - entrant.y * sortant.x) === sens) return [e, e];
      const [n, nv] = [dehors(t), dehors(tv)];
      const loin = sommet === k ? t : { x: -t.x, y: -t.y };
      const croise = loin.x * nv.x + loin.y * nv.y;
      return [0, Math.abs(croise) < EPS ? 0 : (-e * (1 - (n.x * nv.x + n.y * nv.y))) / croise];
    };
    contour.forEach((p, k) => {
      if (aveugle[k]) return;
      const q = contour[(k + 1) % nb];
      const t = direction(k);
      const n = dehors(t);
      const bouts: { v: VXY; sommet?: number }[] = [{ v: p, sommet: k }];
      if (d(p) * d(q) < 0) bouts.push({ v: coupeAuFaite(faite, p, q) });
      bouts.push({ v: q, sommet: (k + 1) % nb });
      for (let i = 0; i + 1 < bouts.length; i++) {
        const [a, b] = [bouts[i], bouts[i + 1]];
        const s: 1 | -1 = d({ x: (a.v.x + b.v.x) / 2, y: (a.v.y + b.v.y) / 2 }) >= 0 ? 1 : -1;
        const porteur = pans.get(s)![0];
        if (!porteur) continue;
        const [ia, oa] = a.sommet === undefined ? [0, 0] : auSommet(k, a.sommet);
        const [ib, ob] = b.sommet === undefined ? [0, 0] : auSommet(k, b.sommet);
        const gp = (v: VXY): GP => ({ x: v.x - 0.5, y: v.y - 0.5, h: plan(s, v) });
        const le = (v: VXY, l: number, large: number) => gp({ x: v.x + t.x * l + n.x * large, y: v.y + t.y * l + n.y * large });
        const [a2, b2, aO, bO] = [le(a.v, -ia, 0), le(b.v, ib, 0), le(a.v, -oa, e), le(b.v, ob, e)];
        porteur.faces.push({ poly: [a2, b2, bO, aO], material: { domain: 'roof', id: matId, part: 'soffite' }, oriented: false });
        if (eave.fasciaDrop > EPS) {
          const [aF, bF] = [{ ...aO, h: aO.h - eave.fasciaDrop }, { ...bO, h: bO.h - eave.fasciaDrop }];
          porteur.faces.push({ poly: [aO, bO, bF, aF], material: { domain: 'roof', id: matId, part: 'fascia' }, oriented: false });
        }
      }
    });
  }
  return [...pans.values()].flat();
}

/** Les PIGNONS d'un champ de contour : sur chaque côté du contour où la nappe monte au-dessus de l'égout, le mur
 *  vertical de l'égout à la nappe, son profil haut levé par `fieldHeightAt` aux deux sommets et au faîtage qu'il
 *  croise (repère des cases centrées). PUR. */
function pignonsDuContour(field: ChampDeContour): GP[][] {
  const { contour, faite, shape } = field;
  const gp = (v: VXY, h: number): GP => ({ x: v.x - 0.5, y: v.y - 0.5, h });
  return contour.flatMap((p, k) => {
    const q = contour[(k + 1) % contour.length];
    const profil = auFaite(faite, p) * auFaite(faite, q) < 0 ? [p, coupeAuFaite(faite, p, q), q] : [p, q];
    const dessus = profil.map((v) => gp(v, fieldHeightAt(field, v)));
    if (dessus.every((v) => Math.abs(v.h - shape.eaveHeightM) < EPS)) return [];
    return [dedupeLoop([...dessus, gp(q, shape.eaveHeightM), gp(p, shape.eaveHeightM)])];
  });
}

/** Les pignons de chaque nappe de corps de `scene`, par `nappeKey` : `gableEnds` de ses cellules sur le champ de son groupe, une
 *  extrémité jointive à un volume contigu de son niveau ne se fermant pas, celle qui bute sur une nappe voisine, de son
 *  groupe ou d'un autre bâtiment, ne fermant que la marche qui dépasse sa voisine (MyEdO/game#6515). SOURCE UNIQUE des pignons de corps que dressent `buildRoofs` et que coiffent les ornements de faîte
 *  (`sommetDuPignon`) ; ceux d'une nappe d'emprise suivent son contour (`pignonsDuContour`). Mémoïsés par scène et catalogue. */
export function pignonsDesNappes(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, GableEnd[]> {
  return pignonsRetenus(scene, [cat], () => calculerLesPignons(scene, cat));
}

const pignonsRetenus = memoByRefDeps<SceneDesToits, ReadonlyMap<string, GableEnd[]>>();

/** La nappe qui pave chaque case, par niveau : la voisine d'un bout de faîtage jointif (`gableEnds(…, voisine)`) ou
 *  d'un égout mitoyen (`EaveSpec.mitoyen`). */
function nappesParCase(nappes: ReadonlyMap<string, MassNappe>): Map<number, Map<string, MassNappe>> {
  const parNiveau = new Map<number, Map<string, MassNappe>>();
  for (const nappe of nappes.values()) {
    const parCase = parNiveau.get(nappe.z) ?? parNiveau.set(nappe.z, new Map()).get(nappe.z)!;
    for (const key of nappe.cells) if (!parCase.has(key)) parCase.set(key, nappe);
  }
  return parNiveau;
}

function calculerLesPignons(scene: SceneDesToits, cat: Catalogue): ReadonlyMap<string, GableEnd[]> {
  const nappes = resolveNappes(scene, cat);
  // Cases COUVERTES par un volume, à chaque niveau qu'il bâtit (`mass.z - levels + 1 .. mass.z`) — la jointure de
  // deux volumes contigus se lit ici, case par case (`gableEnds(..., covered)`).
  const roofedAtZ = new Map<number, Set<string>>();
  for (const body of effectiveArchitecture(scene, cat))
    for (const mass of body.masses)
      for (let z = mass.z - mass.levels + 1; z <= mass.z; z++) {
        const set = roofedAtZ.get(z) ?? roofedAtZ.set(z, new Set<string>()).get(z)!;
        for (const key of massFootprintCells(mass.footprint)) set.add(key);
      }
  const nappeAtZ = nappesParCase(nappes);
  const out = new Map<string, GableEnd[]>();
  for (const [cle, nappe] of nappes) {
    if (!('mass' in nappe)) continue;
    const { mass, cells, shape, field } = nappe;
    const voisine = (x: number, y: number): ChampDeCases | undefined => {
      const n = nappeAtZ.get(mass.z)?.get(vk(x, y));
      return n && n !== nappe && 'mass' in n ? n.field : undefined;
    };
    out.set(cle, gableEnds(cells, shape, (x, y) => roofedAtZ.get(mass.z)?.has(vk(x, y)) ?? false, field, voisine));
  }
  return out;
}

/** Le SOMMET du pignon que borde l'arête `edge` de `scene` (`pignonsDesNappes`) : son point (repère des cases centrées),
 *  sa hauteur (m) et sa nappe (`nappeKey`) ; `null` quand aucun pignon d'une masse qui bâtit l'étage de l'arête ne la
 *  prolonge. PUR. */
export function sommetDuPignon(
  scene: SceneDesToits,
  edge: { x: number; y: number; side: WallSide; z?: number },
  cat: Catalogue = catalogueDuProcessus(),
): { x: number; y: number; hM: number; nappe: string } | null {
  const z = edge.z ?? 0;
  const nappes = resolveNappes(scene, cat);
  for (const [cle, pignons] of pignonsDesNappes(scene, cat)) {
    const { mass } = nappeDeCorps(nappes, cle);
    if (z > mass.z || z < mass.z - mass.levels + 1) continue;
    const pignon = pignons.find((p) => p.edges.some((e) => e.x === edge.x && e.y === edge.y && e.side === edge.side));
    if (!pignon) continue;
    const sommet = pignon.poly.reduce((haut, p) => (p.h > haut.h ? p : haut));
    return { x: sommet.x, y: sommet.y, hM: sommet.h, nappe: cle };
  }
  return null;
}

function roofGeometry(scene: SceneDesToits, cat: Catalogue): Viewed<RoofEl, ClearedSpace>[] {
  const out: Viewed<RoofEl, ClearedSpace>[] = [];
  const bodies = effectiveArchitecture(scene, cat);
  const nappes = resolveNappes(scene, cat);
  for (const body of bodies) {
    // ESPACE du CORPS entier : dernière lecture de matière d'une fermeture (`closureAppearance`).
    const bodySpace = new Set<string>();
    for (const mass of body.masses)
      for (const key of massSpaceCells(mass, massFootprintCells(mass.footprint))) bodySpace.add(key);
    for (const mass of body.masses) {
      // La masse PAVE ses cellules ; la HAUTEUR vient du champ de son groupe de nappe (`resolveNappes`).
      const { cells, roomZoneIds, field } = nappeDeCorps(nappes, nappeKey(body.id, mass.id));
      const forme = formeDeLaNappe(field);
      // Le dégagement se décide au CONTEXTE (espace dégagé, résolu une fois par appel) et non par
      // case de brouillard : une nappe ne porte pas de voile, elle est peinte ou elle ne l'est pas.
      const space = { roomZoneIds, cells: massSpaceCells(mass, cells) };
      const rule: ViewRule<ClearedSpace> = { kind: 'contexte', truth: (cleared) => cutawayForSection(space, cleared) === 'hidden' };
      const sectionCells = [...cells].map((key) => {
        const [x, y] = key.split(',').map(Number);
        return { x, y };
      });
      for (const pan of pansDesNappes(scene, cat).get(nappeKey(body.id, mass.id))!) {
        const panCellsList = panCells(pan.face, sectionCells);
        const minX = Math.min(...panCellsList.map((cell) => cell.x));
        const minY = Math.min(...panCellsList.map((cell) => cell.y));
        out.push({
          off: {
            kind: 'roof',
            key: `roof:${body.id}:${mass.id}:${pan.id}`,
            bodyId: body.id,
            sectionId: mass.id,
            panId: pan.id,
            roomZoneIds: [...roomZoneIds],
            profile: forme.profile,
            ridge: forme.ridge,
            pitch: forme.pitch,
            eaveHeightM: forme.eaveHeightM,
            cell: { x: minX, y: minY, z: mass.z },
            cells: panCellsList,
            material: mass.material.id,
            faces: pan.faces,
            states: {
              visible: true,
              roofOccupied: false,
            },
          },
          rule,
        });
      }

      // ── FERMETURES DE COMBLE (pignons) — pièces de la NAPPE, pas des cloisons de la scène : elles
      //    portent la MÊME `rule` que ses pans, donc le MÊME sort au dégagement — un pignon ne survit
      //    jamais seul à la levée de son toit. Leur MATIÈRE est celle du mur qu'elles prolongent —
      //    d'où une face `domain:'structure'`, peinte avec l'appareillage et le colombage de
      //    ce mur. Le traitement d'extrémité reste celui de LA MASSE (`shape`) — le champ
      //    du groupe donne les hauteurs, il ne décide pas si une extrémité se ferme.
      pignonsDesNappes(scene, cat).get(nappeKey(body.id, mass.id))!.forEach((end, i) => {
        const edges = [];
        for (let z = mass.z; z >= mass.z - mass.levels + 1; z--)
          for (const edge of end.edges) edges.push({ ...edge, z });
        const appearance = closureAppearance(scene, edges, space.cells, bodySpace);
        if (!appearance) return; // corps sans AUCUN mur : pas de bâti, donc pas de pignon à prolonger
        const minX = Math.min(...end.inside.map((cell) => cell.x));
        const minY = Math.min(...end.inside.map((cell) => cell.y));
        out.push({
          off: {
            kind: 'roof',
            key: `roof:${body.id}:${mass.id}:pignon-${i}`,
            bodyId: body.id,
            sectionId: mass.id,
            panId: `pignon-${i}`,
            roomZoneIds: [...roomZoneIds],
            profile: forme.profile,
            ridge: forme.ridge,
            pitch: forme.pitch,
            eaveHeightM: forme.eaveHeightM,
            cell: { x: minX, y: minY, z: mass.z },
            cells: end.inside,
            material: mass.material.id,
            faces: [{ poly: end.poly, material: { domain: 'structure', id: appearance, part: 'face' }, side: end.edges[0].side, oriented: false }],
            states: { visible: true, roofOccupied: false },
          },
          rule,
        });
      });
    }
  }
  // ── Les NAPPES D'EMPRISE : leurs pans, puis leurs pignons (`pignonsDuContour`) à la face de l'apparence de leur dernier
  //    étage, sous la même règle de dégagement que leurs pans, sur l'espace de leurs cases couvertes.
  for (const [cle, nappe] of nappes) {
    if ('mass' in nappe) continue;
    const corps = corpsDeLEmprise(nappe.empriseId);
    const { etages } = empriseResolue(scene, scene.emprises!.find((e) => e.id === nappe.empriseId)!, cat);
    const space = { roomZoneIds: [], cells: massSpaceCells({ z: nappe.z, levels: 1 }, nappe.cells) };
    const rule: ViewRule<ClearedSpace> = { kind: 'contexte', truth: (cleared) => cutawayForSection(space, cleared) === 'hidden' };
    const sectionCells = [...nappe.cells].map((key) => {
      const [x, y] = key.split(',').map(Number);
      return { x, y };
    });
    const element = (panId: string, face: Face, faces: Face[]): Viewed<RoofEl, ClearedSpace> => {
      const cells = panCells(face, sectionCells);
      return {
        off: {
          kind: 'roof',
          key: `roof:${corps}:${SECTION_D_EMPRISE}:${panId}`,
          bodyId: corps,
          sectionId: SECTION_D_EMPRISE,
          panId,
          roomZoneIds: [],
          profile: nappe.shape.profile,
          pitch: nappe.shape.pitch,
          eaveHeightM: nappe.shape.eaveHeightM,
          cell: { x: Math.min(...cells.map((c) => c.x)), y: Math.min(...cells.map((c) => c.y)), z: nappe.z },
          cells,
          material: nappe.couverture,
          faces,
          states: { visible: true, roofOccupied: false },
        },
        rule,
      };
    };
    for (const pan of pansDesNappes(scene, cat).get(cle)!) out.push(element(pan.id, pan.face, pan.faces));
    const apparence = etages[etages.length - 1].apparence;
    pignonsDuContour(nappe.field).forEach((poly, i) => {
      const face: Face = { poly, material: { domain: 'structure', id: apparence, part: 'face' }, oriented: false };
      out.push(element(`pignon-${i}`, face, [face]));
    });
  }
  return out;
}

/** Éléments `roof` de la scène, DÉRIVÉS des masses de bâtiment et des emprises (`Scene.emprises`). Les corps se lisent par
 *  `effectiveArchitecture` (`noyau/sceneEdit.ts`) : les masses `derived` se RECALCULENT du plan à
 *  chaque construction — toute mutation de plan (pièce, case, étage, exclusion) fait suivre la
 *  toiture, sans qu'aucune mutation n'ait à la re-matérialiser ; les masses authorées passent
 *  intactes. Une nappe de toit ne prend pas le voile case par case (#818, enveloppe par nature) : pas de paramètre `visible` ici, `roofOccupied` porte SEUL son sort — à
 *  l'échelle de l'ESPACE HABITÉ couvert et de la MASSE vue, jamais de la travée de charpente (loi
 *  `cutawayForSection`, espace et vue résolus par `clearedSpace`), et c'est la SEULE vérité de vue
 *  portée par la règle de chaque pan (#808 : la géométrie, elle, ne bouge pas au pas).
 *  La GÉOMÉTRIE des nappes est mémoïsée (`viewedBuilder`) : un pas ne
 *  re-dérive AUCUNE masse — il ne rejoue que le DÉGAGEMENT, et rend le TABLEAU PRÉCÉDENT tant que
 *  l'espace dégagé ne change pas. Le dégagement est calculé UNE fois par masse et porté par TOUS ses
 *  pans : deux pans d'une même nappe ne se lèvent jamais l'un sans l'autre. */
export function buildRoofs(scene: SceneDesToits, view?: RoofView, cat: Catalogue = catalogueDuProcessus()): RoofEl[] {
  return builderDesToits(cat)(scene, undefined, view);
}

const builderDesToits = memoParIdentite((cat: Catalogue) =>
  viewedBuilder<SceneDesToits, RoofEl, RoofView, ClearedSpace>({
    derive: (scene) => roofGeometry(scene, cat),
    key: () => '', // la géométrie des nappes ne dépend d'AUCUN paramètre de vue
    context: (scene, view) => clearedSpace(scene, view?.allies ?? [], cat),
    withTruth: (off) => ({ ...off, states: { ...off.states, roofOccupied: true } }),
  }));

