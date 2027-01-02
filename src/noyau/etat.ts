import type { CreationEnCours, LeveeEnCours } from './creation/creationEnCours';
import type { DocumentRemis } from './campagne';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { PlayerText } from '../i18n/playerText';
import type { Abattu } from '../engine/abattus';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { CauseDuDeces, Combatant, ItemInstance } from '../engine/types';
import type { Cadence } from '../engine/cadence';
import type { Money } from '../engine/money';
import type { Sexe } from '../data/schemas/grammaire/valeurs/apparence';
import type { Dir8 } from '../geometry/dir8';
import type { LocalIntent } from './localIntent';
import type { IdDeCompagnie, IdDeHeros, IdDeMembre, IdDeProfil, IdDIntention } from './designations';
import type { ProfilsDeCompagnie } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { Approche } from './approches';
import type { MotifDeLIA, ReglageDuTour, TourDeCampagne } from './tourDeCampagne/etat';
import type { RefusIHM } from './refusVisible';
import type { IdParticipantDeCampagne, ParticipantDeCampagne } from './participantsDeCampagne';
import type { EtatDeSequence } from './sequenceContract';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { PartDeZone } from './monde/zones';
import type { InterludeState, BankDeposit, PeriodeEntreDeuxAventures } from './interlude/etat';
import type { Favor } from '../engine/favor';
import type { VieDeChef } from '../engine/vieDeChef';
import type { MassBattleState } from './chocDeBataille';
import type { SceneMutation } from './monde/sceneInstance';
import type { ClueState } from './monde/clues';
import type { ActorAim } from './combatLog';
import type { EntreeDuJournal, FaitDuTour } from '../engine/journal';
import type { CorpsDuNavire } from '../engine/corpsDuNavire';
import type { Possession, TitreDuNavire } from '../engine/possession';
import type { MerchantState, MerchantStocks } from './etalDuMarchand';
import type { ModificateurDuMarcheDIntermede } from './opsDIntermede';
import type { PendingShoreLeave } from './voyageEnMer/escale';
import type * as tavernFlow from './tavernFlow';
import type { PendingVictory, ScheduledEffect } from './pendings/echeances';
import type { PendingLoot } from './pendings/butin';
import type { PendingSiegeAim, PendingZoneADeplacer, PendingCleave, PendingDualStrike } from './pendings/attaque';
import type { PendingDesignationHeros } from './pendings/testEtendu';
import type { ExpositionDUnLie } from './pendings/critique';
import type { PendingCascade } from './pendings/cascade';
import type { EtatDialogue, CommandeDOuvrage } from './pendings/dialogue';
import type { SauvegardeSuite } from './pendings/coup';
import type { Suite } from './pendings/cloture';
import type { EffetDuCoup } from './pendings/suiteDuCoup';
import type { MedicState } from './acteDeSoin';
import type { PendingRest } from './chambresDuRepos';
import type { PendingCouncil } from './conseilDeBord';
import type { Scene } from './monde/scene';
import type { SceneDeLaPartie } from './monde/sceneDeLaPartie';
import type { DialogueTurn } from './monde/dialogueHistory';
import type { Pt } from './monde/path';
import type { NarratifBlock, OuvertureBlock } from '../data/schemas/defs-scenes/narratif';
import type { ChapitreDepuis, ChapterRecap } from './chapitreRecap';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { EtatDeContagion } from './expositionAMaladie';
import type { SiteOuvert, SiteConnu } from './sites';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { PosteDuLieu } from '../engine/effectifs';
import type { BattleState, CritiqueSuspendu, Objective, PorteurDObjectif } from './etatDeBataille';
import type {
  BandeVue,
  CaptifARegler,
  ChantierDuLieu,
  ChefDePoste,
  ContenuDuProjet,
  Detenu,
  EtatDeVille,
  FicheDePnjGardee,
  HorsDuMonde,
  LotDePrisonniers,
  MembreDeLaReserve,
} from './etatDesCompagnies';

/** Source unique des écrans valides — `Ecran` en dérive (`typeof SCREENS[number]`) : un id absent
 *  ici échoue à la garde DEV `__wfrp.screen` au lieu de router silencieusement
 *  vers un écran blanc (#211). */
export const SCREENS = ['menu', 'party', 'creator', 'campaign', 'editor', 'test', 'interlude', 'coop', 'compendium', 'massBattle', 'gallery', 'webglSpike'] as const;
export type Ecran = typeof SCREENS[number];

/** La série d'attaques subies hors bataille (`EtatDeJeu.serieSubie`). `apresSuite` : la suite que le dé `nombre` faisait
 *  attendre (#1508), remise par son applier et jouée à la sortie unique de la série (`fermerLaSerieSubie`). L'hôte de
 *  la cible : le groupe, qui la rend telle qu'`avant` la rencontre (`sortieDeRencontre`), ou la série, qui héberge le
 *  `membre` de l'équipage tiré à son `poste` (`MembreDuBord`). MDG 79 l.65, l.69 */
export type SerieSubie = { assaillant: Combatant; cibleId: string; restantes: number; apresSuite?: Suite }
  & ({ avant: Combatant; membre?: never } | { membre: MembreDuBord; avant?: never });

/** Le poste d'un inscrit : son rôle, le registre qui l'y compte, le terme de son service sans solde (`jusqua`), et ce qu'il
 *  reste de Blessures à un blessé. MDG 77 l.11-20 ; MDG 79 l.81 ; LDB 18 l.292-294 */
export interface PosteDInscrit extends Omit<import('../engine/crewMorale').CrewHireATerme, 'count' | 'blessures'> { registre: RegistreDuBord; blessure?: number }
/** Ce qu'est un membre du bord sans fiche : un inscrit à son poste, ou un homme de la troupe du groupe. MyEdO/game#7672 */
export type PosteDuBord = PosteDInscrit | { homme: import('../engine/effectifs').HommeDuLieu };

/** Un membre de l'équipage que la série d'attaques subies héberge : son combattant, au profil de son rôle, et son poste. */
export interface MembreDuBord { combattant: Combatant; poste: PosteDuBord }

/** Celui de `pile` que l'on suit : l'épinglé, sinon le dernier posé, un objectif en retrait seulement faute d'un autre. MyEdO/game#7898 */
export const objectifEnTete = <O extends Objective>(pile: readonly O[]): O | undefined =>
  pile.find((o) => o.epingle) ?? pile.filter((o) => !o.enRetrait).pop() ?? pile[pile.length - 1];

/** DOCUMENT SOURCE de la partie en cours (#766) — snapshot AUTO-SUFFISANT du paquet de campagne chargé
 *  par `chargerLeProjet` (scènes + carte + narratif + scène d'entrée). Embarqué au save (via `stateFields`)
 *  pour que le chargement RÉ-ENREGISTRE toutes les scènes (`registerScene`) et RE-DÉRIVE `campaignNarratif`
 *  — sans lui, une save reloadée ne connaîtrait que la scène courante et les transitions vers les
 *  AUTRES scènes du paquet échoueraient en silence. `null` = aucun paquet chargé (partie posée par
 *  `lancerLaScene` seule). */
export interface CampaignDoc {
  scenes: Scene[];
  worldMap?: import('./worldMap').WorldMap | null;
  narratif: NarratifBlock;
  startSceneId: string;
  /** Identité du document de projet chargé : l'`id` du `ProjectDoc` PARSÉ, jamais la clé d'une entrée
   *  de bibliothèque (#2206). `null` = scénario de test, sans document de projet. */
  projet: { id: string } | null;
}

/** Ce que LANCE `chargerLeProjet` : les scènes du paquet, sa scène d'entrée, sa carte, son narratif et
 *  l'identité de son document (`CampaignDoc.projet`, OBLIGATOIRE : `null` déclare un scénario). */
export interface PaquetALancer {
  scenes: Scene[];
  entryId: string;
  worldMap?: import('./worldMap').WorldMap | null;
  narratif?: NarratifBlock;
  projet: CampaignDoc['projet'];
}

/** Déplacement-puis-interaction : le décor visé, l'offre NOMMÉE qu'on lui destine (absente quand
 *  le décor en porte plusieurs — sa pastille les sert à l'arrivée) et la case où la marche se termine.
 *  UN type, lu par l'état comme par son poseur : les deux ne peuvent plus diverger. */
export type PendingInteract = { id: string; actionId?: string; at: Pt };

/** Les registres de l'équipage par rôle : les salariés (`crew`), puis les recueillis sans solde. MDG 77 l.11-20 ; MDG 79 l.176 */
export const REGISTRES_DU_BORD = ['crew', 'recueillisSansSolde'] as const satisfies readonly (keyof CampaignVessel)[];
export type RegistreDuBord = (typeof REGISTRES_DU_BORD)[number];

/** Navire que le groupe possède/commande en campagne — survit aux jours et aux combats (≠ la coque
 *  transitoire d'un combat). */
export interface CampaignVessel extends CorpsDuNavire {
  /** Identité de l'instance, distincte de la fiche de véhicule : l'id de sa coque et de son porteur de cargaison. I1 (#6869) */
  uid: string;
  /** #230 — Nom d'instance authoré. Sans nom, l'affichage reprend le libellé du type. */
  label?: string;
  /** Cargaison en cale (commerce maritime, MDG 81) — perdue avec le navire (abandon/capture). */
  cargo?: import('../engine/cargo').CargoLot[];
  /** Lieu de la carte où stationne la coque, posé à l'accostage et levé à l'appareillage.
   *  MDG 79 l.50 ; MSRC 30 l.5-7 */
  escale?: IdDeLieu;
  /** Ce que le registre tient du navire et que son voyage n'écrit pas, qui lui revient quand il désarme (`desarme`) ; absent :
   *  le récit l'a confié au groupe. MyEdO/game#7899 */
  titre?: TitreDuNavire;
}

/** État réseau SÉRIALISABLE (dans l'état du jeu). `ownership` : heroId → siège (0 = hôte).
 *  `slots` : siège attribué à chaque emplacement de l'écran d'équipe, par rang (`emplacementsDuGroupe`, l’hôte par défaut).
 *  `rangs` : heroId → emplacement qu'il occupe, lu par `emplacementsDuGroupe` (`sieges.ts`). */
