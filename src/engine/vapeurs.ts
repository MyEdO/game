import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { passiveMods } from './trauma';
import type { Combatant } from './types';

/** Les vapeurs qu'un regard perce : le brouillard, la brume et la fumée, ou les vapeurs magiques avec elles. */
export type VapeursPercees = 'naturelles' | 'toutes';

/** Les vapeurs que perce le regard de `c` (op `percerLesVapeurs`), `null` pour aucune. MDG 06 l.261 ; DPG 34 l.183 */
export function vapeursPercees(c: Combatant, cat: Catalogue): VapeursPercees | null {
  const ops = passiveMods(c, cat).flatMap(({ op }) => (op.op === 'percerLesVapeurs' ? [op] : []));
  if (!ops.length) return null;
  return ops.some((op) => op.magiques) ? 'toutes' : 'naturelles';
}
