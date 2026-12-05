/** Le retrait des Points de Chance et de Destin qu'un effet actif accordait (`gainResource.temporary`), à son retrait
 *  (`removeActiveEffects`). LDB 48 l.165, l.175 */
import { entreeDeFait, type Applique } from './faits';
import { varierLaReserve } from './talentEffects';
import type { Combatant } from './types';

/** Retire de `c` les Points de Chance et de Destin que les effets `expired` accordaient, jamais sous 0 : les faits du
 *  retrait réel, aucun s'il ne retire rien. */
export function dropExpiredGrantedResources(c: Combatant, expired: { grantedFortune?: number; grantedFate?: number }[]): Applique {
  return expired.flatMap((e) => [
    e.grantedFortune ? varierLaReserve(c, 'fortune', -e.grantedFortune) : null,
    e.grantedFate ? varierLaReserve(c, 'fate', -e.grantedFate) : null,
  ]).flatMap((f) => (f ? [entreeDeFait(c, f)] : []));
}
