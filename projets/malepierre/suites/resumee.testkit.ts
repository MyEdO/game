/** Malepierre à sa page, les batailles que l'ordinateur livre seul résumées (`ReglageDuTour.rencontres`), celles des joueurs jouées : pour les essais
 *  qui n'en lisent aucune. MyEdO/game#5041 */
import { REGLAGE_DU_TOUR } from '../contenu';
import { pageDe } from '../page';
import { campagneDe, JEU } from '../partie';

const jeu: typeof JEU = { ...JEU, reglageDuTour: { ...REGLAGE_DU_TOUR, rencontres: 'resumees' } };
const partie = campagneDe(jeu);
/** Le jeu, sa campagne et sa page. */
export const RESUMEE = { jeu, partie, demarrer: pageDe(partie) };
