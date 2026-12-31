/** Les toiles et les linges en loques, pendus d'un point à un autre. MyEdO/game#7949 */
import { seedStream } from '../../../lib/hash';
import type { AtelierDeBati, PointDeBati } from './atelier';

const { ceil, cos, hypot, max, PI, round, sin } = Math;
/** Le côté (m) d'une maille, l'écart (m) d'un clou au suivant, et la largeur (m) d'un pli. */
const MAILLE_M = 0.075, RANG_M = 0.15, CLOU_M = 0.55, PLI_M = 0.26;
/** Ce que l'unité des UV d'une toile mesure (m) : la distance au bas de la toile y court en v. */
export const MOTIF_DE_LOQUE_M = 1.4;
export const LINGES = [0xb3a588, 0x9a8462, 0x74433b, 0x6f695e, 0x8d7a58];

/** Une toile pendue de `a` à `b`, qui creuse de `fleche` entre les deux et tombe de `chute` au plus long de ses lambeaux. */
interface Loque { a: PointDeBati; b: PointDeBati; chute: number; fleche?: number; teinte: number; graine: number }

export const poseDesLoques = (atelier: AtelierDeBati) => function loque({ a, b, chute, fleche = 0, teinte, graine }: Loque) {
  const de = seedStream(graine), [X, Y, Z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(X, Y, Z), plat = hypot(X, Z) || 1, [nx, nz] = [-Z / plat, X / plat];
  const nu = max(5, round(l / MAILLE_M)), nv = max(4, round(chute / RANG_M)), plis = max(1.2, (l / PLI_M) * (0.8 + 0.4 * de())), clous = ceil(l / CLOU_M), phase = 6 * de(), tirage = 9 * de();
  // Ce que chaque lambeau garde de sa longueur, de l'un à l'autre sans cassure.
  const lambeaux = Array.from({ length: clous + 2 }, () => 0.62 + 0.38 * de());
  const reste = (u: number) => { const t = u * clous, k = Math.floor(t), f = (1 - cos(PI * (t - k))) / 2; return lambeaux[k] + (lambeaux[k + 1] - lambeaux[k]) * f; };
  /** Le point à `u` de `a` vers `b`, au rang `j` de la chute. */
  const point = (i: number, j: number): PointDeBati => {
    const v = j / nv, bord = i === 0 ? 1 : i === nu ? -1 : 0, u = i / nu + (v * (0.5 - i / nu)) * 0.12 + (bord * v * 0.045 * (1 + sin(j * 0.62 + phase))) / l;
    // Les plis partent des clous et s'ouvrent vers le bas.
    const pli = sin(u * plis * 2 * PI + phase + 1.1 * v * sin(u * 5 + phase)), creux = 0.05 * v ** 0.6 * (pli + 0.35 * sin(2 * u * plis * 2 * PI + 2 * phase)) + 0.05 * v * sin(u * 3.1 + phase);
    const entre = ((0.05 * l) / clous) * Math.abs(sin(PI * u * clous));
    return [a[0] + X * u + nx * creux, a[1] + Y * u - 4 * fleche * u * (1 - u) - entre - v * chute * reste(i / nu), a[2] + Z * u + nz * creux];
  };
  atelier.sculpture(() => {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      // Une maille pliée n'est pas plane : un mur voisin qui la rogne la coupe par triangles.
      for (const coins of [[[i, j + 1], [i + 1, j + 1], [i + 1, j]], [[i, j + 1], [i + 1, j], [i, j]]]) atelier.face('linge', teinte, coins.map(([p, q]) => point(p, q)), 1, 1, 0, 0, coins.map(([p, q]) => [tirage + (p * l) / nu / MOTIF_DE_LOQUE_M, ((1 - q / nv) * chute * reste(p / nu)) / MOTIF_DE_LOQUE_M]));
    }
  });
};
