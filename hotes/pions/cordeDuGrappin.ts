import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import type { Point } from '../kit/encre';
import { teteDeLaFigurine } from './figures';
import { PIED_DU_PION } from './plateau';

/** Où un lanceur tient sa ligne, dans le repère de son pied : ses mains, devant lui. */
const MAINS_DU_LANCEUR: Point = [0, -46];
/** Ce dont fléchit une corde tendue, en part de sa longueur. */
const FLECHE_DE_LA_CORDE = 0.06;

/** Le dessin (`svg.corde`) de la corde tendue du grappin `c`, de son anneau (`teteDeLaFigurine`) aux mains de son lanceur,
 *  à `[dx, dy]` de son pied dans son repère. MyEdO/game#7418 */
export function dessinDeLaCorde(c: CombattantProjete, lanceur: Point): string {
  const [ax, ay] = teteDeLaFigurine(c, c.camp);
  const [bx, by] = [lanceur[0] + MAINS_DU_LANCEUR[0], lanceur[1] + MAINS_DU_LANCEUR[1]];
  const milieu = [(ax + bx) / 2, (ay + by) / 2 + Math.hypot(bx - ax, by - ay) * FLECHE_DE_LA_CORDE];
  const d = [`M${ax},${ay}`, `Q${milieu}`, `${bx},${by}`].join(' ');
  return `<svg class="corde" viewBox="${-PIED_DU_PION[0]} ${-PIED_DU_PION[1]} 100 150" aria-hidden="true"><path class="cerne" d="${d}"/><path d="${d}"/><path class="toron" d="${d}"/></svg>`;
}
