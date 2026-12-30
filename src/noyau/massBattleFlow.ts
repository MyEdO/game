/**
 * Combat de masse / Puissance de Bataille — orchestration (ADE II 26-29, l.13-321).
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
import { entreeDeCompte, entreeDeRefus, type DetailDeDonnee, type EffetDeBataille, type EntreeDuJournal, entreeDeDonnee } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { type Combatant } from '../engine/types';
import { ecrireActeur } from './monde/combatants';
import { isOutOfAction } from '../engine/poseDesEtats';
import { meilleurTestDe, peutTenter, type TestDesigne } from '../engine/skills';
import { libelleDuTeste, ouvrirLEtape } from './rollSeam';
import { groupeDUnSeul, participantsDuJet, type GroupeDuTest } from './jetDeGroupe';
import { rollStep } from './jetMonte';
import { oppositionDeLEtape } from './jetDeLEtape';
import { issueDeLEtape } from './combat/jetDuTestDeclenche';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeRoll, CascadeSecondRead, CascadeStep } from './pendings/cascade';
import { secondeLecture } from './testCombine';
import type { OpposedFreeze } from './pendings/gels';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { inanimateCombatant } from '../engine/inanimate';
import { applyOps } from '../engine/ops';
import { bonus, effectiveChar } from '../engine/characteristics';
import { catalogueDu } from '../engine/catalogueDu';
import { type Equipe } from '../engine/relations';
import { emitCombatEvent } from './combatEvents';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Applique } from '../engine/faits';
import { hydrateTR, estJete } from '../engine/tests';
import { isAstoundingSuccess } from '../engine/paliersDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import {
  activityById,
  activitiesFor,
  activityModLines,
  voiesCombinees,
  matchBattleOutcomes,
  battleOutcomeAmount,
  type BattleResolution,
  type BattleTestModPool,
} from '../engine/activities';
import { testsDeLActivite, type ActivityDef } from '../engine/equipageDEtape';
import { depenserDesActivites } from './opsDIntermede';
import {
  estUneSceneDeCombat,
  rallyHealAmount,
  battleHazard,
  clampMight,
  initHoldState,
  resolveHoldRound,
  holdEnemyBonus,
  scenesSansRencontre,
  type IssueDeLaBataille,
  type BattleHold,
  type MassBattleSpec,
  deDAleaDeBataille,
} from '../engine/massBattle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { rangeeDeLAlea } from './aleaDeBataille';
import { refusDActivite } from './verdictsDInterlude/revenus';
import { type EtatDInterlude } from './verdictsDInterlude/etat';
import { refuseSi } from './verrousDeFiche';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import { nomDe } from '../engine/nom';
import {
  aleaDeLEtape,
  appliquerLeChoc,
  appliquerLeChoixDuVaincu,
  applyBattleBands,
  applyBattleOutcome,
  assignedHeroesFor,
  battleActivityDifficulty,
  battleSceneById,
  cloreLaBataille,
  configurerLeTerrain,
  ennemiSansLesMorts,
  etapeDeBataille,
  etapeDePuissance,
  heroDuRassemblement,
  jouerPourLesHeros,
  type LignesDesArmees,
  type MassBattleArmy,
  type MassBattleState,
  massBattleThreatPenalty,
  poserLAlea,
  poserLaSituation,
  sceneDeFin,
  type SuiteDeBataille,
  uniq,
} from './chocDeBataille';
import {
  BATTLE_CLASH_KIND,
  BATTLE_ENEMY_HOLD_KIND,
  BATTLE_HAZARD_KIND,
  BATTLE_HOLD_KIND,
  BATTLE_PREP_KIND,
  BATTLE_RALLY_KIND,
  BATTLE_ROUND_END_KIND,
  BATTLE_ROUT_KIND,
  BATTLE_SCENE_KIND,
  BATTLE_SITUATION_KIND,
  BATTLE_TROOP_KIND,
} from './genresDeLaBataille';
import { type TableStepDef } from './tableDEtape';
import { memoParIdentite } from '../lib/memoParIdentite';

/** Construit le Combattant inanimé d'une armée depuis sa Puissance de départ (`wounds.current = wounds.max
 *  = startMight`). `inert:true` : la perte de Blessures ne déclenche AUCUNE conséquence de créature. */
