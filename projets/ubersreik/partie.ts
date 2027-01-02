/** Le point d'entrée du projet ubersreik : la partie d'un jeu de campagne (`partieDeCampagne`) sur le plan d'Ubersreik de
 *  son paquet (`contenu.ts`), façade du noyau de sa page (`construire.mjs`). MyEdO/game#5994 */
import { partie } from './contenu';

export { partie };
export const { ouvrir, sauver, recharger, projeterLaPartie, jouerLeTour } = partie;
