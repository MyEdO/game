/**
 * LA MACHINERIE DU NOYAU (#3370) : les écritures de l'état qu'aucun siège n'envoie. Elles ne sont pas des verbes
 * (`ActionsDuNoyau`) : ni `Intention`, ni `VERBES`, ni `GesteDuNoyau` ne les nomment. Seul un `Get<JeuDuNoyau>` les
 * atteint, celui des fabriques (`creerActionsDuNoyau`) et des flux qui les appellent.
 */
import type { DocumentRemis } from './campagne';
import type { SignalDeSuite } from './effets/marche';
import type { Combatant, ContexteDeTest } from '../engine/types';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { JournalTenu } from './journal';
import type { StakeRef } from '../data';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import type { MassBattleSpec } from '../engine/massBattle';
import type { LignesDesArmees, SuiteDeBataille } from './chocDeBataille';
import type { PossessionInput } from '../engine/possession';
import type { CandidatDuTest, JetDuGroupe } from './pendings/test';
import type { SoinPret } from './pendings/soin';
import type { PendingDesignationHeros, PorteAEnfoncer, TestEtendu } from './pendings/testEtendu';
import type { Scene } from './monde/scene';
import type { Pt } from './monde/path';
import type { CampsDeLaRencontre } from './compagnies';
import type { VerdictDePoursuite } from '../engine/pursuit';
import type { PoseDuScenario } from './scenariosDeBataille';
import type { IdDeCombattant, IdDeHeros, IdDePossession, IdDEntiteDeScene, IdDeFouille, IdDeTireurRapide, IdDIntention } from './designations';
import type { OpenRestOpts } from './chambresDuRepos';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { BattleClickOpts, OptionsDuClic } from './targetingModes';
import type { Jeu, NetState, PaquetALancer, PendingInteract } from './etat';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { BrouillonTire } from './creation/creationEnCours';
import type { JetDeSource } from './rollSeam';
import type { IdDeCompagnie } from './designations';
import type { CreatorDraft } from './creation/tiragesDuBrouillon';
import type { StepId } from './creation/choixDuBrouillon';
import type { GesteDuBrouillon } from './creation/pagesDeLaCreation';
import type { Dir8 } from '../geometry/dir8';