function makeArmy(name: string, startMight: number, cat: Catalogue): MassBattleArmy {
  const m = clampMight(startMight);
  return {
    label: name,
    combatant: inanimateCombatant({ id: `army-${name}`, label: name, refId: 'mass-army', bodyShape: 'army', hull: { e: 0, woundsB: m }, inert: true }, cat),
  };
}

/** Ce que rend une bataille finie : son issue, la Puissance de départ et finale de chaque armée, si le général ennemi y est
 *  tombé, et si l'armée alliée vaincue a tenu. ADE II 27 l.5, ADE II 29 l.15, l.99, l.116 */
export interface BatailleRendue { issue: IssueDeLaBataille; puissances: Readonly<Record<Equipe, { depart: number; finale: number }>>; generalAbattu: boolean; aTenu: boolean }

// ── Catalogues data-driven des Activités/Scènes de bataille (`activities.json`) ────────────────────

/** Toutes les Activités de PRÉPARATION (contexte 'bataille'). */
const PREP_ACTIVITIES = (cat: Catalogue): ActivityDef[] => activitiesFor('bataille', cat);
/** Toutes les Scènes de Round (contexte 'bataille-round'). */
const ROUND_SCENES = (cat: Catalogue): ActivityDef[] => activitiesFor('bataille-round', cat);
/** Les cibles d'une ancre de bataille (`Scene.stations[].sceneId`), chacune son id et son libellé : les Scènes de
 *  Round du catalogue, le seul espace d'ids que `battleScenesToStations` résout (`battleSceneById`), jamais les Scènes
 *  du projet. */
export const ciblesDAncreDeBataille = (cat: Catalogue = catalogueDuProcessus()): { id: string; label: string }[] => ROUND_SCENES(cat).map((def) => ({ id: def.id, label: def.label }));
/** Activité de préparation par id (repli undefined). */
export function battleActivityById(id: string, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined {
  const d = activityById(id, cat);
  return d?.contexts.includes('bataille') ? d : undefined;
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
  // ADE II 29 l.7-9, l.13-15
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

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  BATTLE_SITUATION_KIND, BATTLE_PREP_KIND, BATTLE_SCENE_KIND, BATTLE_ENEMY_HOLD_KIND, BATTLE_HOLD_KIND, BATTLE_CLASH_KIND, BATTLE_ROUND_END_KIND, BATTLE_TROOP_KIND, BATTLE_ROUT_KIND, BATTLE_RALLY_KIND, BATTLE_HAZARD_KIND,
] as const;

/** Héros éligibles au SOUTIEN d'une Activité de préparation : ceux que `refusDActivite` laisse agir (budget
 *  UNIQUE d'interlude, LDB 23 l.5 / ADE II 28 l.9). Sans interlude ouvert, personne. */
function budgetedParty(s: EtatDInterlude): Combatant[] {
  return s.party.filter((h) => refusDActivite(s, h.id) === null);
}

/** Valeur COURANTE d'un réservoir de modificateur de Test d'armée, lu par l'Activité qui le DÉCLARE
 *  (`testModFrom`) : Planification dépense le crédit de Repérage/Infiltration (ADE II 28 l.19/44). PUR. */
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
 *  d'interlude : déjà réalisées (anti-répétition, ADE II 28 l.11) ou verrouillées par un prérequis (Infiltration ⇐
 *  Planification ADE II 28 l.19 ; Sabotage ⇐ Repérage ADE II 28 l.48). L'affichage rend l'entrée DÉSACTIVÉE avec la raison. */
