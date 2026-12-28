/** LES VITRES d'un bâti, à plat sur leur mur, et ce qui les bouche. PUR. MyEdO/game#7264 */
import { normaleDehors, planAuNiveau, type Emprise3 } from './angles';
import { estUneVitre, FENTE, PERCEE, type PieceDeBati } from './atelier';

type Point = { x: number; y: number };
/** Une vitre sur son mur, entre deux cotes, en mètres du relevé (y = z). */
export interface Vitre { a: Point; b: Point; bas: number; haut: number }
/** Un corps droit : son contour convexe en mètres du relevé, entre deux cotes. */
interface Corps { contour: readonly Point[]; bas: number; haut: number }

/** Les vitres, les meurtrières et les trous de chaque emprise. */
export function releverLesVitres(pieces: readonly PieceDeBati[], plans: Map<string, Emprise3>) {
  const vitres = new Map<string, Vitre[]>();
  for (const p of pieces) {
    if (p.cote === null || !(estUneVitre(p.faces[0]?.mat) || p.faces[0]?.mat === FENTE || p.faces[0]?.mat === PERCEE)) continue;
    const reference = plans.get(p.emprise);
    if (!reference) continue;
    const liste = vitres.get(p.emprise) ?? [];
    for (const f of p.faces) {
      const ys = f.pts.map((q) => q[1]);
      const bas = Math.min(...ys), haut = Math.max(...ys), y = (bas + haut) / 2;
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
  const vus = corps.contour.map((p) => ({ u: (p.x - a.x) * ux + (p.y - a.y) * uy, d: (p.y - a.y) * ux - (p.x - a.x) * uy }));
  const devant = vus.flatMap((p, i) => {
    const q = vus[(i + 1) % vus.length], coupes = [0, l].filter((u) => (p.u - u) * (q.u - u) < 0);
    return [...(p.u >= 0 && p.u <= l ? [p] : []), ...coupes.map((u) => ({ u, d: p.d + (q.d - p.d) * (u - p.u) / (q.u - p.u) }))];
  });
  const us = devant.map((p) => p.u), ds = devant.map((p) => p.d);
  return Math.max(...us) - Math.min(...us) >= CACHE_M.large && Math.min(...ds) < DEVANT_M && Math.max(...ds) > -DEVANT_M;
}
