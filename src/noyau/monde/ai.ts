/**
 * IA d'ennemi — couche de DÉCISION pure et testable.
 *
 * `chooseEnemyAction` ne mute rien et ne tire aucun dé : elle choisit l'action
 * d'un ennemi à partir de l'état tactique (positions, Blessures, armes, sorts).
 * La RÉSOLUTION (jets, dégâts, animations, timers) reste dans le store.
 *
 * Aucune règle inventée : le déplacement réutilise le BFS de `path.ts`, l'ESPÉRANCE de dégâts
 * (`expectedDamage`) réutilise les fonctions du moteur (`attackModifiers`/`combineMods`/`woundsFromHit`/
 * `missileDamage`), le positionnement réutilise la géométrie (`isFlankOrRear`/`lineOfSightCover`). Les
 * HEURISTIQUES de CHOIX (menace, positionnement) ne sont pas des règles canon (latitude permise), mais
 * chaque chiffre dérive d'une fonction du moteur — pas de constante magique « pifométrique » — et toute
 * action jouée passe par la résolution RAW (LoS LDB 13 l.114, bandes de portée appliquées au jet).
 *
 * Lot 3 — l'IA vise par MENACE (`targetThreat`, plus le « PV le plus bas »), achève proprement
 * (`killSecure`), ne s'acharne pas (`overkillPenalty`), valorise les États infligés (`MESURE_DES_OPS`,
 * data-driven), couvre les paquets en ZdE et se POSITIONNE (flanc/dos, couvert, portée préférée —
 * `positionValue`).
 *
 * Lot 4 — CONTEXTE D'ESCOUADE (`squad` en entrée, OPTIONNEL : absent → comportement Lot 3 inchangé) :
 * FEU CONCENTRÉ via le Surnombre (LDB 14 l.110),
 * ÉVITEMENT du DANGER (`dangerAt` : danger-map des héros, l'ennemi fuit les cases exposées) et COHÉSION
 * légère (ne pas s'isoler de l'escouade). Aucun nouveau MODIFICATEUR de combat n'est inventé.
 */
import { surFichesFigees } from '../../engine/fichesFigees';
import { apercoit } from '../../engine/perception';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { Combatant, Weapon } from '../../engine/types';
import { isWalkable, type Scene } from './scene';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../../geometry/grid';
import { parUnitesDeCode } from '../../lib/ordre.mjs';
import { bordQuiSepare } from './shipPostes';
import { positionPosee } from './spawn';
import { capEnCombat } from '../planDeNavire';
import { franchissementsDeLaScene, type Franchissement } from '../aretes';
import type { ButDeLIA } from '../objectifDeBataille';
import {
  porteeFiltree,
  reachable,
  flyReachable,
  cheminsDepuis,
  distancesDeMarcheVers,
  approcheUtile,
  distancesDeTirVers,
  manhattan,
  placesAPortee,
  pointDeCase,
  Pt,
  tileKey,
  tileFromKey,
  type DistancesDeMarche,
  type MoveEnv,
} from './path';
import {
  casesDansLaPortee,
  distanceEntre,
  chebyshev,
} from '../../engine/grid';
import {
  corpsDe,
  directionDesCorps,
  distanceAuSol,
  distanceDeContact,
  rayonDuCorps,
  pointsDuCorps,
} from './footprint';
import { casesTenues, occupants } from './combatGeometry';
import type { CorpsEnPlace } from './espaceDeLaScene';
import { portesAOuvrir, sceneAuxPortesOuvertes } from './roomPortals';
import type { IdDePorte } from '../designations';
import { attackGeomOfList, combatGeomOfList, corpsQuiPorte, meleeWeaponInRangeList, sourcesDeMonture } from '../mount';
import { bouclierDuBinome, surnombreDeLAttaque } from '../combat/surnombre';
import { plateauAQuitter, surUneIssue } from '../combat/sortieDuCombat';
import { cibleDegagee, couvertDuTir, makeLosMemo, pointDeVueDe, pointVise, tilesBetween, trajetDroit, type LosMemo, type VoileDeVue } from './lineOfSight';
import { COVER_ORDER } from '../../engine/cover';
import { foyersDeLaCoque, gestesDExtinction, intensiteDuFoyer } from '../../engine/feuDeCoque';
import { shipOfCrew } from './shipPostes';
import { rangeBandId, canFireWhileEngaged } from '../../engine/combat';
import { porteeDeTir } from '../../engine/items/munitions';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { weaponLoaded } from '../../engine/weaponLoad';
import { seLargue } from '../../engine/weaponGroup';
import { structureImmune } from '../../engine/structures';
import { effectiveChar } from '../../engine/characteristics';
import {
  finite,
  harmOfOps,
  expectedDamage,
  hitProbability,
  type OptionsDeLaFrappe,
  HORIZON_DE_BENEFICE,
  isNeutralized,
  spellActionValue,
  type OpEvalCtx,
  type SuitesDeLaTouche,
  valeurNetteDeZone,
  type SpellPlacement,
  valeurDeLaManoeuvre,
  cloneSousLesOps,
} from './aiSpellValue';
import { effectSourcesOf } from '../triggeredEffects';
import { elanDe } from '../../engine/elan';
import { opIsDamage, spellIsOffensive } from '../../engine/polariteDesOps';
import { selfManeuversOf } from '../../engine/creatureAttacks';
import {
  EMPTY_FLOW,
  type Flow,
  spellOps,
  spellOpsVisees,
  reecrireFlow,
} from '../../engine/flowCore';
import { gestesDesEffets } from '../../engine/gesteOffert';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { garanti } from '../../lib/garanti';
import { maxBy } from '../../engine/pick';

import { findTrappingById, type DoctrineData, type SpellData } from '../../data';
import type { DoctrineDeLaSelection } from '../../data/schemas/defs/combat/doctrines';
import type { Id } from '../../data/schemas/grammaire/ref';
import {
  hasCondition,
  inattaquable,
  canTakeAction,
  conditionGating,
  isActionLocked,
  isOutOfAction,
  restrictingConditions,
  COND,
  pionsQuiBlessent,
  raisonVerrouEtat,
} from '../../engine/conditions';
import { effectiveMovement } from '../../engine/encumbrance';
import { cibleDeMeleeOuverte, detourneDe, isEngaged, isEngagedWith, meleeReachTiles, reachTiles } from '../../engine/engagement';
import { isFlankOrRear } from './combatGeometry';
import type { SautDeLaScene } from './jumpMove';
import type { Dir8 } from '../../geometry/dir8';
import { groupMatch, groupesDe } from '../../engine/groups';
import {
  hasAutoClimb,
  traitCapability,
  isTerritorial,
  isMindless,
  isStupid,
} from '../../engine/traits/dispatch';
import { reglesIgnorees } from '../../engine/combatFeatures/dispatch';
import { areGrappling, membreDeLaPrise, voieDEmpoignade } from '../../engine/grapple';
import { ciblesAPulsion, isFrenzied, sourceCombattant, vise } from '../../engine/psychology';
import { castInfoIsPrayer, prayerForActionBy, priereFeraitPecher, type FormeDeZdE } from '../../engine/magic';
import {
  abordsDeLaPorte,
  casesCouvrent,
  casesDeLaZdE,
  zoneTraversee,
  type PartDeZone,
  type BattleZone,
  type PorteMagique,
  type PoseDeZone,
} from './zones';
import { meilleurePose } from './vortex';
import { ancreDeLaZdE, toucheApresSaPose, viseLesMorts } from '../../engine/spellRange';
import { determinationDe, reserveALIA } from '../../engine/talentEffects';

// === TRACE DE DÉCISION IA (DEV uniquement, GATÉE) ============================================
// Diagnostic dev : capture le CLASSEMENT des candidats (l'« intention ») du DERNIER appel à
// `chooseEnemyAction`. GATÉE par `AI_TRACE` (off par défaut) → quand off, `_lastRanking` n'est JAMAIS
// écrit ⇒ l'IA pure reste pure (zéro effet en prod ET dans les tests). Activée par les devtools (DEV).
let AI_TRACE = false;
export function setAiTrace(on: boolean) { AI_TRACE = on; }
export interface AiCandTrace { kind: keyof typeof TIER; action: EnemyAction; targetId?: string; utility: number; }
let _lastRanking: AiCandTrace[] = [];
/** Récupère ET vide le classement du dernier choix (consommateur UNIQUE = `runEnemyAI`). */
export function consumeAiRanking(): AiCandTrace[] { const r = _lastRanking; _lastRanking = []; return r; }

/** UN sort connu de l'ennemi, ou lu sur l'un de ses objets (`supportUid`), RÉSOLU + enrichi de ses métadonnées impures (données, portée en cases,
 *  forme, fiabilité d'incantation, état de Focalisation, Unicité) par la couche impure (`buildAiInput`,
 *  combat/vueIA). L'énumération PURE en dérive des candidats `cast`/`castArea`/`focus` scorés par
 *  `spellActionValue`. `data` porte les `effects`/`opposed`/`range`/`target` lus par l'évaluateur. */
export interface CastableSpell {
  id: string;
  /** L'objet du lanceur où il le lit (`parcheminsDe`). ADE II 04 l.420, l.465 */
  supportUid?: string;
  /** Ce que l'usage réussi de cet objet coûte à son lecteur, en Blessures-équivalent (`effetsDeLaLecture`). ADE II 04 l.418 */
  prixDeLaLecture?: number;
  data: SpellData;
  /** Portée en CASES de la cible ou de la visée (`porteeDeLaVisee` : la longueur d'une ligne) ; null = non chiffrable →
   *  pas de gate de portée. */
  range: number | null;
  /** `single` (mono-cible) / `self` (sur soi) / `{area}` (ZdE, sa forme en cases, `formeDeLaZdE`). */
  shape: 'single' | 'self' | { area: FormeDeZdE };
  /** Probabilité (0..1) DÉTERMINISTE que l'incantation sur cette cible aboutisse (réussite ET DR≥NI) — `castLandProbability` ;
   *  `null` : aucune cible désignée (ZdE à poser), ses `occupants` seuls y opposent leur Résistance à la Magie.
   *  LDB 43 l.139-145 ; CRB 115 l.174 */
  landProb: (cible: Combatant | null, occupants?: readonly Combatant[]) => number;
  /** Focalisation (LDB 46 l.128-132) : `ready` = sort focalisé et prêt (NI 0) ; un plan = sort d'arcane que le
   *  lanceur sait focaliser, lancé au NI 0 après `rounds` Rounds espérés ; `none` = aucune Focalisation. */
  focusState: 'none' | 'ready' | PlanDeFocalisation;
  /** Les autres combattants de la Zone ancrée à une cible (`SpellData.voisins`). LDB 48 l.252 ; CRB 071 l.207 */
  voisins?: (cible: Combatant) => readonly Combatant[];
  /** La cible du prochain rebond (op `chain`). CRB 070 l.467 */
  rebond?: SuitesDeLaTouche['rebond'];
  /** Ce que vaut l'attaque de Souffle du sort centrée sur la cible. LDB 47 l.509 ; CRB 070 l.443 */
  souffle?: (cible: Combatant) => number;
  /** Ce que vaut la meilleure case où une téléportation porte le lanceur (`OpEvalCtx.arrivee`). */
  arrivee?: number;
  /** Le sort admet-il cette cible, ou la case où elle se tient (`refusDeLaCibleNommee`, `refusSelonLaCible`) ? Absent : toute cible.
   *  VDM 02 l.336 ; LDB 43 l.115 */
  vise?: (cible: Combatant) => boolean;
  /** Ses effets ne disent pas le camp qu'il sert (`spellAffinity` « tout ») : chaque camp est essayé, sa valeur tranche. */
  pourLesDeuxCamps?: true;
  /** Sa zone, posée en `centre`, agit-elle sur ce combattant qu'elle couvre ? Absent : sur tous. LDB 47 l.28 */
  touche?: (c: Combatant, centre: PoseDeZone['centre']) => boolean;
  /** La case de l'objet posé `supportUid` où il frappe la rune (`runesAPortee`), le centre de sa zone. DPG 34 l.441-453 */
  pose?: PoseDeZone['centre'];
}

/** Les suites de la touche de `sp` sur `cible`, lues par `spellActionValue`. */
const suitesDe = (sp: CastableSpell, cible: Combatant): SuitesDeLaTouche => ({ voisins: sp.voisins?.(cible), rebond: sp.rebond, souffle: sp.souffle?.(cible) });

/** Focalisation espérée d'un sort (`buildAiInput`) : Rounds restants avant le NI 0 et fiabilité à NI 0. */
export interface PlanDeFocalisation {
  rounds: number;
  landProbNI0: CastableSpell['landProb'];
}

/** Le lanceur peut focaliser le sort : candidat `focalisation`, à côté de son incantation d'un jet. */
export const focalisable = (sp: CastableSpell): sp is CastableSpell & { focusState: PlanDeFocalisation } => typeof sp.focusState === 'object';

/** L'arsenal de `spells` porte-t-il un sort offensif, hors de ceux qu'un objet lui
 *  prête (`supportUid`) ? */
const aUnSortOffensif = (spells: readonly Pick<CastableSpell, 'data' | 'supportUid'>[], cat?: Catalogue): boolean =>
  spells.some((sp) => sp.supportUid === undefined && spellIsOffensive(sp.data, cat));

/** `c` garde sa distance : un sort offensif de son arsenal (`aUnSortOffensif`), ou une arme à distance hors de
 *  la restriction de la rencontre (`banRanged`, NADJ 06 l.181). Lu par la décision de l'IA et par l'ouverture de
 *  l'Empoignade (`startGrapple`, `voieDEmpoignade`). LDB 14 l.161 */
export function gardeSaDistance(c: Pick<Combatant, 'weapons'>, spells: readonly Pick<CastableSpell, 'data' | 'supportUid'>[], banRanged = false, cat?: Catalogue): boolean {
  return aUnSortOffensif(spells, cat) || (!banRanged && c.weapons.some((w) => w.type === 'distance'));
}

export type EnemyAction =
  | { kind: 'incantation'; targetId: string; spell: string; supportUid?: string } // incantation offensive sur la cible
  | { kind: 'incantationDeZone'; spell: string; supportUid?: string; center: PoseDeZone['centre'] } // sort de ZONE (ZdE) auto-posé sur un point couvrant ≥2 héros
  | { kind: 'focalisation'; spell: string } // Focalisation (LDB 46) d'un sort offensif infaisable en un seul jet
  | { kind: 'tir'; targetId: string; weaponUid?: string; deuxArmes?: true } // tir depuis la position courante, avec l'arme évaluée (`pickAttackWeaponList`) ; `deuxArmes` : des deux armes (LDB 10 l.767-773)
  | { kind: 'rechargement' } // LDB 62 l.335 ; CRB 086 l.296
  | { kind: 'melee'; targetId: string; weaponUid?: string; deuxArmes?: true }
  | { kind: 'poussee'; targetId: string; to: Pt }
  | { kind: 'deplacement'; to: Pt; thenTargetId: string; fuite?: true; versLeBut?: true } // approche ; attaque après si adjacent ; `fuite` : fuite forcée (`fleeMove`) ; `versLeBut` : marche au but de l'objectif, jamais une Charge
  | { kind: 'franchir'; vers: Pt; geste: Franchissement['geste']; thenTargetId: string } // geste d'arête du joueur (`franchirLArete`) qui rapproche la route ; l'IA re-décide ensuite
  | { kind: 'ramassage'; entityId: string; key: string } // l'objet du but au sol (`ButDeLIA.ramasser`) MyEdO/game#5215
  | { kind: 'saut'; arrivee: Pt; thenTargetId: string } // saut du joueur (`sautsDuTour`) qui rapproche la route ; l'IA re-décide ensuite
  | { kind: 'ouvrirLaPorte'; porte: IdDePorte; thenTargetId: string } // la porte fermée au contact (`actionnerLaPorte`) qui ouvre la route ; l'IA re-décide ensuite
  | { kind: 'eteindreLaCoque' } // le feu de la coque qui le porte (EER 014 l.79, l.105)
  | { kind: 'depenseDeRessource'; resource: 'determination'; via: 'retirerEtat'; id: string } // dépense PROACTIVE de Détermination pour retirer un État verrouillant (Brisé) et se ressaisir (LDB 17 l.57-61)
  | { kind: 'empoignade'; targetId: string; resolution: 'briser' | 'test' } // Empoigné à son tour (LDB 14 l.161) : son Action EST le Test opposé de Force, OU « Briser » (Avantage supérieur) pour regagner sa liberté d'action puis re-décider
  | { kind: 'servirLePoste'; hullId: string; posteUid: string } // « Servir cette pièce » (MDG 12) : devenir chef d'un poste de siège NON servi adjacent (l'arme de siège est octroyée) — Action gratuite, LDB 13 l.106
  | { kind: 'manoeuvreSurSoi'; maneuverId: string } // capacité SUR SOI (`ciblage: 'soi'`), jouée par le verbe `manoeuvrerSurSoi`
  | { kind: 'gesteOffert'; gesteId: string; cibleId?: string } // geste qu'un effet lui offre, joué par le verbe `jouerLeGesteOffert`
  | { kind: 'defensive' } // l'Action « Sur la défensive » (`prendreLaDefensive`), au contact d'une cible interdite. LDB 13 l.118
  | { kind: 'attaqueDeZone'; attaqueId: string } // attaque immédiate qui prend l'Action (`attaqueImmediate`), jouée par le verbe `lancerLAttaqueDeZone`
  | { kind: 'survol'; to: Pt } // Mouvement au-dessus de ceux qu'une attaque `surLeTrajet` atteindra ; l'IA re-décide ensuite
  | { kind: 'sortieDuCombat' } // le fuyard acculé à une issue du plateau quitte la rencontre (`quitterLeCombat`)
  | { kind: 'fin' }; // rien à faire, passe la main

