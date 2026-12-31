/** Les armes hors du poing d'une figurine : le carquois au dos, et l'arme que montre un objet peint. */
import { garanti } from '../../src/lib/garanti';
import { armeDessineePortee } from '../../src/hote/armesDuPion';
import { BRONZE, cerne, ENCRE, p, trait } from './trace';

const CUIR = '#6a452a', OMBRE = '#46301e';
/** Le dessin `svg` sans son document, tel quel dans un autre. */
export const dessinDroit = (svg: string) => svg.replace(/<\/?svg[^>]*>/g, '');
/** L'arme d'apparence `id` (`armeDessineePortee`), tenue de `mains`, le poing à l'origine, hors des couleurs de la page. */
export const armeSeule = (id: string, mains?: 1 | 2): string => `<g style="--accent:initial">${dessinDroit(garanti(armeDessineePortee({ cle: { champ: 'apparence', id }, mains }), id, 'dessin d’arme').svg)}</g>`;

/** Le carquois au dos et ses flèches empennées, son ouverture à l'épaule. */
export const CARQUOIS = [[-13.4, -61.4, -12], [-10.6, -62.6, -8], [-7.6, -61, -3]].map(([x, y, a]) => `<g transform="translate(${x},${y}) rotate(${a})">${cerne('M0,3V-7', '#d8c39a', 0.9)}${p('M0,-2L-2.2,-4.4V-9.6L0,-7.4L2.2,-9.6V-4.4Z', '#d9d0bd', `stroke="${ENCRE}" stroke-width=".6" stroke-linejoin="round"`)}</g>`).join('')
  + p('M-15,-60.6L-6.4,-62.4L-2.6,-41.4L-8.6,-39.6Z', CUIR) + p('M-9,-61.6L-6.8,-62L-3,-41.6L-6,-40.6Z', OMBRE, '') + trait('M-14.4,-57.6L-6,-59.4M-10.2,-45L-3.4,-46.6', BRONZE, 1.1);