export interface NetState {
  mode: 'local' | 'hote' | 'invite';
  mySeat: number;
  /** Code de room à 6 caractères (affiché/copiable par l'hôte, voyage dans les snapshots). */
  roomCode: string | null;
  seatNames: Record<number, string>;
  participantParSiege: Partial<Record<number, IdParticipantDeCampagne>>;
  /** Vue HÔTE : sièges en cours de reconnexion (absent = connecté). */
  presence: Record<number, 'present' | 'absent'>;
  /** Vue INVITÉ : sa propre connexion (préservée à l'application des snapshots). */
  connection: 'connecte' | 'reconnexion';
  /** Vue INVITÉ : l'hôte est-il momentanément déconnecté ? */
  hoteAbsent: boolean;
  ownership: Record<string, number>;
  slots: number[];
  rangs: Record<string, number>;
  /** Rôle MJ (bac-à-sable) : le siège qui conduit TOUT le camp ennemi + les jets du monde, sur toutes les
   *  rencontres. `undefined` = IA (défaut, solo ET coop). UNIQUE (zéro ou un siège). Sérialisable (voyage
   *  dans les snapshots coop). Cf. `pilotedByHuman`/`aiDriven`/`controlsCombatant` (netOwnership). */
  gmSeat?: number;
}
export const initialNet = (): NetState => ({
  mode: 'local', mySeat: 0, roomCode: null, seatNames: {}, participantParSiege: {}, presence: {},
  connection: 'connecte', hoteAbsent: false, ownership: {}, slots: [], rangs: {},
});

/** Les postes d'un lieu tels que la partie les a changés : leurs chefs (absent à un poste : celui de la carte), les hommes morts
 *  au service du lieu, encore à remplacer (`remplacerLesMorts`), ses travaux de défense par id (`mass-battle.json`), les jauges
 *  que tiennent ses habitants mécontents (`noyau/humeurDesLieux.ts`), ses prisonniers en nombre, et ses vivres, absents : pleins et libres. MyEdO/game#7672 ; MyEdO/game#7708 */
export interface EtatDesPostes {
  readonly chefs?: Readonly<Partial<Record<PosteDuLieu, ChefDePoste>>>;
  readonly manquants?: EffectifDuLieu;
  readonly travaux?: Readonly<Record<string, ChantierDuLieu>>;
  readonly jauges?: import('../engine/jauges').JaugesPortees;
  readonly prisonniers?: readonly LotDePrisonniers[];
  readonly vivres?: import('../engine/siegeDUnePlace').VivresDUnePlace;
  /** Absent : sa garnison est payée entière (`noyau/regieDesLieux.ts`), comme `Compagnie.solde`. ADE II 27 l.42 ; MyEdO/game#6075 */
  readonly solde?: Compagnie['solde'];
  /** La construction qui s'y bâtit, et ses jours de chantier restants (`noyau/chantierDuLieu.ts`). MyEdO/game#6075 */
  readonly chantier?: { readonly sorte: Id<'serviceDeLieu'>; readonly jours: number };
  /** L'ordre de grandeur de ses hommes en armes que tout le monde répète, et le jour où on l'a compté (`noyau/renseignement.ts`). MyEdO/game#7710 */
  readonly notoire?: { readonly ordre: number; readonly jour: number };
  /** Les compagnies qui ont un complice parmi ses hommes (`noyau/approches.ts`). MyEdO/game#7710 */
  readonly complices?: readonly IdDeCompagnie[];
  /** Les réfugiés que sa milice compte, par lieu d'origine, et la minute où il a renvoyé les derniers (`noyau/refugies.ts`). MyEdO/game#7713 */
  readonly refugies?: { readonly origines: Readonly<Partial<Record<IdDeLieu, EffectifDuLieu>>>; readonly renvoi?: number };
}

/** Une compagnie : son nom, sa réserve, ses membres hors du groupe engagé, le lieu de la carte où elle se tient
 *  (`null` en route ou hors carte) et la faction dont ses membres sont membres. MyEdO/game#5251 ; MyEdO/game#5474 */
