/**
 * EXÉCUTEUR DE FLOW d'ACTEUR cadence-aware « aucun jet de héros en silence » — résout un nœud `test` d'un
 * Flow selon la cadence et reprend la CONTINUATION `after` (le reste du `sequence`).
 *
 * Il REJOINT la voie unifiée existante (`pushStep` → cascade influençable +
 * table `appliers` + `runPureFlowLines`) au lieu d'inventer un système.
 *
 * Trois entrées, UN résolveur :
 *  - `resolveFlowTest(ctx, node, after)` — point de décision unique sur un nœud `test` :
 *    · héros MANUEL → étape de cascade `testDeclenche` INFLUENÇABLE (suspend) ;
 *    · sinon (ennemi / cadence auto) → jet INLINE (`jeterLeTest`) + branche + `after`, lignes
 *      poussées dans la file de journal différée (`pendingLogQueue`, déversée au rendu).
 *  - `runCombatFlow(ctx, flow)` — exécuteur à PILE d'un Flow EN COMBAT (calque `runFlow` côté scène) :
 *    porte la continuation `after` (sur un `test`, `after = reste de la pile`).
 *  - `routeTriggeredTest` — l'entrée des triggers portant un nœud `test` (Mâchoires `onGainCondition`,
 *    Venin/Hurlement/2 enchants `onHit`) : délègue à `runCombatFlow` (test top-level = IDENTIQUE au Lot 0 ;
 *    test enfoui = suspendu avec `after`).
 *
 * Les branches `onSuccess`/`onFail` + la continuation `after` voyagent dans le `meta` (sérialisable,
 * coop) ; l'applier `testDeclenche` les rejoue (branche PUIS `after`) — l'`ExecCtx` est RECONSTRUIT
 * depuis `get()`/`hero`, jamais capturé (zéro closure dans le pending).
 */
import { autourDe } from './imparfaite';
import { tiragesDuFlow, passagesDuFlow } from '../../engine/tiragesDeFlow';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import { bumpSL, cibleDuTest, jeterLeDe, jeterLeTest, type JetDeTest, type TestResult } from '../../engine/tests';
import { opposedBranchSuccess } from '../../engine/testOppose';
import { issueDeTest, type IssueDeTest } from '../../engine/issueDeTest';
import { applyZeroWounds } from '../../engine/conditions';
import { combatTestPenalty, lignesDuTesteur } from '../../engine/porteeDUnTest';
import { stacks } from '../../engine/pionsDEtat';
import { isOutOfAction } from '../../engine/poseDesEtats';
import {
  contexteDuSujet,
  testValue,
  rawCombatTestBase,
  skillBaseValue,
  contexteDesEtats,
  sujetEmploye,
  membreAuTest,
  type SujetContextualise,
} from '../../engine/skills';
import { auteurDuFlow, type ContexteDOps, type OpsCtx } from '../../engine/ops/contexte';
import type { Formula } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { incomingTestLines } from '../../engine/ops/passifs';
import { nomDeSource, sourceDuLot, type Applique } from '../../engine/faits';
import { libelleDeDifficulte, sommeDesModificateursDR, type Combatant } from '../../engine/types';
import { entreeDe, coeurDeLaPartie, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { prendreEpreuvesDuCumul } from '../../engine/evolutionDesTraumas';
import { dataLabel } from '../../data/schemas/dataLabel';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { getTestPolicy } from '../../engine/testPolicy';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { deSaReserve } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { evalCondition, type ConditionCtx } from '../../engine/conditionsDuFlux';
import {
  optionDOffice,
  type EffectOp,
  type FlowTest,
  type ArretDeFlow,
  type PasDeFlow,
  type ResteDuFlow,
  executerFlow,
  EMPTY_FLOW,
  type ActeReconnu,
  avecLeContexteDEtat,
} from '../../engine/flowCore';
import { flowHasFreeAttack} from '../../engine/marcheDuFlux';
import { issuesSelonLaTaille } from '../../engine/combat';
import { mountOf } from '../mount';
import { TEST_DE_PRIERE } from '../../engine/testDeMagie';
import type { FaitAccompli } from '../../engine/actesReconnus';
import { viseLeTest } from '../../engine/talentsPossedes';
import { contexteDeQuiSOppose, jeteurDuTest, resoudreFlowTest } from '../../engine/decisionDuTest';
import { avancerLaCoque, conduire, peutCourir } from '../conduiteDeCoque';
import { subirUnProbleme } from '../problemeDeVehicule';
import { jeteursDuTest } from './jeteursDuTest';
import { reponseDeLaCible, runPureFlowLines } from './flowEval';
import { crochetsDeBlessure } from './perteHorsCoup';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FrappesDeManoeuvre, CumulsOpposes, OpposedFreeze } from '../pendings/gels';
import type { CascadeStep } from '../pendings/cascade';
import type { RepartitionEnCours } from '../pendings/butin';
import { battleRng } from '../battleRng';
import { flowMuet, humanizeFlow } from '../codex/mots/flux';
import { applyLeafOps, porterOpsCtx, lierLaSuite, apresLesOpsDuMonde } from '../effets/ops';
import { drainPendingLog, enfilerAuJournal } from '../effets/journal';
import { jouerLesClotures, confierLaSuite, comptePorteursDeSuite } from '../effets/suites';
import { offreAuDecideur, refusDeLaBranche, detailDeBranche } from '../effets/branches';
import { jouerSurLeNavire } from '../effets/feuille';
import { MAIN_RENDUE } from '../effets/marche';
import { apaiserUnTourbillon } from './tourbillon';
import { journaliser } from '../combatLog';
import { alliesDuHeros } from '../compagnies';
import { poursuivreLeFranchissement, hebergerLesCibles } from '../combatPlacement';
import { agressionDe, choixAverti, enfreint, franchirLaConscience } from '../infraction';
import { resoudreOppositionDeCascade } from '../jetDeLEtape';
import { pushStep } from '../cascade';
import { entreeDOppositionFigee } from '../libellesDeJet';
import { surfaceDuJet, surfaceDuChoix, surfaceOf } from '../surfaceDesJets';
import { monoStep, choiceStep, quantityStep, pushChoice } from '../rollSeam';
import { choixDeploye, choixDu, coutChiffre, optionsOuvertes, type NoeudDeChoix } from '../noeudDeChoix';
import { nombreDeDesignations, optionDeLAutomate } from '../monde/valeurDUneManoeuvre';
import { designeGaranti } from '../ligneDeJet';
import { conditionsTenues } from '../soldeDuJet';
import { faitsDuLieu } from '../faitsDuLieu';
import { prendreLActe } from '../triggeredEffects';
import { jouerLAgression, jouerLIssueDuTest } from '../declenchement';
import { inBattleId, actorIn, porteurParId } from '../monde/combatants';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { nomDIndividu } from '../monde/sceneNpc';
import { tenuParUnHumain } from '../sieges';
import {
  choixDesPersonnesConnues,
  fluxDEnvers,
  personneConnueParDefaut,
  personneDuDecideurAuto,
  personnesCandidates,
  personnesConnues,
  sontAmis,
  visePersonneChoisie,
} from '../personneChoisie';
import { touchActors } from '../combatOrParty';
import { campAdvantageHooks, spendableAdvantage } from './advantagePool';
import { adversairesEngages } from './surnombre';
import { vautSaChance } from '../monde/aiSpellValue';
import { corpsDuCouple } from '../monde/combatants';
import { aPorteeDeMelee, distanceDeContact } from '../monde/footprint';
import { autourDuVehicule, bordDe } from '../monde/shipPostes';
import { echelleDe } from '../../geometry/grid';
import { caracDuCombattant, resolveFormula, valeurSansTirage, type Referent } from '../../engine/formule';
import { porteeEnCases } from '../../engine/grid';
import { deElide, t } from '../../i18n';
import { payerLePrix } from '../bourseFlow';
import { accorderLAttaqueGratuite } from './suiteDuCoup';
import { applyFocusInterruption } from './tirsPreventifs';
import { toucherLesCouverts } from './sortSurCible';
import { applyBladeTrap } from './piege';
import { poursuivreLesFrappes, flowOffreUneAttaqueGratuite } from './gratuites';
import { taireLesDons } from './deplacement';
import { isVehicle } from '../../engine/coque';
import { ouvrirLesCritiques, tetesDeLOp } from '../critiqueDeNavire';
import { ralentirLaCharge } from './chargeDeChoc';
import { prendreLePied } from './etrier';
import { desarconner, prendreLaSelle, quitterLaRencontre, sAccrocher } from './desarconnement';
import { campDuJet, entreeDeConsequencePerdue, entreeDeNarration, type EntreeDuJournal } from '../../engine/journal';
import {
  ancreDuDeclencheur,
  apportsAuJetBrut,
  brancheDuWalkerDeCombat,
  conditionsDuFlow,
  dansSonContexte,
  drAccordesALOpposition,
  entreeDuTestDeclenche,
  type ExecCtx,
  jetAuDRNet,
  jetDeLAuteurOppose,
  lePlusSur,
  ligneDeLOpposition,
  lignesDuJetGarde,
  opposedAttackerFreeze,
  rollFrozenOpposedAttacker,
  simpleTriggeredTestStep,
  sujetDeLOpposition,
  sujetDuTestDeclenche,
  surLaVoieRetenue,
  surLeDRDeLAttaquant,
  triggeredTestStepId,
  withDerivedStake,
  type TestAEnjeu,
  type WhenHolds,
  jetAuxDesDeSesLignes,
  etapeDeLAdversaire,
} from './jetDuTestDeclenche';
import {
  agressesDuGroupe,
  ciblesADesigner,
  designationDOffice,
  designerLesAdversaires,
  entameUneEmpoignadeTenue,
  idsAutour,
  intituleDuRound,
  ligneDeDesignation,
  PASSER,
  payerLeCout,
  quantiteLiee,
  refusDuCout,
  repartitionSuivante,
  risqueLaSurete,
  roundOppose,
  suiteDeCombat,
} from './choixDuFlux';
import { seCombattent, campOf } from '../../engine/relations';
import { departagerLElan, frappeSansElan } from './elanDeLOppose';
import { contreLIncantation } from '../../engine/contreLIncantation';
import type { BandLigne } from '../jetMonte';
import { idDeLEtapeEnValidation } from '../sequenceOuverte';
import { lignesDUnDeTire } from '../fixedDieMark';

