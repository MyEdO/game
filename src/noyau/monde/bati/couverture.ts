import { carreDeLaDistanceAuSegment, coupeSelonLEcart } from '../../../geometry/contour';
import { patine, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';
import type { Plan } from './lot';

type Fragment = { pts: PointDeBati[]; uv: UvDeBati[] };
type Sommet = [number, number, number, number, number];

/** Une assise commune aux pans, même de pentes différentes, garde la même cote sur les arêtiers. */
export function couvrirDePlanches(a: AtelierDeBati, emprise: string, pans: readonly Fragment[], teinte: number,
  graine: number, h: number, rise: number, rivesNues: readonly Plan[]) {
  const rives = rivesNues.map(([x, y]) => ({ x, y }));
  const ombre = patine(teinte, 0.39);
  function bois(c: number, pts: PointDeBati[], uv: UvDeBati[]) {
    a.face('worn', c, pts, 1, 1, 0, 0, uv, 'exacts');
  }

  let denivele = 0, rampant = 0;
  for (const { pts, uv } of pans) {
    bois(ombre, pts, uv);
    const ys = pts.map((p) => p[1]), vs = uv.map((p) => p[1]);
    denivele += Math.max(...ys) - Math.min(...ys);
    rampant += (Math.max(...vs) - Math.min(...vs)) * 3.3;
  }
  a.rattacher(emprise, null, 'habillage');
  const nb = Math.max(1, Math.round(rise / (0.46 * Math.max(0.24, denivele / (rampant || 1)))));
  const pas = rise / nb || 0.3, nez = Math.min(0.016, pas * 0.15);
  const retraite = 0.014, saillie = 0.046;

  function bande(poly: Sommet[], bas: number, haut: number, ep0: number, ep1: number, c: number) {
    if (poly.length < 3) return;
    const dessus = poly.map(([x, y, z]): PointDeBati => [x, y + ep0 + (ep1 - ep0) * (y - bas) / (haut - bas), z]);
    bois(c, dessus, poly.map((p) => [p[3], p[4]]));
    if (!rives.length) return;
    for (let j = 0; j < poly.length; j++) {
      const k = (j + 1) % poly.length;
      const [x, y, z] = poly[j], [u, v, w] = poly[k];
      const cote = rives.findIndex((p, i) => {
        const q = rives[(i + 1) % rives.length];
        return carreDeLaDistanceAuSegment({ x, y: z }, p, q) < 1e-12
          && carreDeLaDistanceAuSegment({ x: u, y: w }, p, q) < 1e-12;
      });
      if (cote < 0 || Math.hypot(u - x, w - z) < 1e-6) continue;
      const p = rives[cote], s = Math.hypot(x - p.x, z - p.y) / 3.3, t = Math.hypot(u - p.x, w - p.y) / 3.3;
      bois(ombre, [[x, y, z], [u, v, w], dessus[k], dessus[j]],
        [[s, 0], [t, 0], [t, (dessus[k][1] - v) / 3.3], [s, (dessus[j][1] - y) / 3.3]]);
    }
  }

  for (const { pts, uv } of pans) {
    let suite = pts.map(([x, y, z], j): Sommet => [x, y, z, uv[j][0], uv[j][1]]);
    const ys = pts.map((p) => p[1]), min = Math.min(...ys), max = Math.max(...ys);
    function jusquA(y: number) {
      const [reste, morceau] = coupeSelonLEcart(suite, suite.map((p) => p[1] - y)) as Sommet[][];
      suite = reste;
      return morceau;
    }
    for (let rang = Math.floor((min - h + 1e-9) / pas); suite.length >= 3; rang++) {
      const bas = h + rang * pas, haut = bas + pas;
      const nuance = 1 + 0.125 * Math.sin(graine * 1.37 + rang * 4.12) + 0.07 * Math.cos(rang * 7.31 + graine);
      bande(jusquA(bas + nez), bas, bas + nez, retraite, saillie, max - min < 1e-8 ? teinte : ombre);
      if (max <= bas + nez + 1e-9) break;
      bande(jusquA(haut), bas + nez, haut, saillie, retraite, patine(teinte, nuance));
      if (max <= haut + 1e-9) break;
    }
  }
}
