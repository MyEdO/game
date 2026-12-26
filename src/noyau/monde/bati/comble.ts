/**
 * Le comble d'une maison marchande relevée (conception V2a-1 E3 § 3.3) : la forme de son toit, au repère local de
 * l'emprise, seule lecture du champ `toit`. Un toit est fait de pans plans ; une terrasse n'en a qu'un, à plat ; sans `toit`, ce sont les deux pans du repère,
 * séparés par l'axe u = 0, à la hauteur et aux UV de `merchantHouse` (`city.js`) : le pignon, ou l'appentis d'une `aile`.
 * Il en donne les versants (les triangles de l'anneau coupés le long des arêtes de pans), la hauteur d'un point, le profil
 * d'un côté de l'anneau et les lignes du toit (faîtages, arêtiers, noues, plis faibles).
 */
import { aireOrientee, carreDeLaDistanceAuSegment, coupeSelonLEcart, dansLeContour, pointDEcartNul, type Sommet } from '../../../geometry/contour';
import { planDuPan, tDuPlan } from '../../../geometry/planDePan';
import type { Emprise } from '../scene';
import type { PointDeBati, UvDeBati } from './atelier';
import type { Plan } from './lot';

/** Une maison sans pente finit en terrasse, dallée derrière sa couronne. */
export const enTerrasse = ({ rise }: Pick<MaisonMarchande, 'rise'>) => rise === 0;
export type MaisonMarchande = Extract<NonNullable<Emprise['batisseur']>, { type: 'maisonMarchande' }>;

/** L'écart sous lequel deux points ou deux plans du comble sont confondus (m). */
const EPS = 1e-9;
/** L'épaisseur au sol (deux fois l'aire sur le plus long côté) sous laquelle un morceau de versant est plat (m) : ses
 *  sommets presque alignés ne portent aucun plan propre. */
const MINCE = 1e-7;
/** Le tour de l'anneau sous lequel un pli parti de son sommet est un pli faible (°). */
const PLI_FAIBLE = 20;

/** Un pan : son polygone, son plan `t = a + b·u + c·v`, la hauteur et l'UV d'un de ses points. */
interface Pan {
  sommets: Plan[];
  plan: readonly [number, number, number];
  y(u: number, v: number): number;
  uv(u: number, v: number): UvDeBati;
}
/** Une droite de coupe `n·p = c`, `n` unitaire : l'écart signé d'un point en est `n·p − c`. */
interface Coupe { n: Plan; c: number }

type SorteDeLigne = 'faitage' | 'aretier' | 'noue' | 'pliFaible';
/** Un morceau d'arête commune aux pans `i` et `j`, au repère local, la paire (rangée) de leurs plans et le côté `cote` du
 *  pan `i` qui le porte. */
interface Morceau { a: PointDeBati; b: PointDeBati; i: number; j: number; paire: [number, number]; cote: [Plan, Plan] }

export interface Comble {
  /** Les versants, chacun son polygone et la hauteur de son plan. */
  readonly pans: readonly Pick<Pan, 'sommets' | 'y'>[];
  /** Les morceaux des triangles `tris` (rangs de l'anneau), chacun dans un seul pan : sommets au repère local, UV. */
  versants(tris: readonly (readonly number[])[]): { pts: PointDeBati[]; uv: UvDeBati[] }[];
  /** La hauteur du toit au point (`u`, `v`). */
  hauteur(u: number, v: number): number;
  /** Le côté `p` → `q` de l'anneau, de `p` à `q`, coupé là où il passe d'un pan à l'autre : chaque point et sa hauteur. */
  profil(p: Plan, q: Plan): { p: Plan; y: number }[];
  /** Les arêtes communes à deux pans de plans différents, dans l'anneau, mises bout à bout par paire de plans puis
   *  classées ligne entière, au repère local. */
  lignes(): { a: PointDeBati; b: PointDeBati; sorte: SorteDeLigne }[];
}

const vers = (p: Plan) => ({ x: p[0], y: p[1] });
const coupe = <T extends readonly number[]>(pts: readonly T[], d: Coupe): [Plan[], Plan[]] => {
  const [a, b] = coupeSelonLEcart(pts.map((p) => [p[0], p[1]]), pts.map((p) => d.n[0] * p[0] + d.n[1] * p[1] - d.c));
  return [a as Plan[], b as Plan[]];
};

