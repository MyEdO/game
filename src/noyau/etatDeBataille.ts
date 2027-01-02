/** La bataille en cours, son tour, ses objectifs et le bord d’un navire. */
import type { PosteDuBord } from './etat';
import type { Camp, CampDeLaRencontre } from '../engine/relations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { TirageDuGenerateur } from '../data/schemas/grammaire/generateur';
import type { EtatDIntrigue } from '../data/schemas/grammaire/intrigue';
import type { TenueDeLaReserve } from '../engine/magic';
import type { Combatant, ItemInstance } from '../engine/types';
import type { IssuesDesCamps } from '../engine/toucheResolue';
import type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
import type { BattleActionMode } from '../data/schemas/defs/combat/actions';
import type { Dir8 } from '../geometry/dir8';
import type { IdDeCompagnie, IdDeHerosPlace } from './designations';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { MoveSnapshot } from './monde/combatGeometry';
import type { BattleZone, PoseDeZone, Teleportation } from './monde/zones';
import type { JournalDeCombat } from './combatLog';
import { type AdversaireDuCombat } from './compagnies';
import type { ChargeDeChoc } from './pendings/fuite';
import type { PertesDesCamps, ScheduledEffect } from './pendings/echeances';
import type { AttaqueDue } from './pendings/attaque';
import type { DeviationCtx } from './pendings/critique';
import type { EffetDuCoup } from './pendings/suiteDuCoup';
import type { VictoryCondition } from './monde/scene';
import type { RaisonDeLIssue, SortieDuGroupe } from './objectifDeBataille';
import type { Pt } from './monde/path';
import type { ArgumentsDuReglage } from './reglagesDuJet';
import type { AttackResult } from '../engine/modeDeCombat';
import type { LaissezPasser } from '../engine/actesReconnus';
import type { TermeDeBareme } from '../engine/modeleDeProgression';
import type { Weapon } from '../engine/objetPossede';

/** Postures de tir PRÉ-ARMÉES d'un combattant (`BattleState.stances`) : les champs qu'elles
 *  pré-remplissent sur le `AttaqueDue` de son prochain tir. `tirImmobile` — tir IMMOBILE
 *  (`LDB 14 l.70`) ; `dansLeTas` — « Tirer dans le tas » (`LDB 14 l.104`, `l.114`). */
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
  | { kind: 'frappePilotee'; pa: AttaqueDue; reprise?: GesteDeSuite }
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
  /** Les réglages que la décision de l'IA pose sur l'étape d'attaque que son geste ouvre à l'acteur du tour (arme,
   *  deux armes, feinte), joués avant son dé par le jeu d'office (`cascade.jouerLeJetDOffice`) ou
   *  l'Auto-combat (`combatAuto.autoResolveCascade`), puis consommés. */
  reglages?: readonly ArgumentsDuReglage[];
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

/** Une étape suspendue au sort de son coup (`etapeId` : Déviation `self`, Piège-à-lame, dé de la pièce que le coup menace, Test ou
 *  choix que le coup a posé ; ou la clé d'une touche, `ToucheSansJet.avantLeCoup`) : `avantLeCoup`, le porteur tel qu'avant le coup (`instantaneAvantLeCoup`), retirée quand l'étape
 *  est jouée ou tombe ; `ctx`,
 *  le coup dévié, que le dé de la pièce recompte ; `effets`, ce que le coup fait aux autres et qui attend cette étape
 *  (`combat/effetsDuCoup.ts`). LDB 17 l.32 ; LDB 63 l.32 ; ADE3 27 l.25 */
export interface CritiqueSuspendu { etapeId: string; porteurId: string; avantLeCoup: Combatant; ctx?: DeviationCtx; effets?: readonly EffetDuCoup[] }

/** Une bande de la rencontre : ses membres présents au début du combat, et ceux déjà comptés tués ou réduits à 0
 *  Blessure. MSRC 43 l.72-74 */
export interface BandeDeRencontre {
  effectif: string[];
  pertes: string[];
  /** Ses membres dont la Blessure est déjà comptée. EDO 36 l.27 */
  blesses?: string[];
  /** Ses membres montés un jour sur le pont d'une coque d'un autre camp. MSRC 43 l.74 */
  abordeurs?: string[];
  /** La coque de son bord a touché une coque adverse (`pontsAuContact`). MSRC 43 l.74 */
  aLAbordage?: true;
}

/** Deux coques que des lignes de grappin lient (`noyau/grappins.ts`) : la coque des lanceurs, la coque visée, chaque corde
 *  et son lanceur, et leur contact. MSRC 43 l.68-70 */
