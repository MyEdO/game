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
import {
  cibleDegagee,
  couvertDuTir,
  makeLosMemo,
  pointDeVueDe,
  pointVise,
  tilesBetween,
  trajetDroit,
  type LosMemo,
  type PointDeVue,
  type VoileDeVue,
} from './lineOfSight';
import { COVER_ORDER } from '../../engine/cover';
import { foyersDeLaCoque, gestesDExtinction, intensiteDuFoyer } from '../../engine/feuDeCoque';
import { shipOfCrew } from './shipPostes';
import { rangeBandId, canFireWhileEngaged } from '../../engine/combat';
import { porteeDeTir } from '../../engine/items/munitions';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { weaponLoaded } from '../../engine/weaponLoad';
import { seLargue } from '../../engine/weaponGroup';
import { structureImmune } from '../../engine/structures';
import {
  harmOfOps,
  expectedDamage,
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
import { finite, hitProbability, type OptionsDeLaFrappe } from './chanceDeToucher';
import { doctrineDe, pickDoctrine } from './aiDoctrine';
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
import {
  inattaquable,
  canTakeAction,
  conditionGating,
  isActionLocked,
  isOutOfAction,
  restrictingConditions,
  pionsQuiBlessent,
  raisonVerrouEtat,
} from '../../engine/conditions';
import { effectiveMovement } from '../../engine/encumbrance';
import { cibleDeMeleeOuverte, detourneDe, isEngaged, isEngagedWith, meleeReachTiles, reachTiles } from '../../engine/engagement';
import { isFlankOrRear } from './combatGeometry';
import type { SautDeLaScene } from './jumpMove';
import type { Dir8 } from '../../geometry/dir8';
import { hasAutoClimb, traitCapability, isTerritorial } from '../../engine/traits/dispatch';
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
/** TRACE (DEV gated) : le classement des candidats par utilité décroissante = l'« intention » du tour ; vide pour une action forcée. */
const tracerLeClassement = (candidats: readonly Candidate[]): void => {
  if (AI_TRACE) _lastRanking = [...candidats].sort((a, b) => b.utility - a.utility).map((c) => ({ kind: c.kind, action: c.action, targetId: c.targetId || undefined, utility: Math.round(c.utility * 100) / 100 }));
};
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


/** Le corps qui porte la cible, sa coque ou sa monture, d'où se mesure le contact, comme au geste du joueur. */
const corpsVise = (ia: Tour, cible: Combatant): Combatant => combatGeomOfList([...ia.combattants], cible);
// Perçu à l'une des cases du corps qu'il vise (`pointVise`), étage compris. #5864
const percu = (ia: Tour, h: Combatant): boolean => {
  const p = pointVise(ia.scene, pointDeVueDe(ia.enemy, ia.enemy.pos!), h, ia.los.clear, ia.cat);
  return pointsDuCorps(ia.scene, p, p, ia.cat).some((c) => ia.input.perceived!(h.altitude).has(`${c.x},${c.y},${c.z ?? 0}`));
};
/** Utilité tactique d'une ATTAQUE (mêlée/tir/sort) sur `target` : valeur de l'effet + menace de la cible
 *  + killSecure − overkill. La mise à mort ne compte que les Blessures, celles d'un sort abouti. Pour un SORT, la valeur EST `spellActionValue` (déjà = dégâts + contrôle ×
 *  fiabilité × opposition), passée précalculée ; le contrôle ne s'y ajoute pas à part (il est dedans).
 *  En MÊLÉE, le bonus de toucher de SURNOMBRE (feu concentré, Lot 4) est injecté dans l'espérance. */
const threatOf = (ia: Tour, target: Combatant): number => {
  const vu = ia.memo.menaces.get(target.id);
  if (vu !== undefined) return vu;
  const v = finite(targetThreat(ia.resolveTrapping, ia.enemy, target, ia.scene, ia.combattants, ia.cat), 0);
  ia.memo.menaces.set(target.id, v);
  return v;
};
const attackUtility = (
  ia: Situation,
  target: Combatant,
  src: { kind: 'melee'; weapon: Weapon } | { kind: 'distance'; weapon: Weapon; dist: number } | { kind: 'spell'; value: number; blessures?: () => number; chance?: number },
): number => {
  const frappe = (weapon: Weapon, nue?: true): number =>
    degatsDeLaFrappe({ combattants: ia.combattants, scene: ia.scene, resolveTrapping: ia.resolveTrapping }, ia.enemy, target, weapon, src.kind === 'distance' ? { dist: src.dist } : undefined, ia.cat, undefined, nue);
  const dmg = src.kind === 'spell' ? src.value : frappe(src.weapon);
  const threat = threatOf(ia, target);
  const blessures = (): number => (src.kind === 'spell' ? src.blessures?.() ?? 0 : frappe(src.weapon, true));
  const chance = src.kind === 'spell' ? src.chance ?? 1 : 1;
  const securesKill = target.wounds.current > 0 && dmg >= chance * target.wounds.current && blessures() >= target.wounds.current ? ia.Weff.killSecure : 0;
  return ia.Weff.damageDealt * dmg + ia.Weff.threat * threat + securesKill - acharnement(ia, target);
};
/** Ce que coûte de s'en prendre à qui est neutralisé, tant qu'un autre adversaire tient debout. */
const acharnement = (ia: Situation, target: Combatant): number => (isNeutralized(target, ia.cat) && ia.heroes.some((h) => !isNeutralized(h, ia.cat)) ? ia.Weff.overkill : 0);
/** L'utilité d'un effet de `valeur` sur les `adversaires` qu'il atteint ensemble, comme un coup sur chacun (`attackUtility`) :
 *  leur menace, et la mise hors de combat de ceux à qui il fait perdre, `seul`, assez de Blessures, l'effet abouti (sa `chance` ôtée de `valeur`). */
const utiliteSurTous = (ia: Situation, atteints: readonly Combatant[], valeur: number, seul: (c: Combatant) => number, chance = 1): number => {
  const vises = atteints.filter((c) => !acharnement(ia, c));
  const achevables = valeur > 0 ? vises.filter((c) => c.wounds.current > 0 && valeur >= chance * c.wounds.current && seul(c) >= c.wounds.current) : [];
  return ia.Weff.damageDealt * valeur + ia.Weff.threat * vises.reduce((n, c) => n + threatOf(ia, c), 0) + ia.Weff.killSecure * achevables.length - (vises.length || !atteints.length ? 0 : ia.Weff.overkill);
};

/** L'utilité d'un effet sur `cible` (`DecisionDeLIA.peser`). */
const peser = (ia: Situation, cible: Combatant, valeur: number, blessures?: () => number, chance?: number): number => (effectivelyHostile(ia.enemy, cible)
  ? attackUtility(ia, cible, { kind: 'spell', value: valeur, blessures, chance })
  : ia.Weff.damageDealt * valeur + ia.menaceEnJeu);
/** La décision `action`, à l'`utilite` de l'échelle de l'acteur. */
const noter = (ia: Situation, action: EnemyAction, utilite: number): DecisionDeLIA =>
  ({ action, utilite, poids: ia.Weff.damageDealt, peser: (cible, valeur, blessures, chance) => peser(ia, cible, valeur, blessures, chance) });
// Gardes FORCÉES (psychologie/RAW, hors scoring) : la trace = action forcée, classement VIDE.
const forced = (ia: Situation, action: EnemyAction): DecisionDeLIA => { tracerLeClassement([]); return noter(ia, action, 0); };
const imposer = (ia: Situation, imposee: CauseDeLaDecision, action: EnemyAction): DecisionDeLIA => ({ ...forced(ia, action), ...(action.kind !== 'fin' ? { imposee } : {}) });
/** Ce que lit l'évaluation d'un effet de l'acteur face à `refEnemy`. */
const evaluationDe = (ia: Tour, refEnemy: Combatant | null) =>
  ({ elan: elanDe(ia.enemy), refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: ia.input.catalogue, combatants: ia.input.combatants, scene: ia.input.scene, lieu: ia.input.lieu });
/** Les manœuvres sur soi offertes qui prennent l'Action et valent (`valeurDeLaManoeuvre`) face à `refEnemy`. */
const capacitesSurSoi = (ia: Tour, refEnemy: Combatant | null): { action: EnemyAction; valeur: number }[] => selfManeuversOf(ia.enemy, ia.input.catalogue).flatMap((def) => {
  if (def.activation !== 'action' || !ia.input.manoeuvresSurSoiOffertes.includes(def.id)) return [];
  const valeur = valeurDeLaManoeuvre(def, ia.enemy, [ia.enemy], { ...evaluationDe(ia, refEnemy), arrivee: ia.input.arriveesDesManoeuvres?.[def.id] });
  return valeur > 0 ? [{ action: { kind: 'manoeuvreSurSoi', maneuverId: def.id }, valeur }] : [];
});
// Au contact depuis la case candidate `a`, l'ennemi posé là (`positionPosee`), mesuré par `distanceDeContact`.
// Mémoïsé par décision (`MemoDeLaDecision.contacts`).
const withinMelee = (ia: Arsenal, a: Pt, h: Combatant): boolean => {
  const k = `${cleCase(a)}|${h.id}`;
  const vu = ia.memo.contacts.get(k);
  if (vu !== undefined) return vu;
  const v = distanceDeContact(ia.scene, { ...ia.corps, pos: positionPosee(ia.scene, a) }, corpsVise(ia, h), ia.cat) <= ia.mr;
  ia.memo.contacts.set(k, v);
  return v;
};
// Au CONTACT par empreinte (LDB 15 l.12) : un grand ennemi touche depuis n'importe quelle de ses tuiles.
// `distanceDeContact` plie empreinte ET Δhauteur à l'échelle de la scène → s'aligne sur la grille d'engagement de la résolution.
const inMelee = (ia: Arsenal, h: Combatant) => distanceDeContact(ia.scene, ia.corps, corpsVise(ia, h), ia.cat) <= ia.mr;
const visible = (ia: Arsenal, h: Combatant): boolean => cibleDegagee(ia.scene, ia.regard, h, ia.los.clear, ia.cat);
// PORTÉE (parité avec le gate pré-clic du héros) : un tireur ne vise pas au-delà de la bande
// Extrême (Portée ×3 — rangeBandId null), un lanceur pas au-delà de la portée du sort.
// Sans portée chiffrée (arme sans `range`, sort spécial) : pas de gate (stubs/exotiques).
const fpDist = (ia: Arsenal, h: Combatant) => distanceAuSol(ia.scene, { pos: ia.pos, size: ia.corps.size, footprint: ia.corps.footprint }, corpsDe(h)!, ia.cat);
// La portée du sort : au contact, celle que mesure le lancer (`castTargetBlock`). LDB 47 ; LDB 85 l.437
const aPorteeDuSort = (ia: Arsenal, sp: CastableSpell, h: Combatant): boolean =>
  sp.range == null || (sp.data.range?.kind === 'touch' ? distanceDeContact(ia.scene, ia.enemy, h, ia.cat) : fpDist(ia, h)) <= sp.range;
// `cible` à la distance `d` dans une bande de portée de l'arme `w` (sans portée chiffrée : pas de gate). LDB 62 l.101 ; CRB 086 l.198
const dansUneBandeDe = (ia: Arsenal, w: Weapon, d: number, cible: Combatant): boolean => {
  const portee = porteeDeTir(ia.resolveTrapping, ia.enemy, w, ia.cat);
  return portee == null || portee <= 0 || rangeBandId(d, portee, ia.mpt, ia.enemy, cible, ia.cat, reglesIgnorees(ia.enemy, w, ia.cat)) != null;
};
const aPorteeDeTir = (ia: Arsenal, d: number, cible: Combatant): boolean => !ia.armesAPortee.length || ia.armesAPortee.some((w) => dansUneBandeDe(ia, w, d, cible));
const aPorteeDe = (ia: Arsenal, w: Weapon, cible: Combatant): boolean => dansUneBandeDe(ia, w, fpDist(ia, cible), cible);
// Au contact et frappable de là : la porte du geste du joueur (`refusDAttaque`), la Frénésie imposant sa cible.
const frappableAuContact = (ia: Arsenal, h: Combatant) => inMelee(ia, h) && (ia.frenzied || cibleDeMeleeOuverte(ia.enemy, h, ia.input.combatants ?? ia.input.heroes, ia.input.catalogue));
// LDB 62 l.258 ; CRB 086 l.238
const meleeLibreContre = (ia: Tour, t: Combatant): boolean => ia.enemy.weapons.some((w) => w.type === 'melee' && !ia.input.attaqueRefusee?.(w, t));
// LdV vers un point (centre de ZdE) — de l'énumération de zone.
const losAt = (ia: Arsenal, pt: PoseDeZone['centre']): boolean => ia.los.clear(ia.regard, pt);

// La route de marche jusqu'à l'une des `buts` sur `terrain`, `null` si aucune n'y mène.
const aPied = (ia: Marche, terrain: Scene, buts: readonly Pt[], env = ia.envDeMarche): Approche | null => {
  const route = routeAvecFranchissements(terrain, buts, env, ia.input.sauts ?? [], ia.portes, ia.input.catalogue, ia.input.echelleDeMarche);
  // Départ où l'empreinte ne tient pas (`walkReachableFrom`) : la marche en sort par ses voisins de pas (`reach` à 1).
  // Au déplacement libre, celui que balaie une porte ouverte de `terrain` : elle en sort par toute son atteinte.
  const enSort = (d: number) => (ia.scene.deplacement === 'libre' ? terrain !== ia.scene : d === 1);
  let depart = route.vers(ia.hereKey);
  if (depart === undefined) for (const [k, d] of ia.reach) {
    const r = enSort(d) ? route.vers(k) : undefined;
    if (r !== undefined && (depart === undefined || r + d < depart)) depart = r + d;
  }
  const departConnu = depart;
  return departConnu === undefined ? null : { auSortir: route.auSortir, vers: (k) => (k === ia.hereKey ? departConnu : route.vers(k)) };
};
// La ligne directe jusqu'à la plus proche des `buts`, par l'écart `ecart`.
const enVol = (ia: Tour, buts: readonly Pt[], ecart = (a: Pt, b: Pt) => distanceEntre(echelleDe(ia.scene), a, b)): Approche | null =>
  (buts.length ? { vers: (k) => Math.min(...buts.map((c) => ecart(tileFromKey(k), c))) } : null);
const sansLesSiens = (ia: Marche): MoveEnv => {
  const siennes = ia.scene.deplacement === 'libre' ? new Set<string>() : casesTenues(ia.squad, ia.enemy.altitude, () => true), autres = (cases?: Set<string>) => new Set([...cases ?? []].filter((k) => !siennes.has(k)));
  const autresCorps = (corps?: readonly CorpsEnPlace[]) => corps?.filter(({ p }) => !ia.placesDesSiens.has(p));
  return { ...ia.envDeMarche, blocked: autres(ia.envDeMarche.blocked), noStop: autres(ia.envDeMarche.noStop), corps: autresCorps(ia.envDeMarche.corps), corpsTraverses: autresCorps(ia.envDeMarche.corpsTraverses) };
};
const approcheVers = (ia: Marche, target: Combatant): Approche | null => {
  const vue = ia.memo.approches.get(target.id);
  if (vue !== undefined) return vue;
  const t = target.pos!;
  let contacts: Pt[] | undefined;
  const places = (): Pt[] => contacts ??= placesAPortee(ia.scene, ia.corps, corpsDe(target)!, ia.mr, ia.cat).filter((a) => withinMelee(ia, a, target));
  // Une bête n'ouvre aucune porte : politique maison de l'IA. LDB 85 l.59 ; CRB 115 l.23
  const auxPortes = ia.bestial ? ia.scene : sceneAuxPortesOuvertes(ia.scene, ia.cat);
  const parLesPortes = (): Approche | null => {
    const approche = auxPortes === ia.scene ? null : aPied(ia, auxPortes, places());
    return approche && { ...approche, parLesPortes: true };
  };
  let approche: Approche | null;
  if (ia.flying) {
    const contact = ia.isShooterOrCaster ? [t] : places();
    approche = enVol(ia, contact, ia.isShooterOrCaster ? (a, b) => manhattan(a, b, echelleDe(ia.scene)) : undefined);
  } else if (ia.isShooterOrCaster) {
    approche = (auxPortes !== ia.scene && !aPied(ia, ia.scene, places()) ? parLesPortes() : null) ?? distancesDeTirVers(ia.scene, t, places, autourDesPortes(ia.scene, ia.envDeMarche, ia.portesOuvertes), ia.input.catalogue);
  } else approche = aPied(ia, ia.scene, places()) ?? parLesPortes() ?? (ia.squad.length ? aPied(ia, ia.scene, places(), sansLesSiens(ia)) : null);
  ia.memo.approches.set(target.id, approche);
  return approche;
};

/** Le geste vers `target` d'une approche `parLesPortes` : ouvrir d'ici la porte qui rapproche la route, sinon aller à la
 *  place d'où l'ouvrir ; `null` si aucune n'est à la portée du tour. */
const gesteVersLaPorte = (ia: Marche, { vers }: Approche, target: Combatant): Extract<EnemyAction, { kind: 'ouvrirLaPorte' | 'deplacement' }> | null => {
  const reste = (p: Pt) => vers(tileKey(p.x, p.y, p.z ?? 0)) ?? Infinity;
  const utiles = portesAOuvrir(ia.scene, ia.pos, ia.envDeMarche.rayonM ?? rayonDuCorps(ia.enemy, ia.mpt, ia.cat), ia.movement, ia.cat).flatMap(({ id, depuis, audela }) => {
    const apres = Math.min(...audela.map(reste));
    return depuis.flatMap((place) => (ia.reach.has(tileKey(place.x, place.y, place.z ?? 0)) && apres < reste(place) ? [{ id, place, reste: reste(place) }] : []));
  });
  const dIci = utiles.find(({ place }) => tileKey(place.x, place.y, place.z ?? 0) === ia.hereKey);
  if (dIci) return { kind: 'ouvrirLaPorte', porte: dIci.id, thenTargetId: target.id };
  const [proche] = utiles.sort((a, b) => a.reste - b.reste || parUnitesDeCode(a.id, b.id));
  return proche ? { kind: 'deplacement', to: proche.place, thenTargetId: target.id } : null;
};

/** Le Tour laisse-t-il de quoi jouer `f` : le Mouvement de tout le geste, l'Action d'une paroi, ou l'un des deux sur une
 *  échelle, gravie en plusieurs fois ? Le Grimpant n'a que son Mouvement. LDB 15 l.55-57 ; LDB 85 l.162 */
const grimpable = (ia: Tour, f: Franchissement): boolean => {
  if (f.geste !== 'escalade' || hasAutoClimb(ia.enemy.traits, ia.input.catalogue)) return f.mouvement <= ia.input.movement;
  return !ia.input.sansAction || (!f.parAction && ia.input.movement > 0);
};
/** Les pas d'approche de `target` depuis sa case, sa route restante mesurée par son approche : chaque case atteignable qui vaut
 *  son pas (`approcheUtile`), chaque porte magique, d'où il va au contact si son Mouvement y suffit, et chaque geste d'arête (`franchissementsDeLaScene`) qui la raccourcit, Mouvement couvert, et
 *  chaque saut ouvert qui la raccourcit plus que toute case où il marche. Un combattant de mêlée ne retient jamais une case
 *  d'où sa route s'allonge ; un tireur ou un lanceur, si (portée préférée). */
const pasVers = (ia: Marche, target: Combatant, { vers: mesure, auSortir = ({ arrivee }) => mesure(cleCase(arrivee)) }: Approche): { action: EnemyAction; arrivee: Pt; reste: number; mouvement: number }[] => {
  const ici = mesure(ia.hereKey);
  const pas: { action: EnemyAction; arrivee: Pt; reste: number; mouvement: number }[] = [];
  for (const [k, mouvement] of ia.reach) {
    const reste = mesure(k);
    if (k === ia.hereKey || reste === undefined || !approcheUtile(echelleDe(ia.scene), ici, reste) || (!ia.isShooterOrCaster && ici !== undefined && reste > ici)) continue;
    const to = tileFromKey(k);
    pas.push({ action: { kind: 'deplacement', to, thenTargetId: target.id }, arrivee: to, reste, mouvement });
  }
  for (const porte of ia.portesOuvertes) {
    const { entree, arrivee } = porte, reste = auSortir(porte);
    const seuil = maxBy(entree.tiles.filter((p) => ia.portee.has(cleCase(p)) && !ia.input.deplacementRetenu?.(p)), (p) => -ia.portee.get(cleCase(p))!)?.item;
    if (!seuil || reste === undefined || (ici !== undefined && reste >= ici)) continue;
    const mouvement = ia.portee.get(cleCase(seuil))!;
    const contact = !ia.isShooterOrCaster && !ia.input.dUnTrait && mouvement + reste <= ia.movement
      ? maxBy(placesAPortee(ia.scene, ia.corps, corpsDe(target)!, ia.mr, ia.cat).filter((p) => withinMelee(ia, p, target)), (p) => -distanceEntre(echelleDe(ia.scene), arrivee, p))?.item : undefined;
    pas.push({
      action: { kind: 'deplacement', to: pointDeCase(seuil.x, seuil.y, seuil.z), thenTargetId: target.id },
      ...(contact ? { arrivee: contact, reste: 0, mouvement: mouvement + reste } : { arrivee, reste, mouvement }),
    });
  }
  for (const f of franchissementsDeLaScene(ia.scene, ia.input.catalogue, ia.input.echelleDeMarche)) {
    if (tileKey(f.de.x, f.de.y, f.de.z ?? 0) !== ia.hereKey || !grimpable(ia, f)) continue;
    const reste = mesure(tileKey(f.arrivee.x, f.arrivee.y, f.arrivee.z ?? 0));
    if (reste === undefined || (ici !== undefined && reste >= ici)) continue;
    pas.push({ action: { kind: 'franchir', vers: f.vers, geste: f.geste, thenTargetId: target.id }, arrivee: f.arrivee, reste, mouvement: f.mouvement });
  }
  const ouverts = ia.movement > 0 ? (ia.input.sauts ?? []).filter(({ de, arrivee }) => tileKey(de.x, de.y, de.z ?? 0) === ia.hereKey && ia.input.sautOuvert?.(arrivee)) : [];
  const auMieux = ouverts.length ? Math.min(...[...ia.reach.keys()].map((k) => mesure(k) ?? Infinity)) : 0;
  for (const { arrivee, cases } of ouverts) {
    const reste = mesure(tileKey(arrivee.x, arrivee.y, arrivee.z ?? 0));
    if (reste !== undefined && reste < auMieux) pas.push({ action: { kind: 'saut', arrivee, thenTargetId: target.id }, arrivee, reste, mouvement: cases });
  }
  return pas;
};

// Le coup d'un héros ne dépend de la case d'arrivée que par sa distance de tir : `expectedDamage` ne lit pas la
// position de sa cible. Mémoïsé par décision (`MemoDeLaDecision.degatsSubis`).
const degatsSubis = (ia: Tour, cle: string, coup: () => number): number => {
  const vu = ia.memo.degatsSubis.get(cle);
  if (vu !== undefined) return vu;
  const v = finite(coup(), 0);
  ia.memo.degatsSubis.set(cle, v);
  return v;
};

// Route qui reste jusqu'à une case du but de l'objectif (`EnemyTurnInput.but`), une passe par décision. MyEdO/game#5215
const routeAuBut = (ia: Marche): Approche | null => (ia.memo.but === undefined ? (ia.memo.but = ia.flying ? enVol(ia, ia.input.but!.cases) : aPied(ia, ia.scene, ia.input.but!.cases)) : ia.memo.but);
// Blessures espérées des adversaires qui atteindraient `to` à leur prochain tour : au contact au bout de leur Marche
// (LDB 15 l.12), ou d'une bande de portée de leur arme.
const dangerProche = (ia: Marche, to: Pt): number => ia.heroThreatWeapons.reduce((total, { h, monture, melee, ranged }) => {
  if (!h.pos) return total;
  const dist = distanceEntre(echelleDe(ia.scene), to, h.pos);
  const dm = melee && dist <= ia.mr + casesDansLaPortee(2 * effectiveMovement(h, ia.cat), echelleDe(ia.scene)) ? degatsSubis(ia, `${h.id}|melee`, () => expectedDamage(h, ia.enemy, melee, { kind: 'melee', monture }, ia.cat)) : 0;
  const portee = ranged ? porteeDeTir(ia.resolveTrapping, h, ranged, ia.cat) : null;
  const dr = ranged && portee && rangeBandId(dist, portee, ia.mpt, h, ia.enemy, ia.cat, reglesIgnorees(h, ranged, ia.cat))
    ? degatsSubis(ia, `${h.id}|distance|${dist}`, () => expectedDamage(h, ia.enemy, ranged, { kind: 'distance', monture, distanceTiles: dist, metresPerTile: ia.mpt, resolveTrapping: ia.resolveTrapping }, ia.cat)) : 0;
  return total + Math.max(dm, dr);
}, 0);
// Ce que vaut la case `k` pour le but : le poids de la doctrine par case de route gagnée, celles qu'un départ coûterait
// quand elle y est déjà, moins le danger ; `null` quand elle n'en rapproche pas, ou que le danger dépasse ses Blessures.
const valeurDuBut = (ia: Marche, k: string): number | null => {
  const route = routeAuBut(ia)?.vers;
  const ici = route?.(ia.hereKey);
  if (!route || ici === undefined) return null;
  const reste = route(k);
  const gain = k !== ia.hereKey ? ici - (reste ?? ici) : ici === 0 ? Math.max(1, ...[...ia.reach.keys()].map((c) => route(c) ?? 0)) : 0;
  const danger = gain > 0 ? dangerProche(ia, tileFromKey(k)) : 0;
  return gain > 0 && danger <= ia.enemy.wounds.current ? ia.Weff.objectif * gain - ia.Weff.dangerAvoid * danger : null;
};

// Fuite (Brisé / Bestial blessé). `preferHidden` (Brisé, LDB 16 l.52 « hors de vue de l'ennemi ») :
// gagner une CACHETTE (case hors de vue de tout héros) prime sur la distance ; sinon, la plus éloignée.
const fleeMove = (ia: Marche, preferHidden = false): EnemyAction => {
  const tiles = [...ia.reach.keys()].map(tileFromKey);
  const distOf = (t: Pt) => Math.min(...ia.heroes.map((h) => distanceEntre(echelleDe(ia.scene), t, h.pos!)));
  const vuePar = (t: Pt): boolean => ia.heroes.some((h) => h.pos && ia.los.clear(pointDeVueDe(h, h.pos), pointDeVueDe(ia.enemy, t)));
  const hidden = preferHidden ? tiles.filter((t) => !vuePar(t)) : [];
  let best = ia.pos;
  let bestDist = distOf(ia.pos);
  // Actuellement à découvert mais une cachette est atteignable → toute cachette vaut mieux que rester vu.
  if (hidden.length && vuePar(ia.pos)) { best = hidden[0]; bestDist = -1; }
  for (const t of (hidden.length ? hidden : tiles)) {
    const d = distOf(t);
    if (d > bestDist) { bestDist = d; best = t; }
  }
  if (ia.heroes[0] && tileKey(best.x, best.y, best.z ?? 0) === ia.hereKey && campOf(ia.enemy) !== 'groupe' && plateauAQuitter(ia.input.scene)
    && surUneIssue(ia.input.scene, ia.enemy, ia.cat) && !engage(ia)) return { kind: 'sortieDuCombat' };
  return !ia.heroes[0] || tileKey(best.x, best.y, best.z ?? 0) === ia.hereKey ? { kind: 'fin' } : { kind: 'deplacement', to: best, thenTargetId: ia.heroes[0].id, fuite: true };
};
// Dépense PROACTIVE de Détermination (LDB 17 l.57-61) pour se RESSAISIR : un acteur VERROUILLÉ
// (`restrictsAction`, ex. Brisé) peut dépenser 1 Détermination/pion pour RETIRER l'État (sans Test, même
// Engagé) au lieu de fuir/subir tout le combat. On ne le propose QUE si (a) la Détermination disponible
// suffit à NETTOYER ENTIÈREMENT l'État (anti-gaspi : un clear partiel laisse l'Action verrouillée) ET
// (b) agir a de la valeur (un adversaire est Engagé / au contact / atteignable en mêlée ce tour / en vue).
// Sinon, fuir/se cacher reste meilleur → null. DÉTERMINISTE (aucun RNG) ; ne touche QUE la Détermination.
const planProactiveSpend = (ia: Marche): EnemyAction | null => {
  const resolve = determinationDe(ia.enemy);
  if (resolve <= 0 || !reserveALIA(ia.enemy)) return null;
  const clearable = restrictingConditions(ia.enemy, ia.cat).find((rc) => rc.stacks <= resolve);
  if (!clearable) return null;
  const reachableFoe = ia.adjacentFoes.length > 0 || ia.shootableHeroes.length > 0
    || [...ia.reach.keys()].some((k) => ia.heroes.some((h) => withinMelee(ia, tileFromKey(k), h)));
  if (!engage(ia) && !reachableFoe) return null; // ni Engagé ni cible joignable → se cacher vaut mieux
  return { kind: 'depenseDeRessource', resource: 'determination', via: 'retirerEtat', id: clearable.id };
};

// Un héros est « frappable ce tour » en mêlée s'il est déjà adjacent OU si une
// case atteignable lui est adjacente.
const meleeReachableNow = (ia: Marche, h: Combatant): boolean => {
  if (withinMelee(ia, ia.pos, h)) return true;
  for (const k of ia.reach.keys()) {
    if (withinMelee(ia, tileFromKey(k), h)) return true;
  }
  return false;
};
const hatedOf = (ia: Moyens, pool: Combatant[]) =>
  ia.hatedCibles.length ? pool.filter((h) => ia.hatedCibles.some((cb) => vise(cb, sourceCombattant(h), 'appartenance', ia.enemy, ia.cat))) : []; // #3045
/** Restreint un vivier au groupe haï s'il y en a un présent, sinon le vivier brut. */
const restrict = (ia: Moyens, pool: Combatant[]): Combatant[] => { const hp = hatedOf(ia, pool); return hp.length ? hp : pool; };
/** Sous l'attaque imposée, la cible est celle que la porte du joueur impose (`cibleImposee`, LDB 21 l.33) — on contraint le
 *  vivier d'énumération à ce seul héros (le scoring ne peut donc choisir personne d'autre). */
const frenzyPick = (ia: Arsenal): Combatant | null => (ia.frenzied ? ia.heroes.find((h) => h.id === ia.input.cibleImposee?.id) ?? null : null);

// --- HEURISTIQUES de SCORE (Lot 3 + escouade Lot 4) -----------------------

/** DANGER-MAP (Lot 4) : Blessures que les HÉROS nous infligeraient si l'on se tenait sur `to` — Σ sur
 *  les héros de l'espérance de LEUR meilleur coup (mêlée/tir) contre l'ennemi POSÉ sur `to` (réutilise
 *  `expectedDamage`, réciprocité, PUR). Un ennemi évite donc les cases exposées (et, blessé, d'autant
 *  plus, puisque la pénalité s'ajoute à un score offensif moindre). Coût borné aux cases candidates ;
 *  les armes des héros sont mémoïsées hors boucle. Squad/heroes vides → 0 (neutre). */
// Mémos de position par case (`dangerAt`, `coverRank`) : ces deux grandeurs ne dépendent QUE de la case d'arrivée —
// les héros, l'escouade et la scène ne bougent pas pendant la décision ni ses ré-énumérations (`aiApproachPlan`).
const dangerAt = (ia: Marche, to: Pt, nue?: true): number => {
  const k = `${cleCase(to)}${nue ? '|nue' : ''}`;
  const vu = ia.memo.dangers.get(k);
  if (vu !== undefined) return vu;
  const v = dangerBrut(ia, to, nue);
  ia.memo.dangers.set(k, v);
  return v;
};
const dangerBrut = (ia: Marche, to: Pt, nue?: true): number => {
  const suite = nue ? '|nue' : '';
  let total = 0;
  for (const { h, monture, melee, ranged } of ia.heroThreatWeapons) {
    if (!h.pos) continue;
    const dist = distanceEntre(echelleDe(ia.scene), to, h.pos);
    const dm = melee ? degatsSubis(ia, `${h.id}|melee${suite}`, () => expectedDamage(h, ia.enemy, melee, { kind: 'melee', monture, nue }, ia.cat)) : 0;
    const dr = ranged ? degatsSubis(ia, `${h.id}|distance|${dist}${suite}`, () => expectedDamage(h, ia.enemy, ranged, { kind: 'distance', monture, distanceTiles: dist, metresPerTile: ia.mpt, resolveTrapping: ia.resolveTrapping, nue }, ia.cat)) : 0;
    total += Math.max(dm, dr); // le héros joue SON meilleur coup contre nous depuis cette case
  }
  return total;
};
// Meilleur cran de couvert dont la case `from` bénéficie face aux héros qui portent une arme de tir (échelle UNIQUE
// `engine/cover.ts`).
const coverRank = (ia: Marche, from: Pt): number => {
  const k = cleCase(from);
  const vu = ia.memo.couverts.get(k);
  if (vu !== undefined) return vu;
  let meilleur = 0;
  for (const { h, ranged } of ia.heroThreatWeapons) {
    if (!ranged) continue;
    const c = ia.los.cover(pointDeVueDe(h, h.pos!), pointDeVueDe(ia.enemy, from));
    const rang = COVER_ORDER.indexOf(c.blocked ? c.cover : couvertDuTir(ia.scene, c.cover, corpsDe(h)!, { pos: from, size: ia.enemy.size, footprint: ia.enemy.footprint }, ia.cat));
    if (rang > meilleur) meilleur = rang;
  }
  ia.memo.couverts.set(k, meilleur);
  return meilleur;
};
/** Bonus de POSITIONNEMENT d'une case d'arrivée `to` pour attaquer `target` (Lot 3) : flanc/dos +
 *  gain de couvert pour soi + respect de la portée préférée (tireur/lanceur reste à distance+LdV ;
 *  mêlée au contact). Lot 4 : − danger-map (cases exposées) + cohésion (ne pas s'isoler de l'escouade). PUR. */
const positionValue = (ia: Choix, to: Pt, target: Combatant): number => {
  let v = 0;
  // Flanc/dos : le coup au contact d'une cible Engagée, dont l'orientation est connue (`capEnCombat`). LDB 14 l.62
  const tFacing = !ia.isShooterOrCaster && withinMelee(ia, to, target) && isEngaged(target, ia.combattants) ? capEnCombat({ scene: ia.scene, facing: ia.facing }, target.id) : undefined;
  if (tFacing) {
    const versSoi = directionDesCorps(ia.scene, corpsDe(corpsQuiPorte(ia.combattants, target))!, { ...ia.corps, pos: to }, ia.cat);
    if (isFlankOrRear(tFacing, versSoi)) v += ia.Weff.flankRear;
  }
  // Gain de couvert POUR SOI face à la menace la plus proche : un couvert imparfait/moyen/total à
  // l'arrivée réduit les tirs adverses (lineOfSightCover, direction héros→case). Cran gagné vs case actuelle.
  const coverDelta = coverRank(ia, to) - coverRank(ia, ia.pos);
  if (coverDelta > 0) v += ia.Weff.coverGain * coverDelta;
  // Portée préférée : un tireur/lanceur valorise une case d'où il TIRE (cible visible + à portée) sans
  // être au contact ; un combattant de mêlée valorise le contact. Réutilise les gates de portée/LdV.
  const d = distanceEntre(echelleDe(ia.scene), to, target.pos!);
  const seesFrom = cibleDegagee(ia.scene, pointDeVueDe(ia.enemy, to), target, ia.los.clear, ia.cat);
  if (ia.isShooterOrCaster) {
    const inShootRange = ia.canCast
      ? (ia.castRange == null || d <= ia.castRange)
      : aPorteeDeTir(ia, d, target);
    if (d > ia.mr && seesFrom && inShootRange) v += ia.Weff.preferredRange; // garde la distance ET la ligne de tir
  } else if (withinMelee(ia, to, target)) {
    v += ia.Weff.preferredRange; // mêlée : au contact
  }
  // ÉVITEMENT du DANGER (Lot 4) : pénalise une case exposée à la menace des héros (danger-map). Calibré
  // < 1 → départage de cases, jamais un veto (l'utilité d'attaque, ×1..12, peut l'emporter et faire avancer).
  if (ia.squad.length || ia.heroes.length) v -= ia.Weff.dangerAvoid * dangerAt(ia, to);
  // COHÉSION légère (Lot 4, SOBRE) : malus si la case isole l'ennemi de TOUTE son escouade (aucun allié
  // à portée de soutien ≤ 3 cases) — préfère rester en formation, à utilité d'attaque égale. Si l'escouade
  // est vide, pas de cohésion (un solitaire ne « s'isole » de personne).
  if (ia.squad.length && !ia.squad.some((c) => c.pos && distanceEntre(echelleDe(ia.scene), to, c.pos) <= 3)) v -= ia.Weff.cohesion;
  return v;
};

/** Candidats d'APPROCHE de `target` (Lot 3 : chaque pas d'approche, le scoring arbitre) : utilité d'attaque `atk`
 *  + positionnement − route qui reste jusqu'au contact. Aucun sans route ; un pas qui ne raccourcit pas la route n'en
 *  est un que vers une place qui vaut mieux que la sienne. */
const approcheDe = (ia: Choix, target: Combatant, atk: number): Candidate[] => {
  const approche = approcheVers(ia, target);
  if (!approche) return [];
  const porte = approche.parLesPortes && gesteVersLaPorte(ia, approche, target);
  if (porte) return [{ action: porte, kind: 'deplacement', utility: atk - ia.Weff.approachDist * (approche.vers(ia.hereKey) ?? 0), targetId: target.id, coord: porte.kind === 'deplacement' ? porte.to : ia.pos }];
  const ici = approche.vers(ia.hereKey);
  const valeur = (place: Pt, reste: number) => positionValue(ia, place, target) - ia.Weff.approachDist * reste;
  return pasVers(ia, target, approche)
    .map(({ action, arrivee, reste, mouvement }) => ({ action, arrivee, reste, mouvement, vaut: valeur(arrivee, reste) }))
    .filter(({ reste, vaut }) => ici === undefined || reste < ici || vaut > valeur(ia.pos, ici))
    .map(({ action, arrivee, mouvement, vaut }) => ({ action, kind: 'deplacement', utility: atk + vaut, targetId: target.id, coord: arrivee, mouvement }));
};

/** L'acteur est-il Engagé ? LDB 14 l.32 */
const engage = (ia: Tour): boolean => isEngaged(ia.enemy, ia.input.combatants ?? ia.input.heroes, ia.cat);
const permise = (ia: Tour, t: Combatant): boolean => !ia.input.cibleInterdite?.(t.id);
const tourDesInvocations = (ia: Choix, auteur: Combatant): number => (ia.invocations.length ? effectSourcesOf(auteur, ia.resolveTrapping, undefined, ia.cat) : []).flatMap(({ effects }) => effects.filter((e) => e.on === 'invocation'))
  .reduce((n, { flow }) => n + ia.invocations.reduce((m, c) => m + valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow }] }, auteur, [c], ia.evaluationDuGeste), 0), 0);

