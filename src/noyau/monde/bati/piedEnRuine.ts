/** Le pied d'un mur délabré : des moellons de toutes tailles, leur rang du dessus en dents de scie dans l'enduit, des vides où il en manque. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Delabrement } from './fenetresEnRuine';
import { poserUnePierre } from './moellons';

/** La part des pierres tombées. */
const TOMBEES = { legere: 0.05, forte: 0.16 };

/** Au repère du bord, depuis son premier sommet : le mur long de `longueur`, de `bas` au haut `socle` de son soubassement, de la pierre `teinte`. */
export function piedEnRuine(atelier: AtelierDeBati, longueur: number, bas: number, socle: number, teinte: number, degre: Delabrement) {
  const de = seedStream(hash32('pied', Math.round(100 * longueur), Math.round(100 * bas), teinte)), rangs = Math.max(1, Math.round((socle - bas) / 0.2)), pas = (socle - bas) / rangs;
  atelier.sculpture(() => {
    for (let k = 0; k <= rangs; k++) for (let u = 0.03 + (k % 2 ? 0.16 * de() : 0); u < longueur - 0.1;) {
      const U = Math.min(longueur - 0.02, u + 0.2 + 0.34 * de()), dessus = k === rangs, y = bas + k * pas + 0.01, Y = dessus ? y + pas * (0.35 + 0.75 * de()) : y + pas - 0.02;
      // Au-dessus du soubassement, l'enduit n'est tombé que par endroits.
      if (de() > (dessus ? 0.62 : TOMBEES[degre])) {
        const sort = 0.012 + 0.03 * de(), b = 0.018, j = () => 0.018 * (de() - 0.5), fond: PointDeBati[] = [[u, y + j(), -0.01], [U, y + j(), -0.01], [U, Y + j(), -0.01], [u, Y + j(), -0.01]];
        poserUnePierre(atelier, fond, fond.map(([x, v], c): PointDeBati => [x + (c === 0 || c === 3 ? b : -b), v + (c < 2 ? b : -b), sort + 0.4 * j()]), patine(teinte, 0.5 + 0.5 * de()), [de(), de()]);
      }
      u = U + 0.014;
    }
  });
}
