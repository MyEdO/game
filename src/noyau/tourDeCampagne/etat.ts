import type { IdDeCompagnie, IdDeModeDeVoyage, IdDePossession, IdDeProfil, IdDeRoute } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { DureeEnJours } from '../../data/schemas/grammaire/valeurs/durees';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { ButDeCampagne } from '../../engine/journal';
import type { IssueDuCamp } from '../../engine/combat';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { Bande } from '../bandeDeRencontre';
import type { EtatDEtape } from '../voyageursDuTrajet';
import type { TravelMode } from '../../engine/travel';
import type { EquipeDeRepaire } from '../equipes';
import type { ButsDuProfil } from '../profilsDeCompagnie';
import type { Conduite } from '../../data/schemas/grammaire/campagne';
import type { Condition } from '../../data/schemas/grammaire/mecanique/conditions';
import type { TermeDeBareme } from '../../engine/modeleDeProgression';
import type { EffectifDuLieu } from '../../data/schemas/grammaire/effectif';
import type { Approche } from '../approches';
import type { TemperamentsAuCroisement } from '../croisement';
import type { ReglageDesLieutenants } from '../lieutenants';
import type { ScenarioDeBataille } from '../scenariosDeBataille';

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

/** La levée d'une faction : le profil (`profil`) et le libellé (`label`) de la compagnie qu'elle lève, son rythme, en jours ou
 *  en semaines du calendrier (`rythme`, `DureeEnJours`), et le plafond des compagnies de la faction (`plafond`) ; `puis`, les ops jouées sur son premier
 *  membre ; `cachee`, elle se cache (`Compagnie.cachee`), là où le sort la pose ; `transfugeDe`, elle n'engage personne :
 *  un membre d'une compagnie de cette faction la forme (`transfuge`) ; `when`, elle ne lève que sous cette Condition, et la politique de
 *  sa faction se suit sans bande (`suivreLesPolitiques`). MyEdO/game#5959 ; MyEdO/game#7467 ; MyEdO/game#8124 */
export interface LeveeDeFaction { profil: IdDeProfil; label: string; rythme: DureeEnJours; plafond: number; when?: Condition; puis?: readonly GameOp[]; cachee?: true; transfugeDe?: Id<'faction'> }

/** La réponse à un grief : le profil (`profil`) et le libellé (`label`) de la compagnie que lève sa puissance lésée.
 *  MyEdO/game#6501 */
export interface ReponseAuGrief { profil: IdDeProfil; label: string }

/** Un prétendant à la colonie d'un joueur qui n'en tient plus le siège : la faction rivale, le profil et le libellé de la
 *  compagnie qu'elle lève (`leverLesPretendants`). MyEdO/game#7026 */
export interface Pretendant { faction: Id<'faction'>; profil: IdDeProfil; label: string }

/** La bande des déserteurs : la faction qui les recueille, le profil et le libellé de la bande qu'ils forment, et les factions dont les soldats désertent (`de`).
 *  AA 09 l.11 ; MyEdO/game#7713 */
export interface BandeDeDeserteurs { faction: Id<'faction'>; profil: IdDeProfil; label: string; de: readonly Id<'faction'>[] }

/** Un choix de politique : sa valeur de l'état, quand il se prend (`siMenacee`, un hostile à l'un des lieux de la faction ou en marche vers
 *  lui ; `when`), s'il se prend dès qu'il le peut sans attendre le mois (`urgent`), et les buts qu'il donne aux profils de la faction (`buts` ; un profil qu'il ne nomme pas garde les siens) ; `conduite`, ce que ses compagnies
 *  visent d'abord, comme par un objectif (`Conduite`). MyEdO/game#8011 ; MyEdO/game#8124 */
export interface ChoixDePolitique { valeur: string; urgent?: true; siMenacee?: true; when?: Condition; buts?: Readonly<Partial<Record<IdDeProfil, ButsDuProfil>>>; conduite?: Conduite }

/** La politique d'une faction : ses choix dans leur ordre de préférence, le dernier toujours recevable ; un état de campagne la garde (`etatDePolitique`). MyEdO/game#8011 */
export type PolitiqueDeFaction = readonly ChoixDePolitique[];

