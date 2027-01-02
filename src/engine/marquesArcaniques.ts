import type { EffectTableRow } from '../data/schemas/catalogue/effectTables';
import { garanti } from '../lib/garanti';
import type { ActiveEffect } from './effetActif';
import type { Combatant } from './types';

/** La Marque que dit la rangée `rangee` de la table `table` : son nom et sa source. VDM 10 l.239 */
export const marqueDe = (rangee: Pick<EffectTableRow, 'id' | 'label'>, table: string): Pick<ActiveEffect, 'label'> & { source: { kind: 'rangee'; id: string } } =>
  ({ label: garanti(rangee.label, table, 'libellé de Marque'), source: { kind: 'rangee', id: garanti(rangee.id, table, 'rangée de Marque') } });

/** `c` garde `marque` à vie. VDM 10 l.239 */
export function memoriserLaMarque(c: Combatant, marque: ReturnType<typeof marqueDe>): void {
  (c.activeEffects ??= []).push({ ...marque, bonus: 0, duration: { scale: 'permanent' } });
}
