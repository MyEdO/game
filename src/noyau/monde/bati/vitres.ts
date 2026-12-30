/** LES VITRES d'un bâti, à plat sur leur mur, et ce qui les bouche. PUR. MyEdO/game#7264 */
import { normaleDehors, planAuNiveau, type Emprise3 } from './angles';
import { APPUI_DE_GALERIE_M } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { estUneVitre, FENTE, JOUR_DE_GALERIE, PERCEE, type PieceDeBati } from './atelier';

type Point = { x: number; y: number };
/** Une vitre sur son mur, entre deux cotes, en mètres du relevé (y = z). */
export interface Vitre { a: Point; b: Point; bas: number; haut: number }
/** Un corps droit : son contour convexe en mètres du relevé, entre deux cotes. */
interface Corps { contour: readonly Point[]; bas: number; haut: number }

/** Les vitres, les meurtrières, les trous et les jours de galerie, au-dessus de leur garde-corps, de chaque emprise. */
export function releverLesVitres(pieces: readonly PieceDeBati[], plans: Map<string, Emprise3>) {
  const vitres = new Map<string, Vitre[]>();
  for (const p of pieces) {
    const mat = p.faces[0]?.mat;
    if (p.cote === null || !(estUneVitre(mat) || mat === FENTE || mat === PERCEE || mat === JOUR_DE_GALERIE)) continue;
    const reference = plans.get(p.emprise);
    if (!reference) continue;
    const liste = vitres.get(p.emprise) ?? [];
    for (const f of p.faces) {
      const ys = f.pts.map((q) => q[1]);
      const bas = Math.min(...ys) + (mat === JOUR_DE_GALERIE ? APPUI_DE_GALERIE_M : 0), haut = Math.max(...ys), y = (bas + haut) / 2;
      const niveau = reference.niveaux?.findIndex((n) => y >= n.bas && y < n.haut);
      const plan = niveau === undefined ? reference : planAuNiveau(reference, niveau);
      const [x, z] = plan.anneau[p.cote], [nx, , nz] = normaleDehors(plan, p.cote);
      const projeter = (u: number) => ({ x: x + nz * u, y: z - nx * u });
      const us = f.pts.map(([u, , v]) => (u - x) * nz - (v - z) * nx);
      liste.push({ a: projeter(Math.min(...us)), b: projeter(Math.max(...us)), bas, haut });
    }
    vitres.set(p.emprise, liste);
  }
  return vitres;
}

/** Jusqu'où (m) un corps est devant une vitre. */
export const DEVANT_M = 0.5;
/** Ce qu'un corps cache au moins (m) d'une vitre, en large et en haut, pour la boucher. */
const CACHE_M = { large: 0.1, haut: 0.25 };
/** Le `corps` se dresse-t-il devant la vitre, de l'un ou l'autre côté de son mur ? */
export function boucheLaVitre({ a, b, bas, haut }: Vitre, corps: Corps): boolean {
  if (Math.min(haut, corps.haut) - Math.max(bas, corps.bas) < CACHE_M.haut) return false;
  const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
  let u0 = Infinity, u1 = -Infinity, d0 = Infinity, d1 = -Infinity;
  const voir = (u: number, d: number) => {
    if (u < u0) u0 = u;
    if (u > u1) u1 = u;
    if (d < d0) d0 = d;
    if (d > d1) d1 = d;
  };
  const { contour } = corps;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const p = contour[j], q = contour[i];
    const pu = (p.x - a.x) * ux + (p.y - a.y) * uy, pd = (p.y - a.y) * ux - (p.x - a.x) * uy;
    const qu = (q.x - a.x) * ux + (q.y - a.y) * uy, qd = (q.y - a.y) * ux - (q.x - a.x) * uy;
    if (pu >= 0 && pu <= l) voir(pu, pd);
    if (pu * qu < 0) voir(0, pd - (qd - pd) * pu / (qu - pu));
    if ((pu - l) * (qu - l) < 0) voir(l, pd + (qd - pd) * (l - pu) / (qu - pu));
  }
  return u1 - u0 >= CACHE_M.large && d0 < DEVANT_M && d1 > -DEVANT_M;
}