/** Ce que le jeu déclare du tour : sa durée, en minutes ou en semaines du calendrier (`dureeDuTour`), l'id de la
 *  rencontre, à ancre `adversaire`, que porte la scène de chaque lieu de la carte (`MapPlace.scene`) ; l'assaut d'un lieu
 *  clos a les siennes (`MapPlace.assaut`, `rencontreDAssaut`, MyEdO/game#7566) ; la levée de
 *  chaque faction qui en a une (`levees`, MyEdO/game#5959) et la réponse que lève la puissance lésée par un grief, par
 *  activité de poursuite (`reponses`, MyEdO/game#6501), et l'équipe qu'envoie le repaire d'un héros, par sorte (`equipes`,
 *  `noyau/equipes.ts`, MyEdO/game#7728), la bande que forment les déserteurs (`deserteurs`, MyEdO/game#7713), et les rivaux qui viennent prendre la colonie déchue d'un joueur, dans leur ordre de préférence (`pretendants`, MyEdO/game#7026). Une rencontre en chemin se joue au combat de sa
 *  route (`MapRoute.ambush`, `plateauDeLaRencontre`). `rencontres` : une rencontre aux dés du monde
 *  (`rencontreAuxDesDuMonde`) se joue en combat (`jouees`) ou se résume sans combat (`resumees`, `resumerLaRencontre`).
 *  MyEdO/game#7010. `victoire` : les PX que vaut une rencontre gagnée aux membres vivants du camp vainqueur, par paliers de
 *  `rapport` croissant, le premier à 0 (`palierDeVictoire`) ; absent, aucun. MyEdO/game#7430. `combat` : les PX de chaque
 *  chef adverse mis hors de combat (`payerLeCombat`) ; absent, aucun. MyEdO/game#5204. `survie` : les PX que chaque tour vaut à une bande de joueur, battue ou non, ses morts
 *  exceptés (`payerLaSurvie`), celles de l'IA recevant ceux de leur profil (`toursDesCompagnies`) ; `prise` : ceux d'un lieu pris (`passerAuPreneur`) ; absents, aucun. MyEdO/game#5215. `oubli` : le délai, en
 *  jours ou en semaines du calendrier, au bout duquel une compagnie de l'IA qui ne tient rien sort de l'état
 *  (`dissoudreLesCompagnies`) ; absent, aucune n'en sort. MyEdO/game#7022. `fouille` : le site d'un lieu ne
 *  se fouille qu'après une bataille à ce lieu, chacun de ses camps y ayant une fouille neuve (`ouvrirLaFouille`), au
 *  modificateur du dé `vainqueur` pour le vainqueur (Lustria 84 l.11), une trouvaille valant à la bande les PX `trouvaille` ; absent, il se fouille en tout temps. MyEdO/game#5274. `scenarios` : les scénarios de bataille du
 *  jeu, tirés à chaque rencontre `jouees` (`scenarioDeLaRencontre`) et ignorés aux rencontres `resumees`, qui se jugent
 *  sans plateau ; absent, chaque rencontre garde l'objectif de sa scène. MyEdO/game#5215. `giteEtCouvert` : chaque compagnie paie de sa
 *  bourse, chaque jour que ses sacs ne tiennent pas (`joursSurLesSacs`), ceux de ses membres que rien ne loge (`CouvertDuJour`, `Combatant.gitePaye`) ; absent, ils mangent leur sac et campent. LDB 57 l.36.
 *  `trajets` : `locaux`, la carte tient dans la région de ses mercenaires, aucun ne quitte sa compagnie en route (`sedentairesParmi`). AA 74 l.197.
 *  `rendLaMain` : le tour s'arrête où le groupe arrive, avant sa fin, et lui rend la main (`TourDeCampagne.mainRendue`). MyEdO/game#7827.
 *  `croisement` : à la clôture, les bandes hostiles d'un même lieu choisissent de se battre ou non, celles de l'IA au tempérament du
 *  caractère de leur chef (`noyau/croisement.ts`) ; absent, elles se battent. `vue` : `voisins`, une bande ne voit des autres que
 *  celles de son lieu et des lieux qu'une route y joint, `sur-place`, celles de son lieu seul, les bandes de l'IA les voyant toutes (`noyau/vueDesBandes.ts`) ; absent, toutes. `eclaireurs`, sous `vue` : une bande envoie un membre par tour à un lieu qu'elle ne voit pas (`lieuxAEclairer`, `noyau/eclaireurs.ts`) ; absent, aucune.
 *  `pistage`, sous `vue` : une bande en suit une autre par son ordre (`noyau/pistage.ts`) ; absent, aucune. `lieutenants` : le chef d'une bande nomme des lieutenants (`noyau/lieutenants.ts`) ; absent, aucun.
 *  `repit` : pendant les `tours` premiers tours, nulle bande de l'IA ne va où un joueur se tient ou règne, ni ne l'attaque (`enRepit`) ; absent, aucun. MyEdO/game#5215.
 *  `planDOffice` : à la clôture de la semaine, les membres réglés ainsi dépensent leurs PX selon leur plan (`noyau/progressionDOffice.ts`) ; absent, nul ne le fait.
 *  `sansLouage` : la bande d'un joueur ne part à gages avec nulle autre (`noyau/compagnieRejointe.ts`) ; absent, elle le peut. `sansEvenements` : l'intermède ne tire
 *  aucun Événement (`noyau/interlude/`) ; absent, il en tire. `entretienDOffice` : l'entretien quotidien se joue sans fenêtre, dit au journal (`openSequence`) ; `desDuMondeDOffice` : un dé qui n'est à aucun personnage tombe sans fenêtre (`deDuMondeDOffice`), et en bataille toute table ou tout dé nu (`deNuDOffice`) ;
 *  absent, chaque Test d'un héros tenu s'ouvre. `depuisLeCamp` : chaque bande vit à son camp (`Compagnie.camp`), en sort au plus une fois par tour, pour un lieu à
 *  sa portée, et y rentre à la clôture (`noyau/camps.ts`) ; absent, elle reste où elle marche. MyEdO/game#7875. `secours` : ce que les gens de chaque lieu font pour le groupe dont plus personne ne tient debout, et ce qui
 *  se fait à tout autre (`ailleurs`, `noyau/secours.ts`) ; absent, nul ne vient. MyEdO/game#7967
 *  `succession` : la bande d'un joueur seul anéantie, un autre héros prend sa suite dans le même monde (`noyau/suiteDeLaPartie.ts`) ; absent, la partie finit. MyEdO/game#7026
 *  `compagniesAuPlus` : les compagnies pilotées que le jeu compte au plus ; au complet, une levée, une réponse, une équipe ou une bande attend (`compagniesAuComplet`) ; absent, sans borne. MyEdO/game#8005
 *  `politiques` : ce que chaque faction poursuit de mois en mois (`noyau/politiques.ts`) ; absente, une faction garde les buts de ses profils. MyEdO/game#8011 */