// === SORTS : un seul calcul du meilleur lancer, pour toute forme et toute polarité, lues des OPS (`spellActionValue`). Un
// sort se mesure abouti, une fois par décision et par cible (`MemoDeLaDecision.lancers`) ; sa chance s'y applique, celle de son
// incantation d'un jet ou celle du NI 0 de sa Focalisation. Un frénétique ne lance rien (LDB 21 l.33).
const evaluation = (ia: Choix, sp: CastableSpell) => ({ landProb: 1, refEnemy: ia.refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: ia.input.catalogue, lieu: ia.input.lieu, arrivee: sp.arrivee, combatants: ia.combattants, scene: ia.scene });
/** Ce que vaut `sp` abouti (`mesure`), prix de sa lecture déduit, sur ce que nomme `cle`. */
const abouti = (ia: Tour, sp: CastableSpell, cle: string, mesure: () => LancerAbouti): LancerAbouti => {
  const k = `${sp.id}|${sp.supportUid ?? ''}|${cle}`;
  const vu = ia.memo.lancers.get(k);
  if (vu !== undefined) return vu;
  const mesuree = mesure();
  const v = { ...mesuree, valeur: mesuree.valeur - (sp.prixDeLaLecture ?? 0) };
  ia.memo.lancers.set(k, v);
  return v;
};
/** `sp` peut-il aboutir ainsi, d'un jet ou focalisé ? */
const aboutit = (ia: Choix, sp: CastableSpell, chance: Placement['chance']): boolean => chance(sp.landProb) > 0 || (ia.focaliseEnPaix && focalisable(sp) && chance(sp.focusState.landProbNI0) > 0);
const surLui = (ia: Tour, sp: CastableSpell, c: Combatant): SpellPlacement => (sp.shape === 'self' ? { kind: 'self' } : { kind: 'unit', subject: c, ...(effectivelyHostile(ia.enemy, c) ? suitesDe(sp, c) : {}) });
/** Ce que `sp` abouti fait perdre de Blessures à `c`, sans ce que valent ses autres effets. */
const blessuresDuSort = (ia: Choix, sp: CastableSpell, c: Combatant): number =>
  spellActionValue(ia.enemy, sp.data, { kind: 'unit', subject: c }, { ...evaluation(ia, sp), degatsSeuls: true });