export interface Amarrage {
  coque: string;
  cible: string;
  cordes: { corde: string; lanceur: string }[];
  reunies: boolean;
}

/** La réserve d'un camp, hors du plateau : ses compagnies et les membres qu'elles y tiennent, le Round à partir duquel
 *  elle entre, son départ, celui de son camp, et le point que vise sa formation. MyEdO/game#5215 */
export interface ReserveDeScenario {
  camp: CampDeLaRencontre;
  compagnies: AdversaireDuCombat[];
  auRound: number;
  depart: Pt;
  cible: Pt;
}

/** La personne que le scénario met en jeu (`PersonneDeScenario`), un combattant d'aucun camp : les lieux où elle erre, tour à tour ; qui elle
 *  suit (`escorte`) ; sous `lien`, l'autel où le camp `camp` la tient attachée tant que `tient`, le Round au bout duquel elle y meurt, et les PX qu'il en
 *  reçoit ; et la prime que vaut son retour. MyEdO/game#5215 */
export interface PersonneEnBataille {
  id: string;
  itineraire: string[];
  escorte?: string;
  lien?: { camp: CampDeLaRencontre; autel: Pt; auRound: number; tient: boolean; offrande?: TermeDeBareme };
  prime: string[];
}

/** Le scénario de la bataille (`PoseDuScenario`) : son nom et la phrase de chaque camp, à son rôle ; ses objets, par uid, portés ou
 *  au sol, et si le fuyard lâche les siens (`lachesEnFuite`) ; l'Influence à laquelle ils exposent leur porteur, et ceux qu'elle a déjà touchés ; ses objets cachés, chacun
 *  avec son lieu, et les lieux qui restent à fouiller ; ceux qui restent au fond de l'eau d'un lieu (`fond`) ; sa personne ; le camp au milieu du plateau (`encercle`) ; les chefs qui ont déjà défendu son lieu (`aguerris`) ; la réserve qui n'est pas entrée ; `renforce`, le camp dont elle est entrée ; les camps qui ont pu piéger le plateau et ce qu'ont donné leurs poses (`pieges`). MyEdO/game#5215 */
export interface ScenarioEnBataille {
  label: string;
  annonce: Partial<Record<CampDeLaRencontre, string>>;
  objets: string[];
  exposition?: import('../engine/corruption').ExposureLevel;
  exposes: string[];
  lachesEnFuite?: true;
  cache?: { lots: { lieu: string; lot: ItemInstance[] }[]; aFouiller: string[] };
  fond?: { lieu: string; lots: ItemInstance[][] };
  personne?: PersonneEnBataille;
  encercle?: CampDeLaRencontre;
  aguerris?: string[];
  reserve?: ReserveDeScenario;
  renforce?: CampDeLaRencontre;
  pieges?: { camps: readonly CampDeLaRencontre[]; poses: readonly PoseDePiege[] };
}

/** Ce qu'a donné la pose du piège `sorte` par `poseur`, du camp `camp`. CRB 027 l.102-104 */
export interface PoseDePiege { poseur: string; camp: CampDeLaRencontre; sorte: string; issue: 'pose' | 'rate' | 'maladresse' }

/** Un Tir rapide jeté dont les effets attendent les autres jets de son rang. LDB 11 l.103 */
export interface TirRetenu { arme: Weapon; res: AttackResult; victimeId: string; passe: LaissezPasser; retard?: number }

/** Un participant au Tir rapide du Round : son rang venu (`auRang`), sa `cible`, puis son tir, `parti` tant qu'il se joue, ou
 *  jeté et retenu. LDB 11 l.103 */
export interface TireurRapide { id: string; auRang?: true; cible?: string; tir?: 'parti' | TirRetenu }

