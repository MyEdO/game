/** Un toit rapiécé : des planches clouées sur la couverture, et des trous à jour d'où sortent les lattes. MyEdO/game#7652 */
import { aireOrientee, dansLeContour, enveloppeConvexe } from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import { prismeVertical, type OpDAngle } from './angles';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { MaisonMarchande } from './comble';

type Coin = [number, number];
const PLANCHE = 0x8f7a5c;
/** Les filets d'eau d'une fuite. */
const FILETS = 44;
/** L'épaisseur (m) d'une couverture, de la tuile au lambris du comble. */
export const COUVERTURE_M = 0.045;
/** Une pièce pour tant de m² de pan au sol. */
const AIRE_PAR_PIECE = { legere: 34, forte: 12 };

/** Rapièce les `pans` du toit, au repère de l'emprise, et y perce les trous que la maison déclare ; rend ses trous, à ôter de la couverture. */
export function rapiecer({ face }: AtelierDeBati, pans: readonly { pts: readonly PointDeBati[] }[], { toitRapiece: degre, trousDuToit = [], h: plancher }: Pick<MaisonMarchande, 'toitRapiece' | 'trousDuToit' | 'h'>, graine: number): OpDAngle[] {
  const trous: OpDAngle[] = [];
  pans.forEach(({ pts }, rang) => {
    const contour = pts.map(([x, , y]) => ({ x, y })), aire = Math.abs(aireOrientee(contour)), de = seedStream(hash32('toit-rapiece', graine, rang));
    const normale = [0, 0, 0];
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      normale[0] += (p[1] - q[1]) * (p[2] + q[2]); normale[1] += (p[2] - q[2]) * (p[0] + q[0]); normale[2] += (p[0] - q[0]) * (p[1] + q[1]);
    });
    if (Math.abs(normale[1]) < 1e-6) return;
    const [a, b] = [-normale[0] / normale[1], -normale[2] / normale[1]], [x0, y0, z0] = pts[0], g = Math.hypot(a, b);
    if (g < 0.2) return;
    const au = (x: number, z: number, e: number): PointDeBati => [x, y0 + a * (x - x0) + b * (z - z0) + e, z];
    // Le long de l'égout, et dans la pente.
    const [ux, uz] = [-b / g, a / g], [vx, vz] = [a / g, b / g], raccourci = 1 / Math.hypot(1, g);
    /** L'ouvrage d'une pièce centrée en (`cx`, `cz`), de demi-longueur `l` et de demi-largeur `h`. */
    const ouvrage = (cx: number, cz: number, l: number, h: number) => {
      const place = (u: number, v: number, e: number) => au(cx + ux * u + vx * v * raccourci, cz + uz * u + vz * v * raccourci, e);
      /** Une planche à plat sur la couverture, d'un point du pan à un autre, large de `w`, son dessus à `e`. */
      const planche = ([u0, v0]: Coin, [u1, v1]: Coin, w: number, e: number, ton: number) => {
        const long = Math.hypot(u1 - u0, v1 - v0), [du, dv] = [(-(v1 - v0) / long) * w / 2, ((u1 - u0) / long) * w / 2], teinte = patine(PLANCHE, ton);
        const coins: Coin[] = [[u0 - du, v0 - dv], [u1 - du, v1 - dv], [u1 + du, v1 + dv], [u0 + du, v0 + dv]], dessus = aLEndroit(coins.map(([u, v]) => place(u, v, e)));
        face('worn', teinte, dessus, long / 2, w / 2);
        dessus.forEach((p, k) => { const q = dessus[(k + 1) % 4], pose = ([x, y, z]: PointDeBati): PointDeBati => [x, y - 0.06, z]; face('worn', patine(teinte, 0.6), [pose(p), pose(q), q, p], 0.5, 0.03); });
      };
      /** Un trou aux bords rompus, et les lattes qui en sortent. */
      const trouer = () => {
        const bord = enveloppeConvexe(Array.from({ length: 9 }, (_, k) => { const t = (2 * Math.PI * k) / 9, r = 0.55 + 0.4 * de(); return { x: l * r * Math.cos(t), y: h * r * Math.sin(t) }; })).map((p) => place(p.x, p.y, 0));
        trous.push({ oter: prismeVertical(bord.map(([px, , pz]) => [px, pz])) });
        bord.forEach((p, k) => { const q = bord[(k + 1) % bord.length], bas = ([x, y, z]: PointDeBati): PointDeBati => [x, y - COUVERTURE_M, z]; face('worn', patine(PLANCHE, 0.7), [p, q, bas(q), bas(p)], 0.3, 0.03); });
        for (let k = 0; k < 3; k++) planche([-l, h * (k - 1) * 0.5], [l * (0.7 * de() - 0.3), h * (k - 1) * 0.5], 0.07, 0.06, 0.55);
      };
      return { place, planche, trouer };
    };
    for (const { u, v, longM, largeM, fuite } of trousDuToit) {
      if (!dansLeContour({ x: u, y: v }, contour)) continue;
      const { place, trouer } = ouvrage(u, v, longM / 2, largeM / 2);
      trouer();
      if (fuite) for (let k = 0; k < FILETS; k++) {
        const [x, y, z] = place(longM * 0.3 * (2 * de() - 1), largeM * 0.3 * (2 * de() - 1), -0.05), a = Math.PI * de(), w = 0.006 + 0.034 * de() ** 2, [dx, dz] = [Math.cos(a) * w, Math.sin(a) * w], depart = 9 * de();
        face('filet', 0xffffff, [[x - dx, plancher, z - dz], [x + dx, plancher, z + dz], [x + dx, y, z + dz], [x - dx, y, z - dz]], 1, 1, 0, 0, [[0, depart], [1, depart], [1, depart + y - plancher], [0, depart + y - plancher]]);
      }
    }
    if (!degre || aire < 4) return;
    const n = Math.floor(aire / AIRE_PAR_PIECE[degre] + de());
    const [bx0, bx1] = [Math.min(...contour.map((p) => p.x)), Math.max(...contour.map((p) => p.x))], [by0, by1] = [Math.min(...contour.map((p) => p.y)), Math.max(...contour.map((p) => p.y))];
    for (let i = 0, essais = 0; i < n && essais < 8 * n; essais++) {
      const cx = bx0 + (bx1 - bx0) * de(), cz = by0 + (by1 - by0) * de(), l = 0.7 + 0.5 * de(), h = 0.5 + 0.45 * de();
      const { place, planche, trouer } = ouvrage(cx, cz, l, h);
      if (![[-l, -h], [l, -h], [l, h], [-l, h]].every(([u, v]) => { const [x, , z] = place(u, v, 0); return dansLeContour({ x, y: z }, contour); })) continue;
      i++;
      const troue = degre === 'forte' && de() < 0.55;
      if (troue) trouer();
      const planches = troue ? 1 : 2 + Math.floor(3 * de());
      for (let k = 0; k < planches; k++) {
        const v = h * (planches === 1 ? 0.7 : -0.8 + (1.6 * k) / (planches - 1)), biais = 0.22 * (de() - 0.5);
        planche([-l * (0.8 + 0.2 * de()), v - biais], [l * (0.8 + 0.2 * de()), v + biais], 0.21, 0.09, 0.7 + 0.45 * de());
      }
      if (planches > 2) planche([-l * 0.4, -h], [l * 0.3, h], 0.17, 0.13, 0.8);
    }
  });
  return trous;
}

/** Le tour `pts` d'un pan, tourné pour se voir d'en haut. */
const aLEndroit = (pts: PointDeBati[]) => (aireOrientee(pts.map(([x, , y]) => ({ x, y }))) < 0 ? pts : [...pts].reverse());