export interface Compagnie {
  readonly id: IdDeCompagnie;
  readonly label: string;
  readonly reserve: readonly MembreDeLaReserve[];
  readonly position: RefDeLieu | null;
  /** Absente : aucune faction. Posée par l'op `changerDeFaction` qui désigne la compagnie (`noyau/tenueFlow.ts`) ; lue
   *  par `factionDuMembre` (`noyau/compagnies.ts`) et `factionsPresentes`. Plan `docs/plans/2026-12-01-lieu-unique.md`
   *  § 3.4 ; MyEdO/game#5753 */
  readonly faction?: Id<'faction'>;
  /** La richesse de départ (`EtatDeJeu.richesseDeDepartDeCompagnie`) n'est plus due à la compagnie : versée à sa première
   *  recrue, ou la compagnie levée sans elle (`creerLaCompagnie`). MyEdO/game#5202 ; MyEdO/game#5236 */
  readonly richesseVersee?: true;
  /** Absent : aucun pilotage. Le profil que la compagnie suit (`EtatDeJeu.profilsDeCompagnie`) et le moment de jeu de son
   *  dernier tour, posés par `creerLaCompagnie` ; son motif gardé (`motif`), absent tant que l'IA n'en a donné aucun,
   *  posé et retiré par l'ordre de l'IA au tour de campagne (`donnerLesOrdresDeLIA`), lu par `ordreDeLIA` ; son expédition
   *  en cours (`expedition`) : le lieu du site qu'elle explore, le rang de son fait `expedition-partie`
   *  (`EtatDeJeu.faitsDuTour`), et `visitee` une fois sa visite finie, posée à son départ (`revelerEtPartir`), marquée par la
   *  visite (`visiterLeSite`), retirée à sa rentrée (`arriverALaMinute`) ou à sa dissolution ; le grief qui l'a levée
   *  (`grief`) : l'uid de l'objet (`objet`) et son foyer, le lieu de sa levée (`site`), posé par sa levée
   *  (`leverLesReponses`), jamais retiré ; le lieu qu'elle vient prendre et son foyer (`pretention`), posés par sa levée (`leverLesPretendants`), jamais retirés ; la minute de jeu depuis laquelle elle ne tient rien
   *  (`libreDepuis`), posée à la clôture du tour qui la trouve sans tenue, retirée à celle qui la trouve tenant
   *  (`daterLesCompagniesLibres`) ; le repaire d'un héros dont elle est une équipe, et le poste d'où viennent ses hommes
   *  (`equipe`), posés par sa levée (`noyau/equipes.ts`), jamais retirés. MyEdO/game#7728, MyEdO/game#5214, MyEdO/game#7013, MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7022,
   *  MyEdO/game#7224 */
  readonly pilotage?: { profil: IdDeProfil; dernierTour: number; motif?: MotifDeLIA; expedition?: { site: IdDeLieu; fait: number; visitee?: true }; grief?: { objet: string; site: IdDeLieu }; pretention?: { lieu: IdDeLieu; site: IdDeLieu }; libreDepuis?: number; equipe?: RefDeLieu & { poste: string } };
  /** Absent : la compagnie ne travaille pas. `semaine` : la première semaine complète au travail non encore payée de ses
   *  Revenus (`semaineCourante`), posée par `seMettreAuTravail`, avancée par la paie (`payerLeTravail`) ; `depuis` : la
   *  première semaine de travail de chaque membre, fixe, posée par `seMettreAuTravail`. Retiré par `quitterLeTravail`.
   *  LDB 08 l.105-112 ; MyEdO/game#5906, MyEdO/game#7147, MyEdO/game#7129 */
  readonly travail?: { semaine: number; depuis: Record<IdDeMembre, number> };
  /** Absent : aucune vente à cours. Les exemplaires que la compagnie a vendus la semaine `semaine` (`semaineCourante`), par
   *  marché (`TrappingData.valeurDeRevente`), périmés à la suivante ; posés par la vente (`vendreLeLot`), lus par
   *  `partDuCours`. MyEdO/game#5215 */
  readonly ventes?: { readonly semaine: number; readonly nombres: Readonly<Record<string, number>> };
  /** Absent : la compagnie n'a rien au coffre de son camp. Les exemplaires de chaque objet qu'elle y garde sans que nul des siens les
   *  porte, posés et retirés par `changerLeCoffre` (`noyau/coffre.ts`). MyEdO/game#5215 */
  readonly coffre?: Readonly<Partial<Record<Id<'trapping'>, number>>>;
  /** Absent : la compagnie n'est pas vaincue à sa position. Posé par l'après d'une rencontre de lieu à son camp vaincu
   *  qui garde un membre vivant (`apresLaRencontreDeLieu`), lu par `enLice` et `ordreDeLIA`, retiré par `avecLaPosition` : son
   *  départ. MyEdO/game#6081 */
  readonly vaincue?: true;
  /** Absent : la compagnie se montre. Cachée au lieu de sa position : hors de lice (`enLice`), elle y tient, et nul autre ne
   *  l'y voit ; posé par sa levée (`LeveeDeFaction.cachee`), retiré par qui la débusque (`noyau/chasse.ts`) ou par
   *  `avecLaPosition`. DSLF 104 l.7 ; MyEdO/game#7467 */
  readonly cachee?: true;
  /** Absent : aucun lieu perdu. Les lieux qu'elle tenait en personne et qu'on lui a pris de force (`passerAuPreneur`), qu'elle peut reprendre en son nom
   *  (`preneurDuLieu`) ; chacun en sort quand il change encore de tenant (`apresLeChangement`). MyEdO/game#7026 */
  readonly lieuxPerdus?: readonly IdDeLieu[];
  /** Absent : les travaux de son lieu n'ont rappelé personne. Les hommes qu'une garde a tirés de chaque travail (`mettreSurPied`), et qui y retournent
   *  avec elle (`rendreLaGarde`). MyEdO/game#7026 */
  readonly travaux?: Readonly<Record<string, EffectifDuLieu>>;
  /** Absent : la compagnie n'assiège pas la place de sa position. La minute où elle a mis le siège : posée à son entrée ou à la clôture du tour
   * , retirée par `avecLaPosition` ou à la clôture qui ne la trouve plus devant une garde à combattre. AA 21 l.261 ; MyEdO/game#7708 */
  readonly assiege?: number;
  /** Absent : aucune place approchée. La minute de sa dernière tentative de repérer ou d'infiltrer chaque lieu (`noyau/approches.ts`). ADE II 28 l.11 ;
   *  MyEdO/game#7710 */
  readonly approches?: Readonly<Partial<Record<IdDeLieu, Readonly<Partial<Record<Approche, number>>>>>>;
  /** Absent : la compagnie ne se loue pas. Elle s'est dite prête à partir à gages au lieu de sa position, et les compagnies de
   *  l'IA qui y cherchent un de ses héros le lui proposent (`AfficheDeRecrutement.propose`) ; retiré par `avecLaPosition`.
   *  MyEdO/game#7781 */
  readonly disponible?: true;
  /** Absent : aucune région vue. Les maladies que faisait éprouver à l'arrivée la dernière région où elle s'est tenue
   *  (`maladiesALArrivee`) : relevées et comparées par `noyau/maladiesDeRegion.ts`, levées au lancement d'une partie. Lustria 79 l.111,
   *  l.126 ; MyEdO/game#7441 */
  readonly maladiesDeLaRegion?: readonly Id<'maladie'>[];
  /** Absent : aucun homme en nombre. Les hommes de la compagnie qui n'ont pas de fiche, comptés comme ceux d'un lieu
   *  (`MapPlace.effectif`) : ils la mettent en lice (`enLice`) et se battent en Puissance (`resumerLaRencontre`).
   *  MyEdO/game#7672 */
  readonly effectif?: EffectifDuLieu;
  /** Absent : aucun chef connu. La vie du chef de la compagnie que mène l'ordinateur, son premier membre vivant, d'id `membre` (`noyau/viesDesChefs.ts`).
   *  MyEdO/game#7711 */
  readonly chef?: { readonly membre: string; readonly vie: VieDeChef };
  /** Absent : une bande. Les hommes d'un lieu, mis sur pied le temps d'une rencontre (`mettreSurPied`), que son issue lui rend
   *  (`rendreLaGarde`), ou, sans `position`, les assaillants d'une route (`noyau/tourDeCampagne/assaillants.ts`). MyEdO/game#7672 */
  readonly garde?: true;
  /** La compagnie de la partie qui tient en personne le lieu de cette garde (`gardeDuLieu`), ou qui emploie cette compagnie franche (`franche`).
   *  MyEdO/game#7712 ; MyEdO/game#7860 */
  readonly sert?: string;
  /** Absent : elle n'est pas à louer. Une compagnie franche (`noyau/franches.ts`) : son `capitaine`, un de ses membres, absent tant que nul ne la mène ;
   *  la minute où son contrat, ou sa liberté, a commencé (`depuis`), et celle où son contrat finit (`jusqua`, absente : elle est libre) ; celle où le groupe
   *  l'a rejointe (`rejointe`), et celle où son capitaine, mort ou pris, a manqué (`sansCapitaine`). Son employeur est sa faction, ou la compagnie qu'elle `sert`.
   *  AA 21 l.5 ; MyEdO/game#7860 */
  readonly franche?: { readonly capitaine?: string; readonly depuis: number; readonly jusqua?: number; readonly rejointe?: number; readonly sansCapitaine?: number };
  /** Absent : la solde des hommes en nombre est payée entière. `demie` : la compagnie n'en paie que la moitié
   *  (`fixerLaSolde`) ; `impayee` : les jours qu'elle ne leur a pas payés, et le dernier jour où leur commandant les retient
   *  (`solderLesTroupes`, `noyau/soldeDesTroupes.ts`). ADE II 27 l.41-42 ; MyEdO/game#7672 */
  readonly solde?: { readonly demie?: true; readonly impayee?: { readonly jours: number; readonly tenueJusquA?: number } };
  /** Absent : aucun drapeau, et toujours sur la compagnie du groupe, dont les drapeaux sont ceux de la partie
   *  (`EtatDeJeu.flags`). Posés par l'Effet `setFlag` d'un porteur de la compagnie, lus par `conditionCtxDe`.
   *  MyEdO/game#7012 */
  readonly flags?: Record<string, boolean>;
  /** Absent : une compagnie comme une autre. Les candidats que l'offre d'un lieu présente au groupe, posés par
   *  `offrirDesRecrues` : personne ne les mène (`compagnieTenante`), le groupe les engage à gages, et ils quittent la
   *  partie à la résolution du tour (`renvoyerLesCandidats`). MyEdO/game#5215 */
  readonly candidats?: true;
  /** Le profil dont viennent ces candidats quand il a ses places (`ProfilDeCompagnie.places`) : son offre se complète à chaque départ (`completerLOffre`,
   *  `noyau/offreDeRecrues.ts`) ; absent : chacun n'est offert qu'une fois. MyEdO/game#5215 */
  readonly offre?: IdDeProfil;
  /** Le participant de la campagne qui tient la compagnie (`participantsDeCampagne`), posé par `attribuerLaCompagnie` ;
   *  son siège se lit par `siegeDeLaCompagnie`. Absent : elle est au participant local, au siège du monde.
   *  MyEdO/game#6355 */
  readonly participant?: IdParticipantDeCampagne;
  /** Absent : `epargneDuGroupe`. L'argent, en sous de cuivre, que la compagnie garde au cas où quand elle s'équipe pour la
   *  route, réglé à la fenêtre du départ. MyEdO/game#5602 */
  readonly epargne?: number;
  /** Absent : aucun trajet fini. Les routes que la compagnie a finies et dont l'entretien n'avait pas jugé le jour à la
   *  dernière arrivée : le jour de leur dernière minute, et, au tour de campagne, ses heures à pied de ce jour
   *  (`heuresDuJour`) ; hors tour, celles du groupe sont à `EtatDeJeu.travelDayHours`. Posées à l'arrivée par `avecLaRouteFinie`, lues par `nourrisDuJour`. LDB 10 l.860 */
  readonly routesFinies?: readonly { readonly route: string; readonly jour: number; readonly heures?: number }[];
  /** Absent : aucun billet en main. Le billet payé dont il reste des tronçons, consommé au départ de chacun, sans débit
   *  (`prendreLePassage`, `noyau/billetFlow.ts`). EDO 09 l.65 ; MyEdO/game#6406 */
  readonly billet?: import('./billetFlow').BilletEnMain;
  /** Absent : aucun billet marchandé. L'issue du Marchandage de chaque billet, par `cleDeBillet` : un Test par billet.
   *  EDO 09 l.65 ; MyEdO/game#6406 */
  readonly marchandagesDeBillet?: Readonly<Record<string, import('../engine/bargain').BargainOutcome>>;
  /** Absente : celle d'une partie neuve, et toujours sur la compagnie du groupe, dont la mémoire est celle de la partie. Reprise
   *  à sa sortie du groupe comme ses drapeaux (`flags`). MyEdO/game#5325 */
  readonly memoire?: MemoireDeCompagnie;
  /** Absente : la compagnie est au monde. Sa bande est chez son joueur (`envoyerLaBande`) : le premier id qu'elle y forge
   *  (`reserverDesIds`), qui distingue ce départ de tout autre. Retirée à son retour (`rendreLaBande`) ou à la résolution du
   *  tour. MyEdO/game#5325 */
  readonly sortie?: number;
  /** Absent : la compagnie n'a vécu aucun jour hors du monde. La minute où sa partie s'est arrêtée chez son joueur, le dernier
   *  jour et la dernière aube que l'entretien lui y a comptés, posés à son retour (`rendreLaBande`) : ni les Rounds écoulés
   *  (`jouerLEntretienDesRoundsEcoules`) ni l'entretien du monde (`runDailyUpkeep`) ne les lui recomptent.
   *  MyEdO/game#5325 */
  readonly vecu?: { readonly minute: number; readonly jour: number; readonly aube: number };
  /** Absent : rien. Ce que la compagnie a décidé de captifs dont les leurs, le gardien ou le lieu se jouent hors de sa partie
   *  (`seJoueAilleurs`), réglé au monde au départ du tour (`reglerLesCaptifs`). MyEdO/game#5325 */
  readonly captifsARegler?: readonly CaptifARegler[];
  /** Absent : rien vu, et toujours sans `ReglageDuTour.vue`. Ce que la compagnie se rappelle de chaque autre, par id, la dernière
   *  fois qu'elle l'a vue ou que son éclaireur en a fait rapport ; écrit par `noyau/vueDesBandes.ts` (`bandesVuesNotees`, `avecLeRapport`). MyEdO/game#7875 */
  readonly aVu?: Readonly<Record<IdDeCompagnie, BandeVue>>;
  /** Absent : aucun éclaireur au loin. Le membre `membre` parti au lieu `lieu` jusqu'à la clôture du tour (`noyau/eclaireurs.ts`) :
   *  il n'est pas des membres debout (`membresDebout`). ADE II 28 l.46 ; MyEdO/game#7875 */
  readonly eclaireur?: { readonly membre: string; readonly lieu: IdDeLieu };
  /** Absent : aucun camp encore, celui de sa position (`campDe`), et toujours sans `ReglageDuTour.depuisLeCamp`. Le lieu où la compagnie vit, d'où
   *  elle sort et où elle rentre à la clôture du tour ; seul écrivain, le tour (`noyau/tourDeCampagne/etat.ts`). MyEdO/game#7875 */
  readonly camp?: IdDeLieu;
  /** Absent : aucun lieutenant, et toujours sans `ReglageDuTour.lieutenants`. Les ids de ses lieutenants, dans l'ordre où elle les a
   *  nommés, celui où ils succèdent à son chef (`noyau/lieutenants.ts`). MyEdO/game#7875 */
  readonly lieutenants?: readonly string[];
}

/** Ce qu'une compagnie se rappelle de la partie hors du groupe : son brouillard, les noms qu'elle a vus, son meneur, son
 *  journal et ses repères, ses indices et ses dialogues, ses jauges de campagne.
 *  MyEdO/game#5325 ; MyEdO/game#6357 */
export type MemoireDeCompagnie = Pick<EtatDeJeu, 'explored' | 'personnesVues' | 'meneurChoisi' | 'journal' | 'reperesDuJournal' | 'clues' | 'dialogueHistory' | 'abattus' | 'combatsRapportes' | 'ambitionsSoldees' | 'jauges'>;

