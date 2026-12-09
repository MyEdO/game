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
 * TOUS les jets des PJ passent par le CANAL UNIQUE des Activités : `PendingActivity` (marqué `battle`) +
 * la modale `RollShell` (via la fabrique `activity` de `rollFlowSpecs`). Les Activités de préparation et
 * les Scènes sont des `ActivityDef` (contextes 'bataille'/'bataille-round') d'`activities.json`, dont
 * l'issue (bandes `outcomes` + `battle`) est appliquée à l'ARMÉE par `confirmBattleActivity`. Le Test
 * spectaculaire NON opposé est un jet d'ARMÉE (sans Chance/Résilience personnelles) résolu directement.
 * Une Scène `combat`/`threat` réutilise le combat tactique existant (`lancerLeCombat`).
 */
import { avecSigne } from '../lib/avecSigne';
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../engine/types';
import { battleRng } from './battleRng';
import { ecrireActeur } from './monde/combatants';
import { d100, rollDice, type RNG } from '../engine/dice';
import {
  testValue,
  skillBaseValue,
  meilleurTestDe,
  peutTenter,
  refusPersonneNePeutTenter,
  type SupportDetail,
  type TestDesigne,
} from '../engine/skills';
import { isStructure } from '../engine/structures';
import { testeurDOffice } from './rollSeam';
import { inanimateCombatant } from '../engine/inanimate';
import { applyOps } from '../engine/ops';
import { bonus, effectiveChar, blessuresPosees } from '../engine/characteristics';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { jeterLeDe, cibleDuTest, seuilsDesPaliers, ISSUE_AVANT_LE_JET } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { rollLine } from './ligneDeJet';
import {
  activityById, activitiesFor, activityModLines, testsDeLActivite, matchBattleOutcomes, battleOutcomeAmount,
  type ActivityDef, type BattleResolution, type BattleOutcome as BattleOutcomeDelta,
  type BattleMeasure, type BattleTestModPool,
} from '../engine/activities';
import type { PendingActivity, PendingActivityFields, ActivityOppositionOn } from './interludeFlow';
import {
  gapDifficulty, resolveClash, rallyHealAmount, battleOutcome, isDestroyed,
  battleHazard, deDAleaDeBataille, clampMight, initHoldState, resolveHoldRound, holdEnemyBonus, jetDePuissance,
  type ClashResult, type HazardRow, type BattleOutcome, type HoldState, type BattleHold, type MassBattleSpec,
} from '../engine/massBattle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { refusDActivite, type EtatDInterlude } from './verdictsDInterlude';
import { refusEnCombat, refuseSi } from './verrousDeFiche';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { FermetureDuJet } from './rollFlowFactory';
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
  applyOps(combatant, [delta > 0 ? { op: 'heal', amount: delta } : { op: 'wounds', amount: -delta }], { idNeuf, rng: battleRng(), auteurId: null, catalogue: cat });
  return { ...a, combatant };
}

/** Clone une armée en ajustant sa Puissance de DÉPART (`wounds.max`) du delta — Sabotage/Rassembler des
 *  forces (l.96/106 : renfort/affaiblissement AVANT la bataille). La Puissance courante suit le même delta,
 *  bornée [0, nouveau max]. Pur. */
function armyWithStartMightDelta(a: MassBattleArmy, delta: number, cat: Catalogue): MassBattleArmy {
  if (delta === 0) return a;
  const { wounds } = a.combatant;
  const newMax = clampMight(wounds.max + delta);
  return { ...a, combatant: { ...a.combatant, wounds: blessuresPosees(a.combatant, newMax, Math.max(0, Math.min(newMax, wounds.current + delta)), cat) } };
}

/** Clone profond (suffisant) du Combattant-armée pour muter les Blessures hors de l'état Zustand. */
function cloneArmyCombatant(c: Combatant): Combatant {
  return { ...c, wounds: { ...c.wounds } };
}

/** Delta de Puissance d'une Scène résolue (affichage). */
export interface SceneDelta { side: 'allie' | 'ennemi'; amount: number; label: string }

/** Scène de COMBAT en cours (Charge/Pluie de flèches/Duel/Intrus…) : touches et PJ frappeurs suivis
 *  EN DIRECT par `massBattleTrackHit` durant la mêlée (l.139/145 ; intervention en Duel l.225). */
export interface MassBattleCombatScene {
  sceneId: string;
  /** Total des touches portées à l'ennemi par les PJ (−1/touche, l.139). */
  hits: number;
  /** Ids des PJ ayant porté au moins une touche (≥ 2 ⇒ intervention en Duel, l.225). */
  hitters: string[];
}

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
  /** ADE II 08 l.309-322 */
  hazard?: { label: string; text: string };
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
  /** Deltas de Puissance appliqués CE Round (affichage, cumulés). */
  sceneDeltas: SceneDelta[];
  /** Post-clash : en attente du Rassemblement / passage au Round suivant. */
  awaitingNext?: boolean;
  /** Résultat du dernier Test spectaculaire (affichage). */
  lastClash?: ClashResult;
  /** Issue finale (phase 'over'). */
  outcome?: BattleOutcome;
  /** Scène de combat tactique en attente de reprise (lancerLeCombat). */
  combatScene?: MassBattleCombatScene;
  /** Rencontres de la scène à démarrer pour les Scènes de COMBAT/MENACE (par id de Scène). */
  sceneEncounters?: MassBattleSpec['sceneEncounters'];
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

/** Une Scène est-elle un COMBAT tactique (combat/menace) ? (engage tout le groupe, `lancerLeCombat`). */
function isCombatScene(def: ActivityDef): boolean {
  return def.sceneKind === 'combat' || def.sceneKind === 'threat';
}

// ── Utilitaires purs de composition ──────────────────────────────────────────────────────────────

function uniq(ids: string[]): string[] {
  return [...new Set(ids)];
}

/** Tirage déterministe d'un sous-ensemble du catalogue (mélange de Fisher-Yates borné par le RNG). */
function drawSubset(pool: string[], size: number, rng: RNG): string[] {
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.max(0, Math.min(size, a.length)));
}

/** Compose la SITUATION du Round courant (l.114-116) : base (situation authorée OU tirage du
 *  catalogue) + Scènes IMPOSÉES (enchaînements) + MENACES actives. */
