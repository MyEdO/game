/**
 * CONVERSION MONDE : les `Face` du pivot (`./types`, GP = tuiles continues + hauteur en
 * MÈTRES) deviennent des triangles en repère three (Y = haut) : `(x, y, h) → (x·mpt, h, y·mpt)`.
 * Module PUR : ni DOM, ni renderer, ni `three`, ni catalogue (des points nus suffisent au maillage).
 *
 * Cinq politiques y vivent :
 *  - ORIENTATION (`orienterPoly`) : le DEHORS d'une face, selon le régime qu'elle DÉCLARE — la
 *    cuisson en tire son sens de parcours, l'instrument de QC son cull ; une seule définition ;
 *  - TRIANGULATION par découpe d'OREILLES (`trianglesDuPolygone`) : une face du pivot est plane et simple, mais pas
 *    toujours convexe (un pan de toit fusionné) ;
 *  - VOLUME d'une face VERTICALE : une face du pivot est un plan d'épaisseur NULLE (l'affine peint des
 *    quads d'écran) — sans surface à 90° de plongée, sans chant à éclairer. Toute face verticale à qui
 *    l'appelant résout une profondeur (`faceDepthM`, dans `./profondeur`) devient
 *    une BOÎTE MINCE centrée sur son plan (`wallBoxPolys`) ;
 *  - MONTANTS à 2 points (poteau, jambage, pilier de tablier `montantsDeLaCouche` de `./floors`) : deux quads verticaux CROISÉS, dont la
 *    largeur arrive par le même paramètre que les épaisseurs (`depthM`, authorée en
 *    mètres au catalogue) ; ces quads entrent dans le calcul coplanaire au même titre que les faces
 *    pleines (un bras de la croix est DANS le plan du panneau qu'il décore) ;
 *  - BIAIS COPLANAIRE : l'affine départage les faces empilées d'un même plan par l'ORDRE d'émission ;
 *    au GPU il faut une séparation métrique — rang d'émission × `COPLANAR_BIAS_M` le long de la normale.
 */
import type { Face, GP } from './types';

/** Point MÉTRIQUE en repère three : X = est, Y = haut, Z = sud. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Polygone monde d'une face (≥ 2 points : un montant n'en a que 2). */
export type WorldPoly = Vec3[];
export type Tri = [Vec3, Vec3, Vec3];

/** Épaisseur (m) d'un volume dont l'appelant n'a rien résolu : AUCUNE. Ce module ne connaît pas les
 *  matériaux. L’appelant transmet les épaisseurs calculées par `faceDepthM` (`./profondeur`). Sans épaisseur
 *  résolue, la face reste un plan. */
const SANS_VOLUME = 0;

/** Séparation métrique d'un cran de rang coplanaire. */
export const COPLANAR_BIAS_M = 0.0015;

/** GP (tuiles + mètres) → point métrique three. */
export function gpToWorld(p: GP, mpt: number): Vec3 {
  return { x: p.x * mpt, y: p.h, z: p.y * mpt };
}

/** Polygone monde d'une face. */
export function facePoly(face: Face, mpt: number): WorldPoly {
  return face.poly.map((p) => gpToWorld(p, mpt));
}

/** Normale unitaire d'un polygone (Newell) ; null si < 3 points ou aire nulle. */
export function polyNormal(poly: WorldPoly): Vec3 | null {
  if (poly.length < 3) return null;
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    nx += (a.y - b.y) * (a.z + b.z);
    ny += (a.z - b.z) * (a.x + b.x);
    nz += (a.x - b.x) * (a.y + b.y);
  }
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-12) return null;
  return { x: nx / len, y: ny / len, z: nz / len };
}

/** CENTRE de la carte, en mètres et en repère three (X = est, Z = sud) : le repère dont la LOI
 *  D'ORIENTATION tire le DEHORS d'une surface verticale qui n'en a aucun (montant). */
export interface CentreCarte {
  x: number;
  z: number;
}

/** En deçà de cette composante verticale, une normale est tenue pour horizontale. */
const NORMALE_HORIZONTALE = 1e-6;

