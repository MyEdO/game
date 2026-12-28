import { tableOuverte, type DeDeTable } from '../../../engine/tables';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as critiquesDeStructure from '../defs/combat/structure-criticals';
import { deDeTirageDe } from '../rangees';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

/** AA 10 l.116-127 */
export const tableDesCritiquesDeStructure = memoParIdentite((cat: Catalogue) =>
  tableOuverte(collectionDuCatalogue('structureCriticals', cat)));

/** AA 10 l.116-127 */
export function structureCriticalsDie(cat: Catalogue): DeDeTable {
  const table = cat['structure-criticals.json'];
  if (!table) throw new Error('Table des critiques de structure absente du catalogue : structure-criticals.json');
  return deDeTirageDe<typeof critiquesDeStructure>(table);
}