/** Les champs de JEU de l'état (#2817 D5) : tout hôte les porte ; aucun champ d'interface. */
export interface EtatDeJeu {
  screen: Ecran;
  party: Combatant[];
  /** CRB 021 l.203 */
  participantsDeCampagne: ParticipantDeCampagne[];
  /** Le nom à la table du participant local ; `null` : la campagne n'a inscrit aucun autre joueur. MyEdO/game#5325 */
  joueurLocal: string | null;
  /** Le nombre de héros que le groupe engage, que le jeu déclare et que l'hôte pose à chaque ouverture de la partie
   *  (`ouvrirAuGroupe`) ; 0 tant qu'aucun jeu ne l'a posé. MyEdO/game#5250 */
  tailleDuGroupe: number;
  /** Le format du contenu de projet que le jeu déclare, posé par l'hôte à chaque ouverture de la partie
   *  (`ouvrirAuGroupe`) ; `null` : un jeu sans contenu de projet. MyEdO/game#5300 */
  formatDuContenu: string | null;
  /** CRB 021 l.203 */
  succession: import('./succession').EtatDeSuccession;
  /** CRB 021 l.203 */
  dossiersDeDestinee: Record<string, import('./instructionDeDestinee').DossierDeDestinee>;
  /** Le critère de succession d'un patron mort que le jeu déclare, posé par l'hôte à chaque ouverture de la partie
   *  (`ouvrirAuGroupe`) : son meilleur Homme de main vivant lui succède (`patronsTombes`, `transitionDuJeu.ts`) ;
   *  `null` : le patron mort garde ses Hommes de main. LDB 75 l.11 ; MyEdO/game#5276 */
  successionDuPatron: SujetDuJet | null;
  /** L'état propre du projet (`poserLeContenuDuProjet`), au `formatDuContenu` du jeu, que la save garde et que la
   *  lecture d'une save juge à son format (`lireSave`) ; `null` tant que le projet n'en a posé aucun. MyEdO/game#5300 */
  contenuDuProjet: ContenuDuProjet | null;
  /** Les compagnies de la partie : chacune tient sa réserve, des héros hors du groupe engagé (`party`). Un héros n'a
   *  qu'une place, `party`, une réserve ou une geôle (`placeDuHeros`). MyEdO/game#5251 */
  compagnies: Compagnie[];
  /** Les héros détenus, hors du groupe et de toute réserve (`placeDuHeros`). MyEdO/game#7420 */
  detenus: (Detenu | HorsDuMonde)[];
  /** La compagnie dont le groupe engagé (`party`) fait partie, née avec l'état (`ID_DE_LA_COMPAGNIE_DU_GROUPE`) ; sa
   *  `position` est celle du groupe (`positionDuGroupe`). MyEdO/game#5251 ; MyEdO/game#5474 */
  compagnieDuGroupe: IdDeCompagnie;
  /** Les météos qu'un Sort impose au ciel d'une compagnie, où qu'elle soit, dans leur ordre de pose (op `meteoImposee`) ; retirées à
   *  leur échéance (`rendreLeCiel`). TOS 28 l.164 */
  meteosDuCiel: import('./meteoDuLieu').MeteoDuCiel[];
  /** Le jeu offre-t-il les pré-tirés de la donnée au groupe à composer, déclaration que l'hôte pose à chaque ouverture
   *  de la partie (`ouvrirAuGroupe`). MyEdO/game#5742 */
  offreLesPretires: boolean;
  /** La richesse de départ d'une compagnie, déclaration que l'hôte pose à chaque ouverture de la partie
   *  (`ouvrirAuGroupe`) : le premier membre recruté dans une compagnie la reçoit, une fois par compagnie
   *  (`Compagnie.richesseVersee`) ; `null` : aucune. MyEdO/game#5202 */
  richesseDeDepartDeCompagnie: Money | null;
  /** Les profils de compagnie que le jeu déclare, par id, posés par l'hôte à chaque ouverture de la partie
   *  (`ouvrirAuGroupe`) ; `{}` : aucun. MyEdO/game#5214 */
  profilsDeCompagnie: ProfilsDeCompagnie<Livre>;
  /** Le réglage du tour de campagne que le jeu déclare, posé par l'hôte à chaque ouverture de la partie
   *  (`ouvrirAuGroupe`) ; `null` : un jeu sans tour. MyEdO/game#5753 */
  reglageDuTour: ReglageDuTour | null;
  /** Le niveau de difficulté de la partie, parmi ceux que le jeu déclare (`JeuOuvert.niveaux`) ; `null` : ce que le jeu déclare, tel quel.
   *  MyEdO/game#5215 */
  niveau: string | null;
  /** Le tour de campagne en cours (`noyau/tourDeCampagne/etat.ts`), posé au tour 1 par l'ouverture d'une partie neuve d'un jeu
   *  qui déclare un réglage ; `null` : aucun tour. MyEdO/game#5753 */
  tourDeCampagne: TourDeCampagne | null;
  /** Le site ouvert du groupe et sa visite (`entrerAuSite`, `quitterLeSite`) ; null hors de tout site. Lustria 84 l.9 */
  site: SiteOuvert | null;
  /** Les sites visités, ouverts ou quittés, par lieu, avec leur rangée découverte et leurs fouilles épuisées (`ecrireLeSite`).
   *  Lustria 84 l.9-11, l.44 ; MyEdO/game#7203 */
  sitesVisites: Record<import('../lib/idDeLieu').IdDeLieu, SiteConnu>;
  /** Id du héros que le siège du monde a désigné meneur (`designerLeMeneur`, #4530) ; null = élection (`meneurDuMonde`). */
  meneurChoisi: IdDeHeros | null;
  scene: SceneDeLaPartie | null;
  mode: 'exploration' | 'battle';
  /** Groupe anéanti HORS COMBAT (invariant `checkPartyWiped`) → écran de défaite (CampaignView). */
  partyWiped: boolean;
  /** Orientation MONDE vivante par entité/combattant (Dir8) — projetée au rendu (camRot). */
  facing: Record<string, Dir8>;
  /** INTENTION LOCALE armée depuis l'interface (case de console) : le geste que le prochain clic du
   *  champ commettra, avec SA portée peinte d'avance (`localIntent.ts`). LOCAL au
   *  client : hors `battle`, hors allowlist d'intents, préservé par `appliquerLInstantane` — seul le
   *  COMMIT du geste part en réseau. null = aucune intention (gestes par défaut du grid, inchangés). */
  localIntent: LocalIntent | null;
  /** PORTEUR élu du mode Dissiper (`DISPEL_MODE`) : le clic-token l'a choisi, il reste
   *  à choisir LEQUEL de ses Sorts permanents dissiper — c'est le paramètre que le panneau borné de
   *  la console demande. LOCAL au client au même titre que `localIntent` (aucune ressource engagée,
   *  hors `battle`, hors snapshot). L'élection se joue donc chez l'ÉMETTEUR du clic
   *  (`emettreIntentInvite`, `noyau/reseau.ts` ; table `targetingModes.INTENT_ELECTION_LOCALE`) : elle ne part
   *  JAMAIS en intent — l'exécuter dans le store de l'hôte y ferait naître un panneau étranger, et
   *  l'invité n'en verrait aucun (le snapshot efface ce champ).
   *  null = aucun porteur élu — avant le clic-token, ou après la fermeture du panneau. */
  dispelCarrierId: string | null;
  /** REFUS de geste à DIRE au joueur (`refusVisible.ts`, arbitrage du 2026-08-19) — retour d'IHM strictement LOCAL, comme `localIntent` : hors
   *  `battle` (il ne persiste pas au journal de combat), hors snapshot (le refus opposé au geste de
   *  l'hôte ne s'affiche pas chez ses invités). Lu par `jouerLAppel` (`hote/geste.ts`) et la vue de l'hôte texte
   *  (`hotes/texte/vue.ts`). */
  refus: RefusIHM | null;
  /** Rang du prochain id du monde (`forgerUnId`, `idsDuMonde.ts`) : clé réservée, écrite par sa seule fabrique. #2907 */
  prochainId: number;
  /** La suite des brouillons de création de la partie (`brouillonDeLaPartie`) : sa graine et le rang du prochain. Clé
   *  réservée, écrite par `tirerUnBrouillon` (`creationEnCours.ts`). #5717 */
  suiteDesBrouillons: { graine: number; rang: number };
  /** La création en cours (`creationEnCours.ts`) : son brouillon, son porteur, que `net.ownership` attribue au siège qui la
   *  crée, et l'entrée de son engagement ; `null` sans. #6048 */
  creation: CreationEnCours | null;
  /** La levée en cours d'un générateur (`leverLeBrouillon`, `creationEnCours.ts`) : le brouillon qu'elle mène et son
   *  porteur, qu'aucun siège ne tient, et les entrées écrites pendant elle ; posée et retirée dans le même appel, jamais
   *  sauvée. `null` sans. #6118 */
  levee: LeveeEnCours | null;
  partyPos: Pt;
  /** Niveau de lumière de scène (mise en scène) : 0 = noir, 1 = plein jour ; null = auto
   *  (horloge/ambiance). Posé par l'Effet `setLight`, lu par le rendu (overlay d'assombrissement). */
  lightLevel: number | null;
  flags: Record<string, boolean>;
  /** ÉTATS DE CAMPAGNE (registre `narratif.etats`) : id d'état → id du héros désigné (forme `heros`) ou id
   *  de la valeur posée (forme `enum`). Posés par les Effets `designerHeros`/`poserEtat`, lus par la
   *  Condition `etat` et le sélecteur `{etat}`. Traversent les scènes ; vidés en nouvelle partie. */
  etats: Record<string, string>;
  /** Espèce (`refChar`) et sexe du héros désigné par un état `heros`, FIGÉS au choix (`designationHeros.heros`,
   *  EDO 16 l.39) : la ligne d'identité qu'on lit (`identitesResolues`). Traversent les scènes ; vidés en nouvelle partie. */
  identitesFigees: Record<string, { espece: string; sexe: Sexe }>;
  /** PILE d'objectifs courants, à leur clé (`memeCleDObjectif`) : posés, mis à jour et retirés par les Effets
   *  `setObjective`/`clearObjective`, ou soldés à la relecture (`relireLesConditionsDEtat`, #5213). Persiste entre
   *  transitions de scène (hors `stateFields`, comme `flags`) ; vidée en nouvelle partie (`lancerLaScene`). #238 ;
   *  MyEdO/game#7017 */
  objectives: Objective[];
  /** Objectifs SOLDÉS (#717) : le même `Objective`, déplacé ici par son solde, une fois par clé, son `issue` posée
   *  `echoue` quand il a échoué (absente : atteint). Le récap de chapitre lit et vide celle de la partie
   *  (`objectifsDeLaPartie`) ; la fin de séance lit et consomme les soldes atteints des héros à étapes (`terminerLaSeance`).
   *  CAMPAGNE-scopé comme `objectives` ; vidé en nouvelle partie (`lancerLaScene`). MyEdO/game#7017 ; MyEdO/game#7019 */
  objectifsSoldes: (Objective & { issue?: 'echoue' })[];
  /** Les étapes d'Ambition franchies, à leur clé (`memeCleDObjectif`), de tout porteur : consignées à leur solde
   *  (`solderLesObjectifs`), jamais reposées ni repayées (`poserLesEtapes`) ; toutes consignées, l'Ambition est accomplie
   *  (`ambitionsDuPorteur`). Vidées en nouvelle partie. MyEdO/game#7315 */
  etapesFranchies: Pick<Objective, 'id' | 'porteur'>[];
  /** Les Ambitions prises au carnet dans une place qui en tient plusieurs (`places`, `sortesDAmbition.json`), ou comme une
   *  autre sorte (`sorte`, lue par `sorteDe` ; HEPG 17 l.11), à leur porteur, chacune avec ses Points de Chance (`chance`) si elle est au-delà de ce qu'il en prend, que la fin de séance lui
   *  retire (`terminerLaSeance`), et la minute de cette fin (`fin` ; absente : prise depuis). DPG 22 l.33-45 ;
   *  MyEdO/game#7318 */
  ambitionsPrises: { ambition: string; sorte?: string; porteur?: PorteurDObjectif; chance?: number; fin?: number }[];
  /** Les places d'Ambition reçues en jeu en plus de celles de leur sorte (`places`), à prendre : les sortes
   *  qu'elle admet, à son porteur. Op `accorderUneAmbition`. LSS 41 l.73 ; LSS 42 l.118 */
  placesDAmbition: { sortes: string[]; porteur?: PorteurDObjectif }[];
  /** Les ids des adversaires que le camp du groupe a abattus depuis le début de la partie (`abattusParLeGroupe`,
   *  `consignerLesAbattus`), que lit la Condition `abattu` d'un personnage. DPG 22 l.11, l.53 */
  abattus: string[];
  /** Les abattus, avec leurs Groupes, de chaque combat d'une partie dérivée du tour (`partieDeLaRencontre`), que lit
   *  la Condition `abattu` d'un Groupe à la prochaine relecture (`relireLesConditionsDEtat`), qui les vide. DPG 22 l.53 */
  combatsRapportes: Abattu[][];
  /** Les Ambitions soldées, à la sorte de leur porteur (`sorteDe`), depuis la clôture du dernier interlude, hors de tout interlude : accomplies par un porteur, ou
   *  perdues (`perdue`) par un porteur vivant ; que lit le dé d'une table du groupe (`tirageDuGroupe`). LSS 48 l.39 */
  ambitionsSoldees: { ambition: string; sorte: string; perdue?: true }[];
  /** Les jauges de porteur `campagne` que l'op `jauge` à `groupe` a posées sur la compagnie du groupe, par id
   *  (`noyau/jaugesDeCampagne.ts`). MyEdO/game#7486 */
  jauges: import('../engine/jauges').JaugesPortees;
  /** Les contrats ouverts au groupe à la dernière relecture (`relireLesConditionsDEtat`, `contratsOuverts`), à leur clé
   *  (lieu, établissement, offre) : un contrat qui y entre sous un tour de campagne ouvert se dit en fait du tour
   *  (`contrat-offert`), un contrat refermé en sort. MyEdO/game#7018 */
  contratsOffertsAuGroupe: { lieu: IdDeLieu; etablissement: string; offre: string }[];
  /** Les objectifs des offres `exclusif` qu'une autre bande tient au monde d'où vient cette partie (`partieDerivee`), par id :
   *  l'offre y est tenue (`offreTenue`). Vide au monde, dont la pile (`objectives`) les porte. MyEdO/game#5325 */
  exclusifsTenus: string[];
  /** Les personnages nommés du bestiaire (`nommesPlaces`) qu'aucun héros placé ne porte ici et qui ne s'offrent plus : ceux
   *  d'une autre bande du monde d'où vient cette partie (`partieDerivee`), et les morts d'une compagnie sortie de l'état
   *  (`retirerLaCompagnie`) ; et les personnages prêts de la campagne (`Combatant.personnage`) morts. MyEdO/game#5325 ; MyEdO/game#7026 */
  personnagesTenus: string[];
  /** Borne d'ouverture du chapitre courant (#717) — posée à l'acquittement de l'ouverture
   *  (`fenetreValider('ouverture')`), re-posée à la clôture (`fenetreValider('finDeChapitre')`) ; null = aucun chapitre borné. */
  chapitreDepuis: ChapitreDepuis | null;
  /** La clôture authorée du paquet courant a été CONSOMMÉE (#717) — posé par `fenetreValider('finDeChapitre')`, lu par
   *  `armChapterRecapIfDue`. Une fin atteinte le RESTE (`finsAtteintes`) : sans ce fait, le verbe suivant ré-armerait un récap vide, à l'infini.
   *  Un seul booléen suffit : la première fin atteinte de `narratif.clotures` que ne perd pas une bande parmi d'autres ferme le paquet, plus aucun tour de campagne
   *  ne s'y résout (`refusDeResoudreLeTour`), et le fait meurt avec la partie
   *  (`lancerLaScene` remet l'état à l'init, `chargerLeProjet` y repasse pour tout paquet chargé). */
  clotureConsommee: boolean;
  /** Pour chaque participant à bande (`bandesDesJoueurs`), la minute de la première relecture vraie de chaque fin de
   *  `narratif.clotures` vraie à la dernière, par son id (`relireLaTenue`) ; seul écrivain, `armChapterRecapIfDue`. Vidée
   *  en nouvelle partie. MyEdO/game#7432 ; MyEdO/game#5325 */
  finsTenues: Record<IdParticipantDeCampagne, Record<string, number>>;
  /** Pour chaque participant à bande, l'id de sa fin de `narratif.clotures` atteinte, absent avant elle : elle reste due,
   *  sa Condition retombée (`termeDUneBande`) ; seul écrivain, `armChapterRecapIfDue`. Vidée en nouvelle partie.
   *  MyEdO/game#7432 ; MyEdO/game#5325 */
  finsAtteintes: Record<IdParticipantDeCampagne, string>;
  /** Les participants dont la bande a lu le récap de sa victoire, tant qu'une autre bande gagnante n'a pas lu le sien
   *  (`termeDUneBande`) ; seul écrivain, `fenetreValider('finDeChapitre')`. Vidée en nouvelle partie. MyEdO/game#5325 */
  victoiresLues: IdParticipantDeCampagne[];
  /** Ouverture cérémonielle EN ATTENTE (#717) — posée par `chargerLeProjet` APRÈS `lancerLaScene` (qui remet
   *  l'état à l'init), tenue par la fenêtre `ouverture` (`modalArbiter.ts`). */
  pendingOuverture: OuvertureBlock | null;
  /** Récap de fin de chapitre EN ATTENTE (#717) — armé par `armChapterRecapIfDue` quand la CLÔTURE
   *  authorée devient vraie, tenu par la fenêtre `finDeChapitre` (`modalArbiter.ts`). */
  pendingChapterRecap: ChapterRecap | null;
  /** Le récap ajourné par sa sortie (`sortiesDuChapitre`) : `armChapterRecapIfDue` ne le repose pas avant la prochaine
   *  intention, que `Partie.envoyer` ouvre en l'effaçant. MyEdO/game#7432 */
  recapAjourne: boolean;
  /** État runtime du carnet d'enquête (#670, mécanique MAISON) — keyé par id d'`Indice`
   *  (`indiceDuNarratif`), absent = indice CACHÉ. CAMPAGNE-scopée : survit aux transitions
   *  de scène (une enquête traverse plusieurs scènes), vidée en nouvelle partie (`lancerLaScene`). */
  clues: Record<string, ClueState>;
  /** Brouillard de guerre : cases déjà explorées par scène (`sceneId` → clés "x,y,z"). PERSISTE entre
   *  transitions (hors manifeste de reset `stateFields`) ; vidé en nouvelle partie (`lancerLaScene`). */
  explored: Record<string, string[]>;
  /** Derniers noms vus par le groupe, par scène puis par id de personne (#4017). */
  personnesVues: Record<string, Record<string, PlayerText>>;
  /** Journal des événements : les 40 derniers, et avant eux les 160 dernières nouvelles du monde et les 160 derniers du groupe (sans la marque
   *  `ailleurs`, `ecrireAuJournal`) — CAMPAGNE-scopé : survit aux
   *  transitions de scène (comme `clues`/`explored`), vidé en nouvelle partie (`lancerLaScene`). Verbatim
   *  des dialogues (non borné) : `dialogueHistory` ; faits du tour de campagne, au-delà de la fenêtre :
   *  `faitsDuTour`. */
  journal: EntreeDuJournal[];
  /** Le rang (`lignesAuJournal` à son écriture) et l'heure de jeu de chaque entrée du `journal`, dans le même ordre : clé
   *  réservée, écrite avec lui. MyEdO/game#7160 */
  reperesDuJournal: { rang: number; heure: number }[];
  /** Lignes écrites au `journal` depuis l'ouverture de la partie : clé réservée, augmentée par `ecrireAuJournal`
   *  (`journal.ts`) et par `lancerLaScene` (`entreeEnScene.ts`), jamais remise. Un invité compte par elle ce qu'un
   *  instantané lui apporte (`Partie.recevoir`). Le rang d'une entrée est la valeur de ce compte à son écriture. #3009 */
  lignesAuJournal: number;
  /** Archive des faits du tour de campagne (`FaitDuTour`), chacun au rang de son entrée au journal (`lignesAuJournal`), dans
   *  l'ordre des rangs, sans plafond : clé réservée, écrite par le seul `ecrireAuJournal` (`journal.ts`), gardée par
   *  `lancerLaScene` (`entreeEnScene.ts`). Elle vit autant que le tour de campagne ; une `origine` y résout. MyEdO/game#7008 */
  faitsDuTour: { rang: number; fait: FaitDuTour }[];
  /** Combats ouverts depuis l'ouverture de la partie : clé réservée, augmentée par `marquerUnCombatOuvert`
   *  (`idsDuMonde.ts`) et gardée par `lancerLaScene`. L'identité du `battle` courant (`Partie.recevoir`). #3009 */
  combatsOuverts: number;
  /** CONVERSATION en cours (`EtatDialogue`, porteuse de sa `session`) — ouverte par l'unique
   *  fabrique `ouvrirDialogue` (`noyau/dialogue.ts`), jamais bâtie à la main. */
  dialogue: EtatDialogue | null;
  /** Archive verbatim des tours de dialogue (#718) — CAMPAGNE-scopée : survit aux transitions de
   *  scène, vidée en nouvelle partie (`lancerLaScene`). Fenêtre bornée (`DIALOGUE_HISTORY_CAP`), séparée
   *  du `journal` (dont le cap 40 éjecterait l'historique de dialogue). */
  dialogueHistory: DialogueTurn[];
  /** Marchand ouvert (#2) : instantané du stock pour la visite (Disponibilité figée). */
  merchant: MerchantState | null;
  /** Jeux de taverne ouverts (option `jeux-de-taverne`, NADJ 54) — null = fermé ; `result` = dernière partie. */
  tavernGames: tavernFlow.TavernGamesState | null;
  /** Stock PERSISTANT par marchand (#T3 re-stock) : déplété entre visites, re-tiré seulement après
   *  `restockDays` écoulés. `rolledAt` = gameTime du dernier tirage. `bargainLocked` = le joueur a négocié
   *  puis quitté SANS payer → plus de Marchandage avec ce marchand jusqu'au prochain réassort. Reset en nouvelle partie. */
  merchantStocks: MerchantStocks;
  /** Effets des événements sur les achats, jusqu'à l'intermède suivant. CRB 046 l.57, l.85, l.89 ; LDB 22 l.56, l.64 */
  modificateursDuMarcheDIntermede: ModificateurDuMarcheDIntermede[];
  battle: BattleState | null;
  /** La SÉRIE D'ATTAQUES SUBIES hors bataille (op `attaquesSubies`) : l'assaillant, seul hôte hors du groupe, lu par
   *  `porteurParId` et `touchActors` ; `cibleId`, le héros attaqué, au contact de l'assaillant ; `avant`, ce héros tel
   *  qu'il était avant d'entrer dans la rencontre ; `restantes`, les attaques encore dues. `null` hors série.
   *  MDG 79 l.65, l.69 */
  serieSubie: SerieSubie | null;
  /** Les PNJ DE SCÈNE hébergés hors combat, chacun sous sa scène (`hebergerLePnjGarde`) : celui qui incante (effet
   *  `castSpell`) et ceux qui doivent un Test d'entretien ou vivent des Rounds écoulés, le temps des étapes qu'ils
   *  portent. Lus par `acteursEnJeu` et par la lecture des fiches gardées (`ficheGardee`), renouvelés par
   *  `touchActors` (le conteneur, jamais le combattant muté en place), rendus au registre par `libererLesPnjsHeberges`.
   *  Un membre du bord que les Éclats touchent y attend, à son `poste`, les dés qu'il doit (MDG 70 l.17). #5166 #5350 */
  pnjsHeberges: (FicheDePnjGardee | { poste: PosteDuBord; fiche: Combatant; sceneId?: undefined })[];
  /** Les Blessures critiques suspendues à une étape de la séquence, chacune avec son porteur d'avant le coup. */
  critiquesSuspendus: CritiqueSuspendu[];
  campaignSceneId: string | null;
  /** Couche NARRATIVE de la campagne chargée (#765/#767) — bloc `{affaires, indices, presetsPnj, objets}`
   *  du paquet, posé par `chargerLeProjet`, lu par id via les résolveurs UNIQUES de `resolveursDuNarratif.ts`. RUNTIME
   *  (jamais dans `src/data` global, jamais au Compendium) ; null = aucune campagne à narratif. La
   *  persistance snapshot est déférée (#766). */
  campaignNarratif: NarratifBlock | null;
  /** Document source du paquet de campagne chargé (#766) — snapshotté (via `stateFields`), re-registre
   *  les scènes + re-dérive `campaignNarratif` au chargement d'une save. null = aucun paquet chargé. */
  campaignDoc: CampaignDoc | null;
  /** Instances runtime de scène (#707) — delta capturé au départ (entités retirées, flags de porte/
   *  structure) par `sceneId`, réappliqué au clone frais au revisit (`quitterLaScene`). SURVIT aux
   *  transitions (hors manifeste de reset `stateFields`, `resetOn: []`) ; vidé en nouvelle partie
   *  (`lancerLaScene`). Snapshotté via `stateFields` comme `campaignDoc`. */
  sceneInstances: Record<string, SceneMutation>;
  /** LES FICHES DES PNJ DE SCÈNE sur lesquels la partie a écrit, chacune sous son `scene.id`, à l'id de son entité (#2333) : lues
   *  par `ficheDuPnjDeScene`, écrites par `garderLesFichesDesPnj`, par la purge d'horloge (`purgeClockEffects`), par les
   *  Rounds écoulés (`jouerLEntretienDesRoundsEcoules`), par l'entretien du jour (`runDailyUpkeep`) et à la sortie de
   *  scène (`quitterLaScene`), élaguées au retrait de l'entité (`removeEntities`).
   *  Un PNJ absent du registre garde sa fiche dérivée de l'entité. Une scène construite entre sans fiche gardée
   *  (`entrerDansLaScene`). Survit aux transitions, part en save,
   *  vidé en nouvelle partie (`lancerLaScene`). */
  fichesDesPnj: FicheDePnjGardee[];
  /** Les scènes où le groupe est entré, par `scene.id`, leurs PNJ nés (`ouvrirLesNaissances`) ; une scène construite en
   *  sort à chaque entrée (`entrerDansLaScene`). Même portée que `sceneInstances`. #7589 */
  scenesNees: string[];
  /** Les Expositions à la Corruption de l'instant courant chez un maître et ses bêtes liées, une par porteur et par source
   *  (`crochetsDeCorruption`). ADE3 70 l.45 */
  expositionsDesLies: ExpositionDUnLie[];
  /** Pilonnage INDIRECT en cours (« viser une case », AA 78 l.33-35) : pièce indirecte servie en attente du
   *  point d'impact (placeur de zone source 'siege'). Clic-case → `poserLePointDImpact`. */
  pendingSiegeAim: PendingSiegeAim | null;
  pendingZoneADeplacer: PendingZoneADeplacer | null;
  /** Déplacement-puis-interaction : le décor visé ET la case où la marche PLANIFIÉE se termine
   *  (`ExploreMovePlan.dest` — abord d'une place, ou case adjacente d'un décor fouillable). L'interaction
   *  se consomme À CETTE CASE : une adjacence CROISÉE en chemin ne l'ouvre pas (le chemin vers l'abord
   *  d'une place longe la table, et la fouille/assise s'y déclenchait à mi-parcours, hors de l'abord). */
  pendingInteract: PendingInteract | null;
  /** DÉSIGNATION d'un héros pour un état de campagne (Effet `designerHeros`, EDO 16 l.17). */
  pendingDesignationHeros: PendingDesignationHeros | null;
  /** CASCADE séquentielle influençable (jets de NUIT / VOYAGE) : une étape à la fois (`FLOWS.cascade`),
   *  conséquence par `kind` + avancée du curseur dans `jetValider('cascade')` (`advanceCascade`, noyau/piloteDeCascade.ts). */
  pendingCascade: PendingCascade | null;
  /** Pile de cascades SUSPENDUES (`suspendActiveCascade`/`resumeSuspendedCascade`, noyau/piloteDeCascade.ts) :
   *  quand un combat s'ouvre PENDANT une cascade active (ex. un abordage déclenché par l'applier d'une
   *  étape de voyage), la cascade active est poussée ICI (LIFO) plutôt qu'écrasée/perdue — le slot
   *  `pendingCascade` redevient disponible pour les cascades DU COMBAT. Résumée (tête de pile) au
   *  teardown de combat (sorties de la victoire et de la défaite) si le slot est libre. */
  suspendedCascades: PendingCascade[];
  /** Tests d'entretien du FRANCHISSEMENT DE JOUR mis EN FILE pendant un combat (#253) : en combat le slot
   *  de cascade appartient à l'arène → les Tests de Résistance quotidiens (Faim/Soif/maladie/convalescence/
   *  dessoûlage) ne peuvent pas s'ouvrir tout de suite. Ils sont DIFFÉRÉS ici puis CONSOMMÉS par
   *  `openCombatEndCascade` (fin de combat) — jamais roulés en silence. La garde `lastUpkeepDay` reste la
   *  référence anti-double-résolution (l'entretien lui-même n'est appliqué qu'une fois). */
  deferredUpkeepQueue: import('./stepBrand').BuiltCascadeStep[];
  /** Les lignes que la couture du temps (`avancerLHorloge`) a produites et qu'aucun bilan d'entretien n'a reprises
   *  (`runDailyUpkeep`) : dissipations, maladies, jauges. #5159 */
  dissipationsDHorloge: import('./entretien/lignes').LigneDEntretien[];
  /** SÉQUENCE EN COURS (socle `noyau/sequenceCore`, #1279) : la situation qui se joue en MANCHES
   *  jusqu'à une issue — poursuite terrestre (LDB 15), jeu de taverne opposé (NADJ 54), demain les
   *  crises de mer. État GÉNÉRIQUE (id de définition, rang de manche, cumuls par camp, paramètres
   *  d'auteur) + la charge utile du domaine ; persisté entre les manches. `null` hors séquence. */
  sequence: EtatDeSequence | null;
  /** Télégraphe d'intention ENNEMI : réticule « qui l'adversaire vise » + manière (`kind`), montré
   *  ~0,85 s AVANT l'action. Alimente le réticule/la ligne sur la carte ET la bannière d'annonce. */
  actorAim: ActorAim | null;
  /** Télégraphe de DÉPLACEMENT ENNEMI : chemin (+ destination = dernière case) montré ~0,4 s AVANT que
   *  l'ennemi glisse dessus, pour lire « où il va ». Tracé via movePreviewEls (rouge), comme un aim. */
  actorMove: { id: string; path: { x: number; y: number }[] } | null;
  /** Télégraphe de ZONE (ZdE) ENNEMI : les cases de la ZdE (`casesDeLaZdE`) peintes ~0,7 s AVANT que le
   *  sort de zone d'un lanceur IA ne se résolve, pour lire « où l'aire va tomber » (parité avec
   *  `actorAim` du missile, qui ne sait montrer qu'une ligne from→to inadaptée à une case). */
  actorAoe: { casterId: string; cases: PartDeZone[] } | null;
  /** Infirmerie ouverte (modale de soins persistante, hors combat — noyau/medicFlow). */
  medic: MedicState | null;
  /** Modale de Repos (nuit à l'auberge / chez soi / campement — noyau/restFlow). */
  pendingRest: PendingRest | null;
  /** Conseil de bord hebdomadaire (choix de paie + recalcul de Moral joué — #229, noyau/shipCrew). */
  pendingCouncil: PendingCouncil | null;
  /** Balayage (Frappe Mortelle) d'un héros en cours : enchaînements d'attaque restants. */
  pendingCleave: PendingCleave | null;
  /** Maniement de deux armes : sélection de la 2ᵉ cible (après une 1ʳᵉ frappe réussie). */
  pendingDualStrike: PendingDualStrike | null;
  /** File d'ENTRÉES de journal de combat différées (hors `battle.log`) : un hook profond (ex.
   *  `onGainCondition` ennemi/auto, déclenché AVANT le `set` final qui remplace `battle.log`) y pousse
   *  ses entrées ; `drainPendingLog` les déverse dans le MÊME `set` atomique qui réécrit `battle.log`
   *  (bon ordre, zéro clobber). `cid` = combattant concerné (couleur/portrait du feed). */
  pendingLogQueue: { entree: EntreeDuJournal; cid?: string }[];
  /** File d'effets PROGRAMMÉS (minuteries `delayedEffect`) — déclenchés au franchissement de
   *  leur échéance dans `avancerLeTemps`. */
  scheduledEffects: ScheduledEffect[];
  /** Chanson de marin en cours (Talent, MDG 39 l.32-40 : choix de la chanson + Test de Divertissement (Chant)). */
  // (Psychologie de combat : cascade de Round, cf. openRoundStartPsych/openRoundEndCascade.)
  /** Modale d'ordre de Round en attente (Chance, 3e usage : pré-emption d'initiative) ; `places` : ceux qui choisissent le moment où
   *  ils agissent ce Round, le dernier choisi au bout. LDB 17 l.25 ; LDB 62 l.298 */
  pendingRoundStart: { round: number; readyBySeat?: Record<number, boolean>; places?: string[] } | null;
  /** Tir rapide (LDB 11 l.103) : le tireur dont le rang est venu et qui choisit sa cible, `pendingRoundStart` posé — le
   *  prochain clic sur un adversaire (carte OU frise) la lui donne (`declencherLeTirPreventif`). `null` = aucune. */
  preemptAiming: string | null;
  /** Sauvetage par le Destin en attente, TÊTE de sa file (LDB 17 l.29-32) ; avant les Dégâts, la touche suspendue que sa
   *  reprise rejoue, coup ou Projectile magique (CRB 025 l.25 ; CRB 070 l.31). Posé par `ouvrirLaFenetreDuDestin`. */
  pendingFateSave: ({ heroId: string; suite?: Suite } & (
    /** `effets` : ce que le coup fait aux autres et qui attend ce choix ; `tranchee` : le choix est fait, ils se jouent. LDB 17 l.32 */
    | { source: 'hit'; avantLeCoup: Combatant; cause: Extract<CauseDuDeces, { genre: 'coup' }>; effets?: readonly EffetDuCoup[]; tranchee?: true }
    | { source: 'avantLesDegats'; touche: SauvegardeSuite; cause: Extract<CauseDuDeces, { genre: 'coup' }> & { assaillantId: string } }
    | { source: 'immediate' | 'slow'; cause: CauseDuDeces }
  )) | null;
  /** Les fenêtres de Destin qui suivent `pendingFateSave` dans une même résolution, dans l'ordre où elles sont dues : la
   *  suivante prend le slot quand la tête est tranchée (`avancerLaFileDuDestin`). */
  fateSaveQueue: NonNullable<EtatDeJeu['pendingFateSave']>[];
  /** Récompenses de victoire capturées (écran de fin de combat) ; null hors victoire. */
  pendingVictory: PendingVictory | null;
  /** VOL TERRESTRE en cours (#327) : le combat courant est né d'une péripétie dangereuse terrestre —
   *  la cargaison du convoi est en jeu, dénouée au teardown de combat (`denouerLeVol`). */
  cargoRaid: boolean;
  /** Butin HORS combat (fouille/Test/dialogue/trigger) — fenêtre « qui l'emporte ? » (même brique). */
  pendingLoot: PendingLoot | null;
  /** Le document remis (`DocumentRemis`) ; `suite` = ce qu'on lui a confié (`confierLaSuite`, #2689), rejoué par sa
   *  sortie (`fenetreFermer('document')`). */
  document: (DocumentRemis & { suite?: Suite; remise: number }) | null;
  /** Compteur des remises de `document` : chaque pose l'estampille (`remise`), le masque de l'invité s'y keye. */
  remisesDeDocument: number;
  /** Scène d'où l'on vient (pour `transitionBack` : sortie d'intérieur). */
  previousScene: { id: string; pos: Pt } | null;

