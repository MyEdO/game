import { tableOuverte, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tablesDEffets from '../defs/tables';
import { deDeTirageDe, type RangeeDe } from '../rangees';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import type { CatalogStake } from './enjeuDeCascade';

type EffectTableRow = RangeeDe<typeof tablesDEffets>;
type EffectTable = EntreeDuDataset<'effectTables'>;
type RangeeNommee = { table: EffectTable; rangee: EffectTableRow & { id: string } };
type EffectTableLue = Omit<EffectTable, 'entries'> & { entries: (EffectTableRow & { min: number; max: number })[] };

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

/** Une table à rangées identifiées peut rendre la fiche Codex de chaque issue à la porte de jet. */
export function issueDeTable<R extends { id?: string }>({ entries, enjeu }: {
  entries: readonly R[];
  enjeu?: CatalogStake;
}): { entries: (R & { id: string })[]; enjeu: CatalogStake } | undefined {
  if (!enjeu || entries.length === 0 || !entries.every((r): r is R & { id: string } => r.id !== undefined)) return undefined;
  return { entries: [...entries], enjeu };
}

/** VDM 12 l.435 */
export function findEffectTableById(id: string, cat: Catalogue): EffectTableLue {
  const t = entreeDe('effectTables', id, cat);
  if (!t) throw new Error(`findEffectTableById : table d'effets « ${id} » introuvable (tables.json)`);
  return tablesLues(cat)(t);
}

/** Ce qui déplace un vortex à son Tableau de mouvements `id` : sa distance et son Test de trajectoire. VDM 02 l.80-83 */
export const deplacementDuVortex = ({ id }: { id: string }, cat: Catalogue): NonNullable<EffectTable['deplacement']> =>
  garanti(findEffectTableById(id, cat).deplacement, id, 'déplacement du Tableau de mouvements');

/** Le dé porté par la table d'effets du catalogue. */
export function effectTableDie(id: string, cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof tablesDEffets>(collectionDuCatalogue('effectTables', cat), id);
}

export function rangeesNommees(cat: Catalogue): RangeeNommee[] {
  return collectionDuCatalogue('effectTables', cat).flatMap((table) =>
    table.entries.flatMap((rangee) => rangee.id !== undefined ? [{ table, rangee: { ...rangee, id: rangee.id } }] : []));
}
