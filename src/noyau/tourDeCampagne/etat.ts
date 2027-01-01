import type { IdDeCompagnie, IdDeModeDeVoyage, IdDePossession, IdDeRoute } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { ButDeCampagne } from '../../engine/butsDeCampagne';
import type { IssueDuCamp } from '../../engine/toucheResolue';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { Bande } from '../bandeDeRencontre';
import type { EtatDEtape } from '../voyageursDuTrajet';
import type { TravelMode } from '../../engine/travel';
import type { EffectifDuLieu } from '../../data/schemas/grammaire/effectif';
import type { Approche } from '../approches';
import type { z } from 'zod';
import type { reglageDuTourSchema } from '../../data/schemas/defs-scenes/reglages';

/** L'ordre d'une compagnie pour un tour : tenir son lieu, occupée par une offre qui prend le tour (`occupee`) ou libre d'en recevoir un autre, assaillir la place qu'elle assiège ou qui l'assiège (`peutAssaillir`, MyEdO/game#7708), y travailler (`seMettreAuTravail`), en rejoindre les hommes et s'y dissoudre (`rejoindreSonLieu`, MyEdO/game#7672), guetter de ce lieu les voyageurs de la route `route`, ou qui gagne le lieu `lieu` (`embuscadesDuTour`, DSLF 099 l.7), approcher la place voisine `lieu` (`noyau/approches.ts`, MyEdO/game#7710), sortir de son camp au lieu `lieu`
 *  ou y porter ce camp (`noyau/camps.ts`, MyEdO/game#7875), ou voyager par la route
 *  `route` vers le lieu `vers` au mode `mode`, à `heuresParJour` heures de route par jour (absent : la base de la carte,
 *  `baseHoursPerDay`), sur son bateau `bateau` (Lustria 86 l.72). LDB 51 l.195 ; LDB 08 l.107 ; plan § 3.17, § 3.18 ; MyEdO/game#7147 ; MyEdO/game#7467 */
export type OrdreDeCampagne = { verbe: 'tenir'; occupee?: true } | { verbe: 'travailler' } | { verbe: 'rejoindre' } | { verbe: 'assaillir' } | { verbe: 'embusquer'; route: IdDeRoute } | { verbe: 'embusquer'; lieu: IdDeLieu } | { verbe: 'pister'; proie: IdDeCompagnie } | { verbe: 'sortir' | 'camper'; lieu: IdDeLieu } | { verbe: Approche; lieu: IdDeLieu } | { verbe: 'deplacer'; route: IdDeRoute; vers: RefDeLieu; mode: IdDeModeDeVoyage; heuresParJour?: number; bateau?: IdDePossession };

/** La marche d'une compagnie, qui survit aux tours jusqu'à son arrivée (`arrivee`, minute de jeu), et l'état de ses
 *  Étapes sous la règle `voyage-etapes` (`EtatDEtape`, MyEdO/game#7127) : son mode (`mode`,
 *  plan § 3.18), sa minute de départ
 *  (`depart`), ses heures de marche pour la route entière (`heures`) et ses heures de route par jour (`H`), lues au devis
 *  du départ, et la minute d'où ses croisements restent à confronter (`aConfronterDepuis`) : son départ, ou la minute de
 *  la dernière rencontre en chemin qui l'a engagé (plan § 3.13) ; à travers champs quand elle contourne ses postes (`contourne`, `DevisDeTrajet.contourne`) ; le
 *  nombre de ses tranches de marche jugées (`tranchesJugees`, plan § 3.17) ; le rang de son fait `depart`
 *  (`faitDuDepart`, `EtatDeJeu.faitsDuTour`), origine de son arrivée (MyEdO/game#7008) ; sur une piste (`piste`, `poursuivreLaPiste`) ou une sortie de plusieurs routes, celles qui la suivent encore et la minute où
 *  sa proie arrive ; l'uid du bateau à elle qui la porte (`bateau`, `noyau/bateauDuVoyage.ts`), Lustria 83 l.131 ; la bande qu'un événement lance contre elle, et si elle la surprend (`assaillants`, `surpris`, `poserLesAssaillants`) et ce que sa défaite vaut à la compagnie (`victoire`, `suivreLIssue`) ; sa position reste `Compagnie.position`, `null` en route. */
export interface TrajetDuTour extends EtatDEtape { route: IdDeRoute; mode: TravelMode; depuis: RefDeLieu; vers: RefDeLieu; depart: number; heures: number; H: number; arrivee: number; aConfronterDepuis: number; tranchesJugees: number; faitDuDepart: number; contourne?: true; piste?: PisteDuTrajet; bateau?: string; assaillants?: Bande; surpris?: true; victoire?: Flow }

/** Ce qui reste d'une piste : ses routes, dans l'ordre, et la minute après laquelle la dernière arrive. MyEdO/game#7875 */
export interface PisteDuTrajet { readonly routes: readonly IdDeRoute[]; readonly apres: number }