/** Le comble de la maison `maison` sur l'anneau local `ring`, de repère large de `w`. */
export function comble(ring: readonly Plan[], maison: MaisonMarchande, w: number): Comble {
  const { h, rise, aile, toit } = maison;
  let pans: Pan[], coupes: Coupe[];
  if (enTerrasse(maison)) {
    pans = [{ sommets: [...ring], plan: [0, 0, 0], y: () => h, uv: (u, v) => [u / 3, v / 3] }];
    coupes = [];
  } else if (toit) {
    pans = toit.pans.map(({ sommets }, i) => {
      const plan = planDuPan(sommets);
      if (!plan) throw new Error(`comble : pan ${i} sans aire au sol, refusé au schéma de l'emprise`);
      const g = Math.hypot(plan[1], plan[2]), course = Math.hypot(1 / g, rise);
      // la ligne de niveau du pan, parcourue vers les v croissants comme sur le pignon du repère (vers les u croissants si
      // elle suit l'axe u)
      const sens = Math.abs(plan[1]) > EPS ? Math.sign(plan[1]) : -Math.sign(plan[2]);
      return {
        sommets: sommets.map((s): Plan => [s.u, s.v]), plan,
        y: (u, v) => h + rise * tDuPlan(plan, u, v),
        uv: (u, v) => (g < EPS ? [u / 3.3, v / 3.3] : [((sens * (-plan[2] * u + plan[1] * v)) / g) / 3.3, (tDuPlan(plan, u, v) * course) / 3.3]),
      };
    });
    coupes = [];
    for (const [a, b] of aretesCommunes(pans)) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Plan = [(a[1] - b[1]) / L, (b[0] - a[0]) / L], c = n[0] * a[0] + n[1] * a[1];
      if (!coupes.some((k) => Math.abs(Math.abs(k.n[0] * n[0] + k.n[1] * n[1]) - 1) < EPS && Math.abs(k.n[0] * a[0] + k.n[1] * a[1] - k.c) < EPS)) coupes.push({ n, c });
    }
  } else {
    // les deux pans du repère, de part et d'autre de l'axe u = 0 : la part u ≤ 0 d'abord, comme `merchantHouse`
    const rw = w / 2;
    const y = aile?.pente ? (u: number) => h + rise * (0.5 + (aile.pente! * u) / w) : (u: number) => h + rise * Math.max(0, 1 - Math.abs(u) / rw);
    const uv = aile?.pente
      ? (u: number, v: number): UvDeBati => [v / 3.3, ((u / w) * Math.hypot(w, rise)) / 3.3]
      : (u: number, v: number): UvDeBati => [v / 3.3, ((rw - Math.abs(u)) * Math.hypot(rw, rise)) / rw / 3.3];
    const axe: Coupe = { n: [-1, 0], c: 0 };
    const pente = aile?.pente ? [aile.pente / w, aile.pente / w] : [1 / rw, -1 / rw];
    pans = coupe(ring, axe).map((sommets, k): Pan => ({ sommets, plan: [aile?.pente ? 0.5 : 1, pente[k], 0], y: (u) => y(u), uv }));
    coupes = [axe];
  }

  const contours = pans.map((q) => q.sommets.map(vers));
  const panDe = (u: number, v: number): Pan => {
    const point = vers([u, v]);
    const dedans = pans.find((_, i) => contours[i].length >= 3 && dansLeContour(point, contours[i]));
    if (dedans) return dedans;
    const ecarts = contours.map((c) => carreDeLEcartAuContour(point, c));
    return pans[ecarts.indexOf(Math.min(...ecarts))];
  };
  const hauteur = (u: number, v: number) => panDe(u, v).y(u, v);

  function versants(tris: readonly (readonly number[])[]) {
    const out: { pts: PointDeBati[]; uv: UvDeBati[] }[] = [];
    for (const tri of tris) {
      let morceaux: Plan[][] = [tri.map((i) => ring[i])];
      for (const k of coupes) morceaux = morceaux.flatMap((m) => {
        const d = m.map((p) => k.n[0] * p[0] + k.n[1] * p[1] - k.c);
        return d.some((x) => x > EPS) && d.some((x) => x < -EPS) ? coupe(m, k).filter((r) => r.length >= 3) : [m];
      });
      for (const m of morceaux) {
        const long = Math.max(...m.map((p, k) => Math.hypot(m[(k + 1) % m.length][0] - p[0], m[(k + 1) % m.length][1] - p[1])));
        if (2 * Math.abs(aireOrientee(m.map(vers))) <= MINCE * long) continue;
        const pan = panDe(m.reduce((s, p) => s + p[0], 0) / m.length, m.reduce((s, p) => s + p[1], 0) / m.length);
        out.push({ pts: m.map(([u, v]): PointDeBati => [u, pan.y(u, v), v]), uv: m.map(([u, v]) => pan.uv(u, v)) });
      }
    }
    return out;
  }

  function profil(p: Plan, q: Plan) {
    const sommets = pans.flatMap((k) => k.sommets);
    const coupures: Plan[] = [];
    for (const k of coupes) {
      const dp = k.n[0] * p[0] + k.n[1] * p[1] - k.c, dq = k.n[0] * q[0] + k.n[1] * q[1] - k.c;
      if (!((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS))) continue;
      const c = pointDEcartNul(p, dp, q, dq) as unknown as Plan;
      if (sommets.some((s) => Math.hypot(s[0] - c[0], s[1] - c[1]) < 1e-6) && !coupures.some((s) => Math.hypot(s[0] - c[0], s[1] - c[1]) < 1e-6)) coupures.push([c[0], c[1]]);
    }
    const L2 = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2, le = (s: Plan) => ((s[0] - p[0]) * (q[0] - p[0]) + (s[1] - p[1]) * (q[1] - p[1])) / L2;
    coupures.sort((a, b) => le(a) - le(b));
    return [p, ...coupures, q].map((s) => ({ p: s, y: hauteur(s[0], s[1]) }));
  }

  function lignes() {
    const n = ring.length;
    const tourne = (k: number) => {
      const [A, B, C] = [ring[(k - 1 + n) % n], ring[k], ring[(k + 1) % n]];
      const a = [B[0] - A[0], B[1] - A[1]], b = [C[0] - B[0], C[1] - B[1]];
      return (Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) * 180) / Math.PI;
    };
    const auBord = (p: Plan, t: number) => Math.abs(t * rise) < 1e-6 && ring.some((r, k) => carreDeLaDistanceAuSegment(vers(p), vers(r), vers(ring[(k + 1) % n])) < 1e-12);
    const faible = (p: Plan, t: number) => {
      const k = ring.findIndex((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < 1e-6);
      return k >= 0 && Math.abs(t * rise) < 1e-6 && tourne(k) < PLI_FAIBLE;
    };
    // un plan par classe de pans coplanaires : deux pans coplanaires contre un troisième portent une seule ligne
    const plans = pans.map((P) => pans.findIndex((Q) => Math.abs(P.plan[0] - Q.plan[0]) + Math.abs(P.plan[1] - Q.plan[1]) + Math.abs(P.plan[2] - Q.plan[2]) < EPS));
    const morceaux: Morceau[] = [];
    for (const [a, b, i, j, cote] of aretesCommunes(pans)) {
      if (plans[i] === plans[j] || Math.hypot(b[0] - a[0], b[1] - a[1]) <= EPS) continue;
      const m: Plan = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (!dansLeContour(vers(m), ring.map(vers)) && !ring.some((r, k) => carreDeLaDistanceAuSegment(vers(m), vers(r), vers(ring[(k + 1) % n])) < 1e-12)) continue;
      const P = pans[i].plan;
      morceaux.push({ a: [a[0], h + rise * tDuPlan(P, a[0], a[1]), a[1]], b: [b[0], h + rise * tDuPlan(P, b[0], b[1]), b[1]], i, j, paire: [Math.min(plans[i], plans[j]), Math.max(plans[i], plans[j])], cote });
    }
    // la ligne entière, fusionnée par paire de plans, se classe
    return bouts(morceaux).map(({ a, b, i, j, cote: [s, t] }) => {
      const P = pans[i].plan, Q = pans[j].plan, A: Plan = [a[0], a[2]], B: Plan = [b[0], b[2]];
      // pli convexe : du côté du pan, le plan voisin passe au-dessus du pan. Le côté se lit au côté `s` → `t` du pan qui
      // porte la ligne, à sa gauche si le pan tourne dans le sens direct : un pan non convexe passe des deux côtés de la ligne
      const sens = Math.sign(aireOrientee(pans[i].sommets.map(vers)));
      const x: Plan = [(A[0] + B[0]) / 2 - sens * (t[1] - s[1]), (A[1] + B[1]) / 2 + sens * (t[0] - s[0])];
      const convexe = tDuPlan(Q, x[0], x[1]) > tDuPlan(P, x[0], x[1]);
      const ta = tDuPlan(P, A[0], A[1]), tb = tDuPlan(P, B[0], B[1]);
      const sorte: SorteDeLigne = faible(A, ta) || faible(B, tb) ? 'pliFaible' : !convexe ? 'noue' : auBord(A, ta) || auBord(B, tb) ? 'aretier' : 'faitage';
      return { a, b, sorte };
    });
  }

  return { pans, versants, hauteur, profil, lignes };
}