export function battlePrepEntries(mb: MassBattleState, cat: Catalogue = catalogueDuProcessus()): BattlePrepEntry[] {
  const flags = prepFlags(mb);
  const defs = PREP_ACTIVITIES(cat);
  return defs.map((def) => {
    const done = mb.activitiesDone.includes(def.id);
    const missing = (def.requires ?? []).find((f) => !flags.has(f));
    return { def, done, blocked: missing ? { motif: 'preparationRequise', prerequis: missing } : null };
  });
}

/** Refus d'entreprendre la préparation `def` mené par `hero` : déjà réalisée (ADE II 28 l.11), prérequis manquant
 *  (`battlePrepEntries`, ADE II 28 l.19/48), puis un meneur qui ne peut pas tenter le Test (`peutTenterAction`).
 *  Verdict UNIQUE d'`openMassBattleActivity` et du volet ; l'Activité restante se juge à part
 *  (`refusDActivite`). ADE II 28 l.9-11, LDB 09 l.30 */
export function refusDePrepaDeBataille(mb: MassBattleState, hero: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const entry = battlePrepEntries(mb, cat).find((e) => e.def.id === def.id);
  if (entry?.done) return { motif: 'prepDone' };
  return entry?.blocked ?? (peutTenterAction(hero, def, cat) ? null : refusTenterAction([hero], def));
}

/** Les postes de la bataille où se postent les PJ : en préparation, les Activités soutenables non réalisées
 *  (ADE II 28 l.11, l.25) ; au Round, les Scènes de la situation qu'un PJ tente, ni résolues, ni après le Test
 *  spectaculaire (ADE II 29 l.7-11). */
export function postesDeBataille(mb: MassBattleState, cat: Catalogue = catalogueDuProcessus()): ActivityDef[] {
  if (mb.phase === 'prep') return battlePrepEntries(mb, cat).filter((e) => e.def.assisted && !e.done).map((e) => e.def);
  if (mb.phase !== 'round' || mb.awaitingNext) return [];
  return mb.situation.map((id) => battleSceneById(id, cat)).filter((d): d is ActivityDef => !!d && !estUneSceneDeCombat(d) && !mb.resolvedScenes.includes(d.id));
}

/** Les PJ qui se postent, aucun hors de combat (`isOutOfAction`) : en préparation, tous ; au Round, ceux qui n'ont pas agi ce Round (`herosLibres`). */
export const herosQuiSePostent = (mb: MassBattleState, party: readonly Combatant[]): Combatant[] =>
  (mb.phase === 'prep' ? party : herosLibres(mb, party)).filter((h) => !isOutOfAction(h));

/** Le Personnage peut-il TENTER le Test de cette action de bataille ? La lame qu'elle exige, les deux compétences d'un Test
 *  combiné, l'une des compétences au choix sinon. LDB 09 l.30, LDB 12 l.202-206, ADE II 28 l.19, ADE II 29 l.209. */
export function peutTenterAction(c: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (def.lame && !c.items?.some((it) => it.bladed && !it.destroyed)) return false;
  const tentable = (test: TestDesigne): boolean => peutTenter(c, test, cat);
  const tests = testsDeLActivite(def);
  if (def.combined) return voiesCombinees(tests).some((voie) => voie.every(tentable));
  return tests.length ? tests.some(tentable) : peutTenter(c, undefined, cat);
}

/** Refus NOMMÉ d'une action de bataille que ses postés `posted` ne peuvent tenter (`peutTenterAction`).
 *  ADE II 28 l.9, ADE II 29 l.7 ; LDB 09 l.30. */
export function refusTenterAction(posted: Combatant[], def: ActivityDef): RaisonDuRefus {
  return { motif: 'postedCannot', qui: posted.map(nomDe), action: dataLabel(def.label) };
}