/** Où se tient une rencontre du tour : à un lieu, ou sur une route (plan § 3.13). */
export type OuDeLaRencontre = { lieu: RefDeLieu } | { route: IdDeRoute };

/** Les camps d'une rencontre du tour, deux au moins, chacun ses compagnies. MyEdO/game#5210 */
export type CampsDuTour = readonly [IdDeCompagnie[], IdDeCompagnie[], ...IdDeCompagnie[][]];

/** L'issue de chaque camp d'une rencontre du tour, à son rang ; `impasse` : la rencontre n'a pas d'issue. MyEdO/game#5210 */
export type IssuesDuTour = readonly (IssueDuCamp | 'impasse')[];

/** Une affaire du tour en attente : une rencontre révélée, où elle se tient, à un lieu, ou sur une route à la minute de
 *  son croisement (`minute`), les camps de compagnies qui s'y affrontent, chacun au rang de son nom (`CAMPS_ADVERSES`, plan § 3.13), et le rang de son fait
 *  `rencontre` (`fait`, `EtatDeJeu.faitsDuTour`), origine de son issue (MyEdO/game#7008) ; ou la visite de son site par la
 *  compagnie en expédition `visite`, tenue par un siège (`rencontreAuxDesDuMonde`) ou aux dés du monde derrière une
 *  séquence qui attend (`visiterOuAttendre`), à son lieu, la minute où elle commence, et le rang de son fait `arrivee` ou `expedition-partie`
 *  (MyEdO/game#7015, MyEdO/game#7201). Une rencontre jouée garde ceux qui l'ont fuie (`enfuis`, `finalizeBattle`), ce que
 *  chaque camp a lu de son scénario (`introductions`, `introductionsDesCamps`) et l'issue de chacun (`issues`) ; une rencontre que plusieurs camps se
 *  disputent encore, les camps déjà vaincus (`vaincus`, `suivreLIssue`), et si ceux qui restent se sont déjà battus entre eux (`auxPrises`). MyEdO/game#5210
 *  `rixe` : née d'un bras de fer où nul n'a cédé, à coups retenus (`finirLaRixe`), LDB 18 l.30 ; MyEdO/game#7194. MyEdO/game#7467
 *  `surpris` : sur sa route, le premier camp tombe dans l'embuscade de l'autre (op `embuscadeDeRoute`), LDB 13 l.53 ; MyEdO/game#7134. `victoire` : ce que joue la compagnie assaillie si elle l'emporte
 *  (`TrajetDuTour.victoire`), DSLF 114 l.7-75 */
export type RencontreDuTour = (({ lieu: RefDeLieu; rixe?: true; rase?: true } | { route: IdDeRoute; minute: number; surpris?: true; victoire?: { compagnie: IdDeCompagnie; flow: Flow } }) & {
  camps: CampsDuTour; fait: number; enfuis?: readonly string[]; introductions?: readonly string[]; issues?: IssuesDuTour; vaincus?: readonly IdDeCompagnie[][]; auxPrises?: boolean;
})
  | { visite: IdDeCompagnie; lieu: RefDeLieu; minute: number; fait: number };

/** Ce qui a fait choisir à l'IA l'ordre d'une compagnie : son but et le lieu qu'il vise. MyEdO/game#5956 */
export interface MotifDeLIA { but: ButDeCampagne; cible: RefDeLieu }

/** Le tour de campagne : son numéro, son début (`gameTime`), la graine de reprise du tirage à son ouverture, les ordres
 *  donnés, les marches en cours et les rencontres révélées. `rencontres` non vide : le tour est révélé et les attend ; vide : il attend ses ordres.
 *  `mainRendue` : révélé, il s'est arrêté où le groupe est arrivé (`ReglageDuTour.rendLaMain`), et reprend à sa résolution. */
export interface TourDeCampagne {
  numero: number;
  debut: number;
  graine: number;
  ordres: Partial<Record<IdDeCompagnie, OrdreDeCampagne>>;
  readonly trajets: Readonly<Partial<Record<IdDeCompagnie, TrajetDuTour>>>;
  rencontres: RencontreDuTour[];
  mainRendue?: true;
  /** Les soldats sans maître que sa clôture met en bande (`formerLesBandes`), par lieu où ils se sont dispersés. AA 09 l.11 ; MyEdO/game#7713 */
  readonly disperses?: readonly { readonly lieu: IdDeLieu; readonly hommes: EffectifDuLieu }[];
}

/** Ce que le jeu déclare du tour (`reglageDuTourSchema`). */
export type ReglageDuTour = z.output<typeof reglageDuTourSchema>;

/** La politique d'une faction (`politiques`). */
export type PolitiqueDeFaction = NonNullable<NonNullable<ReglageDuTour['politiques']>[Id<'faction'>]>;