function composeSituation(mb: MassBattleState, rng: RNG, cat: Catalogue): { situation: string[]; activeThreats: string[]; imposed: string[] } {
  const idx = mb.round - 1;
  const authored = mb.situations && mb.situations.length
    ? (mb.situations[idx] ?? mb.situations[mb.situations.length - 1])
    : null;
  const base = authored ?? drawSubset(mb.pool, mb.situationSize, rng);
  const ids = uniq([...base, ...mb.imposed, ...mb.activeThreats]).filter((id) => !!battleSceneById(id, cat));
  const threats = uniq([...mb.activeThreats, ...ids.filter((id) => battleSceneById(id, cat)?.sceneKind === 'threat')]);
  return { situation: ids, activeThreats: threats, imposed: [] };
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
export const refusDAmorcerLaBataille = (s: Pick<Jeu, 'battle'>): string | null => refusEnCombat('mbf.inCombat')(s);

/** Ouvre une bataille de masse et bascule sur sa vue. */
export function amorcerLaBataille(get: Get, set: Set, spec: MassBattleSpec): void {
  const refus = refusDAmorcerLaBataille(get());
  if (refus) return void get().ecrireAuJournal(ligneDeTexte(refus));
  const allyMight = clampMight(spec.puissanceAlliee);
  const enemyMight = clampMight(spec.puissanceEnnemie);
  const cat = get().catalogue;
  // ADE II 08 l.116-118, l.122-124
  const defaultPool = ROUND_SCENES(cat).filter((d) => d.sceneKind !== 'rally').map((d) => d.id);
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
    sceneDeltas: [],
    sceneEncounters: spec.sceneEncounters,
    sceneState: {},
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
  const cat = get().catalogue;
  const { situation, activeThreats, imposed } = composeSituation(mb, battleRng(), cat);
  const threatLine = describeThreats(activeThreats, cat);
  set({ massBattle: { ...mb, phase: 'round', situation, activeThreats, imposed } });
  if (threatLine) get().ecrireAuJournal(ligneDeTexte(threatLine));
}

function describeThreats(threats: string[], cat: Catalogue): string | null {
  if (!threats.length) return null;
  const names = threats.map((id) => battleSceneById(id, cat)?.label ?? id).join(', ');
  return t('mbf.threats', { names });
}

// ── Construction de la modale de jet (canal UNIQUE : PendingActivity + flux `activite`) ────────────

/** Ouverture d'un Test de bataille (préparation ou Scène) : le meneur, sa valeur et ce qui pèse sur la cible. */
interface OuvertureDeBataille {
  actor: Combatant; battle: 'prep' | 'round'; def: ActivityDef;
  skillValue: number; test: TestDesigne; difficulty: Difficulty;
  label?: string; mod?: number; modLabel?: string;
  combined?: { test: TestDesigne; value: number };
  opposition?: ActivityOppositionOn;
  heroIds?: string[]; support?: SupportDetail;
}

/** Un Test de bataille monté : sa `PendingActivity` (sa ligne de jet comprise, `pending.ligne`), que le flux
 *  `activity` (RollShell) résout (combiné/opposé compris) et dont `confirmBattleActivity` applique l'issue, et la
 *  ligne de la seconde compétence d'un Test combiné, que le volet rend. */
export interface TestDeBataille { pending: PendingActivity }

/** Monte le Test de bataille de `o`. PUR. */
function pendingDeBataille(o: OuvertureDeBataille, cat: Catalogue): TestDeBataille {
  const skillLabel = testSkillLabel(o.test, cat) ?? t('mbf.testFallback');
  // Cibles montées par le monteur canonique (`rollLine`, #1153) : le modificateur de SITUATION (Menace
  // ADE II 8 l.219 / Planification l.75) pèse SUR LA CIBLE (il n'est pas dans la valeur) et se nomme.
  const surLaCible = activityModLines(o.mod, o.modLabel);
  const ligne = rollLine({
    actor: o.actor,
    test: o.test,
    valeur: o.skillValue, soutien: o.support, difficulty: o.difficulty, surLaCible,
  }, cat);
  const ligne2 = o.combined
    ? rollLine({ actor: o.actor, test: o.combined.test, valeur: o.combined.value, difficulty: o.difficulty, surLaCible }, cat)
    : undefined;
  const target = ligne.target;
  const combined = o.combined && ligne2
    ? { skill2: testSkillLabel(o.combined.test, cat), teste2: structuredClone(o.combined.test), skillValue2: o.combined.value, ligne2 }
    : {};
  const pa: PendingActivityFields = {
    heroId: o.actor.id, kind: 'catalog', activityId: o.def.id, battle: o.battle,
    label: o.label ?? o.def.label, skillLabel, skillValue: o.skillValue, difficulty: o.difficulty, ligne,
    roll: null, target, ...ISSUE_AVANT_LE_JET,
    ...(o.mod ? { mod: o.mod, modLabel: o.modLabel } : {}),
    ...(o.support ? { support: o.support } : {}),
    ...(o.heroIds ? { heroIds: o.heroIds } : {}),
    teste: structuredClone(o.test), // #2097
    ...combined,
  };
  return { pending: o.opposition ? { ...pa, ...o.opposition } : pa };
}

/** Ouvre la modale d'un Test de bataille (canal UNIQUE : PendingActivity + flux `activite`). */
function openBattlePending(set: Set, o: OuvertureDeBataille, cat: Catalogue): void {
  set({ pendingActivity: pendingDeBataille(o, cat).pending });
}

/** Héros éligibles au SOUTIEN d'une Activité de préparation : vivants ET que `refusDActivite` laisse agir (budget
 *  UNIQUE d'interlude, LDB 23 l.5 / ADE II 8 l.65). Sans interlude ouvert, personne. */
function budgetedParty(s: EtatDInterlude): Combatant[] {
  return s.party.filter((h) => !h.dead && refusDActivite(s, h.id) === null);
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
  blocked: string | null;
}

/** Libellé du prérequis manquant d'une Activité de préparation (l.73/104). */
const REQUIRES_LABEL = (): Record<string, string> => ({
  planned: t('mbf.requiresPlanned'),
  scouted: t('mbf.requiresScouted'),
});

/** Toutes les Activités de PRÉPARATION (Discours + `activitiesFor('bataille')`) avec leur état pour le menu
 *  d'interlude : déjà réalisées (anti-répétition, l.67) ou verrouillées par un prérequis (Infiltration ⇐
 *  Planification l.73 ; Sabotage ⇐ Repérage l.104). L'affichage rend l'entrée DÉSACTIVÉE avec la raison. */
export function battlePrepEntries(mb: MassBattleState, cat: Catalogue = catalogueDuProcessus()): BattlePrepEntry[] {
  const flags = prepFlags(mb);
  const defs = PREP_ACTIVITIES(cat);
  return defs.map((def) => {
    const done = mb.activitiesDone.includes(def.id);
    const missing = (def.requires ?? []).find((f) => !flags.has(f));
    return { def, done, blocked: missing ? (REQUIRES_LABEL()[missing] ?? t('mbf.requiresMissing', { flag: missing })) : null };
  });
}

/** Refus d'entreprendre la préparation `def` mené par `hero` : déjà réalisée (l.67), prérequis manquant
 *  (`battlePrepEntries`, l.73/104), puis un meneur qui ne peut pas tenter le Test (`peutTenterAction`).
 *  Verdict UNIQUE d'`openMassBattleActivity` et du volet ; l'Activité restante se juge à part
 *  (`refusDActivite`). ADE II 8 l.65-67, LDB 09 l.30 */
export function refusDePrepaDeBataille(mb: MassBattleState, hero: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): string | null {
  const entry = battlePrepEntries(mb, cat).find((e) => e.def.id === def.id);
  if (entry?.done) return t('mbf.prepDone');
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
  return mb.situation.map((id) => battleSceneById(id, cat)).filter((d): d is ActivityDef => !!d && !isCombatScene(d) && !mb.resolvedScenes.includes(d.id));
}

/** Les PJ qui se postent : en préparation, les vivants ; au Round, ceux qui n'ont pas agi ce Round (`herosLibres`). */
export const herosQuiSePostent = (mb: MassBattleState, party: readonly Combatant[]): Combatant[] =>
  (mb.phase === 'prep' ? party.filter((h) => !h.dead) : herosLibres(mb, party));

/** Écrit l'AFFECTATION `heroIds` du poste `posteId` ; une liste vide l'efface. */
function ecrireLePoste(get: Get, set: Set, posteId: string, heroIds: string[]): void {
  const mb = get().massBattle!;
  const assignment = { ...mb.assignment };
  if (heroIds.length) assignment[posteId] = heroIds; else delete assignment[posteId];
  set({ massBattle: { ...mb, assignment } });
}

/** Le Personnage peut-il TENTER le Test de cette action de bataille ? Les deux compétences d'un Test combiné,
 *  l'une des compétences au choix sinon. LDB 09 l.30, LDB 12 l.202-206, ADE II 8 l.75. */
export function peutTenterAction(c: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): boolean {
  const tentable = (test: TestDesigne): boolean => peutTenter(c, test, cat);
  const tests = testsDeLActivite(def);
  if (def.combined && tests.length >= 2) return tentable(tests[0]) && tentable(tests[1]);
  return tests.length ? tests.some(tentable) : peutTenter(c, undefined, cat);
}

/** Refus NOMMÉ d'une action de bataille que personne ne peut tenter (`peutTenterAction`) : les postés, à défaut le
 *  groupe. ADE II 8 l.65, l.116 ; LDB 09 l.30. */
export function refusTenterAction(posted: Combatant[], def: ActivityDef): string {
  return posted.length
    ? t('mbf.postedCannot', { names: posted.map(nomDe).join(', '), action: def.label })
    : refusPersonneNePeutTenter({ action: def.label });
}

/** Refus NOMMÉ de l'action quand ni ses postés ni, à défaut, `party` ne peuvent la tenter ; `null` sinon. */
function battleActionRefus(mb: MassBattleState, party: Combatant[], def: ActivityDef, cat: Catalogue): string | null {
  const posted = assignedHeroesFor(mb, party, def.id);
  return (posted.length ? posted : party).some((c) => peutTenterAction(c, def, cat)) ? null : refusTenterAction(posted, def);
}

/** L'équipe d'une Scène de Round et son testeur d'office : les PJ POSTÉS, soutenus (LDB 12 l.187-200), à défaut le
 *  testeur seul du groupe, sur le Test au choix qu'il prend. Personne qui puisse tenter : refus nommé au journal,
 *  `null`. Source UNIQUE du motif des Scènes (multi-PJ l.116-118, tenue l.161). */
function resolveAssistedTeam(
  get: Get, mb: MassBattleState, party: Combatant[], def: ActivityDef,
): { team: Combatant[]; picked: { actor: Combatant; value: number; test: TestDesigne; support: SupportDetail }; difficulty: Difficulty } | null {
  const crew = assignedHeroesFor(mb, party, def.id);
  const tests = testsDeLActivite(def);
  const cat = get().catalogue;
  const r = testeurDOffice({ membres: crew.length ? crew : party, ...(crew.length ? {} : { sansSoutien: true }) }, tests.map((test) => ({ test })), 'horsHote', cat);
  if (!r) { get().ecrireAuJournal(ligneDeTexte(refusTenterAction(crew, def))); return null; }
  const picked = { actor: r.actor, value: r.value, test: r.voie.test, support: r.support };
  return { team: crew.length ? crew : [r.actor], picked, difficulty: difficulteDeLOption(def, tests, picked.test) };
}

/** PRÉ-JET d'une Activité de bataille pré-combat (Planification/Infiltration/… l.79-106) MENÉE par `hero` : le
 *  Test que son geste pose et dont son volet rend les lignes (`TestDeBataille`). Un Test COMBINÉ (Infiltration/Repérage, `def.combined`)
 *  confronte UN jet aux DEUX compétences du meneur ; une Activité SOUTENABLE (`def.assisted`, Planification l.81)
 *  reçoit le Soutien des PJ postés qui gardent une Activité. `null` = le meneur ne peut tenter aucun Test.
 *  ADE II 8 l.65, LDB 09 l.30, LDB 12 l.187-206. PUR. */
export function preJetDePreparation(s: EtatDInterlude, mb: MassBattleState, hero: Combatant, def: ActivityDef): TestDeBataille | null {
  const cat = catalogueDu(s);
  // Le Test dépense le RÉSERVOIR de modificateur que l'entrée déclare (Planification ⇐ Repérage/
  // Infiltration, `testModFrom: planningBonus`, l.75/100), et sa Difficulté peut être DÉRIVÉE de
  // l'écart d'armées (Discours inspirant, `difficultyFrom`, l.71).
  const mod = def.testModFrom ? battleTestModPool(mb, def.testModFrom) : 0;
  const tests = testsDeLActivite(def);
  const commun = (test: TestDesigne) => ({ battle: 'prep' as const, def, test, difficulty: battleActivityDifficulty(def, mb, tests, test), mod, modLabel: mod ? t('mbf.modPrep') : undefined });
  if (def.combined && tests.length >= 2) {
    const [t1, t2] = tests;
    return peutTenter(hero, t1, cat) && peutTenter(hero, t2, cat)
      ? pendingDeBataille({ ...commun(t1), actor: hero, skillValue: testValue(hero, t1, undefined, cat), combined: { test: t2, value: testValue(hero, t2, undefined, cat) } }, cat)
      : null;
  }
  if (def.assisted) {
    const team = [hero, ...assignedHeroesFor(mb, budgetedParty(s), def.id).filter((h) => h.id !== hero.id)];
    const picked = testeurDOffice({ membres: [hero], soutiens: () => team }, tests.map((test) => ({ test })), 'horsHote', cat);
    return picked
      ? pendingDeBataille({ ...commun(picked.voie.test), actor: hero, skillValue: picked.value, heroIds: team.map((h) => h.id), support: picked.support }, cat)
      : null;
  }
  // Activité SOLO (RAW l.75/102/106 « un Personnage », sans aide).
  const picked = meilleurTestDe(hero, tests, undefined, cat);
  return picked ? pendingDeBataille({ ...commun(picked.test), actor: hero, skillValue: picked.value }, cat) : null;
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
  const pa = preJetDePreparation(get(), mb, hero, def);
  if (pa) set({ pendingActivity: pa.pending });
}

// ── Scènes cinématiques (l.116-225) ──────────────────────────────────────────────────────────────

/** Les PJ vivants qui n'ont pas encore agi ce Round. ADE II 8 l.116-118 */
export const herosLibres = (mb: MassBattleState, party: readonly Combatant[]): Combatant[] => party.filter((h) => !h.dead && !mb.actedHeroes.includes(h.id));

/** Raison du refus d'engager la Scène `sceneId`, ou `null` — verdict UNIQUE du choix `batailleDeMasse.scene` et
 *  de ce qu'un hôte montre : une Scène de la situation du Round, ni déjà résolue, ni après le Test spectaculaire ; une
 *  Scène de combat engage tout le groupe ; une autre attend un PJ libre qui puisse la tenter, et une position
 *  rompue ne se tient plus. ADE II 8 l.116-118, l.161 */
export function refusDeSceneDeBataille(s: Pick<Jeu, 'massBattle' | 'party'>, sceneId: string, cat: Catalogue = catalogueDuProcessus()): string | null {
  const mb = s.massBattle;
  const scene = battleSceneById(sceneId, cat);
  if (!mb || mb.phase !== 'round' || !scene || !mb.situation.includes(sceneId)) return t('mbf.sceneHorsSituation');
  if (mb.awaitingNext) return t('mbf.roundJoue');
  if (mb.resolvedScenes.includes(sceneId)) return t('mbf.sceneResolue');
  if (isCombatScene(scene)) return null;
  if (scene.sceneKind === 'hold' && mb.sceneState[sceneId]?.broken) return t('mbf.holdAlreadyBroken', { scene: scene.label });
  const libres = herosLibres(mb, s.party);
  return libres.length ? battleActionRefus(mb, libres, scene, cat) : t('mbf.allActed');
}

/** Engage une Scène de la SITUATION que `refusDeSceneDeBataille` admet : 'test' → modale de jet ; 'hold' → Test
 *  opposé de tenue ; 'combat'/'threat' → combat tactique. Scène MULTI-PJ (l.116-118) résolue en SOUTIEN (LDB 12). */
function openMassBattleScene(get: Get, set: Set, sceneId: string): void {
  const mb = get().massBattle!;
  const cat = get().catalogue;
  const scene = battleSceneById(sceneId, cat)!;
  if (isCombatScene(scene)) { startBattleCombat(get, set, scene); return; }
  if (scene.sceneKind === 'hold') { openHoldScene(get, set, scene); return; }
  // Scène 'test' MULTI-PJ (l.116-118/151/153) : compétences AU CHOIX, Soutien LDB 12.
  const at = resolveAssistedTeam(get, mb, herosLibres(mb, get().party), scene);
  if (!at) return;
  const { team, picked, difficulty } = at;
  // ADE II 08 l.219-221
  const mod = massBattleThreatPenalty(mb, cat);
  openBattlePending(set, {
    actor: picked.actor, battle: 'round', def: scene, skillValue: picked.value, test: picked.test,
    difficulty, mod, modLabel: mod ? t('mbf.modThreat') : undefined,
    heroIds: team.map((h) => h.id), support: picked.support,
  }, cat);
}

/** Ouvre le Test OPPOSÉ d'une Scène « Tenez votre position » (l.161-163) : les PJ engagés défendent en
 *  SOUTIEN ; l'ennemi oppose un jet FIGÉ (Puissance ennemie + bonus cumulatif de tenue). */
function openHoldScene(get: Get, set: Set, scene: ActivityDef): void {
  const mb = get().massBattle;
  if (!mb || !scene.hold) return;
  const cat = get().catalogue;
  const state = mb.sceneState[scene.id] ?? initHoldState();
  const at = resolveAssistedTeam(get, mb, herosLibres(mb, get().party), scene);
  if (!at) return;
  const { team, picked, difficulty } = at;
  const enemyBonus = holdEnemyBonus(scene.hold, state.held); // +10 cumulatif par Round déjà tenu (l.163).
  const mod = massBattleThreatPenalty(mb, cat);
  // `enemyValue`/`skillValue` = les CIBLES jetées (bonus de tenue ADE II 8 l.163, Soutien, États,
  // Menace) ; `enemyBase`/`skillBase` = les valeurs NUES que `resolveOpposed` compare (LDB 12 l.160).
  // Les quatre voyagent ensemble jusqu'au verdict — aucun site en aval ne re-dérive une nue.
  // Niveau de Compétence NU du PJ retenu (`LDB 09 l.17`) — Compétence si le Test retenu en nomme une,
  // Caractéristique effective sinon.
  const skillBase = 'skill' in picked.test ? skillBaseValue(picked.actor, { skill: picked.test.skill }, cat) : effectiveChar(picked.actor, picked.test.characteristic, cat);
  // Seuil de l'opposition (aucune Difficulté : Puissance + tenue), écrêté par l'évaluation PARTAGÉE.
  const policy = getTestPolicy(cat);
  const tenue = jeterLeDe(jetDePuissance(mb.ennemi.combatant.id), d100(battleRng()), cibleDuTest(armyMight(mb.ennemi) + enemyBonus, undefined, undefined, policy), armyMight(mb.ennemi), policy);
  const opposition: ActivityOppositionOn = {
    enemyValue: tenue.target,
    enemyRoll: tenue.roll,
    enemyBase: armyMight(mb.ennemi),
    skillBase,
  };
  openBattlePending(set, {
    actor: picked.actor, battle: 'round', def: scene, skillValue: picked.value, test: picked.test,
    difficulty, mod, modLabel: mod ? t('mbf.modThreat') : undefined,
    opposition, heroIds: team.map((h) => h.id), support: picked.support,
  }, cat);
}

// ── Rassemblement (ADE II 08 l.122) ──────────────────────────────────────────────────────────────

/** Le prochain PJ du Rassemblement : vivant, qui ne l'a pas tenté ce Round. ADE II 08 l.122 */
function heroDuRassemblement(mb: MassBattleState, party: readonly Combatant[]): Combatant | undefined {
  return party.find((h) => !h.dead && !mb.ralliedHeroes.includes(h.id));
}

/** Raison du refus du Rassemblement (entre les Rounds, un PJ qui ne l'a pas tenté), ou `null` — verdict
 *  UNIQUE du choix `batailleDeMasse.rallier`. ADE II 08 l.122 */
export function refusDeRassemblement(s: Pick<Jeu, 'massBattle' | 'party'>): string | null {
  const mb = s.massBattle;
  if (!mb || mb.phase !== 'round' || !mb.awaitingNext) return t('mbf.rallyHorsPhase');
  return heroDuRassemblement(mb, s.party) ? null : t('mbf.rallyNobody');
}

/** Ouvre le Rassemblement (`activities.json › rassemblement`) que `refusDeRassemblement` admet, pour le prochain PJ
 *  (`heroDuRassemblement`), entre les Rounds. ADE II 08 l.122 */
function openMassBattleRally(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const cat = get().catalogue;
  const def = activityById('rassemblement', cat);
  if (!def) return;
  const hero = heroDuRassemblement(mb, get().party)!;
  openBattlePending(set, {
    actor: hero, battle: 'round', def, skillValue: testValue(hero, { skill: { id: 'resistance' } }, undefined, cat), test: { skill: { id: 'resistance' } },
    difficulty: 'intermediaire', label: t('mbf.rallyLabel'), heroIds: [hero.id],
  }, cat);
}

// ── Application des issues (appelée par `jetValider('activite')` pour une `PendingActivity` de bataille) ───

/** Applique un delta de Puissance COURANTE à un camp par `GameOp` (`heal`/`wounds`). */
function applyDelta(mb: MassBattleState, side: 'allie' | 'ennemi', delta: number, idNeuf: FabriqueDId, cat: Catalogue): MassBattleState {
  return { ...mb, [side]: armyWithMightDelta(mb[side], delta, idNeuf, cat) };
}

/** Applique une issue de bataille (`BattleOutcome`) à l'état : delta de Puissance courante/départ ou
 *  modificateur de Test. Retourne l'état muté + le delta AFFICHABLE éventuel. */
function applyBattleOutcome(mb: MassBattleState, o: BattleOutcomeDelta, amount: number, label: string, idNeuf: FabriqueDId, cat: Catalogue): { mb: MassBattleState; shown?: SceneDelta } {
  switch (o.target) {
    case 'might': {
      const side = o.side ?? 'ennemi';
      return { mb: applyDelta(mb, side, amount, idNeuf, cat), shown: { side, amount, label } };
    }
    case 'startMight': {
      const side = o.side ?? 'allie';
      return { mb: { ...mb, [side]: armyWithStartMightDelta(mb[side], amount, cat) }, shown: { side, amount, label } };
    }
    case 'allyTestMod': return { mb: { ...mb, modificateurAllie: mb.modificateurAllie + amount } };
    case 'firstRoundBonus': return { mb: { ...mb, firstRoundBonus: mb.firstRoundBonus + amount } };
    case 'planningBonus': return { mb: { ...mb, planningBonus: mb.planningBonus + amount } };
  }
}

/** Issue effective (Succès + DR de palier) d'une Activité/Scène, Test COMBINÉ compris (l.75/102) : un Test
 *  combiné RÉUSSIT sur `full` ; son DR de palier = le PLUS FAIBLE des deux DR (facteur limitant). */
function activityTestResult(pa: PendingActivity): { success: boolean; sl: number } {
  if (pa.combinedLevel) return { success: pa.combinedLevel === 'full', sl: Math.min(pa.sl, pa.sl2 ?? pa.sl) };
  return { success: pa.success, sl: pa.sl };
}

/** Construit la `BattleResolution` d'un Test (Scène de Test/Activité de préparation). La chute du
 *  général/capitaine (`generalDown`) suit la condition DÉCLARÉE par la Scène (`def.generalDownOn`,
 *  ADE II 8 l.208/217) : 'success' (Ligne de mire) ou 'stupefying' = Succès Stupéfiant du cœur (Survol). */
function testResolution(success: boolean, sl: number, roll: number, def?: Pick<ActivityDef, 'generalDownOn'>): BattleResolution {
  const gd = def?.generalDownOn;
  const generalDown = success && (gd === 'stupefying' ? sl >= seuilsDesPaliers(getTestPolicy().coeur).stupefiant : gd === 'success');
  return { success, sl, roll, hits: 0, kills: 0, generalDown, intervention: false, combat: false };
}

/** Applique les bandes d'issue de bataille d'une résolution (deltas `battle` + enchaînements `chains`),
 *  met à jour situation/menaces/agissants pour une Scène. */
function applyBattleBands(
  mb: MassBattleState, def: ActivityDef, res: BattleResolution, heroes: string[], isScene: boolean, idNeuf: FabriqueDId, cat: Catalogue,
): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  let next = mb;
  const bands = matchBattleOutcomes(def, res);
  const shown: SceneDelta[] = [];
  const chains: string[] = [];
  const deltaLabels: string[] = [];
  for (const b of bands) {
    for (const o of (b.battle ?? [])) {
      const amount = battleOutcomeAmount(o, res);
      if (amount === 0) continue;
      const r = applyBattleOutcome(next, o, amount, def.label, idNeuf, cat);
      next = r.mb;
      if (r.shown) shown.push(r.shown);
      deltaLabels.push(outcomeLabel(o, amount));
    }
    chains.push(...(b.chains ?? []));
  }
  const lines: EntreeDuJournal[] = [];
  const noun = isScene ? t('mbf.nounScene') : t('mbf.nounActivity');
  if (deltaLabels.length) lines.push(ligneDeTexte(t('mbf.resolved', { noun, label: def.label, deltas: deltaLabels.join(' ; ') })));
  else if (res.success) lines.push(ligneDeTexte(t('mbf.succeededNoEffect', { noun, label: def.label })));
  else lines.push(ligneDeTexte(t('mbf.failedNoEffect', { noun, label: def.label })));
  for (const cid of uniq(chains)) {
    lines.push(ligneDeTexte(t('mbf.chain', { scene: battleSceneById(cid, cat)?.label ?? cid })));
  }
  next = {
    ...next,
    ...(isScene ? {
      resolvedScenes: uniq([...next.resolvedScenes, def.id]),
      actedHeroes: uniq([...next.actedHeroes, ...heroes]),
      imposed: uniq([...next.imposed, ...chains]),
      // ADE II 08 l.219-221
      activeThreats: def.sceneKind === 'threat' && res.success ? next.activeThreats.filter((id) => id !== def.id) : next.activeThreats,
      sceneDeltas: [...next.sceneDeltas, ...shown],
    } : {}),
  };
  return { mb: next, lines };
}