export interface BattleState {
  combatants: import('./monde/coqueDeCampagne').CombattantDeRencontreOuTrajet[];
  order: string[];
  /** Ordre d'initiative CANONIQUE (immuable) ; `order` en est dérivé chaque Round (Maladresse
   *  « agir en dernier » / pré-emption Chance = effets d'UN Round, non permanents). */
  baseOrder?: string[];
  turn: number;
  round: number;
  /** Les gens du bord sans fiche gardée qui se battent, chacun à son poste tel qu'il y est entré (`gensDuBord`) ; la fin de la
   *  rencontre les rend à leur registre (`rendreALEquipage`). MDG 77 l.11-20 */
  gensDuBord?: Readonly<Record<string, PosteDuBord>>;
  /** Marins ayant déjà contribué à un Test d'équipage CE ROUND, par navire (`shipId → crewId[]`). Réinitialisé au début de
   *  chaque Round (`enterRoundStartPause`) ; un marin déjà listé cumule (MDG 72 l.48). Un aéronef s'y inscrit lui-même une fois sa manœuvre du Round
   *  faite (`appareilAManoeuvre`). DPG 28 l.19 */
  crewActed?: Record<string, string[]>;
  /** Le DR acquis, d'un Round à l'autre, au crochetage de chaque verrou (`verrouKey`). LDB 09 l.168 */
  serruresEntamees?: Record<string, number>;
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
   *  Le TYPE vient de `MODES_ARMABLES` (`src/data/schemas/defs/combat/actions.ts`). */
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
  /** Ce que les Actions de ce Tour font de la réserve de Focalisation de l'actif. VDM 10 l.139 ; CRB 070 l.59 */
  reserveTenue?: TenueDeLaReserve;
  /** L'Action de ce Tour est PERDUE (`loseTurn`, cause `perdue`) : rien ne la rend avant le Tour suivant (`rendreLAction`).
   *  LDB 41 l.76 */
  actionPerdue?: true;
  /** Les combattants dont l'attaque de fin de rencontre est jouée (`jouerLesAttaquesDeFin`). TOS 21 l.25 */
  attaquesDeFin?: string[];
  /** Le combattant de ce Tour, quand il l'a ouvert en vol (`ouvrirEnVol`) : il ne s'y déplace qu'au Vol. LDB 85 l.435 ; CRB 115 l.108 */
  partiEnVol?: string;
  /** Le combattant de ce Tour, quand il l'a ouvert Engagé (`ouvrirLeTour`). CRB 115 l.374 */
  engageAuDebutDuTour?: string;

