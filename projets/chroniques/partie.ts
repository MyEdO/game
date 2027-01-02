/** Le point d'entrée du projet chroniques : la partie d'un jeu de campagne (`partieDeCampagne`) sur la carte du Reikland
 *  de son paquet (`contenu.ts`), façade du noyau de sa page (`construire.mjs`). MyEdO/game#5585, MyEdO/game#5994 */
import { partie } from './contenu';

export { partie };
export const { ouvrir, sauver, recharger, projeterLaPartie, jouerLeTour } = partie;