/** LOI D'ORIENTATION d'un polygone monde — UNIQUE définition du DEHORS, servie à la CUISSON
 *  (`sceneMeshes.ts:bakeWorldGeometry`, qui en tire le sens de parcours des triangles et la famille
 *  d'ombrage) comme à l'INSTRUMENT DE QC (`scripts/qc/lib/plancheVolumique.ts`, qui en tire son
 *  cull et sa teinte). Deux régimes, selon ce que la face DÉCLARE (`Face.oriented`) :
 *   - `oriented` : le sens de parcours PORTE déjà le dehors du volume (coquilles closes du décor
 *     volumique `noyau/monde/volume/propVolumes.ts`, boîtes de mur, couronne d'un parcours, paroi d'une case
 *     tournée vers sa voisine plus basse et contremarche tournée vers sa marche basse, `./floors`, `./pente`) —
 *     il se propage tel quel ;
 *   - surface OUVERTE (nappe de sol, toit, montant) : vers le HAUT si horizontale ; vers l'EXTÉRIEUR de
 *     la carte si verticale, seul repli d'une face sans dehors (les quads croisés d'un montant).
 *  Un rendu en `DoubleSide` se moque du sens de parcours, mais la CARTE D'OMBRE non : le décalage de
 *  biais suit la normale, et une normale à l'envers pousse le receveur DANS son ombre.
 *  `normale` est la normale TELLE QUE LA LOI LA PRÉSENTE — retournée quand le parcours va à l'envers ;
 *  la normale géométrique nue ne porte de sens QUE sous le régime `oriented`. */
export function orienterPoly(
  poly: WorldPoly,
  oriented: boolean,
  centre: CentreCarte,
): { versLExterieur: boolean; normale: Vec3 | null } {
  const n = polyNormal(poly);
  const g = poly.reduce((s, p) => ({ x: s.x + p.x / poly.length, z: s.z + p.z / poly.length }), { x: 0, z: 0 });
  const dehors = n ? n.x * (g.x - centre.x) + n.z * (g.z - centre.z) : 0;
  const versLExterieur = oriented || !n ? true : Math.abs(n.y) > NORMALE_HORIZONTALE ? n.y > 0 : dehors >= 0;
  return { versLExterieur, normale: n && !versLExterieur ? { x: -n.x, y: -n.y, z: -n.z } : n };
}

/** CENTRE de la carte de `dimensions` cases à `mpt` mètres par case : celui que la loi d'orientation reçoit. */
export function centreDeLaCarte(dimensions: { w: number; h: number }, mpt: number): CentreCarte {
  return { x: ((dimensions.w - 1) / 2) * mpt, z: ((dimensions.h - 1) / 2) * mpt };
}

/** Un triangle d'une face après la loi d'orientation : ses sommets dans le sens de parcours qui porte le DEHORS,
 *  l'ORDRE appliqué aux sommets d'origine (que tout attribut par sommet, UV comprises, doit suivre) et la normale que
 *  la loi présente. */
export interface TriangleOriente {
  sommets: Tri;
  ordre: readonly [0, 1, 2] | readonly [0, 2, 1];
  normale: Vec3 | null;
}

const ORDRE_DIRECT = [0, 1, 2] as const;
const ORDRE_RETOURNE = [0, 2, 1] as const;

/** Les triangles de la géométrie `g` d'une face, chacun orienté par `orienterPoly` autour de `centre` : la SEULE
 *  boucle qui tire des triangles d'une face leur sens de parcours, lue par la cuisson web et par le volume du monde
 *  des hôtes. */
export function trianglesOrientes(g: FaceGeom, centre: CentreCarte): TriangleOriente[] {
  return g.tris.map((tri) => {
    const { versLExterieur, normale } = orienterPoly(tri, g.oriented, centre);
    const ordre = versLExterieur ? ORDRE_DIRECT : ORDRE_RETOURNE;
    return { sommets: [tri[ordre[0]], tri[ordre[1]], tri[ordre[2]]], ordre, normale };
  });
}

