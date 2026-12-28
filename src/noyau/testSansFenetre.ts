import type { Combatant, Difficulty } from '../engine/types';
import type { Get, Set as SetFn } from './flowTypes';
import { contexteDesEtats, rawCombatTestBase, type TestDesigne } from '../engine/skills';
import { combatTestPenalty } from '../engine/conditions';
import { avecLeContexteDEtat, contreLIncantation } from '../engine/flowCore';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import type { OpsCtx } from '../engine/ops';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import type { EntreeDuJournal } from '../engine/journal';
import {
  d100,
  type RNG,
  rollDice,
  type DiceSpec,
} from '../engine/dice';
import { getTestPolicy } from '../engine/testPolicy';
import {
  resolveOpposed,
  rollTest,
  type CeQueTeste,
  type JetDeTest,
  type OpposedResult,
  type TestResult,
  jeterLeCombine,
  jeterLeTest,
  type Cible,
  type Jeteur,
  type Verdict,
  jeterLeD100,
  contexteDuJet,
} from '../engine/tests';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { issueDeTest } from '../engine/issueDeTest';
import { garanti } from '../lib/garanti';
import { battleRng } from './battleRng';
import { catalogueDu } from '../engine/catalogueDu';
import { refusePorte, surfaceDuJet, surfaceOf } from './rollSeam';
import { jouerLIssueDuTest } from './triggeredEffects';
import { apportsAuJetBrut, applyTriggeredTestBranch, brancheDuWalkerDeCombat, entreeDuTestDeclenche } from './combat/triggeredTest';
import { combatConditionCtx, runPureFlowLines } from './combat/flowEval';
import { designeGaranti } from './ligneDeJet';
import { faitsDuLieu } from './faitsDuLieu';

/** La réaction de `defenseur` contre le jet figé `aT` : `denouer` joue ce que l'opposition décide, puis
 *  l'issue de la réaction se joue, une égalité n'en ayant pas. Rend les entrées, dans cet ordre. LDB 12 l.160 */
export function reagirSansFenetre(
  get: Get, set: SetFn, defenseur: Combatant, { teste, valeur, base }: { teste: TestDesigne; valeur: number; base: number }, aT: TestResult, rng: RNG,
  denouer: (jet: TestResult, opposition: OpposedResult) => EntreeDuJournal[],
): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const porte: JetDeTest = { porteur: defenseur.id, teste };
  const jet = { ...rollTest(porte, valeur, 'intermediaire', rng, 0, getTestPolicy(cat), cat), base };
  const opposition = resolveOpposed(aT, jet);
  const entrees = denouer(jet, opposition);
  if (opposition.winner === 'egalite') return entrees;
  return [...entrees, ...jouerLIssueDuTest(get, defenseur.id, { issue: issueDeTest(jet, { gagne: opposition.winner === 'defenseur', net: jet.sl }, cat), de: jet.roll, jet: porte, set })];
}

/** Le nœud `test` RACINE du Flow d'un effet déclenché que personne ne tient : `c` le subit, sa branche a `porteur` pour auteur. Un
 *  porteur surfacé est refusé (`refusePorte`) ; un `test` enfoui, aussi : il exige un routeur (`routeTriggeredTest`). #5676 */
export function resolveInlineFlowTest(c: Combatant, porteur: Combatant, flow: Flow, ctx: OpsCtx, get: Get, set?: SetFn): EntreeDuJournal[] {
  if (flow.kind !== 'test') throw new Error('resolveInlineFlowTest: nœud non-`test` (un test enfoui exige un routeur cadence-aware).');
  const ft = contreLIncantation(avecLeContexteDEtat(flow, catalogueDu(ctx)).test, ctx);
  const cat = catalogueDu(ctx);
  const cc = combatConditionCtx(c, ctx, faitsDuLieu(get));
  const decision = resoudreFlowTest(ft, { cc, sujet: c, catalogue: cat });
  if (!decision.joue) return [];
  const base = rawCombatTestBase(c, ft, undefined, cat);
  const { difficulty } = decision;
  const skillLabel = testSkillLabel(ft, cat) ?? 'Test';
  const teste = designeGaranti(ft, skillLabel);
  const apports = apportsAuJetBrut(c, ft, difficulty, cc, cat, get().battle);
  if (surfaceDuJet(get, c.id)) refusePorte(`jet silencieux d'un acteur piloté (« ${c.label} ») — router par openRoll/flow.`);
  const jet: JetDeTest = { porteur: c.id, teste, ...contexteDuJet(ft) };
  const peche = c.sinPoints ?? 0; // LDB 40 l.36, l.46
  const malus = combatTestPenalty(c, { ...contexteDesEtats(c, ft, undefined, cat), skill: ft.skill?.id }, cat) + apports.value;
  const res = rollTest(jet, base, difficulty, battleRng(), malus, undefined, catalogueDu(get()), [], apports.dr);
  // LDB 12 l.92-94
  const issue = issueDeTest(res, { requis: ft.drRequis ?? 0 }, cat);
  const branch = issue.reussi ? flow.reussite : flow.echec;
  const suites = set && brancheDuWalkerDeCombat(branch)
    ? applyTriggeredTestBranch(c, issue, { onSuccess: flow.reussite, onFail: flow.echec }, { get, set, opsCtx: { ...ctx, caster: porteur } })
    : runPureFlowLines(c, porteur, branch, { ...ctx, caster: porteur, issue }, faitsDuLieu(get));
  return [entreeDuTestDeclenche(c, teste, ft, difficulty, res, ctx.source), ...suites,
    ...jouerLIssueDuTest(get, c, { issue: issueDeTest(res, { gagne: res.success, net: res.sl }, catalogueDu(get())), de: res.roll, jet, peche, set, enLigne: true, tue: ctx.issueTue })];
}

