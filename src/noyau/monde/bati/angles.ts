/**
 * La règle d'angle du bâti porté (conception V2a-1 § 3.5, § 11) : aucune pièce d'habillage ne pénètre la masse d'une autre
 * emprise (R-masse) ni l'habillage d'un autre mur (R-plan). Les conflits se détectent une fois, sur les pièces émises aux
 * arguments du POC (pénétration de plus d'1 mm sur les axes séparateurs) ; chaque pièce en conflit est ensuite découpée,
 * la masse jamais. Une découpe garde le demi-espace `n·p ≤ d` d'un plan (`garder`) ou ôte un convexe (`oter`) ; ses faces
 * se coupent par `coupeSelonLEcart`, UV d'origine interpolées, et une pièce convexe se referme d'un couvercle.
 */
import { coupeSelonLEcart } from '../../../geometry/contour';
import { normaleDeNewell } from '../../../geometry/planDePan';
import type { Scene } from '../scene';
import { trianglesDuPolygone, type Vec3 } from '../volume/worldTris';
import type { FaceDeBati, PieceDeBati, PointDeBati, UvDeBati } from './atelier';
import { lotDe, type NiveauDeFacade, type Plan } from './lot';

/** Un plan `[nx, ny, nz, d]` : le demi-espace gardé `n·p ≤ d`. */
export type PlanDeCoupe = [number, number, number, number];
/** Garder un demi-espace, ou ôter le convexe intersection de demi-espaces. */
export type OpDAngle = { garder: PlanDeCoupe } | { oter: PlanDeCoupe[] };

/** La pénétration au-delà de laquelle deux formes sont en conflit (m). */
export const PENETRATION = 0.001;
/** L'écart à un plan sous lequel un sommet est sur le plan (m), la tolérance unique de tout classement sur un plan. */
export const EPS = 1e-6;
/** L'angle des normales du dehors sous lequel deux murs sont presque parallèles (rad). */
const PARALLELES = (20 * Math.PI) / 180;
/** La pente sous laquelle une face d'une pièce `versant` n'en porte pas la masse. */
const PENTE_DE_VERSANT = 0.05;
/** Le côté (m) des cases du plan où se cherchent les paires. */
const CASE = 4;

type V3 = PointDeBati;
export const sous = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scal = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vect = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norme = (a: V3) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const unitaire = (a: V3): V3 | null => {
  const l = norme(a);
  return l < 1e-9 ? null : [a[0] / l, a[1] / l, a[2] / l];
};
const retourne = (p: PlanDeCoupe): PlanDeCoupe => [-p[0], -p[1], -p[2], -p[3]];

/** Les plans du prisme vertical dressé sur le contour convexe `contour`, chacun orienté vers le dehors. */
export function prismeVertical(contour: readonly Plan[]): PlanDeCoupe[] {
  const c = contour.reduce((s, [x, z]): V3 => [s[0] + x / contour.length, 0, s[2] + z / contour.length], [0, 0, 0] as V3);
  return contour.flatMap(([x, z], i) => {
    const [X, Z] = contour[(i + 1) % contour.length], n = unitaire([Z - z, 0, x - X]);
    if (!n) return [];
    const plan: PlanDeCoupe = [n[0], 0, n[2], scal(n, [x, 0, z])];
    return [scal(plan, c) > plan[3] ? retourne(plan) : plan];
  });
}

export const aire = (pts: readonly V3[]) => norme(normaleDeNewell(pts)) / 2;
export const normale = (pts: readonly V3[]): V3 => {
  const n = normaleDeNewell(pts), l = norme(n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};

// ———— formes : le convexe de sommets que lisent les axes séparateurs

/** Une boîte alignée sur les axes. */
export interface Boite { lo: V3; hi: V3 }
/** La boîte des sommets de `faces`. */
export function boite(faces: readonly (readonly V3[])[]): Boite {
  const lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const f of faces) for (const p of f) for (let k = 0; k < 3; k++) {
    const x = p[k];
    if (x < lo[k]) lo[k] = x;
    if (x > hi[k]) hi[k] = x;
  }
  return { lo, hi };
}
/** Le plus grand `d·q` des points `v` : le plan d'appui `d·p ≤ appui` qui les borne selon `d`. */
export const appui = (v: readonly V3[], d: readonly number[]) => v.reduce((m, q) => Math.max(m, scal(d, q)), -Infinity);