/** Libellé chiffré d'une issue appliquée (journal). */
function outcomeLabel(o: BattleOutcomeDelta, amount: number): string {
  const signe = avecSigne(amount);
  switch (o.target) {
    case 'might': return t('mbf.outMight', { side: t((o.side ?? 'ennemi') === 'allie' ? 'mbf.sideAlly' : 'mbf.sideEnemy'), amount: signe });
    case 'startMight': return t('mbf.outStartMight', { side: t((o.side ?? 'allie') === 'allie' ? 'mbf.sideAlly' : 'mbf.sideEnemy'), amount: signe });
    case 'allyTestMod': return t('mbf.outAllyTestMod', { amount: signe });
    case 'firstRoundBonus': return t('mbf.outFirstRound', { amount: signe });
    case 'planningBonus': return t('mbf.outPlanning', { amount: signe });
  }
}

/** Applique un Round de « Tenez votre position » (l.161-163) : accumule le Point de rupture, persiste la
 *  tenue, et — TANT QUE la position TIENT — applique l'issue `on:'success'` de la Scène (−2 Puissance
 *  ennemie) et RÉIMPOSE la Scène au Round suivant. Rupture → déroute. */
function applyHoldResolution(
  mb: MassBattleState, scene: ActivityDef, pa: PendingActivity, roll: number, heroes: string[], idNeuf: FabriqueDId, cat: Catalogue,
): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  const hold = scene.hold as BattleHold;
  const prev = mb.sceneState[scene.id] ?? initHoldState();
  const r = resolveHoldRound(prev, hold, pa.enemySL ?? 0);
  const lines: EntreeDuJournal[] = [];
  let next: MassBattleState = { ...mb, sceneState: { ...mb.sceneState, [scene.id]: r.next } };
  const shown: SceneDelta[] = [];
  if (r.held) {
    // Tenu : issue `on:'success'` de la Scène (−2 Puissance ennemie), gated par la tenue.
    const tenue = testResolution(true, pa.sl, roll, scene);
    for (const b of matchBattleOutcomes(scene, tenue)) {
      for (const o of (b.battle ?? [])) {
        const amount = battleOutcomeAmount(o, tenue);
        if (amount === 0) continue;
        const ap = applyBattleOutcome(next, o, amount, scene.label, idNeuf, cat);
        next = ap.mb;
        if (ap.shown) shown.push(ap.shown);
      }
    }
    lines.push(ligneDeTexte(t('mbf.holdHeld', { bp: r.next.breakpoint, max: hold.breakpoint, bonus: holdEnemyBonus(hold, r.next.held) })));
  }
  if (r.next.broken) {
    lines.push(ligneDeTexte(t('mbf.holdBreak', { bp: r.next.breakpoint, max: hold.breakpoint })));
  } else {
    next = { ...next, imposed: uniq([...next.imposed, scene.id]) };
    if (!r.held) lines.push(ligneDeTexte(t('mbf.holdLose', { bp: r.next.breakpoint, max: hold.breakpoint })));
  }
  next = {
    ...next,
    resolvedScenes: uniq([...next.resolvedScenes, scene.id]),
    actedHeroes: uniq([...next.actedHeroes, ...heroes]),
    sceneDeltas: [...next.sceneDeltas, ...shown],
  };
  return { mb: next, lines };
}

