import type { Camp } from '../engine/relations';
import type { CreationEnCours, LeveeEnCours } from './creation/creationEnCours';
import type { DocumentRemis } from './campagne';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
import type { EtatDIntrigue } from '../data/schemas/grammaire/intrigue';
import type { Geole, Gravite } from '../data/schemas/grammaire/justice';
import type { GameOp } from '../engine/ops';
import type { PlayerText } from '../i18n/playerText';
import type { Abattu } from '../engine/abattus';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import type { TenueDeLaReserve } from '../engine/magic';
import type { CauseDuDeces, Combatant, ItemInstance } from '../engine/types';
import type { IssueDuGroupe } from '../engine/combat';
import type { Cadence } from '../engine/cadence';
import type { Money } from '../engine/money';
import type { Formula } from '../engine/ops';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { Sexe } from '../data/schemas/grammaire/valeurs';
import type { BattleActionMode } from '../data/schemas/defs/actions';
import type { Dir8 } from '../geometry/dir8';
import type { LocalIntent } from './localIntent';
import type { IdDeCompagnie, IdDeHeros, IdDeHerosPlace, IdDeMembre, IdDeProfil, IdDIntention } from './designations';
import type { ProfilsDeCompagnie } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { Approche } from './approches';
import type { MotifDeLIA, ReglageDuTour, TourDeCampagne } from './tourDeCampagne';
import type { RefusIHM } from './refusVisible';
import type { IdParticipantDeCampagne, ParticipantDeCampagne } from './participantsDeCampagne';
import type { EtatDeSequence } from './sequenceContract';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { MoveSnapshot } from './monde/combatGeometry';
import type {
  BattleZone,
  PoseDeZone,
  PartDeZone,
  Teleportation,
} from './monde/zones';
import type { InterludeState, BankDeposit, PendingActivity } from './interludeFlow';
import type { Favor } from '../engine/favor';
import type { VieDeChef } from '../engine/vieDeChef';
import type { MassBattleState } from './massBattleFlow';
import type { SceneMutation } from './monde/sceneInstance';
import type { ClueState } from './monde/clues';
import type { ActorAim, JournalDeCombat } from './combatLog';
import type { EntreeDuJournal, FaitDuTour } from '../engine/journal';
import { campaignStart, dayIndex, jourDeLaDerniereAube } from '../engine/clock';
import { t } from '../i18n';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE, type AdversaireDuCombat } from './compagnies';
import type { Possession } from '../engine/possession';
import type { MerchantState, MerchantStocks } from './merchantFlow';
import type { ModificateurDuMarcheDIntermede } from './opsDIntermede';
import type { PendingShoreLeave } from './seaVoyageFlow';
import type * as tavernFlow from './tavernFlow';
import type {
  ChargeDeChoc,
  PendingVictory,
  PertesDuMembre,
  PendingLoot,
  PendingTest,
  PendingAttack,
  PendingSiegeAim,
  PendingZoneADeplacer,
  PendingCleave,
  PendingDualStrike,
  PendingShipManeuver,
  PendingShipBattery,
  PendingShanty,
  PendingRenounce,
  PendingDefense,
  PendingDisengage,
  PendingCast,
  PendingExtendedTest,
  PendingForceDoor,
  PendingDesignationHeros,
  PendingEtalLot,
  PendingHeal,
  PendingSurgery,
  PendingCorruption, ExpositionDUnLie,
  PendingCastOpposition,
  PendingCascade,
  ScheduledEffect,
  EtatDialogue,
  SauvegardeSuite,
  Suite,
  DeviationCtx,
  CommandeDOuvrage,
  EffetDuCoup,
} from './pendings';
import type { MedicState } from './acteDeSoin';
import type { PendingRest } from './restFlow';
import type { PendingCouncil } from './shipCrew';
import type { Scene, SceneDeLaPartie, VictoryCondition } from './monde/scene';
import type { RaisonDeLIssue } from './objectifDeBataille';
import type { DialogueTurn } from './monde/dialogueHistory';
import type { Pt } from './monde/path';
import type { HostJet } from './slotsDeJet';
import type { ArgumentsDuReglage } from './reglagesDuJet';
import { initialFields } from './stateFields';
import type { NarratifBlock, OuvertureBlock } from '../data/schemas/defs-scenes/narratif';
import type { ChapitreDepuis, ChapterRecap } from './chapitreRecap';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { EtatDeContagion } from './expositionAMaladie';
import type { EtatDuSite } from './sites';
import type { ChefsDuLieu, EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { HommeDuLieu, PosteDuLieu } from '../engine/effectifs';

/** Source unique des écrans valides — `Ecran` en dérive (`typeof SCREENS[number]`) : un id absent
 *  ici échoue à la garde DEV `__wfrp.screen` (state/devtools.ts) au lieu de router silencieusement
 *  vers un écran blanc (#211). */
export const SCREENS = ['menu', 'party', 'creator', 'campaign', 'editor', 'test', 'interlude', 'coop', 'compendium', 'massBattle', 'gallery', 'webglSpike'] as const;
export type Ecran = typeof SCREENS[number];

/** Postures de tir PRÉ-ARMÉES d'un combattant (`BattleState.stances`) : les champs qu'elles
 *  pré-remplissent sur le `PendingAttack` de son prochain tir. `tirImmobile` — tir IMMOBILE
 *  (`LDB 14 l.70`) ; `dansLeTas` — « Tirer dans le tas » (`LDB 14 l.106`, `l.116`). */
export interface ShootingStance {
  tirImmobile?: boolean;
  dansLeTas?: boolean;
}
/** Champ de posture armable — l'id porté par le registre des actions (`ActionDef.stance`). */
export type ShootingStanceKey = keyof ShootingStance;
/** Un geste différé du tour en cours (#3058, #3059) : décidé par l'IA, ou la frappe du joueur après son approche
 *  (`frappePilotee`) et la Charge qu'elle conduit pas à pas (`chargeDeChoc`), qui portent en `reprise` le geste de l'IA qu'elles ont devancé dans un tour décidé ; « poursuivre »,
 *  la suite du tour sur son budget vivant (#5179). */
export type GesteDeSuite =
  | { kind: 'frappePilotee'; pa: PendingAttack; reprise?: GesteDeSuite }
  | { kind: 'chargeDeChoc'; charge: ChargeDeChoc; reprise?: GesteDeSuite }
  | { kind: 'frappe'; cibleId: string; weaponUid?: string; deuxArmes?: true; charge?: true }
  | { kind: 'poursuivre' }
  | { kind: 'sort'; spellId: string; cibleId: string; supportUid?: string; libre?: true }
  | { kind: 'zone'; spellId: string; centre: PoseDeZone['centre']; supportUid?: string; libre?: true }
  | { kind: 'deplacer'; vers: Pt; thenTargetId?: string; allure: Exclude<AllureDeLIA, 'charge'>; mouvementAvant: number };

/** L'allure que la décision de l'IA porte à son approche (`aiApproachPlan`) : la Marche ou la Course, jouées par le
 *  geste de déplacement du joueur, ou la Charge, jouée par son geste d'attaque (`frappe.charge`). LDB 15 l.35-41 */
export type AllureDeLIA = 'marche' | 'course' | 'charge';

/** Le tour en cours d'une clé : `decide` dit que l'IA l'a décidé (`runEnemyAI` seul le pose), `armements` compte ses
 *  armements, `suite.n` nomme celui qui est en attente, `parquee` dit qu'il a échu sur une main tenue. */
export interface TourEnCours {
  cle: string;
  decide?: true;
  armements: number;
  suite?: { geste: GesteDeSuite; n: number };
  parquee?: true;
  /** Les cases (`tileKey`) que le geste de déplacement a refusées à l'IA ce tour : sa re-décision les écarte (#5042). */
  casesRefusees?: string[];
  /** Les cibles que le geste d'attaque a refusées à l'IA ce tour : sa re-décision ne les frappe plus (#5042). */
  ciblesRefusees?: string[];
  /** Les gestes de la barre que l'IA a joués ce tour, arguments compris (`cleDuGeste`) : aucun ne se rejoue. */
  gestesJoues?: string[];
  /** Les re-décisions de ce tour (`redeciderLeTour`), bornées. */
  redecisions?: number;
  /** Les réglages que la décision de l'IA pose, par étape-jet, sur celle que son geste ouvre à l'acteur du tour (arme,
   *  deux armes, voie du Désengagement), joués avant sa paire par le jeu d'office (`cascade.jouerLHoteDOffice`) ou
   *  l'Auto-combat (`combatAuto.autoResolveCascade`), puis consommés. */
  reglages?: Partial<Record<HostJet, readonly ArgumentsDuReglage[]>>;
}

/** CLÉ d'un tour : CE combattant, à CE tour de CE Round — l'unité de `battle.tourEnCours`, que l'IA décide une fois. */
export function cleDeTour(battle: Pick<BattleState, 'round' | 'turn'>, id: string): string {
  return `${battle.round}:${battle.turn}:${id}`;
}

/** Le tour en cours de `id` s'il est celui du tour courant, sinon `undefined` (enregistrement périmé ou absent). */
export function tourEnCoursDe(battle: BattleState, id: string): TourEnCours | undefined {
  const tour = battle.tourEnCours;
  return tour?.cle === cleDeTour(battle, id) ? tour : undefined;
}

/** Le pointeur du Round que l'écriture déplace sous le combattant actif `id` (une monture qui quitte ou rejoint l'ordre),
 *  et son tour en cours, recléé sur ce pointeur. */
export function pointeurDeplace(battle: BattleState, id: string, turn: number): Pick<BattleState, 'turn' | 'tourEnCours'> {
  const tour = tourEnCoursDe(battle, id);
  return { turn, ...(tour ? { tourEnCours: { ...tour, cle: cleDeTour({ round: battle.round, turn }, id) } } : {}) };
}

/** La série d'attaques subies hors bataille (`EtatDeJeu.serieSubie`). `apresSuite` : la suite que le dé `nombre` faisait
 *  attendre (#1508), remise par son applier et jouée à la sortie unique de la série (`fermerLaSerieSubie`). L'hôte de
 *  la cible : le groupe, qui la rend telle qu'`avant` la rencontre (`sortieDeRencontre`), ou la série, qui héberge le
 *  `membre` de l'équipage tiré à son `poste` (`MembreDuBord`). MDG 15 l.145, l.149 */
export type SerieSubie = { assaillant: Combatant; cibleId: string; restantes: number; apresSuite?: Suite }
  & ({ avant: Combatant; membre?: never } | { membre: MembreDuBord; avant?: never });

/** Le poste d'un inscrit : son rôle, le registre qui l'y compte, le terme de son service sans solde (`jusqua`), et ce qu'il
 *  reste de Blessures à un blessé. MDG 14 l.293-302 ; MDG 15 l.161 ; LDB 18 l.294-296 */
export interface PosteDInscrit extends Omit<import('../engine/crewMorale').CrewHireATerme, 'count' | 'blessures'> { registre: RegistreDuBord; blessure?: number }
/** Ce qu'est un membre du bord sans fiche : un inscrit à son poste, ou un homme de la troupe du groupe. MyEdO/game#7672 */
export type PosteDuBord = PosteDInscrit | { homme: import('../engine/effectifs').HommeDuLieu };

/** Un membre de l'équipage que la série d'attaques subies héberge : son combattant, au profil de son rôle, et son poste. */
export interface MembreDuBord { combattant: Combatant; poste: PosteDuBord }

/** Une étape suspendue au sort de son coup (`etapeId` : Déviation `self`, Piège-à-lame, dé de la pièce que le coup menace, Test ou
 *  choix que le coup a posé ; ou la clé d'une touche, `ToucheSansJet.avantLeCoup`) : `avantLeCoup`, le porteur tel qu'avant le coup (`instantaneAvantLeCoup`), retirée quand l'étape
 *  est jouée ou tombe ; `ctx`,
 *  le coup dévié, que le dé de la pièce recompte ; `effets`, ce que le coup fait aux autres et qui attend cette étape
 *  (`combat/effetsDuCoup.ts`). LDB 17 l.32 ; LDB 63 l.32 ; ADE3 27 l.25 */
export interface CritiqueSuspendu { etapeId: string; porteurId: string; avantLeCoup: Combatant; ctx?: DeviationCtx; effets?: readonly EffetDuCoup[] }

/** Une bande de la rencontre : ses membres présents au début du combat, et ceux déjà comptés tués ou réduits à 0
 *  Blessure. MSRC 14 l.163-165 */
export interface BandeDeRencontre {
  effectif: string[];
  pertes: string[];
  /** Ses membres montés un jour sur le pont d'une coque d'un autre camp. MSRC 14 l.165 */
  abordeurs?: string[];
  /** La coque de son bord a touché une coque adverse (`pontsAuContact`). MSRC 14 l.165 */
  aLAbordage?: true;
}

/** Deux coques que des lignes de grappin lient (`noyau/grappins.ts`) : la coque des lanceurs, la coque visée, chaque corde
 *  et son lanceur, et leur contact. MSRC 14 l.159-161 */
export interface Amarrage {
  coque: string;
  cible: string;
  cordes: { corde: string; lanceur: string }[];
  reunies: boolean;
}

/** La réserve d'un camp, hors du plateau : ses compagnies et les membres qu'elles y tiennent, le Round à partir duquel
 *  elle entre, son départ, celui de son camp, et le point que vise sa formation. MyEdO/game#5215 */
export interface ReserveDeScenario {
  camp: import('./objectifDeBataille').CampDeLaRencontre;
  compagnies: AdversaireDuCombat[];
  auRound: number;
  depart: Pt;
  cible: Pt;
}

/** Le scénario de la bataille (`PoseDuScenario`) : son nom et la phrase de chaque camp, à son rôle ; ses objets, par uid, portés ou
 *  au sol ; l'Influence à laquelle ils exposent leur porteur, et ceux qu'elle a déjà touchés ; ses objets cachés, chacun
 *  avec son lieu, et les lieux qui restent à fouiller ; la réserve qui n'est pas entrée. MyEdO/game#5215 */
export interface ScenarioEnBataille {
  label: string;
  annonce: Record<import('./objectifDeBataille').CampDeLaRencontre, string>;
  objets: string[];
  exposition?: import('../engine/corruption').ExposureLevel;
  exposes: string[];
  cache?: { lots: { lieu: string; lot: ItemInstance[] }[]; aFouiller: string[] };
  reserve?: ReserveDeScenario;
}

export interface BattleState {
  combatants: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet[];
  order: string[];
  /** Ordre d'initiative CANONIQUE (immuable) ; `order` en est dérivé chaque Round (Maladresse
   *  « agir en dernier » / pré-emption Chance = effets d'UN Round, non permanents). */
  baseOrder?: string[];
  turn: number;
  round: number;
  /** Marins ayant déjà contribué à un Test d'équipage CE ROUND, par navire (`shipId → crewId[]`). Réinitialisé au début de
   *  chaque Round (`enterRoundStartPause`) ; un marin déjà listé cumule (MDG 14 l.53). Un aéronef s'y inscrit lui-même une fois sa manœuvre du Round
   *  faite (`appareilAManoeuvre`). DPG 28 l.19 */
  crewActed?: Record<string, string[]>;
  /** Par aéronef, les cases de son ancre au long de ses manœuvres de ce Round, vidées avec `crewActed`. DPG 27 l.115 */
  survolees?: Record<string, Pt[]>;
  /** L'altitude où chaque coque ordonnée se porte en fin de Round (`plongee.ordonnerLaProfondeur`). DPG 30 l.107, l.111 */
  profondeurs?: Record<string, number>;
  /** Les coques qui ont quitté une case au moins au Round d'avant (`survolees`), écrites au changement de Round. DPG 28 l.23 */
  enMarche?: string[];
  /** Le navire de campagne a brûlé son carburant de combat ce Round (`brulerAuCombat`) ; vidé avec `crewActed`. EER 014 l.43 */
  carburantBrule?: true;
  /** Mode d'action À BOUTON en cours (panneau ouvert). Le déplacement et l'attaque n'ont PAS de mode :
   *  ils sont implicites au clic (sol/ennemi) quand `action === null` — cf. `cliquerLaCaseDuCombat`/`cliquerLeCombattant`.
   *  La Focalisation / l'usage d'objet / le ramassage NE sont PAS des modes : ils passent par
   *  `focaliserLeSort`, `utiliserLObjet`, `ramasserLObjet`.
   *  Le TYPE vient de `MODES_ARMABLES` (`src/data/schemas/defs/actions.ts`). */
  action: BattleActionMode | null;
  /** Sort sélectionné pour l'action d'incantation en cours (id STABLE — le libellé se résout à l'affichage). */
  selectedSpellId: string | null;
  /** L'objet porté où se lit le sort élu (`supportDuSort`), posé et retiré avec `selectedSpellId`. */
  selectedSupportUid?: string;
  /** Le sort élu s'incante en Action gratuite (`incanterEnActionGratuite`). CRB 021 l.728 */
  sortLibre?: true;
  /** Attaque ARMÉE pour le clic-ennemi (id d'`AttackOption` : 'arme' | 'morsure' | … — cf. `availableAttacks`).
   *  Défaut 'arme' ; vivante seulement quand `action===null`. Source UNIQUE qui remplace l'attaque d'arme
   *  implicite + le mode manœuvre/tentacule armé. */
  selectedAttack?: string;
  reachable: Map<string, number>;
  /** La file des téléportations à poser (`crochetDeTeleportation`), chacune son combattant, sa portée en cases et l'op
   *  qui la joue : la tête tient le mode `teleportation` et ses cases (`reachable`), jusqu'à ce qu'elle arrive
   *  (`teleportationEnTete`). HEPG 30 */
  teleportes?: (Teleportation & { cases: number })[];
  /** Cases de Mouvement déjà parcourues ce Tour. Le Mouvement est DÉCOMPOSABLE (règle maison : on peut
   *  fractionner son déplacement tant que le total ≤ Marche) MAIS non entrelacé avec l'Action : séquences
   *  permises = `Mouvement* puis Action` OU `Action puis Mouvement*` ; INTERDIT = Mouvement → Action →
   *  Mouvement. 0 en début de tour. « Mouvement restant » = `movementRemaining(battle, c, echelle)`. */
  movementUsed: number;
  /** Du Mouvement a-t-il été parcouru AVANT l'Action ce Tour ? Si oui, une fois l'Action prise, plus aucun
   *  Mouvement (pas de « Mouvement → Action → Mouvement », règle maison). Cf. `refusDuMouvement`. */
  movedPreAction: boolean;
  /** Les cases que l'actif a traversées par ses Mouvements de ce Tour. SWC 06 l.83 */
  trajetDuTour?: Pt[];
  acted: boolean;
  /** Le Test de magie que l'actif a déjà fait ce Tour, Prières exclues : par son Action, ou en Action gratuite
   *  (`refusDeMagieDuTour`, `refusDIncantationLibre`). CRB 021 l.728 */
  magieDuTour?: 'action' | 'libre';
  /** Les attaquants dont une chaîne de Frappe Mortelle s'est ouverte ce Tour : il ne leur en naît pas d'autre avant
   *  le Tour suivant. LDB 14 l.9 ; LDB 85 l.362 ; arbitrage #5031 du 2026-11-25. */
  balayagesDuTour?: string[];
  /** Ce que les Actions de ce Tour font de la réserve de Focalisation de l'actif. VDM 02 l.139 ; CRB 070 l.59 */
  reserveTenue?: TenueDeLaReserve;
  /** L'Action de ce Tour est PERDUE (`loseTurn`, cause `perdue`) : rien ne la rend avant le Tour suivant (`rendreLAction`).
   *  LDB 41 l.76 */
  actionPerdue?: true;
  /** Les combattants dont l'attaque de fin de rencontre est jouée (`jouerLesAttaquesDeFin`). TOS 21 l.25 */
  attaquesDeFin?: string[];
  /** Le combattant de ce Tour, quand il l'a ouvert Engagé (`ouvrirLeTour`). CRB 115 l.374 */
  engageAuDebutDuTour?: string;

  /** Le TOUR EN COURS de la clé `round:turn:id` (#1852, #3058, #3059) : la décision de l'IA s'il l'a décidé
   *  (`decide`, posé par `runEnemyAI` seul) et le geste différé de ce tour, de l'IA ou du joueur. Une clé différente de
   *  celle du tour courant = un enregistrement périmé. `armerLaSuite` est le seul armeur de sa suite, `jouerLaSuite`
   *  sa seule garde, `maybeRunEnemyTurn` son seul point de reprise (`combatFlow.ts`). Porté par `battle` : il naît
   *  et meurt avec le combat. */
  tourEnCours?: TourEnCours;
  /** Les tireurs déjà passés de la boucle des Tirs rapides de l'IA (`runPreemptShots`) que le Destin suspend, repris par
   *  `reprendreLesTirsRapides`. LDB 11 l.97-103 ; LDB 17 l.29-32 */
  tirsRapidesSuspendus?: string[];
  /** Les Actions de plus déjà prises ce Tour (`prendreLActionDePlus`). ADE II 04 l.238 */
  actionsDePlus?: number;
  /** La file des Actions jouées hors du tour, par rang d'Initiative : une entrée, une Action, sans Mouvement ni déclencheur de
   *  tour. `reprise` : celui après qui le tour reprend, posé tant que la première entrée se joue, `null` quand nul ne le précède ;
   *  `mort` : celle qui se constate une fois l'Action jouée. VDM 04 l.349 ; VDM 09 l.501 */
  actionsImmediates?: { file: { id: string; mort?: { cause: import('../engine/types').CauseDuDeces; auteur: string | null } }[]; reprise?: string | null };
  /** Le set d'armes a-t-il déjà été changé ce Tour ? Plafond MAISON 1×/tour (dégainer = Action gratuite,
   *  cadence laissée au MJ, LDB 13 l.106). Reset au tour. */
  loadoutSwapped?: boolean;
  /** POSTURES DE TIR PRÉ-ARMÉES, par id de combattant. La posture se choisit AVANT
   *  qu'une cible existe (case de console) : la construction du `PendingAttack` la consomme
   *  (`openAttackCascade`), le tir et le changement de Tour la vident. Les champs sont ceux du
   *  `PendingAttack` qu'elle pré-remplit — aucune sémantique parallèle. */
  stances?: Record<string, ShootingStance>;
  log: JournalDeCombat;
  over: null | IssueDuGroupe;
  /** Les pertes du combat reporté, par membre touché, dans l'ordre de `herosPlaces` (`pertesDuCombat`). #5742 */
  pertes?: PertesDuMembre[];
  /** Les pertes des membres d'un joueur au camp adverse (`pertesDuCombat`), comme `pertes`. MyEdO/game#6358 */
  pertesAdverses?: PertesDuMembre[];
  /** Chez le joueur battu par un autre joueur (`partieVueDuSiege`) : le porteur au siège de qui l'écran de son issue se ferme,
   *  et si c'est fait. Absent : le siège du monde le ferme. MyEdO/game#6358 */
  sortie?: { porteur: string; faite: boolean };
  /** Les lumières portées par des combattants que le joueur ne voit pas, sans porteur (`partieVueDuSiege`). MyEdO/game#6358 */
  lumieres?: import('./monde/vision').LightSource[];
  /** Ce qui finit la bataille à but au sol (`issueDeLObjectif`), posé avec son issue décidée (`checkBattleOver`). MyEdO/game#5215 */
  raison?: RaisonDeLIssue;
  onVictory?: Flow;
  /** Objectif de victoire authorable (#197). Absent = `allEnemiesDead` (défaut historique, `checkBattleOver`). */
  victoryCondition?: VictoryCondition;
  /** Le scénario de la bataille (`noyau/objetsDuScenario.ts`), quand une rencontre du tour l'a tiré. MyEdO/game#5215 */
  scenario?: ScenarioEnBataille;
  /** Restriction d'armes à distance de la rencontre (#471, `EncounterDef.banRanged`) — copiée au
   *  démarrage du combat, lue par `resolveAttack`/`firedAttackBlock`. Absent/false = autorisées. */
  banRanged?: boolean;
  /** Une rixe du tour (`RencontreDuTour.rixe`) : chacun y retient ses coups, à l'arme qui le permet. LDB 18 l.30 ; MyEdO/game#7194 */
  coupsRetenus?: true;
  /** Rencontre de SIÈGE (`EncounterDef.siege`) — copiée au démarrage du combat, résolue par
   *  `assiege` et lue par `buildAiInput` (vivier de structures offert à l'IA du camp assaillant).
   *  Absent = pas de siège. */
  siege?: import('./monde/scene').EncounterDef['siege'];
  /** Rencontre marquée dangereuse (`EncounterDef.dangereuse`), copiée au démarrage du combat. LDB 75 l.7 */
  dangereuse?: true;
  /** Le butin des vaincus de la rencontre (`EncounterDef.butinDesVaincus`), copié au démarrage du combat. #5201 § 7 */
  butinDesVaincus?: true;
  /** Les bandes de la rencontre, par camp (`campOf`) : l'effectif figé à l'ouverture du combat et les membres déjà
   *  comptés comme pertes (`noyau/deroute.ts`). MSRC 14 l.163-165 ; AU1 10 l.387 */
  bandes?: Partial<Record<import('../engine/relations').Camp, BandeDeRencontre>>;
  /** Les exemplaires (`ItemInstance.uid`) déjà utilisés dans ce combat (`noyau/combat/objetsEnCombat.ts`). ADE II 04 l.212 */
  objetsUtilises?: string[];
  /** Les runes capricieuses éveillées dans ce combat (`runesReveilleesDe`). DPG 33 l.60 */
  runesReveillees?: import('../engine/defautDeRune').RuneReveillee[];
  /** Les fuyards qui ont semé leurs poursuivants : aucun ne les poursuit plus. LDB 15 l.94 */
  semes?: string[];
  /** Les poursuivis acculés par la poursuite qui les a rejoints, qui ne quittent pas le combat jusqu'à la fin du Round
   *  `jusqua`. CRB 032 l.122-124 */
  accules?: { ids: string[]; jusqua: number };
  /** L'occasion unique des poursuivants lancés sans les leurs : ceux dont le Tour est encore à venir (`chasseurs`) contre
   *  leur `proie`, qui s'échappe après le dernier ; `aVenir`, posée au cours d'un Tour qui n'en est pas un. CRB 032 l.126 */
  occasion?: { proie: string; chasseurs: string[]; aVenir?: true };
  /** La rupture du combat de l'actif à ce tour, dont sa poursuite tire son avance. AA 10 l.422-434 */
  rupture?: import('../engine/pursuit').RuptureDeCombat;
  /** La morale de la rencontre (`EncounterDef.deroute`), copiée au démarrage du combat. MSRC 14 l.163-165 */
  deroute?: import('./monde/scene').EncounterDef['deroute'];
  /** Les coques liées par des lignes de grappin, posées au démarrage du combat (`noyau/grappins.ts`). MSRC 14 l.159-161 */
  amarrages?: Amarrage[];
  /** Zones persistantes : fumée du Souffle (`blocksLoS`), Mur de feu (`onCross`), Grands feux d'U'Zhul (`perRound`).
   *  Leur durée se décompte à la fin de chaque Round (`decayZones`, `noyau/monde/zones.ts`). */
  zones?: BattleZone[];
  /** Les reconstitutions en Rounds à venir (`scheduleRespawn`), échues à l'horloge (`fireScheduledEffects`) : elles
   *  tiennent la rencontre ouverte à leur camp (`checkBattleOver`), et échoient à sa clôture (`finalizeBattle`). SWC 06 l.85-89 */
  reconstitutions?: ScheduledEffect[];
  /** « Avantages et Magie » (LDB 46 l.123-125) : cibles déjà visées par un Sort d'un Domaine CE Round —
   *  re-viser la même cible avec le même Vent donne +1 Avantage au lanceur. Purgé chaque Round. */
  domainCasts?: { targetId: string; domain: string }[];
  /** Option « Vents Tourbillonnants » (LDB 46 l.179-190) : force des Vents tirée pour LE combat (ou
   *  re-tirée à chaque Round en grain `round`, `noyau/combat/roundHooks.ts`) — `mod` s'ajoute aux
   *  Tests d'Incantation ET de Focalisation (`windsMagicModOf`). `connusDe` = les camps dont un
   *  porteur de Seconde vue a réussi le Test de Perception Facile (+40, l.181) : leurs lanceurs les lisent avant leur jet
   *  (`ventsAnnonces`, `combatOrParty.ts`). Le `mod`
   *  reste appliqué (visible au breakdown du jet) même ignoré de tous. Absent = règle inactive. */
  windsOfMagic?: { roll: number; mod: number; connusDe: Camp[] } | null;
  /** Réserves d'Avantage par CAMP (Aux Armes, Annexe I — mode « Avantage de groupe ») : présentes
   *  seulement quand la règle `combat-aa-avantage-groupe` est active. SOURCE DE VÉRITÉ de l'Avantage ;
   *  chaque `Combatant.advantage` en est la PROJECTION du camp (`mirrorPools`). Absent en mode Livre de base. */
  advantagePools?: import('../engine/advantagePool').AdvantagePools;
  /** Les combattants que leur Hémorragique tue ce Round, posés par le hook `bleed-death` et le dé d'agonie, tués au
   *  franchissement par `resolveRoundBoundary`, le Destin d'un héros offert avant. LDB 16 l.105 ; CRB 042 l.55 */
  bleedDoomed?: string[];
  /** La limite de Round qu'une fenêtre de Destin tient, par où la reprendre une fois la file tranchée
   *  (`reprendreLaLimiteDuRound`) : aux `morts`, ou à l'`ouverture` du Round, ses décomptes joués. LDB 17 l.29 */
  limiteDuRound?: 'morts' | 'ouverture';
  /** Instantané positionnel pris au PREMIER segment de Mouvement du Tour (R6) : permet
   *  d'ANNULER tout le déplacement tant qu'aucune Action n'a été prise (`annulerLeDeplacement`). Restaure
   *  positions de TOUS les combattants (un grand a pu en déplacer d'autres), orientation et
   *  `movedPreAction`. Effacé à l'annulation ou écrasé au 1ᵉʳ segment du Tour suivant. */
  moveSnapshot?: MoveSnapshot | null;
  /** Budget de Mouvement du Tour de Course (`budgetDuTourDeCourse`), posé par l'étape de Course, lu par
   *  `movementRemaining` ; null hors Course, purgé au Tour/Round. LDB 15 l.41 */
  runBudget?: number | null;
  /** Réserve de déplacement du Tour, en cases, à part du Mouvement et de l'Action : versée par une Course qui n'a pas coûté
   *  l'Action (`reserveDeCourse`), au `corps` qui se déplace, dépensée en premier (`depenserLeMouvement`), purgée au Tour.
   *  CRB 036 l.239 */
  reserveDeMouvement?: { corps: string; total: number; reste: number } | null;
  /** Le Move de plus du Désengagement (`verserLeMoveDeFuite`), en cases, au `corps` qui se déplace : dépensé en premier, par
   *  les seuls pas qui n'approchent pas `devant` (`fuitSonAdversaire`), purgé au Tour. CRB 021 l.278 */
  moveDeFuite?: { corps: string; total: number; reste: number; devant: string } | null;
  /** Les adversaires que l'actif a quittés ce Tour en se Désengageant (`seDesengagerDe`), que `proposerLaPoursuite` lit et
   *  vide à la fin du Tour. CRB 021 l.510 */
  quittes?: string[];
  /** Verdict du Test `calme-d-approche` › `se-rapprocher` du Tour (`retenuParLaPeur`), purgé au Tour/Round. LDB 21 l.27 */
  fearGate?: 'passed' | 'failed' | null;
  /** COOP : les SIÈGES qui demandent la PAUSE du prochain début de Round (fenêtre Chance « agir en
   *  premier ») — sinon les rounds s'enchaînent sans gate (arbitrage). Un siège n'ajoute et ne retire
   *  que LE SIEN (`decidingSeat`) ; la pause obtenue vide la liste. */
  handRaisedBy?: number[];
  /** GARDE-FOU « tour gâché » : empreinte de l'économie du tour (`turnEconomyStamp`) au moment où le
   *  1er geste de fin de tour a été posé — le 2ᵉ finit le tour tant qu'elle vaut encore. */
  endTurnArmed?: string;
  /** Aperçu « tap 1 » du modèle de clic implicite (tap aperçu → tap confirme). Purgé au commit,
   *  à chaque changement de Tour/Round, et remplacé par tout nouveau tap. `cap` : celui que prend le véhicule sur la route qui
   *  mène à la cible. `marche` : le tracé que son conducteur prépare à un engin (`routeDuTrace`), arrivée et route. */
  preview?:
    | { kind: 'marche'; maneuverId: string; trace: string; tile: Pt; path: Pt[] }
    | { kind: 'deplacement'; tile: Pt; path: Pt[]; cost: number }
    | { kind: 'course'; tile: Pt; path: Pt[]; cost: number }
    | { kind: 'attaque'; targetId: string }
    | { kind: 'charge'; targetId: string; dest: Pt; path: Pt[]; adv: 0 | 1 }
    | { kind: 'deplacementEtAttaque'; targetId: string; dest: Pt; path: Pt[]; cost: number; cap?: Dir8 }
    | null;
}

/** Le porteur d'un objectif hors de la partie : une compagnie autre que celle du groupe, que l'Effet `setObjective` résout
 *  (`porteurDuFlow`) ; la compagnie du groupe n'y est jamais, elle est la partie. Ou un héros placé, porteur d'une étape
 *  d'Ambition que pose l'Effet `poserAmbition`. MyEdO/game#7017 ; MyEdO/game#7019 */
export type PorteurDObjectif = { compagnie: IdDeCompagnie } | { heros: IdDeHerosPlace };

/** Un objectif de la pile (#238), à sa clé (`porteur`, `id`) (`memeCleDObjectif`) : re-poser la même clé met à jour le
 *  `text`, la consigne du joueur. `porteur` absent : la partie. `poseur` et `montantAuSolde` : la compagnie qui paie et
 *  ce qu'elle paie en sous de cuivre au solde atteint, figés par l'Effet `setObjective` qui le pose. MyEdO/game#7017 */
export interface Objective {
  id: string;
  /** Le nom de l'affaire, court, figé par l'Effet qui le pose comme `text`, son récit. MyEdO/game#7024 */
  titre: string;
  text: string;
  /** Échéance absolue `gameTime`, posée par `setObjective` avec une `ScheduleSpec` (#668) ; passée, l'objectif échoue
   *  (`relireLesConditionsDEtat`). MyEdO/game#7017 */
  deadline?: number;
  /** Soldé dès que vraie, relue au contexte de son porteur (`solderLesObjectifsAtteints`, #5213). */
  quand?: ConditionCondCtx;
  porteur?: PorteurDObjectif;
  poseur?: IdDeCompagnie;
  montantAuSolde?: number;
  /** Joué au solde atteint, figé par l'Effet `setObjective` (`solderLesObjectifs`). MyEdO/game#7093 */
  auSolde?: Flow;
  /** La tenue de `quand` avant le solde, posée par `setObjective` (`pendantJours`) : `minutes` à tenir, `depuis` la
   *  minute de la première relecture vraie, effacée à une relecture fausse ; seul écrivain de `depuis`,
   *  `solderLesObjectifsAtteints`. Forme de la pose datée de `DureeDeLaPose`. MyEdO/game#7216 */
  tenue?: { minutes: number; depuis?: number };
  /** Le tirage du générateur dont l'affaire est née (Effet `engendrer`). MyEdO/game#7489 */
  tirage?: TirageDuGenerateur;
  /** La chasse à un recherché : le héros `cible` et le lieu `lieu` de son mandat (`Casier.mandats`), figés par l'Effet
   *  `setObjective` ; `piste`, le porteur sait où il se cache (`Compagnie.cachee`) ; `refus`, il ne s'est pas rendu et se
   *  bat (`noyau/chasse.ts`). Le mandat clos, l'objectif échoue. MyEdO/game#7467 */
  mandat?: { cible: IdDeHerosPlace; lieu: IdDeLieu; piste?: true; refus?: true };
  /** Où il mène : le lieu de la carte, et le personnage de sa scène à y voir (`qui`, `SceneEntity.id`). MyEdO/game#7827 */
  vers?: { lieu: { id: IdDeLieu }; qui?: string };
  /** Posé par `setObjective` : il attend derrière ceux qui sont déjà ouverts (`objectifEnTete`). MyEdO/game#7898 */
  enRetrait?: true;
  /** Celui que le joueur suit, un seul à la fois ; seul écrivain, `epinglerLObjectif`. MyEdO/game#7898 */
  epingle?: true;
  /** L'intrigue que mène l'objectif, et le Flow de l'intrigant démasqué ; seul écrivain, `noyau/intrigueFlow.ts`.
   *  Démasquée, l'objectif échoue. HEPG 51 ; MyEdO/game#7489 */
  intrigue?: EtatDIntrigue & { demasque?: Flow };
}

/** Une Condition relue `vraie` ou fausse à la minute `maintenant`, à tenir `minutes`, vraie depuis `depuis` à la relecture
 *  d'avant : la minute de sa première relecture vraie, absente à une fausse, et si elle a tenu (`atteinte`). Règle UNIQUE
 *  des objectifs (`Objective.tenue`) et des fins de campagne (`Jeu.finsTenues`). PUR. MyEdO/game#7216 ; MyEdO/game#7432 */
export function relireLaTenue(vraie: boolean, { minutes, depuis }: NonNullable<Objective['tenue']>, maintenant: number): { depuis?: number; atteinte: boolean } {
  if (!vraie) return { atteinte: false };
  const debut = depuis ?? maintenant;
  return { depuis: debut, atteinte: maintenant - debut >= minutes };
}

/** Les objectifs `a` et `b` ont-ils la même clé : même porteur, de la même branche, même `id`. Égalité UNIQUE de la pile
 *  et de son archive. MyEdO/game#7017 ; MyEdO/game#7019 */
export const memeCleDObjectif = (a: Pick<Objective, 'id' | 'porteur'>, b: Pick<Objective, 'id' | 'porteur'>): boolean =>
  a.id === b.id && (a.porteur === undefined || b.porteur === undefined
    ? a.porteur === b.porteur
    : 'compagnie' in a.porteur ? 'compagnie' in b.porteur && a.porteur.compagnie === b.porteur.compagnie
      : 'heros' in b.porteur && a.porteur.heros === b.porteur.heros);

/** Les objectifs de la partie parmi `objectifs` : ceux sans porteur, dans leur ordre, leur échéance comprise. Vue UNIQUE de
 *  la partie sur la pile ou son archive. MyEdO/game#7017 */
export const objectifsDeLaPartie = <O extends Objective>(objectifs: readonly O[]): O[] => objectifs.filter((o) => o.porteur === undefined);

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

/** Les registres de l'équipage par rôle : les salariés (`crew`), puis les recueillis sans solde. MDG 14 l.293-302 ; MDG 15 l.257 */
export const REGISTRES_DU_BORD = ['crew', 'recueillisSansSolde'] as const satisfies readonly (keyof CampaignVessel)[];
export type RegistreDuBord = (typeof REGISTRES_DU_BORD)[number];

/** Navire que le groupe possède/commande en campagne — survit aux jours et aux combats (≠ la coque
 *  transitoire d'un combat). */
export interface CampaignVessel {
  /** Identité de l'instance, distincte de la fiche de véhicule : l'id de sa coque et de son porteur de cargaison. I1 (#6869) */
  uid: string;
  vehicleId: string;
  /** #230 — Nom d'instance authoré. Sans nom, l'affichage reprend le libellé du type. */
  label?: string;
  /** #30 — Blessures de COQUE persistantes (absent = coque intacte). Synchronisées par le voyage
   *  maritime (`persistHullWounds`) et les réparations ; la coque de trajet en repart. */
  wounds?: { current: number; max: number };
  /** MDG 15 l.159 */
  usure?: number;
  /** Ses pièces telles que son dernier combat les a rendues (`rendreLesPieces`), la pièce perdue `destroyed` ; absent, celles
   *  de ses postes (`postesDeLaCoque`). L'avitaillement rend ce qui manque à l'armement de sa fiche. MyEdO/game#7464 ;
   *  MDG 12 l.412-426 ; MDG 13 l.765 ; AA 10 l.270-277 ; DPG 34 l.431 */
  pieces?: import('../engine/possession').PieceGardee[];
  /** Améliorations d'INSTANCE posées au chantier (MDG 12 — Clinfoc, Blindage, Ancre…), recopiées
   *  sur la coque au départ (`voyageShip`). */
  upgrades?: import('../engine/types').NavalTraitRef[];
  /** Salissures (MDG 13 l.144-159) : niveau 0-5 + garde hebdomadaire du Test. */
  fouling?: { level: number; lastTestDay?: number };
  /** Ceux de ses États (`conditions`) qu'ôte son nettoyage à un lieu où elle s'amarre (`MapPlace.amarrage`). SYL 09 l.137 */
  etatsJusquAuNettoyage?: string[];
  /** Les jauges que le navire tient (`jauges.json`), nées avec lui (`jaugesNeuves`) ; absente, une jauge vaut sa base.
   *  MDG 14 l.141-143 ; MDG 15 l.85 */
  jauges: import('../engine/jauges').JaugesPortees;
  /** MDG 15 l.15, l.19 */
  daysToEvent?: number;
  /** L'Humeur de Manann se calcule : posé quand un Miracle s'offre avant le dé, levé au dé (`calculerLHumeur`). MDG 10 l.284 */
  humeurACalculer?: true;
  /** SABOTAGE authoré sur cette coque (MDG 14 l.45-47) — clampé [-5,0] par `shipSaboteurDR`,
   *  recopié sur la coque de trajet (`voyageShip`) comme `upgrades`/`wounds`. */
  saboteurDR?: number;
  /** Les usages pris de son matériel de bord (`Combatant.materielUse`), rendus par l'avitaillement. EER 014 l.79 */
  materielUse?: Combatant['materielUse'];
  /** L'ouvrage entamé de ses Critiques (`Combatant.reparationsEnCours`). MDG 13 l.692 */
  reparationsEnCours?: Combatant['reparationsEnCours'];
  /** Celles de ses Blessures que rend une réparation de fortune, perdues de nouveau à la fin de l'aventure
   *  (`purgeAdventureEffects`). DPG 28 l.25 */
  blessuresRafistolees?: number;
  /** Cargaison en cale (commerce maritime, MDG 15) — perdue avec le navire (abandon/capture). */
  cargo?: import('../engine/cargo').CargoLot[];
  /** MDG 13 l.692, l.710-718 */
  criticals?: string[];
  /** Les États persistants de sa coque (`EtatData.persistsAfterCombat`), écrits avec ses Blessures (`persistHullWounds`),
   *  recopiés sur la coque au départ (`voyageShip`). MDG 13 l.651, l.670-676 ; MSRC 07 l.72-105 */
  conditions?: import('../engine/types').Combatant['conditions'];
  /** Modificateurs de M et de Manœuvre posés par un événement (op `navireMod`). MDG 15 l.152, l.154 */
  modificateurs?: import('../engine/seaVoyage').ModificateurDuNavire[];
  /** Les effets que la coque porte à l'horloge, un sort lancé sur elle : écrits par `ecrireLesEffetsDuNavire`, rechargés par
   *  `rechargerLesAvariesDuNavire`, purgés par `purgeSurAvanceDHorloge`. HEPG 46 l.137, l.175 */
  effets?: import('../engine/types').ActiveEffect[];
  /** Météos imposées par un événement (op `meteoImposee`), valables en mer comme au départ d'un port. MDG 15 l.248 */
  meteosImposees?: import('../engine/seaVoyage').MeteoImposeeDuNavire[];
  /** Eau douce embarquée (litres — tonneau : 145 L, MDG 14 l.242). Absent = eau non suivie, l'accès
   *  à l'eau suit la règle `penurie-d-eau` (`upkeep.ts`, `hasWater`). */
  waterLitres?: number;
  /** Les tonneaux d'eau du bord, pleins et vides, notés quand on y boit (`boireLEauDuBord`) ; absent : ceux que `waterLitres` remplit.
   *  MDG 14 l.242 ; MDG 02 l.213 */
  tonneauxDEau?: number;
  /** VIVRES de bord embarqués, en lots datés de la cale (`LotDeVivres`), mangés en mer par l'équipage PNJ
   *  (`consumeCrewProvisions`, `seaVoyageFlow.ts`) et par les héros (`runDailyUpkeep`), le périssable pourri purgé
   *  par `purgeSurAvanceDHorloge`. MDG 14 l.171, l.238, l.245-252. Absent = vivres de bord non suivis, les héros
   *  mangent leur sac. #245 ; #4058 ; #4453 */
  provisions?: import('../engine/provisions').LotDeVivres[];
  /** Milles de la DERNIÈRE traversée accomplie — vente à un port PRODUCTEUR : « Si le bateau a
   *  parcouru plus de 100 milles » (MDG 15 l.366). Absent = navire à quai depuis sa mise à l'eau. */
  lastVoyageMilles?: number;
  /** L'équipage PNJ, un porteur de maladies collectif lu et écrit par `porteursABord`.
   *  LDB 20 l.127-129 ; MDG 14 l.172, l.208-209, l.230-232 */
  porteurDeLEquipage?: import('../engine/disease').MaladiesDuPorteur;
  /** #216 — Équipage SALARIÉ embauché (barème `crew-roles.json`). Absent/vide = aucun équipage salarié
   *  = aucune paie prélevée à l'entretien hebdomadaire. */
  crew?: import('../engine/crewMorale').CrewHire[];
  /** #216 — Solde hebdomadaire NON payée cumulée (sous de cuivre) : bourse insuffisante au tick →
   *  `pas-de-paie` et dette accumulée ici. Absent = aucune dette. */
  wagesOwed?: number;
  /** Recueillis à un rôle d'équipage qui servent SANS SOLDE (op `equipage`, `sansSolde`) : jusqu'au prochain port, où ils
   *  rejoignent `crew` (`accosterLeNavire`), ou jusqu'à la minute `jusqua` de `gameTime`, où ils le rejoignent
   *  (`purgeSurAvanceDHorloge`). MDG 15 l.161, l.165 */
  recueillisSansSolde?: import('../engine/crewMorale').CrewHireATerme[];
  /** Lieu de la carte où stationne la coque, posé à l'accostage et levé à l'appareillage.
   *  MDG 15 l.129 ; MSRC 7 l.109-111 */
  escale?: IdDeLieu;
  /** Colis à livrer (op `commission`) : le lieu de destination (`placeId`), le montant reçu à l'accostage dans ce
   *  lieu (sous de cuivre) et la source ; chaque commission tombe à sa livraison. MDG 15 l.260 */
  commissions?: { label: string; placeId: IdDeLieu; brass: number }[];
  /** Constructeur de navires de l'escale (op `constructeurDEscale`) : la Compétence de son Test de réparation et la
   *  durée en jours de chacun de ses travaux, tirée à chaque réparation ou Amélioration ; levé à l'appareillage.
   *  MDG 15 l.254 */
  constructeurDEscale?: { competence: number; duree: Formula };
  /** Prix de la ration-jour de vivres frais à l'escale (op `rationsDEscale`), en sous de cuivre ; levé à l'appareillage.
   *  MDG 15 l.261 */
  rationsDEscale?: number;
  /** Enc de cargaison perdus au PROCHAIN déchargement dans le port de l'escale (op `cargaison`,
   *  `perteAuDechargement`) ; levé à l'accostage suivant. MDG 15 l.250 */
  perteAuDechargement?: number;
  /** INFESTATION de la cale (op `infestation`) jusqu'à son extermination : `progres` DR cumulés au Test
   *  étendu `crewTestType` ; `chaqueNuit` joue à chaque nuit en mer ; `assaillie`, posé par une étape à DR
   *  négatif, fait jouer `surDRNegatif` au soir. MDG 15 l.145, l.149 ; MDG 14 l.98-104 */
  infestation?: {
    label: string;
    crewTestType: string;
    difficulty: import('../engine/types').Difficulty;
    drCible: number;
    progres: number;
    chaqueNuit: import('../engine/flowCore').Flow;
    /** MDG 15 l.145, l.149 */
    surDRNegatif?: import('../engine/flowCore').Flow;
    /** MDG 15 l.145, l.149 */
    assaillie?: true;
  };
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

/** Une valeur JSON : ce qu'une donnée persistée porte sans forme connue du noyau. */
export type ValeurJson = string | number | boolean | null | ValeurJson[] | { [cle: string]: ValeurJson };

/** L'état propre d'un projet, que le noyau garde sans le lire : ses `donnees`, au `format` que le projet dérive de son
 *  type fermé. MyEdO/game#5300 */
export interface ContenuDuProjet {
  format: string;
  donnees: ValeurJson;
}

/** Le logement d'un membre de la réserve : le nœud de la carte de l'état où il se tient (`noeud`), et la minute de jeu
 *  depuis laquelle il s'y tient. LDB 09 l.265 ; MyEdO/game#5474 */
export interface Logement {
  noeud: RefDeLieu;
  depuis: number;
}

/** Le logement quitté à `jusqua`, gardé jusqu'au règlement de ses bornes d'entretien. MyEdO/game#5302 */
export type SejourDeLaReserve = Logement & { jusqua: number };

/** Le chef d'un poste d'un lieu : son profil et son nom (`chefDePosteSchema`) ; `heros`, le héros qui a pris sa place ;
 *  `vacantDepuis`, la minute depuis laquelle nul ne tient le poste, son dernier chef `mort` ou parti ; `vie`, celle du chef, ou du dernier s'il est parti
 *  vivant. MyEdO/game#7672 ; MyEdO/game#7711 */
export type ChefDePoste = Readonly<NonNullable<ChefsDuLieu['garnison']>> & { readonly heros?: { readonly id: string }; readonly vacantDepuis?: number; readonly mort?: true; readonly vie?: VieDeChef };

/** Un travail de défense entrepris à un lieu : ses journées faites, et les hommes que ses postes y ont mis (`noyau/travauxDuLieu.ts`), hors de
 *  son effectif tant qu'ils y sont. EERC 103 l.11-41 */
export interface ChantierDuLieu { readonly journees: number; readonly equipe?: EffectifDuLieu }

/** Des prisonniers de guerre gardés en nombre à un lieu (`noyau/prisonniers.ts`) : leur faction, la minute de leur prise, leurs hommes au
 *  poste qu'ils tenaient ; `chef` : l'homme seul du lot commandait ce poste (`ChefDePoste`), et sa vie ; `rancon` : le prix de tous, en sous de cuivre ;
 *  `essai` : la minute où l'on a tenté de les enrôler. MyEdO/game#7707 */
export interface LotDePrisonniers {
  readonly id: string;
  readonly faction: { readonly id: Id<'faction'> };
  readonly depuis: number;
  readonly hommes: EffectifDuLieu;
  readonly chef?: { readonly lieu: IdDeLieu; readonly poste: PosteDuLieu; readonly nom: string; readonly vie?: VieDeChef };
  readonly rancon?: number;
  readonly essai?: number;
}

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
  /** L'ordre de grandeur de ses hommes en armes que tout le monde répète, et le jour où on l'a compté (`noyau/renseignement.ts`). MyEdO/game#7710 */
  readonly notoire?: { readonly ordre: number; readonly jour: number };
  /** Les compagnies qui ont un complice parmi ses hommes (`noyau/approches.ts`). MyEdO/game#7710 */
  readonly complices?: readonly IdDeCompagnie[];
  /** Les réfugiés que sa milice compte, par lieu d'origine, et la minute où il a renvoyé les derniers (`noyau/refugies.ts`). MyEdO/game#7713 */
  readonly refugies?: { readonly origines: Readonly<Partial<Record<IdDeLieu, EffectifDuLieu>>>; readonly renvoi?: number };
}

/** Une délibération ouverte à une ville : la minute où elle se tranche, et l'issue que chaque voix dit soutenir, par id de siège ou de héros,
 *  `seigneur` pour le sien ; absente : ses penchants. MyEdO/game#7769 */
export interface DeliberationEnCours { readonly echeance: number; readonly dites?: Readonly<Record<string, string>> }

/** Une ville gouvernée telle que la partie l'a changée (`noyau/villes.ts`) : sa caisse, en sous de cuivre ; son impôt, absent :
 *  ordinaire ; `rues`, absent : tenues ; `corvee` : son conseil a mis la milice aux travaux ; ses affaires en cours, par id, et la minute où chacune a été
 *  tranchée ; ses élections, par siège, et leur candidat ; les héros qui y siègent, par siège ; les tentatives faites sur chaque voix ;
 *  les voix qu'un corrupteur a percées, leur rangée d'intégrité et leur revenu tiré, en sous de cuivre ; la minute de la dernière proposition d'un élu. MyEdO/game#7769 */
export interface EtatDeVille {
  readonly caisse: number;
  readonly impot?: import('../engine/gouvernement').NiveauDImpot;
  readonly rues?: import('../engine/gouvernement').SoinDesRues;
  readonly corvee?: true;
  readonly affaires?: Readonly<Record<string, DeliberationEnCours>>;
  readonly tranchees?: Readonly<Record<string, number>>;
  readonly scrutins?: Readonly<Record<string, DeliberationEnCours & { readonly candidat: { readonly id: string } }>>;
  readonly tenus?: Readonly<Record<string, readonly { readonly id: string }[]>>;
  readonly tentatives?: Readonly<Record<string, number>>;
  readonly percees?: Readonly<Record<string, { readonly integrite: string; readonly revenu?: number }>>;
  readonly proposition?: number;
}

/** Un membre de la réserve : le héros, et son logement (`null` : sans logement, il est à la position de sa compagnie, et
 *  le temps lui joue l'entretien de son sac, et sa nuit si sa compagnie se tient au monde, `compagnieAuMonde`).
 *  MyEdO/game#5302 ; MyEdO/game#5474 ; MyEdO/game#5585 */
export interface MembreDeLaReserve {
  readonly heros: Combatant;
  readonly lieu: Logement | null;
  readonly sejoursPasses?: readonly SejourDeLaReserve[];
  /** Absent : il ne vient pas de l'effectif d'un lieu. Son poste et son profil dans l'effectif du lieu où sa compagnie l'a pris
   *  (`noyau/garde.ts`), qu'il y retrouve quand elle se dissout. MyEdO/game#7672 */
  readonly homme?: HommeDuLieu;
  /** Absent : il n'est chef d'aucun poste. Le poste dont il est le chef (`chefDuPoste`), dans la garde d'un lieu mise sur
   *  pied (`mettreSurPied`). MyEdO/game#7672 */
  readonly chef?: PosteDuLieu;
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
   *  (`leverLesReponses`), jamais retiré ; la minute de jeu depuis laquelle elle ne tient rien
   *  (`libreDepuis`), posée à la clôture du tour qui la trouve sans tenue, retirée à celle qui la trouve tenant
   *  (`daterLesCompagniesLibres`) ; le repaire d'un héros dont elle est une équipe, et le poste d'où viennent ses hommes
   *  (`equipe`), posés par sa levée (`noyau/equipes.ts`), jamais retirés. MyEdO/game#7728, MyEdO/game#5214, MyEdO/game#7013, MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7022,
   *  MyEdO/game#7224 */
  readonly pilotage?: { profil: IdDeProfil; dernierTour: number; motif?: MotifDeLIA; expedition?: { site: IdDeLieu; fait: number; visitee?: true }; grief?: { objet: string; site: IdDeLieu }; libreDepuis?: number; equipe?: RefDeLieu & { poste: string } };
  /** Absent : la compagnie ne travaille pas. `semaine` : la première semaine complète au travail non encore payée de ses
   *  Revenus (`semaineCourante`), posée par `seMettreAuTravail`, avancée par la paie (`payerLeTravail`) ; `depuis` : la
   *  première semaine de travail de chaque membre, fixe, posée par `seMettreAuTravail`. Retiré par `quitterLeTravail`.
   *  LDB 08 l.105-112 ; MyEdO/game#5906, MyEdO/game#7147, MyEdO/game#7129 */
  readonly travail?: { semaine: number; depuis: Record<IdDeMembre, number> };
  /** Absent : aucune vente à cours. Les exemplaires que la compagnie a vendus la semaine `semaine` (`semaineCourante`), par
   *  marché (`TrappingData.valeurDeRevente`), périmés à la suivante ; posés par la vente (`vendreLeLot`), lus par
   *  `partDuCours`. MyEdO/game#5215 */
  readonly ventes?: { readonly semaine: number; readonly nombres: Readonly<Record<string, number>> };
  /** Absent : la compagnie n'est pas vaincue à sa position. Posé par l'après d'une rencontre de lieu à son camp vaincu
   *  qui garde un membre vivant (`apresLaRencontreDeLieu`), lu par `enLice` et `ordreDeLIA`, retiré par `avecLaPosition` : son
   *  départ. MyEdO/game#6081 */
  readonly vaincue?: true;
  /** Absent : la compagnie se montre. Cachée au lieu de sa position : hors de lice (`enLice`), elle y tient, et nul autre ne
   *  l'y voit ; posé par sa levée (`LeveeDeFaction.cachee`), retiré par qui la débusque (`noyau/chasse.ts`) ou par
   *  `avecLaPosition`. DSLF 104 l.7 ; MyEdO/game#7467 */
  readonly cachee?: true;
  /** Absent : la compagnie n'assiège pas la place de sa position. La minute où elle a mis le siège : posée à son entrée ou à la clôture du tour
   *  (`noyau/siege.ts`), retirée par `avecLaPosition` ou à la clôture qui ne la trouve plus devant une garde à combattre. AA 04 l.319 ; MyEdO/game#7708 */
  readonly assiege?: number;
  /** Absent : aucune place approchée. La minute de sa dernière tentative de repérer ou d'infiltrer chaque lieu (`noyau/approches.ts`). ADE II 08 l.67 ;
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
   *  (`rendreLaGarde`). MyEdO/game#7672 */
  readonly garde?: true;
  /** La compagnie de la partie qui tient en personne le lieu de cette garde (`gardeDuLieu`), ou qui emploie cette compagnie franche (`franche`).
   *  MyEdO/game#7712 ; MyEdO/game#7860 */
  readonly sert?: string;
  /** Absent : elle n'est pas à louer. Une compagnie franche (`noyau/franches.ts`) : son `capitaine`, un de ses membres, absent tant que nul ne la mène ;
   *  la minute où son contrat, ou sa liberté, a commencé (`depuis`), et celle où son contrat finit (`jusqua`, absente : elle est libre) ; celle où le groupe
   *  l'a rejointe (`rejointe`), et celle où son capitaine, mort ou pris, a manqué (`sansCapitaine`). Son employeur est sa faction, ou la compagnie qu'elle `sert`.
   *  AA 04 l.57 ; MyEdO/game#7860 */
  readonly franche?: { readonly capitaine?: string; readonly depuis: number; readonly jusqua?: number; readonly rejointe?: number; readonly sansCapitaine?: number };
  /** Absent : la solde des hommes en nombre est payée entière. `demie` : la compagnie n'en paie que la moitié
   *  (`fixerLaSolde`) ; `impayee` : les jours qu'elle ne leur a pas payés, et le dernier jour où leur commandant les retient
   *  (`solderLesTroupes`, `noyau/soldeDesTroupes.ts`). ADE II 08 l.55-56 ; MyEdO/game#7672 */
  readonly solde?: { readonly demie?: true; readonly impayee?: { readonly jours: number; readonly tenueJusquA?: number } };
  /** Absent : aucun drapeau, et toujours sur la compagnie du groupe, dont les drapeaux sont ceux de la partie
   *  (`EtatDeJeu.flags`). Posés par l'Effet `setFlag` d'un porteur de la compagnie, lus par `conditionCtxDe`.
   *  MyEdO/game#7012 */
  readonly flags?: Record<string, boolean>;
  /** Absent : une compagnie comme une autre. Les candidats que l'offre d'un lieu présente au groupe, posés par
   *  `offrirDesRecrues` : personne ne les mène (`compagnieTenante`), le groupe les engage à gages, et ils quittent la
   *  partie à la résolution du tour (`renvoyerLesCandidats`). MyEdO/game#5215 */
  readonly candidats?: true;
  /** Le participant de la campagne qui tient la compagnie (`participantsDeCampagne`), posé par `attribuerLaCompagnie` ;
   *  son siège se lit par `siegeDeLaCompagnie`. Absent : elle est au participant local, au siège du monde.
   *  MyEdO/game#6355 */
  readonly participant?: IdParticipantDeCampagne;
  /** Absent : `epargneDuGroupe`. L'argent, en sous de cuivre, que la compagnie garde au cas où quand elle s'équipe pour la
   *  route, réglé à la fenêtre du départ. MyEdO/game#5602 */
  readonly epargne?: number;
  /** Absent : aucun trajet fini. Les routes que la compagnie a finies et dont l'entretien n'avait pas jugé le jour à la
   *  dernière arrivée : le jour de leur dernière minute, et, au tour de campagne, ses heures à pied de ce jour
   *  (`heuresDuJour`) ; hors tour, celles du groupe sont à `EtatDeJeu.travelDayHours`. Posées à l'arrivée par `avecLaRouteFinie`, lues par `nourrisDuJour`. LDB 10 l.864 */
  readonly routesFinies?: readonly { readonly route: string; readonly jour: number; readonly heures?: number }[];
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
   *  il n'est pas des membres debout (`membresDebout`). ADE II 08 l.102 ; MyEdO/game#7875 */
  readonly eclaireur?: { readonly membre: string; readonly lieu: IdDeLieu };
  /** Absent : aucun camp encore, celui de sa position (`campDe`), et toujours sans `ReglageDuTour.depuisLeCamp`. Le lieu où la compagnie vit, d'où
   *  elle sort et où elle rentre à la clôture du tour ; seul écrivain, le tour (`noyau/tourDeCampagne.ts`). MyEdO/game#7875 */
  readonly camp?: IdDeLieu;
  /** Absent : aucun lieutenant, et toujours sans `ReglageDuTour.lieutenants`. Les ids de ses lieutenants, dans l'ordre où elle les a
   *  nommés, celui où ils succèdent à son chef (`noyau/lieutenants.ts`). MyEdO/game#7875 */
  readonly lieutenants?: readonly string[];
}

/** Une compagnie telle qu'une autre l'a vue : son lieu, la minute, et ses hommes debout alors ; d'un éclaireur, la Carrière
 *  ou la Créature de chacun de ses membres (`composition`, les ids). MyEdO/game#7875 */
export interface BandeVue { readonly lieu: IdDeLieu; readonly minute: number; readonly effectif: number; readonly composition?: readonly string[] }

/** Ce qui se règle d'un captif au départ du tour : le sort que son gardien a choisi, `hommes` ceux que l'essai de la minute `essai` a convaincus de le suivre ; l'un
 *  des siens reçu en échange (`contre`) ; le rachat d'hommes par leur faction, `montant` sous déjà payés ; ou une rançon payée, en sous, due à qui le gardait. MyEdO/game#7707 */
export type CaptifARegler =
  | { readonly captif: string; readonly sort: 'rancon' | 'liberation' | 'justice' }
  | { readonly captif: string; readonly sort: 'enrolement'; readonly hommes: number; readonly essai: number }
  | { readonly captif: string; readonly sort: 'echange'; readonly contre: string }
  | { readonly captif: string; readonly sort: 'rachat'; readonly montant: number }
  | { readonly verse: number; readonly lieu: IdDeLieu; readonly gardien?: IdDeCompagnie };

/** Ce qu'une compagnie se rappelle de la partie hors du groupe : son brouillard, les noms qu'elle a vus, son meneur, son
 *  journal et ses repères, ses indices et ses dialogues.
 *  MyEdO/game#5325 ; MyEdO/game#6357 */
export type MemoireDeCompagnie = Pick<EtatDeJeu, 'explored' | 'personnesVues' | 'meneurChoisi' | 'journal' | 'reperesDuJournal' | 'clues' | 'dialogueHistory' | 'abattus' | 'combatsRapportes' | 'ambitionsSoldees'>;

/** Un héros retenu loin des siens, ni engagé au groupe ni en réserve : la compagnie d'où il vient, la minute où il l'a quittée, et le
 *  `terme` (minute de jeu) qui le rend, s'il en a un. */
interface HerosRetenu {
  readonly heros: Combatant;
  readonly compagnie: IdDeCompagnie;
  readonly depuis: number;
  readonly terme?: number;
}

/** Un héros hors du jeu, que rend la fin de l'effet qui l'en tient (`ActiveEffect.retireDuJeu`), au `terme` qu'elle a. Posé et retiré par
 *  `noyau/retraitDuJeu.ts`. VDM 06 l.405 ; VDM 09 l.390 */
export interface HorsDuMonde extends HerosRetenu {
  readonly horsDuMonde: true;
}

/** Un héros détenu : le lieu et la geôle qui le gardent, la
 *  gravité du délit qui l'y a mené, et ce qui l'en sort : son `terme` ou le paiement de son `amende` (sous de cuivre) ; sans l'un ni
 *  l'autre, rien ; `ensuite` : les peines qu'il purge après elle ; `homme` : sa place dans l'effectif d'un lieu (`MembreDeLaReserve.homme`). `captif` : c'est un
 *  prisonnier de guerre, que tient la compagnie `gardien`, absente : le lieu ; son `amende` est sa rançon ; `essai` : la minute où il a tenté l'évasion, ou où
 *  on a tenté de l'enrôler. Posé et retiré par `noyau/justiceFlow.ts`. DSLF 085 l.11 ; DSLF 090 ; MyEdO/game#7420 ; MyEdO/game#7707 */
export interface Detenu extends HerosRetenu {
  readonly lieu: RefDeLieu;
  readonly geole: Geole;
  readonly gravite: Gravite;
  readonly amende?: number;
  readonly ensuite?: readonly Peine[];
  readonly homme?: HommeDuLieu;
  readonly captif?: { readonly gardien?: IdDeCompagnie };
  readonly essai?: number;
}

/** Une peine de détention : sa geôle, et ses `jours`, au bout desquels se jouent les ops `puis`, ou son `amende` (sous de
 *  cuivre) ; sans l'un ni l'autre, à vie. DSLF 090 ; MyEdO/game#7420 */
export interface Peine {
  readonly geole: Geole;
  readonly jours?: number;
  readonly amende?: number;
  readonly puis?: readonly GameOp[];
}

/** La fiche gardée d'un PNJ de scène (`EtatDeJeu.fichesDesPnj`) : la scène où il vit et sa fiche, à l'id de son entité. */
export interface FicheDePnjGardee {
  sceneId: string;
  fiche: Combatant;
}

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
  /** Le tour de campagne en cours (`noyau/tourDeCampagne.ts`), posé au tour 1 par l'ouverture d'une partie neuve d'un jeu
   *  qui déclare un réglage ; `null` : aucun tour. MyEdO/game#5753 */
  tourDeCampagne: TourDeCampagne | null;
  /** Le site où se tient le groupe (`entrerAuSite`, `quitterLeSite`) ; null hors de tout site. Lustria 84 l.9 */
  site: EtatDuSite | null;
  /** Les sites quittés, par lieu, avec leur rangée découverte et leurs fouilles épuisées. Lustria 84 l.9-11, l.44 */
  sitesVisites: Record<import('../lib/idDeLieu').IdDeLieu, EtatDuSite>;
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
   *  EDO 02 l.114) : la ligne d'identité qu'on lit (`identitesResolues`). Traversent les scènes ; vidés en nouvelle partie. */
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
  /** Les contrats ouverts au groupe à la dernière relecture (`relireLesConditionsDEtat`, `contratsOuverts`), à leur clé
   *  (lieu, établissement, offre) : un contrat qui y entre sous un tour de campagne ouvert se dit en fait du tour
   *  (`contrat-offert`), un contrat refermé en sort. MyEdO/game#7018 */
  contratsOffertsAuGroupe: { lieu: IdDeLieu; etablissement: string; offre: string }[];
  /** Les objectifs des offres `exclusif` qu'une autre bande tient au monde d'où vient cette partie (`partieDerivee`), par id :
   *  l'offre y est tenue (`offreTenue`). Vide au monde, dont la pile (`objectives`) les porte. MyEdO/game#5325 */
  exclusifsTenus: string[];
  /** Les personnages nommés du bestiaire (`nommesPlaces`) qu'aucun héros placé ne porte ici et qui ne s'offrent plus : ceux
   *  d'une autre bande du monde d'où vient cette partie (`partieDerivee`), et les morts d'une compagnie sortie de l'état
   *  (`retirerLaCompagnie`). MyEdO/game#5325 */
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
  /** Jeux de taverne ouverts (option `jeux-de-taverne`, NADJ 16) — null = fermé ; `result` = dernière partie. */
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
   *  MDG 15 l.145, l.149 */
  serieSubie: SerieSubie | null;
  /** Les PNJ DE SCÈNE hébergés hors combat, chacun sous sa scène (`hebergerLePnjGarde`) : celui qui incante (effet
   *  `castSpell`) et ceux qui doivent un Test d'entretien ou vivent des Rounds écoulés, le temps des étapes qu'ils
   *  portent. Lus par `acteursEnJeu` et par la lecture des fiches gardées (`ficheGardee`), renouvelés par
   *  `touchActors` (le conteneur, jamais le combattant muté en place), rendus au registre par `libererLesPnjsHeberges`.
   *  Un membre du bord que les Éclats touchent y attend, à son `poste`, les dés qu'il doit (MDG 13 l.668). #5166 #5350 */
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
  pendingTest: PendingTest | null;
  /** Exposition à une Influence corruptrice en cours (LDB 19) — Test différé par modale. */
  pendingCorruption: PendingCorruption | null;
  /** Tests de SEUIL de Corruption (LDB 19 l.70) EN ATTENTE du slot `pendingCorruption`, dans l'ordre où
   *  ils sont dus — le slot est UNIQUE, et une RAFALE de gains (deux héros franchissant leur seuil dans
   *  la MÊME bande de fin de combat) y ferait sinon tomber tous les suivants sur le repli auto-résolu :
   *  un Test RAW roulé en silence. Vidée un à un par `releaseCorruptionSlot` (`corruptionFlow`). */
  corruptionQueue: PendingCorruption[];
  /** Les Expositions à la Corruption de l'instant courant chez un maître et ses bêtes liées, une par porteur et par source
   *  (`crochetsDeCorruption`). ADE3 70 l.47 */
  expositionsDesLies: ExpositionDUnLie[];
  pendingAttack: PendingAttack | null;
  /** Pilonnage INDIRECT en cours (« viser une case », AA 10 l.169-171) : pièce indirecte servie en attente du
   *  point d'impact (placeur de zone source 'siege'). Clic-case → `poserLePointDImpact`. */
  pendingSiegeAim: PendingSiegeAim | null;
  pendingZoneADeplacer: PendingZoneADeplacer | null;
  pendingDefense: PendingDefense | null;
  /** « Je te renie ! » (LDB 17 l.67) : choix subir la mutation / la refuser (1 Résilience). */
  pendingRenounce: PendingRenounce | null;
  pendingDisengage: PendingDisengage | null;
  /** Déplacement-puis-interaction : le décor visé ET la case où la marche PLANIFIÉE se termine
   *  (`ExploreMovePlan.dest` — abord d'une place, ou case adjacente d'un décor fouillable). L'interaction
   *  se consomme À CETTE CASE : une adjacence CROISÉE en chemin ne l'ouvre pas (le chemin vers l'abord
   *  d'une place longe la table, et la fouille/assise s'y déclenchait à mi-parcours, hors de l'abord). */
  pendingInteract: PendingInteract | null;
  pendingCast: PendingCast | null;
  /** Test Étendu en cours (LDB 12 : DR cumulé vers une cible, ex. crochetage) : flux multi
   *  SÉQUENTIEL — un Round à la fois (`FLOWS.testEtendu`), cumul dans `jetValider('testEtendu')`. */
  pendingExtendedTest: PendingExtendedTest | null;
  /** Enfoncer une porte à PLUSIEURS (EDO Appendice 2 : objet BE/B) : flux multi PARALLÈLE — chaque
   *  héros frappe (`FLOWS.enfoncerLaPorte`), cumul des dégâts vs B dans `jetValider('enfoncerLaPorte')`. */
  pendingForceDoor: PendingForceDoor | null;
  /** DÉSIGNATION d'un héros pour un état de campagne (Effet `designerHeros`, EDO 02 l.91). */
  pendingDesignationHeros: PendingDesignationHeros | null;
  /** LOT DE DÉS d'un étal (#1426) : les tirages d'ouverture d'un marché/port, posables d'un bloc. */
  pendingEtalLot: PendingEtalLot | null;
  /** CASCADE séquentielle influençable (jets de NUIT / VOYAGE) : une étape à la fois (`FLOWS.cascade`),
   *  conséquence par `kind` + avancée du curseur dans `jetValider('cascade')` (`advanceCascade`, noyau/cascade.ts). */
  pendingCascade: PendingCascade | null;
  /** Pile de cascades SUSPENDUES (`suspendActiveCascade`/`resumeSuspendedCascade`, noyau/cascade.ts) :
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
  /** SÉQUENCE EN COURS (socle `noyau/sequenceCore`, #1279) : la situation qui se joue en MANCHES
   *  jusqu'à une issue — poursuite terrestre (LDB 15), jeu de taverne opposé (NADJ 16), demain les
   *  crises de mer. État GÉNÉRIQUE (id de définition, rang de manche, cumuls par camp, paramètres
   *  d'auteur) + la charge utile du domaine ; persisté entre les manches. `null` hors séquence. */
  sequence: EtatDeSequence | null;
  /** Incantation OPPOSÉE (`spec.opposed`) : chaque CIBLE oppose son Test (FM/Int) à l'incantation
   *  figée (`pendingCast.result`) — multijet DANS la modale de cast (cible IA = rangée témoin
   *  auto-roulée, cible héros = interactive). `jetValider('opposition')` agrège → `pendingCast.opposedOutcome`
   *  → `jetValider('incantation')` applique (cible résistante = aucune op ; sinon ops à la marge). */
  pendingCastOpposition: PendingCastOpposition | null;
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
  /** Soin de Guérison en cours (modale interactive, combat ou hors-combat). */
  pendingHeal: PendingHeal | null;
  /** Passe de Chirurgie en cours (jet INFLUENÇABLE du chirurgien, modale embarquée dans l'infirmerie). */
  pendingSurgery: PendingSurgery | null;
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
  /** Manœuvre navale en cours (MDG 13 : Test de Navigation du barreur → vire le cap + avance). */
  pendingShipManeuver: PendingShipManeuver | null;
  /** Tir de batterie en cours (MDG 14 : Test d'équipage des Artilleurs → volée sur la cible). */
  pendingShipBattery: PendingShipBattery | null;
  /** Chanson de marin en cours (Talent, MDG 09 l.32-40 : choix de la chanson + Test de Divertissement (Chant)). */
  pendingShanty: PendingShanty | null;
  // (Psychologie de combat : cascade de Round, cf. openRoundStartPsych/openRoundEndCascade.)
  /** Modale d'ordre de Round en attente (Chance, 3e usage : pré-emption d'initiative). */
  pendingRoundStart: { round: number; readyBySeat?: Record<number, boolean> } | null;
  /** Tir rapide (LDB 10) : id du héros dont la visée d'interruption est ARMÉE pendant la pause (badge de la
   *  frise) — le prochain clic sur un adversaire (carte OU frise) déclenche `declencherLeTirPreventif`. `null` = aucune. */
  preemptAiming: string | null;
  /** Sauvetage par le Destin en attente, TÊTE de sa file (LDB 17 l.29-32) ; avant les Dégâts, la touche suspendue que sa
   *  reprise rejoue, coup ou Projectile magique (CRB 025 l.25 ; CRB 070 l.31). Posé par `ouvrirLaFenetreDuDestin`. */
  pendingFateSave: ({ heroId: string } & (
    /** `effets` : ce que le coup fait aux autres et qui attend ce choix ; `tranchee` : le choix est fait, ils se jouent. LDB 17 l.32 */
    | { source: 'hit'; avantLeCoup: Combatant; cause: Extract<CauseDuDeces, { genre: 'coup' }>; effets?: readonly EffetDuCoup[]; tranchee?: true }
    | { source: 'avantLesDegats'; suite: SauvegardeSuite; cause: Extract<CauseDuDeces, { genre: 'coup' }> & { assaillantId: string } }
    | { source: 'immediate' | 'slow'; cause: CauseDuDeces }
  )) | null;
  /** Les fenêtres de Destin qui suivent `pendingFateSave` dans une même résolution, dans l'ordre où elles sont dues : la
   *  suivante prend le slot quand la tête est tranchée (`avancerLaFileDuDestin`), patron de `corruptionQueue`. */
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
    id: string; label: string; activeAxes?: string[]; narratif?: NarratifBlock; projet: { id: string };
  }) | null;
  /** Interlude « Entre deux aventures » (LDB 22-23, Jalon 5) — état + dépôts bancaires + commandes. */
  interlude: InterludeState | null;
  bank: BankDeposit[];
  /** Ce qui attend un interlude à venir : l'article commandé (`articleACommander`, LDB 23 l.182 ; ADE3 69 l.13), l'expédition financée et sa mise en CO
   *  (Lustria 88 l.76-78), l'ouvrage et le jour où il est prêt : achevé en retard (ADE II 04 l.111), ou commandé, son
   *  produit fini encore à jeter (`commande`, ADE II 04 l.83, l.102) ; `aSolder` : les Activités qu'une commande passée au comptoir doit encore (MyEdO/game#7875) ; l'effet différé que porte le héros, sous le libellé
   *  de son lot, sauf si `cancelFlag` est posé (MyEdO/game#7489). */
  pendingOrders: ({ genre: 'commande'; heroId: string; articleId: string; aSolder?: number } | { genre: 'expedition'; heroId: string; table: string; mise: number } | { genre: 'ouvrage'; heroId: string; objet: ItemInstance; pretLe: number; commande?: CommandeDOuvrage; aSolder?: number } | { genre: 'differe'; heroId: string; flow: Flow; label: string; cancelFlag?: string })[];
  /** Système de Faveurs (LDB 23 l.139-151, #509) — contrepartie future acceptée en échange d'une
   *  aide immédiate ; persistée SOURCE UNIQUE, même patron que `bank`/`pendingOrders`. */
  favors: Favor[];
  /** Jet d'Activité en attente (Revenus / lancer d'Artisanat — modale, fabrique rollFlow). */
  pendingActivity: PendingActivity | null;
  /** Combat de masse / Puissance de Bataille (ADE II 08) : état de la bataille abstraite en cours
   *  (Puissance des deux armées, Round, Scènes) — null hors bataille. */
  massBattle: MassBattleState | null;
  /** Coop en ligne : état réseau sérialisable ; les objets réseau vivants (sessions, sockets du
   *  relay) restent dans la fermeture du salon (`hote/coop/salon.ts`). */
  net: NetState;
  /** Cadence de table reçue par le miroir coop. */
  cadenceHote?: Cadence;
  /** Clic sur une case que plusieurs corps partagent (`corpsQuiPorte`) : les ids des ennemis entre qui choisir lequel
   *  frapper, le corps qui les porte en dernier. AA 9 l.36 ; LDB 14 l.181 ; #7491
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
   *  l'op `echangerDuRavitaillement`, que `ravitaillementDuLieu` additionne ; purgé à l'ouverture de l'interlude
   *  suivant (`purgeAdventureEffects`). Lustria 86 l.37, l.40 ; MyEdO/game#5480 */
  ravitaillementEchange: Record<import('../lib/idDeLieu').IdDeLieu, number>;
  /** Les mécènes des colonies, par id de lieu : la Faveur due au mécène (op `faveurAcquise` à `mecene`), effacée quand elle
   *  est rompue (`breakFavor`). Lustria 86 l.38 ; MyEdO/game#5480 */
  mecenes: Record<import('../lib/idDeLieu').IdDeLieu, import('../engine/factions').MeceneDuLieu>;
  /** Les ruines annoncées des colonies, par id de lieu : posées par l'op `annoncerLaRuine`, elles tombent à l'ouverture
   *  du prochain interlude (`tomberLesRuines`), où qu'il se tienne, à moins qu'un Effet `leverLaRuine` ne les lève.
   *  Lustria 87 l.15 ; MyEdO/game#5480 */
  ruinesAnnoncees: Record<import('../lib/idDeLieu').IdDeLieu, true>;
  /** Les blocus des ports, par id de lieu : posés par l'op `bloquerLePort`, ils refusent l'appareillage depuis ce lieu et
   *  la Condition `blocus` ; purgés à l'ouverture de l'interlude suivant (`purgeAdventureEffects`) ou levés par l'Effet
   *  `leverLeBlocus`. Lustria 87 l.75 ; MyEdO/game#5480 */
  blocus: Record<import('../lib/idDeLieu').IdDeLieu, true>;
  /** Les lieux dont le Guet est renforcé, posés par l'op `renforcerLeGuet`, lus au tirage de sa présence dans toute la ville
   *  (`auTraitDuLieu`) ; purgés à l'ouverture de l'interlude suivant (`purgeAdventureEffects`). DSLF 084 l.18 */
  guetRenforce: Record<import('../lib/idDeLieu').IdDeLieu, true>;
  /** Les chefs que la partie a perdus ou remplacés et les morts à remplacer des lieux de la carte, par id de lieu
   *  (`noyau/garde.ts`, `noyau/chefsDePoste.ts`). MyEdO/game#7672 */
  postesDesLieux: Record<import('../lib/idDeLieu').IdDeLieu, EtatDesPostes>;
  /** Les villes gouvernées telles que la partie les a changées, par id de lieu (`noyau/villes.ts`). MyEdO/game#7769 */
  villes: Record<import('../lib/idDeLieu').IdDeLieu, EtatDeVille>;
  /** L'état posé aux lieux de la carte, par id de lieu : la minute de jeu où finit chacun des siens, posé par l'op
   *  `poserLEtatDuLieu`, lu par la récolte, l'eau et les auberges du lieu (`noyau/etatsPosesDesLieux.ts`). RM 48 l.67 ; LDB 48 l.712 ; LDB 49 l.20 ; ADE3 64 l.21 */
  etatsPosesDesLieux: Record<import('../lib/idDeLieu').IdDeLieu, Partial<Record<import('../data/schemas/grammaire/valeurs').EtatPoseAuLieu, number>>>;
  /** Le dernier jour de campagne (`dayIndex`) où le groupe a cherché la contrebande, par id de lieu
   *  (`chercherLaContrebande`). MyEdO/game#7473 */
  recherchesDuMilieu: Record<import('../lib/idDeLieu').IdDeLieu, number>;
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
  travelPlan: import('./travelFlow').TravelPlan | null;
  /** Billet payé dont il reste des tronçons (EDO 01 l.142) — consommé au départ de chacun, sans débit. */
  billetEnMain: import('./billetFlow').BilletEnMain | null;
  /** Issue du Marchandage de chaque billet, par `cleDeBillet` — un Test par billet (EDO 01 l.142). */
  marchandagesDeBillet: Record<string, import('../engine/bargain').BargainOutcome>;
  /** Récapitulatif du dernier segment de voyage (audit M4) — modale à l'arrivée/interruption. */
  travelRecap: import('./travelFlow').TravelRecap | null;
  /** Dernier jour (index d'horloge) traité par l'entretien quotidien (rations/faim) — anti-double-comptage. */
  lastUpkeepDay: number;
  /** Jour de la dernière aube traitée pour la réserve et les bêtes hors du groupe. */
  derniereAubeDeLaReserve: number;
  /** Fenêtres d'exposition ouvertes. LDB 20 l.206 */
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
  /** Navire de campagne PERSISTANT (MDG 13-14) — porte son `vehicleId` et son MORAL (recalculé chaque
   *  semaine par l'entretien quotidien via `tickCampaignVesselWeek`). `null` hors campagne navale. */
  vessel: CampaignVessel | null;
  /** Registre UNIQUE des Possessions (#615, SOCLE POSSESSIONS §6) — bêtes/serviteurs/véhicules/navires/
   *  engins, hors héros de `party`. Aucun mirroir par kind ; `possessionsFlow.ts` en est la plomberie. */
  possessions: Possession[];
  /** Les objets posés au sol (#3741), par l'id du décor de la scène qui les montre (`poserLObjet`) : l'objet posé puis le
   *  contenu de son contenant, uids et état intacts. Le funnel de retrait des entités (`removeEntities`) retire l'entrée
   *  du décor retiré. */
  objetsAuSol: Record<string, ItemInstance[]>;
  /** Écran PORT ouvert (services au navire à quai — MDG 15) : réparation/carénage/Améliorations +
   *  commerce (offres d'achat générées à l'escale). `null` = fermé. */
  port: import('./portFlow').PortState | null;
  /** Ce que chaque compagnie a entendu dire (`noyau/rumeurs.ts`), chaque rumeur chez son porteur : celles de prix
   *  (MSRC 13 l.180), gagnées au marché, à l'auberge et en route, qui ne valent qu'à la vente de leur compagnie au Lieu désigné ;
   *  celles de site et de détenteur, qui passent d'une compagnie à une autre. Celles de la compagnie du groupe se relisent au
   *  carnet (`carnetEnVue`). MyEdO/game#7023 ; MyEdO/game#7128 */
  rumeurs: import('./rumeurs').Rumeur[];
  /** Altérations TEMPORAIRES du marché des ports (op `marcheDuPort`), lues par le port ouvert (`currentPort`) :
   *  levées au départ du navire (`escale`) ou à leur échéance d'horloge. MDG 15 l.252, l.255, l.258, l.262 */
  alterationsDuMarche: import('../engine/seaVoyage').AlterationDuMarche[];
  /** Écran MARCHÉ TERRESTRE ouvert (commerce de cargaison à un Lieu `market` de la carte — MSRC 13 l.3) :
   *  offres d'achat générées à l'arrivée. `null` = fermé. */
  landMarket: import('./landMarketFlow').LandMarketState | null;
  /** Les étals (halle, port) déjà ouverts ce jour, tels que la compagnie les a laissés (`rangerLEtal`). MSRC 13 l.26 */
  etalsDuJour: import('./etalLotFlow').EtalDuJour[];
  /** MDG 15 l.268 */
  pendingSeaActivities: import('./seaActivities').PendingSeaActivities | null;
  /** Permission de RELÂCHE À TERRE en attente de CHOIX, posée à l'accostage AVANT l'événement de
   *  port (MDG 15 l.245). */
  pendingShoreLeave: PendingShoreLeave | null;
}

