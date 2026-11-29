import { tableOuverte, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tablesDEffets from '../defs/tables';
import { deDeTirageDe, type RangeeDe } from '../rangees';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';

type EffectTableRow = RangeeDe<typeof tablesDEffets>;
type EffectTable = EntreeDuDataset<'effectTables'>;
export type EffectTableLue = Omit<EffectTable, 'entries'> & { entries: (EffectTableRow & { min: number; max: number })[] };

const projeterTable = (table: EffectTable): EffectTableLue => {
  const entries = table.borneHauteOuverte
    ? tableOuverte(table.entries)
    : table.entries.map((rangee, i) => ({
      ...rangee,
      min: garanti(rangee.min, table.id, `borne basse de la rangée ${i + 1} de la table d’effets fermée`),
      max: garanti(rangee.max, table.id, `borne haute de la rangée ${i + 1} de la table d’effets fermée`),
    }));
  return { ...table, entries };
};

const tablesLues = memoParIdentite((_cat: Catalogue) => memoParIdentite(projeterTable));

/** VDM 12 l.435 */
export function findEffectTableById(id: string, cat: Catalogue): EffectTableLue {
  const t = entreeDe('effectTables', id, cat);
  if (!t) throw new Error(`findEffectTableById : table d'effets « ${id} » introuvable (tables.json)`);
  return tablesLues(cat)(t);
}

/** Le dé porté par la table d'effets du catalogue. */
export function effectTableDie(id: string, cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof tablesDEffets>(collectionDuCatalogue('effectTables', cat), id);
}
