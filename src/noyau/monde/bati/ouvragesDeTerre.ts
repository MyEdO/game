/** Ce qui tient une ville en pente : les murs de ses terrasses et les marches de ses escaliers de rue. MyEdO/game#7264 */
import type { AltitudeDeLaScene } from '../altitude';
import type { SolBati, Soutenement } from '../terrasses';
import { atelierDeBati, flush, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';

/** Ce que s'enfonce (m) sous le sol le pied d'un mur. */
const ENFOUI_M = 0.6;
/** La hauteur (m) d'une marche, au plus près ; la largeur et la hauteur (m) du couronnement d'un mur. */
const CONTREMARCHE_M = 0.17, COURONNEMENT_M = { largeur: 0.36, hauteur: 0.17 };
/** La hauteur (m) d'où un mur porte un couronnement. */
const COURONNE_M = 0.4;
const PIERRES = [0xbdb3a3, 0xb5ab9b, 0xc3b9a9, 0xb9ae9d];

/** Le pan de mur `pan`, et le couronnement qui dépasse du sol qu'il tient. */
function soutenir(a: AtelierDeBati, { a: p, b: q, hauts, bas }: Soutenement, rang: number) {
  const l = Math.hypot(q.x - p.x, q.y - p.y), [b0, b1] = [bas[0] - ENFOUI_M, bas[1] - ENFOUI_M];
  a.base(p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x));
  a.face('fieldstone', 0x908777, [[l, b1, 0], [0, b0, 0], [0, hauts[0], 0], [l, hauts[1], 0]], 1, 1, 0, 0,
    [[rang * l + l, b1], [rang * l, b0], [rang * l, hauts[0]], [rang * l + l, hauts[1]]].map(([u, v]): UvDeBati => [u / 2.4, v / 2.4]));
  if (Math.max(hauts[0] - bas[0], hauts[1] - bas[1]) >= COURONNE_M) a.rod([0.01, hauts[0], 0.1], [l - 0.01, hauts[1], 0.1], COURONNEMENT_M.hauteur, COURONNEMENT_M.largeur, PIERRES[rang % PIERRES.length], 'stone');
}

/** Les marches de l'escalier `sol`, de son premier côté à celui d'en face, chacune portant l'œil à mi-hauteur. */
function monter(a: AtelierDeBati, { contour: [c0, c1, c2, c3], altitude }: SolBati) {
  const bas = altitude((c0.x + c1.x) / 2, (c0.y + c1.y) / 2), haut = altitude((c2.x + c3.x) / 2, (c2.y + c3.y) / 2), n = Math.max(1, Math.round(Math.abs(haut - bas) / CONTREMARCHE_M));
  a.base(c0.x, c0.y);
  const bord = (p: typeof c0, q: typeof c0, t: number, y: number): PointDeBati => [p.x + (q.x - p.x) * t - c0.x, y, p.y + (q.y - p.y) * t - c0.y];
  // La droite de qui monte : le côté `c1`-`c2` ou `c0`-`c3`, selon le sens du tracé et celui de la pente.
  const direct = (c1.x - c0.x) * (c3.y - c0.y) - (c1.y - c0.y) * (c3.x - c0.x) < 0;
  for (let i = 0; i < n; i++) {
    const [y0, y1] = [i, i + 1].map((k) => bas + (haut - bas) * k / n), dessus = Math.max(y0, y1), t0 = i / n, t1 = (i + 1) / n;
    const [g0, d0, g1, d1] = [bord(c0, c3, t0, dessus), bord(c1, c2, t0, dessus), bord(c0, c3, t1, dessus), bord(c1, c2, t1, dessus)];
    const largeur = Math.hypot(d0[0] - g0[0], d0[2] - g0[2]), giron = Math.hypot(g1[0] - g0[0], g1[2] - g0[2]), teinte = PIERRES[i * 7 % PIERRES.length];
    const poser = (pts: PointDeBati[], v: number) => a.face('stone', teinte, direct ? pts : [...pts].reverse(), largeur / 2, v / 2, i * 0.37);
    poser([g0, d0, d1, g1], giron);
    const [g, d] = haut > bas ? [g0, d0] : [d1, g1], pied = Math.min(y0, y1) - 0.05;
    poser([[g[0], pied, g[2]], [d[0], pied, d[2]], d, g], dessus - pied);
  }
}

/** Les lots des murs et des escaliers du terrain d'`altitude`, dans la scène d'origine `origine`. */
export function lotsDuTerrain(altitude: AltitudeDeLaScene, origine: { x: number; z: number }) {
  const atelier = atelierDeBati();
  atelier.rattacher('terrain', null, 'masse');
  altitude.soutenements.forEach((pan, i) => soutenir(atelier, pan, i));
  for (const sol of altitude.solsBatis) if (sol.marches) monter(atelier, sol);
  return flush(atelier.pieces, origine);
}
