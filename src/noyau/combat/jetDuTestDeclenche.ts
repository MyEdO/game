/** Le jet d’un Test déclenché : lignes, opposition figée et bande. */
import { voiesDuTestDeFlux } from '../../engine/voiesDuTest';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import {
  issueAgregee,
  jeterLeTest,
  cibleDe,
  contexteDuJet,
  type CeQueTeste,
  type TestResult,
  estJete,
  hydrateTR,
  drAuDe,
  avecLesDesTombes,
  bumpSL,
} from '../../engine/tests';
import { type OpposedResult, opposedBranchSuccess } from '../../engine/testOppose';
import { issueDeTest, type IssueDeTest } from '../../engine/issueDeTest';
import { hullNavalTraits } from '../../engine/navalTraits';
import { contexteDuSujet, cleDuTeste, type TestDesigne, type SujetContextualise } from '../../engine/skills';
import { estOpDuMonde } from '../../engine/famillesDOps';
import type { EnvironnementDeScene } from '../../data/schemas/grammaire/valeurs/enums';
import { type ContexteDOps, type OpsCtx, sourceDuCtx } from '../../engine/ops/contexte';
import { incomingTestLines } from '../../engine/ops/passifs';
import { nomDeSource } from '../../engine/faits';
import { drDExposition, exposureCoatMods, voletDuContexte } from '../../engine/exposure';
import { effectRef, sommeDesModificateursDR, type Combatant, type Difficulty, type EffectSource, type LigneDeDR, estLigneDeDR } from '../../engine/types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { BattleState } from '../etatDeBataille';
import type { StakeRef } from '../../data';
import { derivedStake, porteurDEnjeu, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { regleDeLEnjeu } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refCouvre } from '../../data/schemas/grammaire/ref';
import { dataLabel } from '../../data/schemas/dataLabel';
import { cibleEnVue, libelleDeLaCible, testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { catalogueDu } from '../../engine/catalogueDu';
import { getTestPolicy } from '../../engine/testPolicy';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { evalCondition, type ConditionCtx } from '../../engine/conditionsDuFlux';
import { type FlowTest, flowPorteUneOp, flowHasOpADe, flowOffreUnChoixDOp, flowHasTest, walkFlow, type ActeReconnu, spellOps } from '../../engine/flowCore';
import { flowHasImpureOp } from '../../engine/marcheDuFlux';
import { elanDuTestDeCombat } from '../../engine/modificateursDAttaque';
import { type ModLine } from '../../engine/combat';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { drDuCritiqueDeNavire } from '../../engine/shipCritical';
import { combatConditionCtx } from './flowEval';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FreeAttackFreeze, FrappesDeManoeuvre, BladeTrapFreeze, OpposedFreeze, OpposedRowFreeze } from '../pendings/gels';
import type { BatchParticipant, CascadeStep, CascadeSecondRead, CascadeRoll } from '../pendings/cascade';
import { battleRng } from '../battleRng';
import { ancreDeLaCascade } from '../sequenceOuverte';
import { resoudreOppositionDeCascade, secondReadOf, stepOpposedFreeze, issueEntiere } from '../jetDeLEtape';
import type { Jeu } from '../etat';
import { candidatsDuTest, groupeDUnSeul } from '../jetDeGroupe';
import { rollStep, type BandLigne } from '../jetMonte';
import { bandStep } from '../bandes';
import { monoStep, type MonoSpec } from '../rollSeam';
import { designeGaranti, malusDeLaLigne, rollLine, type RollLineParts, type RollLineSpec } from '../ligneDeJet';
import { faitsDuLieu } from '../faitsDuLieu';
import { type BuiltCascadeStep } from '../stepBrand';
import { rencontreEngagee } from '../monde/combatants';
import { vehiculeDeBord } from '../monde/shipPostes';
import { ligneParSeuil } from '../../engine/reglesChiffrees';
import { valeurAuDR } from '../../engine/formule';
import { t } from '../../i18n';
import { campDuJet, type EntreeDuJournal, type SujetDuCamp } from '../../engine/journal';
import { COND } from '../../engine/etatsNommes';
import { lignesDuLieuAuRecit } from '../../engine/recitAuLieu';
import { rollDice } from '../../engine/dice';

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
export const conditionsDuFlow = (ctx: ExecCtx, catalogue: Catalogue): ConditionCtx => {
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

/** IDENTITÉ d'une étape `testDeclenche` — SOURCE UNIQUE des deux fabriques. La SITUATION entre dans
 *  l'id quand elle diffère de la Compétence lancée : une branche peut APPENDRE à la même cascade un
 *  second Test de la MÊME Compétence sur le MÊME acteur (Surprise → Vigilance, deux Tests de
 *  Perception, LDB 13 l.67), et deux étapes homonymes rendraient la seconde inatteignable
 *  (`jetLancer('cascade', id)` retrouve la première, déjà résolue). */
export function triggeredTestStepId(c: Combatant, label: string | undefined, skillLabel: string): string {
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
export function sujetDuTestDeclenche(teste: TestDesigne, ft: FlowTest, difficulte: Difficulty, source: EffectSource | undefined): SujetDuCamp {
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
  return bonus.length ? { surLeDR: bonus.map(({ label = t('roll.bonusDeDR'), dr }) => ({ label, famille: 'jet', dr, ref: ft.stake && regleDeLEnjeu(ft.stake, cat) })) } : {};
}

/** Ce que le lieu où se tient `c` ajoute à son Test `ft` (`lignesDuLieuAuRecit`). EDO 21 l.25 */
export const lieuDuJeteur = (ft: FlowTest, c: Combatant, cc: ConditionCtx, cat: Catalogue): LigneDeDR[] =>
  (cc.monde && (ft.skill || ft.characteristic) ? lignesDuLieuAuRecit(c, designeGaranti(ft, c.id), cc.monde.magieDuLieu(c), cat) : []);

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

/** Le Test que lit la ligne de son jeteur : son sujet `sujet`, et ce que le nœud `test` dit de sa situation (sens, modificateurs,
 *  groupes, Statut, monde), face à `adversaire`. LDB 12 l.137 */
export const testEnSituation = (test: FlowTest, sujet: ReturnType<typeof resoudreFlowTest>['sujet'], { monde }: ConditionCtx, adversaire: Combatant | undefined) => ({
  ...sujet, sense: test.sense, modificateurs: test.modificateurs, vsGroups: test.vsGroups, vsStatus: test.vsStatus ?? sujet.vsStatus, etat: test.etat, monde, adversaire,
});

/** Ce que le jeteur `c` d'un Test déclenché `ft` apporte à son jet, hors Avantage : le bonus de DR du Test (`surLeDRDuJeteur`) et celui du lieu (`lieuDuJeteur`) ;
 *  au Test d'Exposition, son équipement (`exposureCoatMods`, `drDExposition`) ; à celui de conduite, son véhicule (`drDeLaConduite`).
 *  LDB 18 l.332 ; LDB 65 l.44 ; MDG 76 l.45 ; SWC 06 l.79 */
export function lignesDuJeteur(ft: FlowTest, c: Combatant, cc: ConditionCtx, cat: Catalogue, battle: Pick<BattleState, 'combatants'> | null = null): { surLaCible: ModLine[]; surLeDR: LigneDeDR[] } {
  const volet = voletDuContexte(ft.contexte);
  return {
    surLaCible: volet ? exposureCoatMods(c, volet, cat) : [],
    surLeDR: [...(surLeDRDuJeteur(ft, cc, cat).surLeDR ?? []), ...lieuDuJeteur(ft, c, cc, cat), ...(volet ? drDExposition(c, volet, cat) : []), ...drDeLaConduite(ft, c, battle, cat)],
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
export const dansSonContexte = <T extends FlowTest>(ft: T, echec: Flow): T => {
  if ((ft.contexte && ft.contexte !== 'etat') || ft.jeteur) return ft;
  const ops = spellOps(echec, 'target');
  if (ops.some((op) => op.op === 'condition' && op.id.id === COND.brise)) return { ...ft, contexte: 'etatBrise' };
  return !ft.contexte && ops.some((op) => op.op === 'push') ? { ...ft, contexte: 'tenirSaPlace' } : ft;
};

/** Les lignes de jeteur de `c` (`lignesDuJeteur`) et son Avantage à un Test de combat non opposé (`elanDuTestDeCombat`), à son
 *  Test `ft` jeté sans ligne, hors de ce que tout Test lit de lui (`lignesDuTesteur`) : leur part à la cible et au DR.
 *  CRB 024 l.58-63 ; LDB 14 l.213 */
export function apportsAuJetBrut(c: Combatant, ft: FlowTest, cc: ConditionCtx, cat: Catalogue, battle: Pick<BattleState, 'combatants'> | null = null): { value: number; dr: number; surLeDR: LigneDeDR[] } {
  const { surLaCible, surLeDR } = lignesDuJeteur(ft, c, cc, cat, battle);
  const lignes = [...(ft.opposed ? [] : elanDuTestDeCombat(c, ft, cat)), ...surLaCible];
  return { value: lignes.reduce((s, l) => s + l.value, 0), dr: sommeDesModificateursDR(surLeDR), surLeDR };
}

/** Le jet `t` sans fenêtre, aux dés que son d100 fait lancer à ses lignes `surLeDR` (`LigneDeDR.auDe`). EDO 21 l.25 */
export function jetAuxDesDeSesLignes(t: TestResult, surLeDR: readonly LigneDeDR[]): TestResult {
  const dr = drAuDe(t, avecLesDesTombes(surLeDR, t.roll, (de) => rollDice(de, battleRng())));
  return dr ? bumpSL(t, dr) : t;
}
/** Les Conditions des lignes « Tests » de Talent (`conditionsTenues`), exigées de qui monte une ligne déclenchée. CRB 021 l.340 */
export type WhenHolds = NonNullable<RollLineSpec['whenHolds']>;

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
export function jetDeLAuteurOppose({ jetDeLAuteur: jet }: Pick<OpsCtx, 'jetDeLAuteur'>, test: CeQueTeste | undefined): OpsCtx['jetDeLAuteur'] {
  const memeTest = test?.skill ? refCouvre(test.skill, jet?.teste.skill ?? {}) : !!test?.characteristic && jet?.teste.characteristic === test.characteristic;
  return memeTest ? jet : undefined;
}

/** Le jet gardé de l'auteur que relaie la branche du Test opposé `o` : l'issue de l'opposition, à son DR net. SWC 05 l.125-135 */
export const jetAuDRNet = (o: OpposedResult, { teste }: Pick<NonNullable<OpsCtx['jetDeLAuteur']>, 'teste'>): Pick<OpsCtx, 'jetDeLAuteur'> =>
  ({ jetDeLAuteur: { ...o.attacker, ...issueAgregee(o.attacker.sl - o.defender.sl, o.winner === 'attaquant'), teste } });

/** Les lignes de DR que le jet gardé de `auteur` gagne à l'opposition `opp` (`drBonusDeLAttaquant`) : celles du choc des Améliorations du
 *  véhicule où il tient une station. SWC 05 l.83, l.125 */
export function lignesDuJetGarde(opp: NonNullable<FlowTest['opposed']>, auteur: Combatant, battle: Pick<BattleState, 'combatants'> | null, cat: Catalogue): LigneDeDR[] {
  const coque = opp.drBonusDeLAttaquant === 'choc' && battle && opp.value === undefined ? vehiculeDeBord(battle.combatants, auteur, cat) : undefined;
  return coque ? hullNavalTraits(coque, cat).flatMap(({ id }) => {
    const trait = entreeDe('navalTraits', id, cat);
    return trait?.choc?.drDuConducteur ? [{ label: dataLabel(trait.label), famille: 'circonstance' as const, dr: trait.choc.drDuConducteur, ref: { category: 'navalTraits' as const, id } }] : [];
  }) : [];
}

/** Celui qui jette sans fenêtre le Test `ft` de `c`, le plus sûr de lui et des `autres`. VDM 39 l.162 ; MDG 21 l.39 */
export const lePlusSur = (c: Combatant, ft: FlowTest, cc: ConditionCtx, whenHolds: WhenHolds, battle: BattleState | null, cat: Catalogue, autres: readonly Combatant[]): Combatant => {
  const { groupe, test, ligne } = jetAuxVoies(c, ft, cc, whenHolds, battle, cat, autres);
  return candidatsDuTest(groupe, test, { ...ligne, difficulty: test[0].difficulty }, cat)?.acteur ?? c;
};

/** Le Test `ft` de `c` réduit à la voie que la porte lui présélectionne : celle d'un jet sans fenêtre. LDB 12 l.195 */
export function surLaVoieRetenue(c: Combatant, ft: TestAEnjeu, cc: ConditionCtx, whenHolds: WhenHolds, battle: BattleState | null, cat: Catalogue): TestAEnjeu {
  if (!ft.ou) return ft;
  const { groupe, test: voies, ligne } = jetAuxVoies(c, ft, cc, whenHolds, battle, cat);
  const propose = garanti(candidatsDuTest(groupe, voies, { ...ligne, difficulty: voies[0].difficulty }, cat), c.id, 'jeteur du Test à voies').propose;
  const cle = cleDuTeste(garanti(propose.teste, c.id, 'voie retenue'));
  const { test } = garanti(voies.find((v) => cleDuTeste(designeGaranti(v.test, ft.label ?? c.id)) === cle), cle, 'voie du Test');
  return { ...test, stake: ft.stake, ou: undefined };
}

/** SOURCE UNIQUE du squelette d'étape `testDeclenche` d'un Test SIMPLE (non opposé) : ligne montée par
 *  le MONTEUR CANONIQUE (`jetMonte.rollStep`, canal `combat`/`test`) — `base` = Niveau de Compétence NU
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
    : { rollLabel: skillLabel, actor: c, ligne: { test: testEnSituation(ft, decision.sujet, cc, undefined), whenHolds, combat: { kind: 'test' as const }, ...auJet, surLaCible: [...elanDuTestDeCombat(c, decision.sujet, cat), ...auJet.surLaCible] } };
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
export function surLeDRDeLAttaquant(opp: NonNullable<FlowTest['opposed']>, attaquant: Combatant, oc: ContexteDOps, cat: Catalogue): LigneDeDR[] {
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
 * CANONIQUE (`jetMonte.rollStep`) HORS canal combat, comme la voie MONO opposée : la valeur testée est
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
    const cc = combatConditionCtx(c, { caster: attacker, catalogue: cat }, lieu);
    const decision = resoudreFlowTest(ft, { cc, sujet: c, catalogue: cat });
    declaree = decision.declaree;
    if (!decision.joue) continue;
    const { difficulty } = decision;
    participants.push({
      id: c.id, interactive: true, result: null, difficulty,
      ...rollStep({ actor: c, test: testEnSituation(ft, decision.sujet, cc, attacker), difficulty, whenHolds, ...incomingTestLines(attacker, decision.sujet, milieu, cat) }, cat),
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
 * le MONTEUR CANONIQUE (`jetMonte.rollStep`, canal `combat`/`test`), exactement comme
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
      ...rollStep({ actor: c, test: testEnSituation(ft, decision.sujet, cc, undefined), difficulty, whenHolds, combat: { kind: 'test' }, ...auJet, surLaCible: [...elanDuTestDeCombat(c, decision.sujet, cat), ...auJet.surLaCible] }, cat),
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
