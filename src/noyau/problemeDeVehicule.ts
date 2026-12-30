/**
 * LES PROBLÈMES DE VÉHICULE : leur table, l'allure qu'ils laissent au véhicule et ce qu'ils infligent à ceux qu'il porte,
 * pour l'allure forcée (`travelFlow.ts`), la poursuite (`poursuiteComplexe.ts`) et le combat (op `subirUnProbleme`) ; et le
 * jeu d'un coup à plusieurs victimes, qu'un Critique de coque partage (`critiqueDeNavire.ts`). EDOC 044 l.72-105 ;
 * SWC 05 l.67, l.91-95, l.159-174
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { etatAZeroTenu } from '../engine/shipBuild';
import { hasCondition, tickDurations } from '../engine/conditions';
import { isOutOfAction, retirerLEtat } from '../engine/poseDesEtats';
import { estVoieTerrestre, isVehicle, seDeplace } from '../engine/coque';
import { spellOps, type FlowTestNode } from '../engine/flowCore';
import { entreeDeConsequencePerdue, entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { maxBy } from '../engine/pick';
import { rangeesDeRegle } from '../engine/reglesChiffrees';
import { applyCrewHit, coupDeRangee } from '../engine/shipCritical';
import { peutTenter, testValue, type TestDesigne } from '../engine/skills';
import { findTableEntry } from '../engine/tables';
import { vehicleProblemDie } from '../engine/travelTables';
import type { Combatant, Difficulty } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { accueilDuMonde } from './sequenceOuverte';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { bandeTriggeredTest } from './combat/testsSubis';
import { MAIN_RENDUE } from './effets/marche';
import { cloturer, comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { ctxRepris, jouerDesOps, porterOpsCtx } from './effets/ops';
import { drainPendingLog, enfilerAuJournal, entreesDe } from './effets/journal';
import { emitCombatEvent } from './combatEvents';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { actorIn, inBattleId, porteurParId } from './monde/combatants';
import { garderLaCoque } from './monde/coqueDeCampagne';
import { vehiculeDeBord } from './monde/shipPostes';
import type { Cloture } from './pendings/cloture';
import { tableStep } from './etapesATable';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { TravelPlan } from './devisDeTrajet';

const VEHICULE_ENDOMMAGE = 'vehicule-endommage';
const VEHICULE_FORCE = 'vehicule-force';
const VEHICULE_HORS_D_USAGE = 'vehicule-hors-d-usage';

/** Le véhicule du trajet `plan` ne roule qu'au pas. EDOC 044 l.93 */
export const vehiculeAuPas = (plan: TravelPlan, cat: Catalogue): boolean =>
  !!plan.vehicle && hasCondition(plan.vehicle, VEHICULE_ENDOMMAGE, cat);

/** Le véhicule du trajet `plan`, endommagé, a dépassé le pas : son délai court. EDOC 044 l.99 */
export const vehiculeForce = (plan: TravelPlan, cat: Catalogue): boolean =>
  !!plan.vehicle && hasCondition(plan.vehicle, VEHICULE_FORCE, cat);

/** `vehicule` est hors d'usage, ou une épave. EDOC 044 l.87, l.93 ; SWC 05 l.95 ; EW 19 l.122 */
const vehiculeCasse = (vehicule: Combatant, cat: Catalogue): boolean =>
  hasCondition(vehicule, VEHICULE_HORS_D_USAGE, cat) || !!etatAZeroTenu(vehicule, cat);

/** `vehicule` ne se conduit plus : cassé, ou, sur terre, à 0 Blessure. EDOC 044 l.87, l.93, EDOC 047 l.25 ; SWC 05 l.53, l.95 ; EW 19 l.122 */
export const vehiculeHorsDUsage = (vehicule: Combatant | undefined, cat: Catalogue): boolean =>
  !!vehicule && (vehiculeCasse(vehicule, cat)
    || (vehicule.wounds.current <= 0 && !!entreeDe('vehicles', vehicule.creatureId, cat)?.voies.some(({ voie }) => estVoieTerrestre(voie.id, cat))));

