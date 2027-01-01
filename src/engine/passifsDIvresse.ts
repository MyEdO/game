import { CHAR_KEYS, type ActiveEffect, type CharKey, type Combatant } from './types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { datasetDe } from '../data/schemas/datasets';
import type * as ivresse from '../data/schemas/defs/sante/drunkenness';
import { garanti } from '../lib/garanti';
import type { CodexTarget } from './ruleRefs';
import { sourceSuspended } from './suspension';

/** La source des malus d'ivresse, que la Détermination suspend. LDB 09 l.473, l.485 */
export const SOURCE_DE_L_IVRESSE: CodexTarget = { category: 'skills', id: 'resistance-a-l-alcool' };

/** Le Tableau d'Ivresse du cœur de `cat` (`drunkenness.json`, sa variante effective). */
export const tableauDIvresse = (cat: Catalogue) => datasetDe<typeof ivresse>(garanti(cat['drunkenness.json'], 'drunkenness.json', 'document drunkenness.json'));

/** L'effet d'ivresse de `c` (`ActiveEffect.ivre`), s'il a bu ou est Ivre. */
export function porteurDIvresse(c: Pick<Combatant, 'activeEffects'>): ActiveEffect | undefined {
  return c.activeEffects?.find((e) => e.ivre);
}

/** Nombre d'échecs de Résistance à l'alcool accumulés. LDB 09 l.473 */
export function alcoholFailures(c: Combatant): number {
  return porteurDIvresse(c)?.ivre?.echecs ?? 0;
}

/** LDB 09 l.473 ; LSS 42 l.67-71 */
export function drunkCharPenalties(c: Combatant, key: CharKey, cat: Catalogue): number[] {
  const echecs = alcoholFailures(c) + (porteurDIvresse(c)?.ivre?.ecarts?.[key] ?? 0);
  if (echecs <= 0) return [];
  const { caracteristiques, malusParEchec, echecsComptes } = tableauDIvresse(cat);
  return caracteristiques.includes(key) ? [malusParEchec * Math.min(echecsComptes, echecs)] : [];
}

/** Le malus d'ivresse de chaque Caractéristique de `c` qui en subit un. LDB 09 l.473 ; LSS 42 l.67-71 */
export const malusDIvresse = (c: Combatant, cat: Catalogue): Partial<Record<CharKey, number>> =>
  Object.fromEntries(CHAR_KEYS.flatMap((key) => drunkCharPenalties(c, key, cat).map((p) => [key, p])));

/** `c` subit-il un malus d'ivresse que la Détermination peut suspendre ? LDB 09 l.473, l.485 */
export const subitLIvresse = (c: Combatant, cat: Catalogue): boolean => CHAR_KEYS.some((key) => drunkCharPenalties(c, key, cat).length > 0) && !sourceSuspended(c, SOURCE_DE_L_IVRESSE);
