/** Les Structures d'une scène, en corps inertes. */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idDeLaStructure, structureCombatant } from '../../engine/structures';
import type { Combatant } from '../../engine/types';
import { porteMasquee, structureIsDown, type Scene } from './scene';

/** Les structures destructibles encore debout, en Combattants inertes (`camp: 'neutre'`, que `checkBattleOver` ne compte pas), chacune à ses
 *  Blessures : leur `structureEdge` retient l'arête que leur destruction abat. Une porte secrète masquée n'en est pas. AA 10 l.94-134 */
export function structuresDressees(scene: Scene, cat: Catalogue): Combatant[] {
  return (scene.walls ?? []).filter((w) => !!w.structure && !structureIsDown(scene, w) && !porteMasquee(scene, w)).flatMap((w) => {
    const data = entreeDe('structures', w.structure, cat);
    if (!data) return [];
    const { x, y, side, z = 0, blessuresPerdues = 0 } = w;
    const corps = structureCombatant(data, idDeLaStructure(w), cat);
    return [Object.assign(corps, { pos: { x, y }, structureEdge: { x, y, side, z }, wounds: { ...corps.wounds, current: Math.max(0, corps.wounds.max - blessuresPerdues) } })];
  });
}
