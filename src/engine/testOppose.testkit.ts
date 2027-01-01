import { resolveOpposed } from './testOppose';
import type { OpposedResult } from './testOppose';
import { rollTest } from './tests';
import type { JetDeTest } from './tests';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { getTestPolicy } from './testPolicy';
import { DIFFICULTE_PAR_DEFAUT, Difficulty } from './types';
import { RNG } from './dice';

/**
 * Test opposé — LDB 12 l.160.
 * Les deux jets sortent de `rollTest`, qui ne pose AUCUNE valeur nue : sans `bases`, le départage à DR
 * égal se fait sur les CIBLES — et avec deux Difficultés DIFFÉRENTES, elles ne sont plus comparables
 * (`LDB 12 l.166` applique les modificateurs aux deux groupes). `bases` porte les nues des DEUX camps
 * (TOUT-OU-RIEN par construction) : c'est le SEUL canal par lequel une nue entre dans un jet roulé ici.
 */
export function opposedTest(
  jets: { attacker: JetDeTest; defender: JetDeTest },
  attackerValue: number,
  defenderValue: number,
  rng: RNG,
  attackerDifficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  defenderDifficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  /** Valeurs NUES des deux camps (`LDB 09 l.17`), grandeur du départage à DR égal (`LDB 12 l.160`). */
  bases: { attacker: number; defender: number } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): OpposedResult {
  const attacker = { ...rollTest(jets.attacker, attackerValue, attackerDifficulty, rng, 0, undefined, cat), ...(bases ? { base: bases.attacker } : {}) };
  const defender = { ...rollTest(jets.defender, defenderValue, defenderDifficulty, rng, 0, undefined, cat), ...(bases ? { base: bases.defender } : {}) };
  return resolveOpposed(attacker, defender, getTestPolicy(cat));
}