/** Un convexe : ses sommets, les normales de ses faces, les directions de ses arêtes, sa boîte. */
export interface Convexe extends Boite { readonly v: V3[]; readonly axes: V3[]; readonly aretes: V3[] }

const ajouterDirection = (l: V3[], d: V3 | null) => {
  if (!d) return;
  for (const q of l) if (Math.abs(Math.abs(scal(q, d)) - 1) < 1e-9) return;
  l.push(d);
};
/** Les sommets distincts des `faces`, dans leur ordre : ceux qu'une même somme pondérée range ensemble se comparent seuls. */
function sommetsDistincts(faces: readonly (readonly V3[])[]): V3[] {
  const v: V3[] = [], parSomme = new Map<number, V3[]>();
  for (const f of faces) for (const p of f) {
    const somme = p[0] + p[1] * 31.7 + p[2] * 1013.3, memes = parSomme.get(somme);
    if (!memes) parSomme.set(somme, [p]);
    else if (memes.some((q) => q[0] === p[0] && q[1] === p[1] && q[2] === p[2])) continue;
    else memes.push(p);
    v.push(p);
  }
  return v;
}
/** Le convexe des `faces`, qui ne changent plus : sa boîte d'abord, qui suffit à séparer la plupart des paires (`disjointe`), le
 *  reste à sa première lecture. */
function convexeDeFaces(faces: readonly (readonly V3[])[]): Convexe {
  let lu: Pick<Convexe, 'v' | 'axes' | 'aretes'> | undefined;
  const lire = () => lu ??= sommetsEtDirections(faces);
  return { ...boite(faces), get v() { return lire().v; }, get axes() { return lire().axes; }, get aretes() { return lire().aretes; } };
}
function sommetsEtDirections(faces: readonly (readonly V3[])[]): Pick<Convexe, 'v' | 'axes' | 'aretes'> {
  const v = sommetsDistincts(faces), axes: V3[] = [], aretes: V3[] = [];
  for (const f of faces) {
    ajouterDirection(axes, unitaire(normaleDeNewell(f)));
    for (let i = 0; i < f.length; i++) ajouterDirection(aretes, unitaire(sous(f[(i + 1) % f.length], f[i])));
  }
  return { v, axes, aretes };
}
/** Les segments convexes d'un `hoop` (vingt, de six faces), ou la pièce elle-même. */
const morceauxConvexes = (p: PieceDeBati): PieceDeBati[] =>
  p.prim === 'hoop' ? Array.from({ length: p.faces.length / 6 }, (_, i) => ({ ...p, faces: p.faces.slice(6 * i, 6 * i + 6) })) : [p];

/** Les formes d'une pièce : une lame est son polygone, d'épaisseur nulle, et n'en a aucune s'il est d'aire nulle ; un
 *  `hoop`, ses segments. */
export function formesDePiece(p: PieceDeBati): Convexe[] {
  if (!p.faces.some((f) => f.pts.length >= 3)) return [];
  if (p.forme === 'lame') return unitaire(normaleDeNewell(p.faces[0].pts)) ? [convexeDeFaces([p.faces[0].pts])] : [];
  return morceauxConvexes(p).map((m) => convexeDeFaces(m.faces.filter((f) => f.pts.length >= 3).map((f) => f.pts)));
}

/** Le recouvrement de `[a0, a1]` et `[b0, b1]` ; un intervalle plat, d'étendue sous `EPS` (une lame vue de face, sur un
 *  axe que l'arrondi d'un produit d'arêtes écarte de sa normale), recouvre l'autre de la distance
 *  de son point au bord le plus proche, et deux plats ne se recouvrent pas. */
