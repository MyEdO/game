/**
 * Combat de masse / Puissance de Bataille — orchestration (ADE II 8, l.13-321).
 *
 * Couche STATE au-dessus du moteur PUR `engine/massBattle` : conduit la boucle de bataille.
 *
 *   PRÉ-BATAILLE (l.79-110) : jusqu'à 3 Activités (Discours l.71, Planification, Infiltration,
 *     Rassembler des forces, Repérage, Sabotage) dont l'issue alimente la Puissance de départ et les
 *     modificateurs permanents (`modificateurAllie`) AVANT le premier Round.
 *   ROUND DE BATAILLE (l.114-124) : (1) composition d'une SITUATION (un SOUS-ENSEMBLE de Scènes du
 *     moment : tirage/authorées + Scènes IMPOSÉES par l'ennemi — menaces l.219 et enchaînements) ; (2)
 *     Scènes cinématiques MULTI-PJ (l.116-118) résolues en SOUTIEN (LDB 12) ; (3) Test spectaculaire de
 *     Puissance NON opposé (l.120) ; (4) Rassemblement (l.122) entre Rounds.
 *
 * Chaque Test des PJ est une étape de la cascade (`ouvrirLEtape`), de groupe quand plusieurs PJ y participent. Les
 * Activités de préparation et les Scènes sont des `ActivityDef` (contextes 'bataille'/'bataille-round')
 * d'`activities.json`, dont l'issue (bandes `issues` + `battle`) est appliquée à l'ARMÉE par l'applier du genre de
 * l'étape (`TABLES`). Le Test spectaculaire NON opposé est un jet d'ARMÉE (sans Chance/Résilience personnelles)
 * résolu directement.
 * Une Scène `combat`/`threat` réutilise le combat tactique existant (`lancerLeCombat`).
 */
import { avecSigne } from '../lib/avecSigne';
import {
  entreeDeCompte,
  entreeDeJalon,
  entreeDeRefus,
  type DetailDeDonnee,
  type EffetDeBataille,
  type EntreeDuJournal,
  type FermetureDuJet,
  type RaisonDuRefus,
  entreeDeDonnee,
} from '../engine/journal';
import type { IssueDuGroupe } from '../engine/combat';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Flow } from '../engine/flowCore';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type ModLine } from '../engine/types';
import { ecrireActeur } from './monde/combatants';
import { isOutOfAction } from '../engine/conditions';
import { maxBy } from '../engine/pick';
import { compteursDeRencontreRemis } from '../engine/persistence';
import { meilleurTestDe, peutTenter, testValue, type TestDesigne } from '../engine/skills';
import { isStructure } from '../engine/structures';
import {
  choiceStep,
  coutureStep,
  dieStep,
  idDansLaSequence,
  libelleDuTeste,
  monoStep,
  openSequence,
  ouvrirLEtape,
  participantsDuJet,
  rollStep,
  stepDetail,
  tableStep,
} from './rollSeam';
import {
  oppositionDeLEtape,
  type TableStepDef,
} from './cascade';
import { issueDeLEtape } from './combat/triggeredTest';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeRoll, CascadeSecondRead, CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/etape';
import type { OpposedFreeze } from './pendings/gels';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { inanimateCombatant } from '../engine/inanimate';
import { applyOps } from '../engine/ops';
import { bonus, effectiveChar, blessuresPosees } from '../engine/characteristics';
import { catalogueDu } from '../engine/catalogueDu';
import { campOf, type Equipe } from '../engine/relations';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import { jouerLesClotures } from './effets/suites';
import { emitCombatEvent } from './combatEvents';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Applique } from '../engine/faits';
import {
  hydrateTR,
  isAstoundingSuccess,
  estJete,
  cibleMesuree,
} from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import {
  activityById, activitiesFor, activityModLines, testsDeLActivite, voiesCombinees, matchBattleOutcomes, battleOutcomeAmount, campDeLIssue,
  type ActivityDef, type BattleResolution, type BattleOutcome,
  type BattleMeasure, type BattleTestModPool,
} from '../engine/activities';
import { depenserDesActivites } from './opsDIntermede';
import {
  estUneSceneDeCombat, gapDifficulty, mightReduction, rallyHealAmount, battleOutcome, isDestroyed,
  battleHazard, deDAleaDeBataille, clampMight, initHoldState, resolveHoldRound, holdEnemyBonus,
  scenesSansRencontre, type HazardRow, type IssueDeLaBataille, type HoldState, type BattleHold, type MassBattleSpec,
} from '../engine/massBattle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { StakeRef } from '../data';
import { aleaQuiPese, rangeeDeLAlea, type AleaQuiPese } from './aleaDeBataille';
import { refusDActivite } from './verdictsDInterlude/revenus';
import { type EtatDInterlude } from './verdictsDInterlude/etat';
import { refuseSi } from './verrousDeFiche';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import { nomDe } from '../engine/nom';

/** Une armée engagée dans la Puissance de Bataille, modélisée comme un COMBATTANT INANIMÉ à Blessures
 *  (même patron que les structures de siège `structureCombatant`) : `combatant.wounds.current` = Puissance
 *  courante (0-100, recalculée chaque Round, l.19), `combatant.wounds.max` = Puissance de DÉPART (plafond
 *  des gains d'une Scène, l.135). Les deltas de Puissance sont de purs `GameOp` (`heal`/`wounds`) exécutés
 *  par `applyOps` — le plafond « pas au-dessus du départ » est celui, NATUREL, de `heal` à `wounds.max`. */
export interface MassBattleArmy {
  label: string;
  /** Combattant inanimé porteur de la Puissance (Blessures courantes/max). */
  combatant: Combatant;
}

/** Puissance COURANTE d'une armée (= Blessures restantes du Combattant, 0-100). */
export function armyMight(a: MassBattleArmy): number {
  return a.combatant.wounds.current;
}

/** Puissance de DÉPART d'une armée (= Blessures max du Combattant) — plafond des gains d'une Scène (l.135). */
export function armyStartMight(a: MassBattleArmy): number {
  return a.combatant.wounds.max;
}

/** Construit le Combattant inanimé d'une armée depuis sa Puissance de départ (`wounds.current = wounds.max
 *  = startMight`). `inert:true` : la perte de Blessures ne déclenche AUCUNE conséquence de créature. */
function makeArmy(name: string, startMight: number, cat: Catalogue): MassBattleArmy {
  const m = clampMight(startMight);
  return {
    label: name,
    combatant: inanimateCombatant({ id: `army-${name}`, label: name, refId: 'mass-army', bodyShape: 'army', hull: { e: 0, woundsB: m }, inert: true }, cat),
  };
}

/** Clone une armée en appliquant un delta de Puissance COURANTE par `GameOp` (langue unique des effets) :
 *  gain → `heal` (plafonné NATURELLEMENT à `wounds.max` = départ, l.135) ; perte → `wounds` (mitigation nulle
 *  — E:0 → soustraction exacte, plancher 0). Pur : ne mute pas l'entrée. */
function armyWithMightDelta(a: MassBattleArmy, delta: number, idNeuf: FabriqueDId, cat: Catalogue): MassBattleArmy {
  if (delta === 0) return a;
  const combatant = cloneArmyCombatant(a.combatant);
  applyOps(combatant, [delta > 0 ? { op: 'heal', amount: delta } : { op: 'wounds', amount: -delta }], { idNeuf, auteurId: null, catalogue: cat });
  return { ...a, combatant };
}

/** Clone une armée en ajustant sa Puissance de DÉPART (`wounds.max`) du delta — Sabotage/Rassembler des
 *  forces (l.96/106 : renfort/affaiblissement AVANT la bataille). La Puissance courante suit le même delta,
 *  bornée [0, nouveau max]. Pur. */
function armyWithStartMightDelta(a: MassBattleArmy, delta: number, cat: Catalogue): MassBattleArmy {
  if (delta === 0) return a;
  const { wounds } = a.combatant;
  const newMax = clampMight(wounds.max + delta);
  return armeeA(a, newMax, Math.max(0, wounds.current + delta), cat);
}

/** L'armée `a` à la Puissance de départ `depart`, la courante bornée à elle. PUR. */
const armeeA = (a: MassBattleArmy, depart: number, courante: number, cat: Catalogue): MassBattleArmy =>
  ({ ...a, combatant: { ...a.combatant, wounds: blessuresPosees(a.combatant, depart, Math.min(depart, courante), cat) } });

/** Clone profond (suffisant) du Combattant-armée pour muter les Blessures hors de l'état Zustand. */
function cloneArmyCombatant(c: Combatant): Combatant {
  return { ...c, wounds: { ...c.wounds } };
}

/** Scène de COMBAT en cours (Charge/Pluie de flèches/Duel/Intrus…) : touches et PJ frappeurs suivis
 *  EN DIRECT par `massBattleTrackHit` durant la mêlée (l.139/145 ; intervention en Duel l.225). */
export interface MassBattleCombatScene {
  sceneId: string;
  /** Total des touches portées à l'ennemi par les PJ (−1/touche, l.139). */
  hits: number;
  /** Ids des PJ ayant porté au moins une touche (≥ 2 ⇒ intervention en Duel, l.225). */
  hitters: string[];
}

/** Le Test de Puissance d'une armée au Test spectaculaire d'un Round : sa `puissance` et le `bonus` du Test, le dé, ses
 *  DR, sa réussite, et la Puissance qu'il ôte à l'adversaire. ADE II 08 l.120 */
export interface ChocDUneArmee { puissance: number; bonus: number; jet: number; dr: number; reussi: boolean; ote: number }

/** Ce que rend une bataille finie : son issue, la Puissance de départ et finale de chaque armée, si le général ennemi y est
 *  tombé, et si l'armée alliée vaincue a tenu. ADE II 08 l.19, l.124, l.208, l.225 */
export interface BatailleRendue { issue: IssueDeLaBataille; puissances: Readonly<Record<Equipe, { depart: number; finale: number }>>; generalAbattu: boolean; aTenu: boolean }

/** La suite d'une bataille ouverte par une rencontre du tour (clôture `suivreLaBataille`) : la scène `retour` que le groupe y
 *  retrouve, absente s'il ne l'a pas quittée, et ce que son issue lit du monde d'avant elle (`avantLaRencontre`,
 *  `noyau/tourDeCampagne/bataille.ts`). MyEdO/game#7672 */
export interface SuiteDeBataille {
  retour?: string;
  morts: readonly string[];
  valeurs: readonly number[];
  debout: readonly number[];
  idsDebout: readonly (readonly string[])[];
  chefs: readonly (readonly string[])[];
}

/** Ce que l'état de chaque armée ajoute à tous ses Tests de Puissance de la bataille. ADE II 08 l.55-56 */
export type LignesDesArmees = Readonly<Record<Equipe, readonly ModLine[]>>;