/** Un Round de plus pour les délais de `vehicule` : ce qu'ils en disent, et le problème que leur fin lui fait subir. EDOC 044 l.99 */
export function userLesDelais(vehicule: Combatant, cat: Catalogue): { journal: EntreeDuJournal[]; probleme?: string } {
  const { journal, echus } = tickDurations(vehicule, cat);
  return { journal, probleme: echus.flatMap(({ flowAtExpiry }) => spellOps(flowAtExpiry, 'target')).flatMap((o) => (o.op === 'subirUnProbleme' && o.id ? [o.id.id] : []))[0] };
}

/** L'id de la table des Problèmes de véhicule. EDOC 044 l.78-83 */
export const PROBLEMES_DE_VEHICULE = 'problemes-vehicule';

/** La table tirable des Problèmes de véhicule du catalogue lu : ses rangées à fourchette. EDOC 044 l.78-83 */
export const tableDesProblemes = memoParIdentite((cat: Catalogue) => {
  const rangees = collectionDuCatalogue('problemesVehicule', cat).flatMap((r) => (r.min === undefined || r.max === undefined ? [] : [{ ...r, min: r.min, max: r.max }]));
  return new Map<string, TableStepDef>(rangees.length ? [[PROBLEMES_DE_VEHICULE, {
    label: t('step.problemeDeVehicule'), die: vehicleProblemDie(cat),
    rows: rangees.map(({ id, min, max }) => ({ id, min, max })),
    lines: (die) => [dataLabel(findTableEntry(rangees, die).label)],
  }]] : []);
});

/** Ce que teste le conducteur d'un attelage forcé. EDOC 044 l.48 */
export const CONDUITE_D_ATTELAGE = { skill: { id: 'conduite-d-attelage' } } as const satisfies TestDesigne;
/** La Difficulté de la reprise de contrôle d'un attelage incontrôlable. EDOC 044 l.103 */
export const DIFFICULTE_DE_REPRISE: Difficulty = 'intermediaire';

/** La rangée `id` des Problèmes de véhicule, et l'entrée qui dit que `vehicule` la subit. */
function problemeDuVehicule(get: Get, vehicule: Combatant, id: string) {
  const cat = get().catalogue;
  const rangee = garanti(entreeDe('problemesVehicule', id, cat), id, 'Problème de véhicule');
  const entree = entreeDeDonnee({ category: 'problemesVehicule', id }, { nature: 'problemeDeVehicule', vehicule: nomDe(vehicule) });
  return { rangee, entree };
}

/** Ce que la rangée tirée `id` fait de `vehicule`, lancé plus vite que la marche, ou `auPas` : la rangée qu'il subit, sauf
 *  `aMaitriser` quand un Test de Conduite l'en garde, et les entrées `dites` avant elle. EDOC 044 l.93-105 */
export function suiteDuProbleme(get: Get, vehicule: Combatant, id: string, auPas = false): { subie: string; aMaitriser: boolean; dites: EntreeDuJournal[] } {
  const { rangee, entree } = problemeDuVehicule(get, vehicule, id);
  const pire = auPas ? rangee.nonMaitriseAuPas : rangee.nonMaitrise ?? rangee.plusViteQueLaMarche;
  return { subie: pire ?? rangee.id, aMaitriser: rangee.nonMaitrise !== undefined, dites: pire ? [entree] : [] };
}

/** Un coup à plusieurs `victimes` : ses `ops` sur chacune, dans `ctx`, puis son épreuve en une bande, dans `ctxDeLEpreuve`,
 *  pour celles que les `ops` laissent en état ; `horsOrdres` : elle ne prend l'Action de personne. */
interface CoupAuxVictimes {
  id: string;
  victimes: readonly Combatant[];
  ops: readonly GameOp[];
  ctx: OpsCtx;
  testFlow?: FlowTestNode;
  ctxDeLEpreuve: OpsCtx;
  horsOrdres?: true;
}