/** Les triangles d'un polygone plan SIMPLE, convexe ou non, par découpe d'OREILLES dans le plan de sa normale. Une
 *  oreille est un sommet strictement saillant dont le triangle ne contient aucun autre sommet, ni dedans ni sur son bord ;
 *  elle se cherche à partir du deuxième sommet, si bien qu'un polygone strictement convexe rend l'éventail depuis son
 *  premier sommet. Un sommet aligné sur ses voisins reste sommet des triangles voisins (aucune jonction en T avec la face
 *  d'à côté) ; une face sans aire n'a aucun triangle. */
export function trianglesDuPolygone(poly: WorldPoly): Tri[] {
  const n = polyNormal(poly);
  if (!n) return [];
  // Projection sur le plan de coordonnées le plus face à la normale, orientée pour que le polygone y tourne dans le sens direct.
  const axe = Math.abs(n.x) >= Math.abs(n.y) && Math.abs(n.x) >= Math.abs(n.z) ? 'x' : Math.abs(n.y) >= Math.abs(n.z) ? 'y' : 'z';
  const sens = Math.sign(n[axe]);
  const plan = (p: Vec3): [number, number] => (axe === 'x' ? [p.y, p.z] : axe === 'y' ? [p.z, p.x] : [p.x, p.y]);
  const pts = poly.map(plan);
  const croix = (a: number, b: number, c: number) =>
    sens * ((pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]));
  const memePoint = (p: number, q: number) => pts[p][0] === pts[q][0] && pts[p][1] === pts[q][1];
  const TOL = 1e-12;
  const restants = poly.map((_, i) => i);
  const out: Tri[] = [];
  const voisins = (k: number): [number, number, number] => {
    const m = restants.length;
    return [restants[(k + m - 1) % m], restants[k], restants[(k + 1) % m]];
  };
  const oreille = (k: number): boolean => {
    const [a, b, c] = voisins(k);
    if (croix(a, b, c) <= TOL) return false;
    return restants.every((q) => memePoint(q, a) || memePoint(q, b) || memePoint(q, c)
      || croix(a, b, q) < -TOL || croix(b, c, q) < -TOL || croix(c, a, q) < -TOL);
  };
  while (restants.length > 3) {
    const k = restants.map((_, i) => (i + 1) % restants.length).find(oreille);
    if (k === undefined) throw new Error(`trianglesDuPolygone : contour non simple (${restants.length} sommets sans oreille)`);
    const [a, b, c] = voisins(k);
    out.push([poly[a], poly[b], poly[c]]);
    restants.splice(k, 1);
  }
  out.push([poly[restants[0]], poly[restants[1]], poly[restants[2]]]);
  return out;
}

/** Les DEUX quads verticaux CROISÉS (X) centrés sur le segment [a,b], de largeur `wM` — la
 *  représentation volumique d'un montant que l'affine dessine en rectangle d'écran. */
export function crossQuadPolys(a: Vec3, b: Vec3, wM: number): WorldPoly[] {
  const h = wM / 2;
  const arms: Vec3[] = [{ x: h, y: 0, z: 0 }, { x: 0, y: 0, z: h }];
  return arms.map((e) => [
    { x: a.x - e.x, y: a.y - e.y, z: a.z - e.z },
    { x: a.x + e.x, y: a.y + e.y, z: a.z + e.z },
    { x: b.x + e.x, y: b.y + e.y, z: b.z + e.z },
    { x: b.x - e.x, y: b.y - e.y, z: b.z - e.z },
  ]);
}

/** Polygone DÉPLACÉ de `d` le long de `n`. */
function offsetPoly(poly: WorldPoly, n: Vec3, d: number): WorldPoly {
  return poly.map((p) => ({ x: p.x + n.x * d, y: p.y + n.y * d, z: p.z + n.z * d }));
}

/** Polygone parcouru à l'envers : sa normale (donc le sens du biais coplanaire) s'inverse. */
function reversePoly(poly: WorldPoly): WorldPoly {
  return [...poly].reverse();
}