/** Conséquence PARTAGÉE des deux branches (héros cascade ⇄ ennemi/auto inline) : exécute la branche
 *  `onSuccess`/`onFail` que désigne l'`issue` du Test sur `c` (référent = lui-même), sous cette issue (`ctx.issue`) : son DR alimente les
 *  échelles `valueParDR` (« chaque DR supprime un État Sonné supplémentaire »). Renvoie le journal de la
 *  BRANCHE (string[] tissé au bon canal : return cascade `{ journal }` / file inline).
 *  - Branche PURE (Mâchoires/Venin : feuilles `effet`/`si`) → `runPureFlowLines` (string[] rendu inline).
 *  - Branche IMPURE (op adossée à un hook : `grantFreeAttack` → frappe gratuite, `interruptFocus` →
 *    interruption de Focalisation, `breakBlade` → désarmement/bris de Piège-lame) → `runCombatFlow` (le
 *    do-loop y résout les hooks injectés), qui EMPILENT leur propre conséquence (frappe / Imparfaite / étape
 *    d'affichage « lame brisée ») → return vide. Détectée par `flowHasImpureOp` (≠ « freeAttack présent » :
 *    tout marqueur à hook). Le contexte `exec` (get/set [+ freeAttack/piegeALame pour cibler le TIERS]) est
 *    requis. La continuation `after` est jouée À PART (`playAfter`), APRÈS les lignes de branche → ordre correct.
 *  - Branche à SECOND JET (nœud `test` enfoui — la Vigilance interposée par l'échec de la Surprise,
 *    LDB 13 l.67) → `runCombatFlow` AUSSI : lui seul route un `test` en jet cadence-aware (`resolveFlowTest`, qui
 *    APPEND son étape à la MÊME cascade). `runPureFlowLines` LÈVE sur un tel nœud (garde anti-jet-silencieux) —
 *    l'y envoyer serait une exception en pleine résolution. */
export function applyTriggeredTestBranch(
  c: Combatant, issue: IssueDeTest, branches: { onSuccess: Flow; onFail: Flow },
  exec: { get: Get; set: SetFn; opsCtx?: ExecCtx['opsCtx']; freeAttack?: ExecCtx['freeAttack']; piegeALame?: ExecCtx['piegeALame'] },
): EntreeDuJournal[] {
  const franchissement = exec.opsCtx?.franchissement;
  if (franchissement) {
    const lignes = applyTriggeredTestBranch(c, issue, branches, { ...exec, opsCtx: { ...exec.opsCtx, franchissement: undefined } });
    poursuivreLeFranchissement(exec.get, exec.set, franchissement, issue.reussi);
    return lignes;
  }
  const branch = issue.reussi ? branches.onSuccess : branches.onFail;
  // Référent des Formules (« votre Force Mentale » — Forêt d'épines LDB 48 l.745) : le LANCEUR d'origine
  // (`exec.opsCtx.caster`) quand il est connu (zone de Sort posée par un tiers), sinon `c` lui-même
  // (Mâchoires/Contrôle de la Frénésie : effet auto-porté).
  const caster = exec.opsCtx?.caster ?? c;
  // Le contexte d'ops du Flow qui a posé le Test suit sa branche (horloge, libellé, source, durées…) ;
  // `issue` y devient celle de CE Test.
  const etat = exec.get();
  const { catalogue: cat } = etat;
  const oc: ContexteDOps = {
    now: etat.gameTime, ...campAdvantageHooks(exec.get), ...exec.opsCtx, caster, issue, catalogue: cat,
    resolveTrapping: objetDuNarratif(etat.campaignNarratif, cat),
  };
  // TROIS raisons de passer par le walker de COMBAT plutôt que par le chemin PUR : une op IMPURE
  // (adossée à un hook), un Test imbriqué (cadence-aware), et — #1508 — une op qui DEMANDE UN DÉ à la
  // porte. Le chemin pur applique par `applyOps` : il tirerait hauteur et Dégâts en silence, alors que
  // le walker passe par `applyLeafOps`, qui les ANNONCE et défère. C'est ici, et nulle part ailleurs,
  // que la branche d'un Test déclenché choisit son chemin : les quatre appelants (bande d'équipage,
  // mono déclenché, traversée de zone, fin de Round) y convergent déjà.
  if (brancheDuWalkerDeCombat(branch)) {
    // L'ENTITÉ PORTEUSE (`source`) voyage dans la branche : un SECOND Test qui y est enfoui dérive son
    // enjeu de la même entité que le premier (#1262 V2 L6d).
    // Piège-lame sans opposition : la brisure est l'issue de CE Test, que le freeze recueille. CRB 086 l.272
    const bt = exec.piegeALame?.mode.regime === 'arrachement' ? { ...exec.piegeALame, mode: { ...exec.piegeALame.mode, brisure: issue.reussi } } : exec.piegeALame;
    dansUnEvenement(() => { runCombatFlow({ get: exec.get, set: exec.set, target: c, caster, label: nomDeSource(oc), opsCtx: oc, ...(exec.freeAttack ? { freeAttack: exec.freeAttack } : {}), ...(bt ? { piegeALame: bt } : {}) }, branch); }, true);
    return [];
  }
  // La branche pure relaie le MÊME contexte : un effet actif y est posé ancré à sa source, comme partout
  // ailleurs (`condition` récurrente d'une rangée de Colère, `LDB 40 l.72`).
  return dansUnEvenement(() => runPureFlowLines(c, caster, branch, { ...oc, auteurId: auteurDuFlow(oc, caster), idNeuf: exec.get().forgerUnId, ...crochetsDeBlessure(exec.get, exec.set) }, faitsDuLieu(exec.get)), true);
}

/** Ce qu'une option offerte à `c`, celle qui décline (`decline`) ou une autre, engage : son effet `branche` en prose joueur (`detailDeBranche`), un Test
 *  sous `cc` avec sa Difficulté et la Colère qu'il risque ; pour l'offre d'un `acte`, ce qu'elle dépense de sa période.
 *  LDB 40 l.36, l.95 */
export function detailDeLOffre(c: Combatant, decline: boolean, branche: Flow | undefined, cc: ConditionCtx, acte: ActeReconnu | undefined, cat: Catalogue): { detail?: string } {
  if (branche?.kind !== 'test') return branche && !flowMuet(branche) ? detailDeBranche(branche, cat) : acte && decline ? { detail: t('offre.acte.non') } : {};
  const { test } = branche;
  const { difficulty } = resoudreFlowTest(test, { cc, sujet: c, catalogue: cat });
  const dite = (f: Flow): string => (flowMuet(f) ? t('codex.flow.rien') : humanizeFlow(f, [], cat));
  return { detail: [
    t('offre.test', { sujet: deElide(testSkillLabel(test, cat) ?? t('codex.flow.unTest')), difficulte: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)), ok: dite(branche.reussite), ko: dite(branche.echec) }),
    ...(viseLeTest(TEST_DE_PRIERE, test, cat) && c.sinPoints ? [t('offre.colere', { n: c.sinPoints })] : []),
    ...(acte ? [t('offre.acte.oui')] : []),
  ].join(' ') };
}

/** Ce qu'accomplirait l'effet `flow` d'une option sous `ctx` : l'attaque gratuite qu'il accorde. LDB 40 l.25-31 */
export function faitsDeLaGratuite(ctx: Pick<ExecCtx, 'get' | 'freeAttack'>, flow: Flow | undefined): FaitAccompli[] {
  const cible = ctx.freeAttack && 'targetId' in ctx.freeAttack && flow && flowHasFreeAttack(flow) ? inBattleId(ctx.get().battle, ctx.freeAttack.targetId) : undefined;
  return cible ? [agressionDe(cible)] : [];
}

/** Dit, à l'appel, si la main a été rendue depuis ce relevé : une étape qui attend s'est ouverte. */
export function releverLaMain(get: Get): () => boolean {
  const porteurs = comptePorteursDeSuite(get());
  return () => comptePorteursDeSuite(get()) > porteurs;
}

/** Rejoue la CONTINUATION `after` d'un `test` (le reste du `sequence`), sous l'issue de ce Test s'il a été jeté (`oc.issue`), sur `c` EN COMBAT (peut ré-appender
 *  une étape `testDeclenche` à la cascade), ou la confie quand la branche a rendu la main (`rendue`). No-op pour un
 *  `after` vide (Test top-level = Mâchoires). */
function playAfter(get: Get, set: SetFn, c: Combatant, after: Flow | undefined, label: string, oc: ExecCtx['opsCtx'] = {}, freeAttack: ExecCtx['freeAttack'] = undefined, rendue = false): void {
  // Le contexte d'ops du Flow suit sa continuation, porteur compris : un `test` resté dans le `sequence` dérive
  // son enjeu de la même entité que celui qui vient d'être joué (#1262 V2 L6d).
  if (!after || after === EMPTY_FLOW) return;
  const ctx: ExecCtx = { get, set, target: c, caster: oc.caster ?? c, label, opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) };
  if (rendue) confierLaSuite(set, [suiteDeCombat(ctx, c, { idNeuf: get().forgerUnId, ...oc, auteurId: auteurDuFlow(oc, oc.caster) }, after)]);
  else runCombatFlow(ctx, after);
}

/** `playAfter` d'un applier de cascade, puis le drain de la file différée (`drainPendingLog`,
 *  `effets/journal.ts`) : les entrées rendues rejoignent l'`applique` de l'étape, que `commitStep`
 *  (`cascade.ts`) journalise après l'applier. */
export function suiteDEtape(get: Get, set: SetFn, c: Combatant, after: Flow | undefined, label: string, oc?: ExecCtx['opsCtx'], freeAttack?: ExecCtx['freeAttack'], rendue?: boolean): EntreeDuJournal[] {
  playAfter(get, set, c, after, label, oc, freeAttack, rendue);
  return drainPendingLog(get, set).map((e) => e.entree);
}

/**
 * LES FRAPPES QU'ACCORDE UNE MANŒUVRE OU UN SORT, mises en file (`poursuivreLesFrappes`), ce qui suit la feuille devenant la suite de la
 * file. L'unité du `on` de la feuille frappe l'autre pôle, ou ceux du bord de l'auteur (`bordDe`) frappent la cible : `frappeurs`, ses gens ou ses bêtes ; l'arme `choc`, son véhicule,
 * chacun au prix de son Action sous `sansAction` ; `contre` offre à la riposte les corps du bord de l'auteur. Une feuille
 * à plusieurs ops se scinde, pour que chacune se joue à son rang. `aLaRonde`, l'unité frappe chacun de ceux qui l'entourent ;
 * `nue`, ses Traits et ses Talents se taisent jusqu'au bout de la file. SWC 05 ; HEPG 30 ; TOS 28 l.73 ; TOS 29 ; #7491
 */
