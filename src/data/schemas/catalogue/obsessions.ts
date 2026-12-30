import { findTableEntry, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import type * as obsessions from '../defs/personnages/obsessions';
import type { TableDeCibles } from '../grammaire/valeurs/enums';
import { deDeTirageDe } from '../rangees';
import { collectionDuCatalogue, entreeDe, type Catalogue } from './catalogue';
import { effectTableDie, findEffectTableById } from './effectTables';

/** Une rangée d'une table de Cibles : le Groupe tiré à sa fourchette (`rangee.id`). */
type TableRow = { id: string; min: number; max: number };

/** EDOC 084 l.119 */
export const obsessionsDie = (cat: Catalogue): DeDeTable =>
  deDeTirageDe<typeof obsessions>(garanti(cat['obsessions.json'], 'obsessions', 'table de Cibles'));

/** Les rangées, chacune un Groupe, et le dé de chaque table de Cibles que `cat` porte. EDOC 084 l.119 ; ADE II 21 l.118-133 */
export const TABLES_DE_CIBLES: Readonly<Record<TableDeCibles, (cat: Catalogue) => { rows: readonly TableRow[]; die: DeDeTable } | undefined>> = {
  obsessions: (cat) => (cat['obsessions.json'] ? { rows: collectionDuCatalogue('obsessions', cat), die: obsessionsDie(cat) } : undefined),
  'creature-aleatoire': (cat) => (entreeDe('effectTables', 'creature-aleatoire', cat) ? {
    rows: findEffectTableById('creature-aleatoire', cat).entries.map(({ id, min, max }) => ({ id: garanti(id, 'creature-aleatoire', 'Groupe de la rangée'), min, max })),
    die: effectTableDie('creature-aleatoire', cat),
  } : undefined),
};

const tableDeCibles = (table: TableDeCibles, cat: Catalogue) => garanti(TABLES_DE_CIBLES[table](cat), table, 'table de Cibles');

/** Le dé de la table de Cibles `table`. */
export const deDeCible = (table: TableDeCibles, cat: Catalogue): DeDeTable => tableDeCibles(table, cat).die;

/** La Cible que la face `roll` désigne sur la table `table`. EDOC 084 l.166, l.183 ; ADE II 21 l.118-133 */
export const cibleTiree = (table: TableDeCibles, roll: number, cat: Catalogue): string => findTableEntry(tableDeCibles(table, cat).rows, roll).id;
