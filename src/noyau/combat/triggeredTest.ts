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
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { lancerDe, type EffetsRetires } from '../../engine/dispel';
import { nomDe } from '../../engine/nom';
import {
  bumpSL,
  cibleDuTest,
  issueAgregee,
  jeterLeDe,
  jeterLeTest,
  cibleDe,
  contexteDuJet,
  opposedBranchSuccess,
  type CeQueTeste,
  type JetDeTest,
  type OpposedResult,
  type TestResult,
  estJete,
  hydrateTR,
} from '../../engine/tests';
import { extendedTestStep } from '../../engine/testEtendu';
import { issueDeTest, type IssueDeTest } from '../../engine/issueDeTest';
import { hullNavalTraits } from '../../engine/navalTraits';
import {
  removeActiveEffects,
  combatTestPenalty,
  COND,
  applyZeroWounds,
  isOutOfAction,
  stacks,
  lignesDuTesteur,
  refusDeDetermination,
} from '../../engine/conditions';
import { determinationDe, valeurDeLaReserve, varierCeQueDitLaDonnee } from '../../engine/talentEffects';
import {
  contexteDuSujet,
  cleDuTeste,
  testValue,
  rawCombatTestBase,
  skillBaseValue,
  contexteDesEtats,
  sujetEmploye,
  type TestDesigne,
  type SujetContextualise,
} from '../../engine/skills';
import { estOpDuMonde } from '../../engine/famillesDOps';
import type { EnvironnementDeScene } from '../../data/schemas/grammaire/valeurs/enums';
import { auteurDeLEffet, auteurDuFlow, type ContexteDOps, gelerOpsCtx, type OpsCtx, sourceDuCtx } from '../../engine/ops/contexte';
import type { Formula, FormuleAuDR } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { incomingTestLines, requiredTerrains } from '../../engine/ops/passifs';
import { entreeDeFait, nomDeSource, sourceDuLot, type Applique } from '../../engine/faits';
import { areGrappling } from '../../engine/grapple';
import { campOf } from '../../engine/relations';
import { clearEngagementOf } from '../../engine/engagement';
import { mirrorPools } from '../../engine/advantagePool';
import { drDExposition, exposureCoatMods, voletDuContexte } from '../../engine/exposure';
import {
  effectRef,
  libelleDeDifficulte,
  sommeDesModificateursDR,
  type ActiveEffect,
  type Combatant,
  type Difficulty,
  type EffectSource,
  type LigneDeDR,
  estLigneDeDR,
} from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { BattleState } from '../etat';
import type { StakeRef } from '../../data';
import { derivedStake, porteurDEnjeu, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { regleDeLEnjeu } from '../../data';
import { prendreEpreuvesDuCumul } from '../../engine/trauma';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { PlayerText } from '../../i18n/playerText';
import { cibleEnVue, libelleDeLaCible, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { catalogueDu } from '../../engine/catalogueDu';
import { getTestPolicy } from '../../engine/testPolicy';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { deSaReserve, type CoutChiffre } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { AuChoixDeLAuteur } from '../../data/schemas/grammaire/mecanique/fabrique';
import {
  evalCondition,
  optionDOffice,
  type EffectOp,
  type Flow as FlowDuMoteur,
  type FlowTest,
  type ConditionCtx,
  type ArretDeFlow,
  type PasDeFlow,
  type ResteDuFlow,
  executerFlow,
  flowHasFreeAttack,
  issuesDuFlow,
  flowHasImpureOp,
  flowPorteUneOp,
  flowHasOpADe,
  flowOffreUnChoixDOp,
  flowHasTest,
  walkFlow,
  repartitionHorsDuLancer,
  EMPTY_FLOW,
  type ActeReconnu,
  avecLeContexteDEtat,
  contreLIncantation,
  spellEffectOps,
  spellOps,
  type NoeudDeRepartition,
} from '../../engine/flowCore';
import { lierLesTirages, tiragesDuFlow, passagesDuFlow } from '../../engine/tiragesDeFlow';
import { elanDuTestDeCombat, issuesSelonLaTaille, type ModLine } from '../../engine/combat';
import { mountOf } from '../mount';
import { TEST_DE_PRIERE } from '../../engine/magic';
import type { FaitAccompli } from '../../engine/actesReconnus';
import { viseLeTest } from '../../engine/talentsPossedes';
import { contexteDeQuiSOppose, jeteurDuTest, resoudreFlowTest } from '../../engine/decisionDuTest';
import { avancerLaCoque, conduire, peutCourir } from '../conduiteDeCoque';
import { subirUnProbleme } from '../problemeDeVehicule';
import { drDuCritiqueDeNavire } from '../../engine/shipCritical';
import { jeteursDuTest } from './jeteursDuTest';
import { combatConditionCtx, reponseDeLaCible, runPureFlowLines } from './flowEval';
import { crochetsDeBlessure } from './perteHorsCoup';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FreeAttackFreeze, FrappesDeManoeuvre, BladeTrapFreeze, OpposedFreeze, OpposedRowFreeze, CumulsOpposes } from '../pendings/gels';
import type { CascadeStepMeta } from '../pendings/etape';
import type { BatchParticipant, CascadeRoll, CascadeSecondRead, CascadeStep } from '../pendings/cascade';
import type { TestDeScene } from '../pendings/test';
import type { Cloture } from '../pendings/cloture';
import type { RepartitionEnCours } from '../pendings/butin';
import { battleRng } from '../battleRng';
import { flowMuet, humanizeFlow } from '../codex/mots/flux';
import { openSkillTest } from '../effets/testDuFlux';
import { voiesDuTestDeFlux } from '../../engine/voiesDuTest';
import { applyLeafOps, porterOpsCtx, ctxRepris, lierLaSuite, desDeLaGrappe, groupeDe, apresLesOpsDuMonde } from '../effets/ops';
import { drainPendingLog, enfilerAuJournal } from '../effets/journal';
import { jouerLesClotures, confierLaSuite, comptePorteursDeSuite } from '../effets/suites';
import { brancheDeLEtape, offreAuDecideur, refusDeLaBranche, detailDeBranche } from '../effets/branches';
import { jouerSurLeNavire } from '../effets/feuille';
import { MAIN_RENDUE } from '../effets/marche';
import { openWaterExposure } from '../effets/exposition';
import { placeCombatant, terrainSousLeCorps } from '../monde/spawn';
import { apaiserUnTourbillon } from './tourbillon';
import { reveiller } from './reveil';
import { terrainEntree } from '../monde/terrain';
import { ev, journaliser, type CombatEvent } from '../combatLog';
import { lignesDUnDeTire } from '../fixedDieMark';
import { alliesDuHeros } from '../compagnies';
import { hebergerLesCibles, poursuivreLeFranchissement, reposerLeSuspendu } from '../combatPlacement';
import type { PriseDeZone } from '../monde/zones';
import { refuserGeste } from '../refusVisible';
import { agressionDe, choixAverti, consentir, enfreint, franchirLaConscience, sortSEnPrendA } from '../infraction';
import {
  ancreDeLaCascade,
  idDeLEtapeEnValidation,
  oppositionDeLEtape,
  pushStep,
  resoudreOppositionDeCascade,
  secondReadOf,
  stepOpposedFreeze,
  issueEntiere,
} from '../cascade';
import type { Jeu } from '../etat';
import {
  candidatsDuTest,
  entreeDOppositionFigee,
  rollStep,
  surfaceDuJet,
  surfaceDuChoix,
  surfaceOf,
  bandStep,
  monoStep,
  choiceStep,
  quantityStep,
  pushChoice,
  pousseSi,
  groupeDUnSeul,
  type BandLigne,
  type MonoSpec,
} from '../rollSeam';
import { choixDeploye, choixDu, coutChiffre, offreDesOptions, optionPrise, optionsOuvertes, ouiOuNon, type NoeudDeChoix } from '../noeudDeChoix';
import { HORIZON_DE_BENEFICE, meilleureCible, meilleureOption, nombreDeDesignations } from '../monde/aiSpellValue';
import { meilleurGroupe } from '../monde/vortex';
import { designeGaranti, malusDeLaLigne, rollLine, type RollLineParts, type RollLineSpec } from '../ligneDeJet';
import { conditionsTenues } from '../soldeDuJet';
import { faitsDuLieu } from '../faitsDuLieu';
import { type BuiltCascadeStep } from '../stepBrand';
import {
  figerLEvenement,
  effectSourcesOf,
  type TriggerSource,
  jouerLAgression,
  jouerLIssueDuTest,
  prendreLActe,
  ciblesDeLEffet,
  exercerSurLaCible,
  ouvrirLeDeDuCiblage,
  sortDeLEffet,
} from '../triggeredEffects';
import { emitCombatEvent } from '../combatEvents';
import {
  inBattleId,
  actorIn,
  coqueParId,
  rencontreEngagee,
  porteurParId,
  acteursEnJeu,
} from '../monde/combatants';
import { decorVise } from '../monde/decorVise';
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
  type Personne,
} from '../personneChoisie';
import { acquerirLeTrait, poserLeTraitAcquis } from '../cibleAcquise';
import { ciblePsyLue } from '../../engine/psych/ciblage';
import { ciblesDeTrauma, TRAITS_DE_TRAUMA } from '../../engine/psychology';
import { touchActors } from '../combatOrParty';
import { campSpend, spendableAdvantage } from './advantagePool';
import { departagerLElan, frappeSansElan } from './elanDeLOppose';
import { adversairesEngages } from './surnombre';
import { partagerLaChance, refusDeLaChance } from '../reserveCommune';
import { adversairesADesigner, largeurDeLEtendue } from '../monde/combatGeometry';
import { voileDuLieu } from '../meteoDuLieu';
import { parValeurAttendue, vautSaChance } from '../monde/aiSpellValue';
import { corpsDuCouple } from '../monde/combatants';
import { CIBLE_CHOISIE_KIND } from '../targetingHolder';
import { revenirEnJeu } from '../retraitDuJeu';
import { aPorteeDeMelee, distanceDeContact } from '../monde/footprint';
import { autourDuVehicule, bordDe, vehiculeDeBord } from '../monde/shipPostes';
import { ligneParSeuil } from '../../engine/reglesChiffrees';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { casesDansLaPortee } from '../../engine/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { caracDuCombattant, resolveFormula, valeurAuDR, valeurSansTirage, type Referent } from '../../engine/formule';
import { porteeEnCases } from '../../engine/grid';
import { etatDeLaJauge, jaugesTenues, sureteDe } from '../../engine/jauges';
import { deElide, pluriel, t } from '../../i18n';
import { depenserLaChance } from '../corruptionFlow';
import { payerLePrix, prixDeLEtape } from '../bourseFlow';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { accorderLAttaqueGratuite } from './suiteDuCoup';
import { applyFocusInterruption } from './tirsPreventifs';
import { toucherLesCouverts } from './sortSurCible';
import { applyBladeTrap } from './piege';
import { autourDe } from './imparfaite';
import { confierLaSuiteDeLEtape } from './attaque';
import { coupEnCours } from './defense';
import { flowOffreUneAttaqueGratuite, poursuivreLesFrappes } from './gratuites';
import { taireLesDons } from './deplacement';
import { isVehicle } from '../../engine/coque';
import { ouvrirLesCritiques, tetesDeLOp } from '../critiqueDeNavire';
import { ralentirLaCharge } from './chargeDeChoc';
import { confierALaPerte } from './effetsDuCoup';
import { endShanty } from '../finDuChant';
import { prendreLePied } from './etrier';
import { desarconner, prendreLaSelle, quitterLaRencontre, sAccrocher } from './desarconnement';
import {
  campDuJet,
  entreeDeConsequencePerdue,
  entreeDeNarration,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type RaisonDuRefus,
  type SujetDuCamp,
} from '../../engine/journal';



/** La séquence qu'une étape déclenchée rejoint : celle en cours, sinon celle de la rencontre engagée, sinon une séquence. */
export const ancreDuDeclencheur = (s: Jeu) => ancreDeLaCascade(s) ?? (rencontreEngagee(s) ? 'combat' : 'sequence');

/**
 * Environnement d'exécution d'un Flow d'ACTEUR — état (get/set), les combattants en jeu (`target`/`caster`,
 * en combat comme hors combat) + le contexte d'incantation (`opsCtx` : sl/durée/location…). Reconstruit à
 * chaque besoin (jamais sérialisé) : porte uniquement des références vivantes. Le Flow de SCÈNE a son
 * propre walker (`effets/effets.runFlow`).
 */
export interface ExecCtx {
  get: Get;
  set: SetFn;
  /** Cible du sous-Flow (combat) — porteur par défaut des feuilles `on:'target'` et référent du Test. */
  target?: Combatant;
  /** Lanceur/porteur (combat) — référent des feuilles `on:'caster'` et des formules « (X) ». */
  caster?: Combatant;
  /** Libellé de source (journal / ActiveEffect). */
  label: string;
  /** Contexte d'incantation des ops (combat) : sl/durée/location/woundsDealt… (cf. `OpsCtx`). */
  opsCtx?: ContexteDOps;
  /** Jet d'ATTAQUANT DÉJÀ FIGÉ pour les nœuds `test` OPPOSÉS de ce Flow : le producteur l'a jeté
   *  lui-même (`rollFrozenOpposedAttacker`) parce qu'UNE opposition vaut pour N défenseurs — l'embuscade
   *  oppose le MÊME Test de Discrétion à tous les guetteurs (LDB 13 l.67). Absent ⇒ `resolveFlowTest`
   *  jette l'attaquant pour ce défenseur-là (comportement des oppositions à un seul défenseur). */
  opposedFreeze?: TestResult;
  /** Contexte d'une ATTAQUE GRATUITE de talent (op `grantFreeAttack`) : la CIBLE de la frappe (un TIERS —
   *  le chargeur pour Frappe réactive `onCharged`, la victime touchée pour Assaut féroce `onHit` — distinct
   *  de `target`/`caster` qui sont le porteur), + le plafond /Round (`cap` = niveau du talent) et la `key`
   *  d'imputation (`freeAttacksThisRound`). Threadé par `resolveFreeAttacks` ; `accorderLAttaqueGratuite`
   *  (couche combat/suiteDuCoup) l'emploie quand `runCombatFlow` rencontre un `effet` portant `grantFreeAttack`. Tout
   *  est sérialisable (ids/nombres) → mirroir dans `meta.freeAttack` pour la voie cascade (héros manuel).
   *  Sans `targetId`, celle d'une manœuvre : ses frappes entrent en file à sa `key` (`mettreLesFrappesEnFile`). #7491 */
  freeAttack?: FreeAttackFreeze | FrappesDeManoeuvre;
  /** L'acte reconnu qu'offre ce Flow, que son premier `choix` paie s'il est accepté (`prendreLActe`). LDB 40 l.95 */
  acte?: ActeReconnu;
  /** Contexte de la CONSÉQUENCE d'un Test opposé de Piège-lame GAGNÉ (op `breakBlade`) : l'attaquant désarmé,
   *  la lame visée et le régime de la Qualité — le hook `piegeALame` (couche
   *  combat/) l'emploie quand `runCombatFlow` rencontre un `effet` portant `breakBlade`. Tout est sérialisable
   *  (ids/nombres) → mirroir dans `meta.piegeALame` pour la voie cascade (héros manuel). */
  piegeALame?: BladeTrapFreeze;
  /** Le groupe que lisent les Conditions de groupe de ce Flow (`ConditionCtx.party`), à défaut son seul porteur : un
   *  consommable se juge sur le groupe qui l'a préparé. MSRC 09 l.11, l.15, l.19 */
  groupe?: ConditionCtx['party'];
}

