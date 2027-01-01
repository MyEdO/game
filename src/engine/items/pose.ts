import type { Combatant, ItemInstance } from '../types';

/** Écrit `items` pour inventaire de `c`, sans fait : une naissance, ce qu'il a déjà partagé, rangé ou changé de forme. Les portes de jeu
 *  disent leur fait (`recevoirLesObjets`, `retirerLesUnites`). MyEdO/game#6783 */
export function poserLInventaire(c: Pick<Combatant, 'items'>, items: readonly ItemInstance[]): void {
  (c as { items?: readonly ItemInstance[] }).items = items;
}