function recouvrement(a0: number, a1: number, b0: number, b1: number): number {
  const plateA = a1 - a0 < EPS, plateB = b1 - b0 < EPS;
  if (plateA && plateB) return -Infinity;
  return plateA ? Math.min(a0 - b0, b1 - a0) : plateB ? Math.min(b0 - a0, a1 - b0) : Math.min(a1, b1) - Math.max(a0, b0);
}

/** Les boîtes `A` et `B` se recouvrent-elles de `PENETRATION` au plus sur un axe du repère : aucun convexe de l'une ne
 *  pénètre alors un convexe de l'autre. */
export function disjointe(A: Boite, B: Boite) {
  for (let k = 0; k < 3; k++) if (recouvrement(A.lo[k], A.hi[k], B.lo[k], B.hi[k]) <= PENETRATION) return true;
  return false;
}

/** Les rangs des `boites` rangés par case du plan ; `voisines(b)`, ceux dont la boîte n'est pas `disjointe` de `b`, croissants. */
function grilleDeBoites(boites: readonly Boite[]) {
  const grille = new Map<number, number[]>();
  const parCase = (b: Boite, voir: (cle: number) => void) => {
    for (let x = Math.floor(b.lo[0] / CASE); x <= Math.floor(b.hi[0] / CASE); x++)
      for (let z = Math.floor(b.lo[2] / CASE); z <= Math.floor(b.hi[2] / CASE); z++) voir(x * 2 ** 26 + z);
  };
  boites.forEach((b, i) => parCase(b, (cle) => {
    const rangs = grille.get(cle);
    if (rangs) rangs.push(i);
    else grille.set(cle, [i]);
  }));
  /** Les bornes des boîtes, à plat (`lo` puis `hi`) : un vide entre deux intervalles les sépare sans lire leurs boîtes. */
  const bornes = Float64Array.from(boites.flatMap(({ lo, hi }) => [...lo, ...hi]));
  const ecartees = ({ lo, hi }: Boite, i: number) => {
    const k = 6 * i;
    return hi[0] < bornes[k] || lo[0] > bornes[k + 3] || hi[2] < bornes[k + 2] || lo[2] > bornes[k + 5] || hi[1] < bornes[k + 1] || lo[1] > bornes[k + 4];
  };
  const vuPar = new Int32Array(boites.length);
  let demande = 0;
  return (b: Boite): number[] => {
    demande++;
    const voisines: number[] = [];
    parCase(b, (cle) => {
      for (const i of grille.get(cle) ?? []) {
        if (vuPar[i] === demande) continue;
        vuPar[i] = demande;
        if (!ecartees(b, i) && !disjointe(b, boites[i])) voisines.push(i);
      }
    });
    return voisines.sort((x, y) => x - y);
  };
}

/** Le recouvrement minimal de `A` et `B` sur leurs axes séparateurs (faces de l'un et de l'autre, produits de leurs
 *  arêtes), ou 0 dès qu'un axe les sépare à `PENETRATION` près. */
export function penetration(A: Convexe, B: Convexe): number {
  if (disjointe(A, B)) return 0;
  const { v: va, aretes: deA } = A, { v: vb, aretes: deB } = B;
  let m = Infinity;
  const recouvre = (d: V3) => {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of va) { const s = scal(p, d); if (s < a0) a0 = s; if (s > a1) a1 = s; }
    for (const p of vb) { const s = scal(p, d); if (s < b0) b0 = s; if (s > b1) b1 = s; }
    const o = recouvrement(a0, a1, b0, b1);
    m = Math.min(m, o);
    return o > PENETRATION;
  };
  if (!A.axes.every(recouvre) || !B.axes.every(recouvre)) return 0;
  for (const a of deA) for (const b of deB) {
    const d = unitaire(vect(a, b));
    if (d && !recouvre(d)) return 0;
  }
  return m;
}

