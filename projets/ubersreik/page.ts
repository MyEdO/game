/** La page du projet ubersreik : la page d'un jeu de campagne (`demarrerLaPageDeCampagne`) sur le plan d'Ubersreik.
 *  MyEdO/game#5994 */
import { demarrerLaPageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { partie } from './partie';

/** Ouvre la partie et la montre sous `page`. */
export const demarrer = (page: HTMLElement): void => demarrerLaPageDeCampagne(page, partie, 'Ubersreik');

if (import.meta.main) demarrer(document.getElementById('ubersreik')!);
