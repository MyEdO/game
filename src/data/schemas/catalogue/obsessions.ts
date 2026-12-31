import { deDeLaTableTiree, findTableEntry, type DeDeTable } from '../../../engine/tables';
import { garanti } from '../../../lib/garanti';
import type * as obsessions from '../defs/personnages/obsessions';
import type { TableDAttache } from '../grammaire/valeurs/enums';
import { deDeTirageDe } from '../rangees';
import { collectionDuCatalogue, entreeDe, type Catalogue } from './catalogue';
import { effectTableDie, findEffectTableById } from './effectTables';

/** Une rangée d'une table de Cibles : le Groupe tiré à sa fourchette (`rangee.id`), ou la Localisation. */
type TableRow = { id: string; min: number; max: number };

/** EDOC 084 l.119 */
export const obsessionsDie = (cat: Catalogue): DeDeTable =>
  deDeTirageDe<typeof obsessions>(garanti(cat['obsessions.json'], 'obsessions', 'table de Cibles'));

/** Les rangées, chacune un Groupe ou une Localisation, et le dé de chaque table de Cibles que `cat` porte. EDOC 084 l.119 ; ADE II 21 l.118-133 ;
 *  LDB 13 l.137 */
export const TABLES_DE_CIBLES: Readonly<Record<TableDAttache, (cat: Catalogue) => { rows: readonly TableRow[]; die: DeDeTable } | undefined>> = {
  obsessions: (cat) => (cat['obsessions.json'] ? { rows: collectionDuCatalogue('obsessions', cat), die: obsessionsDie(cat) } : undefined),
  'creature-aleatoire': (cat) => (entreeDe('effectTables', 'creature-aleatoire', cat) ? {
    rows: findEffectTableById('creature-aleatoire', cat).entries.map(({ id, min, max }) => ({ id: garanti(id, 'creature-aleatoire', 'Groupe de la rangée'), min, max })),
    die: effectTableDie('creature-aleatoire', cat),
  } : undefined),
  localisations: (cat) => {
    const rangees = cat['localisation.json']?.shapes.humanoide;
    return rangees && { rows: rangees.map(({ localisation: id, min, max }) => ({ id, min, max })), die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }) };
  },
};

const tableDeCibles = (table: TableDAttache, cat: Catalogue) => garanti(TABLES_DE_CIBLES[table](cat), table, 'table de Cibles');

/** Le dé de la table de Cibles `table`. */
export const deDeCible = (table: TableDAttache, cat: Catalogue): DeDeTable => tableDeCibles(table, cat).die;

/** La Cible ou la Localisation que la face `roll` désigne sur la table `table`. EDOC 084 l.166, l.183 ; ADE II 21 l.118-133 */
export const cibleTiree = (table: TableDAttache, roll: number, cat: Catalogue): string => findTableEntry(tableDeCibles(table, cat).rows, roll).id;