/** Joue le coup, ses dés et son épreuve à la porte, l'épreuve derrière les dés ; rend les entrées de ses `ops`, celles de
 *  l'épreuve jouée d'office en file (`pendingLogQueue`). MDG 70 l.109 ; MSRC 29 l.35-51 ; SWC 05 l.95, l.171-174 */
export function jouerLesVictimes(get: Get, set: Set, { id, victimes, ops, ctx, testFlow, ctxDeLEpreuve, horsOrdres }: CoupAuxVictimes): EntreeDuJournal[] {
  const avant = comptePorteursDeSuite(get());
  const lignes = victimes.flatMap((v) => jouerDesOps(get, set, v, ops, ctx));
  if (!testFlow) return lignes;
  if (comptePorteursDeSuite(get()) > avant) {
    confierLaSuite(set, [{ verbe: 'eprouverLesVictimes', id, victimes: victimes.map((v) => v.id), test: structuredClone(testFlow), ctx: porterOpsCtx(ctxDeLEpreuve), ...(horsOrdres ? { horsOrdres } : {}) }]);
    return lignes;
  }
  const enEtat = ops.length ? victimes.filter((v) => !isOutOfAction(v, get().catalogue)) : victimes;
  eprouver(get, set, id, enEtat, testFlow, ctxDeLEpreuve, horsOrdres);
  return lignes;
}

/** Ouvre l'épreuve `test` d'un coup, une bande pour toutes ses `victimes`. */
function eprouver(get: Get, set: Set, id: string, victimes: readonly Combatant[], test: FlowTestNode, ctx: OpsCtx, horsOrdres: true | undefined): void {
  pushStep(set, (index) => {
    const bande = bandeTriggeredTest(get, set, [...victimes], test, `${id}-${index}`, ctx);
    return bande && { ...bande, meta: { ...bande.meta, differeLaSuite: true, ...(horsOrdres ? { horsOrdres } : {}) } }; // MDG 56 l.132-134
  }, accueilDuMonde);
}

/** L'épreuve d'un coup dont les dés sont tombés : ses victimes encore en état la passent. */
function eprouverLesVictimes(get: Get, set: Set, { id, victimes, test, ctx, horsOrdres }: Extract<Cloture, { verbe: 'eprouverLesVictimes' }>): void {
  const repris = ctxRepris(get, set, ctx);
  if (!repris) return journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(ctx.gele.label, id) }, 'navire')]);
  const enEtat = victimes.flatMap((v) => porteurParId(get(), v) ?? []).filter((v) => !isOutOfAction(v, get().catalogue));
  eprouver(get, set, id, enEtat, test, repris, horsOrdres);
  journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
}

/** `vehicule` subit la rangée `id` avec les siens (`gens` : ceux qu'il porte et ceux qui le tirent), dite après `avant` ; ses
 *  dés s'ouvrent à la porte. Hors du combat, où nul ne tient de station, `conducteur` est la victime qu'une rangée y vise.
 *  EDOC 044 l.85-105 ; SWC 05 l.95, l.165, l.171-174 */
export function infligerLeProbleme(get: Get, set: Set, vehicule: Combatant, gens: readonly Combatant[], id: string, avant: readonly EntreeDuJournal[], conducteur?: Combatant): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { rangee, entree } = problemeDuVehicule(get, vehicule, id);
  const ctx: OpsCtx = { idNeuf: get().forgerUnId, auteurId: null, catalogue: cat, label: rangee.label };
  if (rangee.arrete && vehicule.conduite) vehicule.conduite = { ...vehicule.conduite, allure: 0 };
  const repris = rangee.arrete ? vehicule.conditions.filter((e) => entreeDe('etats', e.id, cat)?.gating?.action === 'none').flatMap((e) => retirerLEtat(vehicule, e.id, 'tous', cat)) : [];
  const lignes = entreesDe(get, set, () => [...avant, entree, ...repris, ...jouerDesOps(get, set, vehicule, rangee.vehicleOps ?? [], ctx),
    ...(rangee.victimes ?? []).flatMap((victime, i) => {
      const { victims, ops, testFlow } = applyCrewHit(vehicule, [...gens], coupDeRangee(victime, { category: 'problemesVehicule', id }, 'vehicule-coup-aux-siens', cat), undefined, cat);
      const victimes = conducteur && 'stations' in victime.crewTarget && !victims.length ? [conducteur] : victims.flatMap((v) => gens.find((c) => c.id === v) ?? []);
      return jouerLesVictimes(get, set, { id: `probleme-${vehicule.id}-${id}-${i}`, victimes, ops, ctx, testFlow, ctxDeLEpreuve: ctx });
    })]);
  const { travelPlan, party } = get();
  set(travelPlan?.vehicle === vehicule ? { party: [...party], travelPlan: { ...travelPlan } } : touchActors(get()));
  return lignes;
}

