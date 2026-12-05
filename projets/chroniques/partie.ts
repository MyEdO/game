/** Le point d'entrée du projet chroniques : la partie d'un jeu de campagne (`partieDeCampagne`) sur la carte du Reikland
 *  de son paquet (`contenu.ts`), façade du noyau de sa page (`construire.mjs`). MyEdO/game#5585, MyEdO/game#5994 */
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { chroniques, contenu } from './contenu';

/** La partie du projet. */
export const partie = partieDeCampagne(chroniques, contenu);
export const { ouvrir, sauver, recharger, projeterLaPartie, jouerLeTour } = partie;