/** Applique l'issue d'une `PendingActivity` de BATAILLE à `MassBattleState` (appelé par `jetValider('activite')`).
 *  Route selon le contexte (préparation / Scène de Round) et le genre. Le budget d'Activité (une prépa =
 *  une Activité d'interlude, l.65) est décrémenté par `jetValider('activite')`, PAS ici (application ⊥ budget). */
export function confirmBattleActivity(get: Get, set: Set, pa: PendingActivity): void {
  const mb = get().massBattle;
  if (!mb || pa.roll == null || !pa.activityId) return;
  const lines: EntreeDuJournal[] = [];
  let next = mb;

  const cat = get().catalogue;
  const prepDef = pa.battle === 'prep' ? battleActivityById(pa.activityId, cat) : undefined;
  const scene = pa.battle === 'round' ? battleSceneById(pa.activityId, cat) : undefined;

  if (prepDef) {
    const { success, sl } = activityTestResult(pa);
    const res = testResolution(success, sl, pa.roll, prepDef);
    const applied = applyBattleBands(next, prepDef, res, [], false, get().forgerUnId, cat);
    next = applied.mb;
    if (success && prepDef.grantsFlag) next = { ...next, [prepDef.grantsFlag]: true } as MassBattleState;
    next = { ...next, activitiesDone: uniq([...next.activitiesDone, pa.activityId]) };
    lines.push(...applied.lines);

  } else if (scene?.sceneKind === 'rally') {
    // Rassemblement (l.122) : Test de Résistance de guérison sur le héros acteur (pas l'armée).
    const hero = get().party.find((h) => h.id === pa.heroId);
    if (hero) {
      const be = bonus(effectiveChar(hero, 'endurance', cat));
      const heal = pa.success ? rallyHealAmount(pa.sl, be) : 0;
      if (heal > 0) {
        // HÉROS (pas la coque) : `applyOps` sur une copie entière, réveil et États compris.
        const healed = structuredClone(hero);
        lines.push(...applyOps(healed, [{ op: 'heal', amount: heal }], { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, catalogue: cat }));
        set((s) => ecrireActeur(s, hero.id, () => healed));
      } else {
        lines.push(ligneDeTexte(t('mbf.rallyFail', { name: nomDe(hero) })));
      }
      next = { ...next, ralliedHeroes: uniq([...next.ralliedHeroes, hero.id]) };
    }

  } else if (scene?.sceneKind === 'hold') {
    const applied = applyHoldResolution(next, scene, pa, pa.roll, pa.heroIds ?? [pa.heroId], get().forgerUnId, cat);
    next = applied.mb;
    lines.push(...applied.lines);

  } else if (scene) {
    // Scène de Test (l.116-225) : delta de Puissance par l'issue.
    const applied = applyBattleBands(next, scene, testResolution(pa.success, pa.sl, pa.roll, scene), pa.heroIds ?? [pa.heroId], true, get().forgerUnId, cat);
    next = applied.mb;
    lines.push(...applied.lines);
  }

  set({ massBattle: next });
  for (const l of lines) get().ecrireAuJournal(l);
}