/** L'état et les actions du jeu (#2817 D5) : ce que reçoivent les flux du noyau. */
export type Jeu = EtatDeJeu & ActionsDuNoyau;

/** Valeurs initiales des champs de jeu (#2817 D5) : un objet neuf à chaque appel. */
export function etatInitialDuJeu(debut = campaignStart()): EtatDeJeu {
  const jour = dayIndex(debut);
  return {
    screen: 'menu',
    gameTime: debut,
    lastUpkeepDay: jour,
    derniereAubeDeLaReserve: jourDeLaDerniereAube(debut),
    etatDeContagion: { fenetres: [] },
    travelDayHours: { day: jour, foot: 0, mount: 0, marched: false },
    lastNightDay: jour,
    vessel: null,
    possessions: [],
    objetsAuSol: {},
    rumeurs: [],
    alterationsDuMarche: [],
    landMarket: null,
    etalsDuJour: [],
    worldMap: null,
    tenants: {},
    entreprises: {},
    ententes: {}, reputations: {}, accords: [], pourparlers: [],
    fretDesLieux: {},
    ravitaillementEchange: {},
    mecenes: {},
    ruinesAnnoncees: {},
    blocus: {},
    guetRenforce: {},
    postesDesLieux: {},
    villes: {},
    recherchesDuMilieu: {},
    etatsPosesDesLieux: {},
    jungle: {},
    worldMapOpen: false,
    preparation: null,
    affiches: [],
    candidats: [],
    cadreDeLaCarte: null,
    lieuOuvert: false,
    enSceneDepuis: null,
    travelPlan: null,
    billetEnMain: null,
    marchandagesDeBillet: {},
    travelRecap: null,
    party: [],
    participantsDeCampagne: [],
    joueurLocal: null,
    tailleDuGroupe: 0,
    formatDuContenu: null,
    successionDuPatron: null,
    succession: { titulaireParHeros: {}, droits: [] },
    dossiersDeDestinee: {},
    contenuDuProjet: null,
    compagnies: [{ id: ID_DE_LA_COMPAGNIE_DU_GROUPE, label: t('compagnie.duGroupe'), reserve: [], position: null }],
    compagnieDuGroupe: ID_DE_LA_COMPAGNIE_DU_GROUPE,
    meteosDuCiel: [],
    offreLesPretires: false,
    richesseDeDepartDeCompagnie: null,
    profilsDeCompagnie: {},
    reglageDuTour: null,
    tourDeCampagne: null,
    site: null,
    sitesVisites: {},
    meneurChoisi: null,
    scene: null,
    campaignNarratif: null,
    mode: 'exploration',
    partyWiped: false,
    facing: {},
    localIntent: null,
    dispelCarrierId: null,
    prochainId: 1,
    suiteDesBrouillons: { graine: 0, rang: 0 },
    creation: null,
    levee: null,
    partyPos: { x: 0, y: 0 },
    lightLevel: null,
    flags: {},
    etats: {},
    identitesFigees: {},
    remisesDeDocument: 0,
    objectives: [],
    objectifsSoldes: [],
    etapesFranchies: [],
    ambitionsPrises: [],
    placesDAmbition: [],
    abattus: [],
    combatsRapportes: [],
    ambitionsSoldees: [],
    contratsOffertsAuGroupe: [],
    exclusifsTenus: [],
    personnagesTenus: [],
    chapitreDepuis: null,
    clotureConsommee: false,
    finsTenues: {},
    finsAtteintes: {},
    victoiresLues: [],
    recapAjourne: false,
    clues: {},
    explored: {},
    personnesVues: {},
    journal: [],
    reperesDuJournal: [],
    lignesAuJournal: 0,
    faitsDuTour: [],
    combatsOuverts: 0,
    dialogue: null,
    dialogueHistory: [],
    merchant: null,
    merchantStocks: {},
    modificateursDuMarcheDIntermede: [],
    tavernGames: null,
    battle: null,
    serieSubie: null,
    pnjsHeberges: [],
    critiquesSuspendus: [],
    campaignSceneId: null,
    interlude: null,
    bank: [],
    favors: [],
    massBattle: null,
    net: initialNet(),
    ...initialFields(),
  };
}