function mettreLesFrappesEnFile(ctx: ExecCtx, { key: cle, designee }: FrappesDeManoeuvre, unit: Combatant, effet: EffectOp, oc: OpsCtx, reste: Flow[]): PasDeFlow<Effect, void> {
  const { battle, scene, catalogue: cat } = ctx.get();
  const rang = effet.ops.findIndex((o) => o.op === 'grantFreeAttack');
  if (effet.ops.length > 1) {
    const etapes = [effet.ops.slice(0, rang), [effet.ops[rang]], effet.ops.slice(rang + 1)].filter((ops) => ops.length)
      .map((ops): Flow => ({ kind: 'effet', effet: { ...effet, ops } }));
    return { kind: 'sequence', etapes };
  }
  const op = effet.ops[rang];
  const { caster: auteur, target: cible } = ctx;
  if (op.op !== 'grantFreeAttack' || !battle || !auteur || !cible) return undefined;
  const pertes: Applique = [];
  if (cible.wounds.current <= 0) applyZeroWounds(cible, auteur.id, pertes, cat);
  enfilerAuJournal(ctx.get, ctx.set, pertes, cible.id);
  journaliser(ctx.get, ctx.set, [], 'information', { extra: drainPendingLog(ctx.get, ctx.set) });
  const duBord = !!op.frappeurs || op.weapon === 'choc';
  const bord = duBord || op.contre ? bordDe(battle.combatants, auteur, cat) : undefined;
  const frappeurs = !duBord ? [unit] : !bord ? [] : op.weapon === 'choc' ? [bord.vehicule] : op.frappeurs === 'attelage' ? bord.betes : bord.gens;
  const vises = op.contre ? (bord ? [bord.vehicule, ...bord.corps] : []) : [duBord || unit.id === auteur.id ? cible : auteur];
  const { frappeurs: _f, sansAction, contre: _c, aLaRonde, bonusDegats, ...frappe } = op;
  const ronde = aLaRonde === undefined || !unit.pos ? undefined : battle.combatants.filter((c) => c.pos && !corpsDuCouple(battle, unit).includes(c) && !isOutOfAction(c, cat) && distanceDeContact(scene, unit, c, cat) <= Math.max(1, porteeEnCases(aLaRonde, echelleDe(scene))));
  if (op.nue) for (const c of frappeurs) taireLesDons(c, ctx.label, cat);
  const figee: GameOp = { ...frappe, ...(bonusDegats === undefined ? {} : { bonusDegats: valeurSansTirage(bonusDegats, auteur, cat) }) };
  poursuivreLesFrappes(ctx.get, ctx.set, {
    frappes: frappeurs.flatMap((c) => (ronde ? ronde.map((v) => [v]) : [vises]).map((contre) => ({
      frappeurId: c.id, cibles: contre.map((v) => v.id), cle, label: ctx.label,
      flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [figee] } }, ...(designee ? { designee } : {}), ...(c.id === auteur.id ? { apresLeCoup: { touche: true } } : {}), ...(oc.jetDeLAuteur ? { jetDeLAuteur: oc.jetDeLAuteur } : {}), ...(sansAction ? { prendLAction: garanti(oc.source, cle, 'source de la frappe qui prend l’Action') } : {}),
    }))),
    fin: [...(op.nue ? [{ verbe: 'rendreLesDons' as const, frappeurs: frappeurs.map((c) => c.id) }] : []), ...(reste.length ? [suiteDeCombat(ctx, unit, oc, { kind: 'sequence', etapes: reste })] : [])],
  });
  return FIN_DU_FLOW;
}

/**
 * Hôte de COMBAT d'`executerFlow` — comme `runFlow` (côté scène), il porte la CONTINUATION : un
 * nœud `test` enfoui suspend en empaquetant le reste de la pile dans `after` puis délègue à
 * `resolveFlowTest`. `effet` ops → `applyOps` sur la bonne cible (`on:'caster'`/`target`, le témoin `heroId`) ; `si` → branche
 * sur `combatConditionCtx` ; `on: 'navire'` → `appliquerAuNavire`. Le journal part dans la file différée (`pendingLogQueue`). Pas de boucle → termine.
 */
export function runCombatFlow(ctx: ExecCtx, flow: Flow): void {
  const etat = ctx.get();
  const { catalogue } = etat;
  const oc: OpsCtx = { idNeuf: etat.forgerUnId, nomDIndividu: nomDIndividu(etat), now: etat.gameTime, caster: ctx.caster, ...ctx.opsCtx, catalogue, auteurId: auteurDuFlow(ctx.opsCtx, ctx.caster) };
  // La reprise n'est formée que si le Flow tire une valeur : son contexte doit alors franchir la porte des dés.
  const lie = tiragesDuFlow(flow).definitions.size
    ? lierLaSuite(ctx.get, ctx.set, suiteDeCombat(ctx, garanti(ctx.target ?? ctx.caster, oc.auteurId ?? undefined, 'porteur du Flow'), oc, structuredClone(flow)))
    : { flow: structuredClone(flow) }; // #2097
  if (lie === MAIN_RENDUE) return;
  // Les Conditions et les Tests lisent le contexte que les feuilles précédentes ont écrit (`woundsDealt`, `blessuresRecues`).
  const vivant: ExecCtx = { ...ctx, opsCtx: oc };
  const seuils: Flow[] = [];
  dansUnEvenement(() => executerFlow<Effect, void>(lie.flow, {
    conditions: () => conditionsDuFlow(vivant, catalogue),
    feuille: (node, reste) => {
      if (node.effet.type !== 'ops') return undefined;
      const { on, heroId } = node.effet;
      if (on === 'navire') {
        if (vivant.caster && ctx.get().battle && node.effet.ops.some((o) => o.op === 'perilDeMer' && o.apaise)) { apaiserUnTourbillon(ctx.get, ctx.set, vivant.caster, oc); return undefined; }
        const porteur = garanti(vivant.target ?? vivant.caster, on, 'porteur du Flow');
        const avant = comptePorteursDeSuite(ctx.get());
        jouerSurLeNavire(ctx.get, ctx.set, node.effet, oc, porteur.id, vivant.target);
        if (comptePorteursDeSuite(ctx.get()) <= avant) return undefined;
        const { etapes } = reste();
        if (etapes.length) confierLaSuite(ctx.set, [suiteDeCombat(ctx, porteur, oc, { kind: 'sequence', etapes })]);
        return FIN_DU_FLOW;
      }
      const unit = heroId !== undefined ? porteurParId(ctx.get(), heroId) : on === 'caster' ? vivant.caster : vivant.target;
      if (!unit) return undefined;
      // Trait psy envers une personne CHOISIE (VDM 63 l.78) : la personne est désignée AVANT `applyOps`.
      if (node.effet.ops.some(visePersonneChoisie)) return designerLaPersonne(ctx, unit, node.effet, oc, reste);
      // Ops IMPURES `grantFreeAttack` : résolues par `accorderLAttaqueGratuite` (combat/suiteDuCoup) — la frappe
      // vise le TIERS de `ctx.freeAttack` (chargeur/victime), pas `unit` (le porteur). `applyOps` les
      // laisse inertes → on les passe quand même (no-op) pour garder le journal des autres ops.
      // Gratuite terminale : `refuserLaGratuiteNonTerminale` (data/schemas/grammaire/mecanique/fabrique.ts, #4011).
      if (ctx.freeAttack && node.effet.ops.some((op) => op.op === 'grantFreeAttack')) {
        if (!('targetId' in ctx.freeAttack)) return mettreLesFrappesEnFile(ctx, ctx.freeAttack, unit, node.effet, oc, [...seuils, ...reste().etapes]);
        for (const op of node.effet.ops) {
          if (op.op === 'grantFreeAttack' && accorderLAttaqueGratuite(ctx.get, ctx.set, unit, op, ctx.freeAttack, oc)) break;
        }
      }
      // Op IMPURE `interruptFocus` (LDB 46 l.147) : `applyFocusInterruption` (combat/tirsPreventifs) résout l'interruption
      // sur `unit` (le focaliseur) — perte des DR + Imparfaite Mineure (qui peut appender sa propre étape).
      for (const op of node.effet.ops) if (op.op === 'interruptFocus') applyFocusInterruption(ctx.get, ctx.set, unit, op.sansContrecoup);
      // AA 68 l.25, AA 69 l.11-31 ; EDOC 043 l.45-47, EDOC 047 l.19
      for (const op of node.effet.ops) {
        if (op.op === 'desarconner') desarconner(ctx.get, ctx.set, unit, 'cavalier', false, ctx.opsCtx?.issue);
        if (op.op === 'prendreLaSelle' && ctx.caster) prendreLaSelle(ctx.get, ctx.set, unit, ctx.caster, ctx.opsCtx?.issue);
        if (op.op === 'prendreLePiedDansLEtrier' && ctx.caster) prendreLePied(ctx.get, ctx.set, unit, ctx.caster, !!op.auPas);
        if (op.op === 'tenirEnSelle') sAccrocher(ctx.get, unit);
        if (op.op === 'ralentirLaCharge') ralentirLaCharge(ctx.get, ctx.caster);
        if (op.op === 'quitterLaRencontre') quitterLaRencontre(ctx.get, ctx.set, unit);
      }
      // Op IMPURE `breakBlade` (LDB 62 l.278) : `applyBladeTrap` (combat/piege) désarme/brise la lame de
      // l'attaquant ciblé (`ctx.piegeALame`). `unit` = le défenseur piégeur ; le DR net du Test (`ctx.opsCtx.issue`)
      // dit la victoire Stupéfiante (→ bris). Le hook EMPILE sa conséquence comme étape
      // d'affichage propre (mirroir du Coup Critique) → rien à journaliser ici.
      // La Sauvegarde Solide de la lame peut partir à la porte (#1508 T3b-4) : le reste du Flow est
      // alors SA continuation, et le nœud re-entre PRIVÉ de l'op déjà jouée (jamais deux bris).
      if (ctx.piegeALame && node.effet.ops.some((op) => op.op === 'breakBlade')
        && applyBladeTrap(ctx.get, ctx.set, unit, ctx.piegeALame, ctx.opsCtx?.issue?.sl ?? 0) === MAIN_RENDUE) {
        const prive = { ...node, effet: { ...node.effet, ops: node.effet.ops.filter((op) => op.op !== 'breakBlade') } };
        confierLaSuite(ctx.set, [suiteDeCombat(ctx, unit, oc, { kind: 'sequence', etapes: [prive, ...reste().etapes] })]);
        return FIN_DU_FLOW;
      }
      // Les ops de conduite d'un véhicule attelé (`conduiteDeCoque`, `problemeDeVehicule`), avant les autres de la feuille : le
      // choix du conducteur, surfacé, ou les dés et l'épreuve d'un problème retiennent celles-ci, les ops de conduite qui
      // suivent et la suite. SWC 05 l.95, l.103-105
      for (const [rang, op] of node.effet.ops.entries()) {
        // La course d'un engin tire sa direction à la porte avant de se jouer. EW 17 l.20
        if (op.op === 'avancerLaCoque' && typeof op.direction === 'object') {
          const ops = [...(peutCourir(ctx.get(), unit) ? [{ ...op, direction: { tire: 'direction', de: op.direction } }] : []), ...node.effet.ops.slice(rang + 1)];
          runCombatFlow({ ...vivant }, { kind: 'sequence', etapes: [...(ops.length ? [{ ...node, effet: { ...node.effet, ops } }] : []), ...reste().etapes] });
          return FIN_DU_FLOW;
        }
        if ((op.op === 'avancerLaCoque' && avancerLaCoque(ctx.get, ctx.set, unit, op, vivant.target)) || (op.op === 'conduire' && conduire(ctx.get, ctx.set, unit, op)) || (op.op === 'subirUnProbleme' && subirUnProbleme(ctx.get, ctx.set, unit, op))) {
          const suivantes = node.effet.ops.filter((o, i) => i > rang || (o.op !== 'avancerLaCoque' && o.op !== 'conduire' && o.op !== 'subirUnProbleme'));
          const etapes: Flow[] = [...(suivantes.length ? [{ ...node, effet: { ...node.effet, ops: suivantes } }] : []), ...reste().etapes];
          if (etapes.length) confierLaSuite(ctx.set, [suiteDeCombat(ctx, unit, oc, { kind: 'sequence', etapes })]);
          return FIN_DU_FLOW;
        }
      }
      // Les Critiques qu'ouvre la réserve du véhicule (`ouvrirLesCritiques`) : leurs dés retiennent les autres ops de la
      // feuille et la suite. EW 18 l.13
      const critiques = node.effet.ops.flatMap((op) => (op.op === 'shipCritical' ? [op] : []));
      if (critiques.length && isVehicle(unit)) {
        const avant = comptePorteursDeSuite(ctx.get());
        enfilerAuJournal(ctx.get, ctx.set, ouvrirLesCritiques(ctx.get, ctx.set, {
          coqueId: unit.id, file: critiques.flatMap((op) => tetesDeLOp(op, resolveFormula(op.count, caracDuCombattant(unit, catalogue), undefined, undefined, undefined, undefined, undefined, undefined, catalogue))),
          ...(critiques.some((op) => op.equipageEpargne) ? { equipageEpargne: true as const } : {}),
        }), unit.id);
        ctx.set(touchActors(ctx.get()));
        const ops = node.effet.ops.filter((op) => op.op !== 'shipCritical');
        const etapes: Flow[] = [...(ops.length ? [{ ...node, effet: { ...node.effet, ops } }] : []), ...reste().etapes];
        if (comptePorteursDeSuite(ctx.get()) <= avant) { runCombatFlow({ ...vivant }, { kind: 'sequence', etapes }); return FIN_DU_FLOW; }
        if (etapes.length) confierLaSuite(ctx.set, [suiteDeCombat(ctx, unit, oc, { kind: 'sequence', etapes })]);
        return FIN_DU_FLOW;
      }
      // `applyLeafOps` = SOURCE UNIQUE d'application d'une feuille : contexte de FEUILLE
      // (untilTime/label bakés — consommable) + programmation des ops IMPURES `delayed`. Le lanceur y lit la cible en `victime`.
      const lines = applyLeafOps(ctx.get, ctx.set, unit, node.effet, on === 'caster' && !oc.victime && vivant.target && vivant.target.id !== unit.id ? { ...oc, victime: vivant.target } : oc);
      vivant.target = apresLesOpsDuMonde(ctx.get, vivant.target, node.effet.ops);
      oc.caster = apresLesOpsDuMonde(ctx.get, oc.caster, node.effet.ops);
      vivant.caster = apresLesOpsDuMonde(ctx.get, vivant.caster, node.effet.ops);
      // Feuille partie à la PORTE (#1508) : le reste de la pile est SA continuation — MÊME geste
      // que le `test` ci-dessous, et pour la même raison. Poursuivre ici appliquerait les
      // nœuds suivants AVANT la conséquence qui attend son dé, inversant l'ordre de l'auteur.
      if (lines === MAIN_RENDUE) {
        const steps = reste().etapes;
        if (steps.length) confierLaSuite(ctx.set, [suiteDeCombat(ctx, unit, oc, { kind: 'sequence', etapes: steps })]);
        return FIN_DU_FLOW;
      }
      // L'op d'amputation peut avoir déclenché une épreuve de plus. La placer APRÈS
      // le Test initial dans sa continuation, même si ce premier jet suspend le Flow.
      if (node.effet.ops.some((op) => op.op === 'amputer')) seuils.push(...prendreEpreuvesDuCumul(unit).map((e) => e.flow));
      ctx.set(touchActors(ctx.get())); enfilerAuJournal(ctx.get, ctx.set, lines, unit.id);
      return undefined;
    },
    test: (node, reste) => {
      const suite = reste();
      const { parPion, ...test } = node.test;
      if (parPion) {
        const n = vivant.target ? stacks(vivant.target, parPion.id, catalogue) : 0;
        runCombatFlow(vivant, { kind: 'sequence', etapes: [...Array.from({ length: n }, () => ({ ...node, test })), ...seuils, ...suite.etapes] });
        return FIN_DU_FLOW;
      }
      resolveFlowTest(vivant, node, seuils.length ? { kind: 'sequence', etapes: [...seuils, ...suite.etapes] } : suite);
      return FIN_DU_FLOW;
    },
    choix: (node, reste) => {
      resolveFlowChoice(vivant, node, reste());
      return FIN_DU_FLOW;
    },
    quantite: (node, reste) => {
      resolveFlowQuantity(vivant, node, reste());
      return FIN_DU_FLOW;
    },
    repartition: (node, reste) => {
      const lanceur = garanti(ctx.caster, oc.auteurId ?? undefined, 'lanceur de la répartition');
      jouerLaRepartition(vivant, { noeud: node, rang: 1, total: nombreDeDesignations(node, oc, lanceur, catalogue), ids: node.autour ? idsAutour(ctx, node.autour, lanceur, catalogue) : oc.ciblesDesignables ?? [] }, reste());
      return FIN_DU_FLOW;
    },
    // Un sous-Flow par adversaire Engagé avec l'auteur, ou que l'auteur désigne, l'un après l'autre, puis la suite. HEP 30
    pourChaque: (node, reste) => {
      const { battle } = ctx.get();
      const auteur = ctx.caster;
      if (typeof node.who === 'object' && 'auChoix' in node.who) {
        designerLesAdversaires(vivant, garanti(auteur, node.kind, 'auteur qui désigne'), node.who.auChoix, node.faire, oc, { kind: 'sequence', etapes: [...seuils, ...reste().etapes] });
        return FIN_DU_FLOW;
      }
      const engages = typeof node.who === 'object' && 'autourDe' in node.who ? dansLesAires(ctx.get, ctx.set, { auteur: [auteur], cible: [vivant.target], lesDeux: [vivant.target, auteur] }[node.who.autourDe].map((c) => garanti(c, node.kind, 'centre de l’aire')), node.who.radiusM)
        : typeof node.who === 'object' ? autourDuVehicule(ctx.get().scene, battle?.combatants ?? [], garanti(auteur, node.kind, 'servant du véhicule'), node.who, catalogue) : battle && auteur ? adversairesEngages({ active: auteur, battle }, catalogue).filter((c) => !isOutOfAction(c, catalogue)) : [];
      const vises = node.aPortee && auteur ? engages.filter((c) => aPorteeDeMelee(ctx.get().scene, auteur, c, catalogue)) : engages;
      const etapes = [...seuils, ...reste().etapes];
      jouerLesClotures(ctx.get, ctx.set, [
        ...vises.map((c) => suiteDeCombat({ ...ctx, target: c }, c, oc, node.faire)),
        ...(etapes.length ? [suiteDeCombat(ctx, garanti(ctx.target ?? auteur, node.kind, 'porteur du Flow'), oc, { kind: 'sequence', etapes })] : []),
      ]);
      return FIN_DU_FLOW;
    },
    // Les passages reviennent en tête de pile ; ceux qui tirent une valeur liée rentrent par la porte des dés. PDTC 27 l.198
    repeter: (node, reste) => {
      const referent = garanti(vivant.caster ?? vivant.target, node.kind, 'porteur du Flow');
      const etapes = passagesDuFlow(node, resolveFormula(node.fois, referent, undefined, oc.indice, oc.stacks, oc.engagedAdvantageGap, oc.woundsDealt, oc, catalogue));
      const passages: Flow = { kind: 'sequence', etapes };
      if (!tiragesDuFlow(passages).definitions.size) return passages;
      runCombatFlow(vivant, { kind: 'sequence', etapes: [...etapes, ...seuils, ...reste().etapes] });
      return FIN_DU_FLOW;
    },
    fin: () => undefined,
  }, catalogue));
}