/** Le `ConditionCtx` d'un Flow d'acteur (`ExecCtx`) : le porteur de l'`ExecCtx` prime sur celui de son `OpsCtx`. */
const conditionsDuFlow = (ctx: ExecCtx, catalogue: Catalogue): ConditionCtx => {
  const cc = combatConditionCtx(ctx.target, { ...ctx.opsCtx, caster: ctx.caster, catalogue }, faitsDuLieu(ctx.get));
  if (ctx.groupe) cc.party = ctx.groupe;
  return cc;
};

/** La branche d'un Test déclenché passe par le walker de COMBAT (`runCombatFlow`) : elle porte une op à crochet ou du monde, la levée d'un
 *  effet durable ou le geste à cumul dont la fin se joue, un Critique de coque, un Test
 *  imbriqué, une op qui demande un dé à la porte (#1508) ou un choix à sa cible, ou une feuille au héros qu'elle désigne (`heroId`), que le
 *  chemin pur ne joue pas. */
export const brancheDuWalkerDeCombat = (branch: Flow): boolean =>
  flowHasImpureOp(branch) || flowPorteUneOp(branch, (o) => o.op === 'shipCritical' || o.op === 'leverLEffetDurable' || o.op === 'fermerLeGesteOffert' || estOpDuMonde(o)) || flowHasTest(branch) || flowHasOpADe(branch) || flowOffreUnChoixDOp(branch) || !walkFlow(branch, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.heroId !== undefined ? 'stop' : undefined));

/** La seconde lecture du `jet` d'un Test combiné opposé, contre le jet adverse `fige` de la première. LDB 09 l.190 ; LDB 12 l.160 */
export function secondeOpposee({ base }: CascadeSecondRead, jet: CascadeRoll, fige: OpposedRowFreeze, cat: Catalogue) {
  const o = resoudreOppositionDeCascade(hydrateTR({ ...garanti(jet.secondeLecture, 'second', 'seconde lecture du jet'), base }, cat), fige, base);
  return { gagne: opposedBranchSuccess(o, fige.defenderMustWin), defender: o.defender, net: o.defender.sl - o.attacker.sl };
}

/** L'issue du `jet` de l'étape `step`, ou de sa `rangee` quand chaque rangée joue sa branche : au DR net de l'opposition
 *  figée de l'étape ; sinon au DR exigé (`requireSL`), la Maladresse d'une étape à rangées se lisant sur elles sous l'agrégat
 *  `tous`, jamais sur un total, et celle d'un Test combiné sur ses deux lectures. LDB 12 l.92-94, l.127, l.164, l.206 */
export function issueDeLEtape(step: CascadeStep, jet: NonNullable<CascadeStep['result']>, cat: Catalogue, rangee?: BatchParticipant): IssueDeTest {
  const fige = stepOpposedFreeze(step);
  if (fige && estJete(jet)) {
    const { base, second } = rangee ?? step;
    const o = resoudreOppositionDeCascade(hydrateTR({ ...jet, base }), fige, base);
    const net = o.defender.sl - o.attacker.sl;
    const autre = second && secondeOpposee(second, jet, fige, cat);
    return autre ? issueDeTest(jet.secondeLecture?.success ? autre.defender : o.defender, { gagne: jet.success && autre.gagne, net: Math.min(net, autre.net) }, cat) : issueDeTest(o.defender, { gagne: jet.success, net }, cat);
  }
  const rangees = !rangee && step.participants ? { rangees: step.aggregate === 'tous' ? step.participants.map((p) => p.result) : [] } : {};
  const { second } = rangee ?? step;
  const seconde = estJete(jet) ? secondReadOf(second, jet) : undefined;
  const lectures = seconde && estJete(jet) ? { lectures: [jet, seconde] } : {};
  return issueDeTest(issueEntiere({ second, result: jet }), { requis: step.requireSL ?? 0, ...rangees, ...lectures }, cat);
}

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
    now: etat.gameTime, ...exec.opsCtx, caster, issue, catalogue: cat,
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

/** IDENTITÉ d'une étape `testDeclenche` — SOURCE UNIQUE des deux fabriques. La SITUATION entre dans
 *  l'id quand elle diffère de la Compétence lancée : une branche peut APPENDRE à la même cascade un
 *  second Test de la MÊME Compétence sur le MÊME acteur (Surprise → Vigilance, deux Tests de
 *  Perception, LDB 13 l.67), et deux étapes homonymes rendraient la seconde inatteignable
 *  (`jetLancer('cascade', id)` retrouve la première, déjà résolue). */
function triggeredTestStepId(c: Combatant, label: string | undefined, skillLabel: string): string {
  return `testDeclenche-${c.id}-${label && label !== skillLabel ? `${label}-${skillLabel}` : skillLabel}`;
}

/** Un Test de donnée dont l'enjeu est dit (`withDerivedStake`). */
export type TestAEnjeu = FlowTest & { stake: StakeRef };

/** Le Test `ft` avec son enjeu : celui que son producteur ou son document déclare, à défaut celui de l'entité `source` qui
 *  l'exige, à défaut, sans fiche à nommer, celui du Test simple. #1262 */
export function withDerivedStake(ft: FlowTest, source: EffectSource | undefined, cat: Catalogue = catalogueDuProcessus()): TestAEnjeu {
  const stake = ft.stake ?? (source && porteurDEnjeu(source, cat) ? derivedStake(source, cat) : stakeRef('flux', 'test-simple', undefined, cat));
  return { ...ft, stake };
}

/** Le sujet d'un Test de donnée : ce qu'il teste à sa Difficulté, précisé de l'entité `source` qui le déclenche et du
 *  `label` de la donnée quand elle en porte un (#4911), qui nomme la situation. */
function sujetDuTestDeclenche(teste: TestDesigne, ft: FlowTest, difficulte: Difficulty, source: EffectSource | undefined): SujetDuCamp {
  const libelle = ft.label ? { libelle: dataLabel(ft.label) } : undefined;
  const precision = source ? { entite: source, ...libelle } : libelle;
  return { teste, difficulte, ...(precision ? { precision } : {}) };
}

/** L'entrée du Test de donnée de `c` résolu sans fenêtre : le journal est sa seule surface. */
export function entreeDuTestDeclenche(c: Combatant, teste: TestDesigne, ft: FlowTest, difficulte: Difficulty, jet: TestResult, source: EffectSource | undefined): EntreeDuJournal {
  return { sorte: 'jet', camp: campDuJet(nomDe(c), sujetDuTestDeclenche(teste, ft, difficulte, source), jet), reussi: jet.success };
}

/** Les bonus de DR que le jeteur ajoute à son Test (`FlowTest.bonusSL`), ceux dont la Condition tient sous `cc`. TOS 29 */
const drAccordes = (ft: FlowTest, cc: ConditionCtx, cat: Catalogue): NonNullable<FlowTest['drAjoutes']> =>
  (ft.drAjoutes ?? []).filter(({ when }) => !when || evalCondition(when, cc, cat));

/** Les lignes de DR que le jeteur d'un Test NON opposé ajoute à son jet (`drAccordes`), à la fiche du foyer de règle de
 *  son enjeu (`regleDeLEnjeu`) ; sous opposition, elles entrent à sa résolution (`drAccordesALOpposition`). CRB 086 l.272 ; LDB 62 l.278 */
export function surLeDRDuJeteur(ft: FlowTest, cc: ConditionCtx, cat: Catalogue): { surLeDR?: LigneDeDR[] } {
  const bonus = ft.opposed ? [] : drAccordes(ft, cc, cat);
  return bonus.length ? { surLeDR: bonus.map(({ label = t('roll.bonusDeDR'), dr }) => ({ label, famille: 'jet', dr, ref: ft.stake && regleDeLEnjeu(ft.stake) })) } : {};
}

/** L'allure et la Manœuvrabilité du véhicule où `c` tient une station, à son Test de `conduite` ; celles de ses avaries
 *  (`drDuCritiqueDeNavire`), à tout Test non opposé de `c` quand il se conduit. SWC 05 l.33-45, l.63 */
function drDeLaConduite(ft: FlowTest, c: Combatant, battle: Pick<BattleState, 'combatants'> | null, cat: Catalogue): LigneDeDR[] {
  const bord = !ft.opposed && c.station && battle ? vehiculeDeBord(battle.combatants, c, cat) : undefined;
  if (!bord) return [];
  const coque = ft.contexte === 'conduite' ? bord : undefined;
  const vehicule = coque && entreeDe('vehicles', coque.creatureId, cat);
  const brise = ft.skill && (coque || bord.conduite) ? drDuCritiqueDeNavire(bord, ft.skill, cat) : 0;
  const allure = coque && ligneParSeuil('conduite-de-coque', coque.conduite?.allure ?? 0, cat);
  return [
    ...(allure && estLigneDeDR(allure) ? [allure] : []),
    ...(brise ? [{ label: t('step.critiqueNavire'), famille: 'circonstance' as const, dr: brise, ref: { category: 'vehicles' as const, id: garanti(bord.creatureId, 'vehicles', 'véhicule brisé') } }] : []),
    ...(vehicule?.manoeuvre ? [{ label: dataLabel(vehicule.label), famille: 'circonstance' as const, dr: vehicule.manoeuvre, ref: { category: 'vehicles' as const, id: vehicule.id } }] : []),
  ];
}

/** Ce que le jeteur `c` d'un Test déclenché `ft` apporte à son jet, hors Avantage : le bonus de DR du Test (`surLeDRDuJeteur`) ;
 *  au Test d'Exposition, son équipement (`exposureCoatMods`, `drDExposition`) ; à celui de conduite, son véhicule (`drDeLaConduite`).
 *  LDB 18 l.332 ; LDB 65 l.44 ; MDG 76 l.45 ; SWC 06 l.79 */
export function lignesDuJeteur(ft: FlowTest, c: Combatant, cc: ConditionCtx, cat: Catalogue, battle: Pick<BattleState, 'combatants'> | null = null): { surLaCible: ModLine[]; surLeDR: LigneDeDR[] } {
  const volet = voletDuContexte(ft.contexte);
  return {
    surLaCible: volet ? exposureCoatMods(c, volet, cat) : [],
    surLeDR: [...(surLeDRDuJeteur(ft, cc, cat).surLeDR ?? []), ...(volet ? drDExposition(c, volet, cat) : []), ...drDeLaConduite(ft, c, battle, cat)],
  };
}

/** Le bonus de DR que le jeteur d'un Test OPPOSÉ ajoute à son DR contre celui de l'attaquant figé (`drAccordes`). LDB 62 l.278 ;
 *  DSLF 060 */
export function drAccordesALOpposition(ft: FlowTest, cc: ConditionCtx, cat: Catalogue): { bonusSL?: number } {
  const bonusSL = drAccordes(ft, cc, cat).reduce((n, { dr }) => n + dr, 0);
  return bonusSL ? { bonusSL } : {};
}

/** Le Test `ft` au contexte `etatBrise` quand son échec `echec` rend le testeur Brisé, `tenirSaPlace` quand il le déplace, sinon tel quel ;
 *  un Test de l'auteur (`ft.jeteur`) frappe sa cible, pas lui.
 *  DPG 26 l.33 */
const dansSonContexte = <T extends FlowTest>(ft: T, echec: Flow): T => {
  if ((ft.contexte && ft.contexte !== 'etat') || ft.jeteur) return ft;
  const ops = spellOps(echec, 'target');
  if (ops.some((op) => op.op === 'condition' && op.id.id === COND.brise)) return { ...ft, contexte: 'etatBrise' };
  return !ft.contexte && ops.some((op) => op.op === 'push') ? { ...ft, contexte: 'tenirSaPlace' } : ft;
};

/** Les lignes de jeteur de `c` (`lignesDuJeteur`) et son Avantage à un Test de combat non opposé (`elanDuTestDeCombat`), à son
 *  Test `ft` jeté sans ligne, hors de ce que tout Test lit de lui (`lignesDuTesteur`) : leur part à la cible et au DR.
 *  CRB 024 l.58-63 ; LDB 14 l.213 */
export function apportsAuJetBrut(c: Combatant, ft: FlowTest, cc: ConditionCtx, cat: Catalogue, battle: Pick<BattleState, 'combatants'> | null = null): { value: number; dr: number } {
  const { surLaCible, surLeDR } = lignesDuJeteur(ft, c, cc, cat, battle);
  const lignes = [...(ft.opposed ? [] : elanDuTestDeCombat(c, ft, cat)), ...surLaCible];
  return { value: lignes.reduce((s, l) => s + l.value, 0), dr: sommeDesModificateursDR(surLeDR) };
}
/** Les Conditions des lignes « Tests » de Talent (`conditionsTenues`), exigées de qui monte une ligne déclenchée. CRB 021 l.340 */
type WhenHolds = NonNullable<RollLineSpec['whenHolds']>;

/** Le jet en combat de `c`, ou de l'un des `autres` à sa place, sur les voies au choix du Test `ft` (`ou`), chacune à sa décision : ce
 *  que la porte du Test de groupe compose (`candidatsDuTest`). CRB 040 l.5 ; VDM 39 l.162 ; MDG 21 l.39 */
function jetAuxVoies(c: Combatant, ft: FlowTest, cc: ConditionCtx, whenHolds: WhenHolds, battle: BattleState | null, cat: Catalogue, autres: readonly Combatant[] = []) {
  return {
    groupe: autres.length ? { membres: [c, ...autres], sansSoutien: true as const } : groupeDUnSeul(c),
    test: voiesDuTestDeFlux(ft).map((voie) => {
      const test = { ...ft, ...voie };
      return { test, difficulty: () => resoudreFlowTest(test, { cc, sujet: c, catalogue: cat }).difficulty, surLaCible: elanDuTestDeCombat(c, test, cat) };
    }),
    ligne: { combat: { kind: 'test' as const }, sense: ft.sense, modificateurs: ft.modificateurs, vsGroups: ft.vsGroups, vsStatus: ft.vsStatus, ...contexteDuJet(ft), whenHolds, surLeDR: (acteur: Combatant) => lignesDuJeteur(ft, acteur, cc, cat, battle).surLeDR },
  };
}

/** Le jet que l'auteur oppose au Test opposé du visé, quand le jet qu'il garde (`OpsCtx.jetDeLAuteur`) teste ce que ce Test lui
 *  demande (`test`) ; il en jette un autre sinon. #7491 ; HEPG 30 l.51 */
function jetDeLAuteurOppose({ jetDeLAuteur: jet }: Pick<OpsCtx, 'jetDeLAuteur'>, test: CeQueTeste | undefined): OpsCtx['jetDeLAuteur'] {
  const memeTest = test?.skill ? refCouvre(test.skill, jet?.teste.skill ?? {}) : !!test?.characteristic && jet?.teste.characteristic === test.characteristic;
  return memeTest ? jet : undefined;
}

/** Le jet gardé de l'auteur que relaie la branche du Test opposé `o` : l'issue de l'opposition, à son DR net. SWC 05 l.125-135 */
const jetAuDRNet = (o: OpposedResult, { teste }: Pick<NonNullable<OpsCtx['jetDeLAuteur']>, 'teste'>): Pick<OpsCtx, 'jetDeLAuteur'> =>
  ({ jetDeLAuteur: { ...o.attacker, ...issueAgregee(o.attacker.sl - o.defender.sl, o.winner === 'attaquant'), teste } });

/** Les lignes de DR que le jet gardé de `auteur` gagne à l'opposition `opp` (`drBonusDeLAttaquant`) : celles du choc des Améliorations du
 *  véhicule où il tient une station. SWC 05 l.83, l.125 */
function lignesDuJetGarde(opp: NonNullable<FlowTest['opposed']>, auteur: Combatant, battle: Pick<BattleState, 'combatants'> | null, cat: Catalogue): LigneDeDR[] {
  const coque = opp.drBonusDeLAttaquant === 'choc' && battle && opp.value === undefined ? vehiculeDeBord(battle.combatants, auteur, cat) : undefined;
  return coque ? hullNavalTraits(coque, cat).flatMap(({ id }) => {
    const trait = entreeDe('navalTraits', id, cat);
    return trait?.choc?.drDuConducteur ? [{ label: dataLabel(trait.label), famille: 'circonstance' as const, dr: trait.choc.drDuConducteur, ref: { category: 'navalTraits' as const, id } }] : [];
  }) : [];
}

