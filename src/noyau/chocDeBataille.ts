/** Le choc de deux armées : combat joué, aléa, round clos et issue. */
import { entreeDeCompte, entreeDeJalon, type EffetDeBataille, type EntreeDuJournal, entreeDeDonnee } from '../engine/journal';
import { type FermetureDuJet, type RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { IssueDuCamp } from '../engine/toucheResolue';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Flow } from '../engine/flowCore';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type ModLine } from '../engine/types';
import { compteursDeRencontreRemis } from '../engine/persistence';
import { isStructure } from '../engine/structures';
import { choiceStep, idDansLaSequence, libelleDuTeste, monoStep, openSequence, ouvrirLEtape } from './rollSeam';
import { coutureStep, dieStep } from './etapesSansTest';
import { groupeDUnSeul, type GroupeDuTest } from './jetDeGroupe';
import { stepDetail } from './libellesDeJet';
import { tableStep } from './etapesATable';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeRoll, CascadeSecondRead, CascadeStep } from './pendings/cascade';
import { applyOps } from '../engine/ops';
import { blessuresPosees } from '../engine/characteristics';
import { adverseAuGroupe, campOf, type Equipe } from '../engine/relations';
import { jouerLeFlowDeLaCompagnie } from './effets/effets';
import { jouerLesClotures } from './effets/suites';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Applique } from '../engine/faits';
import {
  activityById,
  activityModLines,
  battleOutcomeAmount,
  campDeLIssue,
  type BattleResolution,
  type BattleMeasure,
  faitsDeLaScene,
} from '../engine/activities';
import { feuillesDeLaResolution, issueDActivite, type BattleTestModPool, type BattleOutcome } from '../engine/resolutionDActivite';
import { type ActivityDef, voiesDeclarees } from '../engine/equipageDEtape';
import {
  estUneSceneDeCombat,
  gapDifficulty,
  mightReduction,
  battleOutcome,
  isDestroyed,
  clampMight,
  type HazardRow,
  type IssueDeLaBataille,
  type HoldState,
  type MassBattleSpec,
} from '../engine/massBattle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { StakeRef } from '../data';
import { aleaQuiPese, rangeeDeLAlea, type AleaQuiPese } from './aleaDeBataille';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import {
  BATTLE_SITUATION_KIND,
  BATTLE_ENEMY_HOLD_KIND,
  BATTLE_CLASH_KIND,
  BATTLE_PREP_KIND,
  BATTLE_SCENE_KIND,
  BATTLE_HOLD_KIND,
  BATTLE_RALLY_KIND,
  BATTLE_HAZARD_KIND,
  BATTLE_TROOP_KIND,
  BATTLE_ROUND_END_KIND,
  BATTLE_ROUT_KIND,
} from './genresDeLaBataille';
import { issueSansJet } from './massBattleFlow';
import { type CascadeStepMeta } from './pendings/metaDEtape';
import { offrirLAnimositeDuVaincu } from './cibleAcquise';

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
 *  DR, sa réussite, et la Puissance qu'il ôte à l'adversaire. ADE II 29 l.11 */
export interface ChocDUneArmee { puissance: number; bonus: number; jet: number; dr: number; reussi: boolean; ote: number }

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

/** Ce que l'état de chaque armée ajoute à tous ses Tests de Puissance de la bataille. ADE II 27 l.41-42 */
export type LignesDesArmees = Readonly<Record<Equipe, readonly ModLine[]>>;