/** État runtime d'une bataille de masse. */
export interface MassBattleState {
  allie: MassBattleArmy;
  ennemi: MassBattleArmy;
  /** Rounds de bataille prévus (escarmouche = 1, siège ≥ 5, l.124). */
  plannedRounds: number;
  /** Round de bataille courant (1-based). */
  round: number;
  /** 'prep' = pré-bataille (Activités de préparation, via l'interlude) ; 'round' = Round actif ;
   *  'over' = terminée. */
  phase: 'prep' | 'round' | 'over';
  /** Description narrative de la configuration du terrain du Round (l.126). */
  terrain?: string;
  /** Modificateur PERMANENT au Test de Puissance allié (Planification +10/+20, l.81). */
  modificateurAllie: number;
  /** Bonus au Test de Puissance allié du PREMIER Round seul (Discours inspirant réussi, l.71). */
  firstRoundBonus: number;
  // ── Activités de bataille pré-combat (l.79-110) ──
  /** Ids des Activités de préparation déjà réalisées — set ANTI-RÉPÉTITION seul (« Les Activités ratées ne
   *  peuvent être réessayées », l.67). Le BUDGET des 3 Activités est celui, UNIQUE, de l'interlude
   *  (`interlude.perHero[id].left`, LDB 23 l.5 / ADE II 8 l.65). */
  activitiesDone: string[];
  /** Planification réussie (prérequis de l'Infiltration). */
  planned?: boolean;
  /** Repérage réussi (prérequis du Sabotage) — révèle aussi la Puissance ennemie (l.100). */
  scouted?: boolean;
  /** Bonus cumulé au Test de Planification (Repérage/Infiltration, l.75/100). */
  planningBonus: number;
  // ── Round courant ──
  /** Le facteur environnemental qui pèse. ADE II 08 l.309-322 */
  hazard?: AleaQuiPese;
  /** Catalogue des Scènes disponibles (pioche des situations). */
  pool: string[];
  /** Situations AUTHORÉES par Round (l.128) : `situations[round-1]` sinon la dernière ; à défaut, tirage. */
  situations?: string[][];
  /** Taille du tirage par défaut d'une situation (si non authorée). */
  situationSize: number;
  /** Scènes PRÉSENTÉES ce Round (la SITUATION du moment, l.114-116) — PAS tout le catalogue. */
  situation: string[];
  /** Scènes IMPOSÉES au Round suivant (enchaînements l.169/175/208/217/225). */
  imposed: string[];
  /** Scènes MENACE actives non vaincues (Intrus l.219) : pénalisent les Tests des autres Scènes. */
  activeThreats: string[];
  /** Scènes résolues CE Round (une résolution par Scène). */
  resolvedScenes: string[];
  /** PJ ayant agi CE Round : tout PJ engagé dans une Scène résolue (l.116-118). */
  actedHeroes: string[];
  /** AFFECTATION explicite de PJ à une action CE Round — clé = id d'action (Scène OU Activité), valeur =
   *  liste ordonnée des ids de PJ postés. */
  assignment: Record<string, string[]>;
  /** PJ ayant tenté le Rassemblement CE Round (l.122). */
  ralliedHeroes: string[];
  /** Post-clash : en attente du Rassemblement, puis du Round suivant ou de l'issue. */
  awaitingNext?: boolean;
  /** Le Test spectaculaire joué CE Round, gardé jusqu'au suivant. ADE II 08 l.120 */
  choc?: Readonly<Record<'allie' | 'ennemi', ChocDUneArmee>>;
  /** Issue finale (phase 'over'). */
  outcome?: IssueDeLaBataille;
  /** L'armée alliée vaincue a tenu : elle est détruite. ADE II 08 l.124 */
  aTenu?: true;
  /** Scène de combat tactique en attente de reprise (lancerLeCombat). */
  combatScene?: MassBattleCombatScene;
  /** Rencontres de la scène à démarrer pour les Scènes de COMBAT/MENACE (par id de Scène). */
  sceneEncounters?: MassBattleSpec['sceneEncounters'];
  /** Ce que la fin de la bataille fait suivre ; elle ne se quitte alors qu'à son issue. */
  suite?: SuiteDeBataille;
  /** Ce que l'état de chaque armée ajoute à ses Tests de Puissance. ADE II 08 l.55-56 */
  lignes?: LignesDesArmees;
  /** Le général ennemi est tombé. ADE II 08 l.208, l.225 */
  generalAbattu?: true;
  /** État PERSISTANT par Scène entre Rounds (générique) — ex. Point de rupture d'une « Tenez votre
   *  position » (`HoldState`, l.161). Clé = id de Scène. */
  sceneState: Record<string, HoldState>;
}

// ── Catalogues data-driven des Activités/Scènes de bataille (`activities.json`) ────────────────────

