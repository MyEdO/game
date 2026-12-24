/** Le retrait des points de réserve qu'un effet actif accordait (`gainResource.temporary`, `finDeRencontre`), à son retrait
 *  (`removeActiveEffects`). LDB 48 l.165, l.175 */
import { entreeDeFait, type Applique } from './faits';
import { ecrireLaReserve, POINTS_ACCORDES } from './talentEffects';
import type { ActiveEffect, Combatant } from './types';

/** Retire de `c` les points non dépensés que les effets `expired` accordaient (`POINTS_ACCORDES`), jamais sous 0 : les faits
 *  du retrait réel, aucun s'il ne retire rien. */
export function dropExpiredGrantedResources(c: Combatant, expired: Pick<ActiveEffect, (typeof POINTS_ACCORDES)[keyof typeof POINTS_ACCORDES]>[]): Applique {
  return expired.flatMap((e) => (Object.keys(POINTS_ACCORDES) as (keyof typeof POINTS_ACCORDES)[]).flatMap((reserve) => {
    const fait = ecrireLaReserve(c, reserve, -(e[POINTS_ACCORDES[reserve]] ?? 0));
    return fait ? [entreeDeFait(c, fait)] : [];
  }));
}