/** Celui qui jette sans fenêtre le Test `ft` de `c`, le plus sûr de lui et des `autres`. VDM 39 l.162 ; MDG 21 l.39 */
const lePlusSur = (c: Combatant, ft: FlowTest, cc: ConditionCtx, whenHolds: WhenHolds, battle: BattleState | null, cat: Catalogue, autres: readonly Combatant[]): Combatant => {
  const { groupe, test, ligne } = jetAuxVoies(c, ft, cc, whenHolds, battle, cat, autres);
  return candidatsDuTest(groupe, test, { ...ligne, difficulty: test[0].difficulty }, cat)?.acteur ?? c;
};

/** Le Test `ft` de `c` réduit à la voie que la porte lui présélectionne : celle d'un jet sans fenêtre. LDB 12 l.195 */
function surLaVoieRetenue(c: Combatant, ft: TestAEnjeu, cc: ConditionCtx, whenHolds: WhenHolds, battle: BattleState | null, cat: Catalogue): TestAEnjeu {
  if (!ft.ou) return ft;
  const { groupe, test: voies, ligne } = jetAuxVoies(c, ft, cc, whenHolds, battle, cat);
  const propose = garanti(candidatsDuTest(groupe, voies, { ...ligne, difficulty: voies[0].difficulty }, cat), c.id, 'jeteur du Test à voies').propose;
  const cle = cleDuTeste(garanti(propose.teste, c.id, 'voie retenue'));
  const { test } = garanti(voies.find((v) => cleDuTeste(designeGaranti(v.test, ft.label ?? c.id)) === cle), cle, 'voie du Test');
  return { ...test, stake: ft.stake, ou: undefined };
}

/** SOURCE UNIQUE du squelette d'étape `testDeclenche` d'un Test SIMPLE (non opposé) : ligne montée par
 *  le MONTEUR CANONIQUE (`rollSeam.rollStep`, canal `combat`/`test`) — `base` = Niveau de Compétence NU
 *  (`LDB 09 l.17`), États et autres composantes en lignes NOMMÉES (`mods`), Difficulté en donnée de ligne.
 *  Partagée par la voie « push » (`resolveFlowTest`, porteur surfacé mid-cascade) ET le collecteur de fin de
 *  Round (`collectHeroRoundEndUpkeep` : récupération d'États) → héros et ennemi récupèrent à l'identique.
 *  `extraMeta` porte le contexte sérialisable d'une réaction (Frappe réactive `freeAttack`, Piège-lame
 *  `piegeALame`) ; absent pour une récupération. La possession (`actorId`) et la surface de l'étape sont
 *  posées par le mint `monoStep`, qui refuse une cible non calculable (`undefined` : aucun jet fantôme). */
export function simpleTriggeredTestStep(
  c: Combatant, declare: TestAEnjeu, cc: ConditionCtx, branches: { onSuccess: Flow; onFail: Flow }, after: Flow, whenHolds: WhenHolds,
  extraMeta: Record<string, unknown> = {}, cat: Catalogue = catalogueDuProcessus(), battle: BattleState | null = null, autres: readonly Combatant[] = [],
): BuiltCascadeStep | undefined {
  const ft = dansSonContexte(declare, branches.onFail);
  const decision = resoudreFlowTest(ft, { cc, sujet: c, catalogue: cat });
  if (!decision.joue) return undefined;
  const { difficulty } = decision;
  const skillLabel = testSkillLabel(ft, cat) ?? 'Test';
  const auJet = lignesDuJeteur(ft, c, cc, cat, battle);
  const jet = ft.ou || autres.length
    ? jetAuxVoies(c, ft, cc, whenHolds, battle, cat, autres)
    : { rollLabel: skillLabel, actor: c, ligne: { test: decision.sujet, whenHolds, combat: { kind: 'test' as const }, ...auJet, surLaCible: [...elanDuTestDeCombat(c, decision.sujet, cat), ...auJet.surLaCible] } };
  return monoStep({
    id: triggeredTestStepId(c, ft.label, skillLabel),
    kind: 'testDeclenche', icon: 'navigation/des', ...jet,
    difficulty, label: dataLabel(ft.label, skillLabel),
    stake: ft.stake,
    ...(ft.drRequis ? { requireSL: ft.drRequis } : {}),
    meta: { onSuccess: branches.onSuccess, onFail: branches.onFail, after, ...extraMeta, differeLaSuite: true },
    // Tag de DONNÉE (`FlowTest.menace` — Venin/lames empoisonnées : 'Poison') → l'étape offre
    // l'issue décidée d'office (LDB 10, verbe `jetDeciderLIssue('cascade', …)`).
    ...(ft.menace ? { menace: ft.menace } : {}),
  }, cat);
}

/** PRÉ-JET FIGÉ de l'ATTAQUANT d'un Test opposé — SOURCE UNIQUE de tout gel d'adversaire (Test de donnée
 *  `FlowTest.opposed`, embuscade, Test `contre` de Distraire, entrave d'une récupération). `sujet` : ce que la
 *  ligne teste, spécialisation de sa Compétence et Caractéristique explicite comprises.
 *  L'attaquant jette à la Difficulté DÉCLARÉE du Test (LDB 12 l.166) ; les DR de sa fiche, comptés à la
 *  porte des jets (`LectureDuPorteur`), sont dans le `sl` figé, si bien que la
 *  voie cascade (`meta.opposed.aT`) et la voie inline ré-opposent à l'identique. Le producteur d'une
 *  opposition à N défenseurs l'appelle LUI-MÊME, une fois, et passe le résultat en `ctx.opposedFreeze`.
 *  Le monteur canonique reçoit la même déclaration de ligne que pour le camp opposé (canal et
 *  modificateurs de combat pour Désarmer, LDB 14 l.213). Le jet conserve la valeur nue (`base`)
 *  du départage à DR égal (LDB 12 l.160). Le d100 est jeté sur la cible composée (`cibleDe`).
 *  Un `TestResult` n'a PAS de canal de modificateurs NOMMÉS : les composantes que `rollLine` a
 *  produites (États de l'attaquant, passifs) ne franchissent pas ce retour — une rangée d'affichage
 *  reconstruite depuis ce seul jet en réconcilierait l'écart en chip « autres » (#1153, ticket ouvert). */
export function rollFrozenOpposedAttacker(
  attacker: Combatant, sujet: SujetContextualise, difficulty: Difficulty, whenHolds: WhenHolds, cat: Catalogue = catalogueDuProcessus(),
  ligne: BandLigne = {},
): TestResult {
  const oppose: SujetContextualise = { ...sujet, contexte: sujet.contexte ?? 'oppose' };
  return figerLeJet(attacker, oppose, rollLine({ ...ligne, actor: attacker, test: oppose, difficulty, whenHolds }, cat), cat);
}

/** L'étape où `adversaire`, qu'un siège humain tient, jette son Test `jet` avant l'étape `etape` qui s'y oppose : elle la porte, et
 *  l'`opposition` à laquelle ce jet manque (`meta.opposeEnAttente`), sous l'enjeu `stake`. LDB 12 l.160 */
export function etapeDeLAdversaire(
  etape: BuiltCascadeStep, adversaire: Combatant, { sujet, difficulty, ligne, whenHolds }: { sujet: SujetContextualise; difficulty: Difficulty; ligne: BandLigne; whenHolds: WhenHolds },
  opposition: Omit<OpposedFreeze, 'aT'>, stake: MonoSpec['stake'], cat: Catalogue,
): BuiltCascadeStep | undefined {
  const { source, differeLaSuite } = etape.meta ?? {};
  return monoStep({
    id: `${etape.id}-adverse`, kind: 'adverseDuTestOppose', label: garanti(etape.label, etape.id, 'intitulé du Test opposé'), icon: etape.icon, actor: adversaire, difficulty,
    ligne: { ...ligne, test: { ...sujet, contexte: sujet.contexte ?? 'oppose' }, whenHolds }, stake,
    meta: { ...(source ? { source } : {}), ...(differeLaSuite ? { differeLaSuite } : {}), opposeEnAttente: { etape, opposition: { ...opposition, issueDuFige: true } } },
  }, cat);
}

/** Les DR que la donnée accorde à l'attaquant d'un Test opposé (`FlowTest.opposed.drDeLAttaquant`), en ligne nommée par l'entité
 *  source du Flow. LDB 49 l.72 */
function surLeDRDeLAttaquant(opp: NonNullable<FlowTest['opposed']>, attaquant: Combatant, oc: ContexteDOps, cat: Catalogue): LigneDeDR[] {
  const dr = opp.drDeLAttaquant === undefined ? 0 : valeurAuDR(opp.drDeLAttaquant, attaquant, oc, cat);
  const source = sourceDuCtx(oc);
  const ref = effectRef({ source });
  return dr ? [{ label: ref ? libelleDeLaCible(ref, cat) : nomDeSource(oc), famille: 'jet', dr, ref: cibleEnVue(ref) }] : [];
}

/** Jette, pour le GEL d'un Test opposé, le jet de `jeteur` à la ligne montée `line` : sa cible, ses DR et ses malus nommés
 *  sont ceux de la ligne, sa valeur nue celle du départage. LDB 12 l.160 ; CRB 024 l.58-63 */
export function figerLeJet(jeteur: Combatant, sujet: SujetContextualise, line: RollLineParts, cat: Catalogue): TestResult {
  const policy = getTestPolicy(cat);
  const malus = malusDeLaLigne(line, cat);
  const r = jeterLeTest({ porteur: jeteur.id, teste: designeGaranti(sujet, 'jet figé du Test opposé'), ...contexteDuSujet(sujet, cat), ...(malus ? { malus } : {}) }, cibleDe(line), battleRng(), undefined, policy, cat);
  return { ...r, base: line.base };
}

/** Ce que teste l'attaquant d'un Test opposé de donnée (`FlowTest.opposed`) : sa Compétence et sa Caractéristique
 *  explicite, ensemble. AA 49 l.7 */
export function sujetDeLOpposition(opp: NonNullable<FlowTest['opposed']>): SujetContextualise {
  return { skill: opp.attackerSkill, characteristic: opp.attacker, ...(opp.attackerContexte ? { contexte: opp.attackerContexte } : {}) };
}

/** La ligne `ligne` du jet qui s'oppose à un Test de donnée, à la valeur que l'opposition pose quand elle n'est pas celle de la
 *  fiche de l'attaquant (`opposed.valeur`). TT 11 l.224 */
export const ligneDeLOpposition = ({ value: valeur }: NonNullable<FlowTest['opposed']>, ligne: BandLigne): BandLigne =>
  (valeur === undefined ? ligne : { ...ligne, valeur, valeurEtrangere: true } as BandLigne);

/**
 * LE CÔTÉ ATTAQUANT tel qu'il voyage dans le GEL d'un Test opposé : la STRUCTURE de son Test — sa
 * Compétence, sinon sa Caractéristique (`CeQueTeste`, qui n'en nomme qu'une) — dont le rendu DÉRIVE le libellé de la
 * ligne ; et, seulement quand la donnée en AUTHORE un, le libellé qu'aucune structure ne peut porter
 * (`FlowTest.opposed.attackerLabel` : « Force/Athlétisme », une alternative). Aucun libellé n'est
 * composé ici : un flux déclare, le renderer écrit.
 */
export function opposedAttackerFreeze(opp: NonNullable<FlowTest['opposed']>): Pick<OpposedFreeze, 'attackerLabel' | 'auMJ'> & { test: TestDesigne } {
  return {
    test: opp.attackerSkill ? { skill: opp.attackerSkill } : { characteristic: opp.attacker },
    ...(opp.attackerLabel ? { attackerLabel: opp.attackerLabel } : {}), ...(opp.auMJ ? { auMJ: opp.auMJ } : {}),
  };
}

/**
 * Étape BATCH d'un Test OPPOSÉ à opposition UNIQUE — UN seul jet d'attaquant FIGÉ (`aT`) contre N
 * défenseurs, une RANGÉE par défenseur dans la MÊME fenêtre (LDB 13 l.67 : « un Test opposé de
 * Discrétion/Perception […] entre le Personnage ayant la Discrétion la plus faible et tous les
 * guetteurs potentiels […] chaque Personnage vaincu subit alors l'État Surpris »).
 *
 * `aggregate:'none'` (le défaut de `bandStep`) : les rangées sont INDÉPENDANTES — rien à agréger,
 * chacune porte SA conséquence
 * (l'applier `testDeclencheEnBande` rejoue la branche `onSuccess`/`onFail` par rangée, la branche
 * pouvant appendre à la cascade le second Test du SEUL défenseur concerné). Ligne montée par le MONTEUR
 * CANONIQUE (`rollSeam.rollStep`) HORS canal combat, comme la voie MONO opposée : la valeur testée est
 * `testValue`, modifiée par ce qu'impose l'attaquant sous l'environnement `milieu` (`incomingTestLines`). GÉNÉRIQUE : aucune entité nommée ; défenseurs, `FlowTest` et branches viennent du
 * producteur. Les défenseurs dont la gate du Test est fermée sont écartés (même décision que
 * `resolveFlowTest`) ; `undefined` s'il ne reste personne.
 *
 * La POSSESSION est celle du socle (`bandStep`) : plusieurs défenseurs → `groupOwner` ; un seul → SON
 * `actorId` (une opposition à un seul défenseur EST la sienne). L'opposition figée voyage dans le
 * `meta`, recopié tel quel par le socle — `stepOpposedFreeze` et les résolveurs de rangée y lisent la
 * même chose qu'avant.
 */
export function frozenOpposedBatchStep(
  defenders: Combatant[], declare: TestAEnjeu, branches: { onSuccess: Flow; onFail: Flow }, after: Flow,
  attacker: Combatant, aT: TestResult, whenHolds: WhenHolds, cat: Catalogue = catalogueDuProcessus(), milieu?: EnvironnementDeScene, lieu?: ReturnType<typeof faitsDuLieu>,
): BuiltCascadeStep | undefined {
  const ft = dansSonContexte(declare, branches.onFail);
  const opp = ft.opposed;
  if (!opp) throw new Error('frozenOpposedBatchStep : le FlowTest doit déclarer son opposition (`opposed`).');
  // Test tagué `menace` : la rangée batch porte le tag ELLE-MÊME (comme l'étape mono), donc le verbe
  // `deciderLIssue` (LDB 10 l.1012-1016) s'y joue PAR RANGÉE — `FLOWS.cascadeEnBande.caps`.
  const skillLabel = testSkillLabel(ft, cat) ?? 'Test';
  const participants: BatchParticipant[] = [];
  let declaree: Difficulty | undefined;
  for (const c of defenders) {
    // Difficulté RÉSOLUE au défenseur ; l'attaquant figé garde la déclarée (LDB 12 l.166).
    const decision = resoudreFlowTest(ft, { cc: combatConditionCtx(c, { caster: attacker, catalogue: cat }, lieu), sujet: c, catalogue: cat });
    declaree = decision.declaree;
    if (!decision.joue) continue;
    const { difficulty } = decision;
    participants.push({
      id: c.id, interactive: true, result: null, difficulty,
      ...rollStep({ actor: c, test: { ...decision.sujet, adversaire: attacker }, difficulty, whenHolds, ...incomingTestLines(attacker, decision.sujet, milieu, cat) }, cat),
      ...contexteDuJet(decision.sujet),
      teste: designeGaranti(decision.sujet, ft.label ?? skillLabel),
    });
  }
  return bandStep({
    id: `testDeclencheEnBande-${attacker.id}-${ft.label ?? skillLabel}`,
    kind: 'testDeclencheEnBande', icon: 'navigation/des', label: dataLabel(ft.label, skillLabel),
    stake: ft.stake,
    ...(ft.menace ? { menace: ft.menace } : {}),
    meta: {
      onSuccess: branches.onSuccess, onFail: branches.onFail, after, casterId: attacker.id,
      opposed: { aT, attackerId: attacker.id, attackerName: nomDe(attacker), ...opposedAttackerFreeze(opp), ...(declaree ? { difficulty: declaree } : {}), ...drAccordesALOpposition(ft, combatConditionCtx(attacker, { caster: attacker, catalogue: cat }), cat), ...(opp.defenderMustWin ? { defenderMustWin: true } : {}) },
    },
  }, participants);
}