/** Toutes les Activités de PRÉPARATION (contexte 'bataille'). */
const PREP_ACTIVITIES = (cat: Catalogue): ActivityDef[] => activitiesFor('bataille', cat);
/** Toutes les Scènes de Round (contexte 'bataille-round'). */
const ROUND_SCENES = (cat: Catalogue): ActivityDef[] => activitiesFor('bataille-round', cat);
/** Scène de Round par id (repli undefined). */
export function battleSceneById(id: string, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined {
  const d = activityById(id, cat);
  return d?.contexts.includes('bataille-round') ? d : undefined;
}
/** Les cibles d'une ancre de bataille (`Scene.stations[].sceneId`), chacune son id et son libellé : les Scènes de
 *  Round du catalogue, le seul espace d'ids que `battleScenesToStations` résout (`battleSceneById`), jamais les Scènes
 *  du projet. */
export const ciblesDAncreDeBataille = (cat: Catalogue = catalogueDuProcessus()): { id: string; label: string }[] => ROUND_SCENES(cat).map((def) => ({ id: def.id, label: def.label }));
/** Activité de préparation par id (repli undefined). */
export function battleActivityById(id: string, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined {
  const d = activityById(id, cat);
  return d?.contexts.includes('bataille') ? d : undefined;
}

// ── Utilitaires purs de composition ──────────────────────────────────────────────────────────────

function uniq(ids: string[]): string[] {
  return [...new Set(ids)];
}

/** Les Scènes du Round courant que rien ne tire : celles écrites pour lui (la dernière situation écrite valant pour les
 *  Rounds suivants), ou toute la liste quand elle ne dépasse pas la taille d'une situation ; `undefined` sinon.
 *  ADE II 08 l.128 */
function scenesSansDe(mb: MassBattleState): readonly string[] | undefined {
  if (mb.situations?.length) return mb.situations[mb.round - 1] ?? mb.situations[mb.situations.length - 1];
  return mb.pool.length <= mb.situationSize ? mb.pool : undefined;
}

/** La Scène qui met fin au facteur de la bataille `mb`, tant qu'elle n'est pas réussie. ADE II 08 l.314-322 */
function sceneDeFin(mb: MassBattleState, cat: Catalogue): string[] {
  const fin = mb.hazard && mb.hazard.finApres === undefined && !mb.hazard.ennemiSeul ? rangeeDeLAlea(mb.hazard, cat).fin : undefined;
  return fin ? [fin.scene.id] : [];
}

/** Pose la SITUATION du Round courant : les Scènes `base`, les Scènes imposées par le Round précédent, les Menaces
 *  actives et la Scène qui met fin au facteur environnemental. ADE II 08 l.128, l.314-322 */
function poserLaSituation(get: Get, set: Set, base: readonly string[]): void {
  const mb = garanti(get().massBattle, 'situation', 'bataille en cours');
  const cat = get().catalogue;
  const situation = uniq([...base, ...mb.imposed, ...mb.activeThreats, ...sceneDeFin(mb, cat)]).filter((id) => !!battleSceneById(id, cat));
  const activeThreats = uniq([...mb.activeThreats, ...situation.filter((id) => battleSceneById(id, cat)?.sceneKind === 'threat')]);
  set({ massBattle: { ...mb, situation, activeThreats, imposed: [] } });
}

/** Compose la situation du Round courant : d'office (`scenesSansDe`), ou au dé qui désigne sa première Scène
 *  (`regles.json › configuration-du-terrain-de-bataille`). ADE II 08 l.128 */
function configurerLeTerrain(get: Get, set: Set): void {
  const mb = garanti(get().massBattle, 'situation', 'bataille en cours');
  const scenes = scenesSansDe(mb);
  if (scenes) return poserLaSituation(get, set, scenes);
  const label = t('mbf.configurationDuTerrain');
  ouvrirLEtape(get, set, garanti(dieStep({
    id: idDansLaSequence(get, BATTLE_SITUATION_KIND, 'test'), kind: BATTLE_SITUATION_KIND, worldOwner: true, icon: 'navigation/des', label,
    spec: { n: 1, sides: mb.pool.length }, stake: combatStakeRef(BATTLE_SITUATION_KIND, undefined, get().catalogue),
  }), BATTLE_SITUATION_KIND, 'dé des Scènes du Round'), label);
}

/** ADE II 08 l.219-221 */
export function massBattleThreatPenalty(mb: MassBattleState, cat: Catalogue = catalogueDuProcessus()): number {
  return mb.activeThreats.reduce((sum, id) => sum + (battleSceneById(id, cat)?.threat?.penalty ?? 0), 0);
}

/** Flags de préparation acquis (satisfaction des `requires`, octroi des `grantsFlag`). */
function prepFlags(mb: MassBattleState): ReadonlySet<string> {
  const flags = [...(mb.planned ? ['planned'] : []), ...(mb.scouted ? ['scouted'] : [])];
  return new Set(flags);
}

// ── Amorçage ─────────────────────────────────────────────────────────────────────────────────────

const DEFAULT_SITUATION_SIZE = 3;

/** Le nom d'une armée : celui authoré, sinon le défaut maison (`mbf.allyDefault`/`mbf.enemyDefault`). */
export function nomDArmee(spec: MassBattleSpec, camp: 'allie' | 'ennemi'): string {
  return camp === 'allie' ? spec.nomDesAllies || t('mbf.allyDefault') : spec.nomDesEnnemis || t('mbf.enemyDefault');
}

/** Pourquoi la bataille de masse ne s'amorce pas : en plein combat tactique ; `null` sinon. Verdict
 *  d'`amorcerLaBataille` et de l'effet `startMassBattle`. PUR. */
export const refusDAmorcerLaBataille = (s: Pick<Jeu, 'battle'>): RaisonDuRefus | null => (s.battle ? { motif: 'enCombat', effet: 'startMassBattle' } : null);

/** Ouvre une bataille de masse, de suite `suite`, sous les lignes `lignes` de ses armées, et bascule sur sa vue. */
export function amorcerLaBataille(get: Get, set: Set, spec: MassBattleSpec, suite?: SuiteDeBataille, lignes?: LignesDesArmees): void {
  const refus = refusDAmorcerLaBataille(get());
  if (refus) return void get().ecrireAuJournal(entreeDeRefus(refus));
  const allyMight = clampMight(spec.puissanceAlliee);
  const enemyMight = clampMight(spec.puissanceEnnemie);
  const cat = get().catalogue;
  // ADE II 08 l.116-118, l.122-124
  const desFacteurs = new Set<string>(collectionDuCatalogue('massBattleHazards', cat).flatMap(({ fin }) => (fin ? [fin.scene.id] : [])));
  const defaultPool = ROUND_SCENES(cat).filter((d) => d.sceneKind !== 'rally' && !desFacteurs.has(d.id)).map((d) => d.id).filter((id) => !scenesSansRencontre([id], spec.sceneEncounters, cat).length);
  const pool = (spec.scenes && spec.scenes.length ? spec.scenes : defaultPool).filter((id) => !!battleSceneById(id, cat));
  const mb: MassBattleState = {
    allie: makeArmy(nomDArmee(spec, 'allie'), allyMight, cat),
    ennemi: makeArmy(nomDArmee(spec, 'ennemi'), enemyMight, cat),
    plannedRounds: Math.max(1, Math.floor(spec.plannedRounds ?? 1)),
    round: 1,
    phase: 'prep',
    terrain: spec.terrain,
    modificateurAllie: spec.modificateurAllie ?? 0,
    firstRoundBonus: 0,
    activitiesDone: [],
    planningBonus: 0,
    pool,
    situations: spec.situations && spec.situations.length ? spec.situations : undefined,
    situationSize: Math.max(1, Math.floor(spec.situationSize ?? DEFAULT_SITUATION_SIZE)),
    situation: [],
    imposed: [],
    activeThreats: [],
    resolvedScenes: [],
    actedHeroes: [],
    assignment: {},
    ralliedHeroes: [],
    sceneEncounters: spec.sceneEncounters,
    sceneState: {},
    ...(suite ? { suite } : {}),
    ...(lignes ? { lignes } : {}),
  };
  set({ massBattle: mb });
  // « Interlude c'est interlude » : la PRÉPARATION (Activités 'bataille') se joue DANS le menu d'interlude,
  // pas sur un écran à part. Avec un interlude ouvert → on reste sur son écran (les prépas y figurent, budget
  // UNIQUE). Sans interlude → aucune préparation possible : la bataille démarre directement au Round 1.
  if (get().interlude) {
    set({ screen: 'interlude' });
  } else {
    engagerLaBataille(get, set);
    set({ screen: 'massBattle' });
  }
}

/** Passe de la phase pré-bataille aux Rounds : compose la situation du Round 1. */
export function engagerLaBataille(get: Get, set: Set): void {
  const mb = get().massBattle;
  if (!mb || mb.phase !== 'prep') return;
  set({ massBattle: { ...mb, phase: 'round' } });
  configurerLeTerrain(get, set);
}

// ── Les Tests de la bataille : des étapes de la cascade (ADE II 08 l.65-122 ; LDB 12 l.187-206) ─────────

/** Les genres d'étape de la bataille : le dé des Scènes du Round, l'Activité de préparation, la Scène de Test, la Scène
 *  « Tenez votre position » (le Test des PJ, puis celui de l'armée ennemie), le Test spectaculaire de Puissance de chaque
 *  armée, la fin du Round sous un facteur environnemental et le Test de la troupe alliée, le choix de l'armée vaincue, le
 *  Rassemblement et le tirage du facteur. ADE II 08 l.65-128, l.161-163, l.309-322 */
const BATTLE_SITUATION_KIND = 'bataille-ouverture';
const BATTLE_PREP_KIND = 'bataille-preparation';
const BATTLE_SCENE_KIND = 'bataille-scene';
const BATTLE_HOLD_KIND = 'bataille-tenue';
const BATTLE_ENEMY_HOLD_KIND = 'bataille-tenue-ennemi';
const BATTLE_CLASH_KIND = 'bataille-puissance';
const BATTLE_ROUND_END_KIND = 'bataille-fin-de-round';
const BATTLE_TROOP_KIND = 'bataille-troupe';
const BATTLE_ROUT_KIND = 'bataille-cloture';
const BATTLE_RALLY_KIND = 'bataille-rassemblement';
const BATTLE_HAZARD_KIND = 'bataille-alea';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  BATTLE_SITUATION_KIND, BATTLE_PREP_KIND, BATTLE_SCENE_KIND, BATTLE_ENEMY_HOLD_KIND, BATTLE_HOLD_KIND, BATTLE_CLASH_KIND, BATTLE_ROUND_END_KIND, BATTLE_TROOP_KIND, BATTLE_ROUT_KIND, BATTLE_RALLY_KIND, BATTLE_HAZARD_KIND,
] as const;

/** Le Test de Puissance de l'armée `armee`, à sa Puissance courante, sous `surLaCible`. ADE II 08 l.120, l.161 */
function etapeDePuissance(
  get: Get, kind: typeof BATTLE_ENEMY_HOLD_KIND | typeof BATTLE_CLASH_KIND, armee: MassBattleArmy, surLaCible: ModLine[], stake: StakeRef, meta?: CascadeStepMeta,
): BuiltCascadeStep {
  const cat = get().catalogue;
  return garanti(monoStep({
    id: idDansLaSequence(get, `${kind}-${armee.combatant.id}`, 'test'), kind, label: dataLabel(armee.label), rollLabel: libelleDuTeste({ puissance: true }, cat),
    difficulty: 'intermediaire', stake, monde: dataLabel(armee.label), ligne: { valeur: armyMight(armee), surLaCible }, teste: { puissance: true }, ...(meta ? { meta } : {}),
  }, cat), armee.combatant.id, 'Test de Puissance de l’armée');
}

/** L'étape du Test de bataille de genre `kind` que pose l'Activité ou la Scène `def`, sous le modificateur de situation
 *  `surLaCible`, avec sa conséquence `meta` : tentée par le groupe `membres`, dont chaque membre prend l'option de `def`
 *  qu'il réussit le mieux, à sa Difficulté, le plus fort jetant et les autres soutenant ; ou par `actor` seul, sur
 *  `test`, `second` étant la seconde lecture du même dé d'un Test combiné. LDB 12 l.187-206 ; ADE II 08 l.75, l.81,
 *  l.102, l.116-118, l.122 */
function etapeDeBataille(
  get: Get, mb: MassBattleState, kind: typeof BATTLE_PREP_KIND | typeof BATTLE_SCENE_KIND | typeof BATTLE_HOLD_KIND | typeof BATTLE_RALLY_KIND, def: ActivityDef, surLaCible: ModLine[], meta: CascadeStepMeta,
  jeteur: { membres: readonly Combatant[] } | { actor: Combatant; test: TestDesigne; difficulty: Difficulty } & { second?: CascadeSecondRead },
): BuiltCascadeStep {
  const cat = get().catalogue;
  const tests = testsDeLActivite(def);
  const base = {
    id: idDansLaSequence(get, kind, 'test'), kind, label: dataLabel(def.label), stake: combatStakeRef(kind, { entryId: def.id }, cat), meta: { activite: def.id, ...meta },
  };
  const step = 'membres' in jeteur
    ? monoStep({
      ...base, groupe: { membres: jeteur.membres }, test: tests.map((test) => ({ test })), ligne: { surLaCible },
      difficulty: (actor) => battleActivityDifficulty(def, mb, tests, meilleurTestDe(actor, tests, undefined, cat)?.test ?? tests[0]),
    }, cat)
    : monoStep({
      ...base, actor: jeteur.actor, ligne: { test: jeteur.test, surLaCible }, difficulty: jeteur.difficulty,
      ...(jeteur.second ? { second: jeteur.second } : {}),
    }, cat);
  return garanti(step, def.id, 'étape de la bataille');
}

/** Héros éligibles au SOUTIEN d'une Activité de préparation : ceux que `refusDActivite` laisse agir (budget
 *  UNIQUE d'interlude, LDB 23 l.5 / ADE II 8 l.65). Sans interlude ouvert, personne. */
function budgetedParty(s: EtatDInterlude): Combatant[] {
  return s.party.filter((h) => refusDActivite(s, h.id) === null);
}

// ── Activités pré-combat (l.79-110) ──────────────────────────────────────────────────────────────

/** ÉCART (allié − ennemi) d'une mesure d'armée NOMMÉE par une entrée (`difficultyFrom.gap`). PUR. */
function battleMeasureGap(mb: MassBattleState, measure: BattleMeasure): number {
  switch (measure) {
    case 'armyMight': return armyMight(mb.allie) - armyMight(mb.ennemi);
  }
}

/** Difficulté fixe du Test retenu `test`, élément de `tests` (`testsDeLActivite(def)`) : celle de son option. PUR. */
function difficulteDeLOption(def: ActivityDef, tests: readonly TestDesigne[], test: TestDesigne): Difficulty {
  return def.tests?.[tests.indexOf(test)]?.difficulty ?? DIFFICULTE_PAR_DEFAUT;
}

/** Difficulté du Test retenu `test` (élément de `tests`) d'une Activité/Scène de bataille : DÉRIVÉE de
 *  l'écart d'armées quand l'entrée le DÉCLARE (`difficultyFrom` — Discours inspirant, ADE II 8 l.71),
 *  sinon celle de son option. PUR. */
export function battleActivityDifficulty(def: ActivityDef, mb: MassBattleState, tests: readonly TestDesigne[], test: TestDesigne): Difficulty {
  const d = def.difficultyFrom;
  return d ? gapDifficulty(battleMeasureGap(mb, d.gap), d.roundTo ?? 1) : difficulteDeLOption(def, tests, test);
}

/** Valeur COURANTE d'un réservoir de modificateur de Test d'armée, lu par l'Activité qui le DÉCLARE
 *  (`testModFrom`) : Planification dépense le crédit de Repérage/Infiltration (l.75/100). PUR. */
export function battleTestModPool(mb: MassBattleState, pool: BattleTestModPool): number {
  switch (pool) {
    case 'allyTestMod': return mb.modificateurAllie;
    case 'firstRoundBonus': return mb.firstRoundBonus;
    case 'planningBonus': return mb.planningBonus;
  }
}

/** Entrée d'Activité de préparation pour le menu d'interlude : la définition + son état de blocage
 *  (`done` = déjà réalisée ; `blocked` = raison d'indisponibilité — prérequis non satisfait). Toutes les
 *  Activités de préparation sont RETOURNÉES (jamais filtrées) pour être affichées désactivées avec la raison,
 *  cohérent avec le rendu générique des Activités d'interlude. */
export interface BattlePrepEntry {
  def: ActivityDef;
  done: boolean;
  /** Raison d'indisponibilité (prérequis manquant) — `null` si praticable. */
  blocked: RaisonDuRefus | null;
}

/** Toutes les Activités de PRÉPARATION (Discours + `activitiesFor('bataille')`) avec leur état pour le menu
 *  d'interlude : déjà réalisées (anti-répétition, l.67) ou verrouillées par un prérequis (Infiltration ⇐
 *  Planification l.73 ; Sabotage ⇐ Repérage l.104). L'affichage rend l'entrée DÉSACTIVÉE avec la raison. */
export function battlePrepEntries(mb: MassBattleState, cat: Catalogue = catalogueDuProcessus()): BattlePrepEntry[] {
  const flags = prepFlags(mb);
  const defs = PREP_ACTIVITIES(cat);
  return defs.map((def) => {
    const done = mb.activitiesDone.includes(def.id);
    const missing = (def.requires ?? []).find((f) => !flags.has(f));
    return { def, done, blocked: missing ? { motif: 'preparationRequise', prerequis: missing } : null };
  });
}

/** Refus d'entreprendre la préparation `def` mené par `hero` : déjà réalisée (l.67), prérequis manquant
 *  (`battlePrepEntries`, l.73/104), puis un meneur qui ne peut pas tenter le Test (`peutTenterAction`).
 *  Verdict UNIQUE d'`openMassBattleActivity` et du volet ; l'Activité restante se juge à part
 *  (`refusDActivite`). ADE II 8 l.65-67, LDB 09 l.30 */
export function refusDePrepaDeBataille(mb: MassBattleState, hero: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const entry = battlePrepEntries(mb, cat).find((e) => e.def.id === def.id);
  if (entry?.done) return { motif: 'prepDone' };
  return entry?.blocked ?? (peutTenterAction(hero, def, cat) ? null : refusTenterAction([hero], def));
}

/** Résout l'AFFECTATION explicite d'une action (`assignment[actionId]`) en la LISTE des PJ effectivement
 *  DISPONIBLES : membres du groupe, vivants, non encore engagés ce Round (`actedHeroes`). Tableau vide si
 *  aucun poste valable — l'appelant retombe sur la SUGGESTION. Pur : lit l'état, ne mute rien. */
export function assignedHeroesFor(mb: MassBattleState, party: Combatant[], actionId: string): Combatant[] {
  const ids = mb.assignment[actionId] ?? [];
  return ids
    .map((id) => party.find((h) => h.id === id))
    .filter((h): h is Combatant => !!h && !h.dead && !mb.actedHeroes.includes(h.id));
}

/** Les postes de la bataille où se postent les PJ : en préparation, les Activités soutenables non réalisées
 *  (ADE II 8 l.67, l.81) ; au Round, les Scènes de la situation qu'un PJ tente, ni résolues, ni après le Test
 *  spectaculaire (l.116-120). */
export function postesDeBataille(mb: MassBattleState, cat: Catalogue = catalogueDuProcessus()): ActivityDef[] {
  if (mb.phase === 'prep') return battlePrepEntries(mb, cat).filter((e) => e.def.assisted && !e.done).map((e) => e.def);
  if (mb.phase !== 'round' || mb.awaitingNext) return [];
  return mb.situation.map((id) => battleSceneById(id, cat)).filter((d): d is ActivityDef => !!d && !estUneSceneDeCombat(d) && !mb.resolvedScenes.includes(d.id));
}

/** Les PJ qui se postent, aucun hors de combat (`isOutOfAction`) : en préparation, tous ; au Round, ceux qui n'ont pas agi ce Round (`herosLibres`). */
export const herosQuiSePostent = (mb: MassBattleState, party: readonly Combatant[]): Combatant[] =>
  (mb.phase === 'prep' ? party : herosLibres(mb, party)).filter((h) => !isOutOfAction(h));

/** Écrit l'AFFECTATION `heroIds` du poste `posteId` ; une liste vide l'efface. */
function ecrireLePoste(get: Get, set: Set, posteId: string, heroIds: string[]): void {
  const mb = get().massBattle!;
  const assignment = { ...mb.assignment };
  if (heroIds.length) assignment[posteId] = heroIds; else delete assignment[posteId];
  set({ massBattle: { ...mb, assignment } });
}

/** Le Personnage peut-il TENTER le Test de cette action de bataille ? La lame qu'elle exige, les deux compétences d'un Test
 *  combiné, l'une des compétences au choix sinon. LDB 09 l.30, LDB 12 l.202-206, ADE II 8 l.75, l.318. */
export function peutTenterAction(c: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (def.lame && !c.items?.some((it) => it.bladed && !it.destroyed)) return false;
  const tentable = (test: TestDesigne): boolean => peutTenter(c, test, cat);
  const tests = testsDeLActivite(def);
  if (def.combined) return voiesCombinees(tests).some((voie) => voie.every(tentable));
  return tests.length ? tests.some(tentable) : peutTenter(c, undefined, cat);
}

/** Refus NOMMÉ d'une action de bataille que ses postés `posted` ne peuvent tenter (`peutTenterAction`).
 *  ADE II 8 l.65, l.116 ; LDB 09 l.30. */
export function refusTenterAction(posted: Combatant[], def: ActivityDef): RaisonDuRefus {
  return { motif: 'postedCannot', qui: posted.map(nomDe), action: dataLabel(def.label) };
}

/** Refus NOMMÉ de l'action sans PJ posté, ou que ses postés ne peuvent tenter ; `null` sinon. ADE II 08 l.118 */
function battleActionRefus(mb: MassBattleState, party: Combatant[], def: ActivityDef, cat: Catalogue): RaisonDuRefus | null {
  const posted = assignedHeroesFor(mb, party, def.id);
  if (!posted.length) return { motif: 'aucunPoste', action: dataLabel(def.label) };
  return posted.some((c) => peutTenterAction(c, def, cat)) ? null : refusTenterAction(posted, def);
}

/** L'étape du Test d'une Activité de bataille pré-combat (Planification/Infiltration/… l.79-106) MENÉE par `hero`. Un
 *  Test COMBINÉ (Infiltration/Repérage, `def.combined`) confronte UN jet aux DEUX compétences du meneur ; une Activité
 *  SOUTENABLE (`def.assisted`, Planification l.81) se tente avec les PJ postés qui gardent une Activité, le plus fort
 *  jetant. `null` = le meneur ne peut tenter aucun Test. ADE II 8 l.65, LDB 09 l.30, LDB 12 l.187-206. */
function preJetDePreparation(get: Get, mb: MassBattleState, hero: Combatant, def: ActivityDef): BuiltCascadeStep | null {
  const s = get();
  const cat = catalogueDu(s);
  // ADE II 08 l.71, l.75, l.100
  const mod = def.testModFrom ? battleTestModPool(mb, def.testModFrom) : 0;
  const surLaCible = activityModLines(mod, mod ? t('mbf.modPrep') : undefined);
  const tests = testsDeLActivite(def);
  const difficulte = (test: TestDesigne) => battleActivityDifficulty(def, mb, tests, test);
  const etape = (jeteur: Parameters<typeof etapeDeBataille>[6]) => etapeDeBataille(get, mb, BATTLE_PREP_KIND, def, surLaCible, { heroId: hero.id }, jeteur);
  if (def.combined) {
    const voie = maxBy(voiesCombinees(tests).filter((v) => v.every((test) => peutTenter(hero, test, cat))), ([t1]) => testValue(hero, t1, undefined, cat))?.item;
    if (!voie) return null;
    const [t1, t2] = voie;
    const ligne2 = rollStep({ actor: hero, test: t2, difficulty: difficulte(t2), surLaCible }, cat);
    const second = { label: libelleDuTeste(t2, cat), teste: structuredClone(t2), base: ligne2.base, difficulty: difficulte(t2), ...cibleMesuree(ligne2) };
    return etape({ actor: hero, test: t1, difficulty: difficulte(t1), second });
  }
  if (def.assisted) return etape({ membres: [hero, ...assignedHeroesFor(mb, budgetedParty(s), def.id).filter((h) => h.id !== hero.id)] });
  // ADE II 08 l.75, l.102, l.106
  const picked = meilleurTestDe(hero, tests, undefined, cat);
  return picked ? etape({ actor: hero, test: picked.test, difficulty: difficulte(picked.test) }) : null;
}

/** Ouvre le Test d'une Activité de bataille pré-combat MENÉE par `heroId` (`preJetDePreparation`). Le meneur sans
 *  Activité restante ou qui ne peut pas tenter le Test est refusé, jamais remplacé. ADE II 8 l.65, LDB 09 l.30 */
export function openMassBattleActivity(get: Get, set: Set, heroId: string, activityId: string): void {
  const mb = get().massBattle;
  const cat = get().catalogue;
  const def = battleActivityById(activityId, cat);
  const hero = get().party.find((h) => h.id === heroId);
  if (!mb || mb.phase !== 'prep' || !def || !hero) return;
  if (refuseSi(get, set, (s) => refusDePrepaDeBataille(mb, hero, def, cat) ?? refusDActivite(s, heroId))) return;
  const step = preJetDePreparation(get, mb, hero, def);
  if (step) ouvrirLEtape(get, set, step, def.label);
}

// ── Scènes cinématiques (l.116-225) ──────────────────────────────────────────────────────────────

/** Les PJ vivants qui n'ont pas encore agi ce Round. ADE II 8 l.116-118 */
export const herosLibres = (mb: MassBattleState, party: readonly Combatant[]): Combatant[] => party.filter((h) => !h.dead && !mb.actedHeroes.includes(h.id));

/** Le Test que `hero` ferait posté à la Scène `def` : celle de ses voies qu'il réussit le mieux et la cible de son dé, la
 *  Menace comptée ; `null` : il n'en tente aucune. ADE II 08 l.116-118, l.219 */
export function testDuPoste(mb: MassBattleState, hero: Combatant, def: ActivityDef, cat: Catalogue): { test: string; cible: number } | null {
  const tests = testsDeLActivite(def), choisi = meilleurTestDe(hero, tests, undefined, cat);
  if (!choisi) return null;
  const ligne = rollStep({ actor: hero, test: choisi.test, difficulty: battleActivityDifficulty(def, mb, tests, choisi.test), surLaCible: activityModLines(massBattleThreatPenalty(mb, cat), t('mbf.modThreat')) }, cat);
  return { test: libelleDuTeste(choisi.test, cat), cible: ligne.target };
}

/** Raison du refus d'engager la Scène `sceneId`, ou `null` — verdict UNIQUE du choix `batailleDeMasse.scene` et
 *  de ce qu'un hôte montre : une Scène de la situation du Round, ni déjà résolue, ni après le Test spectaculaire ; une
 *  Scène de combat engage tout le groupe ; une autre attend un PJ libre qui puisse la tenter, et une position
 *  rompue ne se tient plus. ADE II 8 l.116-118, l.161 */
export function refusDeSceneDeBataille(s: Pick<Jeu, 'massBattle' | 'party'>, sceneId: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const mb = s.massBattle;
  const scene = battleSceneById(sceneId, cat);
  if (!mb || mb.phase !== 'round' || !scene || !mb.situation.includes(sceneId)) return { motif: 'sceneHorsSituation' };
  if (mb.awaitingNext) return { motif: 'roundJoue' };
  if (mb.resolvedScenes.includes(sceneId)) return { motif: 'sceneResolue' };
  if (estUneSceneDeCombat(scene)) return null;
  if (scene.sceneKind === 'hold' && mb.sceneState[sceneId]?.broken) return { motif: 'positionDejaRompue', scene: dataLabel(scene.label) };
  const libres = herosLibres(mb, s.party);
  return libres.length ? battleActionRefus(mb, libres, scene, cat) : { motif: 'allActed' };
}

/** Engage une Scène de la SITUATION que `refusDeSceneDeBataille` admet : 'test' → étape de groupe de ses PJ postés ;
 *  'hold' → la même, à laquelle le Test de l'armée ennemie s'oppose ensuite (`opposerLArmee`) ; 'combat'/'threat' → combat tactique. ADE II 08 l.116-118,
 *  l.161, l.219-221 ; LDB 12 l.187-200 */
function openMassBattleScene(get: Get, set: Set, sceneId: string): void {
  const mb = get().massBattle!;
  const cat = get().catalogue;
  const scene = battleSceneById(sceneId, cat)!;
  if (estUneSceneDeCombat(scene)) { startBattleCombat(get, set, scene); return; }
  ouvrirLEtape(get, set, etapeDeBataille(get, mb, scene.sceneKind === 'hold' ? BATTLE_HOLD_KIND : BATTLE_SCENE_KIND, scene,
    activityModLines(massBattleThreatPenalty(mb, cat), t('mbf.modThreat')), {}, { membres: assignedHeroesFor(mb, get().party, scene.id) }), scene.label);
}

// ── Rassemblement (ADE II 08 l.122) ──────────────────────────────────────────────────────────────

/** Le prochain PJ du Rassemblement : vivant, qui ne l'a pas tenté ce Round. ADE II 08 l.122 */
export function heroDuRassemblement(mb: MassBattleState, party: readonly Combatant[]): Combatant | undefined {
  return party.find((h) => !h.dead && !mb.ralliedHeroes.includes(h.id));
}

/** Raison du refus du Rassemblement (entre les Rounds, un PJ qui ne l'a pas tenté), ou `null` — verdict
 *  UNIQUE du choix `batailleDeMasse.rallier`. ADE II 08 l.122 */
export function refusDeRassemblement(s: Pick<Jeu, 'massBattle' | 'party'>): RaisonDuRefus | null {
  const mb = s.massBattle;
  if (!mb || mb.phase !== 'round' || !mb.awaitingNext) return { motif: 'rallyHorsPhase' };
  return heroDuRassemblement(mb, s.party) ? null : { motif: 'rallyNobody' };
}

/** Ouvre le Rassemblement (`activities.json › rassemblement`) que `refusDeRassemblement` admet, pour le prochain PJ
 *  (`heroDuRassemblement`), entre les Rounds. ADE II 08 l.122 */
function openMassBattleRally(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const def = activityById('rassemblement', get().catalogue);
  if (!def) return;
  const hero = heroDuRassemblement(mb, get().party)!;
  const tests = testsDeLActivite(def);
  ouvrirLEtape(get, set, etapeDeBataille(get, mb, BATTLE_RALLY_KIND, def, [], {}, { actor: hero, test: tests[0], difficulty: difficulteDeLOption(def, tests, tests[0]) }), def.label);
}

// ── Application des issues (les appliers des genres d'étape de la bataille, `TABLES`) ──────────────────

/** Change ensemble la Puissance COURANTE des deux armées : ce que perd l'armée alliée rejoint l'ennemi sous un facteur qui
 *  relève les morts, au-delà de son départ, et `releves` en rend le compte. ADE II 08 l.120, l.135, l.321 */
function varierLesPuissances(mb: MassBattleState, deltas: Partial<Record<Equipe, number>>, idNeuf: FabriqueDId, cat: Catalogue): { mb: MassBattleState; releves: number } {
  const allie = armyWithMightDelta(mb.allie, deltas.allie ?? 0, idNeuf, cat);
  const pese = aleaQuiPese({ massBattle: mb, catalogue: cat });
  const morts = pese?.rangee.releve ? Math.max(0, armyMight(mb.allie) - armyMight(allie)) : 0;
  if (!pese || !morts) return { mb: { ...mb, allie, ennemi: armyWithMightDelta(mb.ennemi, deltas.ennemi ?? 0, idNeuf, cat) }, releves: 0 };
  const depart = armyStartMight(mb.ennemi);
  const sansEux = Math.min(depart, armyMight(mb.ennemi) + (deltas.ennemi ?? 0));
  const avecEux = clampMight(sansEux + morts);
  const releves = Math.min(morts, clampMight(100) - sansEux);
  const { puissance, depart: initiale } = pese.alea.releves ?? { puissance: 0, depart };
  return { mb: { ...mb, allie, ennemi: armeeA(mb.ennemi, Math.max(depart, avecEux), avecEux, cat), hazard: { ...pese.alea, releves: { puissance: puissance + releves, depart: initiale } } }, releves };
}

/** L'armée ennemie de `mb` sans les morts relevés : leur Puissance perdue, son départ retrouvé. ADE II 08 l.321 */
const ennemiSansLesMorts = ({ ennemi, hazard }: MassBattleState, cat: Catalogue): MassBattleArmy =>
  (hazard?.releves ? armeeA(ennemi, hazard.releves.depart, clampMight(armyMight(ennemi) - hazard.releves.puissance), cat) : ennemi);

/** L'entrée du journal de `puissance` morts que le facteur de `mb` a relevés ; aucune sans eux. ADE II 08 l.321 */
const entreesDesReleves = (mb: MassBattleState, puissance: number): EntreeDuJournal[] =>
  (puissance && mb.hazard ? [entreeDeDonnee({ category: 'massBattleHazards', id: mb.hazard.id }, { nature: 'aleaDeBataille', suite: 'releve', puissance })] : []);

/** Applique une issue de bataille (`BattleOutcome`) de montant `amount` à l'état : delta de Puissance courante/départ ou
 *  modificateur de Test. Retourne l'état muté et l'effet appliqué, son camp résolu. */
function applyBattleOutcome(mb: MassBattleState, o: BattleOutcome, amount: number, idNeuf: FabriqueDId, cat: Catalogue): { mb: MassBattleState; effet: EffetDeBataille; lignes: EntreeDuJournal[] } {
  switch (o.target) {
    case 'might': {
      const side = campDeLIssue(o);
      const { mb: apres, releves } = varierLesPuissances(mb, { [side]: amount }, idNeuf, cat);
      return { mb: apres, effet: { target: 'might', side, amount }, lignes: entreesDesReleves(apres, releves) };
    }
    case 'startMight': {
      const side = campDeLIssue(o);
      return { mb: { ...mb, [side]: armyWithStartMightDelta(mb[side], amount, cat) }, effet: { target: 'startMight', side, amount }, lignes: [] };
    }
    case 'allyTestMod': return { mb: { ...mb, modificateurAllie: mb.modificateurAllie + amount }, effet: { target: 'allyTestMod', amount }, lignes: [] };
    case 'firstRoundBonus': return { mb: { ...mb, firstRoundBonus: mb.firstRoundBonus + amount }, effet: { target: 'firstRoundBonus', amount }, lignes: [] };
    case 'planningBonus': return { mb: { ...mb, planningBonus: mb.planningBonus + amount }, effet: { target: 'planningBonus', amount }, lignes: [] };
  }
}

/** ADE II 08 l.208, l.217 */
function testResolution(issue: BattleResolution['issue'], roll: number, def: Pick<ActivityDef, 'generalDownOn'>, cat: Catalogue): BattleResolution {
  const generalDown = def.generalDownOn === 'stupefying'
    ? isAstoundingSuccess(issue.reussi, issue.sl, getTestPolicy(cat).paliers)
    : issue.reussi && def.generalDownOn === 'success';
  return { issue, roll, hits: 0, kills: 0, generalDown, intervention: false, combat: false };
}

/** Applique les bandes d'issue de bataille d'une résolution (deltas `battle` + enchaînements `chains`),
 *  met à jour situation/menaces/agissants pour une Scène. */
function applyBattleBands(
  mb: MassBattleState, def: ActivityDef, res: BattleResolution, heroes: string[], isScene: boolean, idNeuf: FabriqueDId, cat: Catalogue,
): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  let next = mb;
  const bands = matchBattleOutcomes(def, res, cat);
  const chains: string[] = [];
  const effets: EffetDeBataille[] = [];
  const lignesDesEffets: EntreeDuJournal[] = [];
  for (const b of bands) {
    for (const o of (b.battle ?? [])) {
      const amount = battleOutcomeAmount(o, res);
      if (amount === 0) continue;
      const r = applyBattleOutcome(next, o, amount, idNeuf, cat);
      next = r.mb;
      effets.push(r.effet);
      lignesDesEffets.push(...r.lignes);
    }
    chains.push(...(b.chains ?? []));
  }
  const ref = { category: 'activities', id: def.id } as const;
  const lines: EntreeDuJournal[] = [entreeDeCompte({
    flux: 'batailleDeMasse', quoi: 'resolution', ...(isScene ? { scene: ref } : { activite: ref }),
    ...(effets.length ? { effets: [effets[0], ...effets.slice(1)] as const } : { effets: [] as const, reussie: res.issue.reussi }),
    enchaine: uniq(chains).map((id) => ({ category: 'activities', id })),
  }), ...lignesDesEffets];
  next = {
    ...next,
    ...(res.generalDown ? { generalAbattu: true } : {}),
    ...(isScene ? {
      resolvedScenes: uniq([...next.resolvedScenes, def.id]),
      actedHeroes: uniq([...next.actedHeroes, ...heroes]),
      imposed: uniq([...next.imposed, ...chains]),
      // ADE II 08 l.219-221
      activeThreats: def.sceneKind === 'threat' && res.issue.reussi ? next.activeThreats.filter((id) => id !== def.id) : next.activeThreats,
    } : {}),
  };
  return { mb: next, lines };
}