/** État runtime d'une bataille de masse. */
export interface MassBattleState {
  allie: MassBattleArmy;
  ennemi: MassBattleArmy;
  /** Rounds de bataille prévus (escarmouche = 1, siège ≥ 5, ADE II 29 l.15). */
  plannedRounds: number;
  /** Round de bataille courant (1-based). */
  round: number;
  /** 'prep' = pré-bataille (Activités de préparation, via l'interlude) ; 'round' = Round actif ;
   *  'over' = terminée. */
  phase: 'prep' | 'round' | 'over';
  /** Description narrative de la configuration du terrain du Round (ADE II 29 l.17). */
  terrain?: string;
  /** Modificateur PERMANENT au Test de Puissance allié (Planification +10/+20, ADE II 28 l.25). */
  modificateurAllie: number;
  /** Les Groupes de l'armée ennemie, qu'un vaincu peut prendre en Animosité (`offrirLAnimositeDuVaincu`). ADE II 29 l.77 */
  adversaires?: MassBattleSpec['adversaires'];
  /** Bonus au Test de Puissance allié du PREMIER Round seul (Discours inspirant réussi, ADE II 28 l.15). */
  firstRoundBonus: number;
  // ── Activités de bataille pré-combat (ADE II 28 l.23-54) ──
  /** Ids des Activités de préparation déjà réalisées — set ANTI-RÉPÉTITION seul (« Les Activités ratées ne
   *  peuvent être réessayées », ADE II 28 l.11). Le BUDGET des 3 Activités est celui, UNIQUE, de l'interlude
   *  (`interlude.perHero[id].left`, LDB 23 l.5 / ADE II 28 l.9). */
  activitiesDone: string[];
  /** Planification réussie (prérequis de l'Infiltration). */
  planned?: boolean;
  /** Repérage réussi (prérequis du Sabotage) — révèle aussi la Puissance ennemie (ADE II 28 l.44). */
  scouted?: boolean;
  /** Bonus cumulé au Test de Planification (Repérage/Infiltration, ADE II 28 l.19/44). */
  planningBonus: number;
  // ── Round courant ──
  /** Le facteur environnemental qui pèse. ADE II 29 l.200-213 */
  hazard?: AleaQuiPese;
  /** Catalogue des Scènes disponibles (pioche des situations). */
  pool: string[];
  /** Situations AUTHORÉES par Round (ADE II 29 l.19) : `situations[round-1]` sinon la dernière ; à défaut, tirage. */
  situations?: string[][];
  /** Taille du tirage par défaut d'une situation (si non authorée). */
  situationSize: number;
  /** Scènes PRÉSENTÉES ce Round (la SITUATION du moment, ADE II 29 l.5-7) — PAS tout le catalogue. */
  situation: string[];
  /** Scènes IMPOSÉES au Round suivant (enchaînements ADE II 29 l.60/66/99/108/116). */
  imposed: string[];
  /** Scènes MENACE actives non vaincues (Intrus ADE II 29 l.110) : pénalisent les Tests des autres Scènes. */
  activeThreats: string[];
  /** Scènes résolues CE Round (une résolution par Scène). */
  resolvedScenes: string[];
  /** PJ ayant agi CE Round : tout PJ engagé dans une Scène résolue (ADE II 29 l.7-9). */
  actedHeroes: string[];
  /** AFFECTATION explicite de PJ à une action CE Round — clé = id d'action (Scène OU Activité), valeur =
   *  liste ordonnée des ids de PJ postés. */
  assignment: Record<string, string[]>;
  /** PJ ayant tenté le Rassemblement CE Round (ADE II 29 l.13). */
  ralliedHeroes: string[];
  /** Post-clash : en attente du Rassemblement, puis du Round suivant ou de l'issue. */
  awaitingNext?: boolean;
  /** Le Test spectaculaire joué CE Round, gardé jusqu'au suivant. ADE II 29 l.11 */
  choc?: Readonly<Record<'allie' | 'ennemi', ChocDUneArmee>>;
  /** Issue finale (phase 'over'). */
  outcome?: IssueDeLaBataille;
  /** L'armée alliée vaincue a tenu : elle est détruite. ADE II 29 l.15 */
  aTenu?: true;
  /** Scène de combat tactique en attente de reprise (lancerLeCombat). */
  combatScene?: MassBattleCombatScene;
  /** Rencontres de la scène à démarrer pour les Scènes de COMBAT/MENACE (par id de Scène). */
  sceneEncounters?: MassBattleSpec['sceneEncounters'];
  /** Ce que la fin de la bataille fait suivre ; elle ne se quitte alors qu'à son issue. */
  suite?: SuiteDeBataille;
  /** Ce que l'état de chaque armée ajoute à ses Tests de Puissance. ADE II 27 l.41-42 */
  lignes?: LignesDesArmees;
  /** Le général ennemi est tombé. ADE II 29 l.99, l.116 */
  generalAbattu?: true;
  /** État PERSISTANT par Scène entre Rounds (générique) — ex. Point de rupture d'une « Tenez votre
   *  position » (`HoldState`, ADE II 29 l.52). Clé = id de Scène. */
  sceneState: Record<string, HoldState>;
}
/** Scène de Round par id (repli undefined). */
export function battleSceneById(id: string, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined {
  const d = activityById(id, cat);
  return d?.contexts.includes('bataille-round') ? d : undefined;
}

// ── Utilitaires purs de composition ──────────────────────────────────────────────────────────────

export function uniq(ids: string[]): string[] {
  return [...new Set(ids)];
}

/** Les Scènes du Round courant que rien ne tire : celles écrites pour lui (la dernière situation écrite valant pour les
 *  Rounds suivants), ou toute la liste quand elle ne dépasse pas la taille d'une situation ; `undefined` sinon.
 *  ADE II 29 l.19 */
function scenesSansDe(mb: MassBattleState): readonly string[] | undefined {
  if (mb.situations?.length) return mb.situations[mb.round - 1] ?? mb.situations[mb.situations.length - 1];
  return mb.pool.length <= mb.situationSize ? mb.pool : undefined;
}

/** La Scène qui met fin au facteur de la bataille `mb`, tant qu'elle n'est pas réussie. ADE II 29 l.205-213 */
export function sceneDeFin(mb: MassBattleState, cat: Catalogue): string[] {
  const fin = mb.hazard && mb.hazard.finApres === undefined && !mb.hazard.ennemiSeul ? rangeeDeLAlea(mb.hazard, cat).fin : undefined;
  return fin ? [fin.scene.id] : [];
}

/** Pose la SITUATION du Round courant : les Scènes `base`, les Scènes imposées par le Round précédent, les Menaces
 *  actives et la Scène qui met fin au facteur environnemental. ADE II 29 l.19, l.205-213 */
export function poserLaSituation(get: Get, set: Set, base: readonly string[]): void {
  const mb = garanti(get().massBattle, 'situation', 'bataille en cours');
  const cat = get().catalogue;
  const situation = uniq([...base, ...mb.imposed, ...mb.activeThreats, ...sceneDeFin(mb, cat)]).filter((id) => !!battleSceneById(id, cat));
  const activeThreats = uniq([...mb.activeThreats, ...situation.filter((id) => battleSceneById(id, cat)?.sceneKind === 'threat')]);
  set({ massBattle: { ...mb, situation, activeThreats, imposed: [] } });
}

/** Compose la situation du Round courant : d'office (`scenesSansDe`), ou au dé qui désigne sa première Scène
 *  (`regles.json › configuration-du-terrain-de-bataille`). ADE II 29 l.19 */
export function configurerLeTerrain(get: Get, set: Set): void {
  const mb = garanti(get().massBattle, 'situation', 'bataille en cours');
  const scenes = scenesSansDe(mb);
  if (scenes) return poserLaSituation(get, set, scenes);
  const label = t('mbf.configurationDuTerrain');
  ouvrirLEtape(get, set, garanti(dieStep({
    id: idDansLaSequence(get, BATTLE_SITUATION_KIND, 'test'), kind: BATTLE_SITUATION_KIND, worldOwner: true, icon: 'navigation/des', label,
    spec: { n: 1, sides: mb.pool.length }, stake: combatStakeRef(BATTLE_SITUATION_KIND, undefined, get().catalogue),
  }), BATTLE_SITUATION_KIND, 'dé des Scènes du Round'), label);
}

/** Ce que chaque menace active ôte aux Tests des autres Scènes, une ligne par menace. ADE II 29 l.110-112 */
export const lignesDeMenace = (mb: MassBattleState, cat: Catalogue): ModLine[] => mb.activeThreats.flatMap((id) => {
  const scene = battleSceneById(id, cat);
  return scene?.threat ? activityModLines(scene.threat.penalty, scene.label, { category: 'activities', id }) : [];
});

/** Valeur COURANTE d'un réservoir de modificateur de Test d'armée, lu par l'Activité qui le DÉCLARE
 *  (`testModFrom`) : Planification dépense le crédit de Repérage/Infiltration (ADE II 28 l.19/44). PUR. */
function battleTestModPool(mb: MassBattleState, pool: BattleTestModPool): number {
  switch (pool) {
    case 'allyTestMod': return mb.modificateurAllie;
    case 'firstRoundBonus': return mb.firstRoundBonus;
    case 'planningBonus': return mb.planningBonus;
  }
}

/** La ligne du réservoir `pool`, à la fiche de l'Activité qui l'a alimenté quand une seule des Activités menées le pouvait. */
export function lignesDePreparation(mb: MassBattleState, pool: BattleTestModPool, cat: Catalogue): ModLine[] {
  const [source, ...autres] = mb.activitiesDone.filter((id) => feuillesDeLaResolution(activityById(id, cat)?.resolution).some(({ effet }) => effet.type === 'peserSurLaBataille' && effet.target === pool));
  return activityModLines(battleTestModPool(mb, pool), t('mbf.modPrep'), source !== undefined && !autres.length ? { category: 'activities', id: source } : undefined);
}

// ── Les Tests de la bataille : des étapes de la cascade (ADE II 28 l.9-54, ADE II 29 l.3-13 ; LDB 12 l.187-206) ─────────

/** Le Test de Puissance de l'armée `armee`, à sa Puissance courante, sous `surLaCible`. ADE II 29 l.11, l.52 */
export function etapeDePuissance(
  get: Get, kind: typeof BATTLE_ENEMY_HOLD_KIND | typeof BATTLE_CLASH_KIND, armee: MassBattleArmy, surLaCible: ModLine[], stake: StakeRef, meta?: CascadeStepMeta,
): BuiltCascadeStep {
  const cat = get().catalogue;
  return garanti(monoStep({
    id: idDansLaSequence(get, `${kind}-${armee.combatant.id}`, 'test'), kind, label: dataLabel(armee.label), rollLabel: libelleDuTeste({ puissance: true }, cat),
    difficulty: 'intermediaire', stake, monde: dataLabel(armee.label), ligne: { valeur: armyMight(armee), surLaCible }, teste: { puissance: true }, ...(meta ? { meta } : {}),
  }, cat), armee.combatant.id, 'Test de Puissance de l’armée');
}

/** Les voies du Test de l'Activité ou de la Scène `def` à la bataille `mb`, chacune à sa Difficulté (`battleActivityDifficulty`). PUR. */
export const voiesDeBataille = (def: ActivityDef, mb: MassBattleState) => voiesDeclarees(def).map(({ test, difficulty }) => ({ test, difficulty: battleActivityDifficulty(def, mb, difficulty) }));

/** L'étape du Test de bataille de genre `kind` que pose l'Activité ou la Scène `def`, sous le modificateur de situation
 *  `surLaCible`, avec sa conséquence `meta` : tentée par le `groupe`, sur l'une des voies de `def` au choix (`voiesDeBataille`) ; `second`, la seconde lecture du même dé d'un Test combiné. LDB 12 l.187-206 ; ADE II 28 l.19, l.25,
 *  ADE II 28 l.46, ADE II 29 l.7-9, l.13 */
export function etapeDeBataille(
  get: Get, mb: MassBattleState, kind: typeof BATTLE_PREP_KIND | typeof BATTLE_SCENE_KIND | typeof BATTLE_HOLD_KIND | typeof BATTLE_RALLY_KIND, def: ActivityDef, surLaCible: ModLine[], meta: CascadeStepMeta,
  groupe: GroupeDuTest, second?: CascadeSecondRead,
): BuiltCascadeStep {
  const cat = get().catalogue;
  const step = monoStep({
    id: idDansLaSequence(get, kind, 'test'), kind, label: dataLabel(def.label), stake: combatStakeRef(kind, { entryId: def.id }, cat), meta: { activite: def.id, ...meta },
    groupe, test: voiesDeBataille(def, mb), difficulty: DIFFICULTE_PAR_DEFAUT, ligne: { surLaCible }, cadreDuTest: { activite: { id: def.id, milieux: [] } }, ...(second ? { second } : {}),
  }, cat);
  return garanti(step, def.id, 'étape de la bataille');
}

// ── Activités pré-combat (ADE II 28 l.23-54) ──────────────────────────────────────────────────────────────

/** ÉCART (allié − ennemi) d'une mesure d'armée NOMMÉE par une entrée (`difficultyFrom.gap`). PUR. */
function battleMeasureGap(mb: MassBattleState, measure: BattleMeasure): number {
  switch (measure) {
    case 'armyMight': return armyMight(mb.allie) - armyMight(mb.ennemi);
  }
}

/** Difficulté d'une voie du Test d'une Activité/Scène de bataille : DÉRIVÉE de
 *  l'écart d'armées quand l'entrée le DÉCLARE (`difficultyFrom` — Discours inspirant, ADE II 28 l.15),
 *  sinon la sienne, `declaree`. PUR. */
export function battleActivityDifficulty(def: ActivityDef, mb: MassBattleState, declaree: Difficulty): Difficulty {
  const d = def.difficultyFrom;
  return d ? gapDifficulty(battleMeasureGap(mb, d.gap), d.roundTo ?? 1) : declaree;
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

/** Écrit l'AFFECTATION `heroIds` du poste `posteId` ; une liste vide l'efface. */
function ecrireLePoste(get: Get, set: Set, posteId: string, heroIds: string[]): void {
  const mb = get().massBattle!;
  const assignment = { ...mb.assignment };
  if (heroIds.length) assignment[posteId] = heroIds; else delete assignment[posteId];
  set({ massBattle: { ...mb, assignment } });
}

/** Engage une Scène de la SITUATION que `refusDeSceneDeBataille` admet : 'test' → étape de groupe de ses PJ postés ;
 *  'hold' → la même, à laquelle le Test de l'armée ennemie s'oppose ensuite (`opposerLArmee`) ; 'combat'/'threat' → combat tactique. ADE II 29 l.7-9,
 *  ADE II 29 l.52, l.110-112 ; LDB 12 l.187-200 */
function openMassBattleScene(get: Get, set: Set, sceneId: string): void {
  const mb = get().massBattle!;
  const cat = get().catalogue;
  const scene = battleSceneById(sceneId, cat)!;
  if (estUneSceneDeCombat(scene)) { startBattleCombat(get, set, scene); return; }
  ouvrirLEtape(get, set, etapeDeBataille(get, mb, scene.sceneKind === 'hold' ? BATTLE_HOLD_KIND : BATTLE_SCENE_KIND, scene,
    lignesDeMenace(mb, cat), {}, { membres: assignedHeroesFor(mb, get().party, scene.id) }), dataLabel(scene.label));
}

// ── Rassemblement (ADE II 29 l.13) ──────────────────────────────────────────────────────────────

/** Le prochain PJ du Rassemblement : vivant, qui ne l'a pas tenté ce Round. ADE II 29 l.13 */
export function heroDuRassemblement(mb: MassBattleState, party: readonly Combatant[]): Combatant | undefined {
  return party.find((h) => !h.dead && !mb.ralliedHeroes.includes(h.id));
}

/** Ouvre le Rassemblement (`activities.json › rassemblement`) que `refusDeRassemblement` admet, pour le prochain PJ
 *  (`heroDuRassemblement`), entre les Rounds. ADE II 29 l.13 */
function openMassBattleRally(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const def = activityById('rassemblement', get().catalogue);
  if (!def) return;
  const hero = heroDuRassemblement(mb, get().party)!;
  ouvrirLEtape(get, set, etapeDeBataille(get, mb, BATTLE_RALLY_KIND, def, [], {}, groupeDUnSeul(hero)), dataLabel(def.label));
}

// ── Application des issues (les appliers des genres d'étape de la bataille, `TABLES`) ──────────────────

/** Change ensemble la Puissance COURANTE des deux armées : ce que perd l'armée alliée rejoint l'ennemi sous un facteur qui
 *  relève les morts, au-delà de son départ, et `releves` en rend le compte. ADE II 29 l.11, l.26, l.212 */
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

/** L'armée ennemie de `mb` sans les morts relevés : leur Puissance perdue, son départ retrouvé. ADE II 29 l.212 */
export const ennemiSansLesMorts = ({ ennemi, hazard }: MassBattleState, cat: Catalogue): MassBattleArmy =>
  (hazard?.releves ? armeeA(ennemi, hazard.releves.depart, clampMight(armyMight(ennemi) - hazard.releves.puissance), cat) : ennemi);

/** L'entrée du journal de `puissance` morts que le facteur de `mb` a relevés ; aucune sans eux. ADE II 29 l.212 */
const entreesDesReleves = (mb: MassBattleState, puissance: number): EntreeDuJournal[] =>
  (puissance && mb.hazard ? [entreeDeDonnee({ category: 'massBattleHazards', id: mb.hazard.id }, { nature: 'aleaDeBataille', suite: 'releve', puissance })] : []);

/** L'effet de `amount` que porte l'issue de bataille `o`, son camp résolu. */
export const effetDeLIssue = (o: BattleOutcome, amount: number): EffetDeBataille =>
  (o.target === 'might' || o.target === 'startMight' ? { target: o.target, side: campDeLIssue(o), amount } : { target: o.target, amount });

/** Applique une issue de bataille (`BattleOutcome`) de montant `amount` à l'état : delta de Puissance courante/départ ou
 *  modificateur de Test. Retourne l'état muté et l'effet appliqué, son camp résolu. */
export function applyBattleOutcome(mb: MassBattleState, o: BattleOutcome, amount: number, idNeuf: FabriqueDId, cat: Catalogue): { mb: MassBattleState; effet: EffetDeBataille; lignes: EntreeDuJournal[] } {
  const effet = effetDeLIssue(o, amount);
  switch (effet.target) {
    case 'might': {
      const { mb: apres, releves } = varierLesPuissances(mb, { [effet.side]: amount }, idNeuf, cat);
      return { mb: apres, effet, lignes: entreesDesReleves(apres, releves) };
    }
    case 'startMight': return { mb: { ...mb, [effet.side]: armyWithStartMightDelta(mb[effet.side], amount, cat) }, effet, lignes: [] };
    case 'allyTestMod': return { mb: { ...mb, modificateurAllie: mb.modificateurAllie + amount }, effet, lignes: [] };
    case 'firstRoundBonus': case 'planningBonus': return { mb: { ...mb, [effet.target]: mb[effet.target] + amount }, effet, lignes: [] };
  }
}

/** Ce que l'issue `res` de l'Activité `def` pèse sur la bataille `mb` : chaque effet non nul, à son échelle, et les Scènes qu'elle impose (`scenes`). */
export function peserLIssue(mb: MassBattleState, def: ActivityDef, res: BattleResolution, idNeuf: FabriqueDId, cat: Catalogue) {
  const { bataille, scenes } = issueDActivite(def, { issue: res.issue, roll: res.roll, faits: faitsDeLaScene(res) }, cat);
  let next = mb;
  const effets: EffetDeBataille[] = [];
  const lignes: EntreeDuJournal[] = [];
  for (const o of bataille) {
    const amount = battleOutcomeAmount(o, res);
    if (amount === 0) continue;
    const r = applyBattleOutcome(next, o, amount, idNeuf, cat);
    next = r.mb;
    effets.push(r.effet);
    lignes.push(...r.lignes);
  }
  return { mb: next, effets, lignes, scenes: uniq(scenes) };
}

/** Applique l'issue `res` de l'Activité `def` à la bataille (`peserLIssue`), met à jour situation/menaces/agissants pour une Scène. */
export function appliquerLIssue(
  mb: MassBattleState, def: ActivityDef, res: BattleResolution, heroes: string[], isScene: boolean, idNeuf: FabriqueDId, cat: Catalogue,
): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  const { mb: pesee, effets, lignes: lignesDesEffets, scenes: chains } = peserLIssue(mb, def, res, idNeuf, cat);
  const ref = { category: 'activities', id: def.id } as const;
  const lines: EntreeDuJournal[] = [entreeDeCompte({
    flux: 'batailleDeMasse', quoi: 'resolution', ...(isScene ? { scene: ref } : { activite: ref }),
    ...(effets.length ? { effets: [effets[0], ...effets.slice(1)] as const } : { effets: [] as const, reussie: res.issue.reussi }),
    enchaine: chains.map((id) => ({ category: 'activities', id })),
  }), ...lignesDesEffets];
  const next: MassBattleState = {
    ...pesee,
    ...(res.generalDown ? { generalAbattu: true } : {}),
    ...(isScene ? {
      resolvedScenes: uniq([...pesee.resolvedScenes, def.id]),
      actedHeroes: uniq([...pesee.actedHeroes, ...heroes]),
      imposed: uniq([...pesee.imposed, ...chains]),
      // ADE II 29 l.110-112
      activeThreats: def.sceneKind === 'threat' && res.issue.reussi ? pesee.activeThreats.filter((id) => id !== def.id) : pesee.activeThreats,
    } : {}),
  };
  return { mb: next, lines };
}

// ── Scène de COMBAT tactique (ADE II 29 l.28-36/102-116) ─────────────────────────────────────────────────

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

/** Comptage EN DIRECT des touches d'une Scène de COMBAT (ADE II 29 l.30/36) — appelé par `applyAttackResult`. */
export function massBattleTrackHit(get: Get, set: Set, attacker: Combatant, target: Combatant): void {
  const mb = get().massBattle;
  if (!mb?.combatScene) return;
  if (campOf(attacker) !== 'groupe' || !adverseAuGroupe(campOf(target)) || isStructure(target)) return;
  const cs = mb.combatScene;
  const hitters = cs.hitters.includes(attacker.id) ? cs.hitters : [...cs.hitters, attacker.id];
  set({ massBattle: { ...mb, combatScene: { ...cs, hits: cs.hits + 1, hitters } } });
}

/** Reprise après une Scène de COMBAT (appelée par la sortie de la victoire et de la défaite) : applique la
 *  réduction/malus de Puissance selon l'issue, puis revient à la vue de bataille. */
export function massBattleResumeCombat(get: Get, set: Set, kills: number, outcome: IssueDuCamp = 'victoire'): void {
  const mb = get().massBattle;
  if (!mb?.combatScene) return;
  const cat = get().catalogue;
  const scene = battleSceneById(mb.combatScene.sceneId, cat);
  const cs = mb.combatScene;
  let next: MassBattleState = { ...mb, combatScene: undefined };
  const lines: EntreeDuJournal[] = [];
  if (scene) {
    const res: BattleResolution = outcome === 'victoire'
      // ADE II 29 l.116
      ? { issue: issueSansJet(true, 0, cat), roll: null, hits: cs.hits, kills, generalDown: scene.contre === 'chef', intervention: cs.hitters.length > 1, combat: true }
      : { issue: issueSansJet(false, 0, cat), roll: null, hits: cs.hits, kills: 0, generalDown: false, intervention: cs.hitters.length > 1, combat: true };
    const applied = appliquerLIssue(next, scene, res, cs.hitters, true, get().forgerUnId, cat);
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

// ── Aléa, Test spectaculaire, Rounds, issue (ADE II 29 l.11-15/200) ──────────────────────────────────────

/** Refus de poser un facteur environnemental, tiré ou choisi : un seul pèse à la fois. ADE II 29 l.200 */
export function refusDAlea(s: Pick<Jeu, 'massBattle'>, cat: Catalogue): RaisonDuRefus | null {
  const mb = s.massBattle;
  if (!mb || mb.phase !== 'round') return { motif: 'aleaHorsRound' };
  if (mb.awaitingNext) return { motif: 'roundJoue' };
  return mb.hazard ? { motif: 'aleaDejaPose', alea: dataLabel(rangeeDeLAlea(mb.hazard, cat).label) } : null;
}

/** Pose le facteur environnemental `h`, que `refusDAlea` admet : la Scène qui y met fin rejoint la situation. ADE II 29 l.200-213 */
export function poserLAlea(get: Get, set: Set, h: HazardRow): void {
  const mb = get().massBattle!;
  const posee: MassBattleState = { ...mb, hazard: { id: h.id } };
  set({ massBattle: { ...posee, situation: uniq([...mb.situation, ...sceneDeFin(posee, get().catalogue)]) } });
  get().ecrireAuJournal(entreeDeDonnee({ category: 'massBattleHazards', id: h.id }, { nature: 'aleaDeBataille' }));
}

/** Ouvre le tirage du facteur environnemental du Round (ADE II 29 l.200-202). */
function tirerLAlea(get: Get, set: Set): void {
  const { catalogue } = get();
  const stake = combatStakeRef(BATTLE_HAZARD_KIND, undefined, catalogue);
  const label = t('mbf.facteurEnvironnemental');
  ouvrirLEtape(get, set, garanti(tableStep({
    id: idDansLaSequence(get, BATTLE_HAZARD_KIND, 'test'), kind: BATTLE_HAZARD_KIND, worldOwner: true, icon: 'navigation/des', label, table: { tableId: BATTLE_HAZARD_KIND }, stake,
  }), BATTLE_HAZARD_KIND, 'tirage du facteur environnemental'), label);
}

/** Refus du Test spectaculaire de Puissance du Round : déjà joué, le Round suivant attend. ADE II 29 l.11-15 */
export function refusDeMelee(s: Pick<Jeu, 'massBattle'>): RaisonDuRefus | null {
  return s.massBattle?.awaitingNext ? { motif: 'roundJoue' } : null;
}

/** Les choix de la bataille, chacun admis par `refusDuChoix` : la Scène engagée (ADE II 29 l.7-9), le Test
 *  spectaculaire (ADE II 29 l.11), le Rassemblement (l.13), le PJ posté ou retiré d'un poste (ADE II 28 l.25, ADE II 29 l.7-9), et le facteur
 *  environnemental, tiré (`null`) ou choisi (ADE II 29 l.200). */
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
 *  préparation et le facteur environnemental. PUR. ADE II 27 l.41-42, ADE II 28 l.15, l.25, ADE II 29 l.213 */
function lignesDuChoc(mb: MassBattleState, camp: Equipe, cat: Catalogue): ModLine[] {
  const rangee = camp === 'allie' ? aleaQuiPese({ massBattle: mb, catalogue: cat })?.rangee : undefined;
  return [
    ...(camp === 'allie' ? [...lignesDePreparation(mb, 'allyTestMod', cat), ...(mb.round === 1 ? lignesDePreparation(mb, 'firstRoundBonus', cat) : [])] : []),
    ...(rangee?.puissance ? activityModLines(rangee.puissance, dataLabel(rangee.label), { category: 'massBattleHazards', id: rangee.id }) : []),
    ...(mb.lignes?.[camp] ?? []),
  ];
}

/** La somme de ce qui s'ajoute au Test spectaculaire de l'armée `camp` à ce Round (`lignesDuChoc`). PUR. */
export const bonusDuChoc = (mb: MassBattleState, camp: Equipe, cat: Catalogue): number => lignesDuChoc(mb, camp, cat).reduce((somme, l) => somme + l.value, 0);

/** Ouvre le Test spectaculaire de Puissance du Round : celui de chaque armée, à sa Puissance courante (`lignesDuChoc`).
 *  ADE II 29 l.11 */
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
 *  rencontre pour les soins et les doses des héros (`compteursDeRencontreRemis`). ADE II 29 l.11-13, l.206-207, l.212 */
export function appliquerLeChoc(get: Get, set: Set, allie: CascadeRoll, ennemi: CascadeRoll): { applique: Applique; insert: BuiltCascadeStep[] } {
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
 *  troupe alliée ; rien sans lui. ADE II 29 l.206-207 */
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

/** Joue `flow` du facteur `rangee` pour les héros, sous le premier vivant. ADE II 29 l.206-207 */
export const jouerPourLesHeros = (get: Get, set: Set, rangee: HazardRow, flow: Flow): { applique: Applique } =>
  jouerLeFlowDeLaCompagnie(get, set, get().party.find((h) => !h.dead), flow, rangee.label);

/** Le facteur que joue l'étape `step` de la fin du Round. */
export const aleaDeLEtape = (get: Get, step: CascadeStep): HazardRow => garanti(entreeDe('massBattleHazards', step.meta?.alea, get().catalogue), step.id, 'aléa de bataille');

/** Une armée de la bataille `mb` est-elle détruite ? ADE II 27 l.5, ADE II 29 l.15 */
const uneArmeeDetruite = (mb: MassBattleState): boolean => isDestroyed(armyMight(mb.allie)) || isDestroyed(armyMight(mb.ennemi));

/** Le Round joué de la bataille `mb` est-il son dernier ? ADE II 29 l.15 */
export const dernierRoundJoue = (mb: MassBattleState): boolean => !!mb.awaitingNext && (mb.round >= mb.plannedRounds || uneArmeeDetruite(mb));

/** Termine la bataille sur son issue ; l'armée alliée vaincue choisit de fuir ou de tenir (`choixDuVaincu`). ADE II 29 l.15 */
function terminerLaBataille(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const finie: MassBattleState = { ...mb, awaitingNext: false, phase: 'over', outcome: battleOutcome(armyMight(mb.allie), armyMight(mb.ennemi)) };
  set({ massBattle: finie });
  const choix = finie.outcome === 'ennemi' && !uneArmeeDetruite(finie) ? choixDuVaincu(get) : undefined;
  if (choix) ouvrirLEtape(get, set, choix, t('mbf.choixDuVaincu'));
  else {
    get().ecrireAuJournal(clotureDeLaBataille(finie, uneArmeeDetruite(finie)));
    offrirLAnimositeDeLaBataille(get, set, finie);
  }
}

/** Une bataille perdue offre à chaque héros l'Animosité envers les Groupes de l'armée ennemie. ADE II 29 l.77 */
const offrirLAnimositeDeLaBataille = (get: Get, set: Set, { outcome, adversaires = [] }: MassBattleState): void => {
  if (outcome === 'ennemi') offrirLAnimositeDuVaincu(get, set, adversaires.map(({ id }) => id));
};

/** La clôture de la bataille `mb` au journal, son armée vaincue `detruite` ou en fuite. ADE II 29 l.15 */
const clotureDeLaBataille = (mb: MassBattleState, detruite: boolean): EntreeDuJournal => entreeDeJalon({
  flux: 'batailleDeMasse', moment: 'cloture', issue: garanti(mb.outcome, BATTLE_ROUT_KIND, 'issue de la bataille'),
  allie: { id: mb.allie.combatant.id, nom: mb.allie.label }, ennemi: { id: mb.ennemi.combatant.id, nom: mb.ennemi.label }, detruite,
});

/** Le choix de l'armée alliée vaincue, que prend le premier héros vivant ; `undefined` sans lui : elle fuit. ADE II 29 l.15 */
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

/** L'armée alliée vaincue tient, et elle est détruite, ou fuit avec la Puissance qui lui reste. ADE II 29 l.15 */
export function appliquerLeChoixDuVaincu(get: Get, set: Set, tient: boolean): Applique {
  const mb = garanti(get().massBattle, BATTLE_ROUT_KIND, 'bataille perdue');
  const finie = tient ? { ...mb, allie: armyWithMightDelta(mb.allie, -armyMight(mb.allie), get().forgerUnId, get().catalogue), aTenu: true as const } : mb;
  set({ massBattle: finie });
  offrirLAnimositeDeLaBataille(get, set, finie);
  return [clotureDeLaBataille(finie, tient)];
}

/** Ce qui ferme le passage au Round suivant, la validation de la bataille : la préparation, la bataille terminée, ou
 *  le Test spectaculaire du Round encore à jouer. ADE II 29 l.11-15 */
export function fermetureDuRoundSuivant(s: Pick<Jeu, 'massBattle'>): FermetureDuJet | null {
  const mb = s.massBattle;
  if (mb?.phase === 'prep') return 'preparationDeBataille';
  if (mb?.phase === 'over') return 'batailleTerminee';
  return mb?.awaitingNext ? null : 'testSpectaculaireDu';
}

/** Passe au Round suivant : compose la nouvelle SITUATION et réinitialise l'état par-Round ; le facteur environnemental qui
 *  finissait ne pèse plus. ADE II 29 l.15, l.211 */
function passerAuRoundSuivant(get: Get, set: Set): void {
  const mb = get().massBattle!;
  const fini = mb.hazard?.finApres !== undefined && mb.hazard.finApres <= mb.round ? mb.hazard : undefined;
  set({ massBattle: {
    ...mb, round: mb.round + 1, situation: [], resolvedScenes: [], actedHeroes: [], assignment: {}, ralliedHeroes: [], hazard: fini ? undefined : mb.hazard, awaitingNext: false, choc: undefined,
  } });
  if (fini) get().ecrireAuJournal(entreeDeDonnee({ category: 'massBattleHazards', id: fini.id }, { nature: 'aleaDeBataille', suite: 'fini', puissance: 0 }));
  configurerLeTerrain(get, set);
}

/** La validation de la bataille (`fermetureDuRoundSuivant`) : le Round suivant, ou après le dernier son issue. ADE II 29 l.15 */
export function validationsDeBatailleDeMasse(get: Get, set: Set) {
  return { batailleDeMasse: () => (dernierRoundJoue(get().massBattle!) ? terminerLaBataille : passerAuRoundSuivant)(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Ferme la bataille et revient au jeu, puis joue sa suite (`MassBattleState.suite`) ; les morts relevés ne comptent plus.
 *  ADE II 29 l.212 */
export function cloreLaBataille(get: Get, set: Set): void {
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
