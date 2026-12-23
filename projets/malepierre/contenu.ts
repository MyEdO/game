/** LE CONTENU DU PROJET MALEPIERRE (MyEdO/game#6463) : son paquet, les ruines où deux bandes se livrent bataille
 *  (MyEdO/game#5203), les plateaux des quartiers de la cité (MyEdO/game#5215) et le bourg où la bande vend son butin
 *  (MyEdO/game#5219), et l'accès à ses scènes. */
import { campagneDuPaquet, paquetDuJeu, type BuiltinCampaign, type Scene } from '../../src/noyau';
import malepierreProjet from './malepierre-projet.json';

/** Le paquet du projet et ses scènes. */
export const malepierre: BuiltinCampaign = campagneDuPaquet(malepierreProjet, 'malepierre-projet.json');

/** La rencontre de la bataille, dont la bande adverse tient le camp ennemi. */
export const RENCONTRE_DE_LA_BATAILLE = 'bataille';

/** La scène `id` du paquet, une copie neuve à chaque appel (`paquetDuJeu`). */
export const sceneDuPaquet = (id: 'ruines' | 'bourg'): Scene => paquetDuJeu(malepierre).scenes.find((s) => s.id === id)!;