/** ADE II 08 l.161-163 */
function applyHoldResolution(
  mb: MassBattleState, scene: ActivityDef, jet: { sl: number; roll: number; enemySL: number }, heroes: string[], idNeuf: FabriqueDId, cat: Catalogue,
): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  const hold = scene.hold as BattleHold;
  const prev = mb.sceneState[scene.id] ?? initHoldState();
  const r = resolveHoldRound(prev, hold, jet.enemySL);
  const lines: EntreeDuJournal[] = [];
  const ref = { category: 'activities', id: scene.id } as const;
  let next: MassBattleState = { ...mb, sceneState: { ...mb.sceneState, [scene.id]: r.next } };
  if (r.held) {
    // ADE II 08 l.163
    const tenue = testResolution({ reussi: true, sl: jet.sl }, jet.roll, scene, cat);
    const effets: EffetDeBataille[] = [];
    const lignesDesEffets: EntreeDuJournal[] = [];
    for (const b of matchBattleOutcomes(scene, tenue, cat)) {
      for (const o of (b.battle ?? [])) {
        const amount = battleOutcomeAmount(o, tenue);
        if (amount === 0) continue;
        const ap = applyBattleOutcome(next, o, amount, idNeuf, cat);
        next = ap.mb;
        effets.push(ap.effet);
        lignesDesEffets.push(...ap.lignes);
      }
    }
    lines.push(entreeDeCompte(r.next.broken
      ? { flux: 'batailleDeMasse', quoi: 'tenue', scene: ref, effets }
      : { flux: 'batailleDeMasse', quoi: 'tenue', scene: ref, effets, bonus: r.nextEnemyBonus }), ...lignesDesEffets);
  }
  if (r.next.broken) {
    lines.push(entreeDeCompte({ flux: 'batailleDeMasse', quoi: 'rupture', scene: ref, pointDeRupture: r.next.breakpoint, seuil: hold.breakpoint }));
  } else {
    next = { ...next, imposed: uniq([...next.imposed, scene.id]) };
  }
  next = {
    ...next,
    resolvedScenes: uniq([...next.resolvedScenes, scene.id]),
    actedHeroes: uniq([...next.actedHeroes, ...heroes]),
  };
  return { mb: next, lines };
}