// ———— la masse d'autrui : prismes du contour jusqu'aux égouts, et prismes sous les versants

/** Un convexe de masse : sa forme pour les axes séparateurs et ses plans, chacun orienté vers le dehors. */
export interface Masse { emprise: string; convexe: Convexe; plans: PlanDeCoupe[] }

/** Le prisme vertical du polygone convexe `haut` (sous lui jusqu'à `y0`) : ses plans, dessus `dessus` compris. */
function prisme(emprise: string, haut: readonly V3[], y0: number, dessus: PlanDeCoupe): Masse {
  const bas = haut.map((p): V3 => [p[0], y0, p[2]]);
  const plans: PlanDeCoupe[] = [...prismeVertical(haut.map((p): Plan => [p[0], p[2]])), dessus, [0, -1, 0, -y0]];
  const cotes = bas.map((a, i) => [a, bas[(i + 1) % bas.length], haut[(i + 1) % haut.length], haut[i]]);
  return { emprise, convexe: convexeDeFaces([bas, [...haut], ...cotes]), plans };
}

/** La face `f` rognée à `y ≥ h`. */
function auDessusDe(f: readonly V3[], h: number): V3[] {
  const out: V3[] = [];
  f.forEach((a, i) => {
    const b = f[(i + 1) % f.length], da = a[1] - h, db = b[1] - h;
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + t * (b[0] - a[0]), h, a[2] + t * (b[2] - a[2])]);
    }
  });
  return out;
}

/** Une emprise : son anneau au repère du relevé, son sens, ses égouts. */
export interface Emprise3 { id: string; anneau: Plan[]; sens: number; h: number; niveaux?: NiveauDeFacade[] }

export function planAuNiveau(plan: Emprise3, niveau: number): Emprise3 {
  const etage = plan.niveaux?.[niveau];
  return etage ? { ...plan, anneau: etage.anneau } : plan;
}

const estVersantDeMasse = (p: PieceDeBati) => p.role === 'masse' && p.versant;

export function versantsParEmprise(pieces: readonly PieceDeBati[]) {
  const index = new Map<string, PieceDeBati[]>();
  for (const p of pieces) {
    if (!estVersantDeMasse(p)) continue;
    const versants = index.get(p.emprise);
    if (versants) versants.push(p);
    else index.set(p.emprise, [p]);
  }
  return index;
}

/** La masse de `e` : les prismes de son contour jusqu'aux égouts, et ceux sous les faces en pente de ses pièces de masse
 *  marquées `versant`. */
export function massesDe(e: Emprise3, pieces: readonly PieceDeBati[]): Masse[] {
  const masses: Masse[] = [];
  for (const { anneau, bas, haut } of e.niveaux ?? [{ anneau: e.anneau, bas: 0, haut: e.h }]) {
    const poly: Vec3[] = anneau.map(([x, z]) => ({ x, y: bas, z }));
    for (const t of trianglesDuPolygone(poly)) masses.push(prisme(e.id, t.map((q): V3 => [q.x, haut, q.z]), bas, [0, 1, 0, haut]));
  }
  for (const p of pieces) {
    if (p.emprise !== e.id || !estVersantDeMasse(p)) continue;
    for (const f of p.faces) {
      const n = unitaire(normaleDeNewell(f.pts));
      if (!n || Math.abs(n[1]) < PENTE_DE_VERSANT) continue;
      const haut = auDessusDe(f.pts, e.h);
      if (haut.length < 3) continue;
      const m = n[1] > 0 ? n : ([-n[0], -n[1], -n[2]] as V3);
      masses.push(prisme(e.id, haut, e.h, [m[0], m[1], m[2], scal(m, haut[0])]));
    }
  }
  return masses;
}

// ———— murs