/** Les vivants à `metres` au plus de l'un des `centres`, eux compris, chacun une fois. VDM 96 l.110 */
function dansLesAires(get: Get, set: SetFn, centres: readonly Combatant[], metres: number): readonly Combatant[] {
  const couverts = centres.flatMap((centre) => autourDe(get, centre, metres, (c) => !c.dead).vises);
  return hebergerLesCibles(get, set, [...new Map(couverts.map((c) => [c.id, c])).values()]);
}

/** Arrêt d'un Flow de combat : ce qui reste de la pile a été confié à une étape, une modale ou une reprise. */
const FIN_DU_FLOW: ArretDeFlow<void> = { arret: undefined };

/** Celui des adversaires de `c` encore debout qui vaut le plus à ce qu'oppose `opp` ; `undefined` sans adversaire. CRB 027 l.31 */
function meilleurAdversaire(get: Get, c: Combatant, opp: NonNullable<FlowTest['opposed']>, cat: Catalogue): Combatant | undefined {
  const debout = (get().battle?.combatants ?? []).filter((a) => seCombattent(campOf(c), campOf(a)) && !isOutOfAction(a, cat));
  return membreAuTest(debout, sujetDeLOpposition(opp), 'meilleur', cat);
}

/** Qui s'oppose au Test `ft` de `c` (`opposant`), et l'opposition qu'il tient (`opp`, `adversaire`), absente quand `ft` en cherche un
 *  parmi ses adversaires sans le trouver. */
function oppositionDuTest(ctx: ExecCtx, c: Combatant, ft: FlowTest, cat: Catalogue): { opposant?: Combatant; opp?: FlowTest['opposed']; adversaire?: Combatant } {
  if (ft.opposed?.face !== 'adversaires') return { opposant: ctx.caster, opp: ft.opposed, ...(ft.opposed ? { adversaire: ctx.caster } : {}) };
  const opposant = meilleurAdversaire(ctx.get, c, ft.opposed, cat);
  return opposant ? { opposant, opp: ft.opposed, adversaire: opposant } : {};
}