/** BOÎTE MINCE (`tM`) centrée sur le plan vertical `poly` de normale `n` : les deux joues parallèles,
 *  la coiffe supérieure et les chants d'extrémité — une arête HORIZONTALE au point bas du polygone est
 *  omise (le dessous d'un mur ne se voit jamais). Chaque quad est réorienté vers le DEHORS de la boîte
 *  pour que le biais coplanaire pousse ses piles hors de la matière. */
export function wallBoxPolys(poly: WorldPoly, n: Vec3, tM: number): WorldPoly[] {
  const h = tM / 2;
  const front = offsetPoly(poly, n, h);
  const back = offsetPoly(poly, n, -h);
  const out: WorldPoly[] = [front, back];
  const yLo = Math.min(...poly.map((p) => p.y));
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (Math.abs(a.y - yLo) < 1e-9 && Math.abs(b.y - yLo) < 1e-9) continue;
    out.push([
      { x: a.x + n.x * h, y: a.y, z: a.z + n.z * h },
      { x: b.x + n.x * h, y: b.y, z: b.z + n.z * h },
      { x: b.x - n.x * h, y: b.y, z: b.z - n.z * h },
      { x: a.x - n.x * h, y: a.y, z: a.z - n.z * h },
    ]);
  }
  const c = polyBounds(out.flat());
  const mid = { x: (c.lo.x + c.hi.x) / 2, y: (c.lo.y + c.hi.y) / 2, z: (c.lo.z + c.hi.z) / 2 };
  return out.map((q) => {
    const qn = polyNormal(q);
    if (!qn) return q;
    const g = q.reduce((s, p) => ({ x: s.x + p.x / q.length, y: s.y + p.y / q.length, z: s.z + p.z / q.length }), { x: 0, y: 0, z: 0 });
    const dehors = qn.x * (g.x - mid.x) + qn.y * (g.y - mid.y) + qn.z * (g.z - mid.z);
    return dehors >= 0 ? q : reversePoly(q);
  });
}

/** Clé de PLAN arrondie au mm : normale CANONIQUE (première composante non nulle positive) + offset. */
function planeKey(poly: WorldPoly): string | null {
  const n = polyNormal(poly);
  if (!n) return null;
  const comps = [n.x, n.y, n.z];
  const lead = comps.find((c) => Math.abs(c) > 1e-9) ?? 1;
  const s = lead < 0 ? -1 : 1;
  const c = { x: n.x * s, y: n.y * s, z: n.z * s };
  const d = c.x * poly[0].x + c.y * poly[0].y + c.z * poly[0].z;
  const r = (v: number) => Math.round(v * 1000);
  return `${r(c.x)},${r(c.y)},${r(c.z)}|${r(d)}`;
}

/** Rang d'émission de chaque polygone parmi les faces de SON plan qui le RECOUVRENT (0 = rien dessous).
 *  Deux sols voisins partagent leur plan sans se recouvrir : tous deux au rang 0, aucun déplacement —
 *  seules les piles réelles (panneau/moulure/plinthe d'un mur, wedge sur son losange, jonction de deux
 *  éléments) se séparent. Un polygone sans plan (moins de 3 points, aire nulle) reçoit 0. La portée =
 *  la liste fournie, à passer à l'échelle de la SCÈNE (une pile peut enjamber deux éléments).
 *
 *  Le rang se cherche par BALAYAGE SPATIAL au sein de chaque plan (`ranksInPlane`), jamais contre tous
 *  les précédents : le plan du sol de l'arène porte 2 384 quads à lui seul (50×40), soit 2,8 millions de
 *  tests de boîtes pour une poignée de recouvrements réels — 475 ms des 532 ms de `bakeWorldGeometry`
 *  mesurés au banc (#1397). Le prédicat de recouvrement, lui, est INCHANGÉ : la grille ne fait que
 *  proposer un SUR-ENSEMBLE de candidats, que `boxesOverlap` tranche comme avant. */
export function coplanarRanks(polys: readonly WorldPoly[]): number[] {
  const ranks = new Array<number>(polys.length).fill(0);
  const groups = new Map<string, number[]>();
  polys.forEach((poly, i) => {
    const key = planeKey(poly);
    if (!key) return;
    const g = groups.get(key);
    if (g) g.push(i);
    else groups.set(key, [i]);
  });
  for (const idx of groups.values()) {
    const rangs = ranksInPlane(idx.map((i) => polyBounds(polys[i])));
    idx.forEach((i, k) => { ranks[i] = rangs[k]; });
  }
  return ranks;
}