export interface EnemyTurnInput {
  /** Le monde et le lieu des acteurs, que lisent les Conditions d'un sort évalué ; absent d'une décision isolée. */
  lieu?: OpEvalCtx['lieu'];
  catalogue?: Catalogue;
  /** Résolution du projet, fournie par le tour du noyau. Une décision isolée utilise le catalogue. */
  resolveTrapping?: TrappingResolver;
  /** L'ennemi qui agit (doit avoir `pos`). */
  enemy: Combatant;
  /** Héros encore en action (vivants), tous avec `pos`. */
  heroes: Combatant[];
  /** Combattants en action de tout `kind` que vise une Cible à pulsion d'attaque de l'ennemi (`ciblesDePulsion`,
   *  `engine/psychology.ts`) : ils rejoignent ses viviers de cible. ABSENT = aucun. #3045 */
  ciblesDePulsion?: Combatant[];
  /** Un État de l'acteur, ou de la monture qui partage son tour, lui impose de fuir (`doitFuir`). LDB 16 l.52 ; AA 09 l.63 */
  doitFuir?: true;
  scene: Scene;
  /** Contraintes de déplacement de la géométrie porteuse, celles du geste du joueur (`moveEnv`, la monture d'un
   *  cavalier, LDB 14 l.179) : transit, empreinte (LDB 15 l.12), arrêt interdit (LDB 85 l.373-374), nage, Grimpant
   *  (LDB 85 l.160-162). */
  env: MoveEnv;
  /** La case `to` est-elle retenue à ce déplacement ? Posé par l'appelant : la case que le geste du joueur a refusée à
   *  une décision précédente du tour, qui n'approche pas de `cibleImposee`, ou qui rapproche d'une source de Peur
   *  après l'échec du Test (LDB 21 l.27, l.33). ABSENT = aucune. */
  deplacementRetenu?: (to: Pt) => boolean;
  /** La cible que le geste d'attaque du joueur a refusée à une décision précédente du tour : ni mêlée ni tir sur elle.
   *  ABSENT = aucune. */
  attaqueRetenue?: (cibleId: string) => boolean;
  /** La cible dont le dieu de l'acteur le détourne, une autre lui restant : ni attaque, ni sort, ni approche. Posé par
   *  l'appelant ; ABSENT = aucune. LDB 40 l.25-31 */
  cibleInterdite?: (cibleId: string) => boolean;
  /** L'acteur, au contact d'une cible interdite, peut-il se mettre sur la défensive ? Posé par l'appelant ; ABSENT = non.
   *  LDB 13 l.118 */
  defensiveOuverte?: boolean;
  /** L'attaque de l'arme `w` sur `cible` que la porte d'attaque du joueur refuse (`firedAttackBlock` : munition, portée
   *  minimale, arc, effectif, arme qui entrave, attaque interdite). Posé par l'appelant ; ABSENT = aucun refus. */
  attaqueRefusee?: (w: Weapon, cible: Combatant) => boolean;
  /** L'Action de ce tour est prise ou hors d'atteinte (`refusActionDepensee`, `refusHorsDEtatDAgir`) : seuls les gestes
   *  qui ne la coûtent pas restent candidats (`SANS_L_ACTION`). LDB 13 l.14 ; LDB 16 l.125. ABSENT = libre. */
  sansAction?: boolean;
  /** La décision ne porte que sur une incantation, celle qu'une Action gratuite offre. CRB 021 l.728. ABSENT = toute action. */
  incantationSeule?: true;
  /** La cible que la Frénésie ou un effet impose au joueur (`cibleImposee` de `refusDuTour.ts`, LDB 21 l.33), posée par
   *  l'appelant ; `null` ou ABSENT : aucune contrainte. */
  cibleImposee?: Combatant | null;
  /** Le but au sol que ce combattant va tenir pour l'objectif de la bataille, ou l'objet qu'il va y ramasser (`butDeLIA`).
   *  ABSENT = il se bat. MyEdO/game#5215 */
  but?: ButDeLIA;
  /** Mouvement effectif en cases (dérivé de l'Encombrement par l'appelant). */
  movement: number;
  /** Les mètres de Marche d'une case de ce Mouvement (`echelleDeMarche`, `mount.ts`), l'échelle de ce que coûte un
   *  franchissement. ABSENT = l'échelle de la scène. CRB 032 l.13 */
  echelleDeMarche?: Echelle;
  /** Les sauts de la scène que la réussite du Test couvre pour le corps qui se déplace (`sautsDeLaScene`), que sa route
   *  emprunte ; ABSENT = aucun. LDB 15 l.76 ; CRB 032 l.39 */
  sauts?: readonly SautDeLaScene[];
  /** Les portes magiques qui l'emportent s'il les traverse sans s'y tenir déjà (`portesMagiquesPour`), et où il en ressort. TOS 28 l.31 */
  portes?: readonly PorteMagique[];
  /** Son allure, Charge ou Course, se joue d'un trait : il n'a plus de Mouvement au sortir d'une porte. LDB 15 l.35-41 */
  dUnTrait?: true;
  /** Le saut vers `arrivee`, de sa case, est-il ouvert au geste du joueur (`sautsOuverts`) ? ABSENT = non. */
  sautOuvert?: (arrivee: Pt) => boolean;
  /** La zone que le geste du joueur accepte, posée sur la bataille (`battle.reachable`, `displayedReach`) : celle d'une
   *  Fuite (`completeFlee`) ou d'un Désengagement. ABSENT = la portée se calcule au Mouvement. LDB 15 l.68 ; #6793 */
  zonePosee?: ReadonlyMap<string, number>;
  /** TOUS les sorts de l'ennemi, connus ou lus sur ses objets, RÉSOLUS + enrichis par l'appelant (couche impure qui a les
   *  données + le `battle`) : portée/forme/fiabilité/Focalisation/Unicité. L'énumération PURE en dérive
   *  des candidats `cast`/`castArea`/`focus` scorés par `spellActionValue`. Vide = aucun sort → aucun
   *  candidat de sort (comportement strictement inchangé pour les fixtures sans sort). */
  spells: CastableSpell[];
  /** Vol (LDB 85 l.433) : le déplacement ignore terrains/obstacles/personnages traversés. */
  flying?: boolean;
  /** Ce qui voile la vue au combat (`voileDuLieu`). */
  voile?: VoileDeVue;
  /** Vision RÉCIPROQUE : cases (`"x,y,0"`) où CET ennemi perçoit réellement un corps à cette altitude (Ligne de Vue + lumière,
   *  vision nocturne incluse) — calculé par l'appelant via le moteur de vision. L'ennemi ne cible/poursuit
   *  que les héros sur ces cases (furtivité). ABSENT = pas de gate (comportement historique / tests purs). */
  perceived?: (altitude?: number) => ReadonlySet<string>;
  /** Orientation MONDE (`Dir8`) des combattants, lue de `get().facing` par l'appelant (couche impure :
   *  `ai.ts` est pur, sans store). Sert au bonus de FLANC/DOS du positionnement (`isFlankOrRear`,
   *  LDB 14 l.62). ABSENT = aucun bonus de flanc (graceful : tests purs / scène sans orientation). */
  facing?: Record<string, Dir8>;
  /** Les alliés posés et en action, hors attaquant, pour la cohésion d'escouade. */
  squad?: Combatant[];
  /** Les combattants de la bataille, y compris ceux hors de la perception de l'IA. LDB 14 l.110 */
  combatants?: readonly Combatant[];
  /** Postes de siège à portée de SERVICE (emplacement/coque adjacent) dont l'équipe est incomplète, surfacés par l'appelant
   *  impur (`servablePostes`, qui a la liste COMPLÈTE des combattants). Donnent un candidat `manPoste`
   *  KIND-AGNOSTIQUE. ABSENT/vide (toute fixture sans emplacement) → aucun candidat (parité golden). */
  servablePostes?: { hullId: string; posteUid: string }[];
  /** Les manœuvres sur soi que la barre du joueur OFFRE ouvertes au porteur (`offresDeLActif`), par id, posées par
   *  l'appelant : seules celles-là sont candidates. */
  manoeuvresSurSoiOffertes: readonly string[];
  /** Ce que vaut la meilleure case où chacune d'elles le téléporte, par son id (`OpEvalCtx.arrivee`). */
  arriveesDesManoeuvres?: Readonly<Record<string, number | undefined>>;
  /** Les gestes que ses effets offrent au porteur (`gestesDesEffets`) et que la barre du joueur OFFRE ouverts, chacun sur sa
   *  cible (`offresDeLActif`) ; `zone` : les adversaires que couvrirait la zone qu'il déplace, et ce qu'elle joue par Round. ABSENT = aucun. */
  gestesOfferts?: readonly { gesteId: string; cibleId?: string; zone?: { couverts: readonly string[]; flow?: Flow } }[];
  /** Les attaques immédiates qui prennent l'Action et que l'offre du joueur (`availableAttacks`) lui ouvre, chacune avec ceux
   *  qu'elle atteint d'où il est, ou, `surLeTrajet`, une fois rendu en `vers`. SWC 06 l.83 */
  attaquesDeZone?: readonly { id: string; def: EntreeDuDataset<'maneuvers'>; indice: number; cibles: (vers?: Pt) => readonly Combatant[] }[];
  /** Structures destructibles encore debout (porte/mur, `isStructure`), surfacées par l'appelant impur.
   *  Une arme de SIÈGE les cible (`AA 10 l.138`) — l'Atout Siège (×2 aux structures, `woundsFromHit`) fait
   *  que la valeur d'une telle attaque est NATURELLEMENT élevée → une pièce de siège PRIORISE la porte.
   *  `structureImmune` écarte les armes qui ne l'abîment pas ; les autres restent candidates.
   *  ABSENT/vide (toute fixture sans structure) → aucun candidat (parité golden). */
  structures?: Combatant[];
  meleeDeStructure?: {
    cibles: Combatant[];
    combattants: Combatant[];
    profils: (cible: Combatant) => Weapon[];
    poussee?: { coque: Combatant; arrivees: ReadonlyMap<string, number> };
    /** Une machine de son camp gagne la structure (`machineEnMarche`) : il n'en approche pas à pied. MyEdO/game#7632 */
    laisseLaPlace?: true;
  };
  /** Cet ennemi sert un poste d'engin ACTIF (`crewPosteOf`, #196 : bélier, batterie de siège — le naval lie
   *  déjà son équipage autrement, `shipOfCrew`) — il TIENT SA FORMATION plutôt que de charger : c'est le
   *  MOUVEMENT DU POSTE (poussée du chef) qui le déplace, pas une décision individuelle. Implémenté en
   *  plafonnant son Mouvement effectif à 0 (aucune approche/charge générée) ; Engagé (ennemi déjà adjacent),
   *  il se défend/attaque normalement DEPUIS sa case (la mêlée sur cible adjacente n'exige aucun Mouvement).
   *  ABSENT/faux = comportement normal (parité golden). */
  holdsFormation?: boolean;
  /** Restriction d'armes à distance EFFECTIVE de la rencontre (#537, résolue par `banRangedActive(battle)`
   *  — SOURCE UNIQUE, `ai.ts` reste pur sans `battle`). Sous ban, l'IA ne considère PLUS ses armes à distance
   *  comme jouables (`hasRanged`) : elle bascule mêlée/approche au lieu de télégraphier un tir no-op
   *  (`resolveAttack` le refuserait silencieusement, refus `armeBannie` de `combat/resolution.ts`). Ne touche PAS aux sorts offensifs
   *  (NADJ 06 l.181 : la restriction ne vise QUE les projectiles). ABSENT = aucune restriction. */
  banRanged?: boolean;
  /** MÉMO de Ligne de Vue de la DÉCISION en cours (`makeLosMemo`, `lineOfSight.ts`). L'appelant impur
   *  (`buildAiInput`) en pose un par décision et `aiApproachPlan` le REPASSE à ses deux ré-énumérations
   *  (Charge, Course) : une case n'est donc évaluée qu'UNE fois pour toute la décision. ABSENT (tests
   *  purs) = un mémo local à l'appel est créé — mêmes verdicts, mémoïsation seulement moins large. */
  losMemo?: LosMemo;
  /** La paire du Maniement de deux armes de l'ennemi (`paireDesDeuxArmes`), surfacée par l'appelant impur. ABSENT =
   *  aucune attaque des deux armes. LDB 10 l.767-773 */
  paireDesDeuxArmes?: { principale: Weapon; secondaire: Weapon };
  /** MÉMOS de la DÉCISION en cours (`MemoDeLaDecision`) : posés et repassés comme `losMemo`, renouvelés quand
   *  l'ennemi change (`nouveauMemoDeLaDecision`). ABSENT (tests purs) = des mémos locaux à l'appel. */
  memoDeLaDecision?: MemoDeLaDecision;
}

/** Ce que vaut un sort s'il aboutit, et les cases que menacent ses zones posées au contact du lanceur (`meilleurePose`). */
interface LancerAbouti { valeur: number; cases?: readonly PartDeZone[] }

/** Les mémos d'UNE décision, partagés par ses ré-énumérations d'approche (`aiApproachPlan`), qui gardent l'ennemi, les
 *  héros et la scène : les distances à fermer par cible (`approcheVers`), les Blessures espérées de chaque coup
 *  d'un héros sur l'ennemi (`dangerAt`), par héros, arme et distance de tir, la menace de chaque cible (`threatOf`), par
 *  case le danger (`dangerAt`) et le couvert (`coverRank`), le contact depuis une case avec une cible (`withinMelee`),
 *  la route jusqu'au but (`routeAuBut`), et ce que
 *  vaut chaque sort abouti sur ceux qu'il touche (`placementsDe`). */
export interface MemoDeLaDecision {
  approches: MemoDesApproches;
  degatsSubis: Map<string, number>;
  menaces: Map<string, number>;
  dangers: Map<string, number>;
  couverts: Map<string, number>;
  contacts: Map<string, boolean>;
  but?: Approche | null;
  lancers: Map<string, LancerAbouti>;
}

/** Des mémos vierges pour une décision neuve. */
export const nouveauMemoDeLaDecision = (): MemoDeLaDecision => ({
  approches: new Map(), degatsSubis: new Map(), menaces: new Map(), dangers: new Map(), couverts: new Map(), contacts: new Map(), lancers: new Map(),
});

/** Ce qui reste à fermer depuis une case (clé) vers une cible, ou au sortir d'une porte magique ; `parLesPortes` : une route que seules des portes fermées
 *  barrent, comptée portes ouvertes (`sceneAuxPortesOuvertes`). */
export interface Approche { vers: (k: string) => number | undefined; auSortir?: (porte: PorteMagique) => number | undefined; parLesPortes?: true }
/** L'approche de chaque cible, ou `null` sans route vers le contact. */
export type MemoDesApproches = Map<string, Approche | null>;

// ════════════════════════════════════════════════════════════════════════════════════════════════
// DOCTRINES TACTIQUES — leurs poids vivent en DONNÉE (`doctrines.json`, def `src/data/schemas/defs/combat/doctrines.ts`).
// L'utilité d'un candidat est une SOMME pondérée de grandeurs dérivées du moteur (Blessures espérées, États,
// géométrie) ; plus le score est HAUT, meilleur le candidat (argmax). L'unité commune est la Blessure espérée ;
// les primes de position et de contrôle sont calibrées sur cette échelle. Une doctrine porte le jeu de poids
// COMPLET et, au besoin, un seuil de repli (`retreatBelow`). Elle est SÉLECTIONNÉE par des signaux de la fiche
// (`pickDoctrine`), jamais par un nom de créature. Elle ne module QUE le scoring discrétionnaire : les gardes
// forcées (fuite Bestial, Frénésie, Brisé, Territorial, filtre Animosité/Haine) restent EN
// AMONT. Le feu concentré passe par le bonus de toucher `outnumberMod` (LDB 14), injecté dans l'espérance de
// dégâts ; la valeur d'un sort vient de l'évaluateur op-driven (`spellActionValue`/`opValue`,
// `src/noyau/monde/aiSpellValue.ts`). Les valeurs sont de la latitude d'IA, pas des règles.
// ════════════════════════════════════════════════════════════════════════════════════════════════

/** La doctrine d'id `id` dans `cat` ; un id hors du catalogue LÈVE (l'élagage du chargement les a retirés, `elaguerLePersiste`). */
function doctrineDe(id: Id<'doctrine'>, cat: Catalogue): DoctrineData {
  const d = entreeDe('doctrines', id, cat);
  if (!d) throw new Error(`Doctrine « ${id} » absente du catalogue des doctrines.`);
  return d;
}

/**
 * Choisit la DOCTRINE d'un ennemi à partir de signaux de sa fiche (PURE, déterministe — aucun dé, aucun store).
 * Priorité : (1) la doctrine POSÉE sur le combattant (`enemy.aiDoctrine`, la consigne qu'un hôte donne à un
 * héros) ; (2) le SIGNAL D'EMBUSCADE (État Surpris du camp adverse, cf. ci-dessous) ; (3) la classification par
 * traits/Intelligence/groups/équipement. DÉFAUT NEUTRE `standard` dès qu'aucun signal n'est franc. AUCUN nom de
 * créature/carrière en dur : on lit des capacités (`traitCapability`), une Caractéristique (`Int`), des `groups` et un
 * État (`Surpris`).
 *
 * @param enemy l'ennemi qui agit (traits/characteristics/groups/spells/weapons/conditions).
 * @param squad ses alliés (réservé à de futurs signaux d'escouade — non requis par les règles actuelles).
 * @param heroes les héros de la rencontre (non filtrés par perception — `chooseEnemyAction` passe
 *  `input.heroes`) : sert UNIQUEMENT au signal d'embuscade ci-dessous. ABSENT ⇒ aucun signal.
 */
export function pickDoctrine(enemy: Combatant, _squad: Combatant[] = [], heroes: Combatant[] = [], cat: Catalogue = catalogueDuProcessus()): Id<'doctrine'> {
  // (1) La doctrine posée sur le combattant prime.
  return enemy.aiDoctrine ?? classerLaDoctrine(enemy, heroes, cat);
}

/** La doctrine que les signaux de `enemy` classent, face à `heroes` : une doctrine de la sélection du moteur. */
function classerLaDoctrine(enemy: Combatant, heroes: Combatant[], cat: Catalogue): DoctrineDeLaSelection {
  // (2) SIGNAL RÉEL DE CHARGE D'EMBUSCADE (#127) : `applySurprise` (LDB 13 l.52-81) pose l'État Surpris
  // (LDB 16 l.131-139) SEULEMENT sur le camp PRIS en embuscade, JAMAIS sur l'embusqueur, et l'État est
  // retiré en fin de Round (etats.json `surpris.effects[0]` onRoundEnd) — le signal est donc borné au(x)
  // Round(s) où l'embuscade est encore active. Un héros Surpris ET cet ennemi lui-même NON Surpris (il subit
  // sinon, il ne mène pas l'embuscade) ⇒ CET ennemi a l'initiative de la frappe d'ouverture.
  if (heroes.some((h) => hasCondition(h, COND.surpris, cat)) && !hasCondition(enemy, COND.surpris, cat)) return 'embuscade';

  const traits = enemy.traits;
  const bestial = traitCapability(traits, 'bestial', cat);
  const mindless = isMindless(traits, cat);
  const stupid = isStupid(traits, cat);
  // Intelligence effective (garde NaN : caractéristiques absentes sur un combattant de test → on traite
  // comme « non chiffrable », donc aucun signal Int — la classification tombe sur les autres signaux/standard).
  const int = finite(effectiveChar(enemy, 'intelligence', cat), NaN);
  const hasInt = Number.isFinite(int);
  const hasSpells = (enemy.spells?.length ?? 0) > 0;
  const hasRangedWeapon = enemy.weapons.some((w) => w.type === 'distance');
  const ag = finite(effectiveChar(enemy, 'agilite', cat), NaN);
  // SIGNAL « groupe » data-driven (≠ folder.includes fragile, ≠ nom en dur) : on matche les `groups`
  // (ids auto-dérivés en donnée : racial, carrière, catégorie bestiaire) contre des CATÉGORIES d'id, via
  // `groupMatch` (appartenance STRICTE par id). Un combattant martial appartient à un groupe militaire ;
  // un humanoïde « racaille » à un groupe racial/criminel. ABSENCE de groupe ⇒ pas de signal (fixtures
  // génériques → standard).
  const groups = groupesDe(enemy, cat);
  const inGroup = (ids: string[]) => ids.some((id) => groupMatch(id, groups, cat));
  // Signaux MILITAIRE et RACAILLE — UNIQUEMENT des ids qui matchent VRAIMENT un Groupe émis par
  // `groupesDe` (`engine/groups.ts`), pour une classification HONNÊTE (relecture L6). Deux familles de
  // signaux réels :
  //  • Catégories de Groupe DÉCLARÉES par l'entrée du bestiaire (`CreatureData.grantGroups`) : `cultiste`, `peau-verte`, `skaven`.
  //  • Carrières PRÉCISES poussées par `groupesDe` (CAREER_RULES) : `soldat`, `garde`, `chevalier` sont de
  //    vraies carrières (`careers.json`) — PAS la classe `guerriers` entière (trop large : Cavalier,
  //    Gladiateur, Archer, Tueur… n'en font pas partie). `criminel` est auto-dérivé de la CLASSE
  //    `roublards` (Hors-la-loi, Voleur, Receleur, Pilleur de tombes…) → couvre toute la racaille criminelle.
  const MILITARY = ['soldat', 'garde', 'chevalier'];
  const RABBLE = ['criminel', 'cultiste', 'peau-verte', 'skaven'];
  const isMilitary = inGroup(MILITARY);
  const isRabble = inGroup(RABBLE);

  // (2) Classification par signaux, du plus DISCRIMINANT au plus général (ordre = priorité). Tous les
  // prédicats reposent sur des SIGNAUX FRANCS (trait/sort/Agilité/groupe) qu'une fixture GÉNÉRIQUE (sans
  // groups, sans trait spécial, Ag moyenne, sans sort) NE possède PAS → elle tombe en `standard` (parité).
  // HORDE : un esprit absent/Stupide (mort-vivant Fabriqué, créature Stupide) avance droit sans se préserver.
  if (mindless || stupid) return 'horde';
  // ARTILLERIE : un LANCEUR (possède des sorts) à l'esprit vif (Int haute) reste loin et arrose les paquets.
  if (hasSpells && hasInt && int >= 30) return 'artillerie';
  // MEUTE : prédateur Bestial à l'esprit animal (Int basse/non chiffrable), SANS sorts ni arme à distance.
  if (bestial && (!hasInt || int < 25) && !hasSpells && !hasRangedWeapon) return 'meute';
  // TIRAILLEURS : tireur AGILE (Ag franche) qui n'est pas un pur mêlée → kiting (garde la distance, vise les casters).
  if (hasRangedWeapon && Number.isFinite(ag) && ag >= 40) return 'tirailleurs';
  // SOLDATS : appartient à un groupe MILITAIRE (entraîné/organisé), ni Bestial ni Stupide → tient la ligne, feu concentré.
  if (isMilitary && !bestial) return 'soldats';
  // RACAILLE : humanoïde d'un groupe racaille/criminel (sans signal militaire/magique) → opportuniste, tape le faible.
  if (isRabble && !bestial) return 'racaille';
  // DÉFAUT NEUTRE : aucun signal franc (fixtures génériques, caractéristiques absentes…).
  return 'standard';
}