  /** Le TOUR EN COURS de la clé `round:turn:id` (#1852, #3058, #3059) : la décision de l'IA s'il l'a décidé
   *  (`decide`, posé par `runEnemyAI` seul) et le geste différé de ce tour, de l'IA ou du joueur. Une clé différente de
   *  celle du tour courant = un enregistrement périmé. `armerLaSuite` est le seul armeur de sa suite, `jouerLaSuite`
   *  sa seule garde, `maybeRunEnemyTurn` son seul point de reprise (`combat/passageDuTour.ts`). Porté par `battle` : il naît
   *  et meurt avec le combat. */
  tourEnCours?: TourEnCours;
  /** Les participants au Tir rapide du Round, déclarés à la pause (`debutDuRound.viser`) et par l'IA au lancement, qui n'ont
   *  pas fini leur tir (`runPreemptShots`, repris par `reprendreLesTirsRapides`). LDB 11 l.97-103 ; LDB 17 l.29-32 */
  tirsRapides?: TireurRapide[];
  /** Les Actions de plus déjà prises ce Tour (`prendreLActionDePlus`). ADE II 21 l.236 */
  actionsDePlus?: number;
  /** L'une d'elles a été achetée à la réserve d'Avantage (`acheterUneAction`). AA 84 l.37 */
  actionAchetee?: true;
  /** Les États infligés par Coup tordu ce combat : `<auteur>><cible>` et leurs ids. AA 84 l.34 */
  coupsTordus?: Readonly<Record<string, readonly string[]>>;
  /** La file des Actions jouées hors du tour, par rang d'Initiative : une entrée, une Action, sans Mouvement ni déclencheur de
   *  tour. `reprise` : celui après qui le tour reprend, posé tant que la première entrée se joue, `null` quand nul ne le précède ;
   *  `mort` : celle qui se constate une fois l'Action jouée. VDM 27 l.98 ; VDM 57 l.264 */
  actionsImmediates?: { file: { id: string; mort?: { cause: import('../engine/types').CauseDuDeces; auteur: string | null } }[]; reprise?: string | null };
  /** Le set d'armes a-t-il déjà été changé ce Tour ? Plafond MAISON 1×/tour (dégainer = Action gratuite,
   *  cadence laissée au MJ, LDB 13 l.106). Reset au tour. */
  loadoutSwapped?: boolean;
  /** POSTURES DE TIR PRÉ-ARMÉES, par id de combattant. La posture se choisit AVANT
   *  qu'une cible existe (case de console) : la construction du `AttaqueDue` la consomme
   *  (`openAttackCascade`), le tir et le changement de Tour la vident. Les champs sont ceux du
   *  `AttaqueDue` qu'elle pré-remplit — aucune sémantique parallèle. */
  stances?: Record<string, ShootingStance>;
  log: JournalDeCombat;
  over: null | IssuesDesCamps;
  /** Ce que les camps ont en propre dans cette bataille (`noyau/blocs.ts`) ; absent, deux camps sans rien à eux. MyEdO/game#5210 */
  camps?: Partial<Record<CampDeLaRencontre, import('./blocs').CampDeBataille>>;
  /** Par zone d'effet de la scène, les Rounds de suite à la fin desquels chaque camp du bloc qui la tient l'a tenue
   *  (`tenuesDuRound`), que lit la Condition `lieuTenu`. MyEdO/game#5210 */
  tenues?: Readonly<Record<string, Readonly<Partial<Record<CampDeLaRencontre, number>>>>>;
  /** Le groupe sorti d'une bataille que d'autres camps finissent sans lui (`checkBattleOver`) : son issue. MyEdO/game#5210 */
  groupeSorti?: SortieDuGroupe;
  /** Les pertes du combat reporté, par camp, le groupe et ceux où un joueur a une bande, et par membre touché, dans l'ordre de
   *  `herosPlaces` (`pertesDuCombat`). #5742 ; MyEdO/game#6358 */
  pertes?: PertesDesCamps;
  /** Chez le joueur battu par un autre joueur (`partieVueDuSiege`) : le porteur au siège de qui l'écran de son issue se ferme,
   *  et si c'est fait. Absent : le siège du monde le ferme. MyEdO/game#6358 */
  sortie?: { porteur: string; faite: boolean };
  /** Les lumières portées par des combattants que le joueur ne voit pas, sans porteur (`partieVueDuSiege`). MyEdO/game#6358 */
  lumieres?: import('./monde/vision').LightSource[];
  /** Ce qui finit la bataille à but au sol (`issueDeLObjectif`), posé avec son issue décidée (`checkBattleOver`). MyEdO/game#5215 */
  raison?: RaisonDeLIssue;
  onVictory?: Flow;
  /** Cf. `EncounterDef.onDefeat`. MyEdO/game#687 */
  onDefeat?: Flow;
  /** Les évènements de Round de la rencontre (`EncounterDef.auRound`) qui n'ont pas encore joué. MyEdO/game#5211 */
  auRound?: import('./monde/scene').EncounterDef['auRound'];
  /** Le dernier évènement de Round annoncé (`EncounterDef.auRound`, son `annonce`), et son Round. MyEdO/game#5215 */
  evenement?: import('../data/schemas/grammaire/evenementDeRound').AnnonceDEvenement & { round: number };
  /** Objectif de victoire authorable (#197). Absent = `allEnemiesDead` (défaut historique, `checkBattleOver`). */
  victoryCondition?: VictoryCondition;
  /** Le scénario de la bataille (`noyau/objetsDuScenario.ts`), quand une rencontre du tour l'a tiré. MyEdO/game#5215 */
  scenario?: ScenarioEnBataille;
  /** Restriction d'armes à distance de la rencontre (#471, `EncounterDef.banRanged`) — copiée au
   *  démarrage du combat, lue par `resolveAttack`/`firedAttackBlock`. Absent/false = autorisées. */
  banRanged?: boolean;
  /** Une rixe, du tour (`RencontreDuTour.rixe`) ou de la scène (`EncounterDef.rixe`) : chacun y retient ses coups, à l'arme qui le permet. LDB 18 l.30 ; MyEdO/game#7194 */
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
   *  comptés comme pertes (`noyau/deroute.ts`). MSRC 43 l.72-74 ; AU1 24 l.74 */
  bandes?: Partial<Record<Camp, BandeDeRencontre>>;
  /** Les exemplaires (`ItemInstance.uid`) déjà utilisés dans ce combat (`noyau/combat/objetsEnCombat.ts`). ADE II 21 l.210 */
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
  /** La rupture du combat de l'actif à ce tour, dont sa poursuite tire son avance. AA 83 l.113-123 */
  rupture?: import('../engine/pursuit').RuptureDeCombat;
  /** La morale de la rencontre (`EncounterDef.deroute`), copiée au démarrage du combat. MSRC 43 l.72-74 */
  deroute?: import('./monde/scene').EncounterDef['deroute'];
  /** Les coques liées par des lignes de grappin, posées au démarrage du combat (`noyau/grappins.ts`). MSRC 43 l.68-70 */
  amarrages?: Amarrage[];
  /** Zones persistantes : fumée du Souffle (`blocksLoS`), Mur de feu (`onCross`), Grands feux d'U'Zhul (`perRound`).
   *  Leur durée se décompte à la fin de chaque Round (`decayZones`, `noyau/monde/zones.ts`). */
  zones?: BattleZone[];
  /** Les reconstitutions en Rounds à venir (`scheduleRespawn`), échues à l'horloge (`fireScheduledEffects`) : elles
   *  tiennent la rencontre ouverte à leur camp (`checkBattleOver`), et échoient à sa clôture (`finalizeBattle`). SWC 06 l.85-89 */
  reconstitutions?: ScheduledEffect[];
  /** « Avantages et Magie » (LDB 46 l.126-128) : cibles déjà visées par un Sort d'un Domaine CE Round —
   *  re-viser la même cible avec le même Vent donne +1 Avantage au lanceur. Purgé chaque Round. */
  domainCasts?: { targetId: string; domain: string }[];
  /** Option « Vents Tourbillonnants » (LDB 46 l.182-192) : force des Vents tirée pour LE combat (ou
   *  re-tirée à chaque Round en grain `round`, `noyau/combat/roundHooks.ts`) — `mod` s'ajoute aux
   *  Tests d'Incantation ET de Focalisation (`ventsSubis`). `connusDe` = les camps dont un
   *  porteur de Seconde vue a réussi le Test de Perception (l.184) : leurs lanceurs les lisent avant leur jet
   *  (`ventsAnnonces`, `combatOrParty.ts`). Le `mod`
   *  reste appliqué (visible au breakdown du jet) même ignoré de tous. Absent = règle inactive. */
  windsOfMagic?: { roll: number; mod: number; connusDe: Camp[] } | null;
  /** Le dé du Flux magique du Round sous une Tempête de Magie, lu par `magieDuLieu`. VDM 85 l.84 */
  fluxMagique?: number;
  /** Le dé du Round de chaque phénomène du lieu qui en tire un, par id (`desDuLieu`), lu par `magieDuLieu`. VDM 87 l.63, l.69 */
  desDuLieu?: Readonly<Record<string, number>>;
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
 *  d'Ambition que pose l'Effet `poserAmbition`, ou d'un objectif secret. MyEdO/game#7017 ; MyEdO/game#7019 ; MyEdO/game#5278 */
export type PorteurDObjectif = { compagnie: IdDeCompagnie } | { heros: IdDeHerosPlace };

/** Un objectif de la pile (#238), à sa clé (`porteur`, `id`) (`memeCleDObjectif`) : re-poser la même clé met à jour le
 *  `texte`, la consigne du joueur. `porteur` absent : la partie. `poseur` et `montantAuSolde` : la compagnie qui paie et
 *  ce qu'elle paie en sous de cuivre au solde atteint, figés par l'Effet `setObjective` qui le pose. MyEdO/game#7017 */
export interface Objective {
  id: string;
  /** Le nom de l'affaire, court, figé par l'Effet qui le pose comme `texte`, son récit. MyEdO/game#7024 */
  titre: string;
  texte: string;
  /** Échéance absolue `gameTime`, posée par `setObjective` avec une `ScheduleSpec` (#668) ; passée, l'objectif échoue
   *  (`relireLesConditionsDEtat`). MyEdO/game#7017 */
  deadline?: number;
  /** Soldé dès que vraie, relue au contexte de son porteur (`solderLesObjectifsAtteints`, #5213). */
  when?: ConditionCondCtx;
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
  mandat?: { target: IdDeHerosPlace; lieu: IdDeLieu; piste?: true; refus?: true };
  /** Où il mène : le lieu de la carte, et le personnage de sa scène à y voir (`who`, `SceneEntity.id`). MyEdO/game#7827 */
  vers?: { lieu: { id: IdDeLieu }; who?: string };
  /** Posé par `setObjective` : il attend derrière ceux qui sont déjà ouverts (`objectifEnTete`). MyEdO/game#7898 */
  enRetrait?: true;
  /** Celui que le joueur suit, un seul à la fois ; seul écrivain, `epinglerLObjectif`. MyEdO/game#7898 */
  epingle?: true;
  /** L'intrigue que mène l'objectif, et le Flow de l'intrigant démasqué ; seul écrivain, `noyau/intrigueFlow.ts`.
   *  Démasquée, l'objectif échoue. HEPG 51 ; MyEdO/game#7489 */
  intrigue?: EtatDIntrigue & { demasque?: Flow };
  /** Posé par `setObjective` : celui d'un héros n'est vu que de son siège (`objectifsEnVue`) ; levé par `revelerLesObjectifs`.
   *  MyEdO/game#5278 */
  secret?: true;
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
