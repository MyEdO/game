import type { ActiveEffect, CharKey, Combatant } from './types';
import type { CodexTarget } from './ruleRefs';
import { sourceSuspended } from './suspension';

/** La source des malus d'ivresse, que la Détermination suspend. LDB 09 l.475, l.487 */
export const SOURCE_DE_L_IVRESSE: CodexTarget = { category: 'skills', id: 'resistance-a-l-alcool' };

/** Caractéristiques pénalisées par l'Ivresse (LDB 09 l.475). */
export const DRUNK_CARACS: CharKey[] = ['capacite-de-combat', 'capacite-de-tir', 'agilite', 'dexterite', 'intelligence'];

/** L'effet d'ivresse de `c` (`ActiveEffect.ivre`), s'il a bu ou est Ivre. */
export function porteurDIvresse(c: Pick<Combatant, 'activeEffects'>): ActiveEffect | undefined {
  return c.activeEffects?.find((e) => e.ivre);
}

/** Nombre d'échecs de Résistance à l'alcool accumulés. LDB 09 l.475 */
export function alcoholFailures(c: Combatant): number {
  return porteurDIvresse(c)?.ivre?.echecs ?? 0;
}

/** LDB 09 l.475 */
const penaliteDIvresse = (echecs: number): number => (echecs > 0 ? -10 * Math.min(3, echecs) : 0);

/** LDB 09 l.475 ; LSS 42 l.67-71 */
export function drunkCharPenalties(c: Combatant, key: CharKey): number[] {
  if (!DRUNK_CARACS.includes(key)) return [];
  const p = penaliteDIvresse(alcoholFailures(c) + (porteurDIvresse(c)?.ivre?.ecarts?.[key] ?? 0));
  return p < 0 ? [p] : [];
}

/** Le malus d'ivresse de chaque Caractéristique de `c` qui en subit un. LDB 09 l.475 ; LSS 42 l.67-71 */
export const malusDIvresse = (c: Combatant): Partial<Record<CharKey, number>> =>
  Object.fromEntries(DRUNK_CARACS.flatMap((key) => drunkCharPenalties(c, key).map((p) => [key, p])));

/** `c` subit-il un malus d'ivresse que la Détermination peut suspendre ? LDB 09 l.475, l.487 */
export const subitLIvresse = (c: Combatant): boolean => DRUNK_CARACS.some((key) => drunkCharPenalties(c, key).length > 0) && !sourceSuspended(c, SOURCE_DE_L_IVRESSE);