export interface MachinerieDuNoyau {
  // ── Ids du monde ──
  /** Forge un id du monde au compteur de l'état (`idsDuMonde.ts`, #2907). */
  forgerUnId: FabriqueDId;
  /** Avance le compteur au-delà de tout id du monde que `valeur` porte, sans jamais le reculer (`idsDuMonde.ts`, #5219) :
   *  appelée sur ce qui entre dans l'état venu d'ailleurs (`fixerLeGroupe`). */
  marquerLesIdsPortes: (valeur: unknown) => void;
  /** Laisse `PLAGE_D_IDS` ids à une partie qui part jouer hors du monde, et en rend le premier rang (`idsDuMonde.ts`,
   *  MyEdO/game#5325). */
  reserverDesIds: () => number;
  /** Compte un combat qui s'ouvre (`combatsOuverts`, `idsDuMonde.ts`, #3009) : appelée par la seule naissance d'un
   *  `battle` (`combat/ouverture.ts`), avant sa pose. */
  marquerUnCombatOuvert: () => void;
  /** Le prochain brouillon de la suite de la partie et son porteur (`creationEnCours.ts`), dont il avance le rang : écrivain
   *  unique de `suiteDesBrouillons`. #5717, #6048 */
  tirerUnBrouillon: () => BrouillonTire;
  /** Le brouillon `depart` mené par les défauts de la création jusqu'à l'étape `jusqua` (`remplirJusquAuTirage`), chaque
   *  tirage par la porte des jets au porteur de la levée, qu'aucun siège ne tient (`Jeu.levee`) ; ou le refus d'une étape.
   *  #6118 */
  leverLeBrouillon: (depart: CreatorDraft, jusqua: StepId) => CreatorDraft | { refus: RaisonDuRefus };
  /** Le brouillon `depart` après le seul tirage `tirage`, joué par la porte des jets au porteur de la levée (`Jeu.levee`),
   *  pour un générateur qui fait lui-même ses choix. #6121 */
  leverLeTirage: (depart: CreatorDraft, tirage: GesteDuBrouillon) => CreatorDraft;
  /** Ce que rend `mener`, dont les levées bâtissent une même recrue : leurs dés font une seule entrée du journal
   *  (`tirages`), marquée selon la compagnie `compagnie` qu'elle rejoint. MyEdO/game#7529 */
  leverUneRecrue: <T>(mener: () => T, compagnie?: IdDeCompagnie) => T;
  /** Le dé `jet` du plan de carrière du héros placé `heroId`, tombé sur place par la porte des jets, pour un projet qui suit
   *  le plan par son canal (`suivreLePlan`) ; rend sa face. #7589 */
  leverLeDeDuPlan: (heroId: string, jet: JetDeSource) => number;
  // ── Horloge ──
  /** Écrivain UNIQUE de l'avance de `gameTime` : pose l'horloge, tire les effets programmés échus
   *  (`fireScheduledEffects`, #668), joue les échéances `onHorloge` puis dissipe les effets à durée d'horloge échus (`purgeSurAvanceDHorloge`, #1599).
   *  `campeurs` : les ids de ceux qui passent ce temps au feu d'un camp. VDM 61 l.22
   *  Rend `MAIN_RENDUE` quand ce qu'il tire tient la main. #4987 */
  avancerLHorloge: (minutes: number, campeurs?: readonly string[]) => SignalDeSuite;
  /** Avance l'horloge in-game de `minutes` (no-op si ≤ 0) par `avancerLHorloge`, puis ce qui la suit hors combat (#T3 cascade) ; même signal. */
  avancerLeTemps: (minutes: number) => SignalDeSuite;
  // ── Lancement de scène ──
  /** `narratif` : couche narrative du projet, posée AVANT l'entrée en scène — la Psychologie à la
   *  rencontre y résout les presets de PNJ (#1882). Absente = couche vidée. `heure` : minute du jour où l'état neuf
   *  s'ouvre, le jour de `campaignStart` ; absente = l'heure de `campaignStart`. */
  lancerLaScene: (scene: Scene, narratif?: NarratifBlock, heure?: number) => void;
  /** Enregistre plusieurs scènes (projet multi-scènes) puis démarre l'entrée. `worldMap` = carte du
   *  monde du projet (#T2, projet v2) — null/absent : pas de voyage dans ce projet. */
  chargerLeProjet: (paquet: PaquetALancer) => void;
  /** Pose les compagnies de départ de la carte de l'état (`MapPlace.compagnies`), lu par `poserLeDepart` : à celles des
   *  factions `humaines`, une compagnie sans profil, celle du groupe pour la première. MyEdO/game#5585 ; MyEdO/game#5215 */
  poserLesCompagniesDeDepart: (humaines?: readonly string[]) => void;
  /** Pose le départ de la carte de l'état, seule couture de toute ouverture d'une partie sur une carte (`ouvrirAuGroupe`,
   *  `chargerLeProjet`) : le groupe au lieu de la scène d'entrée `entree`, sinon au lieu de départ de la carte
   *  (`WorldMap.depart`), sinon sur aucun lieu, puis les compagnies de départ (`poserLesCompagniesDeDepart`) tant
   *  qu'aucune n'est posée, les factions `humaines` à des compagnies sans profil. MyEdO/game#7148 ; MyEdO/game#5215 */
  poserLeDepart: (entree?: string, humaines?: readonly string[]) => void;
  /** Pose le groupe `p` en bloc, engagé entier : la taille du groupe monte à sa longueur, jamais ne descend (#5250) ;
   *  refusé si la faction de sa compagnie ne l'admet pas (`refusDeLaBande`). MyEdO/game#5215 */
  fixerLeGroupe: (p: Combatant[]) => void;
  /** Change de scène vers `sceneId` du registre, au point d'entrée `entry` ou à la case `pos` (`transitionBack`) ;
   *  appelé par les Effets de scène, l'arrivée d'un trajet, la mer et l'entrée à un point d'intérêt du lieu. */
  quitterLaScene: (sceneId: string, entry?: string, pos?: Pt) => void;
  /** Enregistre la scène construite `scene` et y fait entrer le groupe en gardant le monde (`quitterLaScene`), neuve
   *  sauf si elle est du projet de la partie (`Jeu.campaignDoc`), la met à l'écran (`screen: 'campaign'`), puis lance le combat direct `combat` s'il est donné (`lancerLeCombat`) : le pont
   *  d'un combat en mer et l'entrée de la porte de l'hôte (`entrerDansLaSceneConstruite`). */
  entrerDansLaScene: (scene: Scene, combat?: Parameters<MachinerieDuNoyau['lancerLeCombat']>, entree?: string) => void;
  /** Ouvre un interlude de N semaines (Effet d'éditeur `interlude` ou appel direct). */
  ouvrirLInterlude: (weeks?: number) => void;
  /** « Dormir / Se reposer N jours » (hors combat) : repos de `days` journée(s) — retire l'Exténué,
   *  soigne des Blessures (l.380 volet a Résistance +20 → DR+BE, ET volet b +BE/jour) et déclenche les
   *  cauchemars des héros marqués (LDB 16/18/21). `days` par défaut = 1 (une nuit). */
  reposerLeGroupe: (days?: number) => void;
  /** Ouvre la modale de Repos sur l'offre `opts` que l'appelant nomme (`ouvrirLeRepos`, `ouvertureDuRepos.ts`). */
  offrirLeRepos: (opts: OpenRestOpts) => void;
  /** Reprise après un changement de Cadence de combat en plein combat (passage en Auto/Rapide) :
   *  ré-entre la boucle (auto-résolution de modale + tour de l'IA). No-op en manuel / hors combat. */
  reprendreLaCadence: () => void;
  // ── Combat ──
  /** Lance le combat de la rencontre `encounterId` ; `opts.camps`, les compagnies qui en tiennent les camps (#5252,
   *  MyEdO/game#5753) ; `opts.poursuite`, le verdict de la poursuite qui y mène (`entrerParLaPoursuite`) ; `opts.scenario`,
   *  le scénario tiré pour elles (`poserLeScenario`, MyEdO/game#5215) ; `opts.convoi`, la cargaison du convoi y est en jeu (`Jeu.cargoRaid`, #327). Il attend
   *  les naissances de la scène (`confierAuxNaissances`, #7589). */
  lancerLeCombat: (encounterId: string, onVictory?: Flow, opts?: { noSurprise?: boolean | 'groupe'; camps?: CampsDeLaRencontre; poursuite?: VerdictDePoursuite; scenario?: PoseDuScenario; convoi?: boolean }) => void;
  /** Fait entrer en renfort, dans la bataille en cours, les membres de la rencontre `encounterId` qui n'y sont pas. MyEdO/game#5211 */
  faireEntrerLaRencontre: (encounterId: string) => void;
  /** La garde ou les poursuivants de l'Activité `fouille` sont franchis (Effet `franchirLaGarde`) : une poursuite répondue, ou
   *  la voie du site libre jusqu'à la vague suivante, ou, avant d'y entrer, cette défense levée de toute visite. Lustria 84 l.44-51, Lustria 85 l.27-51 ; MyEdO/game#7442 */
  franchirLaGarde: (fouille: IdDeFouille) => void;
  /** Amorce une bataille de masse, de suite `suite`, et bascule sur sa vue. */
  amorcerLaBataille: (spec: MassBattleSpec, suite?: SuiteDeBataille, lignes?: LignesDesArmees) => void;
  /** Passe de la phase pré-bataille (Discours/Planification) aux Rounds de bataille. */
  engagerLaBataille: () => void;
  /** Ouvre le Test étendu `label` que jette `jet` : une étape par Round, jusqu'à `drCible`, depuis le `total` acquis ; `sansRenoncement` : son jeteur ne l'arrête pas. LDB 12 l.170-200 */
  ouvrirLeTestEtendu: (opts: { jet: JetDuGroupe; label: string; candidats?: CandidatDuTest[]; contexte?: ContexteDeTest; stake?: StakeRef } & Pick<TestEtendu, 'drCible' | 'tentativesMax' | 'flag' | 'outcome' | 'minutesParRound' | 'maladresse'> & Partial<Pick<TestEtendu, 'total'>> & { sansRenoncement?: true }) => void;
  /** Enfoncer une porte à PLUSIEURS (EDO Appendice 2) : ouvre le flux (objet BE/B) ; chacun frappe. */
  enfoncerLaPorte: (opts: { label: string; doorBE: number; doorB: number; heroIds: IdDeHeros[] } & Pick<PorteAEnfoncer, 'flag' | 'verrou' | 'reussite' | 'rounds'>) => void;
  /** Le cap à l'entrée en combat des combattants `ids`, tous sans eux. */
  orienterLesCombattants: (ids?: readonly string[]) => void;
  orienterSelonLeChemin: (id: IdDeCombattant, path?: Pt[] | null) => void;
  orienterVers: (qui: Combatant, autre: Combatant) => void;
  // ── Le clic du champ en combat : `cliquerLaCase` les joue, et un geste différé s'y relance ──
  /** Le clic d'un combattant, au mode de ciblage courant (`currentTargetingMode`), ou la cible du Tir rapide dont la
   *  visée est armée (`preemptAiming`). */
  cliquerLeCombattant: (id: IdDeCombattant, opts?: BattleClickOpts) => void;
  /** Le clic d'une case libre : le commit-case du mode de ciblage courant, sinon le déplacement de l'actif (aperçu,
   *  puis commit), la Course, ou le Désengagement de l'actif Engagé. */
  cliquerLaCaseDuCombat: (pt: Pt, opts?: OptionsDuClic) => void;
  // ── Commits de clic : le clic du champ (`cliquerLeCombattant`, `cliquerLaCaseDuCombat`) les appelle ──
  /** Tir rapide (LDB 11 l.97-103), avant les tours du Round : la visée armée prend sa cible, puis la boucle rappelle le geste ; le tir
   *  se résout par la modale de jet normale et épuise le tour normal du tireur (Action + Mouvement). */
  declencherLeTirPreventif: (heroId: IdDeTireurRapide, targetId: IdDeCombattant) => void;
  /** Pilonnage INDIRECT : dépose le point d'impact choisi (clic-case du placeur 'siege') et ouvre la modale
   *  de tir de la pièce indirecte servie (`AttaqueDue.siege`). Cf. `poserLePointDImpact` (combat/gestes/attaque). */
  poserLePointDImpact: (pt: Pt) => void;
  /** Balayage (Frappe Mortelle, LDB 14 l.9) : enchaîne l'attaque sur une cible adjacente (ouvre une
   *  modale d'attaque standard) ; borné à BCC enchaînements. */
  frapperEnBalayage: (targetId: IdDeCombattant) => void;
  /** Maniement de deux armes (LDB 10 l.763-769) : 2ᵉ frappe (main secondaire) contre la cible choisie. */
  frapperDeLaSecondeArme: (targetId: IdDeCombattant) => void;
  /** Guérison (LDB 09-Compétences) — ouvre la modale de soin EN COMBAT (soi/allié adjacent). */
  ouvrirLaGuerison: (targetId: IdDeCombattant, voulu?: SoinPret) => void;
  /** Ouvre l'étape du Test de Course vers `dest`, par `chemin` ou par le chemin du clic-sol (`resolveMovement`). LDB 15 l.41 */
  ouvrirLaCourse: (dest: Pt, chemin?: readonly Pt[]) => void;
  /** Bordée (« Tir de batterie », MDG 73 l.73) : ouvre la modale du Test d'équipage des Artilleurs sur `targetId`. */
  ouvrirLaBordee: (shipId: IdDeCombattant, targetId: IdDeCombattant) => void;
  /** « Au Contact » (LDB 62 l.174, Option « Longueur d'arme ») : Test opposé de Corps à corps + choix du vainqueur. */
  ouvrirLAuContact: (targetId: IdDeCombattant) => void;
  /** Empoignade (LDB 14 l.159) : action à son tour entre deux Empoignés ; `membre`, la gratuite de Tentacule qui la paie
   *  au lieu de l'Action (LDB 85 l.405). */
  ouvrirLEmpoignade: (targetId: IdDeCombattant, membre?: string) => void;
  // ── La barre de l'actif : ses verbes (`VerbesDeLaBarre`) les appellent ──
  /** ARMEMENT du garde-fou « tour gâché » : le 1er geste de fin de tour EMPREINT l'économie du tour
   *  (`turnEconomyStamp`), le 2ᵉ passe la main (`terminerLeTour`). */
  armerLaFinDuTour: () => void;
  /** Pose (`actionId`) ou dissout (`null`) l'intention locale du propriétaire de l'état (`localIntent`), sans verdict :
   *  l'armement d'une offre jugée (`armerLOffre`) et le désarmement (`desarmerLeMode`). */
  poserLIntention: (actionId: IdDIntention | null) => void;
  // ── Navire ──
  /** Manœuvre NAVALE (MDG 59-70) : vire le cap (`Dir8`) du navire `shipId` de `turnSteps` crans de 45°
   *  (>0 = tribord/droite, <0 = bâbord/gauche) → re-mappe d'un coup TOUS ses arcs de bordée. */
  virerLeNavire: (shipId: IdDeCombattant, turnSteps: number) => void;
  /** Avance la coque `shipId` ET son équipage (à bord, formation rigide) de `cases` tuiles le long du cap
   *  courant (`capEnCombat`, MDG 67), ou `vers` où un courant l'entraîne (MDG 67 l.65). Clampe aux bornes de scène. Une coque terrestre passe par-dessus `traverseId`, qui ne
   *  l'arrête pas. `aReculons` : à l'opposé de son cap, qu'elle garde. Renvoie les cases réellement parcourues. */
  avancerLeNavire: (shipId: IdDeCombattant, cases: number, vers?: Dir8, traverses?: readonly IdDeCombattant[], aReculons?: boolean) => number;
  // ── Effets de scène ──
  ouvrirLeMarchand: (entityId: IdDEntiteDeScene) => void;
  /** Remet un document : l'estampille d'une remise neuve (`remise`). */
  remettreLeDocument: (doc: DocumentRemis) => void;
  /** Ouvre la DÉSIGNATION d'un héros (Effet `designerHeros`, EDO 16 l.17) : `false` sans héros vivant — rien
   *  à désigner, la suite se joue sans suspension. */
  ouvrirLaDesignation: (p: PendingDesignationHeros) => boolean;
  // ── Héros et possessions ──
  /** Accorde une Faveur (Activité à contrepartie / événement du Tableau / Effet `grantFavor`). */
  accorderLaFaveur: (heroId: IdDeHeros, level: import('../engine/favor').FavorLevel, owedTo: string, desc: string, sens: import('../engine/favor').SensDeFaveur) => void;
  /** Dénoue le vol terrestre GRADUÉ (#327) : applique la perte d'Enc du convoi selon l'issue
   *  (`applyLandCargoRaid`, params maison) et éteint `cargoRaid`. No-op hors vol en cours. */
  denouerLeVol: (outcome: import('../engine/cargo').CargoRaidOutcome) => void;
  /** Ajoute une Possession au registre (`uid` attribué par scan) — renvoie l'uid. */
  ajouterLaPossession: (p: PossessionInput) => string;
  /** Ajoute un trait appris (`learnedTraits`, nature `bete`). */
  apprendreLeTrait: (uid: IdDePossession, traitId: string, valeur?: number) => void;
  // ── Tirage ──
  /** Réensemence le RNG de combat (déterminisme des tests + future coop réseau). */
  ensemencerLeTirage: (seed: number) => void;
  // ── Journal ──
  /** Action canonique UNIQUE composant `journal` (pousse `msg`, ou toutes les `msg[]` dans l'ordre, un texte en
   *  entrée `ligne`, et n'en garde que les 40 dernières et, avant elles, les 160 que le groupe a pu lire ; archive chaque fait du tour à `faitsDuTour`), portée par `porteur`, un héros ou une compagnie — ticket #319 : tout site de
   *  `journal: [...journal.slice(-40), …]` route ICI. Rend le rang de la première entrée écrite (`lignesAuJournal`). */
  ecrireAuJournal: (msg: EntreeDuJournal | EntreeDuJournal[], porteur?: string) => number;
  /** Remplace le journal de la partie et ses repères par `tenu`, ceux que garde la compagnie qui y prend le groupe (`Compagnie.memoire`,
   *  `donnerLeGroupe`). MyEdO/game#5325 */
  reprendreLeJournal: (tenu: JournalTenu) => void;
  // ── Réseau (`reseau.ts`) ──
  /** Pose la session coop `net` ; rien si c'est déjà elle. */
  poserLeReseau: (net: NetState) => void;
  /** INVITÉ : enrobe dans l'état chaque action de `GUEST_INTENTS` (`emettreIntentInvite`), `envoyer` recevant ses
   *  arguments passés par `sanitizeIntentArgs` ; sans effet si déjà enrobé. */
  transmettreLesIntentions: (envoyer: (action: string, args: unknown[]) => void) => void;
  /** Repose les actions d'origine ; sans effet quand rien n'est enrobé. */
  restaurerLesIntentions: () => void;
  // ── Le clic d'une case en exploration (`cliquerLaCase`) les joue ──
  /** Le pas d'une case du groupe vers `pt`, refusé hors d'une case voisine à pied (`pasDuGroupe`). */
  deplacerLeGroupe: (pt: Pt) => void;
  /** SAUT par-dessus un gouffre au pas `indice` d'un chemin de marche (`chemin[indice]`, depuis la case du
   *  groupe) : élan, `planJump`, refus nommé. Rend `true` si la marche continue (saut sans Test), `false`
   *  si elle s'arrête (refus, ou Test de saut ouvert : le joueur reclique pour continuer). */
  sauter: (chemin: readonly Pt[], indice: number) => boolean;
  interagirAvecLEntite: (entityId: IdDEntiteDeScene) => void;
  poserLInteraction: (pending: PendingInteract | null) => void;
}