/**
 * MENACE d'un héros pour l'ennemi (Lot 3 — REMPLACE le « PV le plus bas » comme critère de cible) :
 *  menace = (dégâts qu'il peut nous infliger) × ATTEIGNABILITÉ (proche = menace immédiate) × FRAGILITÉ
 *  (PB bas = plus facile à éliminer, donc cible prioritaire pour neutraliser sa menace).
 * - dégâts du héros : espérance de son MEILLEUR coup contre l'ennemi (mêlée ou tir) — réutilise
 *   `expectedDamage` (symétrie attaquant/défenseur). Plancher 1 (tout adversaire armé reste une menace).
 * - atteignabilité : décroît avec la distance (1 au contact → ~0,3 au loin) — un archer lointain menace
 *   moins qu'un bretteur au contact.
 * - fragilité : (1 + (PBmax − PBcourant)/PBmax) → un héros entamé est ~2× plus « intéressant » (on
 *   sécurise l'élimination, LDB tactique). PUR. NaN-garde sur les dégâts (Caractéristiques absentes).
 */
function targetThreat(resolveTrapping: TrappingResolver, enemy: Combatant, hero: Combatant, scene: Scene, combattants: readonly Combatant[], cat: Catalogue): number {
  const monture = sourcesDeMonture(combattants, hero);
  const mpt = sceneMetresPerTile(scene), dist = distanceEntre(echelleDe(scene), enemy.pos!, hero.pos!);
  const reachability = 1 / (1 + 0.15 * dist); // 1 au contact, décroissance douce
  const maxW = Math.max(1, hero.wounds.max);
  const fragility = 1 + Math.max(0, maxW - hero.wounds.current) / maxW; // 1 (intact) → 2 (presque mort)
  // Danger brut du héros = meilleure espérance de SON coup contre l'ennemi (réciprocité).
  const meleeW = hero.weapons?.find((w) => w.type === 'melee');
  const rangedW = hero.weapons?.find((w) => w.type === 'distance');
  const dmgMelee = meleeW ? finite(expectedDamage(hero, enemy, meleeW, { kind: 'melee', monture }, cat), NaN) : NaN;
  const dmgRanged = rangedW ? finite(expectedDamage(hero, enemy, rangedW, { kind: 'distance', monture, distanceTiles: dist, metresPerTile: mpt, resolveTrapping }, cat), NaN) : NaN;
  const cand = [dmgMelee, dmgRanged].filter((d) => Number.isFinite(d)) as number[];
  const danger = cand.length ? Math.max(...cand) : 1; // pas de Caractéristiques chiffrables → danger neutre (1)
  return Math.max(1, danger) * reachability * fragility;
}

/** Le centre d'une ZdE visée sur le corps `c`, à son altitude. LDB 85 l.437 */
const centreSur = (c: Combatant): PoseDeZone['centre'] => ({ ...c.pos!, ...(c.altitude ? { altitude: c.altitude } : {}) });

/** Ceux de `pool` que couvre la ZdE `forme` visée en `centre` par un lanceur en `origine` (`occupants`, comme `castCommitZone`). */
const couvertureDeLaZdE = (scene: Scene, forme: FormeDeZdE, origine: Pt, centre: PoseDeZone['centre'], cat: Catalogue, admis?: (c: Combatant) => boolean): ((pool: readonly Combatant[]) => Combatant[]) => {
  const cases = casesDeLaZdE(forme, origine, centre, centre.z, scene);
  return (pool) => occupants(scene, pool, { centre, cases }, cat, { forme, origine }, admis);
};
/** La clé de case du point `p`. */
const cleCase = (p: Pt): string => tileKey(p.x, p.y, p.z ?? 0);

/** La marche `env` qui contourne `portes` : qui en traverse une n'est plus là où il allait. TOS 28 l.31 */
const autourDesPortes = (scene: Scene, env: MoveEnv, portes: readonly PorteMagique[]): MoveEnv => (!portes.length ? env : {
  ...env,
  blocked: new Set([...env.blocked, ...portes.flatMap(({ entree }) => entree.tiles.map(cleCase))]),
  corps: [...env.corps ?? [], ...portes.flatMap(({ entree }) => entree.tiles.flatMap((p) => (p.forme?.kind === 'disque' ? [{ p, rayonM: p.forme.rayon * sceneMetresPerTile(scene) }] : [])))],
});

/** Distances de marche aux `buts` (`distancesDeMarcheVers`) d'un combattant qui franchit aussi une arête par son geste
 *  (`franchissementsDeLaScene`) ou un gouffre d'un saut (`sauts`), au plus un, compté du Mouvement qu'il coûte, et autant de
 *  `portes` magiques que sa route en demande ; `auSortir` : ce qui lui reste, une porte traversée. */
function routeAvecFranchissements(scene: Scene, buts: readonly Pt[], env: MoveEnv, sauts: readonly SautDeLaScene[], portes: readonly PorteMagique[], cat?: Catalogue, echelle?: Echelle): DistancesDeMarche & Required<Pick<Approche, 'auSortir'>> {
  const abords = new Map(portes.map(({ entree }) => [entree, abordsDeLaPorte(scene, entree, env.rayonM)]));
  let restes = new Map<BattleZone, number>();
  /** La marche de qui se tient dans les portes `dedans` : elles ne l'emportent qu'une fois quittées. */
  const marcheDans = (dedans: (porte: PorteMagique) => boolean): DistancesDeMarche => distancesDeMarcheVers(scene,
    [...buts, ...[...restes].flatMap(([entree, reste]) => abords.get(entree)!.map((p) => ({ ...p, distance: reste + 1 })))],
    autourDesPortes(scene, env, portes.filter((porte) => !dedans(porte))), cat);
  // Une route optimale ne traverse pas deux fois la même porte.
  for (let i = 0; i < portes.length; i++) restes = new Map(portes.flatMap(({ entree, sortie, arrivee }): [BattleZone, number][] => {
    const reste = marcheDans((porte) => porte.entree === sortie).vers(cleCase(arrivee));
    return reste === undefined ? [] : [[entree, reste]];
  }));
  const marche = marcheDans(({ dedans }) => dedans);
  const relais = [...franchissementsDeLaScene(scene, cat, echelle), ...sauts.map(({ de, arrivee, cases }) => ({ de, arrivee, mouvement: cases }))].flatMap((f) => {
    const apres = marche.vers(cleCase(f.arrivee));
    return apres === undefined ? [] : [{ ...f.de, distance: f.mouvement + apres }];
  });
  const parUnFranchissement = distancesDeMarcheVers(scene, relais, autourDesPortes(scene, env, portes.filter(({ dedans }) => !dedans)), cat);
  return {
    auSortir: ({ entree }) => restes.get(entree),
    vers(k) {
      const longueurs = [marche.vers(k), parUnFranchissement.vers(k)].filter((n) => n !== undefined);
      return longueurs.length ? Math.min(...longueurs) : undefined;
    },
  };
}

/** Un placement utile d'un sort : l'action qui l'y lance, ce qu'il vaut s'il aboutit (Blessures-équivalent), sa chance d'aboutir
 *  sous une fiabilité, et l'utilité d'une valeur attendue, à l'échelle du coup. */
interface Placement extends Pick<Candidate, 'targetId' | 'coord' | 'appui'> {
  action: Extract<EnemyAction, { kind: 'incantation' | 'incantationDeZone' }>;
  abouti: number;
  chance: (fiabilite: CastableSpell['landProb']) => number;
  utilite: (valeur: number) => number;
}

/**
 * Un CANDIDAT d'action discrétionnaire (Lot 3 — moteur Utility à score pondéré).
 * `kind` = type d'action (sert au BIAIS de palier dans le départage : à utilité égale, on garde l'ordre
 * castArea < focus < cast < reload < shoot < melee < move — la cascade historique comme tie-break stable,
 * PAS comme priorité absolue : une utilité supérieure renverse le palier). `utility` = somme
 * pondérée des heuristiques (plus HAUT = mieux). `targetId`/`coord` = départage déterministe final.
 */
interface Candidate {
  action: EnemyAction;
  kind: keyof typeof TIER;
  /** Utilité pondérée (Lot 3) — somme des heuristiques. Plus HAUT = meilleur. */
  utility: number;
  /** id de la cible visée (départage, stable) — vide si l'action n'en a pas. */
  targetId: string;
  /** coordonnées de destination/centre (départage) — null si l'action n'en a pas. */
  coord: Pt | null;
  /** Le Mouvement qu'un pas d'approche dépense (départage) : à route restante égale, le plus court. */
  mouvement?: number;
  /** Sur les siens : la part de `menaceEnJeu` que l'utilité attend encore. */
  appui?: number;
}

// Paliers d'action (cascade historique, du plus prioritaire au moins). Au Lot 3 ils ne servent plus de
// PRIORITÉ absolue (l'utilité prime) mais de BIAIS de départage stable à utilité égale (parité golden).
const TIER = {
  incantationDeZone: 0, // LDB 47 l.28
  focalisation: 1, // Focalisation d'un sort infaisable d'un jet (LDB 46)
  manoeuvreSurSoi: 2, // capacité SUR SOI (forme de combat lycanthrope) — self-buff, prioritaire comme une incantation
  gesteOffert: 2, // geste qu'un effet offre
  attaqueDeZone: 2, // attaque immédiate autour de soi ou sur son trajet
  incantation: 2, // sort offensif mono-cible
  rechargement: 3, // recharge d'une arme à Recharge
  tir: 4, // tir à distance
  melee: 5, // attaque de mêlée
  deplacement: 6, // approche / repositionnement
  survol: 6,
  poussee: 6,
  servirLePoste: 7, // servir une pièce de siège (préparation) — faute de mieux
  ramassage: 8, // ramasser l'objet du but
  tenir: 9, // garder la case du but, sans autre geste
} as const;

/** Jusqu'à combien de cases d'un adversaire l'IA cherche où finir son survol. */
const CASES_AU_DELA_DU_SURVOL = 3;

/** Les candidats qu’une Action dépensée ne ferme pas : le Mouvement (LDB 13 l.14), servir une pièce (LDB 13 l.106), un geste
 *  offert, dont l’offre a déjà jugé le coût. */
const SANS_L_ACTION: ReadonlySet<keyof typeof TIER> = new Set(['deplacement', 'survol', 'servirLePoste', 'gesteOffert', 'tenir']);
/** Les candidats qui prennent le Mouvement du tour. LDB 13 l.14 */
const DU_MOUVEMENT: ReadonlySet<keyof typeof TIER> = new Set(['deplacement', 'poussee']);

/** Les candidats qui quittent la case courante. */
const QUITTENT_LA_CASE: ReadonlySet<keyof typeof TIER> = new Set(['deplacement', 'survol', 'poussee']);

/**
 * argmax déterministe (Lot 3) : meilleur candidat par UTILITÉ décroissante. Tie-break STABLE à utilité
 * égale (départage lexicographique) : palier d'action (cascade historique) ↑, puis id de cible ↑, puis
 * Mouvement dépensé ↑, puis coordonnées (x,y) ↑, puis index d'énumération (ultime garde-fou). Les égalités d'utilité sont gérées
 * proprement par cette chaîne — déterministe, sans dé.
 */
function argmax(cands: Candidate[]): Candidate | null {
  let best: Candidate | null = null;
  let bi = -1;
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (best == null) { best = c; bi = i; continue; }
    // Comparaison : utilité DÉCROISSANTE d'abord ; à égalité (à epsilon près), tie-break lexicographique.
    const du = c.utility - best.utility;
    let better: boolean;
    if (Math.abs(du) > 1e-9) better = du > 0;
    else if (TIER[c.kind] !== TIER[best.kind]) better = TIER[c.kind] < TIER[best.kind];
    else if (c.targetId !== best.targetId) better = c.targetId < best.targetId;
    else if (Math.abs((c.mouvement ?? 0) - (best.mouvement ?? 0)) > 1e-9) better = (c.mouvement ?? 0) < (best.mouvement ?? 0);
    else if ((c.coord?.x ?? 0) !== (best.coord?.x ?? 0)) better = (c.coord?.x ?? 0) < (best.coord?.x ?? 0);
    else if ((c.coord?.y ?? 0) !== (best.coord?.y ?? 0)) better = (c.coord?.y ?? 0) < (best.coord?.y ?? 0);
    else better = i < bi; // parfaitement égaux → ordre d'énumération (ne survient pas en pratique)
    if (better) { best = c; bi = i; }
  }
  return best;
}

/** Le vivier de cibles de l'ennemi, sans ceux qu'aucune attaque ne peut viser (`inattaquable`) ni ceux qu'il n'aperçoit pas (`apercoit`) : les héros, puis les combattants que vise sa pulsion (`ciblesDePulsion`), sans
 *  doublon ni combattant dont il est détourné (`detourneDe`). SEULE lecture du vivier : tout choix ou jugement
 *  d'une cible de l'IA part de là. #3045 ; LDB 09 l.219 ; RM 48 l.257-259 ; VDM 09 l.434 */
export function adversairesDe(input: Pick<EnemyTurnInput, 'enemy' | 'heroes' | 'ciblesDePulsion' | 'combatants' | 'catalogue'>): Combatant[] {
  return [...input.heroes, ...(input.ciblesDePulsion ?? []).filter((c) => c.pos && !input.heroes.some((h) => h.id === c.id))]
    .filter((c) => !detourneDe(input.enemy, c, input.combatants ?? input.heroes, input.catalogue) && !inattaquable(c, input.catalogue) && apercoit(input.enemy, c, input.catalogue, 'adversaire'));
}

/** Les combattants que lit le Surnombre d'une décision (LDB 14 l.110) : ceux de la bataille, à défaut l'escouade et
 *  les adversaires. */
function combattantsDeLaDecision(input: EnemyTurnInput): readonly Combatant[] {
  return input.combatants ?? [...(input.squad ?? []), ...adversairesDe(input).filter((c) => campOf(c) !== campOf(input.enemy))];
}

/** Les Rounds de feu dont la pilote laisse la marge à sa coque avant de lâcher les armes. */
const ROUNDS_DE_FEU_TENUS = 3;

/** La coque qui porte `c` brûle-t-elle plus vite qu'elle ne le supporte, `c` ayant de quoi l'éteindre ? MDG 13 l.588 ;
 *  EER 014 l.68, l.79 */
function coqueQuiSePerd(combattants: Combatant[], c: Combatant, cat: Catalogue): boolean {
  const coque = shipOfCrew(combattants, c.id);
  if (!coque || !gestesDExtinction(coque, c, cat).length) return false;
  return foyersDeLaCoque(coque).reduce((n, lieu) => n + intensiteDuFoyer(coque, lieu), 0) * ROUNDS_DE_FEU_TENUS >= coque.wounds.current;
}

/** Ce que lit l'estimation d'une frappe : les combattants et la scène de la supériorité numérique, dont l'échelle, la
 *  résolution des objets. */
export interface ContexteDeLaFrappe {
  combattants: readonly Combatant[];
  scene: Scene | null;
  resolveTrapping: TrappingResolver;
}

/** Les modificateurs que lit l'estimation de la frappe de `attaquant` sur `cible` : au tir à `tir.dist` cases, sinon
 *  en mêlée, Surnombre compris (LDB 14 l.110) ; ce que sa monture donne à l'attaquant (CRB 032 l.55). */
export function optionsDeLaFrappe(ctx: ContexteDeLaFrappe, attaquant: Combatant, cible: Combatant, tir?: { dist: number }, cat: Catalogue = catalogueDuProcessus()): OptionsDeLaFrappe {
  const monture = sourcesDeMonture(ctx.combattants, attaquant);
  if (tir) return { kind: 'distance', monture, distanceTiles: tir.dist, metresPerTile: sceneMetresPerTile(ctx.scene), resolveTrapping: ctx.resolveTrapping };
  const mod = surnombreDeLAttaque(ctx.scene, ctx.combattants, attaquant, cible, cat);
  return { kind: 'melee', monture, env: mod ? [mod] : undefined };
}

/** Les Blessures espérées de la frappe d'`arme` de `attaquant` sur `cible` (`expectedDamage`, `optionsDeLaFrappe`).
 *  L'estimation de la frappe que porte l'IA, à sa décision, à sa Frénésie et à la 2ᵉ frappe que joue la machine ;
 *  `gratuite` : celle d'une attaque gratuite ou supplémentaire ; `nue` : sans ses effets à la touche. */
export function degatsDeLaFrappe(ctx: ContexteDeLaFrappe, attaquant: Combatant, cible: Combatant, arme: Weapon, tir?: { dist: number }, cat: Catalogue = catalogueDuProcessus(), gratuite?: true, nue?: true): number {
  return finite(expectedDamage(attaquant, cible, arme, { ...optionsDeLaFrappe(ctx, attaquant, cible, tir, cat), gratuite, nue }, cat), 0);
}

/** Les Blessures espérées de la frappe que porte `action` (mêlée, tir), l'attaquant posé en `depuis` (sa case à
 *  défaut), à l'arme de la décision (`weaponUid`, sinon la première de mêlée ou de tir) ; 0 pour une action sans
 *  frappe ; `gratuite` : portée par une attaque gratuite. */