/**
 * POINT DE DÉCISION UNIQUE sur un nœud `test`. `target` = le combattant qui jette (référent = la cible
 * du sous-Flow) ; `after` = continuation reprise APRÈS la branche.
 *  - héros MANUEL → étape de cascade `testDeclenche` INFLUENÇABLE (Chance/Pacte/Résilience) ;
 *    on ne touche QUE `pendingCascade` (jamais `battle.log` depuis ce hook profond).
 *  - sinon (ennemi / cadence auto) → jet INLINE + branche + `after`, lignes → file différée.
 *  - ATTAQUANT d'un Test opposé qu'un siège tient → sa fenêtre d'abord (`etapeDeLAdversaire`), puis l'étape du défenseur, tenu ou non ; jet d'office dans une séquence parquée.
 *
 * Test OPPOSÉ (`ft.opposed`, Assommante LDB 62 l.233) : l'ATTAQUANT (`ctx.caster`, le porteur, ou `meilleurAdversaire` sous `opposed.face`) est
 * PRÉ-JETÉ et FIGÉ (`aT`) AVANT que le défenseur (`c`) ne jette — l'issue success/sl du défenseur vient
 * de `resolveOpposed(jetDéfenseur, aT)` (PAS `roll ≤ target`). Côté héros manuel, `aT` voyage dans
 * `meta.opposed` (sérialisable, coop) et la cascade re-oppose à chaque influence (calque `recover`/
 * `disengage`) ; côté ennemi/auto, on re-oppose INLINE. Le défenseur RÉSISTE (branche `reussite`) si
 * l'attaquant ne l'emporte PAS (défenseur OU ÉGALITÉ).
 *
 * Test de l'AUTEUR (`ft.jeteur`, #7491) : fenêtre, pénalité, journal et `onOwnTestFailed` au jeteur (`jeteurDuTest`) ; branche
 * et `after` à la cible, la branche recevant le jet (`OpsCtx.jetDeLAuteur`) ; un Test opposé qui garde ce jet le relaie au DR net
 * (`jetAuDRNet`). `ft.deImpose` : le dé que le Test vaut, sans jet, aux deux voies. SWC 05 l.125
 *
 * Test de la cible montée (`ft.parLaMonture`) : elle ou sa monture jette, la plus sûre présélectionnée ; la branche vise la cible. VDM 39 l.162
 * Test d'un véhicule (`ft.parLeBord`) : l'un de ceux qui sont à son bord jette, de même ; sans personne en état, aucun Test. MDG 21 l.39
 *
 * Test opposé ÉTENDU (`opposed.drCible`) : chaque Round est une opposition entière, aux `cumuls` des deux camps ; la branche ne
 * se joue qu'au Round qui clôt (`roundOppose`). LDB 12 l.160-174 ; PDTC 27 l.303
 */
export function resolveFlowTest(ctx: ExecCtx, node: Extract<Flow, { kind: 'test' }>, after: Flow, cumuls: CumulsOpposes = { attaquant: 0, defenseur: 0 }): void {
  // ENJEU du Test, résolu ICI pour TOUTES les voies en aval (étape mono, jet inline, modale de scène) :
  // celui DÉCLARÉ par la donnée prime, sinon celui DÉRIVÉ de l'entité porteuse (#1262 V2 L6d).
  const { catalogue: cat } = ctx.get();
  const whenHolds = conditionsTenues(ctx.get());
  const cible = ctx.target!;
  const declare = dansSonContexte(withDerivedStake(contreLIncantation(avecLeContexteDEtat(node, cat).test, ctx.opsCtx), ctx.opsCtx?.source, cat), node.echec);
  const { battle } = ctx.get();
  const monture = declare.parLaMonture && battle ? mountOf(battle, cible) : undefined;
  // Gates de l'op `test` reportées sur le nœud (sémantique IDENTIQUE) — évaluées AVANT de poser l'étape /
  // jeter : la cible est connue (combat). Gate non passée ⇒ no-op (ni étape ni branche, comme l'op
  // `break`) MAIS la continuation `after` est jouée (= ops suivantes du `effet` d'origine).
  const cc = conditionsDuFlow(ctx, cat); // contexte d'évaluation (géométrie d'arène + ActorView) pour when/difficultyBy
  // Gates op-level (immunité/groupes) + GATE générique de Condition (`when`, Brisé : « pas Engagé OU Cœur
  // vaillant, ET pions restants ») — SOURCE UNIQUE partagée avec la voie inline (`resolveInlineFlowTest`).
  const oc: ExecCtx['opsCtx'] = { ...(ctx.caster ? { caster: ctx.caster } : {}), ...ctx.opsCtx, catalogue: cat };
  // La SURFACE est le seul critère de la fenêtre : un porteur hors d'action reçoit son étape (un Test déclenché le vise
  // LUI, il ne demande pas d'agir — le gate d'Action du tour, lui, filtre ; #1265).
  const jeteurs = jeteursDuTest(ctx.get, declare, cible, ctx.caster, monture, cat);
  if (!jeteurs) return playAfter(ctx.get, ctx.set, cible, after, ctx.label, oc, ctx.freeAttack);
  const { tenant, autres } = jeteurs;
  const surface = surfaceDuJet(ctx.get, tenant.id);
  const c = autres.length && !surface ? lePlusSur(tenant, declare, cc, whenHolds, ctx.get().battle, cat, autres) : tenant;
  const ft = surface ? declare : surLaVoieRetenue(c, declare, cc, whenHolds, ctx.get().battle, cat);
  const { opposant, opp, adversaire } = oppositionDuTest(ctx, c, ft, cat);
  const decision = resoudreFlowTest(ft, { cc, sujet: c, adversaire: opposant, catalogue: cat });
  if (!decision.joue) {
    if (oc.franchissement) poursuivreLeFranchissement(ctx.get, ctx.set, oc.franchissement, true);
    playAfter(ctx.get, ctx.set, cible, after, ctx.label, oc, ctx.freeAttack);
    return;
  }
  jouerLeTestDecide(ctx, node, after, cumuls, { cible, monture, c, autres, surface, ft, cc, oc, whenHolds, decision, opp, adversaire });
}

/** Le Test que `resolveFlowTest` a décidé : qui jette (`c`, et les `autres` qu'il peut préférer), à quelle voie, contre qui. */
interface TestDecide {
  cible: Combatant;
  monture: Combatant | undefined;
  c: Combatant;
  autres: readonly Combatant[];
  /** `c` est tenu par un siège humain à la cadence manuelle : le Test s'offre à sa fenêtre. */
  surface: boolean;
  ft: TestAEnjeu;
  cc: ConditionCtx;
  oc: NonNullable<ExecCtx['opsCtx']>;
  whenHolds: WhenHolds;
  decision: ReturnType<typeof resoudreFlowTest>;
  opp: FlowTest['opposed'];
  adversaire: Combatant | undefined;
}

