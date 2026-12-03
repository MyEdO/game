import { findTableEntry } from './tables';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import type { CleCodex } from '../data/schemas/_cles-de-dataset.generated';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { CodexTarget } from './ruleRefs';

/** La catégorie Codex des rangées de Critique de Structure : celle du tirage, de la table à tirer et de l'enjeu. AA 10 l.116-127 */
export const CATEGORIE_DES_CRITIQUES_DE_STRUCTURE = 'structureCriticals' satisfies CleCodex;

/** Un Critique de Structure tel que le journal le dit : sa rangée désignée au Codex, Triviale ou Effondrement gelés au
 *  tirage (#4574). AA 10 l.116-127 */
export interface CritiqueDeStructure { rangee: CodexTarget; triviale?: true; effondree?: true }

export interface StructureCriticalResolved {
  critique: CritiqueDeStructure;
  /** AA 10 l.116-127 */
  wounds: number;
  /** Effets verbatim sur les PERSONNES (débris, Tests d'Athlétisme, couvert) — journalisés, non simulés ici. */
  note: string;
}

/** AA 10 l.116-127 */
export function lireCritiqueDeStructure(roll: number, cat: Catalogue): StructureCriticalResolved {
  const entry = findTableEntry(tableDesCritiquesDeStructure(cat), roll);
  const critique: CritiqueDeStructure = {
    rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: entry.id },
    ...(entry.trivial ? { triviale: true as const } : {}),
    ...(entry.destroyed ? { effondree: true as const } : {}),
  };
  return { critique, wounds: entry.destroyed ? 0 : Math.max(0, entry.wounds ?? 0), note: entry.note };
}

/** Ligne de journal de l'Effondrement d'une Structure. AA 10 l.127 */
export function structureCollapseLog(name: PlayerText): string {
  return t('structCrit.collapse', { name });
}