  /** Campagne publiée choisie au menu — jouée après constitution du groupe (`hote/groupe.ts`).
   *  null = « Nouvelle partie » standard (campagne par défaut). `id` (#608) : plombé à la sélection
   *  (builtin/publié) pour que l'hôte la désigne par id, jamais par `label`. `projet` : l'id du
   *  DOCUMENT lancé (`CampaignDoc.projet`), distinct de `id` pour une entrée de bibliothèque (#2206). */
  pendingCampaign: (Pick<CampaignDoc, 'scenes' | 'startSceneId' | 'worldMap'> & {
    id: string; label: string; narratif?: NarratifBlock; projet: { id: string };
  }) | null;
  /** Interlude « Entre deux aventures » (LDB 22-23, Jalon 5) — état + dépôts bancaires + commandes. */
  interlude: InterludeState | null;
  /** La période entre deux aventures en cours (`noyau/interlude/periode.ts`). MyEdO/game#7026 */
  entreDeuxAventures: PeriodeEntreDeuxAventures | null;
  bank: BankDeposit[];
  /** Ce qui attend un interlude à venir : l'article commandé (`articleACommander`, LDB 23 l.180 ; ADE3 69 l.13), l'expédition financée et sa mise en CO
   *  (Lustria 88 l.76-78), `suivi` : la compagnie qui la mène, sa bourse avant la mise en sous de cuivre et, rentrée, la valeur de ses trouvailles (MyEdO/game#7026), l'ouvrage et le jour où il est prêt : achevé en retard (ADE II 21 l.111), ou commandé, son
   *  produit fini encore à jeter (`commande`, ADE II 21 l.83, l.102) ; `aSolder` : les Activités qu'une commande passée au comptoir doit encore (MyEdO/game#7875) ; l'effet différé que porte le héros, sous le libellé
   *  de son lot, sauf si `cancelFlag` est posé (MyEdO/game#7489). */
  pendingOrders: ({ genre: 'commande'; heroId: string; articleId: string; aSolder?: number } | { genre: 'expedition'; heroId: string; table: string; mise: number; suivi?: { compagnie: { id: string; nom: string }; avant: number; trouvailles?: number } } | { genre: 'ouvrage'; heroId: string; objet: ItemInstance; pretLe: number; commande?: CommandeDOuvrage; aSolder?: number } | { genre: 'differe'; heroId: string; flow: Flow; label: string; cancelFlag?: string })[];
  /** Système de Faveurs (LDB 23 l.137-149, #509) — contrepartie future acceptée en échange d'une
   *  aide immédiate ; persistée SOURCE UNIQUE, même patron que `bank`/`pendingOrders`. */
  favors: Favor[];
  /** Combat de masse / Puissance de Bataille (ADE II 26-29) : état de la bataille abstraite en cours
   *  (Puissance des deux armées, Round, Scènes) — null hors bataille. */
  massBattle: MassBattleState | null;
  /** Coop en ligne : état réseau sérialisable ; les objets réseau vivants (sessions, sockets du
   *  relay) restent dans la fermeture du salon (`hote/coop/salon.ts`). */
  net: NetState;
  /** Cadence de table reçue par le miroir coop. */
  cadenceHote?: Cadence;
  /** Clic sur une case que plusieurs corps partagent (`corpsQuiPorte`) : les ids des ennemis entre qui choisir lequel
   *  frapper, le corps qui les porte en dernier. AA 67 l.21 ; LDB 14 l.179 ; #7491
   *  `intentionId` = l'intention du clic qui a ouvert ce choix (cf. `OptionsDuClic`). */
  pendingMountTarget: { ids: string[]; intentionId?: IdDIntention } | null;
  /** Temps de jeu : minutes depuis l'époque (Hexenstag 2512 00:00, cf. clock.ts). « Tout est horodaté ». */
  gameTime: number;
  // ── Voyage & nourriture (#T2) ──
  /** Carte du monde du projet courant (graphe de lieux/routes, éditable) — null si le projet n'en a pas. */
  worldMap: import('./worldMap').WorldMap | null;
  /** Les tenants des nœuds de la carte que les ops `changerDeTenant` et les biens des héros (`poserLesBiensDuHeros`) ont
   *  posés (`noyau/tenueFlow.ts`), par `cleDuNoeud` ;
   *  le reste se lit à la carte (`tenantDe`). #5473 */
  tenants: import('../engine/factions').TenantsPoses;
  /** Les Entreprises des établissements de la carte, par `cleDuNoeud` : ce que chaque héros y a investi et la dette qui
   *  court (`noyau/entreprises.ts`). ADE3 06 l.22-24 ; ADE3 07 l.13 */
  entreprises: Record<string, import('./entreprises').Entreprise>;
  /** L'entente des factions que leurs actes (`noyau/ententes.ts`) et l'op `poserAttitude` (`noyau/tenueFlow.ts`) ont fait bouger ; le
   *  reste se lit au catalogue de la partie (`attitudeEnvers`). MyEdO/game#5473 ; MyEdO/game#7194 */
  ententes: import('../engine/factions').EntentesPosees;
  /** Ce que les factions pensent des compagnies de la partie que leurs actes ont fait bouger, par id de compagnie (`noyau/ententes.ts`) ; le
   *  reste vaut leur faction (`attitudeEntre`). MyEdO/game#7712 */
  reputations: import('../engine/factions').ReputationsPosees;
  /** Les accords en cours entre les factions, et avec les compagnies de la partie (`noyau/accords.ts`). MyEdO/game#7712 */
  accords: readonly import('../engine/accords').AccordConclu[];
  /** Les propositions d'accord faites il y a peu, celles qui attendent leur réponse et celles qu'on a refusées (`noyau/accords.ts`). MyEdO/game#7712 */
  pourparlers: readonly import('../engine/accords').Pourparler[];
  /** Le fret des lieux de la carte, par id de lieu : les lots que l'op `apporterDuFret` y a posés et que les prix en fret y
   *  prennent (`noyau/etatsDesLieux.ts`). Lustria 86 l.40 ; MyEdO/game#5480 */
  fretDesLieux: Record<import('../lib/idDeLieu').IdDeLieu, import('../engine/cargo').CargoLot[]>;
  /** L'échange de ravitaillement des lieux de la carte, par id de lieu, signé : les imports (+) et les ventes (−) de
   *  l'op `echangerDuRavitaillement`, que `ravitaillementDuLieu` additionne ; purgé à l'ouverture de la période
   *  suivante (`purgeAdventureEffects`). Lustria 86 l.37, l.40 ; MyEdO/game#5480 */
  ravitaillementEchange: Record<import('../lib/idDeLieu').IdDeLieu, number>;
  /** Les mécènes des colonies, par id de lieu : la Faveur due au mécène (op `faveurAcquise` à `mecene`), effacée quand elle
   *  est rompue (`breakFavor`). Lustria 86 l.38 ; MyEdO/game#5480 */
  mecenes: Record<import('../lib/idDeLieu').IdDeLieu, import('../engine/factions').MeceneDuLieu>;
  /** Les ruines annoncées des colonies, par id de lieu : posées par l'op `peserSurLeLieu`, elles tombent à l'ouverture
   *  de la période suivante (`tomberLesRuines`), où que se tienne son interlude, à moins qu'un Effet `leverLaRuine` ne les lève.
   *  Lustria 87 l.15 ; MyEdO/game#5480 */
  ruinesAnnoncees: Record<import('../lib/idDeLieu').IdDeLieu, true>;
  /** Les blocus des ports, par id de lieu : posés par l'op `peserSurLeLieu`, ils refusent l'appareillage depuis ce lieu et
   *  la Condition `blocus` ; purgés à l'ouverture de la période suivante (`purgeAdventureEffects`) ou levés par l'Effet
   *  `leverLeBlocus`. Lustria 87 l.75 ; MyEdO/game#5480 */
  blocus: Record<import('../lib/idDeLieu').IdDeLieu, true>;
  /** Les lieux dont le Guet est renforcé, posés par l'op `peserSurLeLieu`, lus au tirage de sa présence dans toute la ville
   *  (`auTraitDuLieu`) ; purgés à l'ouverture de la période suivante (`purgeAdventureEffects`). DSLF 084 l.18 */
  guetRenforce: Record<import('../lib/idDeLieu').IdDeLieu, true>;
  /** Les régions que Morrslieb a corrompues, par id de région : la nature de leur corruption, un phénomène arcanique
   *  (`noyau/corruptionDesRegions.ts`). VDM 85 l.29-31 ; MyEdO/game#8084 */
  regionsCorrompues: Partial<Record<import('../lib/idDeLieu').IdDeRegion, Id<'phenomeneArcanique'>>>;
  /** Les chefs que la partie a perdus ou remplacés et les morts à remplacer des lieux de la carte, par id de lieu
   *  (`noyau/garde.ts`, `noyau/chefsDePoste.ts`). MyEdO/game#7672 */
  postesDesLieux: Record<import('../lib/idDeLieu').IdDeLieu, EtatDesPostes>;
  /** Les villes gouvernées telles que la partie les a changées, par id de lieu (`noyau/villes.ts`). MyEdO/game#7769 */
  villes: Record<import('../lib/idDeLieu').IdDeLieu, EtatDeVille>;
  /** Les trésors des factions que la partie a changés, en sous de cuivre (`noyau/bourseDuLieu.ts`). MyEdO/game#6075 */
  tresors: Partial<Record<Id<'faction'>, number>>;
  /** L'état posé aux lieux de la carte, par id de lieu : la minute de jeu où finit chacun des siens, posé par l'op
   *  `poserLEtatDuLieu`, lu par la récolte, l'eau et les auberges du lieu (`noyau/etatsPosesDesLieux.ts`). RM 48 l.67 ; LDB 48 l.708 ; LDB 49 l.20 ; ADE3 64 l.21 */
  etatsPosesDesLieux: Record<import('../lib/idDeLieu').IdDeLieu, Partial<Record<import('../data/schemas/grammaire/valeurs/enums').EtatPoseAuLieu, number>>>;
  /** Le dernier jour de campagne (`dayIndex`) où le groupe a cherché la contrebande, par id de lieu
   *  (`chercherLaContrebande`). MyEdO/game#7473 */
  recherchesDuMilieu: Record<import('../lib/idDeLieu').IdDeLieu, number>;
  /** Le dernier Marchandage fait à chaque établissement d'un lieu : son jour, et la variation de prix qu'il donne à l'achat et à
   *  la vente (`variationConsignee`). CRB 028 l.182 */
  marchandagesDesLieux: Record<import('../lib/idDeLieu').IdDeLieu, Record<string, { jour: number; achat: number; vente: number }>>;
  /** Ce que les parties de taverne du jour ont laissé à chaque habitué, en sous de cuivre, par lieu et profil (`bourseDeLAdversaire`). */
  boursesDesHabitues: Record<string, { jour: number; sous: number }>;
  /** La jungle qui avance sur les colonies, par id de lieu : les Déforestations encore dues avant toute Construction,
   *  posées par l'op `jungleQuiAvance`, décomptées par l'op `defricher`, lues par la Condition `jungle`. Lustria 87 l.91 ;
   *  MyEdO/game#5480 */
  jungle: Record<import('../lib/idDeLieu').IdDeLieu, number>;
  /** Overlay carte du monde ouvert (exploration). */
  worldMapOpen: boolean;
  /** Le départ que le groupe prépare (`preparerLeDepart.ts`) : sa fenêtre tient la main tant qu'il est là. MyEdO/game#5602 */
  preparation: import('./preparerLeDepart').DepartEnPreparation | null;
  /** Les affiches de recrutement des compagnies, lues chaque jour (`suivreLesAffiches`). MyEdO/game#5602 */
  affiches: import('./recrutement').AfficheDeRecrutement[];
  /** Ceux qui sont prêts à partir, chacun à son lieu et à son poste, jusqu'à leur départ. MyEdO/game#5602 */
  candidats: import('./recrutement').CandidatALaRoute[];
  /** Le cadre que montre la carte (`mondeEnVue`), posé par `changerDeCadre` : `cadre`, l'id d'une ville à plan
   *  (`Region.plan`) ou `null` au monde, choisi quand le groupe se tenait au cadre `duGroupe` ; le cadre du groupe
   *  (`cadreDuGroupe`) quand il en a changé depuis, ou sans choix (`null`). MyEdO/game#4277 */
  cadreDeLaCarte: { cadre: import('../lib/idDeLieu').IdDeRegion | null; duGroupe: import('../lib/idDeLieu').IdDeRegion | null } | null;
  /** L'écran du lieu tient la main (`lieuEnVue`) ; « Explorer » le ferme sur la scène du lieu. */
  lieuOuvert: boolean;
  /** Minute de jeu (`gameTime`) depuis laquelle le groupe se tient dans la scène courante ; `null` en route ou entré
   *  en scène en plein voyage. Lue par `runDailyUpkeep` (`veilleursDeLaScene`). LDB 09 l.265 */
  enSceneDepuis: number | null;
  /** Voyage en cours/interrompu (progression km — « Reprendre le voyage » après une embuscade). */
  travelPlan: import('./devisDeTrajet').TravelPlan | null;