export const normaleDehors = (e: Emprise3, j: number): V3 => {
  const [x0, z0] = e.anneau[j], [x1, z1] = e.anneau[(j + 1) % e.anneau.length], L = Math.hypot(x1 - x0, z1 - z0);
  return [(e.sens * (z1 - z0)) / L, 0, (-e.sens * (x1 - x0)) / L];
};
/** Le sommet `k` (entre les côtés `k − 1` et `k`) est-il saillant. */
const saillant = (e: Emprise3, k: number) => {
  const n = e.anneau.length, [A, B, C] = [e.anneau[(k - 1 + n) % n], e.anneau[k], e.anneau[(k + 1) % n]];
  return ((B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0])) * e.sens > 0;
};

/** Le plan que garde le mur `j` de `A` contre le mur `k` de `B` (§ 3.5 R-plan) : murs sécants, le lieu d'égale distance
 *  aux deux murs, côté du mur de `A`. Presque parallèles, côté du milieu du mur de `A` : s'ils se recouvrent sur leur
 *  longueur (l'un projeté sur l'autre en déborde l'intérieur de plus d'1 cm), le plan vertical parallèle à leur direction
 *  moyenne, à mi-distance de leurs milieux ; sinon le plan vertical perpendiculaire, au milieu de leurs bouts les plus
 *  proches. */
function planSeparateur(A: Emprise3, j: number, B: Emprise3, k: number): PlanDeCoupe {
  const nA = normaleDehors(A, j), nB = normaleDehors(B, k);
  const a0 = A.anneau[j], a1 = A.anneau[(j + 1) % A.anneau.length], b0 = B.anneau[k], b1 = B.anneau[(k + 1) % B.anneau.length];
  if (Math.acos(Math.max(-1, Math.min(1, scal(nA, nB)))) >= PARALLELES)
    return [nA[0] - nB[0], 0, nA[2] - nB[2], nA[0] * a0[0] + nA[2] * a0[1] - nB[0] * b0[0] - nB[2] * b0[1]];
  const m = unitaire([nA[0] + nB[0], 0, nA[2] + nB[2]])!;
  const recouvre = (p0: Plan, p1: Plan, q0: Plan, q1: Plan) => {
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), t = (q: Plan) => ((q[0] - p0[0]) * (p1[0] - p0[0]) + (q[1] - p0[1]) * (p1[1] - p0[1])) / L;
    return Math.min(t(q0), t(q1)) < L - 0.01 && Math.max(t(q0), t(q1)) > 0.01;
  };
  if (recouvre(a0, a1, b0, b1) || recouvre(b0, b1, a0, a1)) {
    const dA = (m[0] * (a0[0] + a1[0]) + m[2] * (a0[1] + a1[1])) / 2, dB = (m[0] * (b0[0] + b1[0]) + m[2] * (b0[1] + b1[1])) / 2;
    const dM = (dA + dB) / 2, s = dA < dM ? 1 : -1;
    return [s * m[0], 0, s * m[2], s * dM];
  }
  const t: [number, number] = [-m[2], m[0]];
  const [p, q] = [a0, a1].flatMap((a) => [b0, b1].map((b) => [a, b])).reduce((x, y) =>
    Math.hypot(y[0][0] - y[1][0], y[0][1] - y[1][1]) < Math.hypot(x[0][0] - x[1][0], x[0][1] - x[1][1]) ? y : x);
  const tM = (t[0] * (p[0] + q[0]) + t[1] * (p[1] + q[1])) / 2;
  const s = Math.sign(t[0] * (a0[0] + a1[0]) / 2 + t[1] * (a0[1] + a1[1]) / 2 - tM);
  return [-s * t[0], 0, -s * t[1], -s * tM];
}

// ———— découpe

type Sommet5 = readonly [number, number, number, number, number];