export interface ReglageDuTour {
  duree: number | { semaines: number };
  rencontre: string;
  compagniesAuPlus?: number;
  politiques?: Partial<Record<Id<'faction'>, PolitiqueDeFaction>>;
  levees?: Partial<Record<Id<'faction'>, LeveeDeFaction>>;
  reponses?: Partial<Record<Id<'activity'>, ReponseAuGrief>>;
  equipes?: Partial<Record<Id<'serviceDeLieu'>, EquipeDeRepaire>>;
  deserteurs?: BandeDeDeserteurs;
  pretendants?: readonly Pretendant[];
  rencontres: 'jouees' | 'resumees';
  victoire?: readonly { rapport: number; px: TermeDeBareme }[];
  combat?: { antagoniste: TermeDeBareme };
  survie?: TermeDeBareme;
  prise?: TermeDeBareme;
  oubli?: DureeEnJours;
  fouille?: { vainqueur: number; trouvaille?: TermeDeBareme };
  scenarios?: readonly ScenarioDeBataille[];
  giteEtCouvert?: 'payes';
  trajets?: 'locaux';
  rendLaMain?: true;
  croisement?: TemperamentsAuCroisement;
  vue?: 'voisins' | 'sur-place';
  eclaireurs?: true;
  pistage?: true;
  lieutenants?: ReglageDesLieutenants;
  repit?: { readonly tours: number };
  planDOffice?: true;
  sansLouage?: true;
  sansEvenements?: true;
  entretienDOffice?: true;
  desDuMondeDOffice?: true;
  depuisLeCamp?: true;
  succession?: true;
  secours?: { readonly lieux: readonly { readonly lieu: IdDeLieu; readonly flow: Flow }[]; readonly ailleurs: Flow };
}
