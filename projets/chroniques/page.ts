/** La page du projet chroniques : la page d'un jeu de campagne (`demarrerLaPageDeCampagne`) sur la carte du Reikland.
 *  MyEdO/game#5585, MyEdO/game#5994 */
import { demarrerLaPageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { partie } from './partie';

/** Ouvre la partie et la montre sous `page`. */
export const demarrer = (page: HTMLElement): void => demarrerLaPageDeCampagne(page, partie, 'Le Reikland');

if (import.meta.main) demarrer(document.getElementById('chroniques')!);