// ── Scène de COMBAT tactique (l.137-145/211-225) ─────────────────────────────────────────────────

/** Démarre une Scène de COMBAT/MENACE : réutilise le combat existant. */
function startBattleCombat(get: Get, set: Set, scene: ActivityDef): void {
  const mb = get().massBattle;
  if (!mb) return;
  // Lue par l'id de l'Activité courante, une chaîne : la table des rencontres s'élargit à ses clés.
  const rencontres: Partial<Record<string, { id: string }>> = mb.sceneEncounters ?? {};
  const encId = rencontres[scene.id]?.id;
  const enc = encId && get().scene?.encounters.find((e) => e.id === encId);
  if (!enc) {
    get().ecrireAuJournal(ligneDeTexte(t('mbf.noEncounter', { scene: scene.label, enc: encId ?? '?' })));
    return;
  }
  set({ massBattle: { ...mb, combatScene: { sceneId: scene.id, hits: 0, hitters: [] } }, screen: 'campaign' });
  get().ecrireAuJournal(ligneDeTexte(t('mbf.engage', { scene: scene.label })));
  get().lancerLeCombat(encId);
}

/** Comptage EN DIRECT des touches d'une Scène de COMBAT (l.139/145) — appelé par `applyAttackResult`. */
export function massBattleTrackHit(get: Get, set: Set, attacker: Combatant, target: Combatant): void {
  const mb = get().massBattle;
  if (!mb?.combatScene) return;
  if (attacker.kind !== 'heros' || target.kind !== 'ennemi' || isStructure(target)) return;
  const cs = mb.combatScene;
  const hitters = cs.hitters.includes(attacker.id) ? cs.hitters : [...cs.hitters, attacker.id];
  set({ massBattle: { ...mb, combatScene: { ...cs, hits: cs.hits + 1, hitters } } });
}

