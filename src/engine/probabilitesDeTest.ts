/** Les chances d'un Test avant le jet : ses modulations, sa probabilité, son seuil. */
import { type TestPolicy, getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import {
  auDRRequis,
  type Cible,
  cibleDe,
  clampTarget,
  evaluateTest,
  fabriquerCible,
  issueAuCoeur5e,
  type LectureDuPorteur,
  moduleParLeSolde,
  rangDeLIssue,
  reussiteForcee,
  soldeDesSources,
  type TestResult,
} from './tests';

/** Ce qu'un jet neuf reçoit de son porteur, hors de sa cible : le solde net de ses sources d'Avantage et de Désavantage,
 *  ses modificateurs de DR, ceux d'une seule réussite, ceux que change son dé, et le Test jeté deux fois. CRB 024 l.50-54 ; LDB 10 l.19 ; VDM 45 l.187 */
export interface ModulationDuJet extends Readonly<Pick<ReturnType<LectureDuPorteur>, 'deuxJets'>> { readonly solde: number; readonly dr: number; readonly reussite?: number; readonly office?: number; readonly auDe?: (roll: number) => number }

/** L'issue du dé `roll` contre `cible`, modulé comme `jeterLeDe` le module (`moduleParLeSolde`), sans porteur ni
 *  observateur : l'atome des probabilités et des espérances. CRB 024 l.50-63 */
export function issueModulee(
  roll: number, cible: Cible, modulation: ModulationDuJet, base: number | undefined, policy: TestPolicy, cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const { dr, reussite = 0, office, auDe } = modulation;
  if (office !== undefined) return reussiteForcee({ porteur: null, teste: { puissance: true } }, 1, fabriquerCible({ ...cible, reussite: cible.reussite + dr + reussite }), { impose: office }, base, policy, cat);
  const m = moduleParLeSolde(roll, cible, modulation.solde, policy, cat);
  return evaluateTest(m.roll, fabriquerCible({ ...cible, dr: cible.dr + m.dr + dr + (auDe?.(m.roll) ?? 0), reussite: cible.reussite + reussite }), base, policy, cat);
}

/** Le nombre de paires de dés, sur dix mille, qui gardent chacun des cent dés d'un Test contre `cible` : cent chacun, ou,
 *  jeté deux fois (`jeterLeD100`), celles où il est le meilleur. LDB 12 l.28 ; VDM 45 l.187 */
function pairesDesCentDes(cible: Cible, deuxJets: ModulationDuJet['deuxJets'], policy: TestPolicy, cat: Catalogue): number[] {
  const des = Array.from({ length: 100 }, (_, i) => i + 1);
  if (!deuxJets) return des.map(() => 100);
  const rangs = des.map((r) => rangDeLIssue(evaluateTest(r, cible, undefined, policy, cat)));
  return rangs.map((rang) => rangs.reduce((n, x) => n + (x >= rang ? 1 : 0) + (x > rang ? 1 : 0), 0));
}

/** La probabilité de réussir un Test de cible `cible` (avant bornage) au DR exigé `requis` (`auDRRequis`) : la part des
 *  cent jets que `evaluateTest` réussit, bandes automatiques comprises (LDB 12 l.28), chacun modulé (`issueModulee`) par
 *  la modulation reçue, ou par les seules sources de la cible, et pesé par le nombre de paires qui le gardent quand le
 *  Test se jette deux fois (`jeterLeD100`). CRB 024 l.50-54 ; VDM 45 l.187 */
export function probabiliteDeReussite(
  cible: Cible, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  { solde = soldeDesSources(cible.sources), dr = 0, deuxJets, office, auDe }: Partial<ModulationDuJet> = {}, requis = 0,
): number {
  const p = policy ?? getTestPolicy(cat);
  return pairesDesCentDes(cible, deuxJets, p, cat)
    .reduce((somme, paires, i) => (auDRRequis(issueModulee(i + 1, cible, { solde, dr, office, auDe }, undefined, p, cat), requis) ? somme + paires : somme), 0) / 10000;
}

/** Une issue qu'un jet peut rendre, et le nombre de paires de dés, sur dix mille, qui la rendent. */
export interface IssuePesee { readonly jet: TestResult; readonly paires: number }

const memoDesIssues = memoParIdentite((_cat: Catalogue) => new Map<string, readonly IssuePesee[]>());

/** Les issues des cent dés contre `cible` à la valeur nue `base`, chacun modulé (`issueModulee`) et pesé comme
 *  `probabiliteDeReussite`, comptées une fois par jet. CRB 024 l.50-63 ; VDM 45 l.187 */
export function issuesPesees(cible: Cible, modulation: Omit<ModulationDuJet, 'auDe'>, base: number | undefined, cat: Catalogue): readonly IssuePesee[] {
  const policy = getTestPolicy(cat);
  const memo = memoDesIssues(cat);
  const cle = JSON.stringify([cible, modulation, base, policy]);
  const issues = memo.get(cle) ?? pairesDesCentDes(cible, modulation.deuxJets, policy, cat).map((paires, i) => ({ jet: issueModulee(i + 1, cible, modulation, base, policy, cat), paires }));
  memo.set(cle, issues);
  return issues;
}

/** Les issues du jet posé `t` rejeté sur sa cible (`cibleDe`), ce que son porteur y avait mis compris. LDB 12 l.40 */
export const issuesDuRejet = (t: TestResult, cat: Catalogue): readonly IssuePesee[] =>
  issuesPesees(cibleDe(t), { solde: t.soldeDAvantage ?? 0, dr: t.drDeSequelle ?? 0, reussite: t.drDeReussite ?? 0, ...(t.deEcarte === undefined ? {} : { deuxJets: true as const }) }, t.base, cat);

/** L'issue du jet posé `jet`, seule à pouvoir tomber. */
export const issueTombee = (jet: TestResult): readonly IssuePesee[] => [{ jet, paires: 10000 }];

/** Les `issues` d'un même jet, celles qu'un Test opposé ne distingue pas comptées ensemble. LDB 12 l.160 ; CRB 024 l.81-83 */
export function issuesDistinctes<T extends IssuePesee>(issues: readonly T[]): readonly T[] {
  const parIssue = new Map<string, T>();
  for (const issue of issues) {
    const { jet, paires } = issue;
    const cle = [jet.sl, jet.success, jet.forcee, jet.echecImpose, jet.sansDe, jet.dOffice].join('|');
    parIssue.set(cle, { ...issue, paires: paires + (parIssue.get(cle)?.paires ?? 0) });
  }
  return [...parIssue.values()];
}

/** La part (0 à 1) des dés de `a` et de `b` dont `juge` retient la paire. */
export const partDesPaires = <A extends { readonly paires: number }, B extends { readonly paires: number }>(a: readonly A[], b: readonly B[], juge: (a: A, b: B) => boolean): number =>
  a.reduce((n, x) => n + x.paires * b.reduce((k, y) => k + (juge(x, y) ? y.paires : 0), 0), 0) / 1e8;

/** Le DR moyen des cent dés contre `cible`, chacun modulé (`issueModulee`) et pesé comme `probabiliteDeReussite` : ce que
 *  vaut un Test opposé, que le DR décide. LDB 12 l.160 ; CRB 024 l.50-63 */
export function drMoyen(cible: Cible, modulation: ModulationDuJet, cat: Catalogue): number {
  const policy = getTestPolicy(cat);
  return pairesDesCentDes(cible, modulation.deuxJets, policy, cat).reduce((somme, paires, i) => somme + paires * issueModulee(i + 1, cible, modulation, undefined, policy, cat).sl, 0) / 10000;
}

/** Le jet de chacun des cent dés contre `cible`. LDB 12 l.28 */
export function jetsDesCentDes(cible: Cible, cat: Catalogue = catalogueDuProcessus()): TestResult[] {
  const policy = getTestPolicy(cat);
  return Array.from({ length: 100 }, (_, i) => evaluateTest(i + 1, cible, undefined, policy, cat));
}

/** Le DR de chacun des cent dés contre `cible` (avant bornage). LDB 12 l.28 */
export const drDesCentDes = (cible: Cible, cat: Catalogue = catalogueDuProcessus()): number[] => jetsDesCentDes(cible, cat).map(({ sl }) => sl);

/** Le plus haut dé qui réussit contre la cible mesurée `m` : sa valeur bornée, ou, au cœur où le DR final fait le verdict,
 *  celui que ses modificateurs de DR permettent encore. CRB 024 l.24-27, l.58-63, l.91-93 */
export function seuilDeReussite(m: { target: number; drComptes?: number }, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const p = policy ?? getTestPolicy(cat);
  if (p.verdict !== 'dr' || !m.drComptes) return m.target;
  const cible = fabriquerCible({ valeur: m.target, dr: m.drComptes, combat: false, sources: [] });
  let r = 100;
  while (r > 1 && !issueAuCoeur5e(r, m.target, cible, p).success) r--;
  return r;
}

/** Le plus haut dé qui réussit contre `cible` (avant bornage), modulé comme `probabiliteDeReussite` (`modulation`). CRB 024 l.50-54 */
export function seuilModule(cible: Cible, modulation: ModulationDuJet, policy: TestPolicy | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (modulation.office !== undefined) return 100;
  const p = policy ?? getTestPolicy(cat);
  const { dr } = moduleParLeSolde(100, cible, modulation.solde, p, cat);
  return seuilDeReussite({ target: clampTarget(cible, p, cat).target, drComptes: cible.dr + dr + modulation.dr }, p, cat);
}