/** Les trois axes, et les trois PAIRES d'axes dont `boxesOverlap` demande qu'une au moins recouvre. */
const AXES = ['x', 'y', 'z'] as const;
const PAIRES: readonly [number, number][] = [[0, 1], [0, 2], [1, 2]];

/** Au-delà de ce nombre de cases couvertes, une boîte n'est plus indexée : elle rejoint le lot des
 *  GROSSES, que chaque requête balaie de toute façon. Une dalle qui couvrirait la carte entière rendrait
 *  sinon la maille inutile (une case par mètre carré de scène).
 *  ANGLE MORT ASSUMÉ : un plan fait de N boîtes toutes hors maille retombe en O(N²), même si elles sont
 *  DISJOINTES — mesuré 192 ms à N = 4 000, rang max 0. Aucune scène du dépôt n'en approche (arène 20 ms,
 *  opéra 110 ms pour tous leurs plans réunis) ; une carte qui l'atteindrait demanderait une maille par
 *  plan plutôt qu'un lot à balayer. */
const CASES_MAX = 64;

/** Grille de hachage d'une PAIRE d'axes : les index déjà posés, par case, plus le lot des grosses. */
interface Grille {
  a: number;
  b: number;
  pasA: number;
  pasB: number;
  cases: Map<number, number[]>;
  grosses: number[];
}

/** Pas de maille d'un axe : la MÉDIANE des étendues non dégénérées — une tuile de sol pour un plancher,
 *  la hauteur d'une assise pour un mur. Aucune étendue (axe plat) : le pas n'a alors aucun office. */
function pasDeMaille(boxes: readonly Bounds[], a: number): number {
  const k = AXES[a];
  const ext = boxes.map((b) => b.hi[k] - b.lo[k]).filter((e) => e > RECOUVREMENT_MIN_M).sort((x, y) => x - y);
  return ext.length ? Math.max(ext[ext.length >> 1], RECOUVREMENT_MIN_M) : 1;
}

/** Case d'un point sur un axe de la grille. */
const caseDe = (v: number, pas: number): number => Math.floor(v / pas);

/** Clé de case — un ALIASING éventuel (deux cases lointaines dans le même seau) n'ajoute que des
 *  candidats : le prédicat exact les écarte ensuite. */
const cleCase = (ia: number, ib: number): number => ia * 1048576 + ib;

/** Étendue en cases d'une boîte sur la grille, ou `null` si elle en couvre trop (cf. `CASES_MAX`). */
function plage(g: Grille, box: Bounds): { a0: number; a1: number; b0: number; b1: number } | null {
  const a0 = caseDe(box.lo[AXES[g.a]], g.pasA);
  const a1 = caseDe(box.hi[AXES[g.a]], g.pasA);
  const b0 = caseDe(box.lo[AXES[g.b]], g.pasB);
  const b1 = caseDe(box.hi[AXES[g.b]], g.pasB);
  if ((a1 - a0 + 1) * (b1 - b0 + 1) > CASES_MAX) return null;
  return { a0, a1, b0, b1 };
}

/**
 * Rangs coplanaires des boîtes d'UN MÊME PLAN, dans leur ordre d'émission.
 *
 * `boxesOverlap` demande un recouvrement sur au moins DEUX des trois axes. Un axe dont AUCUNE boîte du
 * plan n'a d'étendue ne peut jamais recouvrir : le plan horizontal d'un sol (y plat) et le plan
 * d'arête d'un mur (x ou z plat) se ramènent donc à UNE paire d'axes, une seule grille. Un plan
 * OBLIQUE (pan de toit) garde ses trois axes vivants : les trois paires s'indexent, et l'union de leurs
 * candidats reste un sur-ensemble (deux boîtes qui recouvrent sur deux axes partagent une case dans la
 * grille de cette paire).
 */