/**
 * Étape BATCH d'un Test SIMPLE (non opposé) — N testeurs appelés par la MÊME entrée de règle, une
 * RANGÉE par testeur dans la MÊME fenêtre (#1117 : une situation = une fenêtre). Jumelle de
 * `frozenOpposedBatchStep` sans opposition, et calque de la voie MONO simple pour sa ligne : montée par
 * le MONTEUR CANONIQUE (`rollSeam.rollStep`, canal `combat`/`test`), exactement comme
 * `simpleTriggeredTestStep`. `aggregate:'none'` (le défaut de `bandStep`) — les rangées sont
 * INDÉPENDANTES, l'applier `testDeclencheEnBande` rejoue la branche `onSuccess`/`onFail` par rangée.
 * GÉNÉRIQUE : aucune entité nommée ; testeurs, `FlowTest`, branches et `id` viennent du producteur
 * (c'est lui qui connaît la CLÉ de sa bande). Les testeurs dont la gate du Test est fermée sont
 * écartés (même décision que `resolveFlowTest`) ; `undefined` s'il ne reste personne.
 *
 * La POSSESSION est celle du socle (`bandStep`) : plusieurs testeurs → `groupOwner` ; un seul → SON
 * `actorId`. Sans elle, la fenêtre échoit au siège du monde, et le siège qui tient le testeur ne voit
 * jamais la rangée où se joue son jet.
 */
export function simpleBatchTestStep(
  testers: Combatant[], declare: TestAEnjeu, branches: { onSuccess: Flow; onFail: Flow }, after: Flow,
  id: string, whenHolds: WhenHolds, opsCtx: ContexteDOps = {}, battle: BattleState | null = null, lieu?: ReturnType<typeof faitsDuLieu>,
): BuiltCascadeStep | undefined {
  const cat = catalogueDu(opsCtx);
  const ft = dansSonContexte(declare, branches.onFail);
  const skillLabel = testSkillLabel(ft, cat) ?? 'Test';
  const participants: BatchParticipant[] = [];
  for (const c of testers) {
    const cc = combatConditionCtx(c, { ...opsCtx, caster: opsCtx.caster ?? c }, lieu);
    const decision = resoudreFlowTest(ft, { cc, sujet: c, catalogue: cat });
    if (!decision.joue) continue;
    const { difficulty } = decision;
    const auJet = lignesDuJeteur(ft, c, cc, cat, battle);
    participants.push({
      id: c.id, interactive: true, result: null, difficulty, label: skillLabel,
      ...rollStep({ actor: c, test: decision.sujet, difficulty, whenHolds, combat: { kind: 'test' }, ...auJet, surLaCible: [...elanDuTestDeCombat(c, decision.sujet, cat), ...auJet.surLaCible] }, cat),
      ...(ft.menace ? { menace: ft.menace } : {}),
      teste: designeGaranti(decision.sujet, ft.label ?? skillLabel),
    });
  }
  return bandStep({
    id, kind: 'testDeclencheEnBande', icon: 'navigation/des', label: dataLabel(ft.label, skillLabel),
    stake: ft.stake,
    ...(ft.contexte ? { contexte: ft.contexte } : {}),
    ...(ft.drRequis ? { requireSL: ft.drRequis } : {}),
    ...(ft.menace ? { menace: ft.menace } : {}),
    meta: { onSuccess: branches.onSuccess, onFail: branches.onFail, after, ...(opsCtx.hull ? { hullId: opsCtx.hull.id } : {}), ...(opsCtx.source ? { source: opsCtx.source } : {}) },
  }, participants);
}

/** Ce qu'une option offerte à `c`, celle qui décline (`decline`) ou une autre, engage : son effet `branche` en prose joueur (`detailDeBranche`), un Test
 *  sous `cc` avec sa Difficulté et la Colère qu'il risque ; pour l'offre d'un `acte`, ce qu'elle dépense de sa période.
 *  LDB 40 l.36, l.95 */
function detailDeLOffre(c: Combatant, decline: boolean, branche: Flow | undefined, cc: ConditionCtx, acte: ActeReconnu | undefined, cat: Catalogue): { detail?: string } {
  if (branche?.kind !== 'test') return branche && !flowMuet(branche) ? detailDeBranche(branche, cat) : acte && decline ? { detail: t('offre.acte.non') } : {};
  const { test } = branche;
  const { difficulty } = resoudreFlowTest(test, { cc, sujet: c, catalogue: cat });
  const dite = (f: Flow): string => (flowMuet(f) ? t('codex.flow.rien') : humanizeFlow(f, [], cat));
  return { detail: [
    t('offre.test', { sujet: deElide(testSkillLabel(test, cat) ?? t('codex.flow.unTest')), difficulte: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)), ok: dite(branche.reussite), ko: dite(branche.echec) }),
    ...(viseLeTest(TEST_DE_PRIERE, test, cat) && c.sinPoints ? [t('offre.colere', { n: c.sinPoints, s: pluriel(c.sinPoints) })] : []),
    ...(acte ? [t('offre.acte.oui')] : []),
  ].join(' ') };
}

/** Ce qu'accomplirait l'effet `flow` d'une option sous `ctx` : l'attaque gratuite qu'il accorde. LDB 40 l.25-31 */
function faitsDeLaGratuite(ctx: Pick<ExecCtx, 'get' | 'freeAttack'>, flow: Flow | undefined): FaitAccompli[] {
  const cible = ctx.freeAttack && 'targetId' in ctx.freeAttack && flow && flowHasFreeAttack(flow) ? inBattleId(ctx.get().battle, ctx.freeAttack.targetId) : undefined;
  return cible ? [agressionDe(cible)] : [];
}

/** Étapes de cascade des Tests de FIN DE ROUND en DONNÉES pour un porteur SURFACÉ (un siège humain QUELCONQUE le
 *  tient ; la cadence se juge à l'appelant, `collectHeroRoundEndUpkeep`) : pour chaque SOURCE d'effets déclenchés
 *  (États : récupération d'Empoisonné/Brisé LDB 16 ; TALENTS : Contrôle de la
 *  Frénésie LDB 10 ; Traits/psy demain) dont un `effects: onRoundEnd` porte un nœud `test`, une étape
 *  INFLUENÇABLE bâtie depuis la MÊME donnée (`simpleTriggeredTestStep`) que la voie inline (ennemi/auto)
 *  et la voie hors-combat. GÉNÉRIQUE (aucune entité nommée). Un effet OPT-IN (`optional`, RAW « Vous
 *  pouvez… ») devient une étape de CHOIX `choixDeclenche` (Oui → le Test est poussé par l'applier ;
 *  Renoncer par défaut), émise APRÈS les Tests obligatoires (du plus mécanique au plus optionnel).
 *  `after` vide : un Test de fin de Round est top-level. Jumeau du dispatcher (`effectSourcesOf` —
 *  MÊME énumération que `fireTriggers`, qui a lui SAUTÉ ces porteurs via `deferInteractiveTest`) ; `sources` la
 *  restreint, celle de l'Inconscient à ses États. LDB 16 l.74-76 */
export function collectRoundEndTestSteps(get: Get, c: Combatant, sources?: readonly TriggerSource[]): BuiltCascadeStep[] {
  const steps: BuiltCascadeStep[] = [];
  const optional: BuiltCascadeStep[] = [];
  const etat = get();
  const { catalogue: cat } = etat;
  // `ConditionCtx` de combat, aux mêmes faits (`faitsDuLieu`) que la voie inline, pour évaluer GATE et difficulté DYNAMIQUE (algèbre fermée : ni `allieAuContact`).
  const ccDuPorteur = combatConditionCtx(c, { caster: c, catalogue: cat, round: etat.battle?.round }, faitsDuLieu(get));
  for (const src of sources ?? effectSourcesOf(c, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat)) {
    const relaye = src.actif?.drDIncantation !== undefined ? { drDIncantation: src.actif.drDIncantation } : {};
    for (const declare of src.effects) {
      if (declare.trigger !== 'onRoundEnd' || declare.flow.kind !== 'test') continue;
      const eff = figerLEvenement(etat, c, declare);
      if (eff?.flow.kind !== 'test') continue;
      const cc = { ...ccDuPorteur, ...relaye, source: eff.source };
      const ft = contreLIncantation(avecLeContexteDEtat(eff.flow, cat).test, cc);
      if (!resoudreFlowTest(ft, { cc, sujet: c, catalogue: cat }).joue) continue; // gate fermée (Brisé caché/Engagé ; pas en Frénésie) → pas d'étape
      if (eff.optional) {
        // « Vous pouvez… » : étape de CHOIX (applier générique `choixDeclenche`) — le Oui pousse le
        // Test influençable dans la MÊME cascade (runCombatFlow → resolveFlowTest, liveMerge).
        const prompt = ft.label ?? src.label;
        const { options, optionsDuChoix } = offreDesOptions(ouiOuNon(eff.flow).map((option) => ({ option })), cat);
        const choix = choiceStep({
          id: `choixDeclenche-${c.id}-${prompt}`, kind: 'choixDeclenche', actorId: c.id,
          icon: 'interface/reflexion', label: dataLabel(prompt),
          options: options.map((o, i) => ({ ...o, ...detailDeLOffre(c, i === options.length - 1, optionsDuChoix[i].flow, cc, eff.acte, cat) })),

          defaultChoice: 'non',
          // ENTITÉ PORTEUSE (ids) : le OUI ouvre LE Test — il en dérive son enjeu (#1262 V2 L6d).
          meta: { differeLaSuite: true, optionsDuChoix, after: EMPTY_FLOW, opsDeCtx: porterOpsCtx({ idNeuf: etat.forgerUnId, caster: c, auteurId: auteurDeLEffet(c, eff.source), ...relaye, ...(eff.source ? { source: eff.source } : {}), ...(src.actif ? sortDeLEffet(src.actif) : {}) }) },
        });
        pousseSi(optional, choix);
        continue;
      }
      // L'ENTITÉ SOURCE voyage dans le `meta` (déjà estampillée par `withSource`) : c'est la
      // coordonnée `entryId` du contrat d'enjeu (#1117) — le renvoi d'un Test déclenché doit viser
      // l'État/le Trait/le Talent/le symptôme qui l'exige, jamais une fiche générique. C'est AUSSI
      // l'entité dont l'étape DÉRIVE son enjeu quand la donnée n'en déclare pas (#1262 V2 L6d).
      const step = simpleTriggeredTestStep(c, withDerivedStake(ft, eff.source, cat), cc, { onSuccess: eff.flow.reussite, onFail: eff.flow.echec }, EMPTY_FLOW, conditionsTenues(etat),
        { opsDeCtx: porterOpsCtx({ idNeuf: etat.forgerUnId, caster: c, auteurId: auteurDeLEffet(c, eff.source), ...relaye, ...(eff.source ? { source: eff.source } : {}), ...(src.actif ? sortDeLEffet(src.actif) : {}) }) }, cat, etat.battle);
      pousseSi(steps, step);
    }
  }
  return [...steps, ...optional];
}

/** Joue sur `c`, à la cadence de jet (`runCombatFlow`), le Flow d'expiration (`flowAtExpiry`) de chaque effet de
 *  `echus` : collecteur UNIQUE de tout retrait qui achève un effet — frontière de Round (`tickDurations`,
 *  `resolvePlusExtension`) en combat comme hors combat, purge d'horloge (`purgeClockEffects`), Dissipation
 *  (`dissipateSpell`, qui `dissipe`), levée (`leverLEffetDurable`). Son lanceur est celui du Sort, à défaut `c`. Rend le
 *  journal de ces fins (`drainPendingLog`), que l'appelant verse après le fait de fin d'effet. Une allégeance finie lève les
 *  liens de `c` avec le camp qu'il retrouve. #6043 ; LDB 46 l.163 ; LDB 13 l.169-171 ; AA 84 l.11-13 */
export function jouerLesFinsDEffet(get: Get, set: SetFn, c: Combatant, echus: readonly ActiveEffect[], dissipe = false, ensemble: readonly EffetsRetires[] = [{ porteur: c, echus: [...echus] }]): EntreeDuJournal[] {
  const { battle } = get();
  if (battle && echus.some((e) => e.allegeance)) {
    clearEngagementOf(battle.combatants.filter((o) => campOf(o) === campOf(c)), c.id);
    if (battle.advantagePools) mirrorPools(battle.advantagePools, [c]);
  }
  const fins = echus.flatMap((e) => (e.flowAtExpiry && (dissipe || !e.surDissipation) ? [{ e, flow: e.flowAtExpiry }] : []));
  quitterSonTerrain(get, set, c, echus);
  const eveil = echus.flatMap((e) => (e.morsureIndolore ? reveiller(get, set, c, { par: 'attaque', auteur: porteurParId(get(), e.morsureIndolore.par) }) : [])); // MSRC 52 l.45
  const partage = [...revenirEnJeu(get, set, c, echus), ...eveil, ...partagerLaChance(ensemble, acteursEnJeu(get()), get().catalogue)]; // LDB 48 l.157
  if (!fins.length) return partage;
  const { scene, catalogue } = get();
  for (const { e, flow } of fins) {
    const porteur = e.suspendu?.attire && battle ? inBattleId(battle, e.suspendu.parId) : undefined;
    if (battle && scene && porteur) reposerLeSuspendu(battle, scene, c, porteur, catalogue);
    jouerLeFlowDeLEffet(get, set, c, e, flow);
  }
  return [...partage, ...drainPendingLog(get, set).map((e) => e.entree)];
}

/** Un effet d'`echus` ouvrait à `c` le terrain infranchissable (`offTerrainMod`) où il se tient, et rien d'autre ne le lui
 *  ouvre : ses drapeaux de position se reposent (`placeCombatant`), et il y est immergé. LDB 42 l.33 ; MSRC 53 l.7-9 */
function quitterSonTerrain(get: Get, set: SetFn, c: Combatant, echus: readonly ActiveEffect[]): void {
  const { battle, scene, catalogue: cat } = get();
  const ouverts: readonly string[] = echus.flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'offTerrainMod' ? [o.terrain.id] : [])));
  if (!scene || !c.pos || !ouverts.length) return;
  placeCombatant(c, scene, c.pos, cat, battle);
  const sol = terrainSousLeCorps(scene, c.pos, cat);
  if (!ouverts.includes(sol) || terrainEntree(sol, cat)?.walkable || requiredTerrains(c, cat, () => largeurDeLEtendue(scene, c.pos!)).includes(sol)) return;
  openWaterExposure(get, set, [c], { mode: 'immersion' });
}

/** Joue sur `c` le Flow `flow` que son effet `e` porte, au nom de cet effet et de son lanceur. */
function jouerLeFlowDeLEffet(get: Get, set: SetFn, c: Combatant, e: ActiveEffect, flow: Flow): void {
  const opsCtx: ContexteDOps = { label: e.label, origineDuCoup: e.origineDuCoup, ...(e.source ? { source: e.source } : {}), ...(e.sourceSpellId ? { sourceSpellId: e.sourceSpellId } : {}), ...(e.objetUid ? { objet: e.objetUid } : {}) };
  const lancer = lancerDe(e);
  const caster = (lancer && porteurParId(get(), lancer.casterId)) ?? c;
  runCombatFlow({ get, set, target: c, caster, label: e.label, opsCtx }, flow);
}