/** Le carré de l'écart du point `p` au contour fermé `contour`. */
function carreDeLEcartAuContour(p: Sommet, contour: readonly Sommet[]): number {
  let ecart = Infinity;
  for (let k = 0; k < contour.length; k++) ecart = Math.min(ecart, carreDeLaDistanceAuSegment(p, contour[k], contour[(k + 1) % contour.length]));
  return ecart;
}

/** Les morceaux communs aux côtés de deux pans (côtés alignés qui se recouvrent, à 1e-7 m près), avec les rangs des deux
 *  pans et le côté du premier qui les porte : les côtés partagés de pans conformes, et ceux des deux pans du repère sur un
 *  anneau concave, que l'axe coupe en plusieurs morceaux. */
function aretesCommunes(pans: readonly Pan[]): [Plan, Plan, number, number, [Plan, Plan]][] {
  const out: [Plan, Plan, number, number, [Plan, Plan]][] = [];
  const cotes = (P: Pan) => P.sommets.map((a, k): [Plan, Plan] => [a, P.sommets[(k + 1) % P.sommets.length]]);
  pans.forEach((P, i) => cotes(P).forEach(([a, b]) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-7) return;
    const le = (p: Plan) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L;
    const hors = (p: Plan) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L;
    for (let j = i + 1; j < pans.length; j++) for (const [c, d] of cotes(pans[j])) {
      if (hors(c) > 1e-7 || hors(d) > 1e-7) continue;
      const s0 = Math.max(0, Math.min(le(c), le(d))), s1 = Math.min(L, Math.max(le(c), le(d)));
      if (s1 - s0 < 1e-7) continue;
      const at = (s: number): Plan => (s < 1e-7 ? a : s > L - 1e-7 ? b : [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L]);
      out.push([at(s0), at(s1), i, j, [a, b]]);
    }
  }));
  return out;
}