function ranksInPlane(boxes: readonly Bounds[]): number[] {
  const n = boxes.length;
  const ranks = new Array<number>(n).fill(0);
  if (n < 2) return ranks;
  const vivants: number[] = [];
  for (let k = 0; k < 3; k++)
    if (boxes.some((b) => b.hi[AXES[k]] - b.lo[AXES[k]] > RECOUVREMENT_MIN_M)) vivants.push(k);
  if (vivants.length < 2) return ranks; // moins de deux axes recouvrables : aucune pile possible
  const paires = vivants.length === 2 ? [[vivants[0], vivants[1]] as [number, number]] : PAIRES;
  const grilles: Grille[] = paires.map(([a, b]) => ({
    a, b, pasA: pasDeMaille(boxes, a), pasB: pasDeMaille(boxes, b), cases: new Map(), grosses: [],
  }));
  const vus = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    let rang = 0;
    const examiner = (j: number): void => {
      if (vus[j] === i) return;
      vus[j] = i;
      if (boxesOverlap(boxes[j], boxes[i])) rang = Math.max(rang, ranks[j] + 1);
    };
    for (const g of grilles) {
      for (const j of g.grosses) examiner(j);
      const p = plage(g, boxes[i]);
      if (!p) { for (let j = 0; j < i; j++) examiner(j); continue; }
      for (let ia = p.a0; ia <= p.a1; ia++)
        for (let ib = p.b0; ib <= p.b1; ib++) {
          const seau = g.cases.get(cleCase(ia, ib));
          if (seau) for (const j of seau) examiner(j);
        }
    }
    ranks[i] = rang;
    for (const g of grilles) {
      const p = plage(g, boxes[i]);
      if (!p) { g.grosses.push(i); continue; }
      for (let ia = p.a0; ia <= p.a1; ia++)
        for (let ib = p.b0; ib <= p.b1; ib++) {
          const cle = cleCase(ia, ib);
          const seau = g.cases.get(cle);
          if (seau) seau.push(i);
          else g.cases.set(cle, [i]);
        }
    }
  }
  return ranks;
}

/** Polygone DÉPLACÉ de `rank × COPLANAR_BIAS_M` le long de SA normale (l'ordre de peinture affine
 *  devient une séparation métrique). Un montant est rendu tel quel. */
export function biasPoly(poly: WorldPoly, rank: number): WorldPoly {
  const n = polyNormal(poly);
  if (!n || rank === 0) return poly;
  const d = rank * COPLANAR_BIAS_M;
  return poly.map((p) => ({ x: p.x + n.x * d, y: p.y + n.y * d, z: p.z + n.z * d }));
}

/** Boîte englobante monde d'un polygone. */
export interface Bounds {
  lo: Vec3;
  hi: Vec3;
}
export function polyBounds(poly: WorldPoly): Bounds {
  const lo = { x: Infinity, y: Infinity, z: Infinity };
  const hi = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const p of poly) {
    lo.x = Math.min(lo.x, p.x); lo.y = Math.min(lo.y, p.y); lo.z = Math.min(lo.z, p.z);
    hi.x = Math.max(hi.x, p.x); hi.y = Math.max(hi.y, p.y); hi.z = Math.max(hi.z, p.z);
  }
  return { lo, hi };
}

/** Recouvrement MINIMAL (m) qui compte sur un axe — sous lui, deux boîtes se touchent, elles ne se
 *  recouvrent pas. C'est aussi le seuil qui décide qu'un axe est PLAT pour un plan (`ranksInPlane`). */
const RECOUVREMENT_MIN_M = 1e-6;

/** Deux boîtes se RECOUVRENT si elles s'intersectent sur ≥ 2 axes (dans un plan, le 3ᵉ est dégénéré). */
export function boxesOverlap(a: Bounds, b: Bounds): boolean {
  let axes = 0;
  for (const k of AXES)
    if (Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]) > RECOUVREMENT_MIN_M) axes++;
  return axes >= 2;
}