/** L'utilité d'un lancer sur les siens, sa menace comptée à la fin (`compterLesAppuis`). */
const surLesSiens = (ia: Tour) => ({ utilite: (v: number): number => ia.Weff.damageDealt * v, appui: 1 });
/** Les cases du segment qui mène à `h` et qu'on ne foule pas : là où un sol posé ouvre une route. */
const infranchissablesVers = (ia: Arsenal, h: Combatant): Pt[] => tilesBetween(ia.pos, h.pos!).filter((p) => !isWalkable(ia.scene, p.x, p.y, p.z, undefined, ia.cat));

/** Les placements de zone utiles de `sp` : centrée sur son ancre, sinon sur chacun de ceux qu'elle sert ou combat, et, pour un
 *  sol à fouler, sur ce qui barre la route de ceux-ci. Une zone
 *  touche les deux camps (`valeurNetteDeZone`). LDB 47 l.28 */
const zonesDe = (ia: Choix, sp: CastableSpell, forme: FormeDeZdE, sort: { spell: string }): Placement[] => {
  const offensive = spellIsOffensive(sp.data, ia.cat);
  const admis = (c: Combatant): boolean => sp.vise?.(c) !== false;
  const siens = [...ia.auCamp, ...ia.tombes.filter((c) => c.dead && viseLesMorts(sp.data))];
  const zonesPosees = spellOps(sp.data.effects, 'caster').filter((o) => o.op === 'zone');
  const ouvreUnSol = zonesPosees.some((o) => !!entreeDe('terrains', o.sol?.terrain?.id, ia.cat)?.walkable), ouvreUnePorte = zonesPosees.some((o) => o.jumelle);
  const ouvreUneRoute = ouvreUnSol || ouvreUnePorte;
  const auLanceur = sp.pose || ancreDeLaZdE(sp.data) === 'caster';
  const centres: PoseDeZone['centre'][] = auLanceur ? (admis(ia.enemy) ? [sp.pose ?? ia.pos] : [])
    : [...(sp.pourLesDeuxCamps || ouvreUnePorte ? [...siens, ...ia.shootableHeroes] : offensive ? ia.shootableHeroes : siens).filter(admis).map(centreSur), ...(ouvreUnSol ? ia.shootableHeroes.flatMap((h) => infranchissablesVers(ia, h)) : [])].filter((p) => (sp.range == null || distanceEntre(echelleDe(ia.scene), ia.pos, p) <= sp.range) && losAt(ia, p));
  const placement = (centre: PoseDeZone['centre'], adverses: Combatant[], chance: Placement['chance'], valeur: number, seul: (c: Combatant) => number): Placement => ({
    action: { kind: 'incantationDeZone', ...sort, center: centre }, targetId: '', coord: centre, abouti: valeur, chance,
    ...(offensive && adverses.length ? { utilite: (v: number) => utiliteSurTous(ia, adverses, v, seul, v / valeur) } : surLesSiens(ia)),
  });
  // Ses vortex partent du lanceur, ses groupes se désignent à portée. VDM 02 l.78-79 ; VDM 07 l.465
  if (forme.kind === 'disque' && auLanceur && toucheApresSaPose(sp.data.effects)) {
    const chance: Placement['chance'] = (fiabilite) => fiabilite(null);
    if (!aboutit(ia, sp, chance)) return [];
    const presents = [...ia.auCamp, ...ia.shootableHeroes].filter((c) => c.pos);
    const { valeur, cases = [] } = abouti(ia, sp, 'pose', () => meilleurePose({ ...ia.enemy, pos: ia.pos }, sp.data, forme.rayon, presents, (c) => (sp.range == null || distanceEntre(echelleDe(ia.scene), ia.pos, c.pos!) <= sp.range) && losAt(ia, { ...c.pos!, altitude: c.altitude }), ia.scene, evaluation(ia, sp), ia.cat));
    return centres.map((centre) => placement(centre, ia.shootableHeroes.filter((c) => casesCouvrent(cases, c, ia.scene, ia.cat)), chance, valeur, () => 0));
  }
  const nette = (centre: Pt, adverses: Combatant[], proches: Combatant[]): number =>
    abouti(ia, sp, `zone|${[...adverses, ...proches].map((c) => c.id).join()}${ouvreUneRoute ? `|${cleCase(centre)}` : ''}`, () => ({ valeur: valeurNetteDeZone(ia.enemy, sp.data, adverses, proches, { ...evaluation(ia, sp), ...(ouvreUneRoute ? { pose: casesDeLaZdE(forme, ia.pos, centre, centre.z, ia.scene) } : {}) }) })).valeur;
  const poses = centres.flatMap((centre) => {
    const couverts = couvertureDeLaZdE(ia.scene, forme, ia.pos, centre, ia.cat, viseLesMorts(sp.data) ? (c) => c.dead || !isOutOfAction(c, ia.cat) : undefined);
    const touches = (qui: readonly Combatant[]): Combatant[] => couverts(qui).filter((c) => sp.touche?.(c, centre) !== false);
    if (offensive && !touches(ia.heroes).every((c) => permise(ia, c))) return [];
    const adverses = touches([...ia.shootableHeroes, ...ia.caches]), proches = touches(siens);
    const chance: Placement['chance'] = (fiabilite) => fiabilite(null, [...adverses, ...proches]);
    const tous = [...adverses, ...proches];
    return aboutit(ia, sp, chance) ? [{ centre, adverses, proches, chance, ...(sp.pourLesDeuxCamps ? { voulus: tous, subis: tous } : offensive ? { voulus: adverses, subis: proches } : { voulus: proches, subis: adverses }) }] : [];
  });
  // Hors d'un sol qu'elle ouvre là où elle tombe, une pose qui n'en atteint pas plus de voulus, ni moins de subis, ni plus sûrement qu'une autre ne se mesure pas.
  const parmi = (a: readonly Combatant[], b: readonly Combatant[]): boolean => a.every((c) => b.includes(c));
  const vautAuMoins = (a: typeof poses[number], b: typeof poses[number]): boolean => parmi(b.voulus, a.voulus) && parmi(a.subis, b.subis)
    && a.chance(sp.landProb) >= b.chance(sp.landProb) && (!focalisable(sp) || a.chance(sp.focusState.landProbNI0) >= b.chance(sp.focusState.landProbNI0));
  return poses.filter((p, i) => ouvreUneRoute || !poses.some((q, j) => vautAuMoins(q, p) && (j < i || !vautAuMoins(p, q))))
    .map(({ centre, adverses, proches, chance }) => placement(centre, adverses, chance, nette(centre, adverses, proches), (c) => blessuresDuSort(ia, sp, c)));
};

