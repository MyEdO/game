import { rollDice, type RNG } from '../../../engine/dice';
import { findTableEntry, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import type * as obsessions from '../defs/obsessions';
import type { TableDeCibles } from '../grammaire/mecanique';
import { deDeTirageDe } from '../rangees';
import { collectionDuCatalogue, type Catalogue } from './catalogue';

/** EDOC 12 l.170 */
export const obsessionsDie = (cat: Catalogue): DeDeTable =>
  deDeTirageDe<typeof obsessions>(garanti(cat['obsessions.json'], 'obsessions', 'table de Cibles'));

/** EDOC 12 l.217, l.241 */
export const TIRAGE_DE_CIBLE: Readonly<Record<TableDeCibles, (rng: RNG, cat: Catalogue) => string>> = {
  obsessions: (rng, cat) => findTableEntry(collectionDuCatalogue('obsessions', cat), rollDice(obsessionsDie(cat), rng)).id,
};
