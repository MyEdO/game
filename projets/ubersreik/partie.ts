/** Le point d'entrée du projet ubersreik : la partie d'un jeu de campagne (`partieDeCampagne`) sur le plan d'Ubersreik de
 *  son paquet (`contenu.ts`), façade du noyau de sa page (`construire.mjs`). MyEdO/game#5994 */
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { contenu, ubersreik } from './contenu';

/** La partie du projet. */
export const partie = partieDeCampagne(ubersreik, contenu);
export const { ouvrir, sauver, recharger, projeterLaPartie, jouerLeTour } = partie;