/** Ce que jette le combattant `id`, que nul siège ne tient : un porteur surfacé jette dans sa fenêtre (`refusePorte`). */
export const deDuJeteur = (get: Get, id: string): Jeteur => (jet, cible) => {
  if (surfaceOf(get, id)) refusePorte(`dé silencieux d'un acteur piloté (« ${id} ») — router par openRoll/flow.`);
  return jeterLeD100(jet, cible, battleRng(), get().catalogue);
};

/** Le jet d'un Test sans porteur, l'entrave ou l'objet qui veille : personne n'en joue l'issue. */
export const jetSansPorteur = (get: Get, teste: CeQueTeste, value: number, difficulty: Difficulty, rng: RNG): TestResult =>
  rollTest({ porteur: null, teste }, value, difficulty, rng, 0, undefined, catalogueDu(get()));

/** Un Test tiré en secret : ce qui se jette, contre quoi, et la valeur nue de son jeteur. */
export interface TestSecret { jet: JetDeTest; cible: Cible; base: number }

/** Le Test SECRET (`FlowTest.secret`), que la règle tire à l'insu des joueurs, son jeteur piloté ou non : aucune surface, aucune
 *  influence, aucun événement de Test, et l'appelant n'apprend que s'il est réussi au DR `requis`. LDB 23 l.118 ; CRB 048 l.90 */
export function tirerEnSecret(jet: JetDeTest, cible: Cible, requis: number, cat: Catalogue): Verdict {
  return issueDeTest(jetEnSecret(jet, cible, cat), { requis }, cat).reussi;
}

/** Le Test combiné SECRET : un seul dé, lu contre les deux Tests `lus`, réussi s'il passe les deux ; `sl`, le DR de sa moins bonne lecture. LDB 12 l.202-208 */
export function tirerLeCombineEnSecret([a, b]: readonly [TestSecret, TestSecret], cat: Catalogue): { reussi: boolean; sl: number } {
  const lu = jeterLeCombine(a.jet, b.jet, d100(battleRng()), a.cible, b.cible, undefined, cat);
  const second = garanti(lu.secondeLecture, b.jet.porteur ?? '', 'seconde lecture du jet');
  return { reussi: lu.success && second.success, sl: Math.min(lu.sl, second.sl) };
}

/** Le dé d'un Test tiré à l'insu des joueurs (`tirerEnSecret`), pour qui l'oppose. */
export const jetEnSecret = (jet: JetDeTest, cible: Cible, cat: Catalogue): TestResult => jeterLeTest(jet, cible, battleRng(), undefined, undefined, cat);

/** Le jet `actif` l'emporte-t-il sur le jet `passif`, à l'insu des joueurs ; sous le départage du catalogue `cat`. LDB 12 l.160 ; CRB 024 l.81-83 */
export const opposerEnSecret = (actif: TestResult, passif: TestResult, cat: Catalogue): boolean => resolveOpposed(actif, passif, getTestPolicy(cat)).winner === 'attaquant';

/** Le Test opposé SECRET de `a` contre `b` (`opposerEnSecret`) : vrai si `a` l'emporte. LDB 12 l.160 */
export function lEmporteEnSecret(a: TestSecret, b: TestSecret, cat: Catalogue): boolean {
  const jete = ({ jet, cible, base }: TestSecret): TestResult => ({ ...jetEnSecret(jet, cible, cat), base });
  return opposerEnSecret(jete(a), jete(b), cat);
}

/** Le tirage d'un dé du monde que nul ne regarde tomber : le compte d'une jauge à la clôture du tour. */
export const deSansFenetre = (de: DiceSpec, rng: RNG): number => rollDice(de, rng);
