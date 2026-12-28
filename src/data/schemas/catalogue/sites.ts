/** LES RANGÉES DES TABLES DE SITES sous le catalogue de la partie. Lustria 84 l.21-51 ; MyEdO/game#5274 */
import type * as sites from '../defs/lieux/sites';
import type { RangeeDe } from '../rangees';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from './catalogue';

export type RangeeDeSite = RangeeDe<typeof sites>;

/** Chaque rangée de chaque table de sites de `cat`, avec sa table. */
export const rangeesDesSites = (cat: Catalogue): { table: EntreeDuDataset<'tablesDeSites'>; rangee: RangeeDeSite }[] =>
  collectionDuCatalogue('tablesDeSites', cat).flatMap((table) => table.entries.map((rangee) => ({ table, rangee })));

/** La rangée `id` des tables de sites de `cat`, `undefined` si aucune ne la porte. */
export const rangeeDeSite = (id: string, cat: Catalogue): RangeeDeSite | undefined =>
  rangeesDesSites(cat).find(({ rangee }) => rangee.id === id)?.rangee;