/** Ce que le porteur `id` subit après la relance que `e` lui a donnée (`freeReroll.cout`). EDOC 104 l.90 */
export function payerLaRelance(get: Get, set: SetFn, id: string, e: ActiveEffect): void {
  const cout = e.regimeDeRelance?.cout;
  const c = cout && porteurParId(get(), id);
  if (!c) return;
  jouerLeFlowDeLEffet(get, set, c, e, cout);
  journaliser(get, set, drainPendingLog(get, set).map((x) => x.entree), 'etat', { actorId: id });
}

/** Achève chaque effet dont le porteur a perdu l'État ou l'état psychologique qui le tenait (`ActiveEffect.tantQueEtat`, `tantQuePsych`),
 *  et joue sa fin (`jouerLesFinsDEffet`). L'invité n'a pas l'autorité du jeu. VDM 27 l.65 ; EDOC 084 l.84 */
export function acheverLesEffetsSansEtat(get: Get, set: SetFn): void {
  if (get().net.mode === 'invite') return;
  for (const c of acteursEnJeu(get())) {
    const entrees: Applique = [];
    const echus = removeActiveEffects(c, (e) => (e.tantQueEtat !== undefined && !stacks(c, e.tantQueEtat)) || (e.tantQuePsych !== undefined && !c.psychState?.some((p) => p.type === e.tantQuePsych)), entrees, get().catalogue);
    if (!echus.length) continue;
    journaliser(get, set, [...entrees, ...jouerLesFinsDEffet(get, set, c, echus)], 'sort', { actorId: c.id });
    set(touchActors(get()));
  }
}

/** Dit, à l'appel, si la main a été rendue depuis ce relevé : une étape qui attend s'est ouverte. */
function releverLaMain(get: Get): () => boolean {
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
function suiteDEtape(get: Get, set: SetFn, c: Combatant, after: Flow | undefined, label: string, oc?: ExecCtx['opsCtx'], freeAttack?: ExecCtx['freeAttack'], rendue?: boolean): EntreeDuJournal[] {
  playAfter(get, set, c, after, label, oc, freeAttack, rendue);
  return drainPendingLog(get, set).map((e) => e.entree);
}

/** Le reste d'une pile de combat, en clôture (#2689) : sa cible en id, le contexte de la pile porté. */
function suiteDeCombat(ctx: ExecCtx, porteur: Combatant, oc: OpsCtx, flow: Flow): Extract<Cloture, { verbe: 'reprendreFlowDeCombat' }> {
  return { verbe: 'reprendreFlowDeCombat', flow, cibleId: (ctx.target ?? porteur).id, ctx: porterOpsCtx(oc), label: ctx.label, ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}) };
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

/** Les acteurs en jeu à `metres` au plus de la cible du Flow, elle exceptée, ou du `lanceur` (`repartition.autour`). VDM 63 l.115 ; VDM 45 l.246 */
function idsAutour(ctx: ExecCtx, { de, metres }: NonNullable<NoeudDeRepartition<Effect>['autour']>, lanceur: Combatant, cat: Catalogue): string[] {
  const s = ctx.get(), pivot = de === 'cible' ? ctx.target : lanceur;
  if (!s.scene || !pivot?.pos) return [];
  const scene = s.scene, portee = casesDansLaPortee(valeurSansTirage(metres, lanceur, cat), echelleDe(scene));
  return acteursEnJeu(s).filter((c) => !!c.pos && !(de === 'cible' && c.id === pivot.id) && distanceDeCombat(scene, pivot, c, cat) <= portee).map((c) => c.id);
}

/** Les adversaires que `auteur` désigne une fois son Test réussi (`pourChaque.qui.auChoix`) : tous quand le nombre les couvre,
 *  d'office les meilleurs (`parValeurAttendue`) sans siège qui surface l'auteur ; sinon une étape par adversaire, le premier
 *  au réticule de la carte (`DESIGNATION_MODE`). Autour de la cible du Flow, elle subit la première, et l'auteur peut s'arrêter là.
 *  HEPG 30 ; TOS 28 l.180 ; TOS 29 */
function designerLesAdversaires(ctx: ExecCtx, auteur: Combatant, qui: AuChoixDeLAuteur, faire: Flow, oc: OpsCtx, after: Flow): void {
  const { battle, scene, catalogue: cat } = ctx.get();
  const quantite = (f: FormuleAuDR): number => Math.max(0, Math.round(valeurAuDR(f, auteur, oc, cat)));
  const candidats = !battle ? [] : parValeurAttendue(faire as Parameters<typeof parValeurAttendue>[0], auteur, adversairesADesigner(
    { scene, combatants: battle.combatants, voile: voileDuLieu(ctx.get(), auteur) }, auteur, { ...qui, portee: qui.range === undefined ? undefined : quantite(qui.range) }, ctx.target, cat,
  ), { catalogue: cat, combatants: battle.combatants, scene, lieu: faitsDuLieu(ctx.get) });
  const nombre = quantite(qui.count);
  const centre = qui.autourDeLaCible && ctx.target ? [ctx.target] : [];
  const facultatif = !!centre.length && !!candidats.length;
  if ((candidats.length <= nombre && !facultatif) || nombre === 0 || !surfaceDuChoix(ctx.get, auteur.id)) { jouerContreLesDesignes(ctx, [...centre, ...candidats.slice(0, nombre)], faire, oc, after); return; }
  ouvrirLaDesignation(ctx.set, auteur, candidats, {
    designation: { faire, choisis: centre.map((c) => c.id), reste: nombre, ...(facultatif ? { facultatif: true as const } : {}) }, after, opsDeCtx: porterOpsCtx(oc), ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}), differeLaSuite: true,
  }, nomDeSource(oc));
}

/** L'option d'une désignation facultative qui la clôt. TOS 28 l.180 */
const PERSONNE_D_AUTRE = 'personneDAutre';

/** L'étape où `auteur` désigne l'un des `candidats` pour le sous-Flow que porte `meta.designation`. */
function ouvrirLaDesignation(set: SetFn, auteur: Combatant, candidats: readonly Combatant[], meta: CascadeStepMeta & Required<Pick<CascadeStepMeta, 'designation'>>, src: string): void {
  pushChoice(set, (i) => ({
    id: `${CIBLE_CHOISIE_KIND}-${auteur.id}-${i}`, kind: CIBLE_CHOISIE_KIND, actorId: auteur.id, icon: 'action/attaque-gratuite',
    label: t('step.cibleChoisie', { src, n: meta.designation.reste }),
    options: [...candidats.map((c) => ({ key: c.id, label: nomDe(c) })), ...(meta.designation.facultatif ? [{ key: PERSONNE_D_AUTRE, label: t('step.cibleChoisie.personne') }] : [])], defaultChoice: candidats[0].id, meta,
  }));
}

/** Joue `faire` contre chacun des `designes`, l'un après l'autre, puis `after` : chacun est à la portée que la désignation a
 *  jugée. */
function jouerContreLesDesignes(ctx: ExecCtx, designes: readonly Combatant[], faire: Flow, oc: OpsCtx, after: Flow): void {
  const freeAttack = ctx.freeAttack && { ...ctx.freeAttack, designee: true as const };
  jouerLesClotures(ctx.get, ctx.set, [
    ...designes.map((c) => suiteDeCombat({ ...ctx, target: c, ...(freeAttack ? { freeAttack } : {}) }, c, oc, faire)),
    suiteDeCombat(ctx, garanti(ctx.target ?? ctx.caster, CIBLE_CHOISIE_KIND, 'porteur du Flow'), oc, after),
  ]);
}

/** Arrêt d'un Flow de combat : ce qui reste de la pile a été confié à une étape, une modale ou une reprise. */
const FIN_DU_FLOW: ArretDeFlow<void> = { arret: undefined };

/**
 * POINT DE DÉCISION UNIQUE sur un nœud `test`. `target` = le combattant qui jette (référent = la cible
 * du sous-Flow) ; `after` = continuation reprise APRÈS la branche.
 *  - héros MANUEL → étape de cascade `testDeclenche` INFLUENÇABLE (Chance/Pacte/Résilience) ;
 *    on ne touche QUE `pendingCascade` (jamais `battle.log` depuis ce hook profond).
 *  - sinon (ennemi / cadence auto) → jet INLINE + branche + `after`, lignes → file différée.
 *  - ATTAQUANT d'un Test opposé qu'un siège tient → sa fenêtre d'abord (`etapeDeLAdversaire`), puis l'étape du défenseur, tenu ou non ; jet d'office dans une séquence parquée.
 *
 * Test OPPOSÉ (`ft.opposed`, Assommante LDB 62 l.233) : l'ATTAQUANT (`ctx.caster`, le porteur) est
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
  const decision = resoudreFlowTest(ft, { cc, sujet: c, adversaire: ctx.caster, catalogue: cat });
  if (!decision.joue) {
    if (oc.franchissement) poursuivreLeFranchissement(ctx.get, ctx.set, oc.franchissement, true);
    playAfter(ctx.get, ctx.set, cible, after, ctx.label, oc, ctx.freeAttack);
    return;
  }
  const opp = ft.opposed;
  // Valeur TESTÉE du jet INLINE (le squelette d'étape, lui, vient du monteur canonique) — pénalité d'État
  // comptée UNE seule fois (RAW : −10 d'Empoisonné/Sonné/… au Test, LDB 16, pas deux) :
  //  · Test SIMPLE → `base` BRUT (`rawCombatTestBase`, sans pénalité d'État) + `combatTestPenalty` (ci-dessous).
  //  · Test OPPOSÉ → `base` = `testValue` (porte déjà la pénalité d'État) + aucune pénalité ajoutée (penalty 0).
  const adversaire = opp ? ctx.caster : undefined;
  const face = adversaire ? { ...ft, adversaire } : ft;
  const base = opp ? testValue(c, face, undefined, cat) : rawCombatTestBase(c, ft, undefined, cat);
  const { difficulty } = decision;
  const skillLabel = testSkillLabel(ft, cat) ?? 'Test';
  const intitule = dataLabel(ft.label, skillLabel);
  const label = opp?.drCible ? intituleDuRound(intitule, cumuls, opp.drCible) : intitule;
  // Test SIMPLE : `combatTestPenalty` (sur le `base` BRUT → −10 d'État compté une fois). Test OPPOSÉ : ce qu'impose
  // l'adversaire (`incomingTestLines`), `testValue` portant déjà la pénalité d'État.
  const milieu = ctx.get().scene?.environment;
  const contreLePorteur = opp && ctx.caster ? incomingTestLines(ctx.caster, decision.sujet, milieu, cat) : { surLaCible: [], surLeDR: [] };
  const penalty = opp ? contreLePorteur.surLaCible.reduce((n, l) => n + l.value, 0) : combatTestPenalty(c, contexteDesEtats(c, ft, undefined, cat), cat);
  // Test OPPOSÉ : PRÉ-JET de l'attaquant (porteur), FIGÉ, AVANT le jet du défenseur — même ordre RNG que
  // `opposedTest()` (attaquant puis défenseur). Référent = `ctx.caster` (Force du porteur).
  const attacker = opp ? ctx.caster : undefined;
  // Un freeze FOURNI par le producteur (`ctx.opposedFreeze`) n'est jamais re-jeté : c'est l'opposition
  // UNIQUE de la situation (N défenseurs, un seul jet d'attaquant — LDB 13 l.67).
  const garde = opp && attacker && !ctx.opposedFreeze ? jetDeLAuteurOppose(oc, opposedAttackerFreeze(opp).test) : undefined;
  const duJetGarde = garde ? lignesDuJetGarde(opp!, attacker!, ctx.get().battle, cat) : [];
  const jetDeLAttaquant = (oppose: NonNullable<FlowTest['opposed']>, jeteur: Combatant): { jeteur: Combatant; sujet: SujetContextualise; ligne: BandLigne } => {
    const ligne = incomingTestLines(c, { ...sujetDeLOpposition(oppose), contexte: ft.contexte }, milieu, cat);
    return {
      jeteur, sujet: { ...sujetDeLOpposition(oppose), ...contexteDeQuiSOppose(ft, cat), adversaire: c },
      ligne: ligneDeLOpposition(oppose, { ...ligne, surLeDR: [...ligne.surLeDR, ...surLeDRDeLAttaquant(oppose, jeteur, oc, cat)] }),
    };
  };
  const aJeter = opp && attacker && !ctx.opposedFreeze && !garde ? jetDeLAttaquant(opp, attacker) : undefined;
  // Le jet de l'attaquant qu'un siège tient attend sa fenêtre, et celui du défenseur l'attend, lui. LDB 12 l.160 ; LDB 17 l.17
  // Dans une séquence que l'application en cours a parquée sous le combat qu'elle ouvre, cette fenêtre n'irait qu'à l'issue de ce combat : il se jette d'office.
  const validee = idDeLEtapeEnValidation();
  const parquee = validee !== null && ctx.get().suspendedCascades.some((p) => p.participants.some((st) => st.id === validee));
  const enFenetre = aJeter && !parquee && surfaceOf(ctx.get, aJeter.jeteur.id) ? aJeter : undefined;
  const aT: TestResult | undefined = !opp || !attacker || enFenetre ? undefined
    : aJeter ? rollFrozenOpposedAttacker(aJeter.jeteur, aJeter.sujet, decision.declaree, whenHolds, cat, aJeter.ligne)
    : ctx.opposedFreeze ?? (garde && duJetGarde.length ? bumpSL(garde, sommeDesModificateursDR(duJetGarde), getTestPolicy(cat)) : garde);
  const deImpose = ft.deImpose && evalCondition(ft.deImpose.when, cc, cat) ? ft.deImpose.de : undefined;
  const selonLaTaille = opp?.attacker === 'force' && ft.characteristic === 'force' && attacker ? issuesSelonLaTaille(attacker, c, cat) : undefined;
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
    const extraMeta = { opsDeCtx: porterOpsCtx({ idNeuf: ctx.get().forgerUnId, ...oc, auteurId: auteurDuFlow(oc, oc.caster) }), ...(ctx.freeAttack ? { freeAttack: ctx.freeAttack } : {}), ...(ctx.piegeALame ? { piegeALame: ctx.piegeALame } : {}), ...(ctx.opsCtx?.issueTue ? { issueTue: true } : {}), ...(ft.jeteur || monture || declare.parLeBord ? { choiceTargetId: cible.id } : {}), ...(deImpose === undefined ? {} : { deImpose }) };
    const opposition: Omit<OpposedFreeze, 'aT'> | undefined = opp && attacker && {
      attackerId: attacker.id, attackerName: nomDe(attacker), ...opposedAttackerFreeze(opp), difficulty: decision.declaree, ...(duJetGarde.length ? { modsDR: duJetGarde } : {}), ...drAccordesALOpposition(ft, cc, cat),
      ...(opp.defenderMustWin ? { defenderMustWin: true } : {}), ...(selonLaTaille ? { selonLaTaille } : {}), ...(opp.drCible ? { etendu: { noeud: { ...node, test: ft }, cumuls } } : {}), ...(aJeter ? { issueDuFige: true } : {}),
    };
    const step = opposition && attacker
      ? monoStep({
        id: triggeredTestStepId(c, ft.label, skillLabel), kind: 'testDeclenche', icon: 'navigation/des', rollLabel: skillLabel,
        actor: c, ligne: { test: { ...decision.sujet, adversaire: attacker }, whenHolds, ...contreLePorteur }, label, difficulty,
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
  const t = deImpose === undefined ? jeterLeTest(jet, cibleDuJet, battleRng(), undefined, getTestPolicy(cat), cat) : jeterLeDe(jet, deImpose, cibleDuJet, undefined, getTestPolicy(cat), cat);
  const [peche, pecheEnFace] = [c.sinPoints ?? 0, attacker?.sinPoints ?? 0]; // LDB 40 l.36, l.46
  const enfiler = (entrees: EntreeDuJournal[]): void => enfilerAuJournal(ctx.get, ctx.set, lignesDUnDeTire(ctx.get(), entrees), c.id);
  if (opp && aT && attacker) {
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
    const gel = { aT, attackerName: nomDe(attacker), ...opposedAttackerFreeze(opp), ...accordes };
    const defenseur = campDuJet(nomDe(c), sujetDuTestDeclenche(teste, ft, difficulty, oc.source), t);
    enfiler([entreeDOppositionFigee(gel, defenseur, o.winner, cat)]);
    enfilerAuJournal(ctx.get, ctx.set, departagerLElan(ctx.get, { c, teste }, { c: attacker, teste: gel.test }, { success: o.winner === 'defenseur', ...(o.winner === 'egalite' ? { statuQuo: true as const } : {}) }, { defenderMustWin: opp.defenderMustWin, sansElan: frappeSansElan(ctx.freeAttack) }), c.id);
    const main = releverLaMain(ctx.get);
    const issue = issueDeTest(o.defender, { gagne: branchSuccess, net: round?.clos?.net ?? o.defender.sl - o.attacker.sl }, cat);
    const lines = round && !round.clos ? [] : applyTriggeredTestBranch(cible, issue, { onSuccess: node.reussite, onFail: node.echec }, garde ? { ...exec, opsCtx: { ...oc, ...jetAuDRNet(o, garde) } } : exec);
    const rendue = main();
    // L'issue du Test OPPOSÉ du porteur (combat, jet inline ennemi/auto).
    lines.push(...jouerLIssueDuTest(ctx.get, c, { issue: issueDeTest(t, { gagne: o.winner === 'defenseur', net: t.sl }, cat), de: t.roll, jet, peche, set: ctx.set, enLigne: true, tue: oc.issueTue, ...(o.winner === 'egalite' ? { statuQuo: true as const } : { oppose: o.winner === 'defenseur' ? 'gagne' as const : 'perdu' as const }) }));
    // LDB 12 l.160
    if (aJeter) lines.push(...jouerLIssueDuTest(ctx.get, attacker, { issue: issueDeTest(aT, { gagne: o.winner === 'attaquant', net: aT.sl }, cat), de: aT.roll, jet: { porteur: attacker.id, teste: gel.test }, peche: pecheEnFace, set: ctx.set, enLigne: true, tue: oc.issueTue, ...(o.winner === 'egalite' ? { statuQuo: true as const } : { oppose: o.winner === 'attaquant' ? 'gagne' as const : 'perdu' as const }) }));
    ctx.set(touchActors(ctx.get(), touches));
    enfiler(lines);
    if (round && !round.clos) roundSuivant(ctx, cible.id, attacker.id, node, after, round.cumuls);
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

/** L'intitulé du Round d'un Test opposé étendu : ce que chaque camp a cumulé, et le but. LDB 12 l.160-174 */
const intituleDuRound = (label: PlayerText, { defenseur, attaquant }: CumulsOpposes, cible: number): PlayerText =>
  t('flow.opposeEtendu', { label, defenseur, attaquant, cible });