/** Ceux qu'un problème de `coque` peut atteindre en combat : qui y est à bord, bêtes attelées comprises, et qui en monte une.
 *  SWC 05 l.165 */
const gensDuVehicule = (combatants: readonly Combatant[], coque: Combatant): Combatant[] =>
  combatants.filter((c) => !c.dead && !c.outOfRencontre && !!coque.crewIds?.some((id) => id === c.id || id === c.mountId));

/** `coque` subit en combat, à son allure, la rangée tirée ou nommée `id`, ou, `nonMaitrise`, sa suite faute de reprise.
 *  EDOC 044 l.93-105 */
function subirLaRangee(get: Get, set: Set, coque: Combatant, combatants: readonly Combatant[], id: string, nonMaitrise = false): EntreeDuJournal[] {
  const { subie, aMaitriser, dites } = suiteDuProbleme(get, coque, id, auPasEnCombat(coque, get().catalogue));
  const enGarde = aMaitriser && !nonMaitrise;
  return infligerLeProbleme(get, set, coque, gensDuVehicule(combatants, coque), enGarde ? id : subie, enGarde || nonMaitrise ? [] : dites);
}

/** Le véhicule du trajet, `coque`, subit entre deux rencontres la rangée `id`, mené au pas : le plus apte à la Conduite
 *  d'attelage y tient les rênes, et le groupe finit à pied s'il ne se conduit plus. EDOC 044 l.93-99 */
function subirEnRoute(get: Get, set: Set, coque: Combatant, id: string): boolean {
  const { party, catalogue: cat } = get();
  const avant = comptePorteursDeSuite(get());
  const gens = party.filter((h) => !h.dead && !h.outOfRencontre);
  const conducteur = maxBy(gens.filter((h) => peutTenter(h, CONDUITE_D_ATTELAGE, cat)), (h) => testValue(h, CONDUITE_D_ATTELAGE, undefined, cat))?.item;
  const { subie, dites } = suiteDuProbleme(get, coque, id, true);
  enfilerAuJournal(get, set, infligerLeProbleme(get, set, coque, gens, subie, dites, conducteur), coque.id);
  const attend = comptePorteursDeSuite(get()) > avant;
  cloturer(get, set, attend ? MAIN_RENDUE : undefined, [{ verbe: 'finirAPied' }]);
  return attend;
}

/** Le véhicule de `unit`, ou `unit` s'il en est un, subit la rangée que nomme l'op `subirUnProbleme`, ou en tire une ; hors
 *  d'usage, il n'en subit plus, et à l'arrêt, il n'y a rien à reprendre (`nonMaitrise`) ; hors du combat, seul le véhicule du
 *  trajet en subit un, nommé (`subirEnRoute`) ; rend `true` quand un dé ou une épreuve attend à la porte.
 *  SWC 05 l.95, l.171-174 ; EDOC 044 l.93-105 */