/** Reprise après une Scène de COMBAT (appelée par la sortie de la victoire et de la défaite) : applique la
 *  réduction/malus de Puissance selon l'issue, puis revient à la vue de bataille. */
export function massBattleResumeCombat(get: Get, set: Set, kills: number, outcome: 'victoire' | 'defaite' = 'victoire'): void {
  const mb = get().massBattle;
  if (!mb?.combatScene) return;
  const cat = get().catalogue;
  const scene = battleSceneById(mb.combatScene.sceneId, cat);
  const cs = mb.combatScene;
  let next: MassBattleState = { ...mb, combatScene: undefined };
  const lines: EntreeDuJournal[] = [];
  if (scene) {
    const res: BattleResolution = outcome === 'victoire'
      // Victoire : le général (la rencontre) est neutralisé ; intervention si > 1 frappeur (Duel l.225).
      ? { success: true, sl: 0, roll: null, hits: cs.hits, kills, generalDown: true, intervention: cs.hitters.length > 1, combat: true }
      : { success: false, sl: 0, roll: null, hits: cs.hits, kills: 0, generalDown: false, intervention: cs.hitters.length > 1, combat: true };
    const applied = applyBattleBands(next, scene, res, cs.hitters, true, get().forgerUnId, cat);
    next = applied.mb;
    lines.push(ligneDeTexte(t(outcome === 'victoire' ? 'mbf.combatWon' : 'mbf.combatLost', { scene: scene.label, hits: cs.hits, kills })));
    lines.push(...applied.lines);
  }
  set({ massBattle: next, screen: 'massBattle' });
  for (const l of lines) get().ecrireAuJournal(l);
}

