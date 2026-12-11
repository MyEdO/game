/** La page du projet chroniques : la page d'un jeu de campagne (`demarrerLaPageDeCampagne`) sur la carte du Reikland.
 *  MyEdO/game#5585, MyEdO/game#5994 */
import { demarrerLaPageDeCampagne, lancerLaPageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { partie } from './partie';

/** Ouvre la partie et la montre sous `page`, la partie jouée dans un fil de fond lancé depuis ce module. */
export const demarrer = (page: HTMLElement): void => demarrerLaPageDeCampagne(page, partie, 'Le Reikland', import.meta.url);

if (import.meta.main) lancerLaPageDeCampagne(partie, () => demarrer(document.getElementById('chroniques')!));