/** Ouvre l'étape du Test décidé, ou le jette sur-le-champ, joue sa branche et poursuit `after`. */
function jouerLeTestDecide(ctx: ExecCtx, node: Extract<Flow, { kind: 'test' }>, after: Flow, cumuls: CumulsOpposes, { cible, monture, c, autres, surface, ft, cc, oc, whenHolds, decision, opp, adversaire }: TestDecide): void {
  const { catalogue: cat } = ctx.get();
  // Valeur TESTÉE du jet INLINE (le squelette d'étape, lui, vient du monteur canonique) — pénalité d'État
  // comptée UNE seule fois (RAW : −10 d'Empoisonné/Sonné/… au Test, LDB 16, pas deux) :
  //  · Test SIMPLE → `base` BRUT (`rawCombatTestBase`, sans pénalité d'État) + `combatTestPenalty` (ci-dessous).
  //  · Test OPPOSÉ → `base` = `testValue` (porte déjà la pénalité d'État) + aucune pénalité ajoutée (penalty 0).
  const face = adversaire ? { ...ft, adversaire } : ft;
  const base = opp ? testValue(c, face, undefined, cat) : rawCombatTestBase(c, ft, undefined, cat);
  const { difficulty } = decision;
  const skillLabel = testSkillLabel(ft, cat) ?? 'Test';
  const intitule = dataLabel(ft.label, skillLabel);
  const label = opp?.drCible ? intituleDuRound(intitule, cumuls, opp.drCible) : intitule;
  // Test SIMPLE : `combatTestPenalty` (sur le `base` BRUT → −10 d'État compté une fois). Test OPPOSÉ : ce qu'impose
  // l'adversaire (`incomingTestLines`), `testValue` portant déjà la pénalité d'État.
  const milieu = ctx.get().scene?.environment;
  const contreLePorteur = adversaire ? incomingTestLines(adversaire, decision.sujet, milieu, cat) : { surLaCible: [], surLeDR: [] };
  const penalty = opp ? contreLePorteur.surLaCible.reduce((n, l) => n + l.value, 0) : combatTestPenalty(c, contexteDesEtats(c, ft, undefined, cat), cat);
  // Test OPPOSÉ : PRÉ-JET de l'attaquant (porteur), FIGÉ, AVANT le jet du défenseur — même ordre RNG que
  // `opposedTest()` (attaquant puis défenseur). Référent = `adversaire`.
  // Un freeze FOURNI par le producteur (`ctx.opposedFreeze`) n'est jamais re-jeté : c'est l'opposition
  // UNIQUE de la situation (N défenseurs, un seul jet d'attaquant — LDB 13 l.67).
  const garde = opp && adversaire && !ctx.opposedFreeze ? jetDeLAuteurOppose(oc, opposedAttackerFreeze(opp).test) : undefined;
  const duJetGarde = garde ? lignesDuJetGarde(opp!, adversaire!, ctx.get().battle, cat) : [];
  const jetDeLAttaquant = (oppose: NonNullable<FlowTest['opposed']>, jeteur: Combatant): { jeteur: Combatant; sujet: SujetContextualise; ligne: BandLigne } => {
    const ligne = incomingTestLines(c, { ...sujetDeLOpposition(oppose), contexte: ft.contexte }, milieu, cat);
    return {
      jeteur, sujet: { ...sujetDeLOpposition(oppose), ...contexteDeQuiSOppose(ft, cat), adversaire: c },
      ligne: ligneDeLOpposition(oppose, { ...ligne, surLeDR: [...ligne.surLeDR, ...surLeDRDeLAttaquant(oppose, jeteur, oc, cat)] }),
    };
  };
  const aJeter = opp && adversaire && !ctx.opposedFreeze && !garde ? jetDeLAttaquant(opp, adversaire) : undefined;
  // LDB 12 l.160 ; LDB 17 l.17. Dans une séquence que l'application en cours a parquée sous le combat qu'elle ouvre, cette fenêtre n'irait qu'à l'issue de ce combat : il se jette d'office.
  const validee = idDeLEtapeEnValidation();
  const parquee = validee !== null && ctx.get().suspendedCascades.some((p) => p.participants.some((st) => st.id === validee));
  const enFenetre = aJeter && !parquee && surfaceOf(ctx.get, aJeter.jeteur.id) ? aJeter : undefined;
  const aT: TestResult | undefined = !opp || !adversaire || enFenetre ? undefined
    : aJeter ? rollFrozenOpposedAttacker(aJeter.jeteur, aJeter.sujet, decision.declaree, whenHolds, cat, aJeter.ligne)
    : ctx.opposedFreeze ?? (garde && duJetGarde.length ? bumpSL(garde, sommeDesModificateursDR(duJetGarde), getTestPolicy(cat)) : garde);
  const deImpose = ft.deImpose && evalCondition(ft.deImpose.when, cc, cat) ? ft.deImpose.de : undefined;
  const selonLaTaille = opp?.attacker === 'force' && ft.characteristic === 'force' && adversaire ? issuesSelonLaTaille(adversaire, c, cat) : undefined;
  if (surface || enFenetre) {
    // Porteur SURFACÉ (un siège humain QUELCONQUE le tient, cadence manuelle) : étape INFLUENÇABLE,
    // suspendue dans la cascade et routée à SON siège. Branche + `after` (et,
    // pour une réaction, le contexte sérialisable `freeAttack`/`piegeALame`) voyagent dans le meta → rejoués
    // par l'applier. Test OPPOSÉ : squelette minté ICI (`monoStep`) — ligne montée par le MONTEUR CANONIQUE
    // HORS canal combat (convention `testValue`) + `aT` figé dans le meta pour ré-opposer à
    // chaque influence. Test SIMPLE : `simpleTriggeredTestStep` (source unique).
    // `issueTue` : ce Test est LUI-MÊME l'effet d'une issue de Test (FM de palier 2 des Crampes, MSRC 53-56) — l'étampe
    // empêche `commitStep` de jouer la sienne (garde de ré-entrance qui survit à la cadence asynchrone du héros).
    // Le contexte d'ops PORTÉ (`porterOpsCtx`) voyage aussi dans le `meta` : la branche et la continuation
    // rejouées par l'applier gardent l'horloge, la source et le porteur du Flow (#1262 V2 L6d ; #1463).
    const extraMeta = { opsDeCtx: porterOpsCtx({ idNeuf: ctx.get().forgerUnId, ...oc, auteurId: auteurDuFlow(oc, oc.caster) }), ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}), ...(ctx.piegeALame ? { piegeALame: ctx.piegeALame } : {}), ...(ctx.opsCtx?.issueTue ? { issueTue: true } : {}), ...(ft.jeteur || monture || ft.parLeBord ? { choiceTargetId: cible.id } : {}), ...(deImpose === undefined ? {} : { deImpose }) };
    const opposition: Omit<OpposedFreeze, 'aT'> | undefined = opp && adversaire && {
      attackerId: adversaire.id, attackerName: nomDe(adversaire), ...opposedAttackerFreeze(opp), difficulty: decision.declaree, ...(duJetGarde.length ? { modsDR: duJetGarde } : {}), ...drAccordesALOpposition(ft, cc, cat),
      ...(opp.defenderMustWin ? { defenderMustWin: true } : {}), ...(selonLaTaille ? { selonLaTaille } : {}), ...(opp.drCible ? { etendu: { noeud: { ...node, test: ft }, cumuls } } : {}), ...(aJeter ? { issueDuFige: true } : {}),
    };
    const step = opposition && adversaire
      ? monoStep({
        id: triggeredTestStepId(c, ft.label, skillLabel), kind: 'testDeclenche', icon: 'navigation/des', rollLabel: skillLabel,
        actor: c, ligne: { test: { ...decision.sujet, adversaire }, whenHolds, ...contreLePorteur }, label, difficulty,
        stake: ft.stake,
        meta: { onSuccess: node.reussite, onFail: node.echec, after, ...(aT ? { opposed: { aT, ...opposition } } : {}), ...extraMeta, differeLaSuite: true },
        ...(ft.menace ? { menace: ft.menace } : {}),
      }, cat)
      : simpleTriggeredTestStep(c, ft, cc, { onSuccess: node.reussite, onFail: node.echec }, after, whenHolds, extraMeta, cat, ctx.get().battle, autres);
    // UNE INSTANCE = UN ID : deux Blessures critiques du même coup (LDB 18 l.17, l.53) appendent deux Tests
    // homonymes au même porteur ; l'INDEX d'append les distingue (patron `pushDeviationStep`).
    if (step) pushStep(ctx.set, (index) => {
      const etape = { ...step, id: `${step.id}-${index}` };
      return enFenetre && opposition ? etapeDeLAdversaire(etape, enFenetre.jeteur, { ...enFenetre, difficulty: decision.declaree, whenHolds }, opposition, ft.stake, cat) : etape;
    }, ancreDuDeclencheur);
    return;
  }
  // `exec` (get/set [+ freeAttack/piegeALame]) TOUJOURS fourni : une branche IMPURE (à hook : interruptFocus /
  // la success freeAttack / le breakBlade de Piège-lame) est routée vers `runCombatFlow` par
  // `applyTriggeredTestBranch` (cf. flowHasImpureOp) ; une branche PURE retombe sur `runPureFlowLines`
  // (inchangé). `freeAttack`/`piegeALame` ne sont joints que s'ils existent.
  const exec = { get: ctx.get, set: ctx.set, opsCtx: oc, ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}), ...(ctx.piegeALame ? { piegeALame: ctx.piegeALame } : {}) };
  // Ennemi OU héros rapide/auto : jet INLINE + branche + continuation ; ligne de parité.
  const touches = [c, cible, ...(ctx.caster ? [ctx.caster] : [])].map((x) => x.id); // MyEdO/game#7689
  // `skillLabel` = la Compétence/Caractéristique RÉELLE (cadre de jet), distincte du `label` de situation.
  const teste = designeGaranti(ft, label);
  const apports = apportsAuJetBrut(c, face, cc, cat, ctx.get().battle);
  const duTesteur = lignesDuTesteur(c, face, difficulty, cat);
  const jet: JetDeTest = { porteur: c.id, teste, ...contexteDuSujet({ ...decision.sujet, adversaire }, cat) };
  const cibleDuJet = cibleDuTest(base, difficulty, penalty + apports.value + duTesteur.mods.reduce((n, l) => n + l.value, 0), getTestPolicy(cat), apports.dr + sommeDesModificateursDR([...duTesteur.modsDR, ...contreLePorteur.surLeDR]));
  const t = jetAuxDesDeSesLignes(deImpose === undefined ? jeterLeTest(jet, cibleDuJet, battleRng(), undefined, getTestPolicy(cat), cat) : jeterLeDe(jet, deImpose, cibleDuJet, undefined, getTestPolicy(cat), cat), apports.surLeDR);
  const [peche, pecheEnFace] = [c.sinPoints ?? 0, adversaire?.sinPoints ?? 0]; // LDB 40 l.36, l.46
  const enfiler = (entrees: EntreeDuJournal[]): void => enfilerAuJournal(ctx.get, ctx.set, lignesDUnDeTire(ctx.get(), entrees), c.id);
  if (opp && aT && adversaire) {
    // Test OPPOSÉ inline : l'attaquant figé (1ʳᵉ position) vs le jet du défenseur. `t.success`/`t.sl` du
    // jet simple sont REMPLACÉS par l'issue opposée ; la BRANCHE se lit au socle (`opposedBranchSuccess`
    // — statu quo à l'égalité parfaite, LDB 12 l.160), jamais recomposée ici. Le bonus de DR du défenseur
    // (Piège-lame, LDB 62 l.278) s'AJOUTE à son `sl` AVANT l'opposition (vainqueur ET marge nette).
    const accordes = drAccordesALOpposition(ft, cc, cat);
    // Départage à DR égal (LDB 12 l.160) : les DEUX camps portent leur valeur NUE — l'attaquant depuis
    // son pré-jet (`rollFrozenOpposedAttacker`), le défenseur posée ICI (`t` n'en a pas).
    const o = resoudreOppositionDeCascade(t, { aT, ...accordes, defenderMustWin: opp.defenderMustWin, ...(selonLaTaille ? { selonLaTaille } : {}) }, skillBaseValue(c, sujetEmploye(c, ft, cat), cat));
    const round = opp.drCible ? roundOppose(cumuls, opp.drCible, o, cat) : undefined;
    const branchSuccess = round?.clos?.gagne ?? opposedBranchSuccess(o, opp.defenderMustWin);
    // Chemin INLINE (défenseur non piloté par un humain) : ni l'attaquant ni le défenseur
    // n'ont de rangée `CascadeModal`/RollLine — le journal de combat est la SEULE surface des DEUX
    // jets de ce Test opposé, il les PORTE sur une entrée d'opposition (`entreeDOppositionFigee`), le côté
    // attaquant nommé par la MÊME source que la fenêtre (`opposedAttackerFreeze`).
    const gel = { aT, attackerName: nomDe(adversaire), ...opposedAttackerFreeze(opp), ...accordes };
    const defenseur = campDuJet(nomDe(c), sujetDuTestDeclenche(teste, ft, difficulty, oc.source), t);
    enfiler([entreeDOppositionFigee(gel, defenseur, o.winner, cat)]);
    enfilerAuJournal(ctx.get, ctx.set, departagerLElan(ctx.get, { c, teste }, { c: adversaire, teste: gel.test }, { success: o.winner === 'defenseur', ...(o.winner === 'egalite' ? { statuQuo: true as const } : {}) }, { defenderMustWin: opp.defenderMustWin, sansElan: frappeSansElan(ctx.freeAttack) }), c.id);
    const main = releverLaMain(ctx.get);
    const issue = issueDeTest(o.defender, { gagne: branchSuccess, net: round?.clos?.net ?? o.defender.sl - o.attacker.sl }, cat);
    const lines = round && !round.clos ? [] : applyTriggeredTestBranch(cible, issue, { onSuccess: node.reussite, onFail: node.echec }, garde ? { ...exec, opsCtx: { ...oc, ...jetAuDRNet(o, garde) } } : exec);
    const rendue = main();
    // L'issue du Test OPPOSÉ du porteur (combat, jet inline ennemi/auto).
    lines.push(...jouerLIssueDuTest(ctx.get, c, { issue: issueDeTest(t, { gagne: o.winner === 'defenseur', net: t.sl }, cat), de: t.roll, jet, peche, set: ctx.set, enLigne: true, tue: oc.issueTue, ...(o.winner === 'egalite' ? { statuQuo: true as const } : { oppose: o.winner === 'defenseur' ? 'gagne' as const : 'perdu' as const }) }));
    if (aJeter) lines.push(...jouerLIssueDuTest(ctx.get, adversaire, { issue: issueDeTest(aT, { gagne: o.winner === 'attaquant', net: aT.sl }, cat), de: aT.roll, jet: { porteur: adversaire.id, teste: gel.test }, peche: pecheEnFace, set: ctx.set, enLigne: true, tue: oc.issueTue, ...(o.winner === 'egalite' ? { statuQuo: true as const } : { oppose: o.winner === 'attaquant' ? 'gagne' as const : 'perdu' as const }) })); // LDB 12 l.160
    ctx.set(touchActors(ctx.get(), touches));
    enfiler(lines);
    if (round && !round.clos) roundSuivant(ctx, cible.id, adversaire.id, node, after, round.cumuls);
    else playAfter(ctx.get, ctx.set, cible, after, ctx.label, { ...oc, issue }, ctx.freeAttack, rendue);
    return;
  }
  enfiler([entreeDuTestDeclenche(c, teste, ft, difficulty, t, oc.source)]);
  const issue = issueDeTest(t, { requis: ft.drRequis ?? 0 }, cat);
  const main = releverLaMain(ctx.get);
  const lines = applyTriggeredTestBranch(cible, issue, { onSuccess: node.reussite, onFail: node.echec },
    ft.jeteur ? { ...exec, opsCtx: { ...oc, jetDeLAuteur: { ...t, success: issue.reussi, base: skillBaseValue(c, ft, cat), teste } } } : exec);
  const rendue = main();
  // L'issue du Test SIMPLE du porteur (combat, jet inline ennemi/auto).
  lines.push(...jouerLIssueDuTest(ctx.get, c, { issue: issueDeTest(t, { gagne: t.success, net: t.sl }, cat), de: t.roll, jet, peche, set: ctx.set, enLigne: true, tue: oc.issueTue }));
  ctx.set(touchActors(ctx.get(), touches)); // les combattants ont muté (États retirés)
  enfiler(lines);
  playAfter(ctx.get, ctx.set, cible, after, ctx.label, { ...oc, issue }, ctx.freeAttack, rendue); // continuation APRÈS la branche (ordre du journal)
}