/** Les placements de `sp`, sur lui-même, sur une cible ou en zone, où il vaut quelque chose s'il aboutit. */
const placementsDe = (ia: Choix, sp: CastableSpell): Placement[] => {
  const sort = { spell: sp.id, ...(sp.supportUid !== undefined ? { supportUid: sp.supportUid } : {}) };
  if (typeof sp.shape === 'object') return zonesDe(ia, sp, sp.shape.area, sort).filter((p) => p.abouti > 0);
  const cibles = sp.shape === 'self' ? [ia.enemy]
    : [...(spellIsOffensive(sp.data, ia.cat) && !sp.pourLesDeuxCamps ? [] : [...ia.auCamp, ...ia.tombes.filter((c) => !c.dead || viseLesMorts(sp.data))]),
      ...(sp.pourLesDeuxCamps || spellIsOffensive(sp.data, ia.cat) ? restrict(ia, ia.shootableHeroes.filter((c) => permise(ia, c))) : [])];
  return cibles.flatMap((c): Placement[] => {
    if (!c.pos || sp.vise?.(c) === false || priereFeraitPecher(ia.enemy, sp.id, c.id, ia.cat)) return [];
    if (c.id !== ia.enemy.id && (!aPorteeDuSort(ia, sp, c) || !visible(ia, c))) return [];
    const chance: Placement['chance'] = (fiabilite) => fiabilite(c);
    if (!aboutit(ia, sp, chance)) return [];
    const { valeur } = abouti(ia, sp, c.id, () => ({ valeur: spellActionValue(ia.enemy, sp.data, surLui(ia, sp, c), evaluation(ia, sp)) }));
    return valeur > 0 ? [{ action: { kind: 'incantation', targetId: c.id, ...sort }, targetId: c.id, coord: c.pos, abouti: valeur, chance, ...(effectivelyHostile(ia.enemy, c) ? { utilite: (v: number) => peser(ia, c, v, () => blessuresDuSort(ia, sp, c), v / valeur) } : surLesSiens(ia)) }] : [];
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
// Une cible est ATTAQUABLE ce tour (mêlée au contact, tir, ou sort offensif en portée) → on ne s'en
// APPROCHE pas (on la frappe sur place) — c'est ce qui fait kiter un tireur/lanceur (il n'avance que vers
// l'inatteignable).
const attackableNow = (ia: Choix, t: Combatant): boolean =>
  (ia.hasMeleeWeapon && !!ia.meleeWeapon && frappableAuContact(ia, t) && meleeLibreContre(ia, t))
  || (ia.canShoot && ia.shootPool.includes(t))
  || ia.ciblesDUnSort.has(t.id);
// Estimation d'attaque pour scorer une cible (utilité d'arme de mêlée si on en a une, sinon menace seule
// — un caster hors de portée qui s'approche n'a pas de dégât d'arme mais score la menace/fragilité).
const targetUtility = (ia: Choix, t: Combatant): number =>
  ia.meleeWeapon ? attackUtility(ia, t, { kind: 'melee', weapon: ia.meleeWeapon }) : (ia.Weff.threat * threatOf(ia, t) - acharnement(ia, t));
// === ÉTAPES DE LA DÉCISION : chacune ajoute à la précédente ce qu'elle en a lu.

/** Ce que l'entrée du tour donne, résolu : l'acteur, les siens, ceux qu'il combat, la scène, sa doctrine. */
interface Tour {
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
interface Situation extends Tour {
  /** Vision réciproque : ceux qu'il PERÇOIT (LoS + lumière, comme le groupe), l'adversaire avec qui il est Engagé, perçu
   *  ou non (LDB 14 l.79 ; CRB 024 l.31), et celui que la Frénésie lui impose en Ligne de Vue (LDB 21 l.33).
   *  `perceived` absent = aucun gate. */
  heroes: Combatant[];
  /** La menace que laisse le coup qu'un geste sur les siens remplace : la plus haute, puis, les candidats comptés
   *  (`compterLesAppuis`), celle de la cible de la meilleure attaque. */
  menaceEnJeu: number;
}

/** La situation, et ce que l'acteur a en main là où il est. */
interface Arsenal extends Situation {
  /** Action due à une Prière (LDB 40 l.74) : seules les Prières restent candidates (filtre de l'argmax). */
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
   *  l'IA ne recharge que si aucune ne l'est. LDB 62 l.335 ; #4835 */
  armesDeTir: Weapon[];
  armesPretes: Weapon[];
  reloadNeeded: boolean;
  armesAPortee: Weapon[];
}

/** Ce que vaut une structure à portée d'assaut de l'acteur : l'arme qui la frappe d'ici, celle qu'il lui porte à pied, la
 *  pièce qu'il pousse vers elle. */
interface AssautDeStructure {
  cible: Combatant;
  attaque?: Weapon;
  approche?: Weapon;
  poussee: { to: Pt; arme: Weapon } | null;
}

/** L'arsenal, et ceux qu'il atteint d'ici. */
interface Viviers extends Arsenal {
  /** Adversaires au Combat rapproché (au contact). Avec une arme de mêlée, on les frappe plutôt que
   *  de tirer : une arme à distance sans Atout Pistolet ne tire pas en mêlée (LDB Armes l.297-298). */
  adjacentFoes: Combatant[];
  /** Ligne de Vue (LDB 13 l.114) : on ne vise au tir/sort qu'une cible visible. Occupants ignorés
   *  ici (une créature ne BLOQUE pas la vue — elle ne donne qu'un couvert imparfait, géré au jet). */
  shootableHeroes: Combatant[];
  shootPool: Combatant[];
  /** Portée OFFENSIVE de référence (max des portées des sorts offensifs non-soi) → portée préférée du kiting. */
  castRange: number | null;
  /** Tir en étant *Engagé* : IMPOSSIBLE sauf Atout d'arme Pistolet (`LDB 14 l.41`) — veto de RÈGLE, à côté
   *  de la préférence tactique « une arme de mêlée en main et un adversaire adjacent → on frappe ». MÊME
   *  porte que la voie joueur (`firedAttackBlock`, combat/environnement). */
  armesTirables: Weapon[];
  tirPossible: boolean;
  canShoot: boolean;
  /** Structures que l'arme à distance peut viser, chargée ou non (AA 10 l.138) : FACE exposée en vue (on vise
   *  le côté tireur, la case derrière la structure est masquée par son arête), arme qui l'ABÎME
   *  (`structureImmune`, ADE II 08 l.296-300), en portée. Vivier de l'anti-immobilisme, de la recharge et du tir. `LDB 21 l.33` */
  shootableStructures: Combatant[];
  attaquesDeStructure: AssautDeStructure[];
}

/** Les viviers, et où l'acteur peut aller ce tour. */
interface Marche extends Viviers {
  hereKey: string;
  portes: NonNullable<EnemyTurnInput['portes']>;
  /** Les portes magiques qu'il traverserait : celles où il n'est pas déjà. */
  portesOuvertes: NonNullable<EnemyTurnInput['portes']>;
  /** Tout ce que son Mouvement couvre, un effet le retînt-il ou une porte l'emportât-elle. */
  portee: ReadonlyMap<string, number>;
  /** Cases atteignables ce tour (inclut la case de départ à distance 0). Vol (LDB 85 l.433) :
   *  ligne directe, seules les cases d'atterrissage doivent être praticables et libres. */
  reach: ReadonlyMap<string, number>;
  /** Un combattant qui PORTE une arme à distance (ou un sort offensif) se positionne en TIREUR : il vise sa
   *  PORTÉE de tir, pas le contact — même s'il garde une arme de mêlée de secours. La mêlée au contact (cible
   *  adjacente) et le tir en portée restent gérés par `canShoot`/le candidat mêlée direct ; seule l'APPROCHE/REPOSITION
   *  d'un hybride hors de portée vise sa distance de tir. */
  isShooterOrCaster: boolean;
  bestial: boolean;
  placesDesSiens: ReadonlySet<unknown>;
  heroThreatWeapons: { h: Combatant; monture: ReturnType<typeof sourcesDeMonture>; melee?: Weapon; ranged?: Weapon }[];
}

/** Tout ce que l'acteur peut ce tour, but de l'objectif compris. */
interface Moyens extends Marche {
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
interface Choix extends Moyens {
  candidates: Candidate[];
  fpick: Combatant | null;
  /** Le héros permis le plus MENAÇANT visible (cible des buffs offensifs + opposition des Sorts de
   *  Contact). Null si aucun héros visible → bénéfice marginal contre un mannequin neutre (aiSpellValue). */
  refEnemy: Combatant | null;
  evaluationDuGeste: ReturnType<typeof evaluationDe>;
  /** Ce que ses effets font à ses invocations, elles comptées des siens. VDM 10 l.400 */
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

/** Le tour de l'entrée `input`, et ceux qu'il y perçoit. */
function situationDe(input: EnemyTurnInput): Situation {
  const cat = input.catalogue ?? catalogueDuProcessus();
  const { enemy, scene, voile, flying, facing, env: envDeMarche, meleeDeStructure } = input;
  const squad = input.squad ?? [];
  const adversaires = adversairesDe(input);
  const combattants = combattantsDeLaDecision(input);
  const { poids: Weff, retreatBelow } = doctrineDe(pickDoctrine(enemy, squad, input.heroes, cat), cat);
  const tour: Tour = {
    input, cat, enemy, scene, voile, flying, facing, envDeMarche, squad, adversaires, combattants, Weff, retreatBelow, meleeDeStructure,
    resolveTrapping: input.resolveTrapping ?? findTrappingById,
    movement: input.holdsFormation ? 0 : input.movement,
    spells: input.spells ?? [], // absent (tests purs / fixtures sans sort) → aucun candidat de sort
    corps: attackGeomOfList([...combattants], enemy, null),
    los: input.losMemo ?? makeLosMemo(scene, voile, cat),
    memo: input.memoDeLaDecision ?? nouveauMemoDeLaDecision(),
    structuresDeMelee: meleeDeStructure?.cibles ?? input.structures ?? [],
  };
  const heroes = input.perceived ? adversaires.filter((h) => h.pos && (percu(tour, h) || h.id === input.cibleImposee?.id || isEngagedWith(enemy, h, input.catalogue))) : adversaires;
  return { ...tour, heroes, menaceEnJeu: Weff.threat * Math.max(0, ...heroes.map((h) => threatOf(tour, h))) };
}

function arsenalDe(ia: Situation): Arsenal {
  const { input, enemy, scene, cat } = ia;
  const pos = enemy.pos!;
  // Possède-t-il un sort OFFENSIF jouable (data-driven : Projectile ou op de dégât/contrôle hostile) ? Si
  // oui, il LANCE plutôt que de tirer (parité avec l'ancien `offensiveSpell == null` du gate de tir).
  const hasAnyOffensiveSpell = aUnSortOffensif(ia.spells, input.catalogue);
  // #537 : `banRanged` (duel judiciaire, NADJ 06 l.181) ne vise QUE les armes, jamais les sorts offensifs.
  const hasRanged = !hasAnyOffensiveSpell && !input.banRanged && enemy.weapons.some((w) => w.type === 'distance');
  const armesDeTir = hasRanged ? enemy.weapons.filter((w) => w.type === 'distance' && !seLargue(w, cat)) : [];
  const armesPretes = armesDeTir.filter((w) => weaponLoaded(enemy, w));
  return {
    ...ia, pos, hasRanged, armesDeTir, armesPretes,
    priereImposee: prayerForActionBy(enemy) !== null,
    frenzied: isFrenzied(enemy) || !!input.cibleImposee,
    mpt: sceneMetresPerTile(scene),
    mr: meleeReachTiles(enemy.weapons, echelleDe(scene)),
    regard: pointDeVueDe(enemy, pos),
    hasMeleeWeapon: enemy.weapons.some((w) => w.type === 'melee'),
    reloadNeeded: armesDeTir.length > 0 && armesPretes.length === 0,
    armesAPortee: enemy.weapons.filter((w) => w.type === 'distance' && (porteeDeTir(ia.resolveTrapping, enemy, w, cat) ?? 0) > 0),
  };
}

/** La plus longue portée des sorts offensifs que l'acteur lance sur autrui ; `null` : l'un d'eux n'a pas de portée chiffrée. */
function porteeDesSortsOffensifs(ia: Tour): number | null {
  let portee = 0;
  for (const sp of ia.spells) {
    if (sp.pose || sp.shape === 'self' || sp.landProb(null) <= 0 || !spellIsOffensive(sp.data, ia.input.catalogue)) continue;
    if (sp.range == null) return null;
    portee = Math.max(portee, sp.range);
  }
  return portee;
}

/** Les structures que l'acteur attaque, pousse à bout ou rejoint. Au contact d'une structure qu'il abîme, l'assaillant la
 *  frappe, son Action prise il l'attend : il n'en gagne pas une autre. */
function assautsDesStructures(ia: Arsenal): AssautDeStructure[] {
  if (ia.frenzied) return [];
  const { input, enemy, scene, cat, meleeDeStructure } = ia;
  const posteUid = enemy.mannedPoste?.item.uid;
  const combattants = meleeDeStructure?.combattants ?? [];
  const mesures = ia.structuresDeMelee.filter((cible) => cible.pos).map((cible) => {
    const armes = (meleeDeStructure?.profils(cible) ?? enemy.weapons)
      .filter((arme) => arme.type === 'melee' && !structureImmune(arme, cible, cat));
    const armeServie = posteUid ? armes.find((arme) => arme.uid === posteUid) : undefined;
    const auContact = (liste: Weapon[]) => meleeWeaponInRangeList(scene, combattants, enemy, cible, liste, cat);
    const enPortee = (liste: Weapon[]) => (!ia.priereImposee && !input.sansAction ? auContact(liste) : undefined);
    const parLaPiece = armeServie && enPortee([armeServie]);
    const poussee = meleeDeStructure?.poussee;
    const vers = !parLaPiece && armeServie && poussee && input.movement > 0
      ? pousseeVersStructure(scene, enemy, combatGeomOfList(combattants, cible), armeServie, poussee, cat) : null;
    // Sa pièce avant son arme : au contact, le chef frappe avec elle ; hors de portée, il la pousse d'abord. MyEdO/game#7632
    const attaque = parLaPiece ?? (vers ? undefined : enPortee(armes));
    return {
      tenue: !vers && !!auContact(armes),
      assaut: {
        cible, attaque,
        approche: meleeDeStructure?.laisseLaPlace ? undefined : armes.find((arme) => !posteUid || arme.uid !== posteUid),
        poussee: vers && armeServie ? { to: vers.to, arme: armeServie } : null,
      },
    };
  });
  const auContactDeLUne = mesures.some(({ tenue }) => tenue);
  return mesures.map(({ assaut }) => (auContactDeLUne ? { ...assaut, approche: undefined } : assaut));
}

function viviersDe(ia: Arsenal): Viviers {
  const { input, enemy, scene, cat, heroes, frenzied, armesDeTir } = ia;
  const adjacentFoes = heroes.filter((h) => inMelee(ia, h) && !bordQuiSepare(input.combatants ?? heroes, enemy, h, cat)); // EW 19 l.11-15
  const shootableHeroes = heroes.filter((h) => visible(ia, h));
  const shootPool = shootableHeroes.filter((h) => aPorteeDeTir(ia, fpDist(ia, h), h));
  const armesTirables = engage(ia) ? ia.armesPretes.filter((w) => canFireWhileEngaged(w, cat)) : ia.armesPretes;
  const tirPossible = armesTirables.length > 0 && !(adjacentFoes.length > 0 && ia.hasMeleeWeapon);
  const shootableStructures = !frenzied && armesDeTir.length > 0
    ? (input.structures ?? []).filter((st) => st.pos
      && cibleDegagee(scene, ia.regard, st, ia.los.clear, cat)
      && armesDeTir.some((w) => !structureImmune(w, st, cat))
      && aPorteeDeTir(ia, fpDist(ia, st), st))
    : [];
  return {
    ...ia, adjacentFoes, shootableHeroes, shootPool, armesTirables, tirPossible, shootableStructures,
    castRange: porteeDesSortsOffensifs(ia),
    canShoot: !frenzied && tirPossible && shootPool.length > 0,
    attaquesDeStructure: assautsDesStructures(ia),
  };
}

/** Le chemin de l'acteur jusqu'à une case traverse-t-il l'une des `portes` magiques ? */
function cheminEmporte(ia: Viviers, portes: Marche['portesOuvertes']): (k: string) => boolean {
  const chemins = ia.flying ? null : cheminsDepuis(ia.scene, ia.pos, ia.envDeMarche, ia.cat);
  return (k) => {
    const chemin = chemins ? chemins.vers(tileFromKey(k)) ?? [] : trajetDroit(ia.scene, ia.pos, tileFromKey(k));
    return portes.some(({ entree }) => zoneTraversee(entree, ia.enemy, chemin, ia.scene, ia.cat));
  };
}

function marcheDe(ia: Viviers): Marche {
  const { input, enemy, pos, movement } = ia;
  const portee = movement > 0 && input.zonePosee ? input.zonePosee : (ia.flying ? flyReachable : reachable)(ia.scene, pos, movement, ia.envDeMarche, input.catalogue);
  const hereKey = tileKey(pos.x, pos.y, pos.z ?? 0);
  const { deplacementRetenu, portes = [] } = input;
  const portesOuvertes = portes.filter(({ dedans }) => !dedans);
  const emporte = portesOuvertes.length ? cheminEmporte(ia, portesOuvertes) : null;
  return {
    ...ia, hereKey, portee, portes, portesOuvertes,
    reach: deplacementRetenu || emporte ? porteeFiltree(portee, (k) => k === hereKey || (!deplacementRetenu?.(tileFromKey(k)) && !emporte?.(k))) : portee,
    isShooterOrCaster: gardeSaDistance(enemy, ia.spells, input.banRanged, input.catalogue),
    bestial: traitCapability(enemy.traits, 'bestial', ia.cat),
    placesDesSiens: new Set<unknown>(ia.squad.flatMap((c) => c.pos ?? [])),
    heroThreatWeapons: ia.heroes.map((h) => ({
      h, monture: sourcesDeMonture(ia.combattants, h), melee: h.weapons?.find((w) => w.type === 'melee'), ranged: h.weapons?.find((w) => w.type === 'distance'),
    })),
  };
}

/** Les cases atteignables qui rapprochent du but, chacune suivie de l'adversaire le plus proche. */
const marchesVersLeBut = (ia: Marche): Candidate[] => [...ia.reach.keys()].flatMap((k) => {
  const utility = k === ia.hereKey ? null : valeurDuBut(ia, k);
  if (utility === null) return [];
  const to = tileFromKey(k);
  const ecart = (c: Combatant): number => distanceEntre(echelleDe(ia.scene), to, c.pos!);
  const proche = ia.adversaires.filter((c) => c.pos).reduce((a, b) => (ecart(b) < ecart(a) ? b : a));
  return [{ action: { kind: 'deplacement', to, thenTargetId: proche.id, versLeBut: true }, kind: 'deplacement', utility, targetId: proche.id, coord: to }];
});

function moyensDe(arsenal: Arsenal): Moyens {
  const ia = marcheDe(viviersDe(arsenal));
  const { input, enemy, cat } = ia;
  const vaAuBut = !!input.but && ia.adversaires.length > 0 && !ia.frenzied && !isActionLocked(enemy, cat);
  return {
    ...ia,
    tenirLeBut: vaAuBut ? valeurDuBut(ia, ia.hereKey) : null,
    auBut: input.but?.ramasser && !input.sansAction ? { kind: 'ramassage', ...input.but.ramasser } : { kind: 'fin' },
    versLeBut: vaAuBut && !engage(ia) ? marchesVersLeBut(ia) : [],
    hatedCibles: ciblesAPulsion(enemy, cat),
  };
}

function choixDe(ia: Moyens): Choix {
  const { input, enemy, cat } = ia;
  const refEnemy = ia.shootableHeroes.filter((h) => permise(ia, h)).sort((a, b) => threatOf(ia, b) - threatOf(ia, a))[0]
    ?? ia.heroes.find((h) => permise(ia, h)) ?? null;
  const reserveAboutie = ia.spells.some((sp) => sp.focusState === 'ready');
  return {
    ...ia, refEnemy,
    candidates: [], fpick: frenzyPick(ia), evaluationDuGeste: evaluationDe(ia, refEnemy),
    invocations: (input.combatants ?? []).filter((c) => c.summon?.byId === enemy.id && !isOutOfAction(c, cat)),
    focaliseEnPaix: !reserveAboutie && !(ia.adjacentFoes.length > 0 && (ia.hasMeleeWeapon || ia.canShoot)),
    auCamp: [enemy, ...ia.squad],
    tombes: ia.combattants.filter((c) => c.pos && c.id !== enemy.id && !c.outOfRencontre && campOf(c) === campOf(enemy) && isOutOfAction(c, cat)),
    caches: ia.combattants.filter((c) => enemy.engagedWith?.includes(c.id) && effectivelyHostile(enemy, c) && !isOutOfAction(c, cat) && !apercoit(enemy, c, cat, 'adversaire')),
    meleeWeapon: enemy.weapons.find((w) => w.type === 'melee') ?? enemy.weapons[0],
    committingPrep: false, canCast: false, ciblesDUnSort: new Set(),
  };
}

// === GARDES : ce qui décide avant tout scoring.

const sansPersonneAAttaquer = (ia: Tour): boolean => ia.adversaires.length === 0 && ia.structuresDeMelee.length === 0;

/** La capacité sur soi qui sert un acteur sans personne à attaquer. EW 16 l.17-31 ; EW 19 l.13 */
const capaciteAFaireServir = (ia: Tour) => (sansPersonneAAttaquer(ia) ? maxBy(capacitesSurSoi(ia, null), ({ valeur }) => valeur)?.item : undefined);

/** A-t-il un moyen d'agir ? Un sort (offensif OU soutien) compte comme une capacité d'action → un lanceur de pur soutien DOIT
 *  pouvoir agir. Servir une pièce de siège adjacente (`servablePostes`) compte AUSSI (un servant désarmé prend sa pièce),
 *  comme un geste offert (`gestesOfferts`) ou une attaque immédiate. */
const aUnMoyenDAgir = ({ spells, enemy, input }: Tour): boolean => spells.length > 0 || enemy.weapons.length > 0
  || !!input.servablePostes?.length || !!input.gestesOfferts?.length || !!input.attaquesDeZone?.length;

/** Le plus proche de `cibles` par la distance à fermer ; sans route vers aucun, rien à approcher. */
const lePlusProche = (ia: Marche, cibles: readonly Combatant[], parLesPortes?: true) => {
  let closest: { c: Combatant; approche: Approche; reste: number } | null = null;
  for (const c of cibles) {
    const approche = c.pos ? approcheVers(ia, c) : null;
    const reste = approche?.vers(ia.hereKey);
    if (approche && approche.parLesPortes === parLesPortes && reste !== undefined && (!closest || reste < closest.reste)) closest = { c, approche, reste };
  }
  return closest;
};

/** ANTI-IMMOBILISME (combat ENGAGÉ, fidélité LDB 13 l.114) : si la perception ne montre AUCUNE cible
 *  (lumière/Ligne de Vue) mais que des adversaires EXISTENT, l'ennemi avance d'un cran vers le plus
 *  proche NON perçu — il ne tire/lance PAS dessus (pas de vue), il se RAPPROCHE seulement (mouvement
 *  seul), au lieu de passer son tour planté. Au contact, il le frappe à l'aveugle (LDB 14 l.79 ; CRB 024 l.31).
 *  EXCEPTION (AA 10 l.138) : une pièce de siège peut n'avoir QUE la STRUCTURE en vue (défenseurs cachés
 *  derrière le parapet) — elle a alors un vrai coup jouable (brécher la porte, ou recharger pour la brécher),
 *  on ne la fait pas errer.
 *  Un assaillant sans route vers aucun adversaire marche sur la structure la plus proche qu'il abîme en mêlée. */
function chercherUnAdversaire(ia: Moyens): DecisionDeLIA | null {
  if (ia.heroes.length > 0 || ia.shootableStructures.length > 0
    || ia.attaquesDeStructure.some(({ attaque, poussee }) => attaque || poussee)) return null;
  if (ia.tenirLeBut !== null) return forced(ia, ia.auBut);
  const marche = argmax(ia.versLeBut);
  if (marche) return forced(ia, marche.action);
  const auContact = !ia.priereImposee && !ia.input.sansAction && ia.adversaires.find((h) => h.pos && frappableAuContact(ia, h) && meleeLibreContre(ia, h));
  if (auContact) return forced(ia, { kind: 'melee', targetId: auContact.id });
  const closest = lePlusProche(ia, ia.adversaires)
    ?? lePlusProche(ia, ia.attaquesDeStructure.flatMap(({ cible, approche }) => (approche ? [cible] : [])))
    ?? lePlusProche(ia, ia.adversaires, true);
  if (!closest) {
    const servie = capaciteAFaireServir(ia);
    return servie ? { ...forced(ia, servie.action), utilite: ia.Weff.damageDealt * servie.valeur } : forced(ia, { kind: 'fin' });
  }
  const porte = closest.approche.parLesPortes && gesteVersLaPorte(ia, closest.approche, closest.c);
  if (porte) return forced(ia, porte);
  // Un tireur sans vue quitte sa case même sans en trouver une plus proche : la vue s'ouvre ailleurs.
  const seuil = ia.isShooterOrCaster ? Infinity : closest.reste;
  const meilleur = pasVers(ia, closest.c, closest.approche).reduce<{ action: EnemyAction; reste: number } | null>((m, p) => (p.reste < (m?.reste ?? seuil) ? p : m), null);
  return forced(ia, meilleur?.action ?? { kind: 'fin' });
}

/** Verrouillage d'Action data-driven (`restrictsAction`, ex. Brisé LDB 16 l.52) : Mouvement + Action doivent
 *  servir à fuir/se cacher, Engagé compris (son geste passe alors par le Désengagement, LDB 15 l.43-61). AVANT de
 *  fuir, l'IA tente de se RESSAISIR par la Détermination. */
function fuiteImposee(ia: Moyens): DecisionDeLIA | null {
  const verrouille = isActionLocked(ia.enemy, ia.cat);
  if (!verrouille && !ia.input.doitFuir) return null;
  const spend = planProactiveSpend(ia);
  return spend ? forced(ia, spend) : imposer(ia, verrouille ? 'fuite' : 'montureEmportee', fleeMove(ia, true));
}

/** Le repli d'un blessé libre de tout engagement : le Bestial sous la moitié de ses Blessures (LDB 85 l.59), sauf Territorial,
 *  puis celui de la doctrine (`retreatBelow`, latitude de moteur, aucune règle ne la porte), qu'un Bestial et le bouclier d'un
 *  binôme (ZI 13 l.193) n'ont pas. L'État qu'une Action retire passe avant la fuite. LDB 16 l.66, l.84 */
function repliDuBlesse(ia: Moyens): DecisionDeLIA | null {
  const { enemy, cat } = ia;
  if (ia.frenzied || engage(ia)) return null;
  const seuil = !ia.bestial ? ia.retreatBelow : isTerritorial(enemy.traits, cat) ? undefined : 1 / 2;
  if (seuil == null || enemy.wounds.current >= enemy.wounds.max * seuil) return null;
  const aRetirer = !ia.input.sansAction && enemy.conditions.some((e) => entreeDe('etats', e.id, cat)?.recover && pionsQuiBlessent(enemy, e.id, cat) > 0 && !raisonVerrouEtat(e, enemy, cat));
  if (aRetirer || (!ia.bestial && bouclierDuBinome(ia.input.scene, [enemy, ...ia.squad], enemy, cat))) return null;
  return imposer(ia, 'fuite', fleeMove(ia));
}

/** Empoigné, son Action est le Test opposé de Force, ou « Briser » s'il veut sa distance (tireur, lanceur) tant que son
 *  Action n'est pas dépensée (`sansAction` d'un porteur en état d'agir) ; une prise que tient l'un de ses Tentacules se
 *  résout par sa gratuite (`aiCreatureFreeAttacks`) et lui laisse son Action. La mêlée interdite ferme le Test
 *  (`refusDuPrixDeLEmpoignade`). LDB 14 l.161 ; LDB 85 l.405 */
function resoudreLaPrise(ia: Moyens): DecisionDeLIA | null {
  const { input, enemy, cat } = ia;
  const foe = ia.heroes.find((h) => areGrappling(enemy, h) && membreDeLaPrise(enemy, h) !== 'tentacules');
  if (!foe) return null;
  const resolution: 'briser' | 'test' = voieDEmpoignade(enemy, foe, !!input.sansAction && canTakeAction(enemy, cat), ia.isShooterOrCaster, input.catalogue) === 'briser' ? 'briser' : 'test';
  if (resolution === 'test' && conditionGating(enemy, cat).interdit.has('melee')) return null;
  return imposer(ia, 'empoignade', { kind: 'empoignade', targetId: foe.id, resolution });
}

// === CANDIDATS : chaque fonction pousse les siens, à l'échelle de `Weff`.

/** Capacité SUR SOI octroyée par un trait (Métamorphose lycanthrope,
 *  Middenheim p.116). La forme alternative est un buff PERSISTANT : utilité = `valeurDeLaManoeuvre` (le
 *  `transform` mesure le gain de combat réel du clone transformé), à l'unité d'`attackUtility`. Seules les manœuvres que la barre du joueur
 *  offre ouvertes et qui prennent l'Action concourent (`manoeuvresSurSoiOffertes`) ; l'argmax décide vs frapper. Une
 *  gratuite ne remplace aucune Action : la boucle de dépense de `deciderLeTour` la joue. */
function proposerSesCapacites(ia: Choix): void {
  for (const { action, valeur } of capacitesSurSoi(ia, ia.refEnemy)) {
    ia.candidates.push({ action, kind: 'manoeuvreSurSoi', utility: ia.Weff.damageDealt * valeur, appui: 1, targetId: ia.enemy.id, coord: ia.pos });
  }
}

/** Ce que les ops visées de `flow`, celles que garde `garde`, font de mal à `c`. */
const malDuFlow = (ia: Tour, c: Combatant, flow: Flow, garde: (op: GameOp) => boolean = () => true): number =>
  harmOfOps(ia.enemy, c, spellOpsVisees(flow, 'target').filter(garde), ia.cat, ia.input.lieu);

/** Ce que gagne l'ennemi au geste `flow` : ce qu'il en reçoit de `cible`, ou, sur soi, chaque issue à sa chance
 *  (`valeurDeLaManoeuvre`) et ce que ses invocations y gagnent. */
function gainDuGeste(ia: Choix, flow: Flow, cible: Combatant | undefined): number {
  if (cible) return valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: auSeulAuteur(flow) }] }, ia.enemy, [cible], { ...ia.evaluationDuGeste, refEnemy: cible });
  return valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, ia.enemy, [ia.enemy], ia.evaluationDuGeste)
    + tourDesInvocations(ia, cloneSousLesOps(ia.enemy, spellOps(flow, 'caster'), undefined, ia.cat)) - tourDesInvocations(ia, ia.enemy);
}

/** L'utilité du geste `flow` sur les cibles du Sort qui l'offre, son Test à l'ennemi. LDB 49 l.43 */
const utiliteParLeSort = (ia: Choix, flow: Flow, cibles: readonly string[] | undefined): number => ia.adversaires.filter((c) => cibles?.includes(c.id)).reduce((somme, c) => {
  const surElle = (degatsSeuls?: true): number => valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: surLesCiblesDuSort(flow) }] }, ia.enemy, [c], { ...ia.evaluationDuGeste, degatsSeuls });
  const subi = surElle();
  return somme + (subi > 0 ? attackUtility(ia, c, { kind: 'spell', value: subi, blessures: () => surElle(true) }) : 0);
}, 0);