// ── Aléa, Test spectaculaire, Rounds, issue (l.120-124/309) ──────────────────────────────────────

/** Refus de poser le facteur environnemental du Round, tiré ou choisi : la raison, ou `null`. ADE II 08 l.309 */
export function refusDAlea(s: Pick<Jeu, 'massBattle'>): string | null {
  const mb = s.massBattle;
  if (!mb || mb.phase !== 'round') return t('mbf.aleaHorsRound');
  if (mb.awaitingNext) return t('mbf.roundJoue');
  return mb.hazard ? t('mbf.aleaDejaPose', { label: mb.hazard.label }) : null;
}

/** Pose le facteur environnemental `h` du Round, que `refusDAlea` admet. */
function poserLAlea(get: Get, set: Set, h: HazardRow): void {
  const mb = get().massBattle!;
  set({ massBattle: { ...mb, hazard: { label: h.label, text: h.desc } } });
  get().ecrireAuJournal(ligneDeTexte(t('mbf.hazard', { label: h.label })));
}

/** Tire le facteur environnemental du Round au RNG de la partie (ADE II 08 l.309-311). */
function tirerLAlea(get: Get, set: Set): void {
  const cat = get().catalogue;
  const de = garanti(deDAleaDeBataille(cat), 'massBattleHazards', 'dé d’aléa de bataille');
  poserLAlea(get, set, battleHazard(rollDice(de, battleRng()), cat));
}