/** L'application de l'Activité de préparation jetée `step` à l'armée, puis le budget d'Activité : le héros qui la mène
 *  (`meta.heroId`) en dépense une, qu'il jette ou non, et chaque autre participant la sienne sous la règle
 *  `interlude-assister-coute-un-creneau`. ADE II 08 l.65-106 ; LDB 23 l.5 ; LDB 12 l.187-200 */
function appliquerLaPreparation(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const mb = garanti(get().massBattle, step.id, 'bataille de la préparation');
  const def = garanti(battleActivityById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Activité de préparation');
  const issue = issueDeLEtape(step, step.result, cat); // ADE II 08 l.75, l.102
  const applied = applyBattleBands(mb, def, testResolution(issue, step.result.roll, def, cat), [], false, get().forgerUnId, cat);
  const next = issue.reussi && def.grantsFlag ? { ...applied.mb, [def.grantsFlag]: true } as MassBattleState : applied.mb;
  set({ massBattle: { ...next, activitiesDone: uniq([...next.activitiesDone, def.id]) } });
  const meneur = String(step.meta?.heroId);
  depenserDesActivites(get, set, meneur);
  if (regle('interlude-assister-coute-un-creneau', cat) === true) {
    for (const id of participantsDuJet(step)) if (id !== meneur) depenserDesActivites(get, set, id);
  }
  return applied.lines;
}

/** La Scène `scene` réussie met fin au facteur de `mb` dont elle est la fin : aussitôt, au bout de ses Rounds de plus, ou
 *  pour la seule armée alliée. Aucun effet sur un autre. ADE II 08 l.314-322 */
function mettreFinALAlea(mb: MassBattleState, scene: ActivityDef, cat: Catalogue): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  const { hazard } = mb;
  if (!hazard || !sceneDeFin(mb, cat).includes(scene.id)) return { mb, lines: [] };
  const { rounds, resteALEnnemi } = garanti(rangeeDeLAlea(hazard, cat).fin, hazard.id, 'fin du facteur');
  const dit = (detail: Extract<DetailDeDonnee, { nature: 'aleaDeBataille' }>) => [entreeDeDonnee({ category: 'massBattleHazards', id: hazard.id }, detail)];
  if (resteALEnnemi) return { mb: { ...mb, hazard: { ...hazard, ennemiSeul: true } }, lines: dit({ nature: 'aleaDeBataille', suite: 'surLEnnemi' }) };
  if (rounds !== undefined) return { mb: { ...mb, hazard: { ...hazard, finApres: mb.round + rounds } }, lines: dit({ nature: 'aleaDeBataille', suite: 'finira', rounds }) };
  return { mb: { ...mb, ennemi: ennemiSansLesMorts(mb, cat), hazard: undefined }, lines: dit({ nature: 'aleaDeBataille', suite: 'fini', puissance: hazard.releves?.puissance ?? 0 }) };
}