  /** La cadence choisie en dernier (`fixerLaCadence`), que prend chaque départ qui n'en nomme pas une. MyEdO/game#4173 */
  cadenceDeVoyage: import('./voyageCadence').VoyageCadence;
  /** Récapitulatif du dernier segment de voyage (audit M4) — modale à l'arrivée/interruption. */
  travelRecap: import('./devisDeTrajet').TravelRecap | null;
  /** Dernier jour (index d'horloge) traité par l'entretien quotidien (rations/faim) — anti-double-comptage. */
  lastUpkeepDay: number;
  /** Jour de la dernière aube traitée pour la réserve et les bêtes hors du groupe. */
  derniereAubeDeLaReserve: number;
  /** Fenêtres d'exposition ouvertes. LDB 20 l.200 */
  etatDeContagion: EtatDeContagion;
  /** Budget d'heures de voyage CONSOMMÉ le jour calendaire courant (#340) — SOURCE UNIQUE keyée sur
   *  `dayIndex(gameTime)`, remise à zéro au franchissement de jour. `foot`/`mount`/`roule` = heures à pied, en
   *  selle, en véhicule (absente : aucune) déjà parcourues aujourd'hui (le budget RAW de 6 h se compte PAR JOUR, tous modes) ;
   *  `marched` = la marche forcée du jour a déjà été testée (un seul Test de Résistance/jour, LDB 51 l.195). */
  travelDayHours: { day: number; foot: number; mount: number; roule?: number; marched: boolean };
  /** Dernier jour calendaire (index d'horloge) où une NUIT a été jouée (`sleepParty`/`buildNightCascade`), ou dormie
   *  par le groupe au monde sous un tour de campagne (`runDailyUpkeep`, MyEdO/game#7163) — garde de la « nuit forcée » maison (#340) : un jour franchi au-delà sans sommeil coûte 1 Exténué. */
  lastNightDay: number;
  /** Départ de voyage BLOQUÉ par la porte d'heure (maison `voyage-heure-de-depart`, #340) : terre/fleuve
   *  de nuit → « Attendre l'aube » (nuit jouée) ou annuler. `null` = pas de départ en attente. */
  pendingDeparture: { mode: import('../engine/travel').TravelMode; cause: 'nuit' | 'budget'; dawnAt: number } | null;
  /** Navire de campagne PERSISTANT (MDG 59-77) — porte son `vehicleId` et son MORAL (recalculé chaque
   *  semaine par l'entretien quotidien via `tickCampaignVesselWeek`). `null` hors campagne navale. */
  vessel: CampaignVessel | null;
  /** Registre UNIQUE des Possessions (#615, SOCLE POSSESSIONS §6) — bêtes/serviteurs/véhicules/navires/
   *  engins, hors héros de `party`. Aucun mirroir par kind ; `possessionsFlow.ts` en est la plomberie. */
  possessions: Possession[];
  /** Les objets posés au sol (#3741), par l'id du décor de la scène qui les montre (`poserLObjet`) : l'objet posé puis le
   *  contenu de son contenant, uids et état intacts. Le funnel de retrait des entités (`removeEntities`) retire l'entrée
   *  du décor retiré. */
  objetsAuSol: Record<string, ItemInstance[]>;
  /** Écran PORT ouvert (services au navire à quai — MDG 79) : réparation/carénage/Améliorations +
   *  commerce (offres d'achat générées à l'escale). `null` = fermé. */
  port: import('./portFlow').PortState | null;
  /** Ce que chaque compagnie a entendu dire (`noyau/rumeurs.ts`), chaque rumeur chez son porteur : celles de prix
   *  (MSRC 40 l.174), gagnées au marché, à l'auberge et en route, qui ne valent qu'à la vente de leur compagnie au Lieu désigné ;
   *  celles de site et de détenteur, qui passent d'une compagnie à une autre. Celles de la compagnie du groupe se relisent au
   *  carnet (`carnetEnVue`). MyEdO/game#7023 ; MyEdO/game#7128 */
  rumeurs: import('./rumeurs').Rumeur[];
  /** Altérations TEMPORAIRES du marché des ports (op `marcheDuPort`), lues par le port ouvert (`currentPort`) :
   *  levées au départ du navire (`escale`) ou à leur échéance d'horloge. MDG 79 l.171, l.174, l.177, l.181 */
  alterationsDuMarche: import('../engine/seaVoyage').AlterationDuMarche[];
  /** Écran MARCHÉ TERRESTRE ouvert (commerce de cargaison à un Lieu `market` de la carte — MSRC 40 l.3) :
   *  offres d'achat générées à l'arrivée. `null` = fermé. */
  landMarket: import('./marcheTerrestre/etat').LandMarketState | null;
  /** Les parts, en sous, ou en pour cent d’une vente, que les joueurs ont réglées de chaque partage en vue (`reglerLaPart`), la dernière réglée d'abord. MyEdO/game#3004 */
  partsReglees: Partial<Record<import('./bourseFlow').MotifDePartage, Record<import('./designations').IdDeHeros, number>>> | null;
  /** Les étals (halle, port) déjà ouverts ce jour, tels que la compagnie les a laissés (`rangerLEtal`). MSRC 40 l.23 */
  etalsDuJour: import('./etalLotFlow').EtalDuJour[];
  /** MDG 80 l.5 */
  pendingSeaActivities: import('./seaActivities').PendingSeaActivities | null;
  /** Permission de RELÂCHE À TERRE en attente de CHOIX, posée à l'accostage AVANT l'événement de
   *  port (MDG 79 l.164). */
  pendingShoreLeave: PendingShoreLeave | null;
}

/** L'état et les actions du jeu (#2817 D5) : ce que reçoivent les flux du noyau. */
export type Jeu = EtatDeJeu & ActionsDuNoyau;

/** L'état tel que le lisent la vision du groupe et les passifs projetés : du tour de campagne, ses seuls trajets. */
export type EtatObserve = Omit<EtatDeJeu, 'tourDeCampagne'> & { tourDeCampagne: Pick<TourDeCampagne, 'trajets'> | null };

