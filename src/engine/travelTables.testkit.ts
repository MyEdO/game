/** Les tables de voyage d'un catalogue de test : leurs rangées, celle d'un dé, et le livre où l'une est récrite. */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { garanti } from '../lib/garanti';
import type { DiceSpec } from './dice';
import { findTableEntry } from './tables';
import { TABLES_DE_VOYAGE, type RangeeDeVoyage } from './travelTables';

type Moment = keyof typeof TABLES_DE_VOYAGE;
/** Une rangée écrite par une suite : son texte y suffit, sa conséquence se juge au jeu. */
type RangeeDeFixture = Omit<RangeeDeVoyage, 'consequence' | 'ops' | 'id'> & { id: string; consequence?: unknown; ops?: RangeeDeVoyage['ops'] };

/** Les rangées de la table du `moment`, dans l'ordre du livre. */
export const rangeesDeVoyage = (moment: Moment, cat: Catalogue): readonly RangeeDeVoyage[] =>
  garanti(entreeDe('effectTables', TABLES_DE_VOYAGE[moment], cat), TABLES_DE_VOYAGE[moment], 'table de voyage').entries as readonly RangeeDeVoyage[];

/** L'id de la rangée que rend le total `total` à la table du `moment`. */
export const rangeeAuTotal = (moment: Moment, total: number, cat: Catalogue): string =>
  garanti(findTableEntry(findEffectTableById(TABLES_DE_VOYAGE[moment], cat).entries, total).id, `${total}`, 'rangée tirée');

/** Le livre de `cat`, la table du `moment` récrite. */
export const livreALaTable = (cat: Catalogue, moment: Moment, { entries, die }: { entries?: readonly RangeeDeFixture[]; die?: DiceSpec }): LivreDeTest => ({
  ...livreDe(cat),
  'tables.json': cat['tables.json'].map((table) => (table.id !== TABLES_DE_VOYAGE[moment] ? table : {
    ...table, ...(die ? { die } : {}), ...(entries ? { entries: entries.map((r) => ({ ops: [], ...r })) } : {}),
  })) as LivreDeTest['tables.json'],
});