/** Les morceaux de la même paire de plans, alignés et bout à bout, fusionnés. */
function bouts(lignes: Morceau[]) {
  const pres = (p: PointDeBati, q: PointDeBati) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-6;
  for (let fus = true; fus;) {
    fus = false;
    for (let i = 0; i < lignes.length && !fus; i++) for (let j = i + 1; j < lignes.length && !fus; j++) {
      const L = lignes[i], M = lignes[j];
      if (L.paire[0] !== M.paire[0] || L.paire[1] !== M.paire[1]) continue;
      for (const [p, q, r, s] of [[L.a, L.b, M.a, M.b], [L.a, L.b, M.b, M.a], [L.b, L.a, M.a, M.b], [L.b, L.a, M.b, M.a]]) {
        if (!pres(q, r)) continue;
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - r[0], s[1] - r[1], s[2] - r[2]];
        const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (Math.hypot(c[0], c[1], c[2]) > 1e-6 * Math.hypot(u[0], u[1], u[2]) * Math.hypot(v[0], v[1], v[2]) || u[0] * v[0] + u[1] * v[1] + u[2] * v[2] <= 0) continue;
        lignes[i] = { ...L, a: p, b: s };
        lignes.splice(j, 1);
        fus = true;
        break;
      }
    }
  }
  return lignes;
}
