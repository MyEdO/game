import type { Combatant, Difficulty } from '../engine/types';
import type { Get, Set as SetFn } from './flowTypes';
import type { TestDesigne } from '../engine/skills';
import type { EntreeDuJournal, IssueSansFenetre } from '../engine/journal';
import type { RNG } from '../engine/dice';
import { getTestPolicy, type TestPolicy } from '../engine/testPolicy';
import {
  cibleDe,
  jeterLeTest,
  resolveOpposed,
  rollTest,
  type CeQueTeste,
  type Cible,
  type JetDeTest,
  type OpposedResult,
  type TestResult,
  type Verdict,
} from '../engine/tests';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { issueDeTest } from '../engine/issueDeTest';
import { battleRng } from './battleRng';
import { catalogueDu } from '../engine/catalogueDu';
import { malusDeLaLigne, type RollLineParts } from './ligneDeJet';
import { refusePorte, surfaceOf } from './rollSeam';
import { jouerLIssueDuTest } from './triggeredEffects';

/** L'issue des Tests que le jeu de `get` résout sans fenêtre (`jouerLIssueDuTest`). */
export const issueSansFenetre = (get: Get): IssueSansFenetre => (porteur, teste, jet) =>
  jouerLIssueDuTest(get, porteur, { reussi: jet.success, sl: jet.sl, jet: { porteur: porteur.id, teste } });

/**
 * PORTE DE REPLI SANS-PILOTE (#918 phase 2a), jumelle d'`openRoll` : quand AUCUN siège humain ne tient l'acteur, il n'y a
 * rien à surfacer, le Test se roule ; `denouer` joue sa conséquence, puis son issue se joue. Rend les entrées, dans cet ordre.
 *
 * Prédicat : `surfaceOf` — LA définition de surface, la MÊME que `surfaceDeLEtape` (surface M), donc
 * SEAT-AGNOSTIQUE (le héros d'un AUTRE siège a un pilote : son jet n'a rien à faire ici) et
 * CADENCE-AWARE (en Rapide/Auto les jets se lancent sans influence, ce repli est alors la voie
 * normale d'un héros).
 *
 * Un acteur surfacé est refusé par `refusePorte` ; en PROD le jet est rendu quand même.
 *
 * `teste` : ce que le Test teste, dont `actor` est le porteur (#4848) ; `value`/`difficulty`/`rng`/`modifier` : la
 * forme de `rollTest` (`engine/tests.ts`), passés tels quels.
 */
export function rollSansPilote(
  get: Get, actor: Combatant, teste: CeQueTeste, value: number, difficulty: Difficulty, rng: RNG, denouer: (jet: TestResult) => EntreeDuJournal[],
  modifier = 0, policy?: TestPolicy,
): EntreeDuJournal[] {
  if (surfaceOf(get, actor.id)) refusePorte(`jet silencieux d'un acteur piloté (« ${actor.label} ») — router par openRoll/flow.`);
  const jet = rollTest({ porteur: actor.id, teste }, value, difficulty, rng, modifier, policy, catalogueDu(get()));
  const entrees = denouer(jet);
  return [...entrees, ...issueSansFenetre(get)(actor, teste, jet)];
}

/** Ce qu'une réaction teste, et la ligne montée de son jet, dont la base départage un Test opposé. LDB 12 l.160 */
export interface ReactionALaLigne { teste: TestDesigne; ligne: RollLineParts }

/** La réaction de `defenseur` contre le jet figé `aT` : `denouer` joue ce que l'opposition décide, puis
 *  l'issue de la réaction se joue, une égalité n'en ayant pas. Rend les entrées, dans cet ordre. LDB 12 l.160 */
export function reagirSansFenetre(
  get: Get, set: SetFn, defenseur: Combatant, { teste, ligne }: ReactionALaLigne, aT: TestResult, rng: RNG,
  denouer: (jet: TestResult, opposition: OpposedResult) => EntreeDuJournal[],
): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const malus = malusDeLaLigne(ligne, cat);
  const porte: JetDeTest = { porteur: defenseur.id, teste, enDefense: true, ...(malus ? { malus } : {}) };
  const jet = jeterLeTest(porte, cibleDe(ligne), rng, ligne.base, getTestPolicy(cat), cat);
  const opposition = resolveOpposed(aT, jet);
  const entrees = denouer(jet, opposition);
  if (opposition.winner === 'egalite') return entrees;
  return [...entrees, ...jouerLIssueDuTest(get, defenseur.id, { reussi: opposition.winner === 'defenseur', sl: jet.sl, jet: porte, set })];
}

/** Le jet d'un Test sans porteur, l'entrave ou l'objet qui veille : personne n'en joue l'issue. */
export const jetSansPorteur = (get: Get, teste: CeQueTeste, value: number, difficulty: Difficulty, rng: RNG): TestResult =>
  rollTest({ porteur: null, teste }, value, difficulty, rng, 0, undefined, catalogueDu(get()));

/** Le Test SECRET (`FlowTest.secret`), que la règle tire à l'insu des joueurs, son jeteur piloté ou non : aucune surface, aucune
 *  influence, aucun événement de Test, et l'appelant n'apprend que s'il est réussi au DR `requis`. LDB 23 l.118 ; CRB 048 l.90 */
export function tirerEnSecret(jet: JetDeTest, cible: Cible, requis: number, cat: Catalogue): Verdict {
  return issueDeTest(jeterLeTest(jet, cible, battleRng(), undefined, undefined, cat), { requis }, cat).reussi;
}
