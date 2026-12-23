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
export const penaliteDIvresse = (echecs: number): number => (echecs > 0 ? -10 * Math.min(3, echecs) : 0);

/** LDB 09 l.475 */
export function drunkPenalty(c: Combatant): number {
  return penaliteDIvresse(alcoholFailures(c));
}

/** `c` subit-il un malus d'ivresse que la Détermination peut suspendre ? LDB 09 l.475, l.487 */
export const subitLIvresse = (c: Combatant): boolean => drunkPenalty(c) < 0 && !sourceSuspended(c, SOURCE_DE_L_IVRESSE);

/** LDB 09 l.475 */
export function drunkCharPenalties(c: Combatant, key: CharKey): number[] {
  const p = drunkPenalty(c);
  return p < 0 && DRUNK_CARACS.includes(key) ? [p] : [];
}