/** Refus NOMMÉ de l'action sans PJ posté, ou que ses postés ne peuvent tenter ; `null` sinon. ADE II 29 l.9 */
function battleActionRefus(mb: MassBattleState, party: Combatant[], def: ActivityDef, cat: Catalogue): RaisonDuRefus | null {
  const posted = assignedHeroesFor(mb, party, def.id);
  if (!posted.length) return { motif: 'aucunPoste', action: dataLabel(def.label) };
  return posted.some((c) => peutTenterAction(c, def, cat)) ? null : refusTenterAction(posted, def);
}

/** L'étape du Test d'une Activité de bataille pré-combat (Planification/Infiltration/… ADE II 28 l.23-50) MENÉE par `hero`. Un
 *  Test COMBINÉ (Infiltration/Repérage, `def.combined`) confronte UN jet aux DEUX compétences du meneur ; une Activité
 *  SOUTENABLE (`def.assisted`, Planification ADE II 28 l.25) se tente avec les PJ postés qui gardent une Activité, le plus fort
 *  jetant. `null` = le meneur ne peut tenter aucun Test. ADE II 28 l.9, LDB 09 l.30, LDB 12 l.187-206. */
function preJetDePreparation(get: Get, mb: MassBattleState, hero: Combatant, def: ActivityDef): BuiltCascadeStep | null {
  const s = get();
  const cat = catalogueDu(s);
  // ADE II 28 l.15, l.19, l.44
  const mod = def.testModFrom ? battleTestModPool(mb, def.testModFrom) : 0;
  const surLaCible = activityModLines(mod, mod ? t('mbf.modPrep') : undefined);
  const tests = testsDeLActivite(def);
  const etape = (groupe: GroupeDuTest, ...voies: [tests?: TestDesigne[], second?: CascadeSecondRead]) => etapeDeBataille(get, mb, BATTLE_PREP_KIND, def, surLaCible, { heroId: hero.id }, groupe, ...voies);
  if (def.combined) {
    const voies = voiesCombinees(tests).filter((v) => v.every((test) => peutTenter(hero, test, cat)));
    if (!voies.length) return null;
    const [[, commun]] = voies;
    const difficulty = battleActivityDifficulty(def, mb, commun);
    return etape(groupeDUnSeul(hero), voies.map(([test]) => test), secondeLecture({ actor: hero, teste: commun, difficulty, surLaCible }, cat));
  }
  if (def.assisted) return etape({ membres: [hero, ...assignedHeroesFor(mb, budgetedParty(s), def.id).filter((h) => h.id !== hero.id)] });
  // ADE II 28 l.19, l.46, l.50
  return tests.some((test) => peutTenter(hero, test, cat)) ? etape(groupeDUnSeul(hero)) : null;
}

/** Ouvre le Test d'une Activité de bataille pré-combat MENÉE par `heroId` (`preJetDePreparation`). Le meneur sans
 *  Activité restante ou qui ne peut pas tenter le Test est refusé, jamais remplacé. ADE II 28 l.9, LDB 09 l.30 */
export function openMassBattleActivity(get: Get, set: Set, heroId: string, activityId: string): void {
  const mb = get().massBattle;
  const cat = get().catalogue;
  const def = battleActivityById(activityId, cat);
  const hero = get().party.find((h) => h.id === heroId);
  if (!mb || mb.phase !== 'prep' || !def || !hero) return;
  if (refuseSi(get, set, (s) => refusDePrepaDeBataille(mb, hero, def, cat) ?? refusDActivite(s, heroId))) return;
  const step = preJetDePreparation(get, mb, hero, def);
  if (step) ouvrirLEtape(get, set, step, dataLabel(def.label));
}

// ── Scènes cinématiques (ADE II 29 l.7-116) ──────────────────────────────────────────────────────────────