/** Le catalogue que la partie possède (#5063), posé par son propriétaire (`ouvrirLeProprietaire`). */
export interface CatalogueDeLaPartie {
  readonly catalogue: Catalogue;
}

/** L'état, les verbes, la machinerie et le catalogue du noyau : ce que lit le `get` des fabriques et des flux qui
 *  appellent la machinerie. */
export type JeuDuNoyau = Jeu & MachinerieDuNoyau & CatalogueDeLaPartie;

/** Ce qu'un hôte lit d'une partie (`Partie.etat`) : le noyau sans l'écrivain de son journal. #7077 */
export type JeuDeLHote = Jeu & Omit<MachinerieDuNoyau, 'ecrireAuJournal'> & CatalogueDeLaPartie;

/** Ce qu'une fabrique du noyau rend : une part des verbes et de la machinerie. */
export type FabriqueDuNoyau = Partial<ActionsDuNoyau & MachinerieDuNoyau>;

/** VERROU : aucun nom n'est à la fois un verbe et une machinerie. */
type _Disjoints = [keyof ActionsDuNoyau & keyof MachinerieDuNoyau] extends [never] ? true : ['verbe et machinerie à la fois', keyof ActionsDuNoyau & keyof MachinerieDuNoyau];
const _disjoints: _Disjoints = true;
void _disjoints;