/** Refus du Test spectaculaire de Puissance du Round : déjà joué, le Round suivant attend. ADE II 08 l.120-124 */
export function refusDeMelee(s: Pick<Jeu, 'massBattle'>): string | null {
  return s.massBattle?.awaitingNext ? t('mbf.roundJoue') : null;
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

/** Résout le Test spectaculaire de Puissance du Round (l.120) puis marque l'attente du Rassemblement /
 *  passage au Round suivant (l.122-124). */
function jouerLeTestSpectaculaire(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const { catalogue: cat, forgerUnId } = get();
  const allyMod = mb.modificateurAllie + (mb.round === 1 ? mb.firstRoundBonus : 0);
  const clash = resolveClash({ allie: mb.allie.combatant.id, ennemi: mb.ennemi.combatant.id }, armyMight(mb.allie), armyMight(mb.ennemi), { modificateurAllie: allyMod, modificateurEnnemi: 0, rng: battleRng() }, cat);
  const ally = armyWithMightDelta(mb.allie, -clash.allyLoss, forgerUnId, cat);
  const enemy = armyWithMightDelta(mb.ennemi, -clash.enemyLoss, forgerUnId, cat);
  const lines: EntreeDuJournal[] = [
    ligneDeTexte(t('mbf.clash', { n: mb.round, total: mb.plannedRounds, enemyLoss: clash.enemyLoss, allyLoss: clash.allyLoss })),
    ligneDeTexte(t('mbf.mightLine', { ally: ally.label, allyMight: armyMight(ally), enemy: enemy.label, enemyMight: armyMight(enemy) })),
  ];
  let next: MassBattleState = { ...mb, allie: ally, ennemi: enemy, lastClash: clash };
  const destroyed = isDestroyed(armyMight(ally)) || isDestroyed(armyMight(enemy));
  if (destroyed || mb.round >= mb.plannedRounds) {
    const outcome = battleOutcome(armyMight(ally), armyMight(enemy));
    next = { ...next, phase: 'over', outcome };
    lines.push(ligneDeTexte(outcomeLine(next, outcome, destroyed)));
  } else {
    next = { ...next, awaitingNext: true };
  }
  set({ massBattle: next });
  for (const l of lines) get().ecrireAuJournal(l);
}

/** Ce qui ferme le passage au Round suivant, la validation de la bataille : la préparation, la bataille terminée, ou
 *  le Test spectaculaire du Round encore à jouer. ADE II 08 l.120-124 */
export function fermetureDuRoundSuivant(s: Pick<Jeu, 'massBattle'>): FermetureDuJet | null {
  const mb = s.massBattle;
  if (mb?.phase === 'prep') return 'preparationDeBataille';
  if (mb?.phase === 'over') return 'batailleTerminee';
  return mb?.awaitingNext ? null : 'testSpectaculaireDu';
}

/** Passe au Round suivant (l.124) : compose la nouvelle SITUATION et réinitialise l'état par-Round. */
function passerAuRoundSuivant(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const advanced: MassBattleState = { ...mb, round: mb.round + 1 };
  const cat = get().catalogue;
  const { situation, activeThreats, imposed } = composeSituation(advanced, battleRng(), cat);
  const threatLine = describeThreats(activeThreats, cat);
  const next: MassBattleState = {
    ...advanced,
    situation, activeThreats, imposed,
    resolvedScenes: [], actedHeroes: [], assignment: {}, ralliedHeroes: [], sceneDeltas: [],
    hazard: undefined, awaitingNext: false,
  };
  set({ massBattle: next });
  if (threatLine) get().ecrireAuJournal(ligneDeTexte(threatLine));
}

/** La validation de la bataille : le Round suivant (`fermetureDuRoundSuivant`). ADE II 08 l.124 */
export function validationsDeBatailleDeMasse(get: Get, set: Set) {
  return { batailleDeMasse: () => passerAuRoundSuivant(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

function outcomeLine(mb: MassBattleState, outcome: BattleOutcome, destroyed: boolean): string {
  if (outcome === 'egalite') return t('mbf.outcomeDraw');
  const winner = outcome === 'allie' ? mb.allie.label : mb.ennemi.label;
  const loser = outcome === 'allie' ? mb.ennemi.label : mb.allie.label;
  return t(destroyed ? 'mbf.outcomeDestroyed' : 'mbf.outcomeSuperior', { winner, loser });
}

/** Ferme la bataille et revient au jeu. Un Test de bataille en cours (`pendingActivity.battle`) lit
 *  la bataille jusqu'à son issue (`confirmBattleActivity`) : la clôture est alors REFUSÉE, jamais purgée. */
function cloreLaBataille(get: Get, set: Set): void {
  const enCours = get().pendingActivity;
  if (enCours?.battle) { get().ecrireAuJournal(ligneDeTexte(t('mbf.endTestEnCours', { test: enCours.label }))); return; }
  set({ massBattle: null, screen: get().scene ? 'campaign' : 'menu' });
}

// ── Sélecteurs pour la vue ───────────────────────────────────────────────────────────────────────

/** Libellé COURT d'une issue de bataille chiffrée (aperçu de la vue). */
function shortOutcomeLabel(o: BattleOutcomeDelta): string {
  const target: Record<BattleOutcomeDelta['target'], string> = {
    might: t((o.side ?? 'ennemi') === 'allie' ? 'mbf.shortAlly' : 'mbf.shortEnemy'),
    startMight: t((o.side ?? 'allie') === 'allie' ? 'mbf.shortAlly' : 'mbf.shortEnemy'),
    allyTestMod: t('mbf.shortAllyTestMod'), firstRoundBonus: t('mbf.shortFirstRound'), planningBonus: t('mbf.shortPlanning'),
  };
  const per = o.scale === 'perDR' ? t('mbf.perDR') : o.scale === 'perHit' ? t('mbf.perHit') : o.scale === 'perKill' ? t('mbf.perKill') : '';
  return t('mbf.shortOutcome', { amount: avecSigne(o.amount), per, target: target[o.target] });
}

const BATTLE_WHEN_LABEL = (): Record<string, string> => ({
  generalDown: t('mbf.whenGeneralDown'), intervention: t('mbf.whenIntervention'), noIntervention: t('mbf.whenNoIntervention'),
  combatWon: t('mbf.whenCombatWon'), combatLost: t('mbf.whenCombatLost'),
});

/** Aperçu chiffré des effets d'une Scène de Round (base + conditionnels). */
export function battleSceneEffectLabel(def: ActivityDef): string {
  if (def.threat) return t('mbf.threatEffect', { penalty: def.threat.penalty });
  const parts: string[] = [];
  for (const b of def.outcomes ?? []) {
    for (const o of (b.battle ?? [])) {
      const cond = b.when ? t('mbf.condWhen', { what: BATTLE_WHEN_LABEL()[b.when] ?? b.when }) : b.minSL === 6 ? t('mbf.condAstounding') : '';
      parts.push(`${shortOutcomeLabel(o)}${cond}`);
    }
  }
  return parts.join(' ; ') || t('mbf.noDirectEffect');
}

export function creerActionsDeBatailleDeMasse(get: Get, set: Set) {
  return {
    // Combat de masse / Puissance de Bataille (ADE II 08) — flux d'orchestration + jet de PJ différé.
    amorcerLaBataille: (spec) => amorcerLaBataille(get, set, spec),
    engagerLaBataille: () => engagerLaBataille(get, set),
    menerLActionDeBataille: (heroId, activityId) => openMassBattleActivity(get, set, heroId, activityId),
  } satisfies FabriqueDuNoyau;
}

export function sortiesDeBatailleDeMasse(get: Get, set: Set) {
  return { batailleDeMasse: () => cloreLaBataille(get, set) } satisfies Partial<SortiesDeFenetre>;
}
