/** Ce que chaque étape de la décision ajoute à ce que la précédente a lu. */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { Combatant, Weapon } from '../../../engine/types';
import type { Scene } from '../scene';
import { Pt, type MoveEnv } from '../path';
import { sourcesDeMonture } from '../../mount';
import type { LosMemo, PointDeVue } from '../lineOfSight';
import type { TrappingResolver } from '../../../data/schemas/trappings.types';
import type { DoctrineData } from '../../../data';
import { ciblesAPulsion } from '../../../engine/psychology';
import type { EnemyTurnInput, CastableSpell, MemoDeLaDecision, EnemyAction } from './contrat';
import type { Candidate } from './candidats';
import type { evaluationDe } from './lecture';
import type { Mal } from './perils';
import type { BattleZone } from '../zones';

// === ÉTAPES DE LA DÉCISION : chacune ajoute à la précédente ce qu'elle en a lu.

/** Ce que l'entrée du tour donne, résolu : l'acteur, les siens, ceux qu'il combat, la scène, sa doctrine. */
export interface Tour {
  input: EnemyTurnInput;
  resolveTrapping: TrappingResolver;
  cat: Catalogue;
  enemy: Combatant;
  scene: Scene;
  voile: EnemyTurnInput['voile'];
  flying: EnemyTurnInput['flying'];
  facing: EnemyTurnInput['facing'];
  envDeMarche: MoveEnv;
  /** Tenue de formation (#196) : 0, toute l'énumération s'en tient à la case courante ; un ennemi déjà adjacent
   *  (`inMelee`/`withinMelee`, mesurés de `pos` sans passer par `reach`) reste attaquable. */
  movement: number;
  spells: readonly CastableSpell[];
  /** Les alliés posés et en action servent à la cohésion d'escouade. */
  squad: Combatant[];
  adversaires: Combatant[];
  combattants: readonly Combatant[];
  /** Géométrie de combat : la monture d'un cavalier porte portée, contact et empreinte. LDB 14 l.179 */
  corps: Combatant;
  /** Ligne de Vue de CE tour : toutes les questions `from → to` de la décision passent par le mémo (le
   *  positionnement en pose des dizaines de milliers, cf. `makeLosMemo`). */
  los: LosMemo;
  memo: MemoDeLaDecision;
  Weff: DoctrineData['poids'];
  retreatBelow: DoctrineData['retreatBelow'];
  meleeDeStructure: EnemyTurnInput['meleeDeStructure'];
  structuresDeMelee: Combatant[];
}
/** Le tour, et les adversaires que l'acteur cible ou poursuit. */
export interface Situation extends Tour {
  /** Vision réciproque : ceux qu'il PERÇOIT (LoS + lumière, comme le groupe), l'adversaire avec qui il est Engagé, perçu
   *  ou non (LDB 14 l.79 ; CRB 024 l.31), et celui que la Frénésie lui impose en Ligne de Vue (LDB 21 l.33).
   *  `perceived` absent = aucun gate. */
  heroes: Combatant[];
  /** La menace que laisse le coup qu'un geste sur les siens remplace : la plus haute, puis, les candidats comptés
   *  (`compterLesAppuis`), celle de la cible de la meilleure attaque. */
  menaceEnJeu: number;
}
/** La situation, et ce que l'acteur a en main là où il est. */
export interface Arsenal extends Situation {
  /** Action due à une Prière (LDB 40 l.71) : seules les Prières restent candidates (filtre de l'argmax). */
  priereImposee: boolean;
  /** L'attaque imposée, par la Frénésie ou par un effet, ferme ce que la barre du joueur ferme (`action-libre-hors-frenesie`). */
  frenzied: boolean;
  pos: Pt;
  /** LDB 15 l.12 */
  mpt: number;
  /** Portée de mêlée = Allonge de l'arme (RAW-3, LDB 62 l.163/164) ; 1 case par défaut. Source unique partagée avec le héros et la résolution → symétrie héros/ennemi. */
  mr: number;
  regard: PointDeVue;
  hasRanged: boolean;
  hasMeleeWeapon: boolean;
  /** Chaque arme de tir TENUE (main principale ET secondaire) a sa charge : seules les armes prêtes tirent, et
   *  l'IA ne recharge qu'au besoin (`reloadNeeded`). LDB 62 l.335 ; #4835 */
  armesDeTir: Weapon[];
  armesPretes: Weapon[];
  armesAPortee: Weapon[];
}
/** Ce que vaut une structure à portée d'assaut de l'acteur : l'arme qui la frappe d'ici, celle qu'il lui porte à pied, la
 *  pièce qu'il pousse vers elle. */
