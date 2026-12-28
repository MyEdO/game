import type { Combatant, Difficulty } from '../engine/types';
import type { Get, Set as SetFn } from './flowTypes';
import type { porteeDuSujet, TestDesigne } from '../engine/skills';
import { cibleDuTesteur, type EtatTestCtx } from '../engine/conditions';
import type { EntreeDuJournal } from '../engine/journal';
import {
  d100,
  type RNG,
  rollDice,
  type DiceSpec,
} from '../engine/dice';
import { getTestPolicy } from '../engine/testPolicy';
import {
  contexteDuJet,
  resolveOpposed,
  rollTest,
  cibleDuTest,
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
} from '../engine/tests';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { issueDeTest } from '../engine/issueDeTest';
import { garanti } from '../lib/garanti';
import { battleRng } from './battleRng';
import { catalogueDu } from '../engine/catalogueDu';
import { refusePorte, surfaceDuJet, surfaceOf } from './rollSeam';
import { jouerLIssueDuTest } from './triggeredEffects';

/**
 * PORTE DE REPLI SANS-PILOTE (#918 phase 2a), jumelle d'`openRoll` : quand AUCUN siège humain ne tient l'acteur, il n'y a
 * rien à surfacer, le Test se roule ; `denouer` joue sa conséquence, puis son issue se joue. Rend les entrées, dans cet ordre.
 *
 * Prédicat : `surfaceDuJet` — LA définition de surface, la MÊME que `surfaceDeLEtape` (surface M), donc
 * SEAT-AGNOSTIQUE (le héros d'un AUTRE siège a un pilote : son jet n'a rien à faire ici) et
 * CADENCE-AWARE (en Rapide/Auto les jets se lancent sans influence, ce repli est alors la voie
 * normale d'un héros).
 *
 * Un acteur surfacé est refusé par `refusePorte` ; en PROD le jet est rendu quand même.
 *
 * `teste` : ce que le Test teste, dont `actor` est le porteur (#4848) ; `value`/`difficulty`/`rng` : la forme de `rollTest`
 * (`engine/tests.ts`) ; `modifier`/`dr` de `sur` : ce que l'appelant ajoute à ce que la porte lit du porteur
 * (`cibleDuTesteur`) ; son `set` et son `tue` vont à l'issue (`jouerLIssueDuTest`) ; le reste de `sur` : la portée du Test
 * (`porteeDuSujet`) et le contexte du jet (`contexteDuJet`).
 */
export function rollSansPilote(
  get: Get, actor: Combatant, teste: CeQueTeste, value: number, difficulty: Difficulty, rng: RNG, denouer: (jet: TestResult) => EntreeDuJournal[],
  sur: { modifier?: number; dr?: number; set?: SetFn; tue?: boolean } & ReturnType<typeof contexteDuJet> & Parameters<typeof porteeDuSujet>[0] & Pick<EtatTestCtx, 'sense'> = {},
): EntreeDuJournal[] {
  if (surfaceDuJet(get, actor.id)) refusePorte(`jet silencieux d'un acteur piloté (« ${actor.label} ») — router par openRoll/flow.`);
  const porte: JetDeTest = { porteur: actor.id, teste, ...contexteDuJet(sur) };
  const peche = actor.sinPoints ?? 0; // LDB 40 l.36, l.46
  const cat = catalogueDu(get());
  const jet = jeterLeTest(porte, 'puissance' in teste ? cibleDuTest(value, difficulty, sur.modifier, getTestPolicy(cat), sur.dr)
    : cibleDuTesteur(actor, { ...sur, ...teste }, difficulty, cat, { valeur: value, points: sur.modifier, dr: sur.dr }), rng, undefined, undefined, cat);
  const entrees = denouer(jet);
  return [...entrees, ...jouerLIssueDuTest(get, actor, { issue: issueDeTest(jet, { gagne: jet.success, net: jet.sl }, cat), de: jet.roll, jet: porte, peche, set: sur.set, enLigne: true, tue: sur.tue })];
}

/** La réaction de `defenseur` contre le jet figé `aT` : `denouer` joue ce que l'opposition décide, puis
 *  l'issue de la réaction se joue, une égalité n'en ayant pas. Rend les entrées, dans cet ordre. LDB 12 l.160 */
export function reagirSansFenetre(
  get: Get, set: SetFn, defenseur: Combatant, { teste, valeur, base }: { teste: TestDesigne; valeur: number; base: number }, aT: TestResult, rng: RNG,
  denouer: (jet: TestResult, opposition: OpposedResult) => EntreeDuJournal[],
): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const porte: JetDeTest = { porteur: defenseur.id, teste, enDefense: true }; // CRB 036 l.175
  const jet = jeterLeTest(porte, cibleDuTesteur(defenseur, teste, 'intermediaire', cat, { valeur }), rng, base, undefined, cat);
  const opposition = resolveOpposed(aT, jet);
  const entrees = denouer(jet, opposition);
  if (opposition.winner === 'egalite') return entrees;
  return [...entrees, ...jouerLIssueDuTest(get, defenseur.id, { issue: issueDeTest(jet, { gagne: opposition.winner === 'defenseur', net: jet.sl }, cat), de: jet.roll, jet: porte, set })];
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