/** Géométrie GPU d'une face : ses triangles et leurs DEUX jeux d'UV, sa normale, son rang coplanaire. */
export interface FaceGeom {
  /** UV PLANAIRES MONDE (mètres) des 3 sommets de chaque triangle, dans le plan de SON quad — de quoi
   *  répéter une texture à l'échelle métrique, continue d'un quad à l'autre du même plan. */
  uv: [UV, UV, UV][];
  /** UV NORMALISÉES [0,1]² de la FACE d'origine des 3 sommets de chaque triangle — de quoi cuire un
   *  ornement calé sur la face (colombage, accents), quel que soit le volume qu'elle a engendré. */
  uv1: [UV, UV, UV][];
  tris: Tri[];
  normal: Vec3 | null;
  rank: number;
  /** Le sens de parcours des triangles porte déjà le DEHORS (cf. `faceQuadsOriented`). */
  oriented: boolean;
}

/** Quads d'une face + le drapeau `oriented` : `true` quand le sens de parcours des quads PORTE déjà une
 *  information (chaque quad regarde le DEHORS de la boîte qui vient d'être fabriquée), `false` quand la
 *  face est rendue telle que le pivot l'a authorée (aucune convention de sens) et qu'il revient au
 *  consommateur de l'orienter.
 *
 *  UNE forme, deux familles de matière (`./structures` `wallPartRelief`) : une partie POSÉE devant
 *  la matière pleine (panneau, moulure, plinthe…) comme une partie qui BOUCHE une ouverture (vantail,
 *  herse, gravats — le pivot n'émet AUCUNE face derrière elles) deviennent la MÊME boîte centrée sur le
 *  plan médian du mur. Centrée, parce qu'une `Face` de mur ne porte AUCUNE notion de joue intérieure ou
 *  extérieure : il n'y a pas de côté à choisir, un
 *  seul volume est visible des deux bords. Profondeur NULLE ⇒ plan unique au médian, et le sens rendu
 *  est celui que la FACE déclare (`Face.oriented`) : une face qui ferme déjà un volume (décor
 *  volumique, couronne d'un parcours, paroi ou contremarche d'un sol) porte son dehors dans son parcours, une face qui n'en déclare aucun n'a pas de sens à
 *  propager — il serait arbitraire, et la carte d'ombre le suivrait. */
export function faceQuadsOriented(face: Face, mpt: number, depthM?: number): { quads: WorldPoly[]; oriented: boolean } {
  const poly = facePoly(face, mpt);
  // Un MONTANT n'est pas un polygone : ses deux quads croisés sont fabriqués ici, aucun sens d'auteur
  // ne les précède.
  if (poly.length === 2)
    return { quads: crossQuadPolys(poly[0], poly[1], depthM ?? SANS_VOLUME), oriented: false };
  const porté = face.oriented;
  const n = polyNormal(poly);
  if (!n || Math.abs(n.y) > 1e-6) return { quads: [poly], oriented: porté }; // seul un plan VERTICAL a une épaisseur d'arête
  const t = depthM ?? SANS_VOLUME;
  if (t <= 0) return { quads: [poly], oriented: porté };
  return { quads: wallBoxPolys(poly, n, t), oriented: true };
}

// ————————————————————————————————————————————————————————————————
// UV — deux jeux : la MAILLE du monde (mètres) et la FACE d'origine ([0,1]²)
// ————————————————————————————————————————————————————————————————

/** Coordonnée de texture d'un sommet. */
export interface UV {
  u: number;
  v: number;
}

