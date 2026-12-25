/** Le retrait des points de réserve qu'un effet actif accordait (`gainResource.temporary`, `finDeRencontre`), à son retrait
 *  (`removeActiveEffects`). LDB 48 l.165, l.175 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDeFait, type Applique } from './faits';
import { ecrireLaReserve, reservesAccordees } from './talentEffects';
import type { ActiveEffect, Combatant } from './types';

/** Retire de `c` les points non dépensés que les effets `expired` accordaient (`reservesAccordees`), jamais sous 0 : les faits
 *  du retrait réel, aucun s'il ne retire rien. */
export function dropExpiredGrantedResources(c: Combatant, expired: Pick<ActiveEffect, 'grantedFortune' | 'grantedFate' | 'grantedDetermination'>[], cat: Catalogue): Applique {
  return expired.flatMap((e) => reservesAccordees().flatMap(([reserve, champ]) => {
    const fait = ecrireLaReserve(c, reserve, -(e[champ] ?? 0), cat);
    return fait ? [entreeDeFait(c, fait)] : [];
  }));
}
