/** LE CONTENU DE SKEGGI ET PAHUAX (MyEdO/game#7005, MyEdO/game#7011) : la partie de campagne d'un héros sous le cœur 5e, au tour d'une semaine, sur la carte de
 *  son paquet (`skeggi-projet.json`) ; ses réglages et ses héros prêts (`reglages.json`), les profils de ses compagnies (`troupes.json`) et sa composition
 *  (`composition.json`), remis à sa partie (`jeuDuMondeOuvert`). */
import { composerLeJeu } from '../../src/hote/catalogue';
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import { jeuDuMondeOuvert } from '../../src/hote/mondeOuvert';
import { campagneDuPaquet, type BuiltinCampaign } from '../../src/noyau';
import composition from './composition.json';
import reglages from './reglages.json';
import skeggiProjet from './skeggi-projet.json';
import troupes from './troupes.json';

/** Le livre de Skeggi : ses peuples sous le cœur 5e, que ses débuts et ses héros prêts demandent et que le livre de base laisse à leurs suppléments (CRB 116 l.7, MyEdO/game#7827), le Skink
 *  lettré (Lustria 54 l.89 ; Lustria 56 l.23-33 ; Lustria 57 l.41), le plan de ses marins de drakkar, qui apprennent d'abord la voile du knarr (MDG 54 l.93, MyEdO/game#8024), et le service du
 *  thrall, qui se bat pour son sterk ou endure, et gagne de quoi se racheter (MyEdO/game#7658). */
const LIVRE = composition.livre;

/** Ce que son paquet change : sa justice (Lustria 18 l.5, l.21, l.37 ; Lustria 21 l.69-71, l.91-93 ; ADE3 07 l.23-29 ; MyEdO/game#7651, MyEdO/game#7658), les tables de caractère de ses gens, aux
 *  tirages du livre (GMI 01 l.38-64 ; GMB 36 l.154-209 ; MyEdO/game#7915), la taverne de ses colonies (Lustria 86 l.19, l.86), la trêve d'un groupe sans troupe (MyEdO/game#8116), la Langue de l'Interprète, qui
 *  apprend le saurien (Lustria 82 l.196-198 ; MyEdO/game#8116), et les textes courts d'une règle dont le livre n'a pas de texte français (MyEdO/game#7827). */
const MODIFICATIONS = composition.modifications as unknown as NonNullable<ContenuDUnJeu['composition']['modifications']>;

/** La composition du jeu, sous laquelle sa partie se joue et son paquet se juge : le voyage par Étapes de la jungle (Lustria 83 l.11), un trajet durant sa distance à sa vitesse (EDOC 048 l.9 ;
 *  MyEdO/game#7616), les jeux de taverne d'un seul Test (NADJ 54 l.9-11), le niveau de Carrière reconnu en jeu (MyEdO/game#7827), des compagnons qui ont un caractère (MyEdO/game#7915), l'Ogre et le
 *  Skink à la création (MyEdO/game#8116). */
const COMPOSITION = {
  proseVO: 'enClair', coeur: '5e', livre: LIVRE, modifications: MODIFICATIONS,
  regles: {
    'voyage-etapes': true, 'avancement-reconnu-en-jeu': true, 'caractere-des-compagnons': true, 'jeux-de-taverne': true, 'jeux-de-taverne-rapides': true, 'nouveau-monde-prix': 50,
    'mort-heroique': true, 'colere-des-cites': true, 'expedition-suivie': 10, 'creation-ogre-jouable': true, 'creation-skink-jouable': true,
  },
} satisfies ContenuDUnJeu<typeof LIVRE>['composition'];

/** Le catalogue de Lustrie : celui du jeu, sous sa composition. */
export const CATALOGUE = composerLeJeu(COMPOSITION);

/** Le paquet : la Playa, la Palissade, la tour d'Eriksson, le Naufragé et Pahuax, leurs compagnies de départ, la scène de
 *  rencontre de chaque lieu et les plateaux de ses routes, jugés sous sa composition. MyEdO/game#7011 */
const paquet: BuiltinCampaign = campagneDuPaquet(skeggiProjet, 'skeggi-projet.json', CATALOGUE);

/** Le jeu et la partie de Skeggi et Pahuax. */
export const { contenu, partie } = jeuDuMondeOuvert<typeof LIVRE>({ id: 'lustrie-skeggi', formatDuContenu: null, campagne: paquet, composition: COMPOSITION, reglages, troupes });