/** Rejoue le Test opposé étendu `noeud` aux `cumuls` du Round clos ; un camp sorti du jeu entre deux Rounds le perd avec sa
 *  conséquence, et la suite `after` se joue. */
export function roundSuivant(ctx: ExecCtx, cibleId: string, attaquantId: string, noeud: Extract<Flow, { kind: 'test' }>, after: Flow, cumuls: CumulsOpposes): void {
  const [cible, caster] = [porteurParId(ctx.get(), cibleId), porteurParId(ctx.get(), attaquantId)];
  if (cible && caster && !cible.dead && !caster.dead) { resolveFlowTest({ ...ctx, target: cible, caster }, noeud, after, cumuls); return; }
  enfilerAuJournal(ctx.get, ctx.set, [entreeDeConsequencePerdue({ libelle: dataLabel(ctx.label) }, 'cible')], cibleId);
  if (cible) playAfter(ctx.get, ctx.set, cible, after, ctx.label, ctx.opsCtx, ctx.freeAttack);
}

/** `flow` accorde-t-il une attaque gratuite que l'auteur ne peut pas prendre (`flowOffreUneAttaqueGratuite`) ? LDB 10 l.78 */
const gratuiteFermee = ({ get, caster, freeAttack }: ExecCtx, flow: Flow): boolean =>
  !!caster && !!freeAttack && 'targetId' in freeAttack && flowHasFreeAttack(flow) && !flowOffreUneAttaqueGratuite(get, caster, flow, freeAttack);

/**
 * POINT DE DÉCISION d'un nœud `choix` — FRÈRE de `resolveFlowTest`, en combat comme hors combat. Le DÉCIDEUR est
 * `ctx.caster` (le porteur de l'effet : Frappe réactive = le héros Chargé ; un sort = son lanceur). `after` =
 * continuation reprise APRÈS l'option choisie.
 *  - Une option ne s'ouvre pas quand sa Condition `when` est fermée, que son coût est resté GABARIT ou se
 *    paierait HORS COMBAT (`LDB 14 l.217`), sauf de sa Détermination, que ses payeurs ne couvrent pas son `prix` (`optionsOuvertes`), qu'un Test
 *    que son sujet ne joue pas l'ouvre (`resoudreFlowTest` : un objet inanimé visé par un Test de Compétence, LDB 12 l.160 ;
 *    MDG 68 l.47), ou qu'elle entame une Empoignade déjà tenue (`entameUneEmpoignadeTenue`) ; la dernière reste toujours
 *    ouverte (`optionDOffice`) et, seule, se joue sans question.
 *  - DÉCIDEUR SURFACÉ (`surfaceOf` : un siège humain QUELCONQUE le tient, cadence manuelle) → étape de
 *    CHOIX `choixDeclenche` dans la cascade (la dernière option par défaut, celle que l'automate prendrait au choix d'une action, la possession posée par le mint
 *    `choiceStep`) ; les options portées (`offreDesOptions`), l'`after`, le contexte d'ops PORTÉ
 *    (`porterOpsCtx`) et le contexte `freeAttack` voyagent dans le `meta` (sérialisable).
 *  - attaque gratuite née du gain d'un État (`freeAttack.auGain`) → la même étape pour tout décideur, tranchée d'office quand
 *    aucun siège ne le tient : elle attend la fin du coup en cours. DPG 21 l.97
 *  - sinon (ennemi / cadence auto) → décision AUTO inline parmi les options payables, la Chance quand elle le mérite
 *    (`vautSaChance`) : celle que retient `optionDeLAutomate`, le prix débité avant elle (`payerLePrix`) ; sans une, ou d'un nœud qui n'est qu'au
 *    joueur (`auJoueur`, GMB 30 l.131), la dernière. L'option choisie est jouée par
 *    `runCombatFlow`, suivie de la continuation `after`.
 *  - `par: 'cible'` : la CIBLE décide, à son siège ; sa réponse par défaut, et celle d'une cible qu'aucun siège ne tient, est
 *    `reponseDeLaCible`. LDB 43 l.70 ; ADE II 13 l.52
 */
export function resolveFlowChoice(ctx: ExecCtx, choix: NoeudDeChoix, after: Flow): void {
  const node = choixDeploye(choix, ctx.target, ctx.get().catalogue, ctx.opsCtx?.drDOption, faitsDuLieu(ctx.get).entreesDuMonde(ctx.caster ?? ctx.target));
  const deLaCible = node.par === 'cible' && !!ctx.target;
  const decider = deLaCible ? ctx.target : ctx.caster ?? ctx.target;
  const horsCombat = !decider || !inBattleId(ctx.get().battle, decider.id);
  const cat = ctx.get().catalogue;
  const cc = conditionsDuFlow(ctx, cat);
  const derniere = optionDOffice(node.options);
  const { acte, ...suite } = ctx;
  const jouer = (flow: Flow | undefined): void => runCombatFlow({ ...suite }, { kind: 'sequence', etapes: [flow ?? EMPTY_FLOW, after] });
  const ouvertes = optionsOuvertes(ctx.get(), node, decider?.id, (o) => o === derniere || (
    (!o.when || evalCondition(o.when, cc, cat))
    && !(o.cout && ((horsCombat && !deSaReserve(o.cout)) || !coutChiffre(o.cout)))
    && !(o.flow && entameUneEmpoignadeTenue(ctx, o.flow))
    && !(o.flow && gratuiteFermee(ctx, o.flow))
    && !(o.flow?.kind === 'test' && ctx.target && !resoudreFlowTest(o.flow.test, { cc, sujet: jeteurDuTest(o.flow.test, ctx.target, ctx.caster), catalogue: cat }).joue)));
  if (ouvertes.length < 2) return jouer(derniere.flow);
  const { battle, scene } = ctx.get();
  const genre = ctx.opsCtx?.source?.kind;
  /** L'option que l'automate prend, aucune d'un nœud qui n'est qu'au joueur, celles qu'il ne peut payer et la Chance qui ne vaut pas la dernière (`vautSaChance`) écartées. */
  const priseDOffice = (): (typeof ouvertes)[number] | undefined => {
    if (node.auJoueur) return undefined;
    const payables = ouvertes.filter(({ option }) => {
      const chiffre = coutChiffre(option.cout);
      if (decider && (refusDuCout(ctx.get, decider, chiffre) || refusDeLaBranche(option.flow, decider, alliesDuHeros(ctx.get(), decider.id), cat) || enfreint(decider, faitsDeLaGratuite(ctx, option.flow), ctx.get().gameTime, cat))) return false;
      return chiffre?.en !== 'fortune' || (!!decider && vautSaChance(option as Parameters<typeof vautSaChance>[0], derniere as Parameters<typeof vautSaChance>[1], chiffre.points, decider, ctx.target ?? decider, spendableAdvantage(battle, decider), { combatants: battle?.combatants, scene, lieu: faitsDuLieu(ctx.get) }, cat));
    });
    return decider && ctx.target ? optionDeLAutomate(genre, decider, payables, ({ option }) => option.flow as Parameters<typeof vautSaChance>[0]['flow'], ctx.target, faitsDuLieu(ctx.get), cat) : payables[0];
  };
  const surface = !!decider && surfaceDuChoix(ctx.get, decider.id);
  if (decider && (surface || (ctx.freeAttack && 'auGain' in ctx.freeAttack && ctx.freeAttack.auGain))) {
    // Décideur surfacé : étape de CHOIX influençable (rendue par le chemin CHOIX générique de CascadeModal),
    // routée au siège qui tient le décideur — l'hôte ne tranche ni ne dépense l'Avantage d'autrui.
    // L'option est tranchée par `jetRegler('cascade', 'choix')`.
    const { options, optionsDuChoix, defaultChoice } = offreAuDecideur(ouvertes, decider, alliesDuHeros(ctx.get(), decider.id), cat);
    // CIBLE de la branche : quand la branche vise une AUTRE unité que le décideur (`on:'victime'` —
    // Déstabilisante : le porteur décide, le Test opposé vise la VICTIME ; un sort : sa cible), on sérialise
    // son id pour le restaurer en `ctx.target` côté applier (sinon la branche viserait le décideur).
    // Une cible qui décide elle-même porte son id : l'applier garde alors le lanceur du Flow.
    const branchTargetId = ctx.target && (deLaCible || ctx.target.id !== decider.id) ? ctx.target.id : undefined;
    const reponse = deLaCible ? reponseDeLaCible(ouvertes.map((o) => o.option), ctx.caster, decider).id : undefined;
    // Coût hors de portée : l'option reste PRÉSENTE et porte SA cause (rendue au survol/focus/tap par
    // `OptionChooser`, jamais inline) — l'applier refuse déjà la dépense, l'écran cesse de le taire.
    const offertes = options.map((o, i): NonNullable<CascadeStep['options']>[number] => {
      const refus = refusDuCout(ctx.get, decider, optionsDuChoix[i].cout);
      return { ...o, ...detailDeLOffre(decider, i === options.length - 1, optionsDuChoix[i].flow, cc, acte, cat), ...(refus ? { refus } : {}) };
    });
    const frappent = optionsDuChoix.filter((o) => faitsDeLaGratuite(ctx, o.flow).length);
    const source = ctx.opsCtx?.source, regle = source?.kind === 'action' ? entreeDe('actions', source.id, cat)?.rule : undefined;
    pushStep(ctx.set, (index) => choiceStep({
      id: `choixDeclenche-${decider.id}-${index}`,
      kind: 'choixDeclenche', actorId: decider.id, icon: node.icon ?? 'interface/reflexion', label: dataLabel(node.invite),
      ...(regle?.type === 'regle' ? { stakeRule: { category: 'regles', id: regle.id } } : {}),
      ...choixAverti(ctx.get(), decider, {
        options: offertes,
        defaultChoice: reponse !== undefined && !offertes.some((o) => o.key === reponse && o.refus) ? reponse : !surface ? priseDOffice()?.option.id ?? derniere.id : choixDu(optionsDuChoix) ? defaultChoice : (genre === 'action' ? priseDOffice()?.option.id : undefined) ?? derniere.id,
      }, frappent.map((o) => o.id), frappent.flatMap((o) => faitsDeLaGratuite(ctx, o.flow)), derniere.id, cat),
      meta: {
        optionsDuChoix, after, differeLaSuite: true,
        ...(branchTargetId ? { choiceTargetId: branchTargetId } : {}),
        // CONTEXTE d'ops PORTÉ (sl, horloge, libellé, sort et ENTITÉ PORTEUSE) : la branche le retrouve
        // à la reprise — sans lui, un Test ouvert par l'option perdrait son enjeu (#1262 V2 L6d) et un effet
        // posé, sa source et sa durée.
        opsDeCtx: porterOpsCtx({ idNeuf: ctx.get().forgerUnId, caster: ctx.caster, ...ctx.opsCtx, auteurId: auteurDuFlow(ctx.opsCtx, ctx.caster) }),
        ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}),
        ...(acte ? { acteOffert: acte } : {}),
      },
    }), ancreDuDeclencheur);
    return;
  }
  if (deLaCible && decider) {
    const reponse = reponseDeLaCible(ouvertes.map((o) => o.option).filter((o) => !refusDuCout(ctx.get, decider, coutChiffre(o.cout))), ctx.caster, decider);
    const du = coutChiffre(reponse.cout);
    if (du) payerLeCout(ctx.get, ctx.set, decider, du);
    return jouer(reponse.flow);
  }
  // Ennemi / héros en Auto : décision INLINE. Dépense le coût puis joue l'option.
  const prise = priseDOffice();
  if (!prise || (prise.prix && payerLePrix(ctx.get, ctx.set, prise.prix, sourceDuLot({ source: ctx.opsCtx?.source, label: ctx.label })))) return jouer(derniere.flow);
  if (acte && decider && prise.option !== derniere && !prendreLActe(ctx.get, decider, acte)) return jouer(derniere.flow);
  const cout = coutChiffre(prise.option.cout);
  if (cout && decider) payerLeCout(ctx.get, ctx.set, decider, cout);
  jouer(prise.option.flow);

}