export interface AssautDeStructure {
  cible: Combatant;
  attaque?: Weapon;
  approche?: Weapon;
  poussee: { to: Pt; arme: Weapon } | null;
}
/** L'arsenal, et ceux qu'il atteint d'ici. */
export interface Viviers extends Arsenal {
  /** Adversaires au Combat rapproché (au contact). Avec une arme de mêlée, on les frappe plutôt que
   *  de tirer : une arme à distance sans Atout Pistolet ne tire pas en mêlée (LDB Armes l.297-298). */
  adjacentFoes: Combatant[];
  /** Ligne de Vue (LDB 13 l.114) : on ne vise au tir/sort qu'une cible visible. Occupants ignorés
   *  ici (une créature ne BLOQUE pas la vue — elle ne donne qu'un couvert imparfait, géré au jet). */
  shootableHeroes: Combatant[];
  shootPool: Combatant[];
  /** Les adversaires en vue et à portée, dans une mêlée où tirer risque surtout les siens (`tirRetenu`) : hors de `shootPool`. */
  tirsRetenus: Combatant[];
  /** Portée OFFENSIVE de référence (max des portées des sorts offensifs non-soi) → portée préférée du kiting. */
  castRange: number | null;
  /** Tir en étant *Engagé* : IMPOSSIBLE sauf Atout d'arme Pistolet (`LDB 14 l.41`) — veto de RÈGLE, à côté
   *  de la préférence tactique « une arme de mêlée en main et un adversaire adjacent → on frappe ». MÊME
   *  porte que la voie joueur (`firedAttackBlock`, combat/environnement). */
  armesTirables: Weapon[];
  tirPossible: boolean;
  canShoot: boolean;
  /** Une arme à recharger, et aucune prête, ou aucune dont le tir ne soit retenu (`tirRetenu`) ou refusé (`attaqueRefusee`). */
  reloadNeeded: boolean;
  /** Structures que l'arme à distance peut viser, chargée ou non (AA 10 l.138) : FACE exposée en vue (on vise
   *  le côté tireur, la case derrière la structure est masquée par son arête), arme qui l'ABÎME
   *  (`structureImmune`, ADE II 08 l.296-300), en portée. Vivier de l'anti-immobilisme, de la recharge et du tir. `LDB 21 l.33` */
  shootableStructures: Combatant[];
  attaquesDeStructure: AssautDeStructure[];
}
/** Les viviers, et où l'acteur peut aller ce tour. */
export interface Marche extends Viviers {
  hereKey: string;
  portes: NonNullable<EnemyTurnInput['portes']>;
  /** Les portes magiques qu'il traverserait : celles où il n'est pas déjà. */
  portesOuvertes: NonNullable<EnemyTurnInput['portes']>;
  /** Les zones en vue qui le blesseraient au passage. */
  perils: readonly BattleZone[];
  /** Ce que lui coûtent les zones en vue d'aller à la case `k`, ou d'y rester (`malDuTrajet`). */
  malVers: (k: string) => Mal;
  /** Tout ce que son Mouvement couvre, un effet le retînt-il ou une porte l'emportât-elle. */
  portee: ReadonlyMap<string, number>;
  /** Cases atteignables ce tour sans y laisser la vie (`mortelPour`), celle de départ à distance 0 comprise. Vol (LDB 85 l.433) :
   *  ligne directe, seules les cases d'atterrissage doivent être praticables et libres. */
  reach: ReadonlyMap<string, number>;
  /** Un combattant qui PORTE une arme à distance (ou un sort offensif) se positionne en TIREUR : il vise sa
   *  PORTÉE de tir, pas le contact — même s'il garde une arme de mêlée de secours. La mêlée au contact (cible
   *  adjacente) et le tir en portée restent gérés par `canShoot`/le candidat mêlée direct ; seule l'APPROCHE/REPOSITION
   *  d'un hybride hors de portée vise sa distance de tir. Faux à qui retient tous ses tirs (`tirsRetenus`), une arme de
   *  mêlée en main : il y va. */
  isShooterOrCaster: boolean;
  bestial: boolean;
  placesDesSiens: ReadonlySet<unknown>;
  heroThreatWeapons: { h: Combatant; monture: ReturnType<typeof sourcesDeMonture>; melee?: Weapon; ranged?: Weapon }[];
}
/** Tout ce que l'acteur peut ce tour, but de l'objectif compris. */
export interface Moyens extends Marche {
  /** Tenir le but : la valeur de la case courante, qui s'ajoute à toute action sur place. */
  tenirLeBut: number | null;
  /** Au but : y ramasser l'objet qu'il désigne, au prix de l'Action, sinon s'y tenir. */
  auBut: EnemyAction;
  /** Aller au but, hors de tout engagement : chaque case atteignable qui en rapproche. */
  versLeBut: Candidate[];
  /** Animosité/Haine ACTIVE (LDB 21 l.21/41) : filtre de VIVIER appliqué AVANT le choix de cible — on
   *  s'en prend en priorité au groupe haï présent dans le vivier considéré (sinon vivier brut). */
  hatedCibles: ReturnType<typeof ciblesAPulsion>;
}
/** L'énumération en cours : ses candidats, et ce que les premiers proposés ferment aux suivants. */
export interface Choix extends Moyens {
  candidates: Candidate[];
  fpick: Combatant | null;
  /** Le héros permis le plus MENAÇANT visible (cible des buffs offensifs + opposition des Sorts de
   *  Contact). Null si aucun héros visible → bénéfice marginal contre un mannequin neutre (aiSpellValue). */
  refEnemy: Combatant | null;
  evaluationDuGeste: ReturnType<typeof evaluationDe>;
  /** Ce que ses effets font à ses invocations, elles comptées des siens. VDM 10 l.399 */
  invocations: Combatant[];
  /** Pas menacé au contact avec un repli (LDB 46 l.144), et sans réserve aboutie : elle se lance ou attend, aucune autre
   *  Focalisation ne la remplace (LDB 46 l.130). */
  focaliseEnPaix: boolean;
  auCamp: Combatant[];
  /** Ceux de son camp hors de combat, encore posés sur le champ. */
  tombes: Combatant[];
  /** Ceux qu'il combat au corps à corps sans les apercevoir. */
  caches: Combatant[];
  meleeWeapon?: Weapon;
  /** Une action de PRÉPARATION (Focalisation/Recharge) est CHOISIE → on ne lui oppose pas
   *  une APPROCHE de mêlée (le lanceur/tireur reste en place). MÊLÉE reste possible (un acculé se défend). */
  committingPrep: boolean;
  /** Le geste qui prend l'Action sans gain mesuré, joué faute de mieux. MSRC 04 l.211 */
  fauteDeMieux?: EnemyAction;
  /** Un sort offensif se lance ce tour : le lanceur garde sa distance (`positionValue`) et n'approche pas qui il vise de sa place. */
  canCast: boolean;
  ciblesDUnSort: Set<string>;
}