export function frappeEsperee(input: EnemyTurnInput, action: EnemyAction, depuis?: Pt, gratuite?: true): number {
  if (action.kind !== 'melee' && action.kind !== 'tir') return 0;
  const cat = input.catalogue ?? catalogueDuProcessus();
  const attaquant = depuis ? { ...input.enemy, pos: depuis } : input.enemy;
  const cible = [...adversairesDe(input), ...(input.meleeDeStructure?.cibles ?? input.structures ?? [])].find((c) => c.id === action.targetId);
  const type = action.kind === 'tir' ? 'distance' : 'melee';
  const arme = attaquant.weapons.find((w) => (action.weaponUid ? w.uid === action.weaponUid : w.type === type)) ?? (type === 'melee' ? attaquant.weapons[0] : undefined);
  if (!cible?.pos || !attaquant.pos || !arme) return 0;
  const ctx = { combattants: combattantsDeLaDecision(input), scene: input.scene, resolveTrapping: input.resolveTrapping ?? findTrappingById };
  const tir = type === 'distance' ? { dist: distanceAuSol(input.scene, corpsDe(attaquant)!, corpsDe(cible)!, cat) } : undefined;
  return degatsDeLaFrappe(ctx, attaquant, cible, arme, tir, cat, gratuite);
}

/** Le sort de `spells` que lance `a`, lu sur le même objet. */
export const sortDeLAction = (spells: readonly CastableSpell[], a: { spell: string; supportUid?: string }): CastableSpell | undefined =>
  spells.find((s) => s.id === a.spell && s.supportUid === a.supportUid);

/** Le candidat reste-t-il permis quand l'Action est due à une Prière (`prayerForActionBy`) ? L'incantation
 *  d'une Prière (`castInfoIsPrayer`), le Mouvement (l'attaque d'après est gardée à l'exécution), dont le
 *  franchissement sans Test, et la Détermination, qui ne sont pas l'Action. LDB 40 l.74 */
function permisSousPriereImposee(a: EnemyAction, spells: readonly CastableSpell[], sansTestDeGrimpe: boolean): boolean {
  if (a.kind === 'deplacement' || a.kind === 'saut' || a.kind === 'poussee' || a.kind === 'depenseDeRessource') return true;
  if (a.kind === 'franchir') return a.geste === 'enjamber' || sansTestDeGrimpe;
  if (a.kind !== 'incantation' && a.kind !== 'incantationDeZone') return false;
  const sp = sortDeLAction(spells, a);
  return !!sp && castInfoIsPrayer(sp.data);
}

function pousseeVersStructure(scene: Scene, chef: Combatant, cible: Combatant, arme: Weapon, poussee: NonNullable<NonNullable<EnemyTurnInput['meleeDeStructure']>['poussee']>, cat: Catalogue) {
  const coque = poussee.coque;
  if (!coque.pos || !chef.pos) return null;
  const origin = coque.pos;
  const allonge = reachTiles(arme, echelleDe(scene));
  const distance = distanceDeContact(scene, coque, cible, cat);
  if (distance <= allonge) return null;

  let meilleure: { to: Pt; reste: number; cout: number; ecart: number } | null = null;
  for (const [cle, cout] of poussee.arrivees) {
    const to = tileFromKey(cle);
    const pos = positionPosee(scene, { x: origin.x + to.x - chef.pos.x, y: origin.y + to.y - chef.pos.y, z: origin.z });
    const apres = distanceDeContact(scene, { ...coque, pos }, cible, cat);
    if (apres >= distance) continue;
    const reste = Math.max(0, apres - allonge);
    const ecart = manhattan(to, chef.pos, echelleDe(scene));
    if (!meilleure || reste < meilleure.reste
      || (reste === meilleure.reste && (cout < meilleure.cout || (cout === meilleure.cout && ecart < meilleure.ecart)))) {
      meilleure = { to, reste, cout, ecart };
    }
  }
  return meilleure;
}

/** Choisit l'action d'un ennemi pour son tour. Pure et déterministe. */
export const chooseEnemyAction = (input: EnemyTurnInput): EnemyAction => decisionNotee(input).action;

/** Ce qui impose sa décision à l'IA : l'État qui fait fuir l'acteur ou son repli ; celui de la monture qui partage son tour
 *  (`doitFuir`) ; la Frénésie ; l'attaque qu'un effet impose (`cibleImposee`) ; la prise qui le tient ; le feu qui emporte la
 *  coque qui le porte (`coqueQuiSePerd`). LDB 16 l.52 ; AA 09 l.63 ; LDB 21 l.33 ; LDB 14 l.161 ; EER 014 l.79, l.105 */
export type CauseDeLaDecision = 'fuite' | 'montureEmportee' | 'frenesie' | 'cibleImposee' | 'empoignade' | 'incendie';

/** Une décision de l'IA : l'action, et sa note, l'utilité de l'argmax, 0 pour une action forcée ou faute de candidat. */
export interface DecisionDeLIA {
  action: EnemyAction;
  utilite: number;
  /** Ce qui l'impose : seul le geste qui lève cette cause la remplace. */
  imposee?: CauseDeLaDecision;
  /** Ce que pèse une Blessure-équivalent dans `utilite`. */
  poids: number;
  /** L'utilité d'un effet de `valeur` Blessures-équivalent sur `cible`, dont `blessures` de Blessures seules s'il aboutit, à la
   *  `chance` que compte déjà `valeur` ; à l'échelle d'`utilite`. */
  peser: (cible: Combatant, valeur: number, blessures?: () => number, chance?: number) => number;
}

/** Le Flow d'un geste offert tel que le subit une cible du Sort qui l'offre : ses feuilles `ciblesDuSort` la visent, ses Tests
 *  sont à l'auteur du geste. LDB 49 l.43 */
const surLesCiblesDuSort = (flow: Flow): Flow => reecrireFlow(flow, (n): Flow =>
  n.kind === 'test' ? { ...n, test: { jeteur: 'auteur', ...n.test } }
    : n.kind === 'effet' && n.effet.on === 'ciblesDuSort' ? { ...n, effet: { ...n.effet, on: 'target' } } : n);

/** Le Flow d'un geste offert réduit à ce qu'y reçoit son auteur. */
const auSeulAuteur = (flow: Flow): Flow => reecrireFlow(flow, (n): Flow => (n.kind === 'effet' && n.effet.on !== 'caster' ? EMPTY_FLOW : n));

/** La décision d'un ennemi pour son tour (`DecisionDeLIA`). Pure et déterministe. */
export const decisionNotee = (input: EnemyTurnInput): DecisionDeLIA =>
  surFichesFigees([input.enemy, ...combattantsDeLaDecision(input)], () => decider(input));

