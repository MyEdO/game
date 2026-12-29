/** La page web du jeu de rôle : le choix d'une campagne, puis sa partie, jouée en scène (`pageDeCampagne`). MyEdO/game#5004 */
import { pageDeCampagne } from '../../hotes/pions/pageDeCampagne';
import { choixDeCampagne } from '../../hotes/pions/choixDeCampagne';
import { JEUX } from './partie';

/** Le nom du jeu, au choix de sa campagne et à l'écran titre de chacune. */
const NOM = 'Le jeu de rôle';

export const demarrer = choixDeCampagne(NOM, JEUX, ({ titre, ouvrir }, page) =>
  pageDeCampagne({ ...ouvrir(), titre, campagne: NOM, adresse: import.meta.url, enScene: { barre: ['carte', 'lieu', 'nuit'] } })(page));

if (import.meta.main) demarrer();