/** Les participants `ids` d'une Scène ont traversé le champ de bataille : `onDeplacement` joue pour chacun. ADE II 08 l.116,
 *  l.314, l.320 */
function traverserLeChamp(get: Get, set: Set, ids: readonly string[]): void {
  for (const self of get().party.filter((h) => ids.includes(h.id) && !isOutOfAction(h, get().catalogue))) {
    emitCombatEvent('onDeplacement', { get, set, battle: null, self, sink: (entree) => get().ecrireAuJournal(entree) });
  }
}

/** L'application de la Scène de Test jetée `step` : le delta de Puissance de son issue, et la fin du facteur qu'elle lève ;
 *  chacun de ses participants a agi ce Round, et traversé le champ. ADE II 08 l.116-225, l.314-322 */
function appliquerLaScene(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const scene = garanti(battleSceneById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Scène de bataille');
  const issue = issueDeLEtape(step, step.result, cat);
  const applied = applyBattleBands(garanti(get().massBattle, step.id, 'bataille de la Scène'), scene, testResolution(issue, step.result.roll, scene, cat), participantsDuJet(step), true, get().forgerUnId, cat);
  const fin = issue.reussi ? mettreFinALAlea(applied.mb, scene, cat) : { mb: applied.mb, lines: [] };
  set({ massBattle: fin.mb });
  traverserLeChamp(get, set, participantsDuJet(step));
  return [...applied.lines, ...fin.lines];
}

/** Le Test de l'armée ennemie contre la position que tiennent les PJ de l'étape jetée `step`, au bonus cumulatif des Rounds
 *  déjà tenus : elle l'initie, et n'ouvre qu'une fois le leur joué. ADE II 08 l.161-163 ; LDB 12 l.160 ; fiche
 *  `user-doctrine-declaration-avant-jets` */
function opposerLArmee(get: Get, step: CascadeStep & { result: CascadeRoll }): BuiltCascadeStep {
  const cat = get().catalogue;
  const mb = garanti(get().massBattle, step.id, 'bataille de la tenue');
  const activite = String(step.meta?.activite);
  const scene = garanti(battleSceneById(activite, cat), activite, 'Scène de tenue');
  const jeteur = garanti(get().party.find((h) => h.id === step.actorId), step.actorId, 'jeteur de la tenue');
  const opposed: OpposedFreeze = {
    aT: hydrateTR({ ...step.result, base: step.base }, cat), attackerId: jeteur.id, attackerName: nomDe(jeteur), test: step.teste, defenderMustWin: true,
  };
  const bonusDesRounds = holdEnemyBonus(garanti(scene.hold, scene.id, 'tenue de la Scène'), (mb.sceneState[scene.id] ?? initHoldState()).held);
  return etapeDePuissance(get, BATTLE_ENEMY_HOLD_KIND, mb.ennemi, activityModLines(bonusDesRounds, t('mbf.modTenue')),
    combatStakeRef(BATTLE_HOLD_KIND, { entryId: scene.id }, cat), { activite, opposed });
}

/** L'application d'un Round de « Tenez votre position », le Test `step` de l'armée ennemie opposé à celui des PJ, l'étape
 *  `tenue` : son DR net accumule le Point de rupture ; chacun des participants a agi ce Round, et traversé le champ. ADE II 08 l.161-163,
 *  l.314, l.320 ; LDB 12 l.160 */
function appliquerLaTenue(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }, tenue: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const scene = garanti(battleSceneById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Scène de tenue');
  const o = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition de la tenue');
  const jet = { sl: tenue.result.sl, roll: tenue.result.roll, enemySL: o.defender.sl - o.attacker.sl };
  const applied = applyHoldResolution(garanti(get().massBattle, step.id, 'bataille de la tenue'), scene, jet, participantsDuJet(tenue), get().forgerUnId, cat);
  set({ massBattle: applied.mb });
  traverserLeChamp(get, set, participantsDuJet(tenue));
  return applied.lines;
}

/** L'application du Rassemblement jeté `step` : le Test de Résistance guérit son héros, pas l'armée. ADE II 08 l.122 */
function appliquerLeRassemblement(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const mb = garanti(get().massBattle, step.id, 'bataille du Rassemblement');
  const hero = garanti(get().party.find((h) => h.id === step.actorId), step.actorId, 'héros du Rassemblement');
  const { success, sl } = step.result;
  const heal = success ? rallyHealAmount(sl, bonus(effectiveChar(hero, 'endurance', cat))) : 0;
  const lines: EntreeDuJournal[] = [];
  if (heal > 0) {
    // HÉROS (pas la coque) : `applyOps` sur une copie entière, réveil et États compris.
    const healed = structuredClone(hero);
    lines.push(...applyOps(healed, [{ op: 'heal', amount: heal }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: cat }));
    set((s) => ecrireActeur(s, hero.id, () => healed));
  }
  set({ massBattle: { ...mb, ralliedHeroes: uniq([...mb.ralliedHeroes, hero.id]) } });
  return lines;
}

// ── Scène de COMBAT tactique (l.137-145/211-225) ─────────────────────────────────────────────────

/** Démarre une Scène de COMBAT/MENACE : réutilise le combat existant. */
function startBattleCombat(get: Get, set: Set, scene: ActivityDef): void {
  const mb = get().massBattle;
  if (!mb) return;
  // Lue par l'id de l'Activité courante, une chaîne : la table des rencontres s'élargit à ses clés.
  const rencontres: Partial<Record<string, { id: string }>> = mb.sceneEncounters ?? {};
  const encId = garanti(rencontres[scene.id]?.id, scene.id, 'rencontre de la Scène de combat');
  garanti(get().scene?.encounters.find((e) => e.id === encId), encId, 'rencontre de la scène');
  set({ massBattle: { ...mb, combatScene: { sceneId: scene.id, hits: 0, hitters: [] } }, screen: 'campaign' });
  get().ecrireAuJournal(entreeDeJalon({ flux: 'sceneDeBataille', moment: 'ouverture', scene: { category: 'activities', id: scene.id } }));
  get().lancerLeCombat(encId);
}

/** Comptage EN DIRECT des touches d'une Scène de COMBAT (l.139/145) — appelé par `applyAttackResult`. */
export function massBattleTrackHit(get: Get, set: Set, attacker: Combatant, target: Combatant): void {
  const mb = get().massBattle;
  if (!mb?.combatScene) return;
  if (campOf(attacker) !== 'groupe' || campOf(target) !== 'hostile' || isStructure(target)) return;
  const cs = mb.combatScene;
  const hitters = cs.hitters.includes(attacker.id) ? cs.hitters : [...cs.hitters, attacker.id];
  set({ massBattle: { ...mb, combatScene: { ...cs, hits: cs.hits + 1, hitters } } });
}

/** Reprise après une Scène de COMBAT (appelée par la sortie de la victoire et de la défaite) : applique la
 *  réduction/malus de Puissance selon l'issue, puis revient à la vue de bataille. */
export function massBattleResumeCombat(get: Get, set: Set, kills: number, outcome: IssueDuGroupe = 'victoire'): void {
  const mb = get().massBattle;
  if (!mb?.combatScene) return;
  const cat = get().catalogue;
  const scene = battleSceneById(mb.combatScene.sceneId, cat);
  const cs = mb.combatScene;
  let next: MassBattleState = { ...mb, combatScene: undefined };
  const lines: EntreeDuJournal[] = [];
  if (scene) {
    const res: BattleResolution = outcome === 'victoire'
      // ADE II 08 l.225
      ? { issue: { reussi: true, sl: 0 }, roll: null, hits: cs.hits, kills, generalDown: scene.contre === 'chef', intervention: cs.hitters.length > 1, combat: true }
      : { issue: { reussi: false, sl: 0 }, roll: null, hits: cs.hits, kills: 0, generalDown: false, intervention: cs.hitters.length > 1, combat: true };
    const applied = applyBattleBands(next, scene, res, cs.hitters, true, get().forgerUnId, cat);
    next = applied.mb;
    lines.push(entreeDeJalon({
      flux: 'sceneDeBataille', moment: 'cloture', scene: { category: 'activities', id: scene.id },
      ...(outcome === 'victoire' ? { issue: 'victoire', touches: cs.hits, neutralises: kills } : { issue: 'defaite', touches: cs.hits }),
    }));
    lines.push(...applied.lines);
  }
  set({ massBattle: next, screen: 'massBattle' });
  for (const l of lines) get().ecrireAuJournal(l);
}

// ── Aléa, Test spectaculaire, Rounds, issue (l.120-124/309) ──────────────────────────────────────

/** Refus de poser un facteur environnemental, tiré ou choisi : un seul pèse à la fois. ADE II 08 l.309 */
export function refusDAlea(s: Pick<Jeu, 'massBattle'>, cat: Catalogue): RaisonDuRefus | null {
  const mb = s.massBattle;
  if (!mb || mb.phase !== 'round') return { motif: 'aleaHorsRound' };
  if (mb.awaitingNext) return { motif: 'roundJoue' };
  return mb.hazard ? { motif: 'aleaDejaPose', alea: dataLabel(rangeeDeLAlea(mb.hazard, cat).label) } : null;
}

/** Pose le facteur environnemental `h`, que `refusDAlea` admet : la Scène qui y met fin rejoint la situation. ADE II 08 l.309-322 */
function poserLAlea(get: Get, set: Set, h: HazardRow): void {
  const mb = get().massBattle!;
  const posee: MassBattleState = { ...mb, hazard: { id: h.id } };
  set({ massBattle: { ...posee, situation: uniq([...mb.situation, ...sceneDeFin(posee, get().catalogue)]) } });
  get().ecrireAuJournal(entreeDeDonnee({ category: 'massBattleHazards', id: h.id }, { nature: 'aleaDeBataille' }));
}

/** Ouvre le tirage du facteur environnemental du Round (ADE II 08 l.309-311). */
function tirerLAlea(get: Get, set: Set): void {
  const { catalogue } = get();
  const stake = combatStakeRef(BATTLE_HAZARD_KIND, undefined, catalogue);
  const label = t('mbf.facteurEnvironnemental');
  ouvrirLEtape(get, set, garanti(tableStep({
    id: idDansLaSequence(get, BATTLE_HAZARD_KIND, 'test'), kind: BATTLE_HAZARD_KIND, worldOwner: true, icon: 'navigation/des', label, table: { tableId: BATTLE_HAZARD_KIND }, stake,
  }), BATTLE_HAZARD_KIND, 'tirage du facteur environnemental'), label);
}

/** La table des facteurs environnementaux. ADE II 08 l.311-322 */
const tablesDeBataille = memoParIdentite((cat: Catalogue): ReadonlyMap<string, TableStepDef> => {
  const die = deDAleaDeBataille(cat);
  if (!die) return new Map();
  return new Map([[BATTLE_HAZARD_KIND, {
    label: t('mbf.facteurEnvironnemental'), die, rows: collectionDuCatalogue('massBattleHazards', cat).map(({ id, min, max }) => ({ id, min, max })),
    lines: (de) => [dataLabel(battleHazard(de, cat).label)],
  }]]);
});

/** Refus du Test spectaculaire de Puissance du Round : déjà joué, le Round suivant attend. ADE II 08 l.120-124 */
export function refusDeMelee(s: Pick<Jeu, 'massBattle'>): RaisonDuRefus | null {
  return s.massBattle?.awaitingNext ? { motif: 'roundJoue' } : null;
}

/** Les choix de la bataille, chacun admis par `refusDuChoix` : la Scène engagée (ADE II 08 l.116-118), le Test
 *  spectaculaire (l.120), le Rassemblement (l.122), le PJ posté ou retiré d'un poste (l.81, l.116-118), et le facteur
 *  environnemental, tiré (`null`) ou choisi (l.309). */
export function choixDeLaBataille(get: Get, set: Set) {
  const postes = (posteId: string) => get().massBattle!.assignment[posteId] ?? [];
  return {
    batailleDeMasse: {
      scene: (id: string) => openMassBattleScene(get, set, id),
      engager: () => jouerLeTestSpectaculaire(get, set),
      rallier: () => openMassBattleRally(get, set),
      ajouterAuPoste: (id: string, pid: string) => ecrireLePoste(get, set, id, [...postes(id), pid]),
      retirerDuPoste: (id: string, pid: string) => ecrireLePoste(get, set, id, postes(id).filter((h) => h !== pid)),
      alea: (id: string | null) => {
        if (id === null) return tirerLAlea(get, set);
        poserLAlea(get, set, garanti(entreeDe('massBattleHazards', id, get().catalogue), id, 'aléa de bataille'));
      },
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** Ce qui s'ajoute au Test spectaculaire de l'armée `camp` à ce Round : l'état de ses troupes, et pour l'alliée sa
 *  préparation et le facteur environnemental. PUR. ADE II 08 l.55-56, l.71, l.81, l.322 */
function lignesDuChoc(mb: MassBattleState, camp: Equipe, cat: Catalogue): ModLine[] {
  const rangee = camp === 'allie' ? aleaQuiPese({ massBattle: mb, catalogue: cat })?.rangee : undefined;
  return [
    ...(camp === 'allie' ? activityModLines(mb.modificateurAllie + (mb.round === 1 ? mb.firstRoundBonus : 0), t('mbf.modPrep')) : []),
    ...(rangee?.puissance ? activityModLines(rangee.puissance, dataLabel(rangee.label)) : []),
    ...(mb.lignes?.[camp] ?? []),
  ];
}

/** La somme de ce qui s'ajoute au Test spectaculaire de l'armée `camp` à ce Round (`lignesDuChoc`). PUR. */
export const bonusDuChoc = (mb: MassBattleState, camp: Equipe, cat: Catalogue): number => lignesDuChoc(mb, camp, cat).reduce((somme, l) => somme + l.value, 0);

/** Ouvre le Test spectaculaire de Puissance du Round : celui de chaque armée, à sa Puissance courante (`lignesDuChoc`).
 *  ADE II 08 l.120 */
function jouerLeTestSpectaculaire(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const cat = get().catalogue;
  const stake = combatStakeRef(BATTLE_CLASH_KIND, undefined, cat);
  openSequence(get, set, { title: t('mbf.testSpectaculaire'), purpose: 'test', steps: [
    etapeDePuissance(get, BATTLE_CLASH_KIND, mb.allie, lignesDuChoc(mb, 'allie', cat), stake),
    etapeDePuissance(get, BATTLE_CLASH_KIND, mb.ennemi, lignesDuChoc(mb, 'ennemi', cat), stake),
  ] });
}

/** L'issue du Test spectaculaire de Puissance, `allie` et `ennemi` jetés : chaque armée perd la réduction de l'autre
 *  (`mightReduction`), en même temps ; le facteur environnemental joue sa fin de Round ; puis vient le Rassemblement, une
 *  rencontre pour les soins et les doses des héros (`compteursDeRencontreRemis`). ADE II 08 l.120-122, l.315-316, l.321 */
function appliquerLeChoc(get: Get, set: Set, allie: CascadeRoll, ennemi: CascadeRoll): { applique: Applique; insert: BuiltCascadeStep[] } {
  const mb = garanti(get().massBattle, BATTLE_CLASH_KIND, 'bataille du Test spectaculaire');
  const { catalogue: cat, forgerUnId, party } = get();
  const pertes = { allie: mightReduction(ennemi.sl), ennemi: mightReduction(allie.sl) };
  const joue = ({ roll, sl, success }: CascadeRoll, armee: MassBattleArmy, bonus: number, ote: number): ChocDUneArmee => ({ puissance: armyMight(armee), bonus, jet: roll, dr: sl, reussi: success, ote });
  const { mb: apres, releves } = varierLesPuissances(mb, { allie: -pertes.allie, ennemi: -pertes.ennemi }, forgerUnId, cat);
  set({
    massBattle: {
      ...apres, awaitingNext: true,
      choc: { allie: joue(allie, mb.allie, bonusDuChoc(mb, 'allie', cat), pertes.ennemi), ennemi: joue(ennemi, mb.ennemi, bonusDuChoc(mb, 'ennemi', cat), pertes.allie) },
    },
    party: party.map((h) => compteursDeRencontreRemis(h, cat)),
  });
  return { applique: [entreeDeCompte({ flux: 'batailleDeMasse', quoi: 'choc', round: mb.round, pertes }), ...entreesDesReleves(apres, releves)], insert: finDuRound(get) };
}

/** Ce que le facteur environnemental joue à la fin du Round : son Flow, que passe chaque héros vivant, puis le Test de la
 *  troupe alliée ; rien sans lui. ADE II 08 l.315-316 */
function finDuRound(get: Get): BuiltCascadeStep[] {
  const cat = get().catalogue;
  const rangee = aleaQuiPese(get())?.rangee;
  if (!rangee) return [];
  const { id, finDeRound, troupe } = rangee;
  const deLaTroupe = troupe && garanti(monoStep({
    id: idDansLaSequence(get, BATTLE_TROOP_KIND, 'test'), kind: BATTLE_TROOP_KIND, label: dataLabel(rangee.label), rollLabel: libelleDuTeste({ skill: troupe.test.skill }, cat),
    difficulty: troupe.test.difficulty, stake: combatStakeRef(BATTLE_TROOP_KIND, { entryId: id, entryCategory: 'massBattleHazards' }, cat),
    monde: t('mbf.troupesAlliees'), ligne: { valeur: troupe.value, test: { skill: troupe.test.skill } }, meta: { alea: id },
  }, cat), id, 'Test de la troupe alliée');
  return [
    ...(finDeRound ? [coutureStep({ id: idDansLaSequence(get, BATTLE_ROUND_END_KIND, 'test'), kind: BATTLE_ROUND_END_KIND, label: stepDetail(t('mbf.finDuRound'), dataLabel(rangee.label)), meta: { alea: id } })] : []),
    ...(deLaTroupe ? [deLaTroupe] : []),
  ];
}

/** Joue `flow` du facteur `rangee` pour les héros, sous le premier vivant. ADE II 08 l.315-316 */
const jouerPourLesHeros = (get: Get, set: Set, rangee: HazardRow, flow: Flow): { applique: Applique } =>
  jouerLeFlowDeLaCompagnie(get, set, get().party.find((h) => !h.dead), flow, rangee.label);

/** Le facteur que joue l'étape `step` de la fin du Round. */
const aleaDeLEtape = (get: Get, step: CascadeStep): HazardRow => garanti(entreeDe('massBattleHazards', String(step.meta?.alea), get().catalogue), step.id, 'aléa de bataille');

/** Une armée de la bataille `mb` est-elle détruite ? ADE II 08 l.19, l.124 */
const uneArmeeDetruite = (mb: MassBattleState): boolean => isDestroyed(armyMight(mb.allie)) || isDestroyed(armyMight(mb.ennemi));

/** Le Round joué de la bataille `mb` est-il son dernier ? ADE II 08 l.124 */
export const dernierRoundJoue = (mb: MassBattleState): boolean => !!mb.awaitingNext && (mb.round >= mb.plannedRounds || uneArmeeDetruite(mb));

/** Termine la bataille sur son issue ; l'armée alliée vaincue choisit de fuir ou de tenir (`choixDuVaincu`). ADE II 08 l.124 */
function terminerLaBataille(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const finie: MassBattleState = { ...mb, awaitingNext: false, phase: 'over', outcome: battleOutcome(armyMight(mb.allie), armyMight(mb.ennemi)) };
  set({ massBattle: finie });
  const choix = finie.outcome === 'ennemi' && !uneArmeeDetruite(finie) ? choixDuVaincu(get) : undefined;
  if (choix) ouvrirLEtape(get, set, choix, t('mbf.choixDuVaincu'));
  else get().ecrireAuJournal(clotureDeLaBataille(finie, uneArmeeDetruite(finie)));
}

/** La clôture de la bataille `mb` au journal, son armée vaincue `detruite` ou en fuite. ADE II 08 l.124 */
const clotureDeLaBataille = (mb: MassBattleState, detruite: boolean): EntreeDuJournal => entreeDeJalon({
  flux: 'batailleDeMasse', moment: 'cloture', issue: garanti(mb.outcome, BATTLE_ROUT_KIND, 'issue de la bataille'),
  allie: { id: mb.allie.combatant.id, nom: mb.allie.label }, ennemi: { id: mb.ennemi.combatant.id, nom: mb.ennemi.label }, detruite,
});

/** Le choix de l'armée alliée vaincue, que prend le premier héros vivant ; `undefined` sans lui : elle fuit. ADE II 08 l.124 */
function choixDuVaincu(get: Get): BuiltCascadeStep | undefined {
  const meneur = get().party.find((h) => !h.dead);
  return meneur && choiceStep({
    id: idDansLaSequence(get, BATTLE_ROUT_KIND, 'test'), kind: BATTLE_ROUT_KIND, actorId: meneur.id, icon: 'objet/arme', label: t('mbf.choixDuVaincu'),
    options: [
      { key: 'fuir', label: t('mbf.fuir'), detail: t('mbf.fuir.detail') },
      { key: 'tenir', label: t('mbf.tenir'), detail: t('mbf.tenir.detail') },
    ],
    defaultChoice: 'fuir', stakeRule: { category: 'regles', id: 'cloture-de-la-bataille' },
  });
}

/** L'armée alliée vaincue tient, et elle est détruite, ou fuit avec la Puissance qui lui reste. ADE II 08 l.124 */
function appliquerLeChoixDuVaincu(get: Get, set: Set, tient: boolean): Applique {
  const mb = garanti(get().massBattle, BATTLE_ROUT_KIND, 'bataille perdue');
  const finie = tient ? { ...mb, allie: armyWithMightDelta(mb.allie, -armyMight(mb.allie), get().forgerUnId, get().catalogue), aTenu: true as const } : mb;
  set({ massBattle: finie });
  return [clotureDeLaBataille(finie, tient)];
}

/** Ce qui ferme le passage au Round suivant, la validation de la bataille : la préparation, la bataille terminée, ou
 *  le Test spectaculaire du Round encore à jouer. ADE II 08 l.120-124 */
export function fermetureDuRoundSuivant(s: Pick<Jeu, 'massBattle'>): FermetureDuJet | null {
  const mb = s.massBattle;
  if (mb?.phase === 'prep') return 'preparationDeBataille';
  if (mb?.phase === 'over') return 'batailleTerminee';
  return mb?.awaitingNext ? null : 'testSpectaculaireDu';
}

/** Passe au Round suivant : compose la nouvelle SITUATION et réinitialise l'état par-Round ; le facteur environnemental qui
 *  finissait ne pèse plus. ADE II 08 l.124, l.320 */
function passerAuRoundSuivant(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const fini = mb.hazard?.finApres !== undefined && mb.hazard.finApres <= mb.round ? mb.hazard : undefined;
  set({ massBattle: {
    ...mb, round: mb.round + 1, situation: [], resolvedScenes: [], actedHeroes: [], assignment: {}, ralliedHeroes: [], hazard: fini ? undefined : mb.hazard, awaitingNext: false, choc: undefined,
  } });
  if (fini) get().ecrireAuJournal(entreeDeDonnee({ category: 'massBattleHazards', id: fini.id }, { nature: 'aleaDeBataille', suite: 'fini', puissance: 0 }));
  configurerLeTerrain(get, set);
}

/** La validation de la bataille (`fermetureDuRoundSuivant`) : le Round suivant, ou après le dernier son issue. ADE II 08 l.124 */
export function validationsDeBatailleDeMasse(get: Get, set: Set) {
  return { batailleDeMasse: () => (dernierRoundJoue(get().massBattle!) ? terminerLaBataille : passerAuRoundSuivant)(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Ferme la bataille et revient au jeu, puis joue sa suite (`MassBattleState.suite`) ; les morts relevés ne comptent plus.
 *  ADE II 08 l.321 */
function cloreLaBataille(get: Get, set: Set): void {
  const mb = garanti(get().massBattle, 'massBattle', 'bataille à clore');
  const cat = get().catalogue;
  const { allie, outcome, suite, generalAbattu = false, aTenu = false } = mb;
  const ennemi = ennemiSansLesMorts(mb, cat);
  const party = structuredClone(get().party);
  for (const h of party) applyOps(h, [{ op: 'leverLEffetDurable', effet: 'pieges-reperes' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: cat });
  set({ party, massBattle: null, screen: get().scene ? 'campaign' : 'menu' });
  if (!suite) return;
  const lue = (a: MassBattleArmy) => ({ depart: armyStartMight(a), finale: armyMight(a) });
  jouerLesClotures(get, set, [{ verbe: 'suivreLaBataille', ...suite, issue: garanti(outcome, 'outcome', 'issue de la bataille'), puissances: { allie: lue(allie), ennemi: lue(ennemi) }, generalAbattu, aTenu }]);
}

// ── Sélecteurs pour la vue ───────────────────────────────────────────────────────────────────────

/** Libellé COURT d'une issue de bataille chiffrée (aperçu de la vue). */
function shortOutcomeLabel(o: BattleOutcome): string {
  const target: Record<BattleOutcome['target'], string> = {
    might: t(campDeLIssue(o) === 'allie' ? 'mbf.shortAlly' : 'mbf.shortEnemy'),
    startMight: t(campDeLIssue(o) === 'allie' ? 'mbf.shortAlly' : 'mbf.shortEnemy'),
    allyTestMod: t('mbf.shortAllyTestMod'), firstRoundBonus: t('mbf.shortFirstRound'), planningBonus: t('mbf.shortPlanning'),
  };
  const per = o.echelle === 'perDR' ? t('mbf.perDR') : o.echelle === 'perHit' ? t('mbf.perHit') : o.echelle === 'perKill' ? t('mbf.perKill') : '';
  return t('mbf.shortOutcome', { amount: avecSigne(o.amount), per, target: target[o.target] });
}

const BATTLE_WHEN_LABEL = (): Record<string, string> => ({
  generalDown: t('mbf.whenGeneralDown'), intervention: t('mbf.whenIntervention'), noIntervention: t('mbf.whenNoIntervention'),
  combatWon: t('mbf.whenCombatWon'), combatLost: t('mbf.whenCombatLost'),
});

/** Aperçu chiffré des effets d'une Scène de Round (base + conditionnels), précédé du facteur environnemental qu'elle lève.
 *  ADE II 08 l.314-322 */
export function battleSceneEffectLabel(def: ActivityDef, cat: Catalogue): string {
  if (def.threat) return t('mbf.threatEffect', { penalty: def.threat.penalty });
  const leve = collectionDuCatalogue('massBattleHazards', cat).find(({ fin }) => fin?.scene.id === def.id);
  const parts: string[] = leve ? [t(leve.fin?.resteALEnnemi ? 'mbf.facteurALEnnemi' : 'mbf.leveLeFacteur', { label: leve.label })] : [];
  for (const b of def.issues ?? []) {
    for (const o of (b.battle ?? [])) {
      const cond = b.when ? t('mbf.condWhen', { what: BATTLE_WHEN_LABEL()[b.when] ?? b.when }) : b.drMin === 6 ? t('mbf.condAstounding') : '';
      parts.push(`${shortOutcomeLabel(o)}${cond}`);
    }
  }
  return parts.join(' ; ') || t('mbf.noDirectEffect');
}

export function creerActionsDeBatailleDeMasse(get: Get, set: Set) {
  return {
    // Combat de masse / Puissance de Bataille (ADE II 08) — flux d'orchestration + jet de PJ différé.
    amorcerLaBataille: (spec, suite, lignes) => amorcerLaBataille(get, set, spec, suite, lignes),
    engagerLaBataille: () => engagerLaBataille(get, set),
    menerLActionDeBataille: (heroId, activityId) => openMassBattleActivity(get, set, heroId, activityId),
  } satisfies FabriqueDuNoyau;
}

export function sortiesDeBatailleDeMasse(get: Get, set: Set) {
  return { batailleDeMasse: () => cloreLaBataille(get, set) } satisfies Partial<SortiesDeFenetre>;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [BATTLE_SITUATION_KIND]: (get, set, step) => {
      const { pool, situationSize } = garanti(get().massBattle, step.id, 'bataille des Scènes du Round');
      const premiere = garanti(step.de?.result, step.id, 'dé des Scènes du Round jeté').total - 1;
      poserLaSituation(get, set, Array.from({ length: situationSize }, (_, i) => pool[(premiere + i) % pool.length]));
    },
    [BATTLE_PREP_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaPreparation(get, set, { ...step, result: step.result }) } : {}),
    [BATTLE_SCENE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaScene(get, set, { ...step, result: step.result }) } : {}),
    [BATTLE_HOLD_KIND]: (get, _set, step) => (estJete(step.result) ? { insert: [opposerLArmee(get, { ...step, result: step.result })] } : {}),
    [BATTLE_ENEMY_HOLD_KIND]: (get, set, step, _hero, { steps, index }) => {
      const tenue = steps[index - 1];
      if (tenue?.kind !== BATTLE_HOLD_KIND || !estJete(tenue.result) || !estJete(step.result)) return {};
      return { applique: appliquerLaTenue(get, set, { ...step, result: step.result }, { ...tenue, result: tenue.result }) };
    },
    [BATTLE_CLASH_KIND]: (get, set, step, _hero, { steps, index }) => {
      const allie = steps[index - 1];
      if (allie?.kind !== BATTLE_CLASH_KIND || !estJete(allie.result) || !estJete(step.result)) return {};
      return appliquerLeChoc(get, set, allie.result, step.result);
    },
    /** ADE II 08 l.315-316 */
    [BATTLE_ROUND_END_KIND]: (get, set, step) => {
      const rangee = aleaDeLEtape(get, step);
      return jouerPourLesHeros(get, set, rangee, garanti(rangee.finDeRound, rangee.id, 'fin de Round du facteur'));
    },
    /** ADE II 08 l.316 */
    [BATTLE_TROOP_KIND]: (get, set, step) => {
      const rangee = aleaDeLEtape(get, step);
      return estJete(step.result) && !step.result.success ? jouerPourLesHeros(get, set, rangee, garanti(rangee.troupe, rangee.id, 'Test de la troupe').echec) : {};
    },
    [BATTLE_ROUT_KIND]: (get, set, step) => ({ applique: appliquerLeChoixDuVaincu(get, set, step.chosen === 'tenir') }),
    [BATTLE_HAZARD_KIND]: (get, set, step) => {
      poserLAlea(get, set, battleHazard(garanti(step.table?.result, step.id, 'facteur environnemental tiré').die, get().catalogue));
    },
    [BATTLE_RALLY_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLeRassemblement(get, set, { ...step, result: step.result }) } : {}),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeBataille],
} satisfies FragmentDeTables;
