/** LE CONTENU DU PROJET UBERSREIK (MyEdO/game#5994) : sa campagne, le paquet du plan redessiné d'Ubersreik et de son duché, ses réglages (`reglages.json`), les
 *  troupes des compagnies de l'IA (`troupes.json`) et sa composition (`jeuDuMondeOuvert`), et sa partie, que sa page joue (`partie.ts`). */
import { jeuDuMondeOuvert } from '../../src/hote/mondeOuvert';
import { campagneDuPaquet, FORMAT_DES_CONTENUS_DE_PROJET, type BuiltinCampaign } from '../../src/noyau';
import reglages from './reglages.json';
import troupes from './troupes.json';
import ubersreikProjet from './ubersreik-projet.json';

/** Le paquet du projet : le duché d'Ubersreik, ses fiefs, ses lieux et ses routes, et le plan de la ville, ses quartiers et
 *  leurs établissements, les compagnies de départ, la scène de rencontre de chacun des lieux et celles des rues et des
 *  routes. MyEdO/game#5994, MyEdO/game#7553 */
export const ubersreik: BuiltinCampaign = campagneDuPaquet(ubersreikProjet, 'ubersreik-projet.json');

/** Le jeu et sa partie, où la guerre coûte (ADE II 27 l.41-42) et où le terrain compte (DSLF 113), et le carnet de ses visites en ville. */
export const { contenu, partie } = jeuDuMondeOuvert({
  id: 'ubersreik', formatDuContenu: FORMAT_DES_CONTENUS_DE_PROJET.ubersreik, campagne: ubersreik, reglages, troupes,
  composition: { proseVO: 'enClair', regles: { 'cout-de-la-guerre': true, 'voyage-en-pleine-nature': true } },
});