export function subirUnProbleme(get: Get, set: Set, unit: Combatant, op: Extract<GameOp, { op: 'subirUnProbleme' }>): boolean {
  const { battle, travelPlan, catalogue: cat } = get();
  if (!battle) return op.id !== undefined && unit.id === travelPlan?.vehicle?.id && !vehiculeCasse(unit, cat) && subirEnRoute(get, set, unit, op.id.id);
  const coque = (isVehicle(unit) ? unit : vehiculeDeBord(battle.combatants, unit, cat));
  if (!coque || vehiculeCasse(coque, cat) || (op.nonMaitrise && !seDeplace(coque))) return false;
  const avant = comptePorteursDeSuite(get());
  if (op.id) enfilerAuJournal(get, set, subirLaRangee(get, set, coque, battle.combatants, op.id.id, op.nonMaitrise), coque.id);
  else pushStep(set, (index) => tableStep({
    id: `probleme-de-vehicule-${coque.id}-${index}`, kind: 'problemeDeVehicule', actorId: coque.id, icon: 'voyage/charrette', label: t('step.problemeDeVehicule'),
    table: { tableId: PROBLEMES_DE_VEHICULE }, stake: stakeRef('voyage', 'route-probleme-vehicule', undefined, cat), meta: { differeLaSuite: true },
  }), accueilDuMonde);
  return comptePorteursDeSuite(get()) > avant;
}

/** `coque` roule-t-elle au pas, sous la deuxième bande d'allure de `conduite-de-coque` ? SWC 05 l.33-43 */
export const auPasEnCombat = (coque: Pick<Combatant, 'conduite'>, cat: Catalogue): boolean =>
  (coque.conduite?.allure ?? 0) < garanti(rangeesDeRegle('conduite-de-coque', cat)[1]?.seuil, 'conduite-de-coque', 'seuil de la deuxième allure');

/** Un coup vient de briser le véhicule `coqueId`, ses effets tombés : en marche, ses gens en état l'apprennent, dont celui qui
 *  le conduit (`onVehiculeBrise`). SWC 05 l.55 ; EDOC 047 l.25 */
function eprouverLaConduite(get: Get, set: Set, { coqueId }: Extract<Cloture, { verbe: 'eprouverLaConduite' }>): void {
  const { battle, catalogue: cat } = get();
  const coque = battle && inBattleId(battle, coqueId);
  if (!battle || battle.over || !coque || !seDeplace(coque)) return;
  const audience = gensDuVehicule(battle.combatants, coque).filter((c) => !isOutOfAction(c, cat));
  emitCombatEvent('onVehiculeBrise', { get, set, battle, audience, triggerCtx: { victim: coque }, sink: (e, porteur) => enfilerAuJournal(get, set, [e], (porteur ?? coque).id) });
  journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
}

/** L'état de la coque du trajet passe à la possession qu'elle projette (`garderLaCoque`) ; le groupe finit à pied le
 *  trajet d'un véhicule qui ne se conduit plus. EDOC 044 l.85-105 ; #7491 */
export function finirAPied(get: Get, set: Set): void {
  const { travelPlan: plan, possessions, catalogue } = get();
  if (!plan?.vehicle) return;
  const { vehicle } = plan;
  set({
    possessions: possessions.map((p) => (p.uid !== vehicle.id || p.nature !== 'vehicule' ? p : garderLaCoque(p, vehicle, catalogue))),
    ...(vehiculeHorsDUsage(plan.vehicle, catalogue) && { travelPlan: { ...plan, mode: 'pied', allure: undefined, allureQuittee: plan.allure ?? plan.allureQuittee } }),
  });
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['problemeDeVehicule'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: { eprouverLesVictimes, eprouverLaConduite, finirAPied },
  appliers: {
    /** EDOC 044 l.78-105 */
    problemeDeVehicule: (get, set, step) => {
      const { battle } = get();
      const coque = step.actorId === undefined ? undefined : actorIn(get(), step.actorId);
      if (!battle || !coque || !step.table?.result) return;
      const { id } = garanti(step.table.result, step.id, 'Problème tiré');
      return { applique: subirLaRangee(get, set, coque, battle.combatants, id) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tableDesProblemes],
} satisfies FragmentDeTables;
