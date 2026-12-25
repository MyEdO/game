import type { Combatant, SkillInstance } from './types';
import { effetsAgissants } from './suspension';

/** Les Compétences que `c` tient : celles de la forme qui remplace les siennes (`ActiveEffect.formeEntiere`), ou les siennes.
 *  VDM 11 l.459 */
export function competencesTenues(c: Pick<Combatant, 'skills' | 'activeEffects'>): readonly SkillInstance[] {
  return effetsAgissants(c).flatMap((e) => e.formeEntiere ?? []).pop()?.competences ?? c.skills ?? [];
}
