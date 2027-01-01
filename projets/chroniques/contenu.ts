/** LE CONTENU DU PROJET CHRONIQUES (#5631, MyEdO/game#5585) : sa campagne, le paquet du Reikland, ses réglages (`reglages.json`), les troupes des compagnies de
 *  l'IA (`troupes.json`) et sa composition (`jeuDuMondeOuvert`), et sa partie, que sa page joue (`partie.ts`). */
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { jeuDuMondeOuvert } from '../../src/hote/mondeOuvert';
import { campagneDuPaquet, type BuiltinCampaign } from '../../src/noyau';
import composition from './composition.json';
import chroniquesProjet from './chroniques-projet.json';
import reglages from './reglages.json';
import troupes from './troupes.json';

/** Le paquet du projet : la carte du Reikland, ses compagnies de départ et un plateau de rencontre par nature de lieu et
 *  de paysage, que désignent chacun de ses lieux et chacune de ses routes. MyEdO/game#5631, MyEdO/game#6460. Les deux karaks :
 *  une Enclume du Destin à leur scène commune, un maître des runes à leur forge, qui instruit sans salaire et y accueille les graveurs, et des runes au seul chef de leur
 *  garnison, deux porteurs de la même combinaison s'éteignant l'un l'autre. DPG 26 l.41 ; DPG 32 l.77 ; DPG 33 l.7, l.37 ;
 *  ADE I 28 l.102 ; valeur d'adaptation MyEdO/game#7464 */
export const chroniques: BuiltinCampaign = campagneDuPaquet(chroniquesProjet, 'chroniques-projet.json');

/** Le livre du projet (`composition.json`) : les plans des carrières de recrue sans plan dans la base, chacun ses vivres et la première
 *  Caractéristique de son niveau 1, le patrouilleur routier la Compétence qui soigne son cheval (LDB 08 l.1874 ; AA 66 l.7) ; ceux des lanceurs des cultes, les Talents clés de chaque niveau, au niveau 1 dans
 *  l'ordre où le Talent de carrière les vise (`talentDuPlan`), les sorts qu'ils ouvrent, dont ceux de Magie mineure que l'IA lance en combat avec effet, puis les Compétences et Caractéristiques de la carrière.
 *  LDB 18 l.340 ; valeur d'adaptation MyEdO/game#5906, MyEdO/game#5958, MyEdO/game#6002, MyEdO/game#6407 */
const LIVRE = composition.livre;

/** Les plans du soldat et du répurgateur de la base, leurs vivres en tête de leur équipement de niveau 1, le reste tel
 *  quel. Valeur d'adaptation MyEdO/game#5906, MyEdO/game#5958 */
const MODIFICATIONS = composition.modifications as unknown as NonNullable<ContenuDUnJeu['composition']['modifications']>;

/** Le jeu et sa partie, où la guerre coûte (ADE II 27 l.41-42), où les lieux s'administrent (MyEdO/game#6075) et où le terrain compte (DSLF 113). */
export const { contenu, partie } = jeuDuMondeOuvert<typeof LIVRE>({
  id: 'chroniques', formatDuContenu: null, campagne: chroniques, reglages, troupes,
  composition: { proseVO: 'enClair', regles: { 'cout-de-la-guerre': true, 'regie-des-lieux': true, 'voyage-en-pleine-nature': true, 'voyage-allures': true }, modifications: MODIFICATIONS, livre: LIVRE },
});