/** Repère orthonormé d'un plan. */
export interface PlanarFrame {
  eu: Vec3;
  ev: Vec3;
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

/** Repère PLANAIRE d'un plan de normale `n`, ancré à l'ORIGINE DU MONDE (jamais au quad) : deux quads
 *  coplanaires — deux dalles de sol voisines, deux tronçons d'un même mur, une face et sa copie de joue —
 *  reçoivent des UV qui se raccordent, sans couture au joint ni motif qui redémarre.
 *  Plan HORIZONTAL (ou normale indéterminée) : u = est, v = sud. Sinon : u = l'horizontale du plan
 *  (`up × n`), v descend (composante y ≤ 0), comme la convention de face des recettes de détail. */
export function planarFrame(n: Vec3 | null): PlanarFrame {
  if (!n || Math.abs(n.y) > 1 - 1e-9) return { eu: { x: 1, y: 0, z: 0 }, ev: { x: 0, y: 0, z: 1 } };
  const len = Math.hypot(n.z, n.x);
  const eu = { x: n.z / len, y: 0, z: -n.x / len };
  const ev = cross(n, eu);
  return { eu, ev: ev.y > 0 ? { x: -ev.x, y: -ev.y, z: -ev.z } : ev };
}

/** UV PLANAIRES MONDE d'un point, en MÈTRES : sa projection sur les deux axes du repère du plan.
 *  L'application est une ISOMÉTRIE du plan — deux sommets distants d'un mètre le sont dans l'UV. Un
 *  déplacement le long de la normale (biais coplanaire, joue de mur) ne la change pas. */
export function planarUV(p: Vec3, f: PlanarFrame): UV {
  return { u: dot(p, f.eu), v: dot(p, f.ev) };
}

/** Cadre d'une FACE dans son propre plan : le repère planaire + l'emprise de la face, de quoi
 *  normaliser un point en [0,1]². Une emprise dégénérée (face à 2 points : montant) vaut 1 — la
 *  division reste finie et l'UV se rabat sur le bord. */
export interface FaceUvFrame extends PlanarFrame {
  u0: number;
  v0: number;
  du: number;
  dv: number;
}

export function faceUvFrame(poly: WorldPoly): FaceUvFrame {
  const f = planarFrame(polyNormal(poly));
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
  for (const p of poly) {
    const uv = planarUV(p, f);
    u0 = Math.min(u0, uv.u); u1 = Math.max(u1, uv.u);
    v0 = Math.min(v0, uv.v); v1 = Math.max(v1, uv.v);
  }
  if (!poly.length) return { ...f, u0: 0, v0: 0, du: 1, dv: 1 };
  return { ...f, u0, v0, du: u1 - u0 > 1e-9 ? u1 - u0 : 1, dv: v1 - v0 > 1e-9 ? v1 - v0 : 1 };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** UV NORMALISÉES [0,1]² d'un point dans le cadre de la face — u le long de la face, v du HAUT (0) vers
 *  le BAS (1), la convention des `DetailRecipe`. Un point hors de l'emprise (bras d'une croix de
 *  montant, chant d'une boîte de mur qui déborde du plan de face) se rabat sur le bord. */
export function faceUv1(p: Vec3, f: FaceUvFrame): UV {
  const uv = planarUV(p, f);
  return { u: clamp01((uv.u - f.u0) / f.du), v: clamp01((uv.v - f.v0) / f.dv) };
}

/** La géométrie d'UNE face depuis ses quads orientés (`faceQuadsOriented`) et le rang de chacun de ses
 *  quads, dans leur ordre (`coplanarRanks`). Le `rank` rendu pour un montant est le PLUS HAUT de ses
 *  deux quads. */
export function faceGeometry(
  face: Face,
  mpt: number,
  { quads: qs, oriented }: { quads: readonly WorldPoly[]; oriented: boolean },
  ranks: readonly number[],
): FaceGeom {
  const faceFrame = faceUvFrame(facePoly(face, mpt));
  const tris: Tri[] = [];
  const uv: [UV, UV, UV][] = [];
  const uv1: [UV, UV, UV][] = [];
  let rank = 0;
  let normal: Vec3 | null = null;
  qs.forEach((q, j) => {
    const r = ranks[j];
    rank = Math.max(rank, r);
    const biased = biasPoly(q, r);
    if (qs.length === 1) normal = polyNormal(biased); // une croix de montant n'a pas UNE normale
    const quadFrame = planarFrame(polyNormal(biased)); // chaque quad porte SA maille de monde
    for (const tri of trianglesDuPolygone(biased)) {
      tris.push(tri);
      uv.push(tri.map((p) => planarUV(p, quadFrame)) as [UV, UV, UV]);
      uv1.push(tri.map((p) => faceUv1(p, faceFrame)) as [UV, UV, UV]);
    }
  });
  return { tris, uv, uv1, normal, rank, oriented };
}