/** Le Round d'un Test opposé étendu : l'écart de l'opposition `o` s'ajoute au cumul du vainqueur et se retranche de l'autre, au pas
 *  d'un Test étendu (`extendedTestStep`) sans échec sous 0 dans aucun cœur ; `clos` quand un camp atteint `drCible`, l'issue y étant celle du
 *  défenseur, à l'écart des cumuls. Une égalité parfaite ne compte pas. LDB 12 l.160-174 ; PDTC 27 l.303, l.337 */
function roundOppose(cumuls: CumulsOpposes, drCible: number, o: ReturnType<typeof resoudreOppositionDeCascade>, cat: Catalogue): { cumuls: CumulsOpposes; clos?: { gagne: boolean; net: number } } {
  if (o.winner === 'egalite') return { cumuls };
  const net = Math.abs(o.attacker.sl - o.defender.sl);
  const { etendu, ...policy } = getTestPolicy(cat);
  const pas = (camp: keyof CumulsOpposes) => {
    const success = o.winner === camp;
    return extendedTestStep(cumuls[camp], { success, sl: success ? net : -net, isDouble: false }, drCible, { ...policy, etendu: { ...etendu, sousZero: 'repart' } });
  };
  const [attaquant, defenseur] = [pas('attaquant'), pas('defenseur')];
  const suite = { attaquant: attaquant.total, defenseur: defenseur.total };
  return { cumuls: suite, ...(attaquant.done || defenseur.done ? { clos: { gagne: defenseur.done, net: suite.defenseur - suite.attaquant } } : {}) };
}

/** Rejoue le Test opposé étendu `noeud` aux `cumuls` du Round clos ; un camp sorti du jeu entre deux Rounds le perd avec sa
 *  conséquence, et la suite `after` se joue. */
function roundSuivant(ctx: ExecCtx, cibleId: string, attaquantId: string, noeud: Extract<Flow, { kind: 'test' }>, after: Flow, cumuls: CumulsOpposes): void {
  const [cible, caster] = [porteurParId(ctx.get(), cibleId), porteurParId(ctx.get(), attaquantId)];
  if (cible && caster && !cible.dead && !caster.dead) { resolveFlowTest({ ...ctx, target: cible, caster }, noeud, after, cumuls); return; }
  enfilerAuJournal(ctx.get, ctx.set, [entreeDeConsequencePerdue({ libelle: dataLabel(ctx.label) }, 'cible')], cibleId);
  if (cible) playAfter(ctx.get, ctx.set, cible, after, ctx.label, ctx.opsCtx, ctx.freeAttack);
}

/** Pourquoi `decideur` ne peut pas payer `cout`, celui d'un nœud `choix` : sa Chance (`refusDeLaChance`), sa Détermination (`refusDeDetermination`), son Destin, l'Avantage dépensable de son camp (`spendableAdvantage`, `AA 84 l.29`) sous le
 *  prix ; `null` payable, ou sans coût. LDB 14 l.217 ; LDB 17 ; EDOC 104 l.39 */
function refusDuCout(get: Get, decideur: Combatant, cout: CoutChiffre | undefined): RaisonDuRefus | null {
  if (!cout) return null;
  if (cout.en === 'fortune') return refusDeLaChance(get(), decideur, cout.points, get().catalogue);
  if (cout.en === 'fate') {
    const stock = valeurDeLaReserve(decideur, 'fate');
    return stock < cout.points ? { motif: 'reserveInsuffisante', qui: nomDe(decideur), reserve: 'fate', n: cout.points, stock } : null;
  }
  if (deSaReserve(cout)) return refusDeDetermination(decideur, undefined, get().catalogue) ?? (determinationDe(decideur) < cout.points ? { motif: 'sansDetermination' } : null);
  const avantage = spendableAdvantage(get().battle, decideur);
  return avantage < cout.points ? { motif: 'elanInsuffisant', qui: nomDe(decideur), cout: cout.points, avantage } : null;
}

/** Débite `cout`, payable (`refusDuCout`), à `decideur` : sa Chance, sa Détermination, son Destin, ou la réserve de son camp. */
function payerLeCout(get: Get, set: SetFn, decideur: Combatant, cout: CoutChiffre): void {
  if (cout.en === 'fortune') depenserLaChance(decideur, get, set, (depense) => depense(), cout.points);
  else if (cout.en === 'determination' || cout.en === 'fate') {
    journaliser(get, set, varierCeQueDitLaDonnee(decideur, cout.en, -cout.points, get().catalogue).map((fait) => entreeDeFait(decideur, fait)), 'information', { actorId: decideur.id });
  } else campSpend(get, decideur, cout.points);
}

/** La branche `oui` entamerait-elle une Empoignade (op `condition` à `grapple`) que l'auteur et la cible du Flow tiennent
 *  déjà ? LDB 85 l.71 ; LDB 14 l.157 ; CRB 115 l.66 */