/** Les PJ vivants qui n'ont pas encore agi ce Round. ADE II 29 l.7-9 */
export const herosLibres = (mb: MassBattleState, party: readonly Combatant[]): Combatant[] => party.filter((h) => !h.dead && !mb.actedHeroes.includes(h.id));

/** Le Test que `hero` ferait posté à la Scène `def` : celle de ses voies qu'il réussit le mieux et la cible de son dé, la
 *  Menace comptée ; `null` : il n'en tente aucune. ADE II 29 l.7-9, l.110 */
export function testDuPoste(mb: MassBattleState, hero: Combatant, def: ActivityDef, cat: Catalogue): { test: string; cible: number } | null {
  const tests = testsDeLActivite(def), choisi = meilleurTestDe(hero, tests, undefined, cat);
  if (!choisi) return null;
  const ligne = rollStep({ actor: hero, test: choisi.test, difficulty: battleActivityDifficulty(def, mb, choisi.test), surLaCible: activityModLines(massBattleThreatPenalty(mb, cat), t('mbf.modThreat')) }, cat);
  return { test: libelleDuTeste(choisi.test, cat), cible: ligne.target };
}

/** Raison du refus d'engager la Scène `sceneId`, ou `null` — verdict UNIQUE du choix `batailleDeMasse.scene` et
 *  de ce qu'un hôte montre : une Scène de la situation du Round, ni déjà résolue, ni après le Test spectaculaire ; une
 *  Scène de combat engage tout le groupe ; une autre attend un PJ libre qui puisse la tenter, et une position
 *  rompue ne se tient plus. ADE II 29 l.7-9, l.52 */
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

/** Raison du refus du Rassemblement (entre les Rounds, un PJ qui ne l'a pas tenté), ou `null` — verdict
 *  UNIQUE du choix `batailleDeMasse.rallier`. ADE II 29 l.13 */
export function refusDeRassemblement(s: Pick<Jeu, 'massBattle' | 'party'>): RaisonDuRefus | null {
  const mb = s.massBattle;
  if (!mb || mb.phase !== 'round' || !mb.awaitingNext) return { motif: 'rallyHorsPhase' };
  return heroDuRassemblement(mb, s.party) ? null : { motif: 'rallyNobody' };
}

/** ADE II 29 l.99, l.108 */
function testResolution(issue: BattleResolution['issue'], roll: number, def: Pick<ActivityDef, 'generalDownOn'>, cat: Catalogue): BattleResolution {
  const generalDown = def.generalDownOn === 'stupefying'
    ? isAstoundingSuccess(issue.reussi, issue.sl, getTestPolicy(cat).paliers)
    : issue.reussi && def.generalDownOn === 'success';
  return { issue, roll, hits: 0, kills: 0, generalDown, intervention: false, combat: false };
}

/** ADE II 29 l.52-54 */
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
    // ADE II 29 l.54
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
 *  `interlude-assister-coute-un-creneau`. ADE II 28 l.9-50 ; LDB 23 l.5 ; LDB 12 l.187-200 */
