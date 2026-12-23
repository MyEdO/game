import type { Combatant, Difficulty } from '../engine/types';
import type { Get, Set as SetFn } from './flowTypes';
import type { TestDesigne } from '../engine/skills';
import type { EntreeDuJournal, IssueSansFenetre } from '../engine/journal';
import type { RNG } from '../engine/dice';
import { getTestPolicy, type TestPolicy } from '../engine/testPolicy';
import { resolveOpposed, rollTest, type CeQueTeste, type JetDeTest, type OpposedResult, type TestResult } from '../engine/tests';
import { catalogueDu } from '../engine/catalogueDu';
import { battleRng } from './battleRng';
import { surfaceOf } from './rollSeam';
import { jouerLIssueDuTest } from './triggeredEffects';

/** L'issue des Tests que le jeu de `get` résout sans fenêtre (`jouerLIssueDuTest`). */
export const issueSansFenetre = (get: Get): IssueSansFenetre => (porteur, teste, jet) =>
  jouerLIssueDuTest(get, porteur, { reussi: jet.success, sl: jet.sl, jet: { porteur: porteur.id, teste }, rng: battleRng() });

/**
 * PORTE DE REPLI SANS-PILOTE (#918 phase 2a), jumelle d'`openRoll` : quand AUCUN siège humain ne tient l'acteur, il n'y a
 * rien à surfacer, le Test se roule ; `denouer` joue sa conséquence, puis son issue se joue. Rend les entrées, dans cet ordre.
 *
 * Prédicat : `surfaceOf` — LA définition de surface, la MÊME que `surfaceDeLEtape` (surface M), donc
 * SEAT-AGNOSTIQUE (le héros d'un AUTRE siège a un pilote : son jet n'a rien à faire ici) et
 * CADENCE-AWARE (en Rapide/Auto les jets se lancent sans influence, ce repli est alors la voie
 * normale d'un héros).
 *
 * DEV : la violation THROW (le jet silencieux se voit au premier passage) ; en PROD elle se journalise
 * en `console.error` et le jet est rendu quand même — jamais casser une partie en cours.
 *
 * `teste` : ce que le Test teste, dont `actor` est le porteur (#4848) ; `value`/`difficulty`/`rng`/`modifier` : la
 * forme de `rollTest` (`engine/tests.ts`), passés tels quels.
 */
export function rollSansPilote(
  get: Get, actor: Combatant, teste: CeQueTeste, value: number, difficulty: Difficulty, rng: RNG, denouer: (jet: TestResult) => EntreeDuJournal[],
  modifier = 0, policy?: TestPolicy,
): EntreeDuJournal[] {
  if (surfaceOf(get, actor.id)) {
    const msg = `[seam] jet silencieux d'un acteur piloté (« ${actor.label} ») — router par openRoll/flow.`;
    console.error(msg);
    if (import.meta.env?.DEV) throw new Error(msg);
  }
  const jet = rollTest({ porteur: actor.id, teste }, value, difficulty, rng, modifier, policy, catalogueDu(get()));
  const entrees = denouer(jet);
  return [...entrees, ...issueSansFenetre(get)(actor, teste, jet)];
}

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
  return [...entrees, ...jouerLIssueDuTest(get, defenseur.id, { reussi: opposition.winner === 'defenseur', sl: jet.sl, jet: porte, rng, set })];
}

/** Le jet d'un Test sans porteur, l'entrave ou l'objet qui veille : personne n'en joue l'issue. */
export const jetSansPorteur = (get: Get, teste: CeQueTeste, value: number, difficulty: Difficulty, rng: RNG): TestResult =>
  rollTest({ porteur: null, teste }, value, difficulty, rng, 0, undefined, catalogueDu(get()));