/** UV d'un point par l'application affine de la face, prolongée par projection orthogonale sur son plan. */
function uvAffine(f: FaceDeBati, q: V3): UvDeBati {
  const p0 = f.pts[0], nf = normale(f.pts);
  let bi = 1, bj = 2, best = -1;
  for (let i = 1; i < f.pts.length; i++) for (let j = i + 1; j < f.pts.length; j++) {
    const s = norme(vect(sous(f.pts[i], p0), sous(f.pts[j], p0)));
    if (s > best) [best, bi, bj] = [s, i, j];
  }
  const e1 = sous(f.pts[bi], p0), e2 = sous(f.pts[bj], p0), r = sous(q, p0), k = scal(r, nf);
  const rp: V3 = [r[0] - nf[0] * k, r[1] - nf[1] * k, r[2] - nf[2] * k];
  const g11 = scal(e1, e1), g12 = scal(e1, e2), g22 = scal(e2, e2), b1 = scal(rp, e1), b2 = scal(rp, e2), det = g11 * g22 - g12 * g12;
  const al = (b1 * g22 - b2 * g12) / det, be = (b2 * g11 - b1 * g12) / det;
  const [u0, ui, uj] = [f.uv[0], f.uv[bi], f.uv[bj]];
  return [u0[0] + al * (ui[0] - u0[0]) + be * (uj[0] - u0[0]), u0[1] + al * (ui[1] - u0[1]) + be * (uj[1] - u0[1])];
}

/** Le couvercle des points de coupe `coupes` sur le plan de normale `n` : dédoublonnés, rangés par angle autour de leur
 *  centre, orientés selon `n` ; matière, couleur et UV de la face de `faces` dont la normale est la plus proche de `n`. */
function couvercle(coupes: readonly V3[], n: V3, faces: readonly FaceDeBati[]): FaceDeBati | null {
  const uniques: V3[] = [];
  for (const q of coupes) if (!uniques.some((r) => norme(sous(q, r)) <= EPS)) uniques.push(q);
  if (uniques.length < 3) return null;
  const c = uniques.reduce((s, q): V3 => [s[0] + q[0] / uniques.length, s[1] + q[1] / uniques.length, s[2] + q[2] / uniques.length], [0, 0, 0]);
  const e1 = unitaire(vect(n, Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]))!, e2 = vect(n, e1);
  const pts = uniques.map((q) => ({ q, t: Math.atan2(scal(sous(q, c), e2), scal(sous(q, c), e1)) })).sort((x, y) => x.t - y.t).map((o) => o.q);
  if (scal(normaleDeNewell(pts), n) < 0) pts.reverse();
  if (aire(pts) <= 1e-15) return null;
  let src = faces[0], meilleur = -Infinity;
  for (const f of faces) {
    const k = scal(normale(f.pts), n);
    if (k > meilleur + 1e-12) [meilleur, src] = [k, f];
  }
  return { mat: src.mat, hex: src.hex, lin: src.lin, pts, uv: pts.map((q) => uvAffine(src, q)) };
}

/** La pièce `p` ∩ {n·p ≤ d} : chaque face coupée, UV d'origine interpolées ; une pièce convexe entamée reçoit son couvercle. */
function couper(p: PieceDeBati, plan: PlanDeCoupe): PieceDeBati {
  const ln = Math.hypot(plan[0], plan[1], plan[2]);
  const ecarts: number[][] = [];
  let entamee = false;
  for (const f of p.faces) {
    const d: number[] = [];
    for (const q of f.pts) {
      const e = (plan[3] - scal(plan, q)) / ln;
      if (e < -EPS) entamee = true;
      d.push(Math.abs(e) <= EPS ? 0 : e);
    }
    ecarts.push(d);
  }
  if (!entamee) return p;
  const faces: FaceDeBati[] = [], coupes: V3[] = [];
  for (const [k, f] of p.faces.entries()) {
    const d = ecarts[k];
    let dehors = 0;
    for (let i = 0; i < d.length; i++) {
      if (d[i] === 0) coupes.push(f.pts[i]);
      else if (d[i] < 0) dehors++;
    }
    if (!dehors) {
      faces.push(f);
      continue;
    }
    if (dehors === d.length) continue;
    const sommets: Sommet5[] = f.pts.map((q, i) => [q[0], q[1], q[2], f.uv[i][0], f.uv[i][1]]);
    const pts: V3[] = [], uv: UvDeBati[] = [];
    for (const s of coupeSelonLEcart(sommets, d)[0]) {
      const q: V3 = [s[0], s[1], s[2]];
      if (!sommets.includes(s as Sommet5)) coupes.push(q);
      if (pts.length && norme(sous(q, pts[pts.length - 1])) <= EPS) continue;
      pts.push(q);
      uv.push([s[3], s[4]]);
    }
    if (pts.length > 1 && norme(sous(pts[0], pts[pts.length - 1])) <= EPS) {
      pts.pop();
      uv.pop();
    }
    if (pts.length >= 3 && aire(pts) > 1e-15) faces.push({ ...f, pts, uv });
  }
  if (p.forme === 'convexe') {
    const c = couvercle(coupes, [plan[0] / ln, plan[1] / ln, plan[2] / ln], p.faces);
    if (c) faces.push(c);
  }
  return { ...p, faces };
}

