import type { Combatant, SkillInstance } from './types';
import { acquisSuspendus, effetsAgissants } from './suspension';

/** Les Compétences que `c` tient : celles de la forme qui remplace les siennes (`ActiveEffect.formeEntiere`), ou les siennes ;
 *  sans leurs Augmentations quand ses acquis sont suspendus (`acquisSuspendus`). VDM 11 l.459 ; AA 12 l.30 */
export function competencesTenues(c: Pick<Combatant, 'skills' | 'activeEffects'>): readonly SkillInstance[] {
  const tenues = effetsAgissants(c).flatMap((e) => e.formeEntiere ?? []).pop()?.competences ?? c.skills ?? [];
  return acquisSuspendus(c) ? tenues.map((s) => ({ ...s, advances: 0 })) : tenues;
}