/** Les gestes offerts par ses effets (op `gesteOffert`) : ce que l'adversaire choisi en subit, compté comme un coup, et ce
 *  que l'ennemi y gagne. Celui qui lui prend l'Action sans gain mesuré ne se joue que faute de mieux. MSRC 04 l.211 ; VDM 05 l.397 */
function proposerLesGestesOfferts(ia: Choix): void {
  for (const { gesteId, cibleId, zone } of ia.input.gestesOfferts ?? []) {
    if (zone && !zone.couverts.length) continue;
    const { flow, cout, cibles } = garanti(gestesDesEffets(ia.enemy).find((g) => g.id === gesteId), gesteId, 'geste offert à l’ennemi').effet.gesteOffert;
    const cible = cibleId === undefined ? undefined : ia.adversaires.find((c) => c.id === cibleId);
    if (cibleId !== undefined && !cible) continue;
    const mal = cible ? malDuFlow(ia, cible, flow) : 0;
    const parLaZone = zone ? ia.adversaires.filter((c) => zone.couverts.includes(c.id)).reduce((somme, c) =>
      somme + attackUtility(ia, c, { kind: 'spell', value: Math.max(1, zone.flow ? malDuFlow(ia, c, zone.flow) : 0), blessures: () => (zone.flow ? malDuFlow(ia, c, zone.flow, opIsDamage) : 0) }), 0) : 0;
    const v = gainDuGeste(ia, flow, cible) + parLaZone + utiliteParLeSort(ia, flow, cibles)
      + (cible && mal > 0 ? attackUtility(ia, cible, { kind: 'spell', value: mal, blessures: () => malDuFlow(ia, cible, flow, opIsDamage) }) : 0);
    if (v > 0) ia.candidates.push({ action: { kind: 'gesteOffert', gesteId, ...(cible ? { cibleId: cible.id } : {}) }, kind: 'gesteOffert', utility: v, targetId: (cible ?? ia.enemy).id, coord: ia.pos });
    else if (v === 0 && !cible && !cout) ia.fauteDeMieux ??= { kind: 'gesteOffert', gesteId };
  }
}