/** La pièce `p` privée du convexe `region` : `[p]` si leur intersection n'a pas d'intérieur, sinon `p ∩ dehors₁`,
 *  `p ∩ dedans₁ ∩ dehors₂`…, dans l'ordre des plans, les morceaux vides omis ; et l'intersection, ôtée. */
function oter(p: PieceDeBati, region: readonly PlanDeCoupe[]): { gardes: PieceDeBati[]; otee: PieceDeBati | null } {
  if (region.some((pl) => p.faces.every((f) => f.pts.every((q) => scal(pl, q) - pl[3] >= 0)))) return { gardes: [p], otee: null };
  const restes = [p];
  for (const pl of region) restes.push(couper(restes[restes.length - 1], pl));
  const inter = restes[restes.length - 1];
  const v = inter.faces.flatMap((f) => f.pts);
  if (!v.length) return { gardes: [p], otee: null };
  const c = v.reduce((s, q): V3 => [s[0] + q[0] / v.length, s[1] + q[1] / v.length, s[2] + q[2] / v.length], [0, 0, 0]);
  if (!region.every((pl) => (scal(pl, c) - pl[3]) / Math.hypot(pl[0], pl[1], pl[2]) < -EPS)) return { gardes: [p], otee: null };
  const gardes: PieceDeBati[] = [];
  region.forEach((pl, i) => {
    const dehors = couper(restes[i], retourne(pl));
    if (dehors.faces.length) gardes.push(dehors);
  });
  return { gardes, otee: inter };
}

/** `ops` appliquées dans l'ordre à chaque morceau de `p` : les morceaux gardés, et les faces ôtées. */
export function appliquer(p: PieceDeBati, ops: readonly OpDAngle[]): { fragments: PieceDeBati[]; otees: FaceDeBati[] } {
  let morceaux = morceauxConvexes(p);
  const otees: FaceDeBati[] = [];
  for (const op of ops) morceaux = morceaux.flatMap((m) => {
    if ('garder' in op) {
      otees.push(...couper(m, retourne(op.garder)).faces);
      return [couper(m, op.garder)];
    }
    const { gardes, otee } = oter(m, op.oter);
    if (otee) otees.push(...otee.faces);
    return gardes;
  }).filter((m) => m.faces.length);
  return { fragments: morceaux, otees };
}

// ———— la règle

