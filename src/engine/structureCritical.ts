import { findTableEntry } from './tables';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import type { CleCodex } from '../data/schemas/_cles-de-dataset.generated';
import type { CodexTarget } from './ruleRefs';

/** La catégorie Codex des rangées de Critique de Structure : celle du tirage, de la table à tirer et de l'enjeu. AA 77 l.24-35 */
export const CATEGORIE_DES_CRITIQUES_DE_STRUCTURE = 'structureCriticals' satisfies CleCodex;

/** Un Critique de Structure tel que le journal le dit : sa rangée désignée au Codex, Triviale ou Effondrement gelés au
 *  tirage (#4574). AA 77 l.24-35 */
export interface CritiqueDeStructure { rangee: CodexTarget; triviale?: true; effondree?: true }

/** Un Critique de Structure lu à la table, avec les Blessures qu'il ôte. */
export interface StructureCriticalResolved {
  critique: CritiqueDeStructure;
  /** AA 77 l.24-35 */
  wounds: number;
}

/** AA 77 l.24-35 */
export function lireCritiqueDeStructure(roll: number, cat: Catalogue): StructureCriticalResolved {
  const entry = findTableEntry(tableDesCritiquesDeStructure(cat), roll);
  const critique: CritiqueDeStructure = {
    rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: entry.id },
    ...(entry.blessures === 'triviale' ? { triviale: true as const } : {}),
    ...(entry.blessures === 'detruite' ? { effondree: true as const } : {}),
  };
  return { critique, wounds: typeof entry.blessures === 'number' ? entry.blessures : 0 };
}
