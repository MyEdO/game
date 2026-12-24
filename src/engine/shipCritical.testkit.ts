/** Kit de TEST des Critiques de coque : une rangée lue sur la donnée, un document de Critiques de fixture. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { critiquesDeLaTable, type ShipCritTable } from '../data/schemas/catalogue/shipCriticals';
import { garanti } from '../lib/garanti';
import { lireCritiqueDeNavire, type ShipCriticalResolved } from './shipCritical';

type DocumentDeCritiques = NonNullable<LivreDeTest['critiques-de-coque.json']>[number];
type Localisation = DocumentDeCritiques['localisation']['id'];

/** Les Critiques de la localisation `localisation` sur la table de coque `table`. */
export const critiquesDe = (table: string, localisation: string, cat: Catalogue = catalogueDuProcessus()): ShipCritTable =>
  garanti(critiquesDeLaTable(table, localisation, cat), `${table}.${localisation}`, 'Critiques de coque');

/** La rangée que le dé `de` y lit ; `null` : celle d'une localisation sans dé. */
export const critiqueLu = (table: string, localisation: string, de: number | null, cat: Catalogue = catalogueDuProcessus()): ShipCriticalResolved =>
  lireCritiqueDeNavire(critiquesDe(table, localisation, cat), de, cat);

/** Le document des Critiques de `localisation` pour la table `table` ; `faces` : son dé. */
export const documentDeCritiques = (
  table: DocumentDeCritiques['tables'][number], localisation: Localisation, entries: DocumentDeCritiques['entries'], faces?: number,
): DocumentDeCritiques => ({
  id: `${table}-${localisation}`, type: 'critiques-de-coque', label: `Critiques — ${localisation}`, source: { book: 'mer-des-griffes', page: 1 },
  localisation: { id: localisation }, tables: [table], ...(faces === undefined ? {} : { die: { n: 1, sides: faces } }), entries,
});