/** Les attaques immédiates (`attaquesDeZone`) : leur valeur sur ceux qu'elles atteignent d'ici, et, `surLeTrajet`, la
 *  meilleure place où se poser au-delà d'un adversaire. SWC 06 l.83 */
function proposerLesAttaquesDeZone(ia: Choix): void {
  if (ia.frenzied || ia.input.sansAction) return;
  for (const { id, def, indice, cibles } of ia.input.attaquesDeZone ?? []) {
    const valeurSur = (atteints: readonly Combatant[], degatsSeuls?: true): number => (atteints.length
      ? valeurDeLaManoeuvre(def, ia.enemy, atteints, { ...ia.evaluationDuGeste, degatsSeuls, indice }) : 0);
    const utiliteSur = (valeur: number, atteints: readonly Combatant[]): number => utiliteSurTous(ia, atteints.filter((c) => ia.heroes.includes(c)), valeur, (c) => valeurSur([c], true));
    const ici = valeurSur(cibles());
    if (ici > 0) ia.candidates.push({ action: { kind: 'attaqueDeZone', attaqueId: id }, kind: 'attaqueDeZone', utility: utiliteSur(ici, cibles()), targetId: '', coord: ia.pos });
    if (def.ciblage !== 'surLeTrajet') continue;
    let meilleure: { to: Pt; valeur: number; pas: number } | undefined;
    for (const [k, pas] of ia.reach) {
      const to = tileFromKey(k);
      if (k === ia.hereKey || !ia.shootableHeroes.some((h) => chebyshev(h.pos!, to) <= CASES_AU_DELA_DU_SURVOL)) continue;
      const valeur = valeurSur(cibles(to));
      if (valeur > ici && (!meilleure || valeur > meilleure.valeur || (valeur === meilleure.valeur && pas < meilleure.pas))) meilleure = { to, valeur, pas };
    }
    if (meilleure) ia.candidates.push({ action: { kind: 'survol', to: meilleure.to }, kind: 'survol', utility: utiliteSur(meilleure.valeur, cibles(meilleure.to)), targetId: '', coord: meilleure.to });
  }
}