const entameUneEmpoignadeTenue = ({ caster, target }: ExecCtx, oui: Flow): boolean =>
  !!caster && !!target && areGrappling(caster, target) && spellEffectOps(oui).some((o) => o.op === 'condition' && !!o.grapple);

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
 *    CHOIX `choixDeclenche` dans la cascade (la dernière option par défaut, la possession posée par le mint
 *    `choiceStep`) ; les options portées (`offreDesOptions`), l'`after`, le contexte d'ops PORTÉ
 *    (`porterOpsCtx`) et le contexte `freeAttack` voyagent dans le `meta` (sérialisable).
 *  - attaque gratuite née du gain d'un État (`freeAttack.auGain`) → la même étape pour tout décideur, tranchée d'office quand
 *    aucun siège ne le tient : elle attend la fin du coup en cours. DPG 21 l.97
 *  - sinon (ennemi / cadence auto) → décision AUTO inline parmi les options payables, la Chance quand elle le mérite
 *    (`vautSaChance`) : pour un sort, celle qui vaut le plus (`meilleureOption`), sinon la première (l'IA saisit la
 *    réaction quand elle le peut ; #3045), le prix débité avant elle (`payerLePrix`) ; sans une, ou d'un nœud qui n'est qu'au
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
  /** L'option que l'automate prend, aucune d'un nœud qui n'est qu'au joueur, celles qu'il ne peut payer et la Chance qui ne vaut pas la dernière (`vautSaChance`) écartées. */
  const priseDOffice = (): (typeof ouvertes)[number] | undefined => {
    if (node.auJoueur) return undefined;
    const payables = ouvertes.filter(({ option }) => {
      const chiffre = coutChiffre(option.cout);
      if (decider && (refusDuCout(ctx.get, decider, chiffre) || refusDeLaBranche(option.flow, decider, alliesDuHeros(ctx.get(), decider.id), cat) || enfreint(decider, faitsDeLaGratuite(ctx, option.flow), ctx.get().gameTime, cat))) return false;
      return chiffre?.en !== 'fortune' || (!!decider && vautSaChance(option as Parameters<typeof vautSaChance>[0], derniere as Parameters<typeof vautSaChance>[1], chiffre.points, decider, ctx.target ?? decider, spendableAdvantage(battle, decider), { combatants: battle?.combatants, scene, lieu: faitsDuLieu(ctx.get) }, cat));
    });
    const genre = ctx.opsCtx?.source?.kind;
    return decider && ctx.target && payables.length && (genre === 'sort' || genre === 'priere')
      ? meilleureOption(decider, payables, ({ option }) => option.flow, [ctx.target], { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, lieu: faitsDuLieu(ctx.get) })
      : payables[0];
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
    pushStep(ctx.set, (index) => choiceStep({
      id: `choixDeclenche-${decider.id}-${index}`,
      kind: 'choixDeclenche', actorId: decider.id, icon: node.icon ?? 'interface/reflexion', label: dataLabel(node.invite),
      ...choixAverti(ctx.get(), decider, {
        options: offertes,
        defaultChoice: reponse !== undefined && !offertes.some((o) => o.key === reponse && o.refus) ? reponse : !surface ? priseDOffice()?.option.id ?? derniere.id : choixDu(optionsDuChoix) ? defaultChoice : derniere.id,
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

/** Le `puis` du nœud `quantite`, sa valeur choisie `n` liée (`lierLesTirages`). */
const quantiteLiee = <F>({ tire, puis }: { tire: string; puis: F }, n: number): F =>
  lierLesTirages({ choisie: { tire, de: n }, puis }, () => n).puis;

/** La réserve du véhicule de l'auteur sortirait-elle de sa plage sûre, son score déplacé par une op `jauge` de `puis` ? Un Test
 *  s'y lit réussi ou manqué, à 0 DR. EW 18 l.13-15 */
function risqueLaSurete(ctx: ExecCtx, puis: Flow, ref: Referent): boolean {
  const { catalogue: cat } = ctx.get();
  const { hull } = ctx.opsCtx ?? {};
  const reserve = hull && jaugesTenues(hull, cat).find((j) => j.surete);
  const surete = reserve && sureteDe(hull, reserve, cat);
  if (!surete) return false;
  const { min, max } = surete;
  const { score } = etatDeLaJauge(hull.jauges, reserve);
  const cc = conditionsDuFlow(ctx, cat);
  const valeur = (f: Formula) => Math.round(resolveFormula(f, ref, undefined, undefined, undefined, undefined, undefined, { issue: ctx.opsCtx?.issue, jetDeLAuteur: { sl: 0 } }, cat));
  const issues = issuesDuFlow(puis as FlowDuMoteur, (n) => (n.kind === 'si' ? [evalCondition(n.condition, cc, cat) ? n.alors : n.sinon]
    : n.kind === 'test' ? [n.reussite, n.echec] : n.kind === 'choix' ? n.options.map((o) => o.flow) : n.kind === 'repartition' ? repartitionHorsDuLancer()
      : [n.kind === 'quantite' ? quantiteLiee(n, valeur(n.defaut)) : n.faire]).map((flow) => ({ flow, poids: 1 })));
  return issues.some(({ feuilles }) => feuilles.some(({ effet }) => effet.ops.some((o) => {
    if (o.op !== 'jauge' || o.facteur !== undefined || o.jauge.id !== reserve.id || (typeof o.delta === 'object' && 'sign' in o.delta)) return false;
    const apres = o.delta === undefined ? o.score : score + valeur(o.delta);
    return apres < min || apres > max;
  })));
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

/** Les combattants que le lanceur peut désigner : encore en jeu, admis par la condition du nœud, à `dispersion` mètres de
 *  chaque cible désignée, et dont le groupe a encore quelqu'un à toucher. */
function ciblesADesigner(ctx: ExecCtx, { noeud, ids, groupes, reperes = [] }: RepartitionEnCours): Combatant[] {
  const { catalogue, scene } = ctx.get();
  const metres = noeud.dispersion === undefined ? Infinity : valeurSansTirage(noeud.dispersion, garanti(ctx.caster, undefined, 'lanceur de la répartition'), catalogue);
  const proche = (c: Combatant): boolean => reperes.every((r) => distanceDeCombat(scene, r, c, catalogue) * sceneMetresPerTile(scene) <= metres);
  return ids.flatMap((id) => {
    const c = actorIn(ctx.get(), id);
    return c && !c.dead && !c.outOfRencontre && proche(c) && (!groupes || groupes.couverts[id].length > 0) && (!noeud.parmi || evalCondition(noeud.parmi, conditionsDuFlow({ ...ctx, target: c }, catalogue), catalogue)) ? [c] : [];
  });
}

/** La répartition une fois `id` désigné : le rang suivant, `id` retiré si les cibles sont distinctes, et ceux que son groupe a
 *  touchés retirés de tous les autres. */
const repartitionSuivante = (e: RepartitionEnCours, { id, pos, camp, size, footprint }: Combatant): RepartitionEnCours => ({
  ...e, rang: e.rang + 1, ...(e.noeud.dispersion === undefined || !pos ? {} : { reperes: [...e.reperes ?? [], structuredClone({ pos, camp, size, footprint })] }), ids: e.noeud.distinctes ? e.ids.filter((x) => x !== id) : e.ids,
  ...(e.groupes ? { groupes: { ...e.groupes, couverts: tableTotale(Object.keys(e.groupes.couverts), (x) => e.groupes!.couverts[x].filter((c) => !e.groupes!.couverts[id].includes(c))) } } : {}),
});

/** Ceux du groupe de `cible` à qui le Sort de `lanceur` s'en prend ; une désignation sans groupe se juge au lancer. LDB 40 l.25-31 */
const agressesDuGroupe = (get: Get, lanceur: Combatant, { groupes }: RepartitionEnCours, cible: Combatant): Combatant[] =>
  (groupes?.couverts[cible.id] ?? []).flatMap((id) => actorIn(get(), id) ?? []).filter((c) => sortSEnPrendA(lanceur, c, groupes!.lancer.spell, get().catalogue));

/** Ce que joue la désignation de `cible` : les effets du nœud sur elle, ou ceux du lancer sur chacun de son groupe. Rend `false`
 *  si la Conscience du lanceur l'attend ou la refuse. LDB 41 l.76 */
function jouerLaDesignation(ctx: ExecCtx, e: RepartitionEnCours, cible: Combatant): boolean {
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

/** La désignation qui vaut le plus pour `lanceur` parmi `cibles`, à égalité la première ; aucune si aucune ne vaut rien. */
function designationDOffice(ctx: ExecCtx, lanceur: Combatant, { noeud, groupes }: RepartitionEnCours, cibles: readonly Combatant[]): Combatant | undefined {
  const evalue = { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: ctx.get().catalogue, drDOption: ctx.opsCtx?.drDOption, lieu: faitsDuLieu(ctx.get) };
  if (!groupes) return meilleureCible(lanceur, garanti(noeud.effects, lanceur.id, 'effets de la répartition'), cibles, evalue);
  const mieux = meilleurGroupe(lanceur, groupes.lancer.spell, cibles.map((c) => ({ centre: c, couverts: groupes.couverts[c.id].flatMap((id) => actorIn(ctx.get(), id) ?? []) })), { ...evalue, landProb: 1 });
  return mieux?.item.centre;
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

/** La clé de l'option qui renonce aux désignations restantes. */
const PASSER = 'passer';

/** L'entrée de journal qui dit la personne désignée pour `cible`, ou qu'il n'y en a aucune. */
export function ligneDeDesignation(cible: Combatant, personne: Pick<Personne, 'id' | 'label'> | undefined, oc: Pick<OpsCtx, 'label' | 'source'>): EntreeDuJournal {
  return personne
    ? entreeDeFait(cible, { genre: 'designation', cible: cible.id, camp: campOf(cible), valeur: 0, designe: { quoi: 'personne', personne: { id: personne.id, nom: personne.label } } }, sourceDuLot(oc))
    : entreeDeSansObjet(dataLabel(nomDeSource(oc)), { motif: 'sansPersonneADesigner' });
}

/**
 * Route un Test déclenché vers la séquence courante ou celle de sa situation. Un Test subi
 * indépendant s'ouvre en Test de scène, qui porte sa branche et la reprise par acteur.
 */
export function routeTriggeredTest(
  get: Get, set: SetFn, target: Combatant, actor: Combatant, flow: Flow, opsCtx?: OpsCtx,
  suiteEnCascade = false, acte?: ActeReconnu,
): void {
  const s = get();
  if (!suiteEnCascade && !rencontreEngagee(s) && !ancreDeLaCascade(s) && flow.kind === 'test' && target.camp === 'groupe' && surfaceOf(get, target.id)) {
    const cat = s.catalogue;
    const cc = combatConditionCtx(target, { ...opsCtx, catalogue: cat }, faitsDuLieu(get));
    // Un Test SUBI (effet déclenché : Venin, Hurlement, Crampes, zone franchie…) n'est pas soutenu —
    // LDB 12 l.197. Défaut de la VOIE, tri-état : la donnée peut le rouvrir (`noSupport:false`).
    // Enjeu DÉRIVÉ du porteur si la donnée n'en déclare pas (#1262 V2 L6d) — la modale HORS COMBAT dit
    // ce qui se joue exactement comme l'étape de cascade : même porte, même deux étages.
    const ft = { ...withDerivedStake(flow.test, opsCtx?.source, cat), noSupport: flow.test.noSupport ?? true };
    // L'étape porte le VOCABULAIRE de la branche (`target`/`caster`) : c'est lui qui, à la reprise,
    // envoie branche et continuation au marcheur d'ACTEUR (`reprendreTestSubi`) plutôt qu'à celui de
    // scène. Ids seuls, même prédicat que l'`extraMeta` de l'étape de cascade (`resolveFlowTest`,
    // `extraMeta`) : le lanceur n'entre que lorsqu'il DIFFÈRE du sujet. Le contexte gelé de
    // l'effet voyage avec : la reprise joue la branche comme la porte en combat.
    const subi = { ...(opsCtx ? gelerOpsCtx(opsCtx) : {}), ...(actor.id !== target.id ? { casterId: actor.id } : {}) };
    openSkillTest(get, set, ft, cc, flow.reussite, flow.echec, { actorId: target.id, issueTue: opsCtx?.issueTue, subi });
    return;
  }
  runCombatFlow({ get, set, target, caster: actor, label: nomDeSource(opsCtx), opsCtx, ...(acte ? { acte } : {}) }, flow);
}

/**
 * REPRISE de la branche d'un Test SUBI (`TestDeScene.subi`, posé par la porte ci-dessus) — le pendant
 * de la clôture `reprendreFlowDeCombat` (`combat/`) pour la modale de Test : la branche et
 * la continuation d'un Test SUBI parlent `target`/`caster`, vocabulaire que seul `runCombatFlow`
 * honore (sa `feuille` : `on === 'caster'` → lanceur, sinon cible). Le contexte est RECONSTRUIT depuis
 * `get()` par ids — jamais capturé : entre l'ouverture et la reprise il y a une modale, donc
 * potentiellement une save, un rechargement ou un relais coop. La source se nomme comme à la porte en
 * combat (`nomDeSource`).
 *
 * Sujet MORT ou introuvable : la branche n'est PAS jouée, et la conséquence perdue se DIT
 * (`entreeDeConsequencePerdue`, comme l'applier `operationsDe`). Lanceur irrésoluble : on retombe sur le sujet,
 * parité avec le combat (`applyTriggeredTestBranch` : `exec?.caster ?? c`).
 */
export function reprendreTestSubi(get: Get, set: SetFn, actorId: string, { subi, onSuccess, onFailure }: TestDeScene, issue: IssueDeTest): void {
  const { casterId, franchissement, ...gele } = subi ?? {};
  const label = nomDeSource(gele);
  const sujet = porteurParId(get(), actorId);
  if (!sujet || sujet.dead) {
    journaliser(get, set, [entreeDeConsequencePerdue(sourceDuLot(gele) ?? { libelle: dataLabel(label) }, 'cible')]);
    return;
  }
  const caster = (casterId ? porteurParId(get(), casterId) : undefined) ?? sujet;
  runCombatFlow({
    get, set, target: sujet, caster, label, opsCtx: { ...gele, issue },
  }, issue.reussi ? onSuccess : onFailure);
  if (franchissement) poursuivreLeFranchissement(get, set, franchissement, issue.reussi);
  // Les lignes de la branche partent dans la file différée (SOURCE UNIQUE des hooks profonds) ; leur
  // destination est choisie par le ROUTAGE UNIQUE `journaliser` (`combatLog.ts`, #1881), jamais par une
  // écriture nue de `battle.log` ici.
  journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
}

/**
 * MÊME PORTE, N TESTEURS (#1657 B3-2) — `routeTriggeredTest` généralisé : un SEUL nœud `test` que N
 * porteurs subissent en même temps (le coup à l'ÉQUIPAGE d'un Critique de coque, MSRC 29 l.35 « Toute
 * personne présente sur le pont »). La forme MÉCANIQUE se DÉRIVE de la situation, elle ne se déclare
 * pas : les testeurs SURFACÉS (`surfaceOf` — un siège humain les tient) prennent UNE bande de N
 * rangées, une par siège (`simpleBatchTestStep`, possession posée par `bandStep`) ; les autres
 * (marins PNJ, cadence auto) passent par la voie INLINE de la porte (`runCombatFlow` →
 * `resolveFlowTest`), qui journalise. Le mono EST le cas N=1 — aucune seconde forme.
 *
 * Rend l'étape à INSÉRER (`undefined` si personne n'est surfacé) : la couture décide où elle atterrit
 * (combat → `pushCombatStep` ; voyage → `insert` de l'applier ou `pushStep(…, revealPurpose('travelDay', false))`), et
 * DRAINE elle-même les lignes inline (`drainPendingLog`) dans SON journal.
 */
export function bandeTriggeredTest(
  get: Get, set: SetFn, testeurs: Combatant[], node: Extract<Flow, { kind: 'test' }>, id: string, opsCtx?: OpsCtx,
): BuiltCascadeStep | undefined {
  const surfaces: Combatant[] = [];
  for (const c of testeurs) {
    if (surfaceDuJet(get, c.id)) { surfaces.push(c); continue; }
    runCombatFlow({ get, set, target: c, caster: c, label: nomDeSource(opsCtx), ...(opsCtx ? { opsCtx } : {}) }, node);
  }
  if (!surfaces.length) return undefined;
  const { catalogue: cat } = get();
  const ft = withDerivedStake(contreLIncantation(avecLeContexteDEtat(node, cat).test, opsCtx), opsCtx?.source, cat);
  return simpleBatchTestStep(surfaces, ft, { onSuccess: node.reussite, onFail: node.echec }, EMPTY_FLOW, id, conditionsTenues(get()), { ...opsCtx, catalogue: cat }, get().battle, faitsDuLieu(get));
}

/** Joue ce qu'une zone fait à qui elle prend, au nom de l'entité qui l'a posée (#1262 V2 L6d). Rend les entrées écrites, que
 *  l'appelant journalise. LDB 48 l.745 ; #500 */
export function jouerLaPriseDeZone(get: Get, set: SetFn, { zone, cible, caster, flow, ctx, sansEffet }: PriseDeZone): CombatEvent[] {
  if (sansEffet) return [ev('information', entreeDeSansObjet(nomDe(cible), sansEffet), cible.id)];
  routeTriggeredTest(get, set, cible, caster ?? cible, flow, { idNeuf: get().forgerUnId, auteurId: zone.casterId ?? null, ...ctx });
  return drainPendingLog(get, set);
}

/** Les focaliseurs que l'événement en cours a déjà éprouvés, `null` hors de tout événement. */
let eprouves: Set<string> | null = null;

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

/** Note que l'événement en cours éprouve la Focalisation de `id` ; `false` s'il l'a déjà fait. CRB 070 l.65 */
export function eprouverUneFois(id: string): boolean {
  if (eprouves?.has(id)) return false;
  eprouves?.add(id);
  return true;
}

/** Joue les effets `onWoundLoss` de `c`, qui vient de perdre `woundsDealt` Blessures de ces Types de Dégâts, et rend leurs lignes :
 *  à la perte hors d'un coup (`setWoundsLostHook`), et au coup encaissé, après ses Blessures critiques (`encaisserLeCoup`,
 *  Projectile magique) ; sa Chanson de marin prend fin (`endShanty`, MDG 39 l.38). LDB 85 l.59, l.310 ; CRB 021 l.274 ; CRB 074 l.11 ; CRB 115 l.23, l.74 */
export function reactionsALaPerte(get: Get, set: SetFn, c: Combatant, woundsDealt: number, typesDesDegats: readonly string[]): EntreeDuJournal[] {
  const { battle } = get();
  if (porteurParId(get(), c.id) !== c) return [];
  const lines: EntreeDuJournal[] = endShanty(get, c);
  emitCombatEvent('onWoundLoss', { get, set, battle: inBattleId(battle, c.id) ? battle : null, self: c, sink: (entree) => lines.push(entree), triggerCtx: { woundsDealt, typesDesDegats } });
  return lines;
}

/** `reactionsALaPerte` de `c`, au journal, ou confiées au coup dont elle est la perte (`confierALaPerte`). */
export function handleWoundsLost(get: Get, set: SetFn, c: Combatant, woundsDealt: number, types: readonly string[]): void {
  if (confierALaPerte(get, set, c, { genre: 'perte', cibleId: c.id, perdues: woundsDealt, types })) return;
  enfilerAuJournal(get, set, reactionsALaPerte(get, set, c, woundsDealt, types), c.id);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['testDeclencheEnBande', 'testDeclenche', 'choixDeclenche', 'quantiteDeclenchee', 'personneChoisie', 'cibleRepartie', CIBLE_CHOISIE_KIND, 'cibleAcquise', 'traitDeTraumatisme', 'ciblesDeLEffet'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /**
     * Étape de cascade GÉNÉRIQUE `testDeclencheEnBande` — le pendant MULTI de l'applier `testDeclenche` :
     * la MÊME conséquence partagée (`applyTriggeredTestBranch`) est jouée POUR CHAQUE RANGÉE, contre le
     * résultat de CETTE rangée. Une branche qui porte un second Test (Vigilance, LDB 13 l.67) est routée
     * par `runCombatFlow` et n'APPEND son étape que pour le défenseur concerné. Le seam `onOwnTestFailed`
     * est émis par `commitStep` PAR RANGÉE PERDANTE (source unique des deux formes, mono et bande).
     */
    testDeclencheEnBande: (get, set, step) => {
      const onSuccess = step.meta?.onSuccess;
      const onFail = step.meta?.onFail;
      if (!onSuccess || !onFail || !step.participants) return;
      const casterId = typeof step.meta?.casterId === 'string' ? step.meta.casterId : undefined;
      const caster = casterId ? actorIn(get(), casterId) : undefined;
      const hullId = typeof step.meta?.hullId === 'string' ? step.meta.hullId : undefined;
      const hull = hullId ? coqueParId(get(), hullId) : undefined;
      // La COQUE que l'étape DÉCLARE a disparu de l'état entre le mint et la résolution — une cascade
      // suspendue (`suspendActiveCascade`) et reprise après la fin du voyage : `travelPlan.vehicle` n'est
      // plus là, la file de combat non plus. La branche d'échec ne peut pas être calculée (la hauteur de
      // chute se lit sur la Taille du bateau) : le refus est JOURNALISÉ et NOMMÉ, jamais joué à moitié —
      // même régime que les gardes d'entrée ci-dessus (l'applier ne lève pas en pleine résolution).
      if (hullId && !hull) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const journal: EntreeDuJournal[] = [];
      for (const part of step.participants) {
        const hero = porteurParId(get(), part.id);
        if (!hero || !part.result) continue;
        const oc = { ...(caster ? { caster } : {}), ...(hull ? { hull } : {}), ...(step.meta?.source ? { source: step.meta.source } : {}) };
        const issue = issueDeLEtape(step, part.result, get().catalogue, part);
        journal.push(...applyTriggeredTestBranch(hero, issue, { onSuccess, onFail }, { get, set, opsCtx: oc }));
        set(touchActors(get()));
        journal.push(...suiteDEtape(get, set, hero, step.meta?.after, nomDeSource(step), { ...oc, issue }));
      }
      return { applique: journal };
    },
    /**
     * Étape de cascade GÉNÉRIQUE `testDeclenche` — UN applier pour TOUTE mécanique (zéro applier par
     * talent). Lit `step.result` (succès/DR posés par `FLOWS.cascade`) + les Flows `meta.onSuccess/onFail`
     * (sérialisables) et exécute la MÊME conséquence partagée `applyTriggeredTestBranch`, PUIS la
     * continuation `meta.after` (l'`ExecCtx` est RECONSTRUIT depuis get()/hero — jamais capturé).
     */
    testDeclenche: (get, set, step, hero) => {
      if (!hero || !step.result) return;
      const onSuccess = step.meta?.onSuccess;
      const onFail = step.meta?.onFail;
      if (!onSuccess || !onFail) return;
      // `exec` (get/set) TOUJOURS fourni : une branche IMPURE à hook (interruptFocus / la success freeAttack /
      // le breakBlade de Piège-lame) est routée vers `runCombatFlow` par `applyTriggeredTestBranch` (cf.
      // flowHasImpureOp). `freeAttack` sérialisé (Frappe réactive) → joint pour cibler le TIERS (chargeur) ;
      // `piegeALame` sérialisé → joint pour cibler la lame de l'attaquant ; absents → branche sur soi.
      const fa = step.meta?.freeAttack;
      const bt = step.meta?.piegeALame;
      // Contexte d'ops PORTÉ (`porterOpsCtx` au mint) : le référent des Formules (le lanceur — Forêt
      // d'épines LDB 48 l.745 : « qui utilise VOTRE Force Mentale »), retrouvé combat OU groupe
      // (`actorIn`), l'entité porteuse (#1262 V2 L6d), l'horloge et les durées du Flow d'origine.
      const repris = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!repris) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const exec = {
        get, set, opsCtx: repris,
        ...(fa ? { freeAttack: fa } : {}),
        ...(bt && typeof bt === 'object' && 'attackerId' in bt ? { piegeALame: bt } : {}),
      };
      // Le Test de l'auteur joue ses branches et sa suite sur la cible que porte l'étape (`choiceTargetId`). #7491
      const cibleId = step.meta?.choiceTargetId;
      const cible = typeof cibleId === 'string' ? porteurParId(get(), cibleId) ?? coqueParId(get(), cibleId) ?? decorVise(get().scene, cibleId, get().catalogue) : hero;
      if (!cible || (cible !== hero && cible.dead)) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const defenseOuverte = coupEnCours(get());
      const fige = step.meta?.opposed;
      const opposition = fige?.etendu && estJete(step.result) ? oppositionDeLEtape(step, step.result) : undefined;
      const round = fige?.etendu && opposition ? roundOppose(fige.etendu.cumuls, garanti(fige.etendu.noeud.test.opposed?.drCible, step.id, 'DR à atteindre'), opposition, get().catalogue) : undefined;
      if (round && !round.clos) {
        const { noeud } = garanti(fige?.etendu, step.id, 'Test opposé étendu');
        roundSuivant({ get, set, target: cible, caster: repris.caster, label: nomDeSource(step.meta?.opsDeCtx?.gele ?? {}), opsCtx: repris, ...(fa ? { freeAttack: fa } : {}) }, cible.id, garanti(fige?.attackerId, step.id, 'attaquant du Test opposé'), noeud, step.meta?.after ?? EMPTY_FLOW, round.cumuls);
        return { applique: drainPendingLog(get, set).map((e) => e.entree) };
      }
      const issue = round?.clos ? issueDeTest(garanti(opposition, step.id, 'opposition').defender, round.clos, get().catalogue) : issueDeLEtape(step, step.result, get().catalogue);
      const main = releverLaMain(get);
      const garde = jetDeLAuteurOppose(repris, step.meta?.opposed?.test);
      const oppose = garde && estJete(step.result) ? oppositionDeLEtape(step, step.result) : undefined;
      const relais = garde && oppose ? jetAuDRNet(oppose, garde)
        : cibleId !== undefined && estJete(step.result) ? { jetDeLAuteur: { ...hydrateTR({ ...step.result, success: issue.reussi, base: step.base }, get().catalogue), teste: garanti(step.teste, step.id, 'Test de l’auteur') } } : undefined;
      const journal = applyTriggeredTestBranch(cible, issue, { onSuccess, onFail }, relais ? { ...exec, opsCtx: { ...repris, ...relais } } : exec);
      const rendue = main();
      // (SEAM `onOwnTestFailed` d'une étape de cascade : centralisé dans `commitStep` — jamais ici, sinon
      //  double-émission ; l'étampe `meta.issueTue` y garde la ré-entrance du FM de palier 2.)
      set(touchActors(get())); // refléter la mutation du héros (États) dans party/battle
      // Continuation `after` (le reste du `sequence` qui suivait le `test`) — peut ré-appender une étape
      // `testDeclenche` à la MÊME cascade (commitStep `liveMerge` repart des participants courants).
      const applique = [...journal, ...suiteDEtape(get, set, cible, step.meta?.after, nomDeSource(step), { ...repris, issue }, fa, rendue)];
      return { applique, ...confierLaSuiteDeLEtape(set, step, !defenseOuverte && coupEnCours(get()) ? MAIN_RENDUE : undefined) };

    },
    /**
     * Étape de cascade GÉNÉRIQUE `choixDeclenche` — UN applier pour TOUTE décision opt-in (zéro applier par
     * mécanique). Reconstruit le décideur depuis get()/hero ; coût et prix de l'option prise payables, dépense le
     * coût, débite le prix (`payerLePrix`) + joue l'option (via `runCombatFlow` — peut empiler une étape `testDeclenche` cadence-aware,
     * Frappe réactive) ; sinon joue la dernière (`optionDOffice`). Puis la continuation `after`, dans le MÊME contexte : la cible de la
     * branche et le contexte d'ops PORTÉ (`ctxRepris`), en combat comme hors combat. Le contexte `freeAttack`
     * sérialisé rejoint l'exécution pour la frappe contre le tiers.
     */
    choixDeclenche: (get, set, step, hero) => {
      if (!hero || !step.chosen) return;
      const prise = optionPrise(step);
      const cout = prise?.cout;
      const freeAttack = step.meta?.freeAttack;
      const prix = prixDeLEtape(get(), prise, hero.id);
      const prixRefuse = prix && !refusDuCout(get, hero, cout) ? payerLePrix(get, set, prix, { libelle: dataLabel(step.label) }) : null;
      const dOffice = optionDOffice(step.meta?.optionsDuChoix ?? []);
      const acte = step.meta?.acteOffert;
      const can = prise && !prixRefuse && !refusDuCout(get, hero, cout) && (!acte || prise.id === dOffice.id || prendreLActe(get, hero, acte));
      if (can && cout) { payerLeCout(get, set, hero, cout); set(touchActors(get())); }
      // Le DÉCIDEUR (`hero`) est le `caster` (porteur). La branche vise `choiceTargetId` (la VICTIME, Déstabilisante ;
      // la cible d'un sort) si présent, sinon le décideur lui-même (Frappe réactive : Test sur soi).
      const tid = typeof step.meta?.choiceTargetId === 'string' ? step.meta.choiceTargetId : undefined;
      const branchTarget = (tid ? porteurParId(get(), tid) ?? decorVise(get().scene, tid, get().catalogue) : undefined) ?? hero;
      const oc = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      // La cible qui a décidé elle-même laisse au Flow son lanceur.
      const caster = tid === hero.id ? oc.caster ?? hero : hero;
      const ctx: ExecCtx = { get, set, target: branchTarget, caster, label: step.label ?? 'Réaction', opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) };
      const branche = (can ? brancheDeLEtape(step, hero, alliesDuHeros(get(), hero.id), get().catalogue) : dOffice.flow) ?? EMPTY_FLOW;
      if (can) consentir(hero, faitsDeLaGratuite(ctx, branche), get().gameTime, get().catalogue);
      const oppose = coupEnCours(get());

      runCombatFlow(ctx, { kind: 'sequence', etapes: [branche, step.meta?.after ?? EMPTY_FLOW] });
      if (prixRefuse) refuserGeste(get, set, prixRefuse);
      return { applique: drainPendingLog(get, set).map((e) => e.entree), ...confierLaSuiteDeLEtape(set, step, !oppose && coupEnCours(get()) ? MAIN_RENDUE : undefined) };
    },
    /** Étape `quantiteDeclenchee` : le nombre posé (`amount`) se lie dans le `puis` du nœud, qui se joue avec sa continuation dans
     *  le contexte porté (`ctxRepris`). EW 18 l.9, l.19-21 */
    quantiteDeclenchee: (get, set, step, hero) => {
      const { quantite, choiceTargetId, freeAttack, opsDeCtx, after = EMPTY_FLOW } = step.meta ?? {};
      if (!hero || !quantite) return;
      const oc = ctxRepris(get, set, opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const target = (choiceTargetId === undefined ? undefined : porteurParId(get(), choiceTargetId)) ?? hero;
      const choisie = garanti(step.amount, step.id, 'quantité posée');
      runCombatFlow({ get, set, target, caster: hero, label: step.label ?? dataLabel(quantite.invite), opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) },
        { kind: 'sequence', etapes: [quantiteLiee(quantite, choisie), after] });
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    /**
     * Étape `personneChoisie` (VDM 63 l.78, « nommer ou désigner la personne ») : le décideur a désigné la
     * personne (`chosen`) ; la feuille suspendue (`feuilleEnvers`) se joue sur sa cible, Traits envers cette
     * personne (`fluxDEnvers`), puis la continuation `after`, dans le contexte d'ops PORTÉ. Une personne qui
     * n'est plus désignable laisse les Traits sans effet, et le journal le dit.
     */
    personneChoisie: (get, set, step, hero) => {
      const feuille = step.meta?.feuilleEnvers;
      const tid = step.meta?.choiceTargetId;
      if (!hero || feuille?.kind !== 'effet' || feuille.effet.type !== 'ops' || typeof tid !== 'string') return;
      const cible = actorIn(get(), tid);
      if (!cible || cible.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const oc = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const etat = get();
      const options = step.meta?.personnesEnOption;
      const rang = step.options?.findIndex((option) => option.key === step.chosen) ?? -1;
      const id = options?.sceneId === (etat.scene?.id ?? null) ? options.ids[rang] : undefined;
      const personne = id === undefined ? undefined : personnesConnues(etat, cible).find((p) => p.id === id);
      const ctx: ExecCtx = { get, set, target: cible, caster: oc.caster ?? hero, label: nomDeSource(oc), opsCtx: oc };
      enfilerAuJournal(get, set, [ligneDeDesignation(cible, personne, oc)], cible.id);
      runCombatFlow(ctx, { kind: 'sequence', etapes: [fluxDEnvers(feuille.effet, personne, !!personne && sontAmis(cible, personne)), step.meta?.after ?? EMPTY_FLOW] });
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    /**
     * Étape `cibleRepartie` : le lanceur a désigné une cible (`chosen`), les effets de la répartition se jouent sur elle,
     * puis la désignation suivante s'ouvre (`jouerLaRepartition`) ; passer les abandonne toutes. Le contexte d'ops est PORTÉ.
     */
    cibleRepartie: (get, set, step, hero) => {
      const e = step.meta?.repartition;
      if (!hero || !e) return;
      const oc = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const lanceur = oc.caster ?? hero;
      const ctx: ExecCtx = { get, set, target: lanceur, caster: lanceur, label: nomDeSource(oc), opsCtx: oc };
      const cible = ciblesADesigner(ctx, e).find((c) => c.id === step.chosen);
      if (cible) consentir(lanceur, agressesDuGroupe(get, lanceur, e, cible).map(agressionDe), get().gameTime, get().catalogue);
      const suivante = !cible ? { ...e, rang: e.total + 1 } : jouerLaDesignation(ctx, e, cible) ? repartitionSuivante(e, cible) : e;
      jouerLaRepartition(ctx, suivante, step.meta?.after ?? EMPTY_FLOW);
      return { applique: drainPendingLog(get, set).map((entree) => entree.entree) };
    },
    // L'adversaire que l'auteur d'une manœuvre désigne : le suivant s'il en reste, sinon le sous-Flow contre chacun. HEPG 30
    [CIBLE_CHOISIE_KIND]: (get, set, step, auteur) => {
      const { designation, after = EMPTY_FLOW, opsDeCtx, freeAttack } = step.meta ?? {};
      if (!designation || !opsDeCtx) return;
      if (!auteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const oc = ctxRepris(get, set, opsDeCtx);
      if (!oc) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const designe = garanti(step.chosen ?? step.defaultChoice, step.id, 'adversaire désigné');
      const choisis = designe === PERSONNE_D_AUTRE ? designation.choisis : [...designation.choisis, designe];
      const enJeu = (id: string): Combatant[] => { const c = actorIn(get(), id); return c && !isOutOfAction(c, get().catalogue) ? [c] : []; };
      const restants = (step.options ?? []).filter((o) => !choisis.includes(o.key)).flatMap((o) => enJeu(o.key));
      if (designe !== PERSONNE_D_AUTRE && designation.reste > 1 && restants.length) {
        ouvrirLaDesignation(set, auteur, restants, { ...step.meta, designation: { ...designation, choisis, reste: designation.reste - 1 } }, nomDeSource(oc));
        return;
      }
      const ctx: ExecCtx = { get, set, target: auteur, caster: oc.caster ?? auteur, label: nomDeSource(oc), opsCtx: oc, ...(freeAttack ? { freeAttack } : {}) };
      jouerContreLesDesignes(ctx, choisis.flatMap(enJeu), designation.faire, oc, after);
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    /** APPLIER du dé de ciblage d'un effet déclenché (`ouvrirLeDeDuCiblage`), rayon ou cible au hasard : la grappe relue, le
     *  dé suivant ouvert s'il en reste, sinon l'effet joué sur les cibles que ces dés donnent, dans le contexte PORTÉ. */
    ciblesDeLEffet: (get, set, step, porteur, sctx) => {
      const eff = step.meta?.effetDeclenche?.[0];
      if (!eff || !step.de?.result) return;
      if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const repris = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!repris) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const oc = { ...repris, resolveTrapping: objetDuNarratif(get().campaignNarratif, get().catalogue) };
      const victimeId = step.meta?.choiceTargetId;
      const ciblage = ciblesDeLEffet(get, porteur, eff, eff.trigger, {
        victim: victimeId === undefined ? undefined : actorIn(get(), victimeId),
        indice: oc.indice, stacks: oc.stacks, engagedAdvantageGap: oc.engagedAdvantageGap, woundsDealt: oc.woundsDealt, issue: oc.issue,
        des: desDeLaGrappe(step, sctx), candidats: step.meta?.candidats,
      });
      if ('demande' in ciblage) { ouvrirLeDeDuCiblage(set, porteur, eff, oc, ciblage, victimeId, groupeDe(step)); return; }
      const lignes = hebergerLesCibles(get, set, ciblage.cibles).flatMap((cible) => exercerSurLaCible(get, set, cible, porteur, ciblage.eff, oc));
      set(touchActors(get()));
      return { applique: [...lignes, ...drainPendingLog(get, set).map((e) => e.entree)] };
    },
    /**
     * Étape `cibleAcquise` (ADE II 31 l.5, ADE II 32 l.5 ; #3045) : le porteur a choisi (`chosen`), parmi les options de
     * l'étape, la Cible du Trait qu'il acquiert (`meta.psychAcquis`), posé par `poserLeTraitAcquis`. Un porteur
     * qui n'est plus en jeu refuse la conséquence ; une Cible hors des options laisse le Trait sans effet, et le
     * journal le dit.
     */
    cibleAcquise: (get, set, step, hero) => {
      const type = step.meta?.psychAcquis;
      if (!type) return;
      if (!hero || hero.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const choisie = step.options?.find((o) => o.key === step.chosen)?.key;
      const cible = choisie === undefined ? undefined : ciblePsyLue(choisie, get().catalogue);
      const entree = cible ? poserLeTraitAcquis(get, hero, type, cible) : entreeDeSansObjet(nomDe(hero), { motif: 'cibleAcquiseAbsente' });
      set(touchActors(get()));
      return { applique: [entree] };
    },
    /**
     * Étape `traitDeTraumatisme` (ADE II 33 l.7 ; LDB 21 l.93 ; #4056) : le porteur a choisi (`chosen`) le Trait de son
     * Trauma parmi `TRAITS_DE_TRAUMA`, dont il choisit la Cible à l'étape `cibleAcquise` qui suit
     * (`acquerirLeTrait`, `ciblesDeTrauma`). Un porteur qui n'est plus en jeu refuse la conséquence ; le choix est l'une
     * des options, `setCascadeChoice` refusant toute autre clé. Une étape à choix par défaut en donne un à sa Cible : la
     * première offerte.
     */
    traitDeTraumatisme: (get, set, step, hero) => {
      if (!hero || hero.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const type = garanti(TRAITS_DE_TRAUMA.find((p) => p === step.chosen), step.chosen, 'Trait de Trauma choisi parmi les options');
      const cibles = ciblesDeTrauma(get().catalogue);
      const entree = acquerirLeTrait(get, set, hero, type, step.defaultChoice === undefined ? cibles : { ...cibles, parDefaut: cibles.candidats[0] });
      if (!entree) return;
      set(touchActors(get()));
      return { applique: [entree] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
