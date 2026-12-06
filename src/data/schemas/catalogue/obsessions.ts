import { rollDice, type RNG } from '../../../engine/dice';
import { findTableEntry, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import type * as obsessions from '../defs/obsessions';
import type { TableDeCibles } from '../grammaire/mecanique';
import { deDeTirageDe } from '../rangees';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

/** Une rangée d'une table de Cibles : le Groupe tiré à sa fourchette. */
type TableRow = { id: string; min: number; max: number };

/** EDOC 12 l.170 */
export const obsessionsDie = (cat: Catalogue): DeDeTable =>
  deDeTirageDe<typeof obsessions>(garanti(cat['obsessions.json'], 'obsessions', 'table de Cibles'));

/** Les rangées, chacune un Groupe, et le dé de chaque table de Cibles que `cat` porte. EDOC 12 l.170 */
export const TABLES_DE_CIBLES: Readonly<Record<TableDeCibles, (cat: Catalogue) => { rows: readonly TableRow[]; die: DeDeTable } | undefined>> = {
  obsessions: (cat) => (cat['obsessions.json'] ? { rows: collectionDuCatalogue('obsessions', cat), die: obsessionsDie(cat) } : undefined),
};

/** La Cible qu'un tirage de `rng` désigne sur la table `table`. EDOC 12 l.217, l.241 */
export function tirerUneCible(table: TableDeCibles, rng: RNG, cat: Catalogue): string {
  const { rows, die } = garanti(TABLES_DE_CIBLES[table](cat), table, 'table de Cibles');
  return findTableEntry(rows, rollDice(die, rng)).id;
}
