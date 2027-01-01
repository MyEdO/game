/** LE CONTENU DU PROJET MALEPIERRE (MyEdO/game#6463) : son paquet, la carte de Mordheim, un plateau par quartier et les
 *  ruines où deux bandes se livrent bataille (MyEdO/game#5203, MyEdO/game#5215), le bourg où la bande vend son butin
 *  (MyEdO/game#5219), et l'accès à ses scènes ; ses réglages (`reglages.json`) et ses troupes (`troupes.json`). */
import { campagneDuPaquet, paquetDuJeu, type BuiltinCampaign, type Scene } from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
import { reglagesDuJeu, type ProjetDeCampagne } from '../../src/hote/jeuDeCampagne';
import { troupesDuJeu } from '../../src/hote/troupesDuJeu';
import { COMPOSITION, type LIVRE } from './livre';
import malepierreProjet from './malepierre-projet.json';
import reglages from './reglages.json';
import troupesDuProjet from './troupes.json';

/** Le paquet du projet et ses scènes, jugés sous la composition du jeu. */
export const malepierre: BuiltinCampaign = campagneDuPaquet(malepierreProjet, 'malepierre-projet.json', composerLeJeu(COMPOSITION));

/** Les réglages de la campagne, jugés sous sa composition. MyEdO/game#5215 */
export const REGLAGES = reglagesDuJeu(reglages, 'reglages.json', COMPOSITION);

/** La rencontre de chaque plateau, dont la bande adverse tient le camp ennemi. */
export const RENCONTRE_DE_LA_BATAILLE = REGLAGES.tour.rencontre;

/** La scène `id` du paquet, une copie neuve à chaque appel (`paquetDuJeu`). */
export const sceneDuPaquet = (id: string): Scene => paquetDuJeu(malepierre).scenes.find((s) => s.id === id)!;

const troupes = troupesDuJeu<typeof LIVRE>(troupesDuProjet, 'troupes.json', COMPOSITION, REGLAGES);

/** Les profils de ses compagnies, faits de ses troupes. MyEdO/game#5215 @internal */
export const PROFILS = troupes.profils;

/** Le projet, tel que son jeu et sa campagne se bâtissent (`contenuDuJeu`, `campagneDuProjet`). */
export const PROJET: ProjetDeCampagne<typeof LIVRE> = { id: 'malepierre', composition: COMPOSITION, document: malepierreProjet, campagne: malepierre, reglages: REGLAGES, ...troupes };