function decider(input: EnemyTurnInput): DecisionDeLIA {
  const resolveTrapping = input.resolveTrapping ?? findTrappingById;
  const cat = input.catalogue ?? catalogueDuProcessus();
  const { enemy, scene, voile, flying, facing, env: envDeMarche } = input;
  // Tenue de formation (#196) : Mouvement effectif plafonné à 0 → tout le reste de la fonction (approche,
  // repositionnement/kiting, fallback anti-immobilisme) énumère seulement la case courante — un ennemi déjà
  // adjacent (`inMelee`/`withinMelee`, testés sur `pos` SANS passer par `reach`) reste attaquable normalement.
  const movement = input.holdsFormation ? 0 : input.movement;
  const spells = input.spells ?? []; // absent (tests purs / fixtures sans sort) → aucun candidat de sort
  // Les alliés posés et en action servent à la cohésion d'escouade.
  const squad = input.squad ?? [];
  // Vision réciproque : l'ennemi ne cible/poursuit que les héros qu'il PERÇOIT (LoS + lumière, comme le
  // groupe), et l'adversaire avec qui il est Engagé, perçu ou non (LDB 14 l.79 ; CRB 024 l.31), et
  // celui que la Frénésie lui impose en Ligne de Vue (LDB 21 l.33). `perceived` absent = aucun gate.
  const adversaires = adversairesDe(input);
  const combattants = combattantsDeLaDecision(input);
  // Géométrie de combat : la monture d'un cavalier porte portée, contact et empreinte. LDB 14 l.179
  const corps = attackGeomOfList([...combattants], enemy, null);
  /** Le corps qui porte la cible, sa coque ou sa monture, d'où se mesure le contact, comme au geste du joueur. */
  const corpsVise = (cible: Combatant): Combatant => combatGeomOfList([...combattants], cible);
  // Ligne de Vue de CE tour : toutes les questions `from → to` de la décision passent par le mémo (le
  // positionnement en pose des dizaines de milliers, cf. `makeLosMemo`). Verdicts IDENTIQUES à l'appel direct.
  const los = input.losMemo ?? makeLosMemo(scene, voile, cat);
  // Perçu à l'une des cases du corps qu'il vise (`pointVise`), étage compris. #5864
  const percu = (h: Combatant): boolean => {
    const p = pointVise(scene, pointDeVueDe(enemy, enemy.pos!), h, los.clear, cat);
    return pointsDuCorps(scene, p, p, cat).some((c) => input.perceived!(h.altitude).has(`${c.x},${c.y},${c.z ?? 0}`));
  };
  const heroes = input.perceived ? adversaires.filter((h) => h.pos && (percu(h) || h.id === input.cibleImposee?.id || isEngagedWith(enemy, h, input.catalogue))) : adversaires;
  const memo = input.memoDeLaDecision ?? nouveauMemoDeLaDecision();
  const { poids: Weff, retreatBelow } = doctrineDe(pickDoctrine(enemy, squad, input.heroes, cat), cat);
  /** Utilité tactique d'une ATTAQUE (mêlée/tir/sort) sur `target` : valeur de l'effet + menace de la cible
   *  + killSecure − overkill. La mise à mort ne compte que les Blessures, celles d'un sort abouti. Pour un SORT, la valeur EST `spellActionValue` (déjà = dégâts + contrôle ×
   *  fiabilité × opposition), passée précalculée ; le contrôle ne s'y ajoute pas à part (il est dedans).
   *  En MÊLÉE, le bonus de toucher de SURNOMBRE (feu concentré, Lot 4) est injecté dans l'espérance. */
  const threatOf = (target: Combatant): number => {
    const vu = memo.menaces.get(target.id);
    if (vu !== undefined) return vu;
    const v = finite(targetThreat(resolveTrapping, enemy, target, scene, combattants, cat), 0);
    memo.menaces.set(target.id, v);
    return v;
  };
  const attackUtility = (
    target: Combatant,
    src: { kind: 'melee'; weapon: Weapon } | { kind: 'distance'; weapon: Weapon; dist: number } | { kind: 'spell'; value: number; blessures?: () => number; chance?: number },
  ): number => {
    const frappe = (weapon: Weapon, nue?: true): number =>
      degatsDeLaFrappe({ combattants, scene, resolveTrapping }, enemy, target, weapon, src.kind === 'distance' ? { dist: src.dist } : undefined, cat, undefined, nue);
    const dmg = src.kind === 'spell' ? src.value : frappe(src.weapon);
    const threat = threatOf(target);
    const blessures = (): number => (src.kind === 'spell' ? src.blessures?.() ?? 0 : frappe(src.weapon, true));
    const chance = src.kind === 'spell' ? src.chance ?? 1 : 1;
    const securesKill = target.wounds.current > 0 && dmg >= chance * target.wounds.current && blessures() >= target.wounds.current ? Weff.killSecure : 0;
    return Weff.damageDealt * dmg + Weff.threat * threat + securesKill - acharnement(target);
  };
  /** Ce que coûte de s'en prendre à qui est neutralisé, tant qu'un autre adversaire tient debout. */
  const acharnement = (target: Combatant): number => (isNeutralized(target, cat) && heroes.some((h) => !isNeutralized(h, cat)) ? Weff.overkill : 0);
  /** La menace que laisse le coup qu'un geste sur les siens remplace : celle de la cible de la meilleure attaque, la plus haute faute d'attaque. */
  let menaceEnJeu = Weff.threat * Math.max(0, ...heroes.map(threatOf));
  /** L'utilité d'un effet de `valeur` sur les `adversaires` qu'il atteint ensemble, comme un coup sur chacun (`attackUtility`) :
   *  leur menace, et la mise hors de combat de ceux à qui il fait perdre, `seul`, assez de Blessures, l'effet abouti (sa `chance` ôtée de `valeur`). */
  const utiliteSurTous = (atteints: readonly Combatant[], valeur: number, seul: (c: Combatant) => number, chance = 1): number => {
    const vises = atteints.filter((c) => !acharnement(c));
    const achevables = valeur > 0 ? vises.filter((c) => c.wounds.current > 0 && valeur >= chance * c.wounds.current && seul(c) >= c.wounds.current) : [];
    return Weff.damageDealt * valeur + Weff.threat * vises.reduce((n, c) => n + threatOf(c), 0) + Weff.killSecure * achevables.length - (vises.length || !atteints.length ? 0 : Weff.overkill);
  };

  const peser: DecisionDeLIA['peser'] = (cible, valeur, blessures, chance) => (effectivelyHostile(enemy, cible)
    ? attackUtility(cible, { kind: 'spell', value: valeur, blessures, chance })
    : Weff.damageDealt * valeur + menaceEnJeu);
  // Gardes FORCÉES (psychologie/RAW, hors scoring) : la trace = action forcée, classement VIDE.
  const forced = (action: EnemyAction): DecisionDeLIA => { if (AI_TRACE) _lastRanking = []; return { action, utilite: 0, poids: Weff.damageDealt, peser }; };
  const imposer = (imposee: CauseDeLaDecision, action: EnemyAction): DecisionDeLIA => ({ ...forced(action), ...(action.kind !== 'fin' ? { imposee } : {}) });
  const meleeDeStructure = input.meleeDeStructure;
  const structuresDeMelee = meleeDeStructure?.cibles ?? input.structures ?? [];
  /** Les manœuvres sur soi offertes qui prennent l'Action et valent (`valeurDeLaManoeuvre`) face à `refEnemy`. */
  const capacitesSurSoi = (refEnemy: Combatant | null): { action: EnemyAction; valeur: number }[] => selfManeuversOf(enemy, input.catalogue).flatMap((def) => {
    if (def.activation !== 'action' || !input.manoeuvresSurSoiOffertes.includes(def.id)) return [];
    const valeur = valeurDeLaManoeuvre(def, enemy, [enemy], { elan: elanDe(enemy), refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: input.catalogue, combatants: input.combatants, scene: input.scene, lieu: input.lieu, arrivee: input.arriveesDesManoeuvres?.[def.id] });
    return valeur > 0 ? [{ action: { kind: 'manoeuvreSurSoi', maneuverId: def.id }, valeur }] : [];
  });
  // EW 16 l.17-31 ; EW 19 l.13
  const faireServir = adversaires.length === 0 && structuresDeMelee.length === 0
    ? maxBy(capacitesSurSoi(null), ({ valeur }) => valeur)?.item : undefined;
  if (adversaires.length === 0 && structuresDeMelee.length === 0 && !faireServir) return forced({ kind: 'fin' });
  if (!canTakeAction(enemy, cat) && effectiveMovement(enemy, cat) === 0) return forced({ kind: 'fin' }); // ni Action ni Mouvement (Surpris LDB 16 l.135…) → passe la main (gating data-driven, plus de nom en dur)
  // Action due à une Prière (LDB 40 l.74) : seules les Prières restent candidates (filtre de l'argmax).
  const priereImposee = prayerForActionBy(enemy) !== null;
  // L'attaque imposée, par la Frénésie ou par un effet, ferme ce que la barre du joueur ferme (`action-libre-hors-frenesie`).
  const frenzied = isFrenzied(enemy) || !!input.cibleImposee;
  if (!isFrenzied(enemy) && !priereImposee && canTakeAction(enemy, cat) && coqueQuiSePerd([...combattants], enemy, cat)) return imposer('incendie', { kind: 'eteindreLaCoque' });
  const pos = enemy.pos!;
  // Portée de mêlée = Allonge de l'arme (RAW-3, LDB 62 l.163/164) ; 1 case par défaut. Source unique partagée avec le héros et la résolution → symétrie héros/ennemi.
  const mpt = sceneMetresPerTile(scene); // LDB 15 l.12
  const mr = meleeReachTiles(enemy.weapons, echelleDe(scene));
  // Au contact depuis la case candidate `a`, l'ennemi posé là (`positionPosee`), mesuré par `distanceDeContact`.
  // Mémoïsé par décision (`MemoDeLaDecision.contacts`).
  const withinMelee = (a: Pt, h: Combatant): boolean => {
    const k = `${cleCase(a)}|${h.id}`;
    const vu = memo.contacts.get(k);
    if (vu !== undefined) return vu;
    const v = distanceDeContact(scene, { ...corps, pos: positionPosee(scene, a) }, corpsVise(h), cat) <= mr;
    memo.contacts.set(k, v);
    return v;
  };
  // Au CONTACT par empreinte (LDB 15 l.12) : un grand ennemi touche depuis n'importe quelle de ses tuiles.
  // `distanceDeContact` plie empreinte ET Δhauteur à l'échelle de la scène → s'aligne sur la grille d'engagement de la résolution.
  const inMelee = (h: Combatant) => distanceDeContact(scene, corps, corpsVise(h), cat) <= mr;

  // Possède-t-il un sort OFFENSIF jouable (data-driven : Projectile ou op de dégât/contrôle hostile) ? Si
  // oui, il LANCE plutôt que de tirer (parité avec l'ancien `offensiveSpell == null` du gate de tir).
  const hasAnyOffensiveSpell = aUnSortOffensif(spells, input.catalogue);
  // #537 : `banRanged` (duel judiciaire, NADJ 06 l.181) ne vise QUE les armes, jamais les sorts offensifs.
  const hasRanged = !hasAnyOffensiveSpell && !input.banRanged && enemy.weapons.some((w) => w.type === 'distance');
  const hasMeleeWeapon = enemy.weapons.some((w) => w.type === 'melee');
  // Chaque arme de tir TENUE (main principale ET secondaire) a sa charge : seules les armes prêtes tirent, et
  // l'IA ne recharge que si aucune ne l'est. LDB 62 l.335 ; #4835
  const armesDeTir = hasRanged ? enemy.weapons.filter((w) => w.type === 'distance' && !seLargue(w, cat)) : [];
  const armesPretes = armesDeTir.filter((w) => weaponLoaded(enemy, w));
  const reloadNeeded = armesDeTir.length > 0 && armesPretes.length === 0;

  // Un ennemi sans AUCUN moyen d'agir (aucun sort jouable NI arme) passe la main : un sort (offensif OU
  // soutien) compte comme une capacité d'action → un lanceur de pur soutien DOIT pouvoir agir. Servir une
  // pièce de siège adjacente (`servablePostes`) compte AUSSI comme un moyen d'agir (un servant désarmé prend
  // sa pièce), comme un geste offert (`gestesOfferts`) → on ne passe pas la main s'il y en a une à portée.
  const hasAnyMagic = spells.length > 0;
  const canServePoste = (input.servablePostes?.length ?? 0) > 0;
  if (!hasAnyMagic && enemy.weapons.length === 0 && !canServePoste && !input.gestesOfferts?.length && !input.attaquesDeZone?.length) return forced({ kind: 'fin' });

  // Adversaires au Combat rapproché (au contact). Avec une arme de mêlée, on les frappe plutôt que
  // de tirer : une arme à distance sans Atout Pistolet ne tire pas en mêlée (LDB Armes l.297-298).
  const adjacentFoes = heroes.filter((h) => inMelee(h) && !bordQuiSepare(input.combatants ?? heroes, enemy, h, cat)); // EW 19 l.11-15
  // Ligne de Vue (LDB 13 l.114) : on ne vise au tir/sort qu'une cible visible. Occupants ignorés
  // ici (une créature ne BLOQUE pas la vue — elle ne donne qu'un couvert imparfait, géré au jet).
  const regard = pointDeVueDe(enemy, pos);
  const visible = (h: Combatant): boolean => cibleDegagee(scene, regard, h, los.clear, cat);
  const shootableHeroes = heroes.filter(visible);
  // PORTÉE (parité avec le gate pré-clic du héros) : un tireur ne vise pas au-delà de la bande
  // Extrême (Portée ×3 — rangeBandId null), un lanceur pas au-delà de la portée du sort.
  // Sans portée chiffrée (arme sans `range`, sort spécial) : pas de gate (stubs/exotiques).
  const fpDist = (h: Combatant) => distanceAuSol(scene, { pos, size: corps.size, footprint: corps.footprint }, corpsDe(h)!, cat);
  // La portée du sort : au contact, celle que mesure le lancer (`castTargetBlock`). LDB 47 ; LDB 85 l.437
  const aPorteeDuSort = (sp: CastableSpell, h: Combatant): boolean =>
    sp.range == null || (sp.data.range?.kind === 'touch' ? distanceDeContact(scene, enemy, h, cat) : fpDist(h)) <= sp.range;
  // `cible` à la distance `d` dans une bande de portée de l'arme `w` (sans portée chiffrée : pas de gate). LDB 62 l.101 ; CRB 086 l.198
  const dansUneBandeDe = (w: Weapon, d: number, cible: Combatant): boolean => {
    const portee = porteeDeTir(resolveTrapping, enemy, w, cat);
    return portee == null || portee <= 0 || rangeBandId(d, portee, mpt, enemy, cible, cat, reglesIgnorees(enemy, w, cat)) != null;
  };
  const armesAPortee = enemy.weapons.filter((w) => w.type === 'distance' && (porteeDeTir(resolveTrapping, enemy, w, cat) ?? 0) > 0);
  const aPorteeDeTir = (d: number, cible: Combatant): boolean => !armesAPortee.length || armesAPortee.some((w) => dansUneBandeDe(w, d, cible));
  const shootPool = shootableHeroes.filter((h) => aPorteeDeTir(fpDist(h), h));
  const aPorteeDe = (w: Weapon, cible: Combatant): boolean => dansUneBandeDe(w, fpDist(cible), cible);
  // Au contact et frappable de là : la porte du geste du joueur (`refusDAttaque`), la Frénésie imposant sa cible.
  const frappableAuContact = (h: Combatant) => inMelee(h) && (frenzied || cibleDeMeleeOuverte(enemy, h, input.combatants ?? input.heroes, input.catalogue));
  // LDB 62 l.258 ; CRB 086 l.238
  const meleeLibreContre = (t: Combatant): boolean => enemy.weapons.some((w) => w.type === 'melee' && !input.attaqueRefusee?.(w, t));
  // LdV vers un point (centre de ZdE) — de l'énumération de zone.
  const losAt = (pt: PoseDeZone['centre']): boolean => los.clear(regard, pt);
  // Portée OFFENSIVE de référence (max des portées des sorts offensifs non-soi) → portée préférée du kiting.
  let castRange: number | null = 0;
  for (const sp of spells) {
    if (sp.pose || sp.shape === 'self' || sp.landProb(null) <= 0 || !spellIsOffensive(sp.data, input.catalogue)) continue;
    if (sp.range == null) { castRange = null; break; }
    castRange = Math.max(castRange ?? 0, sp.range);
  }
  // Tir en étant *Engagé* : IMPOSSIBLE sauf Atout d'arme Pistolet (`LDB 14 l.41`) — veto de RÈGLE, à côté
  // de la préférence tactique « une arme de mêlée en main et un adversaire adjacent → on frappe ». MÊME
  // porte que la voie joueur (`firedAttackBlock`, combat/environnement).
  const armesTirables = isEngaged(enemy, input.combatants ?? input.heroes, cat) ? armesPretes.filter((w) => canFireWhileEngaged(w, cat)) : armesPretes;
  const tirPossible = armesTirables.length > 0 && !(adjacentFoes.length > 0 && hasMeleeWeapon);
  const canShoot = !frenzied && tirPossible && shootPool.length > 0;
  // Structures que l'arme à distance peut viser, chargée ou non (AA 10 l.138) : FACE exposée en vue (on vise
  // le côté tireur, la case derrière la structure est masquée par son arête), arme qui l'ABÎME
  // (`structureImmune`, ADE II 08 l.296-300), en portée. Vivier de l'anti-immobilisme, de la recharge et du tir. `LDB 21 l.33`
  const shootableStructures = !frenzied && armesDeTir.length > 0
    ? (input.structures ?? []).filter((st) => st.pos
      && cibleDegagee(scene, regard, st, los.clear, cat)
      && armesDeTir.some((w) => !structureImmune(w, st, cat))
      && aPorteeDeTir(fpDist(st), st))
    : [];

  const posteUid = enemy.mannedPoste?.item.uid;
  const mesuresDesStructures = frenzied ? [] : structuresDeMelee.filter((cible) => cible.pos).map((cible) => {
    const armes = (meleeDeStructure?.profils(cible) ?? enemy.weapons)
      .filter((arme) => arme.type === 'melee' && !structureImmune(arme, cible, cat));
    const combattants = meleeDeStructure?.combattants ?? [];
    const armeServie = posteUid ? armes.find((arme) => arme.uid === posteUid) : undefined;
    const auContact = (liste: Weapon[]) => meleeWeaponInRangeList(scene, combattants, enemy, cible, liste, cat);
    const enPortee = (liste: Weapon[]) => (!priereImposee && !input.sansAction ? auContact(liste) : undefined);
    const parLaPiece = armeServie && enPortee([armeServie]);
    const poussee = meleeDeStructure?.poussee;
    const vers = !parLaPiece && armeServie && poussee && input.movement > 0
      ? pousseeVersStructure(scene, enemy, combatGeomOfList(combattants, cible), armeServie, poussee, cat) : null;
    // Sa pièce avant son arme : au contact, le chef frappe avec elle ; hors de portée, il la pousse d'abord. MyEdO/game#7632
    const attaque = parLaPiece ?? (vers ? undefined : enPortee(armes));
    return {
      cible, attaque, tenue: !vers && !!auContact(armes),
      approche: meleeDeStructure?.laisseLaPlace ? undefined : armes.find((arme) => !posteUid || arme.uid !== posteUid),
      poussee: vers && armeServie ? { to: vers.to, arme: armeServie } : null,
    };
  });
  // Au contact d'une structure qu'il abîme, l'assaillant la frappe, son Action prise il l'attend : il n'en gagne pas une autre.
  const attaquesDeStructure = mesuresDesStructures.some(({ tenue }) => tenue)
    ? mesuresDesStructures.map((mesure) => ({ ...mesure, approche: undefined })) : mesuresDesStructures;

  // Cases atteignables ce tour (inclut la case de départ à distance 0). Vol (LDB 85 l.433) :
  // ligne directe, seules les cases d'atterrissage doivent être praticables et libres.
  const portee = movement > 0 && input.zonePosee ? input.zonePosee : (flying ? flyReachable : reachable)(scene, pos, movement, envDeMarche, input.catalogue);
  const hereKey = tileKey(pos.x, pos.y, pos.z ?? 0);
  const { deplacementRetenu, portes = [] } = input;
  const portesOuvertes = portes.filter(({ dedans }) => !dedans);
  const chemins = portesOuvertes.length && !flying ? cheminsDepuis(scene, pos, envDeMarche, cat) : null;
  /** Son chemin jusqu'à `k` traverse-t-il une porte magique ? */
  const emporte = (k: string): boolean => {
    const chemin = chemins ? chemins.vers(tileFromKey(k)) ?? [] : trajetDroit(scene, pos, tileFromKey(k));
    return portesOuvertes.some(({ entree }) => zoneTraversee(entree, enemy, chemin, scene, cat));
  };
  const reach = deplacementRetenu || portesOuvertes.length ? porteeFiltree(portee, (k) => k === hereKey || (!deplacementRetenu?.(tileFromKey(k)) && !(portesOuvertes.length && emporte(k)))) : portee;

  // Un combattant qui PORTE une arme à distance (ou un sort offensif) se positionne en TIREUR : il vise sa
  // PORTÉE de tir, pas le contact — même s'il garde une arme de mêlée de secours. La mêlée au contact (cible
  // adjacente) et le tir en portée restent gérés par `canShoot`/le candidat mêlée direct ; seule l'APPROCHE/REPOSITION
  // d'un hybride hors de portée vise sa distance de tir.
  const isShooterOrCaster = gardeSaDistance(enemy, spells, input.banRanged, input.catalogue);
  const bestial = traitCapability(enemy.traits, 'bestial', cat);

  // La route de marche jusqu'à l'une des `buts` sur `terrain`, `null` si aucune n'y mène.
  const aPied = (terrain: Scene, buts: readonly Pt[], env = envDeMarche): Approche | null => {
    const route = routeAvecFranchissements(terrain, buts, env, input.sauts ?? [], portes, input.catalogue, input.echelleDeMarche);
    // Départ où l'empreinte ne tient pas (`walkReachableFrom`) : la marche en sort par ses voisins de pas (`reach` à 1).
    // Au déplacement libre, celui que balaie une porte ouverte de `terrain` : elle en sort par toute son atteinte.
    const enSort = (d: number) => (scene.deplacement === 'libre' ? terrain !== scene : d === 1);
    let depart = route.vers(hereKey);
    if (depart === undefined) for (const [k, d] of reach) {
      const r = enSort(d) ? route.vers(k) : undefined;
      if (r !== undefined && (depart === undefined || r + d < depart)) depart = r + d;
    }
    const departConnu = depart;
    return departConnu === undefined ? null : { auSortir: route.auSortir, vers: (k) => (k === hereKey ? departConnu : route.vers(k)) };
  };
  // La ligne directe jusqu'à la plus proche des `buts`, par l'écart `ecart`.
  const enVol = (buts: readonly Pt[], ecart = (a: Pt, b: Pt) => distanceEntre(echelleDe(scene), a, b)): Approche | null =>
    (buts.length ? { vers: (k) => Math.min(...buts.map((c) => ecart(tileFromKey(k), c))) } : null);
  // L'approche de `target`, celle de l'attaque qu'elle prépare : la route de marche jusqu'au contact pour qui frappera en
  // mêlée (l'instance sur plusieurs tours de `bestAdjacentReachable`, la Charge ; vol : ligne directe, LDB 85 l.433), la
  // distance de tir pour qui tire ou lance (`distancesDeTirVers`) ; faute de route, celle que des portes fermées barrent
  // seules ; faute de place libre au contact, celle qui passe par les siens (`sansLesSiens`), où il attend son tour. `null` :
  // aucune route vers le contact. Une passe par cible et par décision (`distancesDeMarcheVers`).
  const aFermer = memo.approches;
  const placesDesSiens = new Set<unknown>(squad.flatMap((c) => c.pos ?? []));
  const sansLesSiens = (): MoveEnv => {
    const siennes = scene.deplacement === 'libre' ? new Set<string>() : casesTenues(squad, enemy.altitude, () => true), autres = (cases?: Set<string>) => new Set([...cases ?? []].filter((k) => !siennes.has(k)));
    const autresCorps = (corps?: readonly CorpsEnPlace[]) => corps?.filter(({ p }) => !placesDesSiens.has(p));
    return { ...envDeMarche, blocked: autres(envDeMarche.blocked), noStop: autres(envDeMarche.noStop), corps: autresCorps(envDeMarche.corps), corpsTraverses: autresCorps(envDeMarche.corpsTraverses) };
  };
  const approcheVers = (target: Combatant): Approche | null => {
    const vue = aFermer.get(target.id);
    if (vue !== undefined) return vue;
    const t = target.pos!;
    let contacts: Pt[] | undefined;
    const places = (): Pt[] => contacts ??= placesAPortee(scene, corps, corpsDe(target)!, mr, cat).filter((a) => withinMelee(a, target));
    // Une bête n'ouvre aucune porte : politique maison de l'IA. LDB 85 l.59 ; CRB 115 l.23
    const auxPortes = bestial ? scene : sceneAuxPortesOuvertes(scene, cat);
    const parLesPortes = (): Approche | null => {
      const approche = auxPortes === scene ? null : aPied(auxPortes, places());
      return approche && { ...approche, parLesPortes: true };
    };
    let approche: Approche | null;
    if (flying) {
      const contact = isShooterOrCaster ? [t] : places();
      approche = enVol(contact, isShooterOrCaster ? (a, b) => manhattan(a, b, echelleDe(scene)) : undefined);
    } else if (isShooterOrCaster) {
      approche = (auxPortes !== scene && !aPied(scene, places()) ? parLesPortes() : null) ?? distancesDeTirVers(scene, t, places, autourDesPortes(scene, envDeMarche, portesOuvertes), input.catalogue);
    } else approche = aPied(scene, places()) ?? parLesPortes() ?? (squad.length ? aPied(scene, places(), sansLesSiens()) : null);
    aFermer.set(target.id, approche);
    return approche;
  };

  /** Le geste vers `target` d'une approche `parLesPortes` : ouvrir d'ici la porte qui rapproche la route, sinon aller à la
   *  place d'où l'ouvrir ; `null` si aucune n'est à la portée du tour. */
  const gesteVersLaPorte = ({ vers }: Approche, target: Combatant): Extract<EnemyAction, { kind: 'ouvrirLaPorte' | 'deplacement' }> | null => {
    const reste = (p: Pt) => vers(tileKey(p.x, p.y, p.z ?? 0)) ?? Infinity;
    const utiles = portesAOuvrir(scene, pos, envDeMarche.rayonM ?? rayonDuCorps(enemy, mpt, cat), movement, cat).flatMap(({ id, depuis, audela }) => {
      const apres = Math.min(...audela.map(reste));
      return depuis.flatMap((place) => (reach.has(tileKey(place.x, place.y, place.z ?? 0)) && apres < reste(place) ? [{ id, place, reste: reste(place) }] : []));
    });
    const dIci = utiles.find(({ place }) => tileKey(place.x, place.y, place.z ?? 0) === hereKey);
    if (dIci) return { kind: 'ouvrirLaPorte', porte: dIci.id, thenTargetId: target.id };
    const [proche] = utiles.sort((a, b) => a.reste - b.reste || parUnitesDeCode(a.id, b.id));
    return proche ? { kind: 'deplacement', to: proche.place, thenTargetId: target.id } : null;
  };

  /** Le Tour laisse-t-il de quoi jouer `f` : le Mouvement de tout le geste, l'Action d'une paroi, ou l'un des deux sur une
   *  échelle, gravie en plusieurs fois ? Le Grimpant n'a que son Mouvement. LDB 15 l.55-57 ; LDB 85 l.162 */
  const grimpable = (f: Franchissement): boolean => {
    if (f.geste !== 'escalade' || hasAutoClimb(enemy.traits, input.catalogue)) return f.mouvement <= input.movement;
    return !input.sansAction || (!f.parAction && input.movement > 0);
  };
  /** Les pas d'approche de `target` depuis sa case, sa route restante mesurée par son approche : chaque case atteignable qui vaut
   *  son pas (`approcheUtile`), chaque porte magique, d'où il va au contact si son Mouvement y suffit, et chaque geste d'arête (`franchissementsDeLaScene`) qui la raccourcit, Mouvement couvert, et
   *  chaque saut ouvert qui la raccourcit plus que toute case où il marche. Un combattant de mêlée ne retient jamais une case
   *  d'où sa route s'allonge ; un tireur ou un lanceur, si (portée préférée). */
  const pasVers = (target: Combatant, { vers: mesure, auSortir = ({ arrivee }) => mesure(cleCase(arrivee)) }: Approche): { action: EnemyAction; arrivee: Pt; reste: number; mouvement: number }[] => {
    const ici = mesure(hereKey);
    const pas: { action: EnemyAction; arrivee: Pt; reste: number; mouvement: number }[] = [];
    for (const [k, mouvement] of reach) {
      const reste = mesure(k);
      if (k === hereKey || reste === undefined || !approcheUtile(echelleDe(scene), ici, reste) || (!isShooterOrCaster && ici !== undefined && reste > ici)) continue;
      const to = tileFromKey(k);
      pas.push({ action: { kind: 'deplacement', to, thenTargetId: target.id }, arrivee: to, reste, mouvement });
    }
    for (const porte of portesOuvertes) {
      const { entree, arrivee } = porte, reste = auSortir(porte);
      const seuil = maxBy(entree.tiles.filter((p) => portee.has(cleCase(p)) && !deplacementRetenu?.(p)), (p) => -portee.get(cleCase(p))!)?.item;
      if (!seuil || reste === undefined || (ici !== undefined && reste >= ici)) continue;
      const mouvement = portee.get(cleCase(seuil))!;
      const contact = !isShooterOrCaster && !input.dUnTrait && mouvement + reste <= movement
        ? maxBy(placesAPortee(scene, corps, corpsDe(target)!, mr, cat).filter((p) => withinMelee(p, target)), (p) => -distanceEntre(echelleDe(scene), arrivee, p))?.item : undefined;
      pas.push({
        action: { kind: 'deplacement', to: pointDeCase(seuil.x, seuil.y, seuil.z), thenTargetId: target.id },
        ...(contact ? { arrivee: contact, reste: 0, mouvement: mouvement + reste } : { arrivee, reste, mouvement }),
      });
    }
    for (const f of franchissementsDeLaScene(scene, input.catalogue, input.echelleDeMarche)) {
      if (tileKey(f.de.x, f.de.y, f.de.z ?? 0) !== hereKey || !grimpable(f)) continue;
      const reste = mesure(tileKey(f.arrivee.x, f.arrivee.y, f.arrivee.z ?? 0));
      if (reste === undefined || (ici !== undefined && reste >= ici)) continue;
      pas.push({ action: { kind: 'franchir', vers: f.vers, geste: f.geste, thenTargetId: target.id }, arrivee: f.arrivee, reste, mouvement: f.mouvement });
    }
    const ouverts = movement > 0 ? (input.sauts ?? []).filter(({ de, arrivee }) => tileKey(de.x, de.y, de.z ?? 0) === hereKey && input.sautOuvert?.(arrivee)) : [];
    const auMieux = ouverts.length ? Math.min(...[...reach.keys()].map((k) => mesure(k) ?? Infinity)) : 0;
    for (const { arrivee, cases } of ouverts) {
      const reste = mesure(tileKey(arrivee.x, arrivee.y, arrivee.z ?? 0));
      if (reste !== undefined && reste < auMieux) pas.push({ action: { kind: 'saut', arrivee, thenTargetId: target.id }, arrivee, reste, mouvement: cases });
    }
    return pas;
  };

  // Le coup d'un héros ne dépend de la case d'arrivée que par sa distance de tir : `expectedDamage` ne lit pas la
  // position de sa cible. Mémoïsé par décision (`MemoDeLaDecision.degatsSubis`).
  const degatsSubis = (cle: string, coup: () => number): number => {
    const vu = memo.degatsSubis.get(cle);
    if (vu !== undefined) return vu;
    const v = finite(coup(), 0);
    memo.degatsSubis.set(cle, v);
    return v;
  };
  const heroThreatWeapons = heroes.map((h) => ({
    h, monture: sourcesDeMonture(combattants, h), melee: h.weapons?.find((w) => w.type === 'melee'), ranged: h.weapons?.find((w) => w.type === 'distance'),
  }));

  // Route qui reste jusqu'à une case du but de l'objectif (`EnemyTurnInput.but`), une passe par décision. MyEdO/game#5215
  const routeAuBut = (): Approche | null => (memo.but === undefined ? (memo.but = flying ? enVol(input.but!.cases) : aPied(scene, input.but!.cases)) : memo.but);
  // Blessures espérées des adversaires qui atteindraient `to` à leur prochain tour : au contact au bout de leur Marche
  // (LDB 15 l.12), ou d'une bande de portée de leur arme.
  const dangerProche = (to: Pt): number => heroThreatWeapons.reduce((total, { h, monture, melee, ranged }) => {
    if (!h.pos) return total;
    const dist = distanceEntre(echelleDe(scene), to, h.pos);
    const dm = melee && dist <= mr + casesDansLaPortee(2 * effectiveMovement(h, cat), echelleDe(scene)) ? degatsSubis(`${h.id}|melee`, () => expectedDamage(h, enemy, melee, { kind: 'melee', monture }, cat)) : 0;
    const portee = ranged ? porteeDeTir(resolveTrapping, h, ranged, cat) : null;
    const dr = ranged && portee && rangeBandId(dist, portee, mpt, h, enemy, cat, reglesIgnorees(h, ranged, cat))
      ? degatsSubis(`${h.id}|distance|${dist}`, () => expectedDamage(h, enemy, ranged, { kind: 'distance', monture, distanceTiles: dist, metresPerTile: mpt, resolveTrapping }, cat)) : 0;
    return total + Math.max(dm, dr);
  }, 0);
  // Ce que vaut la case `k` pour le but : le poids de la doctrine par case de route gagnée, celles qu'un départ coûterait
  // quand elle y est déjà, moins le danger ; `null` quand elle n'en rapproche pas, ou que le danger dépasse ses Blessures.
  const valeurDuBut = (k: string): number | null => {
    const route = routeAuBut()?.vers;
    const ici = route?.(hereKey);
    if (!route || ici === undefined) return null;
    const reste = route(k);
    const gain = k !== hereKey ? ici - (reste ?? ici) : ici === 0 ? Math.max(1, ...[...reach.keys()].map((c) => route(c) ?? 0)) : 0;
    const danger = gain > 0 ? dangerProche(tileFromKey(k)) : 0;
    return gain > 0 && danger <= enemy.wounds.current ? Weff.objectif * gain - Weff.dangerAvoid * danger : null;
  };
  const vaAuBut = !!input.but && adversaires.length > 0 && !frenzied && !isActionLocked(enemy, cat);
  // Tenir le but : la valeur de la case courante, qui s'ajoute à toute action sur place.
  const tenirLeBut = vaAuBut ? valeurDuBut(hereKey) : null;
  // Au but : y ramasser l'objet qu'il désigne, au prix de l'Action, sinon s'y tenir.
  const auBut: EnemyAction = input.but?.ramasser && !input.sansAction ? { kind: 'ramassage', ...input.but.ramasser } : { kind: 'fin' };
  // Aller au but, hors de tout engagement : chaque case atteignable qui en rapproche.
  const versLeBut: Candidate[] = !vaAuBut || isEngaged(enemy, input.combatants ?? input.heroes, cat) ? [] : [...reach.keys()].flatMap((k) => {
    const utility = k === hereKey ? null : valeurDuBut(k);
    if (utility === null) return [];
    const to = tileFromKey(k);
    const proche = adversaires.filter((c) => c.pos).reduce((a, b) => (distanceEntre(echelleDe(scene), to, b.pos!) < distanceEntre(echelleDe(scene), to, a.pos!) ? b : a));
    return [{ action: { kind: 'deplacement', to, thenTargetId: proche.id, versLeBut: true }, kind: 'deplacement', utility, targetId: proche.id, coord: to }];
  });

  // ANTI-IMMOBILISME (combat ENGAGÉ, fidélité LDB 13 l.114) : si la perception ne montre AUCUNE cible
  // (lumière/Ligne de Vue) mais que des adversaires EXISTENT, l'ennemi avance d'un cran vers le plus
  // proche NON perçu — il ne tire/lance PAS dessus (pas de vue), il se RAPPROCHE seulement (mouvement
  // seul), au lieu de passer son tour planté. Au contact, il le frappe à l'aveugle (LDB 14 l.79 ; CRB 024 l.31).
  // EXCEPTION (AA 10 l.138) : une pièce de siège peut n'avoir QUE la STRUCTURE en vue (défenseurs cachés
  // derrière le parapet) — elle a alors un vrai coup jouable (brécher la porte, ou recharger pour la brécher),
  // on ne la fait pas errer.
  // Un assaillant sans route vers aucun adversaire marche sur la structure la plus proche qu'il abîme en mêlée.
  if (heroes.length === 0 && shootableStructures.length === 0
      && !attaquesDeStructure.some(({ attaque, poussee }) => attaque || poussee)) {
    if (tenirLeBut !== null) return forced(auBut);
    const marche = argmax(versLeBut);
    if (marche) return forced(marche.action);
    const auContact = !priereImposee && !input.sansAction && adversaires.find((h) => h.pos && frappableAuContact(h) && meleeLibreContre(h));
    if (auContact) return forced({ kind: 'melee', targetId: auContact.id });
    // Le plus proche par la distance à fermer ; sans route vers aucun, rien à approcher.
    const lePlusProche = (cibles: readonly Combatant[], parLesPortes?: true) => {
      let closest: { c: Combatant; approche: Approche; reste: number } | null = null;
      for (const c of cibles) {
        const approche = c.pos ? approcheVers(c) : null;
        const reste = approche?.vers(hereKey);
        if (approche && approche.parLesPortes === parLesPortes && reste !== undefined && (!closest || reste < closest.reste)) closest = { c, approche, reste };
      }
      return closest;
    };
    const closest = lePlusProche(adversaires)
      ?? lePlusProche(attaquesDeStructure.flatMap(({ cible, approche }) => (approche ? [cible] : [])))
      ?? lePlusProche(adversaires, true);
    if (!closest) return faireServir ? { ...forced(faireServir.action), utilite: Weff.damageDealt * faireServir.valeur } : forced({ kind: 'fin' });
    const porte = closest.approche.parLesPortes && gesteVersLaPorte(closest.approche, closest.c);
    if (porte) return forced(porte);
    // Un tireur sans vue quitte sa case même sans en trouver une plus proche : la vue s'ouvre ailleurs.
    const seuil = isShooterOrCaster ? Infinity : closest.reste;
    const meilleur = pasVers(closest.c, closest.approche).reduce<{ action: EnemyAction; reste: number } | null>((m, p) => (p.reste < (m?.reste ?? seuil) ? p : m), null);
    return forced(meilleur?.action ?? { kind: 'fin' });
  }

  // Fuite (Brisé / Bestial blessé). `preferHidden` (Brisé, LDB 16 l.52 « hors de vue de l'ennemi ») :
  // gagner une CACHETTE (case hors de vue de tout héros) prime sur la distance ; sinon, la plus éloignée.
  const fleeMove = (preferHidden = false): EnemyAction => {
    const tiles = [...reach.keys()].map(tileFromKey);
    const distOf = (t: Pt) => Math.min(...heroes.map((h) => distanceEntre(echelleDe(scene), t, h.pos!)));
    const vuePar = (t: Pt): boolean => heroes.some((h) => h.pos && los.clear(pointDeVueDe(h, h.pos), pointDeVueDe(enemy, t)));
    const hidden = preferHidden ? tiles.filter((t) => !vuePar(t)) : [];
    let best = pos;
    let bestDist = distOf(pos);
    // Actuellement à découvert mais une cachette est atteignable → toute cachette vaut mieux que rester vu.
    if (hidden.length && vuePar(pos)) { best = hidden[0]; bestDist = -1; }
    for (const t of (hidden.length ? hidden : tiles)) {
      const d = distOf(t);
      if (d > bestDist) { bestDist = d; best = t; }
    }
    if (heroes[0] && tileKey(best.x, best.y, best.z ?? 0) === hereKey && campOf(enemy) !== 'groupe' && plateauAQuitter(input.scene)
      && surUneIssue(input.scene, enemy, cat) && !isEngaged(enemy, input.combatants ?? input.heroes, cat)) return { kind: 'sortieDuCombat' };
    return !heroes[0] || tileKey(best.x, best.y, best.z ?? 0) === hereKey ? { kind: 'fin' } : { kind: 'deplacement', to: best, thenTargetId: heroes[0].id, fuite: true };
  };
  // Dépense PROACTIVE de Détermination (LDB 17 l.57-61) pour se RESSAISIR : un acteur VERROUILLÉ
  // (`restrictsAction`, ex. Brisé) peut dépenser 1 Détermination/pion pour RETIRER l'État (sans Test, même
  // Engagé) au lieu de fuir/subir tout le combat. On ne le propose QUE si (a) la Détermination disponible
  // suffit à NETTOYER ENTIÈREMENT l'État (anti-gaspi : un clear partiel laisse l'Action verrouillée) ET
  // (b) agir a de la valeur (un adversaire est Engagé / au contact / atteignable en mêlée ce tour / en vue).
  // Sinon, fuir/se cacher reste meilleur → null. DÉTERMINISTE (aucun RNG) ; ne touche QUE la Détermination.
  const planProactiveSpend = (): EnemyAction | null => {
    const resolve = determinationDe(enemy);
    if (resolve <= 0 || !reserveALIA(enemy)) return null;
    const clearable = restrictingConditions(enemy, cat).find((rc) => rc.stacks <= resolve);
    if (!clearable) return null;
    const reachableFoe = adjacentFoes.length > 0 || shootableHeroes.length > 0
      || [...reach.keys()].some((k) => heroes.some((h) => withinMelee(tileFromKey(k), h)));
    if (!isEngaged(enemy, input.combatants ?? input.heroes, cat) && !reachableFoe) return null; // ni Engagé ni cible joignable → se cacher vaut mieux
    return { kind: 'depenseDeRessource', resource: 'determination', via: 'retirerEtat', id: clearable.id };
  };
  // Verrouillage d'Action data-driven (`restrictsAction`, ex. Brisé LDB 16 l.52) : Mouvement + Action doivent
  // servir à fuir/se cacher, Engagé compris (son geste passe alors par le Désengagement, LDB 15 l.43-61). AVANT de
  // fuir, l'IA tente de se RESSAISIR par la Détermination. PLUS de nom d'État en dur.
  if (isActionLocked(enemy, cat) || input.doitFuir) {
    const spend = planProactiveSpend();
    if (spend) return forced(spend);
    return imposer(isActionLocked(enemy, cat) ? 'fuite' : 'montureEmportee', fleeMove(true)); // fuir hors de vue (cachette prioritaire)
  }
  // Bestial (LDB 85 l.59) : « Si elle perd plus de la moitié de ses Blessures, elle tente de fuir »
  // — sauf Territorial (combat jusqu'à la mort) ou acculée/Engagée (elle reste — Frénésie gérée par
  // le drapeau frenzied de l'appelant).
  // L'État qu'une Action retire passe avant la fuite. LDB 16 l.66, l.84
  const aRetirer = !input.sansAction && enemy.conditions.some((e) => entreeDe('etats', e.id, cat)?.recover && pionsQuiBlessent(enemy, e.id, cat) > 0 && !raisonVerrouEtat(e, enemy, cat));
  if (bestial && !isTerritorial(enemy.traits, cat) && !frenzied && !aRetirer
      && enemy.wounds.current < enemy.wounds.max / 2 && !isEngaged(enemy, input.combatants ?? input.heroes, cat)) return imposer('fuite', fleeMove());

  // === DOCTRINE TACTIQUE (Lot 5) ===========================================================
  // La doctrine (déduite des signaux de la fiche ou posée par `enemy.aiDoctrine`) donne les POIDS du cœur
  // discrétionnaire ci-dessous (`Weff`). Elle est choisie APRÈS toutes les gardes
  // forcées (fin de combat, Brisé, Bestial, anti-immobilisme) — qu'elle ne touche JAMAIS — et
  // AVANT le scoring. Un éventuel REPLI « doctrine » (`retreatBelow`, latitude de moteur, aucune règle ne la porte) ne s'applique
  // qu'à un combattant SANS garde de fuite RAW (Bestial déjà géré en amont) et non Engagé.
  if (retreatBelow != null && !bestial && !frenzied && !isEngaged(enemy, input.combatants ?? input.heroes, cat)
      && !aRetirer && !bouclierDuBinome(input.scene, [enemy, ...squad], enemy, cat) // ZI 13 l.193
      && enemy.wounds.current < enemy.wounds.max * retreatBelow) {
    return imposer('fuite', fleeMove());
  }

  // Un héros est « frappable ce tour » en mêlée s'il est déjà adjacent OU si une
  // case atteignable lui est adjacente.
  const meleeReachableNow = (h: Combatant): boolean => {
    if (withinMelee(pos, h)) return true;
    for (const k of reach.keys()) {
      if (withinMelee(tileFromKey(k), h)) return true;
    }
    return false;
  };

  // === CŒUR DISCRÉTIONNAIRE — moteur Utility (Lot 3 : score pondéré) =======================
  // Tout ce qui précède (gardes RAW/psychologie : fin de combat, Brisé, Bestial, fuite,
  // anti-immobilisme…) reste FORCÉ et n'entre PAS dans le scoring. Ici on ÉNUMÈRE PLUSIEURS candidats
  // par type (un par cible atteignable, plusieurs cases d'approche), on les SCORE par UTILITÉ pondérée
  // (menace, dégâts attendus, killSecure/overkill, contrôle, couverture, positionnement) et on prend
  // l'argmax. Aucune règle inventée : gardes de validité (portée, LdV, canCast/canShoot/inMelee, ZdE,
  // focalisable) IDENTIQUES ; chaque heuristique dérive d'une fonction du moteur.

  // Animosité/Haine ACTIVE (LDB 21 l.21/41) : filtre de VIVIER appliqué AVANT le choix de cible — on
  // s'en prend en priorité au groupe haï présent dans le vivier considéré (sinon vivier brut).
  const hatedCibles = ciblesAPulsion(enemy, cat);
  const hatedOf = (pool: Combatant[]) =>
    hatedCibles.length ? pool.filter((h) => hatedCibles.some((cb) => vise(cb, sourceCombattant(h), 'appartenance', enemy, cat))) : []; // #3045
  /** Restreint un vivier au groupe haï s'il y en a un présent, sinon le vivier brut. */
  const restrict = (pool: Combatant[]): Combatant[] => { const hp = hatedOf(pool); return hp.length ? hp : pool; };
  /** Sous l'attaque imposée, la cible est celle que la porte du joueur impose (`cibleImposee`, LDB 21 l.33) — on contraint le
   *  vivier d'énumération à ce seul héros (le scoring ne peut donc choisir personne d'autre). */
  const frenzyPick = (): Combatant | null => (frenzied ? heroes.find((h) => h.id === input.cibleImposee?.id) ?? null : null);

  // --- HEURISTIQUES de SCORE (Lot 3 + escouade Lot 4) -----------------------

  /** DANGER-MAP (Lot 4) : Blessures que les HÉROS nous infligeraient si l'on se tenait sur `to` — Σ sur
   *  les héros de l'espérance de LEUR meilleur coup (mêlée/tir) contre l'ennemi POSÉ sur `to` (réutilise
   *  `expectedDamage`, réciprocité, PUR). Un ennemi évite donc les cases exposées (et, blessé, d'autant
   *  plus, puisque la pénalité s'ajoute à un score offensif moindre). Coût borné aux cases candidates ;
   *  les armes des héros sont mémoïsées hors boucle. Squad/heroes vides → 0 (neutre). */
  // Mémos de position par case (`dangerAt`, `coverRank`) : ces deux grandeurs ne dépendent QUE de la case d'arrivée —
  // les héros, l'escouade et la scène ne bougent pas pendant la décision ni ses ré-énumérations (`aiApproachPlan`).
  const dangerAt = (to: Pt, nue?: true): number => {
    const k = `${cleCase(to)}${nue ? '|nue' : ''}`;
    const vu = memo.dangers.get(k);
    if (vu !== undefined) return vu;
    const v = dangerBrut(to, nue);
    memo.dangers.set(k, v);
    return v;
  };
  const dangerBrut = (to: Pt, nue?: true): number => {
    const suite = nue ? '|nue' : '';
    let total = 0;
    for (const { h, monture, melee, ranged } of heroThreatWeapons) {
      if (!h.pos) continue;
      const dist = distanceEntre(echelleDe(scene), to, h.pos);
      const dm = melee ? degatsSubis(`${h.id}|melee${suite}`, () => expectedDamage(h, enemy, melee, { kind: 'melee', monture, nue }, cat)) : 0;
      const dr = ranged ? degatsSubis(`${h.id}|distance|${dist}${suite}`, () => expectedDamage(h, enemy, ranged, { kind: 'distance', monture, distanceTiles: dist, metresPerTile: mpt, resolveTrapping, nue }, cat)) : 0;
      total += Math.max(dm, dr); // le héros joue SON meilleur coup contre nous depuis cette case
    }
    return total;
  };

  // Empoigné, son Action est le Test opposé de Force, ou « Briser » s'il veut sa distance (tireur, lanceur) tant que son
  // Action n'est pas dépensée (`sansAction` d'un porteur en état d'agir) ; une prise que tient l'un de ses Tentacules se
  // résout par sa gratuite (`aiCreatureFreeAttacks`) et lui laisse son Action. La mêlée interdite ferme le Test
  // (`refusDuPrixDeLEmpoignade`). LDB 14 l.161 ; LDB 85 l.405
  {
    const foe = heroes.find((h) => areGrappling(enemy, h) && membreDeLaPrise(enemy, h) !== 'tentacules');
    if (foe) {
      const resolution: 'briser' | 'test' = voieDEmpoignade(enemy, foe, !!input.sansAction && canTakeAction(enemy, cat), isShooterOrCaster, input.catalogue) === 'briser' ? 'briser' : 'test';
      if (resolution === 'briser' || !conditionGating(enemy, cat).interdit.has('melee')) return imposer('empoignade', { kind: 'empoignade', targetId: foe.id, resolution });
    }
  }
  // Meilleur cran de couvert dont la case `from` bénéficie face aux héros qui portent une arme de tir (échelle UNIQUE
  // `engine/cover.ts`).
  const coverRank = (from: Pt): number => {
    const k = cleCase(from);
    const vu = memo.couverts.get(k);
    if (vu !== undefined) return vu;
    let meilleur = 0;
    for (const { h, ranged } of heroThreatWeapons) {
      if (!ranged) continue;
      const c = los.cover(pointDeVueDe(h, h.pos!), pointDeVueDe(enemy, from));
      const rang = COVER_ORDER.indexOf(c.blocked ? c.cover : couvertDuTir(scene, c.cover, corpsDe(h)!, { pos: from, size: enemy.size, footprint: enemy.footprint }, cat));
      if (rang > meilleur) meilleur = rang;
    }
    memo.couverts.set(k, meilleur);
    return meilleur;
  };
  // Couvert de la case COURANTE : référence commune à toutes les cases candidates (`pos` ne bouge pas
  // pendant la décision) — calculée une fois, jamais par candidat.
  const coverRankIci = coverRank(pos);
  /** Bonus de POSITIONNEMENT d'une case d'arrivée `to` pour attaquer `target` (Lot 3) : flanc/dos +
   *  gain de couvert pour soi + respect de la portée préférée (tireur/lanceur reste à distance+LdV ;
   *  mêlée au contact). Lot 4 : − danger-map (cases exposées) + cohésion (ne pas s'isoler de l'escouade). PUR. */
  const positionValue = (to: Pt, target: Combatant): number => {
    let v = 0;
    // Flanc/dos : le coup au contact d'une cible Engagée, dont l'orientation est connue (`capEnCombat`). LDB 14 l.62
    const tFacing = !isShooterOrCaster && withinMelee(to, target) && isEngaged(target, combattants) ? capEnCombat({ scene, facing }, target.id) : undefined;
    if (tFacing) {
      const versSoi = directionDesCorps(scene, corpsDe(corpsQuiPorte(combattants, target))!, { ...corps, pos: to }, cat);
      if (isFlankOrRear(tFacing, versSoi)) v += Weff.flankRear;
    }
    // Gain de couvert POUR SOI face à la menace la plus proche : un couvert imparfait/moyen/total à
    // l'arrivée réduit les tirs adverses (lineOfSightCover, direction héros→case). Cran gagné vs case actuelle.
    const coverDelta = coverRank(to) - coverRankIci;
    if (coverDelta > 0) v += Weff.coverGain * coverDelta;
    // Portée préférée : un tireur/lanceur valorise une case d'où il TIRE (cible visible + à portée) sans
    // être au contact ; un combattant de mêlée valorise le contact. Réutilise les gates de portée/LdV.
    const d = distanceEntre(echelleDe(scene), to, target.pos!);
    const seesFrom = cibleDegagee(scene, pointDeVueDe(enemy, to), target, los.clear, cat);
    if (isShooterOrCaster) {
      const inShootRange = canCast
        ? (castRange == null || d <= castRange)
        : aPorteeDeTir(d, target);
      if (d > mr && seesFrom && inShootRange) v += Weff.preferredRange; // garde la distance ET la ligne de tir
    } else if (withinMelee(to, target)) {
      v += Weff.preferredRange; // mêlée : au contact
    }
    // ÉVITEMENT du DANGER (Lot 4) : pénalise une case exposée à la menace des héros (danger-map). Calibré
    // < 1 → départage de cases, jamais un veto (l'utilité d'attaque, ×1..12, peut l'emporter et faire avancer).
    if (squad.length || heroes.length) v -= Weff.dangerAvoid * dangerAt(to);
    // COHÉSION légère (Lot 4, SOBRE) : malus si la case isole l'ennemi de TOUTE son escouade (aucun allié
    // à portée de soutien ≤ 3 cases) — préfère rester en formation, à utilité d'attaque égale. Si l'escouade
    // est vide, pas de cohésion (un solitaire ne « s'isole » de personne).
    if (squad.length && !squad.some((c) => c.pos && distanceEntre(echelleDe(scene), to, c.pos) <= 3)) v -= Weff.cohesion;
    return v;
  };

  /** Candidats d'APPROCHE de `target` (Lot 3 : chaque pas d'approche, le scoring arbitre) : utilité d'attaque `atk`
   *  + positionnement − route qui reste jusqu'au contact. Aucun sans route ; un pas qui ne raccourcit pas la route n'en
   *  est un que vers une place qui vaut mieux que la sienne. */
  const approcheDe = (target: Combatant, atk: number): Candidate[] => {
    const approche = approcheVers(target);
    if (!approche) return [];
    const porte = approche.parLesPortes && gesteVersLaPorte(approche, target);
    if (porte) return [{ action: porte, kind: 'deplacement', utility: atk - Weff.approachDist * (approche.vers(hereKey) ?? 0), targetId: target.id, coord: porte.kind === 'deplacement' ? porte.to : pos }];
    const ici = approche.vers(hereKey);
    const valeur = (place: Pt, reste: number) => positionValue(place, target) - Weff.approachDist * reste;
    return pasVers(target, approche)
      .map(({ action, arrivee, reste, mouvement }) => ({ action, arrivee, reste, mouvement, vaut: valeur(arrivee, reste) }))
      .filter(({ reste, vaut }) => ici === undefined || reste < ici || vaut > valeur(pos, ici))
      .map(({ action, arrivee, mouvement, vaut }) => ({ action, kind: 'deplacement', utility: atk + vaut, targetId: target.id, coord: arrivee, mouvement }));
  };

  // --- ÉNUMÉRATION des candidats JOUABLES (Lot 3 : multi-cibles, multi-cases) ----------------
  const candidates: Candidate[] = [];
  const fpick = frenzyPick();

  const permise = (t: Combatant): boolean => !input.cibleInterdite?.(t.id);
  // refEnemy : le héros permis le plus MENAÇANT visible (cible des buffs offensifs + opposition des Sorts de
  // Contact). Null si aucun héros visible → bénéfice marginal contre un mannequin neutre (aiSpellValue).
  const refEnemy: Combatant | null = shootableHeroes.filter(permise).sort((a, b) => threatOf(b) - threatOf(a))[0]
    ?? heroes.find(permise) ?? null;
  // `committingPrep` : une action de PRÉPARATION (Focalisation/Recharge) est CHOISIE → on ne lui oppose pas
  // une APPROCHE de mêlée (le lanceur/tireur reste en place). MÊLÉE reste possible (un acculé se défend).
  let committingPrep = false;

  // === FORME DE COMBAT (op `transform`) — capacité SUR SOI octroyée par un trait (Métamorphose lycanthrope,
  // Middenheim p.116). La forme alternative est un buff PERSISTANT : utilité = `valeurDeLaManoeuvre` (le
  // `transform` mesure le gain de combat réel du clone transformé), à l'unité d'`attackUtility`. Seules les manœuvres que la barre du joueur
  // offre ouvertes et qui prennent l'Action concourent (`manoeuvresSurSoiOffertes`) ; l'argmax décide vs frapper. Une
  // gratuite ne remplace aucune Action : la boucle de dépense de `deciderLeTour` la joue.
  for (const { action, valeur } of capacitesSurSoi(refEnemy)) {
    candidates.push({ action, kind: 'manoeuvreSurSoi', utility: Weff.damageDealt * valeur, appui: 1, targetId: enemy.id, coord: pos });
  }

  // === GESTES OFFERTS par ses effets (op `gesteOffert`) : ce que l'adversaire choisi en subit, compté comme un coup, et ce
  // que l'ennemi y gagne ; sur soi, chaque issue à sa chance (`valeurDeLaManoeuvre`). Celui qui lui prend l'Action sans gain
  // mesuré ne se joue que faute de mieux. MSRC 04 l.211 ; VDM 05 l.397
  let fauteDeMieux: EnemyAction | undefined;
  const evaluationDuGeste = { elan: elanDe(enemy), refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: input.catalogue, combatants: input.combatants, scene: input.scene, lieu: input.lieu };
  // Ce que ses effets font à ses invocations, elles comptées des siens. VDM 10 l.400
  const invocations = (input.combatants ?? []).filter((c) => c.summon?.byId === enemy.id && !isOutOfAction(c, cat));
  const tourDesInvocations = (auteur: Combatant): number => (invocations.length ? effectSourcesOf(auteur, resolveTrapping, undefined, cat) : []).flatMap(({ effects }) => effects.filter((e) => e.on === 'invocation'))
    .reduce((n, { flow }) => n + invocations.reduce((m, c) => m + valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow }] }, auteur, [c], evaluationDuGeste), 0), 0);
  for (const { gesteId, cibleId, zone } of input.gestesOfferts ?? []) {
    if (zone && !zone.couverts.length) continue;
    const { flow, cout, cibles } = garanti(gestesDesEffets(enemy).find((g) => g.id === gesteId), gesteId, 'geste offert à l’ennemi').effet.gesteOffert;
    const cible = cibleId === undefined ? undefined : adversaires.find((c) => c.id === cibleId);
    if (cibleId !== undefined && !cible) continue;
    const malDe = (c: Combatant, joue: Flow, garde: (op: GameOp) => boolean = () => true): number => harmOfOps(enemy, c, spellOpsVisees(joue, 'target').filter(garde), cat, input.lieu);
    const mal = cible ? malDe(cible, flow) : 0;
    const gain = cible ? valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: auSeulAuteur(flow) }] }, enemy, [cible], { ...evaluationDuGeste, refEnemy: cible })
      : valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, enemy, [enemy], evaluationDuGeste) + tourDesInvocations(cloneSousLesOps(enemy, spellOps(flow, 'caster'), undefined, cat)) - tourDesInvocations(enemy);
    const parLaZone = zone ? adversaires.filter((c) => zone.couverts.includes(c.id)).reduce((somme, c) =>
      somme + attackUtility(c, { kind: 'spell', value: Math.max(1, zone.flow ? malDe(c, zone.flow) : 0), blessures: () => (zone.flow ? malDe(c, zone.flow, opIsDamage) : 0) }), 0) : 0;
    // Celles du Sort qui l'offre en sont les victimes, son Test à l'ennemi. LDB 49 l.43
    const parLeSort = adversaires.filter((c) => cibles?.includes(c.id)).reduce((somme, c) => {
      const surElle = (degatsSeuls?: true): number => valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: surLesCiblesDuSort(flow) }] }, enemy, [c], { ...evaluationDuGeste, degatsSeuls });
      const subi = surElle();
      return somme + (subi > 0 ? attackUtility(c, { kind: 'spell', value: subi, blessures: () => surElle(true) }) : 0);
    }, 0);
    const v = gain + parLaZone + parLeSort + (cible && mal > 0 ? attackUtility(cible, { kind: 'spell', value: mal, blessures: () => malDe(cible, flow, opIsDamage) }) : 0);
    if (v > 0) candidates.push({ action: { kind: 'gesteOffert', gesteId, ...(cible ? { cibleId: cible.id } : {}) }, kind: 'gesteOffert', utility: v, targetId: (cible ?? enemy).id, coord: pos });
    else if (v === 0 && !cible && !cout) fauteDeMieux ??= { kind: 'gesteOffert', gesteId };
  }

  // === ATTAQUES IMMÉDIATES (`attaquesDeZone`) : leur valeur sur ceux qu'elles atteignent d'ici, et, `surLeTrajet`, la
  // meilleure place où se poser au-delà d'un adversaire. SWC 06 l.83
  if (!frenzied && !input.sansAction) for (const { id, def, indice, cibles } of input.attaquesDeZone ?? []) {
    const valeurSur = (atteints: readonly Combatant[], degatsSeuls?: true): number => (atteints.length
      ? valeurDeLaManoeuvre(def, enemy, atteints, { degatsSeuls, elan: elanDe(enemy), refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: input.catalogue, combatants: input.combatants, scene: input.scene, lieu: input.lieu, indice }) : 0);
    const utiliteSur = (valeur: number, atteints: readonly Combatant[]): number => utiliteSurTous(atteints.filter((c) => heroes.includes(c)), valeur, (c) => valeurSur([c], true));
    const ici = valeurSur(cibles());
    if (ici > 0) candidates.push({ action: { kind: 'attaqueDeZone', attaqueId: id }, kind: 'attaqueDeZone', utility: utiliteSur(ici, cibles()), targetId: '', coord: pos });
    if (def.ciblage !== 'surLeTrajet') continue;
    let meilleure: { to: Pt; valeur: number; pas: number } | undefined;
    for (const [k, pas] of reach) {
      const to = tileFromKey(k);
      if (k === hereKey || !shootableHeroes.some((h) => chebyshev(h.pos!, to) <= CASES_AU_DELA_DU_SURVOL)) continue;
      const valeur = valeurSur(cibles(to));
      if (valeur > ici && (!meilleure || valeur > meilleure.valeur || (valeur === meilleure.valeur && pas < meilleure.pas))) meilleure = { to, valeur, pas };
    }
    if (meilleure) candidates.push({ action: { kind: 'survol', to: meilleure.to }, kind: 'survol', utility: utiliteSur(meilleure.valeur, cibles(meilleure.to)), targetId: '', coord: meilleure.to });
  }

  // === SORTS : un seul calcul du meilleur lancer, pour toute forme et toute polarité, lues des OPS (`spellActionValue`). Un
  // sort se mesure abouti, une fois par décision et par cible (`MemoDeLaDecision.lancers`) ; sa chance s'y applique, celle de son
  // incantation d'un jet ou celle du NI 0 de sa Focalisation. Un frénétique ne lance rien (LDB 21 l.33).
  const evaluation = (sp: CastableSpell) => ({ landProb: 1, refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: input.catalogue, lieu: input.lieu, arrivee: sp.arrivee, combatants: combattants, scene });
  /** Ce que vaut `sp` abouti (`mesure`), prix de sa lecture déduit, sur ce que nomme `cle`. */
  const abouti = (sp: CastableSpell, cle: string, mesure: () => LancerAbouti): LancerAbouti => {
    const k = `${sp.id}|${sp.supportUid ?? ''}|${cle}`;
    const vu = memo.lancers.get(k);
    if (vu !== undefined) return vu;
    const mesuree = mesure();
    const v = { ...mesuree, valeur: mesuree.valeur - (sp.prixDeLaLecture ?? 0) };
    memo.lancers.set(k, v);
    return v;
  };
  // Une réserve aboutie se lance ou attend : aucune autre Focalisation ne la remplace. LDB 46 l.130
  const reserveAboutie = spells.some((sp) => sp.focusState === 'ready');
  // Pas menacé au contact avec un repli. LDB 46 l.144
  const focaliseEnPaix = !reserveAboutie && !(adjacentFoes.length > 0 && (hasMeleeWeapon || canShoot));
  /** L'utilité d'un lancer sur les siens, sa menace attendue (`menaceEnJeu`). */
  const surLesSiens = { utilite: (v: number): number => Weff.damageDealt * v, appui: 1 };
  /** `sp` peut-il aboutir ainsi, d'un jet ou focalisé ? */
  const aboutit = (sp: CastableSpell, chance: Placement['chance']): boolean => chance(sp.landProb) > 0 || (focaliseEnPaix && focalisable(sp) && chance(sp.focusState.landProbNI0) > 0);
  const surLui = (sp: CastableSpell, c: Combatant): SpellPlacement => (sp.shape === 'self' ? { kind: 'self' } : { kind: 'unit', subject: c, ...(effectivelyHostile(enemy, c) ? suitesDe(sp, c) : {}) });
  const auCamp = [enemy, ...squad];
  /** Ce que `sp` abouti fait perdre de Blessures à `c`, sans ce que valent ses autres effets. */
  const blessuresDuSort = (sp: CastableSpell, c: Combatant): number =>
    spellActionValue(enemy, sp.data, { kind: 'unit', subject: c }, { ...evaluation(sp), degatsSeuls: true });
  /** Ceux de son camp hors de combat, encore posés sur le champ. */
  const tombes = combattants.filter((c) => c.pos && c.id !== enemy.id && !c.outOfRencontre && campOf(c) === campOf(enemy) && isOutOfAction(c, cat));

  /** Ceux qu'il combat au corps à corps sans les apercevoir. */
  const caches = combattants.filter((c) => enemy.engagedWith?.includes(c.id) && effectivelyHostile(enemy, c) && !isOutOfAction(c, cat) && !apercoit(enemy, c, cat, 'adversaire'));

  /** Les cases du segment qui mène à `h` et qu'on ne foule pas : là où un sol posé ouvre une route. */
  const infranchissablesVers = (h: Combatant): Pt[] => tilesBetween(pos, h.pos!).filter((p) => !isWalkable(scene, p.x, p.y, p.z, undefined, cat));

  /** Les placements de zone utiles de `sp` : centrée sur son ancre, sinon sur chacun de ceux qu'elle sert ou combat, et, pour un
   *  sol à fouler, sur ce qui barre la route de ceux-ci. Une zone
   *  touche les deux camps (`valeurNetteDeZone`). LDB 47 l.28 */
  const zonesDe = (sp: CastableSpell, forme: FormeDeZdE, sort: { spell: string }): Placement[] => {
    const offensive = spellIsOffensive(sp.data, cat);
    const admis = (c: Combatant): boolean => sp.vise?.(c) !== false;
    const siens = [...auCamp, ...tombes.filter((c) => c.dead && viseLesMorts(sp.data))];
    const zonesPosees = spellOps(sp.data.effects, 'caster').filter((o) => o.op === 'zone');
    const ouvreUnSol = zonesPosees.some((o) => !!entreeDe('terrains', o.sol?.terrain?.id, cat)?.walkable), ouvreUnePorte = zonesPosees.some((o) => o.jumelle);
    const ouvreUneRoute = ouvreUnSol || ouvreUnePorte;
    const auLanceur = sp.pose || ancreDeLaZdE(sp.data) === 'caster';
    const centres: PoseDeZone['centre'][] = auLanceur ? (admis(enemy) ? [sp.pose ?? pos] : [])
      : [...(sp.pourLesDeuxCamps || ouvreUnePorte ? [...siens, ...shootableHeroes] : offensive ? shootableHeroes : siens).filter(admis).map(centreSur), ...(ouvreUnSol ? shootableHeroes.flatMap(infranchissablesVers) : [])].filter((p) => (sp.range == null || distanceEntre(echelleDe(scene), pos, p) <= sp.range) && losAt(p));
    const placement = (centre: PoseDeZone['centre'], adverses: Combatant[], chance: Placement['chance'], valeur: number, seul: (c: Combatant) => number): Placement => ({
      action: { kind: 'incantationDeZone', ...sort, center: centre }, targetId: '', coord: centre, abouti: valeur, chance,
      ...(offensive && adverses.length ? { utilite: (v: number) => utiliteSurTous(adverses, v, seul, v / valeur) } : surLesSiens),
    });
    // Ses vortex partent du lanceur, ses groupes se désignent à portée. VDM 02 l.78-79 ; VDM 07 l.465
    if (forme.kind === 'disque' && auLanceur && toucheApresSaPose(sp.data.effects)) {
      const chance: Placement['chance'] = (fiabilite) => fiabilite(null);
      if (!aboutit(sp, chance)) return [];
      const presents = [...auCamp, ...shootableHeroes].filter((c) => c.pos);
      const { valeur, cases = [] } = abouti(sp, 'pose', () => meilleurePose({ ...enemy, pos }, sp.data, forme.rayon, presents, (c) => (sp.range == null || distanceEntre(echelleDe(scene), pos, c.pos!) <= sp.range) && losAt({ ...c.pos!, altitude: c.altitude }), scene, evaluation(sp), cat));
      return centres.map((centre) => placement(centre, shootableHeroes.filter((c) => casesCouvrent(cases, c, scene, cat)), chance, valeur, () => 0));
    }
    const nette = (centre: Pt, adverses: Combatant[], proches: Combatant[]): number =>
      abouti(sp, `zone|${[...adverses, ...proches].map((c) => c.id).join()}${ouvreUneRoute ? `|${cleCase(centre)}` : ''}`, () => ({ valeur: valeurNetteDeZone(enemy, sp.data, adverses, proches, { ...evaluation(sp), ...(ouvreUneRoute ? { pose: casesDeLaZdE(forme, pos, centre, centre.z, scene) } : {}) }) })).valeur;
    const poses = centres.flatMap((centre) => {
      const couverts = couvertureDeLaZdE(scene, forme, pos, centre, cat, viseLesMorts(sp.data) ? (c) => c.dead || !isOutOfAction(c, cat) : undefined);
      const touches = (qui: readonly Combatant[]): Combatant[] => couverts(qui).filter((c) => sp.touche?.(c, centre) !== false);
      if (offensive && !touches(heroes).every(permise)) return [];
      const adverses = touches([...shootableHeroes, ...caches]), proches = touches(siens);
      const chance: Placement['chance'] = (fiabilite) => fiabilite(null, [...adverses, ...proches]);
      const tous = [...adverses, ...proches];
      return aboutit(sp, chance) ? [{ centre, adverses, proches, chance, ...(sp.pourLesDeuxCamps ? { voulus: tous, subis: tous } : offensive ? { voulus: adverses, subis: proches } : { voulus: proches, subis: adverses }) }] : [];
    });
    // Hors d'un sol qu'elle ouvre là où elle tombe, une pose qui n'en atteint pas plus de voulus, ni moins de subis, ni plus sûrement qu'une autre ne se mesure pas.
    const parmi = (a: readonly Combatant[], b: readonly Combatant[]): boolean => a.every((c) => b.includes(c));
    const vautAuMoins = (a: typeof poses[number], b: typeof poses[number]): boolean => parmi(b.voulus, a.voulus) && parmi(a.subis, b.subis)
      && a.chance(sp.landProb) >= b.chance(sp.landProb) && (!focalisable(sp) || a.chance(sp.focusState.landProbNI0) >= b.chance(sp.focusState.landProbNI0));
    return poses.filter((p, i) => ouvreUneRoute || !poses.some((q, j) => vautAuMoins(q, p) && (j < i || !vautAuMoins(p, q))))
      .map(({ centre, adverses, proches, chance }) => placement(centre, adverses, chance, nette(centre, adverses, proches), (c) => blessuresDuSort(sp, c)));
  };

  /** Les placements de `sp`, sur lui-même, sur une cible ou en zone, où il vaut quelque chose s'il aboutit. */
  const placementsDe = (sp: CastableSpell): Placement[] => {
    const sort = { spell: sp.id, ...(sp.supportUid !== undefined ? { supportUid: sp.supportUid } : {}) };
    if (typeof sp.shape === 'object') return zonesDe(sp, sp.shape.area, sort).filter((p) => p.abouti > 0);
    const cibles = sp.shape === 'self' ? [enemy]
      : [...(spellIsOffensive(sp.data, cat) && !sp.pourLesDeuxCamps ? [] : [...auCamp, ...tombes.filter((c) => !c.dead || viseLesMorts(sp.data))]),
        ...(sp.pourLesDeuxCamps || spellIsOffensive(sp.data, cat) ? restrict(shootableHeroes.filter(permise)) : [])];
    return cibles.flatMap((c): Placement[] => {
      if (!c.pos || sp.vise?.(c) === false || priereFeraitPecher(enemy, sp.id, c.id, cat)) return [];
      if (c.id !== enemy.id && (!aPorteeDuSort(sp, c) || !visible(c))) return [];
      const chance: Placement['chance'] = (fiabilite) => fiabilite(c);
      if (!aboutit(sp, chance)) return [];
      const { valeur } = abouti(sp, c.id, () => ({ valeur: spellActionValue(enemy, sp.data, surLui(sp, c), evaluation(sp)) }));
      return valeur > 0 ? [{ action: { kind: 'incantation', targetId: c.id, ...sort }, targetId: c.id, coord: c.pos, abouti: valeur, chance, ...(effectivelyHostile(enemy, c) ? { utilite: (v: number) => peser(c, v, () => blessuresDuSort(sp, c), v / valeur) } : surLesSiens) }] : [];
    });
  };

  /** Les meilleurs lancers parmi `placements` sous `fiabilite` : sur l'adversaire, et sur les siens. */
  const meilleursLancers = (placements: readonly Placement[], fiabilite: CastableSpell['landProb']): Candidate[] => {
    const lancers = placements.flatMap(({ action, targetId, coord, abouti: valeur, chance, utilite, appui }): Candidate[] => {
      const attendue = chance(fiabilite) * valeur;
      return attendue > 0 ? [{ action, kind: action.kind, targetId, coord, utility: utilite(attendue), appui }] : [];
    });
    return [lancers.filter((c) => !c.appui), lancers.filter((c) => c.appui)].flatMap((groupe) => argmax(groupe) ?? []);
  };

  // Un sort offensif se lance ce tour : le lanceur garde sa distance (`positionValue`) et n'approche pas qui il vise de sa place.
  let canCast = false;
  const ciblesDUnSort = new Set<string>();
  if (!frenzied) for (const sp of spells) {
    const placements = placementsDe(sp);
    const lancers = meilleursLancers(placements, sp.landProb);
    const offensif = spellIsOffensive(sp.data, cat);
    candidates.push(...lancers);
    if (lancers.length && offensif && !sp.pose) {
      canCast = true;
      for (const p of placements) if (p.targetId && p.chance(sp.landProb) > 0) ciblesDUnSort.add(p.targetId);
    }
    // Focalisation (LDB 46 l.128-132) : l'utilité de son meilleur lancer au NI 0, répartie sur ses Rounds et celui de
    // l'incantation, escomptée par la survie du lanceur (danger entrant contre Blessures).
    if (!focalisable(sp) || !focaliseEnPaix) continue;
    const focalises = meilleursLancers(placements, sp.focusState.landProbNI0).filter((c) => c.utility > 0);
    if (!focalises.length) continue;
    const survie = Math.max(0.1, Math.min(1, 1 - dangerAt(pos, true) / Math.max(1, enemy.wounds.current)));
    const part = survie / (sp.focusState.rounds + 1);
    candidates.push(...focalises.map(({ utility, appui = 0 }): Candidate => ({ action: { kind: 'focalisation', spell: sp.id }, kind: 'focalisation', utility: utility * part, appui: appui * part, targetId: '', coord: null })));
    committingPrep ||= offensif;
  }

  // Aucune arme de tir tenue prête, une cible en vue ou à portée (héros ou structure), sans mêlée justifiée ; utilité
  // neutre, préférée faute de tir ou de mêlée meilleurs. LDB 62 l.335 ; CRB 086 l.296 ; LDB 21 l.33
  if (!frenzied && reloadNeeded && (shootPool.length > 0 || shootableStructures.length > 0) && !(adjacentFoes.length > 0 && hasMeleeWeapon)) {
    candidates.push({ action: { kind: 'rechargement' }, kind: 'rechargement', utility: 0, targetId: '', coord: null });
    committingPrep = true; // un tireur recharge sur place plutôt que de foncer en mêlée
  }
  // Tir (hors Combat rapproché, cible visible) : UN candidat PAR cible tirable (Lot 3 — multi-cibles).
  // UN candidat par arme prête et par cible à sa portée : l'argmax départage les mains (LDB 14 l.78).
  if (canShoot) {
    const pool = restrict(fpick ? [fpick].filter((h) => shootPool.includes(h)) : shootPool);
    for (const w of armesTirables) for (const t of pool) {
      if (!aPorteeDe(w, t) || input.attaqueRefusee?.(w, t)) continue;
      candidates.push({ action: { kind: 'tir', targetId: t.id, ...(w.uid ? { weaponUid: w.uid } : {}) }, kind: 'tir', utility: attackUtility(t, { kind: 'distance', weapon: w, dist: fpDist(t) }), targetId: t.id, coord: t.pos ?? null });
    }
  }
  // === MÊLÉE / APPROCHE / REPOSITION =================================================================
  // Aucun gate `!canCast && !canShoot` : un lanceur/tireur peut AUSSI frapper au contact (acculé) ou se
  // REPOSITIONNER (kiting/repli). Le biais `TIER` (cast < shoot < melee < move) garantit qu'un coup jouable
  // prime à utilité comparable.
  const meleeWeapon = enemy.weapons.find((w) => w.type === 'melee') ?? enemy.weapons[0];
  // Une cible est ATTAQUABLE ce tour (mêlée au contact, tir, ou sort offensif en portée) → on ne s'en
  // APPROCHE pas (on la frappe sur place) — c'est ce qui fait kiter un tireur/lanceur (il n'avance que vers
  // l'inatteignable).
  const attackableNow = (t: Combatant): boolean =>
    (hasMeleeWeapon && !!meleeWeapon && frappableAuContact(t) && meleeLibreContre(t))
    || (canShoot && shootPool.includes(t))
    || ciblesDUnSort.has(t.id);

  // MÊLÉE + APPROCHE — UN vivier hate-restreint (LDB 21) ; MÊLÉE pour les cibles au contact, APPROCHE
  // (suspendue en PRÉPARATION) pour les cibles non attaquables ce tour.
  const heldInMelee = hasRanged && adjacentFoes.length > 0;
  const here = (heldInMelee ? adjacentFoes : heroes.filter(meleeReachableNow)).filter(permise);
  const baseVivier = here.some((h) => !acharnement(h)) ? here : heroes.filter(permise);
  const vivier = restrict(fpick ? [fpick] : baseVivier);
  // Estimation d'attaque pour scorer une cible (utilité d'arme de mêlée si on en a une, sinon menace seule
  // — un caster hors de portée qui s'approche n'a pas de dégât d'arme mais score la menace/fragilité).
  const targetUtility = (t: Combatant): number =>
    meleeWeapon ? attackUtility(t, { kind: 'melee', weapon: meleeWeapon }) : (Weff.threat * threatOf(t) - acharnement(t));
  for (const t of vivier) {
    if (hasMeleeWeapon && meleeWeapon && frappableAuContact(t) && meleeLibreContre(t)) {
      // Cible déjà au contact → frappe (position déjà acquise, pas de bonus de déplacement).
      candidates.push({ action: { kind: 'melee', targetId: t.id }, kind: 'melee', utility: attackUtility(t, { kind: 'melee', weapon: meleeWeapon }), targetId: t.id, coord: t.pos ?? null });
    } else if (!committingPrep && !attackableNow(t)) {
      // Cible non attaquable ce tour → candidats d'APPROCHE : utilité d'attaque + positionnement − route restante.
      candidates.push(...approcheDe(t, targetUtility(t)));
    }
  }

  // AA 10 l.94-98, l.138 ; ADE II 08 l.249, l.258, l.292, l.296-300.
  if (tirPossible) for (const w of armesTirables) for (const st of shootableStructures) {
    if (structureImmune(w, st, cat) || !aPorteeDe(w, st) || input.attaqueRefusee?.(w, st)) continue;
    candidates.push({
      action: { kind: 'tir', targetId: st.id, ...(w.uid ? { weaponUid: w.uid } : {}) },
      kind: 'tir', utility: attackUtility(st, { kind: 'distance', weapon: w, dist: fpDist(st) }),
      targetId: st.id, coord: st.pos!,
    });
  }
  for (const { cible, attaque, approche, poussee } of attaquesDeStructure) {
    const targetId = cible.id;
    if (attaque) {
      candidates.push({
        action: { kind: 'melee', targetId, ...(attaque.uid ? { weaponUid: attaque.uid } : {}) },
        kind: 'melee', utility: attackUtility(cible, { kind: 'melee', weapon: attaque }), targetId, coord: cible.pos!,
      });
    } else if (poussee && !committingPrep) {
      candidates.push({
        action: { kind: 'poussee', targetId, to: poussee.to },
        kind: 'poussee', utility: attackUtility(cible, { kind: 'melee', weapon: poussee.arme }),
        targetId, coord: poussee.to,
      });
    } else if (approche && !committingPrep) {
      candidates.push(...approcheDe(cible, attackUtility(cible, { kind: 'melee', weapon: approche })));
    }
  }

  // LDB 10 l.767-773 : la 2ᵉ frappe espérée (touche de la 1ʳᵉ × meilleure cible de la secondaire) moins le coût du
  // −10 aux défenses, poids d'ingénierie.
  const paire = input.paireDesDeuxArmes;
  if (paire) {
    const { principale, secondaire } = paire;
    const ciblesSecondaire = secondaire.type === 'distance'
      ? shootPool.filter((t) => aPorteeDe(secondaire, t))
      : heroes.filter(frappableAuContact);
    const ctx = { combattants, scene, resolveTrapping };
    const tirDe = (w: Weapon, t: Combatant) => (w.type === 'distance' ? { dist: fpDist(t) } : undefined);
    const seconde = ciblesSecondaire.length
      ? Math.max(...ciblesSecondaire.map((t) => Weff.damageDealt * degatsDeLaFrappe(ctx, enemy, t, secondaire, tirDe(secondaire, t), cat, true)))
      : null;
    const coutDefensif = dangerAt(pos) * 0.1;
    if (seconde != null) {
      for (const c of [...candidates]) {
        if (c.action.kind !== 'tir' && c.action.kind !== 'melee') continue;
        if ((c.action.weaponUid ?? (c.action.kind === 'melee' ? meleeWeapon?.uid : undefined)) !== principale.uid || !principale.uid) continue;
        const cible = [...heroes, ...structuresDeMelee].find((t) => t.id === c.targetId);
        if (!cible) continue;
        const touche = finite(hitProbability(enemy, cible, principale, optionsDeLaFrappe(ctx, enemy, cible, tirDe(principale, cible), cat), cat), 0);
        candidates.push({ ...c, action: { ...c.action, deuxArmes: true }, utility: c.utility + touche * seconde - coutDefensif });
      }
    }
  }

  // REPOSITION (kiting/repli, NOUVEAU) : un lanceur/tireur se replace pour une MEILLEURE ligne de tir, un
  // couvert, ou pour fuir le danger (LDB 15-Dépl). Candidat émis SEULEMENT si amélioration STRICTE de
  // position (`posV > 0`) — en scène neutre il n'y a rien à gagner → aucun candidat (parité golden).
  // GARDE « un coup jouable prime » (plan §6) : la REPOSITION est un REPLI — elle ne fait FEU sur RIEN ce
  // tour. Son utilité est une échelle de POSITION (couvert/danger), incommensurable avec l'échelle Blessures
  // d'une attaque ; le seul biais `TIER` ne suffit pas (il ne départage qu'à utilité ÉGALE). On ne l'émet
  // donc QUE si AUCUNE attaque jouable (cast/castArea/tir/mêlée d'utilité > 0) n'existe ce tour — sinon le
  // lanceur tire son coup (même peu fiable : un Carreau à 29 % vaut mieux qu'un repli pour un cran de couvert).
  // C'est exactement le cas (e) du plan : « caster exposé SANS bon sort se replie ».
  const hasPlayableAttack = candidates.some(
    (c) => (c.kind === 'incantation' || c.kind === 'incantationDeZone' || c.kind === 'attaqueDeZone' || c.kind === 'tir' || c.kind === 'melee') && c.utility > 0,
  );
  if ((canCast || canShoot) && !committingPrep && !frenzied && !hasPlayableAttack && refEnemy) {
    // AMÉLIORATION STRICTE vs rester sur place : `positionValue` mêle de l'absolu (portée préférée, flanc)
    // et du delta (couvert, déjà relatif à `pos`) ; le DELTA `to − pos` annule l'absolu commun → 0 en scène
    // neutre (rien à gagner) ⇒ aucun candidat (parité golden), positif seulement si `to` gagne couvert/
    // portée/sécurité. C'est ce gain net qui fait kiter/se replier un lanceur exposé.
    const posHere = positionValue(pos, refEnemy);
    for (const k of reach.keys()) {
      if (k === hereKey) continue;
      const to = tileFromKey(k);
      const gain = positionValue(to, refEnemy) - posHere;
      if (gain > 0) candidates.push({ action: { kind: 'deplacement', to, thenTargetId: refEnemy.id }, kind: 'deplacement', utility: gain, targetId: refEnemy.id, coord: to });
    }
  }

  // SERVIR UNE PIÈCE DE SIÈGE (MDG 12) : un combattant adjacent à un emplacement/coque portant un poste NON
  // servi peut en devenir le chef (l'arme de siège lui est octroyée ; Action gratuite, LDB 13 l.106, puis l'IA re-décide). La liste des
  // postes servables est surfacée par l'appelant impur (`servablePostes`, KIND-AGNOSTIQUE) ; absente/vide (toute
  // fixture sans emplacement) → aucun candidat (parité golden). Utilité NEUTRE (0) : c'est une PRÉPARATION (comme
  // Recharger), choisie SEULEMENT faute d'attaque/approche jouable ce tour. Les tactiques fines (QUAND servir)
  // sont hors scope : ceci garantit la seule DISPONIBILITÉ kind-agnostique. Un frénétique ne sert pas (LDB 21 l.33).
  if (!frenzied) for (const sp of input.servablePostes ?? [])
    candidates.push({ action: { kind: 'servirLePoste', hullId: sp.hullId, posteUid: sp.posteUid }, kind: 'servirLePoste', utility: 0, targetId: sp.hullId, coord: null });

  // --- ARGMAX : meilleur candidat (utilité pondérée + tie-break déterministe) ----------------
  if (tenirLeBut !== null && auBut.kind === 'ramassage') {
    candidates.push({ action: auBut, kind: 'ramassage', utility: tenirLeBut, targetId: '', coord: null });
  } else if (tenirLeBut !== null) {
    for (const c of candidates) if (!QUITTENT_LA_CASE.has(c.kind)) c.utility += tenirLeBut;
    candidates.push({ action: { kind: 'fin' }, kind: 'tenir', utility: tenirLeBut, targetId: '', coord: null });
  }
  candidates.push(...versLeBut);
  const jouables = candidates.filter((c) => !((c.kind === 'melee' || c.kind === 'tir') && input.attaqueRetenue?.(c.targetId))
    && !input.cibleInterdite?.(c.targetId)
    && (!input.sansAction || SANS_L_ACTION.has(c.kind)) && (!input.incantationSeule || c.kind === 'incantation' || c.kind === 'incantationDeZone'));
  const permis = priereImposee ? jouables.filter((c) => permisSousPriereImposee(c.action, spells, hasAutoClimb(enemy.traits, input.catalogue))) : jouables;
  const visee = argmax(permis.filter((c) => !c.appui && adversaires.some((h) => h.id === c.targetId)))?.targetId;
  const attaque = adversaires.find((h) => h.id === visee);
  if (attaque) menaceEnJeu = Weff.threat * threatOf(attaque);
  for (const c of candidates) c.utility += (c.appui ?? 0) * menaceEnJeu;
  // TRACE (DEV gated) : classement des candidats par utilité décroissante = l'« intention » du tour.
  if (AI_TRACE) _lastRanking = [...candidates].sort((a, b) => b.utility - a.utility).map((c) => ({ kind: c.kind, action: c.action, targetId: c.targetId || undefined, utility: Math.round(c.utility * 100) / 100 }));
  const meilleur = argmax(permis);
  // Un geste offert gratuit, ou d'un Mouvement que l'action retenue ne prend pas, ne remplace rien : il se joue avant elle.
  const enPlus = argmax(permis.filter(({ action }) => {
    if (action.kind !== 'gesteOffert') return false;
    const cout = gestesDesEffets(enemy).find((g) => g.id === action.gesteId)?.effet.gesteOffert.cout;
    return cout === 'gratuit' || (cout === 'mouvement' && !!meilleur && !DU_MOUVEMENT.has(meilleur.kind));
  }));
  const chosen = enPlus ?? meilleur;
  if (chosen) return { action: chosen.action, utilite: chosen.utility, ...(frenzied ? { imposee: isFrenzied(enemy) ? 'frenesie' : 'cibleImposee' } : {}), poids: Weff.damageDealt, peser };
  // Aucun candidat jouable : l'effet qu'il porte, sinon la défensive.
  const repli: EnemyAction | undefined = priereImposee || input.sansAction ? undefined : fauteDeMieux ?? (input.defensiveOuverte && !frenzied ? { kind: 'defensive' } : undefined);
  return { action: repli ?? { kind: 'fin' }, utilite: 0, poids: Weff.damageDealt, peser };
}