/** Les emprises `maisonMarchande` de `scene` : anneau au repère du relevé, sens, égouts. */
export function emprisesDuBati(scene: Pick<Scene, 'emprises' | 'metresPerTile' | 'origineDuReleve'>): Map<string, Emprise3> {
  const emprises = new Map<string, Emprise3>();
  for (const e of scene.emprises ?? []) {
    const b = e.batisseur;
    if (!e.repere || b?.type !== 'maisonMarchande') continue;
    // l'anneau au repère de l'emprise, celui que lisent ses bâtisseurs : son contour, ou le rectangle de `house`
    const { x, z, a, w, d } = e.repere, ca = Math.cos(a), sa = Math.sin(a);
    const { ring, niveaux: siens } = lotDe(e, scene);
    const local: Plan[] = ring ?? [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    const auMonde = ([u, v]: Plan): Plan => [x + ca * u - sa * v, z + sa * u + ca * v];
    const anneau = local.map(auMonde);
    const niveaux = siens?.map((niveau) => ({ ...niveau, anneau: niveau.anneau.map(auMonde) }));
    const s = anneau.reduce((t, [x0, z0], i) => t + x0 * anneau[(i + 1) % anneau.length][1] - anneau[(i + 1) % anneau.length][0] * z0, 0);
    emprises.set(e.id, { id: e.id, anneau, sens: s > 0 ? 1 : -1, h: b.h, ...(niveaux && { niveaux }) });
  }
  return emprises;
}

/** Les pièces de `pieces` après la règle d'angle, dans leur ordre (une pièce découpée remplacée par ses morceaux). Les murs et la masse d'autrui sont ceux des emprises `maisonMarchande` de `scene`. */
export function reglerLesAngles(pieces: readonly PieceDeBati[], scene: Pick<Scene, 'emprises' | 'metresPerTile' | 'origineDuReleve'>): { pieces: PieceDeBati[] } {
  const emprises = emprisesDuBati(scene);
  const versants = versantsParEmprise(pieces);
  const masses = [...emprises.values()].flatMap((e) => massesDe(e, versants.get(e.id) ?? []));

  const habillage: { i: number; e: Emprise3; cote: number; c: Convexe }[] = [];
  pieces.forEach((p, i) => {
    const e = emprises.get(p.emprise), cote = p.cote;
    if (p.role !== 'habillage' || !e || cote === null) return;
    for (const c of formesDePiece(p)) {
      const y = (c.lo[1] + c.hi[1]) / 2;
      const niveau = e.niveaux?.findIndex(({ bas, haut }) => y >= bas && y < haut);
      habillage.push({ i, e: niveau === undefined ? e : planAuNiveau(e, niveau), cote, c });
    }
  });
  const ops = new Map<number, OpDAngle[]>();
  const vus = new Set<string>();
  // une op par pièce et par prisme ou pièce adverse, quel que soit le nombre de ses formes en conflit
  const ajouter = (i: number, cle: string, op: OpDAngle) => {
    if (vus.has(`${i}|${cle}`)) return;
    vus.add(`${i}|${cle}`);
    ops.set(i, [...(ops.get(i) ?? []), op]);
  };
  const massesPres = grilleDeBoites(masses.map((m) => m.convexe));
  for (const A of habillage) for (const k of massesPres(A.c)) {
    const M = masses[k];
    if (M.emprise !== A.e.id && penetration(A.c, M.convexe) > PENETRATION) ajouter(A.i, `m${k}`, { oter: M.plans });
  }
  const habillagePres = grilleDeBoites(habillage.map((h) => h.c));
  habillage.forEach((A, a) => {
    for (const b of habillagePres(A.c)) {
      const B = habillage[b];
      if (b <= a || (A.e.id === B.e.id && A.cote === B.cote)) continue;
      if (A.e.id === B.e.id) {
        const n = A.e.anneau.length, sommet = (A.cote + 1) % n === B.cote ? B.cote : (B.cote + 1) % n === A.cote ? A.cote : -1;
        if (sommet >= 0 && saillant(A.e, sommet)) continue;
      }
      if (penetration(A.c, B.c) <= PENETRATION) continue;
      ajouter(A.i, `p${B.i}`, { garder: planSeparateur(A.e, A.cote, B.e, B.cote) });
      ajouter(B.i, `p${A.i}`, { garder: planSeparateur(B.e, B.cote, A.e, A.cote) });
    }
  });

  const sortie = pieces.flatMap((p, i) => {
    const liste = ops.get(i);
    return liste ? appliquer(p, [...liste.filter((op) => 'oter' in op), ...liste.filter((op) => 'garder' in op)]).fragments : [p];
  });
  return { pieces: sortie };
}