/** Les meilleurs lancers de chaque sort, et sa Focalisation (LDB 46 l.128-132) : l'utilité de son meilleur lancer au NI 0,
 *  répartie sur ses Rounds et celui de l'incantation, escomptée par la survie du lanceur (danger entrant contre Blessures). */
function proposerLesSorts(ia: Choix): void {
  if (ia.frenzied) return;
  for (const sp of ia.spells) {
    const placements = placementsDe(ia, sp);
    const lancers = meilleursLancers(placements, sp.landProb);
    const offensif = spellIsOffensive(sp.data, ia.cat);
    ia.candidates.push(...lancers);
    if (lancers.length && offensif && !sp.pose) {
      ia.canCast = true;
      for (const p of placements) if (p.targetId && p.chance(sp.landProb) > 0) ia.ciblesDUnSort.add(p.targetId);
    }
    if (!focalisable(sp) || !ia.focaliseEnPaix) continue;
    const focalises = meilleursLancers(placements, sp.focusState.landProbNI0).filter((c) => c.utility > 0);
    if (!focalises.length) continue;
    const survie = Math.max(0.1, Math.min(1, 1 - dangerAt(ia, ia.pos, true) / Math.max(1, ia.enemy.wounds.current)));
    const part = survie / (sp.focusState.rounds + 1);
    ia.candidates.push(...focalises.map(({ utility, appui = 0 }): Candidate => ({ action: { kind: 'focalisation', spell: sp.id }, kind: 'focalisation', utility: utility * part, appui: appui * part, targetId: '', coord: null })));
    ia.committingPrep ||= offensif;
  }
}

/** Aucune arme de tir tenue prête, une cible en vue ou à portée (héros ou structure), sans mêlée justifiée ; utilité
 *  neutre, préférée faute de tir ou de mêlée meilleurs. LDB 62 l.335 ; CRB 086 l.296 ; LDB 21 l.33 */
function proposerLaRecharge(ia: Choix): void {
  if (ia.frenzied || !ia.reloadNeeded || (ia.shootPool.length === 0 && ia.shootableStructures.length === 0) || (ia.adjacentFoes.length > 0 && ia.hasMeleeWeapon)) return;
  ia.candidates.push({ action: { kind: 'rechargement' }, kind: 'rechargement', utility: 0, targetId: '', coord: null });
  ia.committingPrep = true; // un tireur recharge sur place plutôt que de foncer en mêlée
}

/** Un candidat par arme prête et par cible de `cibles` à sa portée : l'argmax départage les mains (LDB 14 l.78). */
function proposerLesTirs(ia: Choix, cibles: readonly Combatant[]): void {
  for (const w of ia.armesTirables) for (const t of cibles) {
    if (structureImmune(w, t, ia.cat) || !aPorteeDe(ia, w, t) || ia.input.attaqueRefusee?.(w, t)) continue;
    ia.candidates.push({ action: { kind: 'tir', targetId: t.id, ...(w.uid ? { weaponUid: w.uid } : {}) }, kind: 'tir', utility: attackUtility(ia, t, { kind: 'distance', weapon: w, dist: fpDist(ia, t) }), targetId: t.id, coord: t.pos ?? null });
  }
}

/** Mêlée et approche, sur un vivier hate-restreint (LDB 21). Aucun gate `!canCast && !canShoot` : un lanceur/tireur peut
 *  AUSSI frapper au contact (acculé). Le biais `TIER` (cast < shoot < melee < move) garantit qu'un coup jouable
 *  prime à utilité comparable. L'APPROCHE, des cibles non attaquables ce tour, est suspendue en PRÉPARATION. */