/**
 * POINT DE DÉCISION d'un nœud `quantite` : l'auteur du Flow (`ctx.caster`) choisit un nombre entre ses bornes, résolues au
 * moment où le Flow l'atteint, et `puis` se joue, `{tire}` lié à lui, puis `after`. Un auteur surfacé (`surfaceOf`) dont la
 * plage a plus d'un nombre le pose à l'étape `quantiteDeclenchee` ; sinon il vaut `defaut`, ramené à la plage. EW 18 l.9, l.19-21
 */
function resolveFlowQuantity(ctx: ExecCtx, node: Extract<Flow, { kind: 'quantite' }>, after: Flow): void {
  const { catalogue: cat, forgerUnId } = ctx.get();
  const oc: OpsCtx = { idNeuf: forgerUnId, caster: ctx.caster, ...ctx.opsCtx, auteurId: auteurDuFlow(ctx.opsCtx, ctx.caster) };
  const decideur = garanti(ctx.caster ?? ctx.target, node.tire, 'auteur de la quantité');
  const ref: Referent = { ...caracDuCombattant(decideur, cat), reserve: caracDuCombattant(oc.hull ?? decideur, cat).reserve };
  const valeur = (f: Formula) => Math.round(resolveFormula(f, ref, undefined, oc.indice, oc.stacks, oc.engagedAdvantageGap, oc.woundsDealt, oc, cat));
  const min = valeur(node.min);
  const max = Math.max(min, valeur(node.max));
  const defaut = Math.min(max, Math.max(min, valeur(node.defaut)));
  if (max === min || !surfaceOf(ctx.get, decideur.id)) {
    runCombatFlow({ ...ctx }, { kind: 'sequence', etapes: [quantiteLiee(node, defaut), after] });
    return;
  }
  const cible = ctx.target && ctx.target.id !== decideur.id ? ctx.target.id : undefined;
  pushStep(ctx.set, (index) => quantityStep({
    id: `quantiteDeclenchee-${decideur.id}-${index}`,
    kind: 'quantiteDeclenchee', actorId: decideur.id, icon: 'interface/reflexion', label: dataLabel(node.invite),
    min, max, value: defaut,
    ...(risqueLaSurete(ctx, quantiteLiee(node, max), ref) ? { outcome: [{ entree: entreeDeNarration(t('step.quantite.risque')) }] } : {}),
    meta: {
      quantite: node, after, differeLaSuite: true, opsDeCtx: porterOpsCtx(oc),
      ...(cible ? { choiceTargetId: cible } : {}), ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}),
    },
  }), ancreDuDeclencheur);
}

/**
 * DÉSIGNE la personne d'une feuille portant un Trait psy `envers` (VDM 63 l.78, « nommer ou désigner ») :
 * le décideur (le lanceur) SURFACÉ la choisit à une étape `personneChoisie` — rend l'arrêt, le reste de
 * la pile part avec elle ; sinon elle est désignée d'office (`personneDuDecideurAuto`, #3045) et rend la
 * feuille résolue (`fluxDEnvers`), jouée en tête de pile.
 */
function designerLaPersonne(ctx: ExecCtx, cible: Combatant, effet: EffectOp, oc: OpsCtx, reste: ResteDuFlow<Effect>): PasDeFlow<Effect, void> {
  const decideur = ctx.caster ?? cible;
  const etat = ctx.get();
  const surface = surfaceDuChoix(ctx.get, decideur.id);
  const choix = surface ? choixDesPersonnesConnues(etat, cible) : undefined;
  if (choix) {
    const after = reste();
    pushChoice(ctx.set, (i) => ({
      id: `personneChoisie-${decideur.id}-${i}`,
      kind: 'personneChoisie', actorId: decideur.id, icon: 'mecanique/psychologie',
      label: t('step.personneChoisie', { src: nomDeSource(oc), name: nomDe(cible) }),
      options: choix.options,
      defaultChoice: choix.defaultChoice,
      meta: {
        feuilleEnvers: { kind: 'effet', effet },
        after,
        choiceTargetId: cible.id,
        personnesEnOption: choix.personnesEnOption,
        opsDeCtx: porterOpsCtx(oc),
        differeLaSuite: true,
      },
    }));
    return FIN_DU_FLOW;
  }
  const auto = surface ? undefined : tenuParUnHumain(etat, decideur.id)
    ? personneConnueParDefaut(etat, cible, personnesConnues(etat, cible))
    : personneDuDecideurAuto(etat.scene, cible, personnesCandidates(etat, cible));
  enfilerAuJournal(ctx.get, ctx.set, [ligneDeDesignation(cible, auto, oc)], cible.id);
  return fluxDEnvers(effet, auto, !!auto && sontAmis(cible, auto));
}

/** Ce que joue la désignation de `cible` : les effets du nœud sur elle, ou ceux du lancer sur chacun de son groupe. Rend `false`
 *  si la Conscience du lanceur l'attend ou la refuse. LDB 41 l.76 */
export function jouerLaDesignation(ctx: ExecCtx, e: RepartitionEnCours, cible: Combatant): boolean {
  const { noeud, groupes } = e;
  if (!groupes) { runCombatFlow({ ...ctx, target: cible }, garanti(noeud.effects, cible.id, 'effets de la répartition')); return true; }
  const lanceur = garanti(ctx.caster, ctx.opsCtx?.auteurId ?? undefined, 'lanceur de la répartition');
  const agresses = agressesDuGroupe(ctx.get, lanceur, e, cible);
  const passe = franchirLaConscience(ctx.get, ctx.set, lanceur, agresses.map(agressionDe), { enchaine: true });
  if (!passe) return false;
  enfilerAuJournal(ctx.get, ctx.set, toucherLesCouverts(ctx.get, ctx.set, lanceur, groupes.lancer, groupes.couverts[cible.id].flatMap((id) => actorIn(ctx.get(), id) ?? [])), lanceur.id);
  for (const c of agresses) enfilerAuJournal(ctx.get, ctx.set, jouerLAgression(ctx.get, ctx.set, passe, lanceur, c), lanceur.id);
  return true;
}

/**
 * Joue les désignations restantes d'une RÉPARTITION, puis la continuation `after`. Lanceur SURFACÉ : une étape
 * `cibleRepartie` par désignation, à son siège, dont il peut se passer ; sinon chacune va à la cible qui vaut le plus
 * (`designationDOffice`), à égalité la moins servie, et s'arrête quand aucune ne vaut rien. VDM 39 l.186 ; VDM 57 l.103 ; Lustria 78 l.77, l.105
 */
export function jouerLaRepartition(ctx: ExecCtx, depart: RepartitionEnCours, after: Flow): void {
  const lanceur = garanti(ctx.caster, ctx.opsCtx?.auteurId ?? undefined, 'lanceur de la répartition');
  const servies: string[] = [];
  const fois = (c: Combatant): number => servies.filter((id) => id === c.id).length;
  for (let e = depart; e.rang <= e.total;) {
    const enCours = e;
    const cibles = ciblesADesigner(ctx, e);
    if (!cibles.length) break;
    if (surfaceDuChoix(ctx.get, lanceur.id)) {
      const oc: OpsCtx = { idNeuf: ctx.get().forgerUnId, caster: lanceur, ...ctx.opsCtx, auteurId: auteurDuFlow(ctx.opsCtx, lanceur) };
      pushChoice(ctx.set, (i) => ({
        id: `cibleRepartie-${lanceur.id}-${i}`,
        kind: 'cibleRepartie', actorId: lanceur.id, icon: 'interface/reflexion',
        label: t('step.repartition', { src: nomDeSource(oc), n: enCours.rang, total: enCours.total }),
        ...cibles.reduce<{ options: NonNullable<CascadeStep['options']>; defaultChoice?: string }>((choix, c) => choixAverti(ctx.get(), lanceur, choix, [c.id], agressesDuGroupe(ctx.get, lanceur, enCours, c).map(agressionDe), PASSER, ctx.get().catalogue), {
          options: [...cibles.map((c) => ({ key: c.id, label: nomDe(c) })), { key: PASSER, label: t('step.repartition.passer') }],
          defaultChoice: PASSER,
        }),
        meta: { repartition: enCours, after, opsDeCtx: porterOpsCtx(oc), differeLaSuite: true },
      }));
      return;
    }
    const permises = cibles.filter((c) => !enfreint(lanceur, agressesDuGroupe(ctx.get, lanceur, enCours, c).map(agressionDe), ctx.get().gameTime, ctx.get().catalogue));
    const cible = designationDOffice(ctx, lanceur, e, permises.sort((a, b) => fois(a) - fois(b)));
    if (!cible) break;
    if (!jouerLaDesignation(ctx, e, cible)) { e = { ...enCours, ids: enCours.ids.filter((id) => id !== cible.id) }; continue; }
    servies.push(cible.id);
    e = repartitionSuivante(e, cible);
  }
  if (after !== EMPTY_FLOW) runCombatFlow(ctx, after);
}

/** Les focaliseurs que l'événement en cours a déjà éprouvés, `null` hors de tout événement. */
export let eprouves: Set<string> | null = null;

/** Joue `fn` comme UN événement : les Blessures et les États qu'il inflige n'éprouvent la Focalisation de chacun qu'une
 *  fois. Il se joint à l'événement qui le cause ; `neuf` en ouvre un autre (une touche, l'issue d'un Test, une Imparfaite).
 *  CRB 070 l.65 */
export function dansUnEvenement<T>(fn: () => T, neuf = false): T {
  if (eprouves && !neuf) return fn();
  const precedent = eprouves;
  eprouves = new Set();
  try {
    return fn();
  } finally {
    eprouves = precedent;
  }
}