function appliquerLaPreparation(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const mb = garanti(get().massBattle, step.id, 'bataille de la préparation');
  const def = garanti(battleActivityById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Activité de préparation');
  const issue = issueDeLEtape(step, step.result, cat); // ADE II 28 l.19, l.46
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
 *  pour la seule armée alliée. Aucun effet sur un autre. ADE II 29 l.205-213 */
function mettreFinALAlea(mb: MassBattleState, scene: ActivityDef, cat: Catalogue): { mb: MassBattleState; lines: EntreeDuJournal[] } {
  const { hazard } = mb;
  if (!hazard || !sceneDeFin(mb, cat).includes(scene.id)) return { mb, lines: [] };
  const { rounds, resteALEnnemi } = garanti(rangeeDeLAlea(hazard, cat).fin, hazard.id, 'fin du facteur');
  const dit = (detail: Extract<DetailDeDonnee, { nature: 'aleaDeBataille' }>) => [entreeDeDonnee({ category: 'massBattleHazards', id: hazard.id }, detail)];
  if (resteALEnnemi) return { mb: { ...mb, hazard: { ...hazard, ennemiSeul: true } }, lines: dit({ nature: 'aleaDeBataille', suite: 'surLEnnemi' }) };
  if (rounds !== undefined) return { mb: { ...mb, hazard: { ...hazard, finApres: mb.round + rounds } }, lines: dit({ nature: 'aleaDeBataille', suite: 'finira', rounds }) };
  return { mb: { ...mb, ennemi: ennemiSansLesMorts(mb, cat), hazard: undefined }, lines: dit({ nature: 'aleaDeBataille', suite: 'fini', puissance: hazard.releves?.puissance ?? 0 }) };
}

/** Les participants `ids` d'une Scène ont traversé le champ de bataille : `onDeplacement` joue pour chacun. ADE II 29 l.7,
 *  ADE II 29 l.205, l.211 */
function traverserLeChamp(get: Get, set: Set, ids: readonly string[]): void {
  for (const self of get().party.filter((h) => ids.includes(h.id) && !isOutOfAction(h, get().catalogue))) {
    emitCombatEvent('onDeplacement', { get, set, battle: null, self, sink: (entree) => get().ecrireAuJournal(entree) });
  }
}

/** L'application de la Scène de Test jetée `step` : le delta de Puissance de son issue, et la fin du facteur qu'elle lève ;
 *  chacun de ses participants a agi ce Round, et traversé le champ. ADE II 29 l.7-116, l.205-213 */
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
 *  déjà tenus : elle l'initie, et n'ouvre qu'une fois le leur joué. ADE II 29 l.52-54 ; LDB 12 l.160 ; fiche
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
 *  `tenue` : son DR net accumule le Point de rupture ; chacun des participants a agi ce Round, et traversé le champ. ADE II 29 l.52-54,
 *  ADE II 29 l.205, l.211 ; LDB 12 l.160 */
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

/** L'application du Rassemblement jeté `step` : le Test de Résistance guérit son héros, pas l'armée. ADE II 29 l.13 */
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

export function creerActionsDeBatailleDeMasse(get: Get, set: Set) {
  return {
    // Combat de masse / Puissance de Bataille (ADE II 26-29) — flux d'orchestration + jet de PJ différé.
    amorcerLaBataille: (spec, suite, lignes) => amorcerLaBataille(get, set, spec, suite, lignes),
    engagerLaBataille: () => engagerLaBataille(get, set),
    menerLActionDeBataille: (heroId, activityId) => openMassBattleActivity(get, set, heroId, activityId),
  } satisfies FabriqueDuNoyau;
}

export function sortiesDeBatailleDeMasse(get: Get, set: Set) {
  return { batailleDeMasse: () => cloreLaBataille(get, set) } satisfies Partial<SortiesDeFenetre>;
}

/** La table des facteurs environnementaux. ADE II 29 l.202-213 */
const tablesDeBataille = memoParIdentite((cat: Catalogue): ReadonlyMap<string, TableStepDef> => {
  const die = deDAleaDeBataille(cat);
  if (!die) return new Map();
  return new Map([[BATTLE_HAZARD_KIND, {
    label: t('mbf.facteurEnvironnemental'), die, rows: collectionDuCatalogue('massBattleHazards', cat).map(({ id, min, max }) => ({ id, min, max })),
    lines: (de) => [dataLabel(battleHazard(de, cat).label)],
  }]]);
});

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
    /** ADE II 29 l.206-207 */
    [BATTLE_ROUND_END_KIND]: (get, set, step) => {
      const rangee = aleaDeLEtape(get, step);
      return jouerPourLesHeros(get, set, rangee, garanti(rangee.finDeRound, rangee.id, 'fin de Round du facteur'));
    },
    /** ADE II 29 l.207 */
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
