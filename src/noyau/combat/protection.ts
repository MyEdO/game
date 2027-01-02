import { nomDe } from '../../engine/nom';
import type { PlayerText } from '../../i18n/playerText';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { EmbuscadeTendue } from '../pendings/attaque';
import type { Combatant, Difficulty } from '../../engine/types';
import { entiteDAction, journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import type { gardesDesCommandements } from '../../engine/magic';
import { EMPTY_FLOW, testFlow, avecLeContexteDEtat } from '../../engine/flowCore';
import type { FlowTest } from '../../engine/flowCore';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { combatConditionCtx } from './flowEval';
import { faitsDuLieu } from '../faitsDuLieu';
import { applyOps } from '../../engine/ops';
import { gardeParFM, rangDeLaPlusFacile, testAvantLHostilite } from '../../engine/ops/contexte';
import { DIFFICULTY_LADDER, estJete, type TestResult } from '../../engine/tests';
import { issueDeTest } from '../../engine/issueDeTest';
import { contexteDuSujet, membreAuTest, possesses, type SujetContextualise } from '../../engine/skills';
import { porteurParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { recoursContreLaSurprise } from '../../engine/combatFeatures/dispatch';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { decelableEnEmbuscade } from '../../engine/perception';
import { bandeDe, type CampDeLaRencontre } from '../../engine/relations';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { atteinteDuSens } from '../../engine/sequellesDuTest';
import { idsDuNoeud } from '../../engine/disease';
import { combatStakeRef, enjeuDAgirMalgre, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { pushCombatStep, drainPendingLog, enfilerAuJournal, entreesDe } from '../effets/journal';
import { jouerLesClotures } from '../effets/suites';
import { designeGaranti } from '../ligneDeJet';
import { runCombatFlow } from './triggeredTest';
import { rollFrozenOpposedAttacker, sujetDeLOpposition, frozenOpposedBatchStep, type TestAEnjeu } from './jetDuTestDeclenche';
import { gardesQuiVoient, sentinelleQuiAlerte } from './sentinelle';
import { prevenirLesGraveurs, signalDUnRodeur, sonnerLAlerte } from './entreeDansLAura';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { groupeDUnSeul } from '../jetDeGroupe';
import { surfaceDuJet, surfaceOf } from '../surfaceDesJets';
import {
  monoStep,
  idDansLaSequence,
} from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { PartDeTable } from '../tablesPosees';
import { entreeDeSansObjet } from '../../engine/journal';
import { conditionsTenues } from '../soldeDuJet';
import { COND } from '../../engine/etatsNommes';
import type { TestAuChoix } from '../../data/schemas/grammaire/mecanique/tests';
import { voiesDuTestAuChoix } from '../../engine/voiesDuTest';
import { jetDeLOpposition } from '../jetDeLEtape';

/** L'étape `protection` : le Test de `attaquant` avant de frapper `cible`, ou de lui lancer un Sort hostile (`sortRetenu`) ; la
 *  garde de la cible (`gardeParFM`), qui ne tient que l'attaque, ou un effet entre eux (`testAvantLHostilite`), le
 *  plus dur. `undefined` sans l'un ni l'autre ; `meta`, ce que son applier rejoue. LDB 41 l.142 ; ADE II 21 l.238 ; TOS 28 l.13, l.190 */
export function etapeDeProtection(get: Get, attaquant: Combatant, cible: Combatant, meta: Pick<CascadeStepMeta, 'coupRetenu' | 'sortRetenu'> & { intentionId?: string }): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const fm = meta.sortRetenu ? undefined : gardeParFM(attaquant, cible, cat);
  const entre = testAvantLHostilite(attaquant, cible);
  const parFM = fm && (!entre || DIFFICULTY_LADDER.indexOf(fm.difficulty) >= rangDeLaPlusFacile(entre.test));
  if (!parFM && !entre) return undefined;
  const source = parFM ? undefined : entre!.effet.source;
  return etapeDeGarde(get, attaquant, {
    label: tr('fenetre.protection'), test: parFM ? testDeLaGarde(fm) : entre!.test,
    stake: source ? enjeuDAgirMalgre(source, cat) : stakeRef('flux', 'protection-test', undefined, cat),
  }, { source: meta.sortRetenu ? { kind: 'sort', id: meta.sortRetenu.spellId } : entiteDAction('attaque'), adversaire: cible.id, ...(parFM || !entre!.echec ? {} : { echec: { ops: entre!.echec, ...(source ? { source } : {}) } }), ...meta });
}

/** Le Test que la garde de la cible exige (`gardeParFM`), de Force Mentale à défaut de Compétence dite. LDB 41 l.142 */
const testDeLaGarde = ({ skill, difficulty }: NonNullable<ReturnType<typeof gardeParFM>>): TestAuChoix => ({ ...(skill ? { skill } : { characteristic: 'force-mentale' as const }), difficulty });

/** Le Test que `auteur` passe avant son geste, `test`, d'enjeu `stake` ; `meta`, ce que l'applier `protection` rejoue. */
export const etapeDeGarde = (get: Get, auteur: Combatant, { label, test, stake }: { label: PlayerText; test: TestAuChoix; stake: ReturnType<typeof stakeRef> }, meta: CascadeStepMeta): BuiltCascadeStep | undefined =>
  monoStep({
    id: idDansLaSequence(get, 'protection'), kind: 'protection', label, stake, meta,
    groupe: groupeDUnSeul(auteur), test: voiesDuTestAuChoix(test), difficulty: test.difficulty,
    ...(meta.coupRetenu || meta.sortRetenu?.enZone ? {} : { annulable: {} }),
  }, get().catalogue);

/** L'étape `protection` d'un geste de `auteur` que garde l'effet `garde` (`gardesDesCommandements`), `undefined` quand son Test
 *  n'a pas lieu : `meta.consentements`, ce que la réussite lui ouvre ; son échec se joue au Flow `meta.onFail` et lui ferme
 *  les gestes `meta.gestesFermes`. LDB 41 l.76 ; CRB 066 l.77 */
export function etapeDeConscience(get: Get, auteur: Combatant, { flow, effet }: ReturnType<typeof gardesDesCommandements>[number], meta: Pick<CascadeStepMeta, 'consentements' | 'gestesFermes' | 'geste' | 'coupRetenu'>): BuiltCascadeStep | undefined {
  if (flow.kind !== 'test') throw new Error('etapeDeConscience : la garde ne s’ouvre pas par un Test');
  const { gameTime: now, catalogue: cat } = get();
  const { joue, difficulty } = resoudreFlowTest(flow.test, { cc: combatConditionCtx(auteur, { now, catalogue: cat }, faitsDuLieu(get)), sujet: auteur, catalogue: cat });
  return joue ? etapeDeGarde(get, auteur, { label: tr('fenetre.conscience'), test: { ...idsDuNoeud(flow, cat), difficulty }, stake: stakeRef('flux', 'conscience-test', undefined, cat) },
    { source: garanti(effet.source, auteur.id, 'source de la garde des commandements'), onFail: flow.echec, ...meta }) : undefined;
}

/** L'échec du Test d'un acte hostile applique à son auteur les ops qu'il porte (`testDAgir.echec`), celui contre qui il se tournait
 *  en contexte. TOS 28 l.13 */
export function manquerLActeHostile(get: Get, set: SetFn, step: CascadeStep): Applique {
  const { ops, source } = step.meta?.echec ?? {};
  const { catalogue, forgerUnId, gameTime } = get();
  if (!ops?.length) return [];
  const auteur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'auteur de l’acte hostile');
  const contre = porteurParId(get(), garanti(step.meta?.adversaire, step.id, 'adversaire'));
  const lignes = applyOps(auteur, ops, { idNeuf: forgerUnId, auteurId: contre?.id ?? null, ...(contre ? { caster: contre } : {}), ...(source ? { source } : {}), now: gameTime, catalogue, label: tr('fenetre.protection') });
  set(touchActors(get()));
  return lignes;
}

/** Le camp qui tend l'embuscade où tombe `surpris` : `embuscade` quand la rencontre le nomme. MyEdO/game#5210 */
export const campEmbusque = (surpris: CampDeLaRencontre, embuscade?: CampDeLaRencontre): CampDeLaRencontre => embuscade ?? (surpris === 'groupe' ? 'ennemis' : 'groupe');

/** Ce qu'oppose l'embusqueur aux guetteurs, à la Difficulté `DIFFICULTE_DE_L_EMBUSCADE`. LDB 13 l.67 ; LDB 12 l.166 */
const OPPOSITION_DE_L_EMBUSCADE: NonNullable<FlowTest['opposed']> = { attacker: 'agilite', attackerSkill: { id: 'discretion' } };
const DIFFICULTE_DE_L_EMBUSCADE: Difficulty = 'intermediaire';

/** Les camps d'une embuscade tels qu'ils se tiennent : les surpris, les embusqueurs, les gardes qui en voient un (`gardesQuiVoient`),
 *  et qui peut en repérer un (`flaire`). ADE II 21 l.171 ; ADE3 71 l.83 */
function campsDeLEmbuscade(get: Get, { surpris, embusque }: EmbuscadeTendue) {
  const { battle, catalogue: cat } = get();
  const debout = (camp: CampDeLaRencontre): Combatant[] => (battle?.combatants ?? []).filter((c) => bandeDe(c) === camp && !isOutOfAction(c, cat));
  const surprised = debout(surpris);
  const ambushers = debout(embusque);
  return {
    surprised, ambushers, voyants: gardesQuiVoient(surprised, ambushers, cat),
    flaire: (garde: Combatant): boolean => ambushers.some((c) => decelableEnEmbuscade(garde, c, cat)),
  };
}

/** Surprise au début du combat (LDB 13 l.52-81) : le camp `surpris`, pris dans l'embuscade d'`embusque`, subit UN
 *  Test opposé de Discrétion/Perception (l.67) — la Discrétion la plus FAIBLE des embusqueurs (`sneak`), jetée UNE
 *  fois, contre TOUS les guetteurs (`confronterLesGuetteurs`). L'embusqueur surfacé la jette dans SA fenêtre
 *  (`discretionDeLEmbuscade`), à moins que nul guetteur n'y oppose rien ; les autres, d'office. L'issue de ce jet se joue une
 *  fois, à son propre DR, quel que soit le nombre de guetteurs. Furtif (LDB 85 l.152-154) est compté à la porte des jets.
 *  Appelée APRÈS la pose du `battle` (sujet HORS-TOUR : Round 1 pas encore commencé) ; à la fermeture de la cascade,
 *  `resumeSuspendedAI` est un no-op (turn -1 = aucun acteur). LDB 12 l.160 ; LDB 17 l.17 */
export function applySurprise(get: Get, set: SetFn, surpris: CampDeLaRencontre, embusque: CampDeLaRencontre = campEmbusque(surpris)): void {
  const { battle, catalogue: cat } = get();
  if (!battle) return;
  const embuscade: EmbuscadeTendue = { surpris, embusque };
  const { surprised, ambushers, voyants, flaire } = campsDeLEmbuscade(get, embuscade);
  if (!surprised.length || !ambushers.length) return;
  // DPG 34 l.271, l.295
  const signal = signalDUnRodeur(ambushers, cat);
  if (signal) {
    enfilerAuJournal(get, set, [entreeDeSansObjet(nomDe(surprised[0]), { motif: 'surpriseDejouee', objet: signal.objet, ...(signal.nombre === undefined ? {} : { nombre: signal.nombre }), ...(signal.phrase === undefined ? {} : { phrase: signal.phrase }) })], surprised[0].id);
    prevenirLesGraveurs(get, signal);
    sonnerLAlerte(get, set, signal, (entree, id) => enfilerAuJournal(get, set, [entree], id));
    journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
    return;
  }
  // ADE II 21 l.171
  for (const { garde, entree } of voyants) enfilerAuJournal(get, set, [entree], garde.id);
  // VDM 27 l.242
  if (voyants.length === surprised.length || !ambushers.every((c) => possesses(c, { id: 'discretion' }, cat))) {
    journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
    return;
  }
  // LDB 13 l.67 ; ADE3 71 l.83
  const decelables = ambushers.filter((c) => surprised.some((garde) => decelableEnEmbuscade(garde, c, cat)));
  const sneak = garanti(membreAuTest(decelables.length ? decelables : ambushers, { skill: { id: 'discretion' } }, 'plusFaible', cat), 'embuscade', 'embusqueur');
  // VDM 31 l.21
  const aLOuie = surprised.every((c) => c.conditions.some((x) => entreeDe('etats', x.id, cat)?.passive?.some((op) => op.op === 'testMod' && op.sense === 'vue')) || atteinteDuSens(c, undefined, 'vue', cat).length > 0);
  const sujet: SujetContextualise = { ...sujetDeLOpposition(OPPOSITION_DE_L_EMBUSCADE), contexte: aLOuie ? 'aLOuie' : 'oppose' };
  const whenHolds = conditionsTenues(get());
  const oppose = surprised.some((c) => flaire(c) || recoursContreLaSurprise(c, cat).some((r) => r.oppose));
  if (oppose && surfaceOf(get, sneak.id)) {
    const etape = monoStep({
      id: idDansLaSequence(get, 'discretionDeLEmbuscade'), kind: 'discretionDeLEmbuscade', icon: 'navigation/des', label: tr('fenetre.embuscade'),
      actor: sneak, ligne: { test: sujet, whenHolds }, difficulty: DIFFICULTE_DE_L_EMBUSCADE, stake: combatStakeRef('embuscade-surprendre', undefined, cat), meta: { embuscadeTendue: embuscade },
    }, cat);
    if (etape) pushCombatStep(set, etape);
    journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
    return;
  }
  const aT = rollFrozenOpposedAttacker(sneak, sujet, DIFFICULTE_DE_L_EMBUSCADE, whenHolds, cat);
  confronterLesGuetteurs(get, set, embuscade, sneak, aT);
  journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
  // LDB 12 l.160
  if (oppose) jouerLesClotures(get, set, [{ verbe: 'issueDuTest', actorId: sneak.id, issue: issueDeTest(aT, { gagne: aT.success, net: aT.sl }, cat), de: aT.roll, jet: { porteur: sneak.id, teste: designeGaranti(sujet, 'embuscade'), ...contexteDuSujet(sujet, cat) } }]);
}

/** Le jet `aT` de l'embusqueur `sneak` contre les guetteurs de l'`embuscade`. Celui qui ne peut repérer aucun embusqueur
 *  (`decelableEnEmbuscade`) est surpris sans Test (ADE3 71 l.83). Les guetteurs surfacés forment UNE bande (étape BATCH
 *  `testDeclencheEnBande`, une rangée influençable par guetteur dans la MÊME fenêtre) ; les autres passent par l'exécuteur
 *  cadence-aware (`runCombatFlow`, jet inline) avec le MÊME jet en `opposedFreeze`, `sneak` en `caster`. Sur défaite d'un guetteur
 *  (branche `echec`) : chaque recours de ses Talents (`recoursContreLaSurprise`) interpose son Test pour ignorer la Surprise,
 *  sinon l'État `Surpris` — la branche est jouée PAR RANGÉE, donc ce second Test n'est appendu à la cascade que pour le
 *  porteur concerné. Ses lignes partent dans la file différée, que l'appelant verse. LDB 13 l.67 */
function confronterLesGuetteurs(get: Get, set: SetFn, embuscade: EmbuscadeTendue, sneak: Combatant, aT: TestResult): void {
  const { catalogue: cat } = get();
  const { surprised, voyants, flaire } = campsDeLEmbuscade(get, embuscade);
  // Conséquence d'une défaite du guetteur : l'État Surpris, qu'interpose chaque recours de ses Talents (`recoursContreLaSurprise`).
  // `sense` NON posé sur les Tests ci-dessous (Surprise ET recours) — DÉCISION, pas un oubli :
  // LDB 13 l.53-59 mélange des déclencheurs visuels ET auditifs (dans le noir/sous un épais brouillard = la vue est
  // spécifiquement défaite, l'ouïe reste le dernier recours ; détonations/rixe = indices sonores). Un guetteur
  // Sourd reste donc VULNÉRABLE par défaut (`senseMatches`, trauma.ts : sens du Test inconnu → pénalité
  // appliquée, conservateur) plutôt qu'exempté en bloc — cohérent avec les scénarios d'embuscade cités.
  const surprise: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: COND.surpris }, value: 1 }] } };
  const test: TestAEnjeu = {
    skill: { id: 'perception' }, contexte: 'embuscade', difficulty: DIFFICULTE_DE_L_EMBUSCADE, label: 'Surprise', stake: combatStakeRef('embuscade-reperer', undefined, cat), opposed: OPPOSITION_DE_L_EMBUSCADE,
  };
  const recours = new Map(surprised.flatMap((c) => recoursContreLaSurprise(c, cat).map((r) => [r.source.id, r] as const)));
  const onLose = [...recours.values()].reduceRight<Flow>((suite, { source, skill, difficulty: seuil, oppose }) => ({
    kind: 'si', condition: { kind: 'has', who: 'target', what: 'talent', ref: { id: source.id } },
    alors: testFlow<Effect>({ skill: { ...skill }, contexte: 'embuscade', difficulty: seuil, label: refLabel('talents', { id: source.id }, undefined, cat), stake: combatStakeRef('embuscade-surprise-ignoree', undefined, cat), ...(oppose ? { opposed: OPPOSITION_DE_L_EMBUSCADE } : {}) }, EMPTY_FLOW, suite),
    sinon: suite,
  }), surprise);
  const branches = { onSuccess: EMPTY_FLOW, onFail: onLose }; // le guetteur résiste → pas de Surprise
  const whenHolds = conditionsTenues(get());
  const veille = sentinelleQuiAlerte(get, surprised.filter(flaire), sneak, { aT, test: { skill: { id: 'discretion' } } }, DIFFICULTE_DE_L_EMBUSCADE, cat);
  enfilerAuJournal(get, set, veille.entrees, sneak.id);
  const avertis = surprised.filter((c) => flaire(c) && recoursContreLaSurprise(c, cat).some((r) => r.reussitLeTestAccorde));
  const aSurprendre = veille.alerte ? [] : surprised.filter((c) => !avertis.includes(c) && !voyants.some((v) => v.garde === c));
  // SURFACE (#1262), pas affordance locale : le guetteur d'un AUTRE siège entre dans la bande — c'est SON
  // joueur qui roulera sa rangée.
  const bande = aSurprendre.filter((c) => flaire(c) && surfaceDuJet(get, c.id));
  const step = bande.length ? frozenOpposedBatchStep(bande, avecLeContexteDEtat({ test, reussite: branches.onSuccess, echec: branches.onFail }, cat).test, branches, EMPTY_FLOW, sneak, aT, whenHolds, cat, get().scene?.environment, faitsDuLieu(get)) : undefined;
  if (step) pushCombatStep(set, step);
  for (const c of aSurprendre.filter((x) => !bande.includes(x))) {
    runCombatFlow({ get, set, target: c, caster: sneak, label: 'Surprise', opposedFreeze: aT }, flaire(c) ? testFlow<Effect>(test, branches.onSuccess, branches.onFail) : onLose);
  }
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['discretionDeLEmbuscade'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // LDB 13 l.67
    discretionDeLEmbuscade: (get, set, step, sneak) => {
      const { result, meta } = step;
      const embuscade = garanti(meta?.embuscadeTendue, step.id, 'embuscade tendue');
      if (!sneak || !estJete(result)) return {};
      return { applique: entreesDe(get, set, () => {
        confronterLesGuetteurs(get, set, embuscade, sneak, jetDeLOpposition(step, result, get().catalogue));
        return [];
      }) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
};