function proposerLaMelee(ia: Choix): void {
  const permises = (pool: Combatant[]): Combatant[] => pool.filter((t) => permise(ia, t));
  const heldInMelee = ia.hasRanged && ia.adjacentFoes.length > 0;
  const here = permises(heldInMelee ? ia.adjacentFoes : ia.heroes.filter((h) => meleeReachableNow(ia, h)));
  const vivier = restrict(ia, ia.fpick ? [ia.fpick] : here.some((h) => !acharnement(ia, h)) ? here : permises(ia.heroes));
  for (const t of vivier) {
    if (ia.hasMeleeWeapon && ia.meleeWeapon && frappableAuContact(ia, t) && meleeLibreContre(ia, t)) {
      // Cible déjà au contact → frappe (position déjà acquise, pas de bonus de déplacement).
      ia.candidates.push({ action: { kind: 'melee', targetId: t.id }, kind: 'melee', utility: attackUtility(ia, t, { kind: 'melee', weapon: ia.meleeWeapon }), targetId: t.id, coord: t.pos ?? null });
    } else if (!ia.committingPrep && !attackableNow(ia, t)) {
      ia.candidates.push(...approcheDe(ia, t, targetUtility(ia, t)));
    }
  }
}

/** AA 10 l.94-98, l.138 ; ADE II 08 l.249, l.258, l.292, l.296-300. */
function proposerLesAssauts(ia: Choix): void {
  for (const { cible, attaque, approche, poussee } of ia.attaquesDeStructure) {
    const targetId = cible.id;
    if (attaque) {
      ia.candidates.push({
        action: { kind: 'melee', targetId, ...(attaque.uid ? { weaponUid: attaque.uid } : {}) },
        kind: 'melee', utility: attackUtility(ia, cible, { kind: 'melee', weapon: attaque }), targetId, coord: cible.pos!,
      });
    } else if (poussee && !ia.committingPrep) {
      ia.candidates.push({
        action: { kind: 'poussee', targetId, to: poussee.to },
        kind: 'poussee', utility: attackUtility(ia, cible, { kind: 'melee', weapon: poussee.arme }),
        targetId, coord: poussee.to,
      });
    } else if (approche && !ia.committingPrep) {
      ia.candidates.push(...approcheDe(ia, cible, attackUtility(ia, cible, { kind: 'melee', weapon: approche })));
    }
  }
}

/** LDB 10 l.767-773 : la 2ᵉ frappe espérée (touche de la 1ʳᵉ × meilleure cible de la secondaire) moins le coût du
 *  −10 aux défenses, poids d'ingénierie. */
function proposerLesDeuxArmes(ia: Choix): void {
  const paire = ia.input.paireDesDeuxArmes;
  if (!paire) return;
  const { principale, secondaire } = paire;
  const ciblesSecondaire = secondaire.type === 'distance'
    ? ia.shootPool.filter((t) => aPorteeDe(ia, secondaire, t))
    : ia.heroes.filter((h) => frappableAuContact(ia, h));
  if (!principale.uid || !ciblesSecondaire.length) return;
  const tirDe = (w: Weapon, t: Combatant) => (w.type === 'distance' ? { dist: fpDist(ia, t) } : undefined);
  const seconde = Math.max(...ciblesSecondaire.map((t) => ia.Weff.damageDealt * degatsDeLaFrappe(ia, ia.enemy, t, secondaire, tirDe(secondaire, t), ia.cat, true)));
  const coutDefensif = dangerAt(ia, ia.pos) * 0.1;
  for (const c of [...ia.candidates]) {
    if (c.action.kind !== 'tir' && c.action.kind !== 'melee') continue;
    if ((c.action.weaponUid ?? (c.action.kind === 'melee' ? ia.meleeWeapon?.uid : undefined)) !== principale.uid) continue;
    const cible = [...ia.heroes, ...ia.structuresDeMelee].find((t) => t.id === c.targetId);
    if (!cible) continue;
    const touche = finite(hitProbability(ia.enemy, cible, principale, optionsDeLaFrappe(ia, ia.enemy, cible, tirDe(principale, cible), ia.cat), ia.cat), 0);
    ia.candidates.push({ ...c, action: { ...c.action, deuxArmes: true }, utility: c.utility + touche * seconde - coutDefensif });
  }
}

/** REPOSITION (kiting/repli) : un lanceur/tireur se replace pour une MEILLEURE ligne de tir, un couvert, ou pour fuir le
 *  danger (LDB 15-Dépl), seulement à amélioration STRICTE sur rester en place : `positionValue` mêle de l'absolu (portée
 *  préférée, flanc) et du delta (couvert, déjà relatif à `pos`) ; le DELTA `to − pos` annule l'absolu commun → 0 en scène
 *  neutre.
 *  GARDE « un coup jouable prime » (plan §6) : elle ne fait FEU sur RIEN ce tour. Son utilité est une échelle de POSITION
 *  (couvert/danger), incommensurable avec l'échelle Blessures d'une attaque ; le seul biais `TIER` ne suffit pas (il ne
 *  départage qu'à utilité ÉGALE). Elle attend donc qu'aucune attaque jouable d'utilité > 0 n'existe : un Carreau à 29 %
 *  vaut mieux qu'un repli pour un cran de couvert. */
function proposerLaReposition(ia: Choix): void {
  const { refEnemy } = ia;
  const hasPlayableAttack = ia.candidates.some(
    (c) => (c.kind === 'incantation' || c.kind === 'incantationDeZone' || c.kind === 'attaqueDeZone' || c.kind === 'tir' || c.kind === 'melee') && c.utility > 0,
  );
  if ((!ia.canCast && !ia.canShoot) || ia.committingPrep || ia.frenzied || hasPlayableAttack || !refEnemy) return;
  const posHere = positionValue(ia, ia.pos, refEnemy);
  for (const k of ia.reach.keys()) {
    if (k === ia.hereKey) continue;
    const to = tileFromKey(k);
    const gain = positionValue(ia, to, refEnemy) - posHere;
    if (gain > 0) ia.candidates.push({ action: { kind: 'deplacement', to, thenTargetId: refEnemy.id }, kind: 'deplacement', utility: gain, targetId: refEnemy.id, coord: to });
  }
}

/** SERVIR UNE PIÈCE DE SIÈGE (MDG 12) : un combattant adjacent à un emplacement/coque portant un poste NON
 *  servi peut en devenir le chef (l'arme de siège lui est octroyée ; Action gratuite, LDB 13 l.106, puis l'IA re-décide).
 *  Utilité NEUTRE (0) : c'est une PRÉPARATION (comme Recharger), choisie SEULEMENT faute d'attaque/approche jouable ce
 *  tour. Un frénétique ne sert pas (LDB 21 l.33). */
function proposerLesPostes(ia: Choix): void {
  if (ia.frenzied) return;
  for (const sp of ia.input.servablePostes ?? [])
    ia.candidates.push({ action: { kind: 'servirLePoste', hullId: sp.hullId, posteUid: sp.posteUid }, kind: 'servirLePoste', utility: 0, targetId: sp.hullId, coord: null });
}

/** Le but de l'objectif : y ramasser, le tenir en agissant sur place, ou y marcher. */
function proposerLeBut(ia: Choix): void {
  if (ia.tenirLeBut !== null && ia.auBut.kind === 'ramassage') {
    ia.candidates.push({ action: ia.auBut, kind: 'ramassage', utility: ia.tenirLeBut, targetId: '', coord: null });
  } else if (ia.tenirLeBut !== null) {
    for (const c of ia.candidates) if (!QUITTENT_LA_CASE.has(c.kind)) c.utility += ia.tenirLeBut;
    ia.candidates.push({ action: { kind: 'fin' }, kind: 'tenir', utility: ia.tenirLeBut, targetId: '', coord: null });
  }
  ia.candidates.push(...ia.versLeBut);
}

/** Compte à chaque candidat sur les siens (`appui`) la menace de la cible de la meilleure attaque de `permis`. */
function compterLesAppuis(ia: Choix, permis: readonly Candidate[]): void {
  const visee = argmax(permis.filter((c) => !c.appui && ia.adversaires.some((h) => h.id === c.targetId)))?.targetId;
  const attaque = ia.adversaires.find((h) => h.id === visee);
  if (attaque) ia.menaceEnJeu = ia.Weff.threat * threatOf(ia, attaque);
  for (const c of ia.candidates) c.utility += (c.appui ?? 0) * ia.menaceEnJeu;
}

/** Le meilleur candidat que les refus du tour laissent jouable (utilité pondérée + départage déterministe) ; faute d'aucun,
 *  l'effet qu'il porte, sinon la défensive. */
function choisir(ia: Choix): DecisionDeLIA {
  const { input, enemy, frenzied, priereImposee } = ia;
  const jouables = ia.candidates.filter((c) => !((c.kind === 'melee' || c.kind === 'tir') && input.attaqueRetenue?.(c.targetId))
    && !input.cibleInterdite?.(c.targetId)
    && (!input.sansAction || SANS_L_ACTION.has(c.kind)) && (!input.incantationSeule || c.kind === 'incantation' || c.kind === 'incantationDeZone'));
  const permis = priereImposee ? jouables.filter((c) => permisSousPriereImposee(c.action, ia.spells, hasAutoClimb(enemy.traits, input.catalogue))) : jouables;
  compterLesAppuis(ia, permis);
  tracerLeClassement(ia.candidates);
  const meilleur = argmax(permis);
  // Un geste offert gratuit, ou d'un Mouvement que l'action retenue ne prend pas, ne remplace rien : il se joue avant elle.
  const enPlus = argmax(permis.filter(({ action }) => {
    if (action.kind !== 'gesteOffert') return false;
    const cout = gestesDesEffets(enemy).find((g) => g.id === action.gesteId)?.effet.gesteOffert.cout;
    return cout === 'gratuit' || (cout === 'mouvement' && !!meilleur && !DU_MOUVEMENT.has(meilleur.kind));
  }));
  const chosen = enPlus ?? meilleur;
  if (chosen) return { ...noter(ia, chosen.action, chosen.utility), ...(frenzied ? { imposee: isFrenzied(enemy) ? 'frenesie' : 'cibleImposee' } : {}) };
  const repli: EnemyAction | undefined = priereImposee || input.sansAction ? undefined : ia.fauteDeMieux ?? (input.defensiveOuverte && !frenzied ? { kind: 'defensive' } : undefined);
  return noter(ia, repli ?? { kind: 'fin' }, 0);
}

/** Les gardes RAW et de psychologie, puis le moteur Utility : des candidats par cible et par case, scorés à l'échelle des
 *  Blessures (`Weff`, choisis par la doctrine, qui ne touche aucune garde), et leur argmax. */
function decider(input: EnemyTurnInput): DecisionDeLIA {
  const situation = situationDe(input);
  const { enemy, cat, combattants } = situation;
  if (sansPersonneAAttaquer(situation) && !capaciteAFaireServir(situation)) return forced(situation, { kind: 'fin' });
  if (!canTakeAction(enemy, cat) && effectiveMovement(enemy, cat) === 0) return forced(situation, { kind: 'fin' }); // LDB 16 l.135
  const arsenal = arsenalDe(situation);
  if (!isFrenzied(enemy) && !arsenal.priereImposee && canTakeAction(enemy, cat) && coqueQuiSePerd([...combattants], enemy, cat)) return imposer(arsenal, 'incendie', { kind: 'eteindreLaCoque' });
  if (!aUnMoyenDAgir(arsenal)) return forced(arsenal, { kind: 'fin' });
  const moyens = moyensDe(arsenal);
  const forcee = chercherUnAdversaire(moyens) ?? fuiteImposee(moyens) ?? repliDuBlesse(moyens) ?? resoudreLaPrise(moyens);
  if (forcee) return forcee;

  const ia = choixDe(moyens);
  proposerSesCapacites(ia);
  proposerLesGestesOfferts(ia);
  proposerLesAttaquesDeZone(ia);
  proposerLesSorts(ia);
  proposerLaRecharge(ia);
  if (ia.canShoot) proposerLesTirs(ia, restrict(ia, ia.fpick ? [ia.fpick].filter((h) => ia.shootPool.includes(h)) : ia.shootPool));
  proposerLaMelee(ia);
  if (ia.tirPossible) proposerLesTirs(ia, ia.shootableStructures);
  proposerLesAssauts(ia);
  proposerLesDeuxArmes(ia);
  proposerLaReposition(ia);
  proposerLesPostes(ia);
  proposerLeBut(ia);
  return choisir(ia);
}
