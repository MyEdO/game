import { finDEffet, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { Get } from './flowTypes';
import { acteursEnJeu } from './monde/combatants';

/** La Chanson de marin de `singer` prend fin : son effet quitte chaque combattant, par identité d'`effectId`. Rend, par porteur, la
 *  fin de l'effet puis ses États portés. MDG 39 l.38 */
export function endShanty(get: Get, singer: Combatant): EntreeDuJournal[] {
  const song = singer.singingShanty;
  if (!song) return [];
  delete singer.singingShanty;
  const sortie: EntreeDuJournal[] = [];
  for (const c of acteursEnJeu(get())) {
    const local: Applique = [];
    const echus = removeActiveEffects(c, (e) => e.effectId === song.shantyId, local, get().catalogue);
    sortie.push(...echus.map((e) => finDEffet(c, e)), ...local);
  }
  return sortie;
}
