import { findTableEntry, type DeDeTable } from '../../../engine/tables';
import type { Mutation } from '../../../engine/corruption';
import { enTete } from '../../../i18n';
import type { PlayerText } from '../../../i18n/playerText';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import type * as tablesDeCorruption from '../defs/sante/mutationTables';
import { deDeTirageDe } from '../rangees';
import { stripBookMarker } from './bookMarker';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import { dataLabel } from '../dataLabel';

/** Une TABLE de Corruption (`mutationTables.json`) : plages de son dé de tirage `die` → référence de
 *  mutation par id. `id` STABLE (langue-indépendant — 'physique'/'mentale'/'khorne'…) ; `label` = affichage. */
export type MutationTable = EntreeDuDataset<'mutationTables'>;

/** Une LIGNE d'étape d'une table de Corruption : la fourchette de `mutationTables.json` projetée
 *  sur l'**id** STABLE de la mutation référencée, plus son `label` (AFFICHAGE seul — picker de lignes).
 *  Forme compatible `TableStepRow` (`noyau/cascade.ts`) : la DONNÉE reste la seule source des plages. */
interface MutationTableRow {
  min: number;
  max: number;
  id: string;
  label?: string;
}

/** Les lignes projetées par catalogue et par table. */
const lignesParTable = memoParIdentite((_cat: Catalogue) => new Map<string, MutationTableRow[]>());

/** Les ids des tables de Corruption du catalogue. */
export const mutationTableIds = memoParIdentite((cat: Catalogue): readonly string[] => collectionDuCatalogue('mutationTables', cat).map((t) => t.id));

function tableOf(table: string, cat: Catalogue): MutationTable {
  const t = entreeDe('mutationTables', table, cat);
  if (!t) throw new Error(`mutations : table « ${table} » introuvable (mutationTables.json)`);
  return t;
}

export function mutationTablePlayerLabel(table: string, cat: Catalogue): PlayerText {
  return dataLabel(enTete(stripBookMarker(tableOf(table, cat).label, cat)));
}

/** Lignes d'étape d'une table — mémoïsées : une seule projection par table, rendue PAR RÉFÉRENCE. */
export function mutationTableRows(table: string, cat: Catalogue): MutationTableRow[] {
  const cache = lignesParTable(cat);
  const connu = cache.get(table);
  if (connu) return connu;
  const rows = tableOf(table, cat).entries.map((r) => ({ min: r.min, max: r.max, id: r.id, label: entreeDe('mutations', r.id, cat)?.label }));
  cache.set(table, rows);
  return rows;
}

/** Mutation d'un id de LIGNE (= id de mutation) + le dé qui l'a atteinte, aucun quand l'exposition l'impose, fail-fast. SEUL chemin de
 *  matérialisation : `rollTableStep` rend déjà l'id de la ligne tirée (l'AUTORITÉ), l'appelant le
 *  CONSOMME au lieu de refaire un lookup sur un dé — naturel ou effectif — qui pourrait diverger. */
export function mutationOfRow(id: string, roll: number | undefined, cat: Catalogue): Mutation {
  const m = entreeDe('mutations', id, cat);
  if (!m) throw new Error(`mutations : ligne « ${id} » sans mutation valide (mutations.json)`);
  return { ...m, ...(roll !== undefined ? { roll } : {}) };
}

/** Le dé de tirage de la table. */
export function mutationTableDie(table: string, cat: Catalogue): DeDeTable {
  return deDeTirageDe<typeof tablesDeCorruption>(collectionDuCatalogue('mutationTables', cat), table);
}

/** LOOKUP d'une table par un jet DÉJÀ tiré : aucun dé consommé, aucune récursion — le site de
 *  résolution d'UN niveau, partagé par `tirerLaMutation` et par l'étape à table du flux de Corruption. */
export function mutationAt(table: string, roll: number, cat: Catalogue): Mutation {
  return mutationOfRow(findTableEntry(tableOf(table, cat).entries, roll).id, roll, cat);
}

/** SOUS-TABLE d'une mutation tirée sur `table` (ex. « Tête bestiale » EDOC) : `${subTable}${suffixe}`,
 *  où le suffixe est l'alignement de la table courante (« edoc-phys-khorne » → « -khorne »). `null` si
 *  la mutation n'en a pas, ou si la sous-table alignée n'existe pas (tables LDB, sans suffixe). */
export function mutationSubTableFor(table: string, m: Pick<EntreeDuDataset<'mutations'>, 'subTable'>, cat: Catalogue): string | null {
  if (!m.subTable) return null;
  const suffix = table.includes('-') ? table.slice(table.lastIndexOf('-')) : '';
  return entreeDe('mutationTables', m.subTable + suffix, cat) ? m.subTable + suffix : null;
}

/** Les mutations FEUILLES de la table `table`, dans l'ordre de ses lignes : une ligne à sous-table (`mutationSubTableFor`)
 *  y est remplacée par les feuilles de sa sous-table, comme `tirerLaMutation` la suit. EDOC 12 l.70 ; EDOC 12 l.152 */
export function mutationsFeuillesDeLaTable(table: string, cat: Catalogue): string[] {
  return mutationTableRows(table, cat).flatMap((r) => {
    const sub = mutationSubTableFor(table, garanti(entreeDe('mutations', r.id, cat), r.id, 'mutation de la ligne'), cat);
    return sub ? mutationsFeuillesDeLaTable(sub, cat) : [r.id];
  });
}

/** La mutation que donnent la table d'`id` `table` et la sous-table de sa ligne (`mutationSubTableFor`), `lancer` rendant
 *  la face du dé de chacune ; rien tant que l'un n'est pas tombé. */
export function tirerLaMutation(table: string, lancer: (table: string, de: DeDeTable) => number | undefined, cat: Catalogue): Mutation | undefined {
  const roll = lancer(table, mutationTableDie(table, cat));
  if (roll === undefined) return undefined;
  const m = mutationAt(table, roll, cat);
  const sub = mutationSubTableFor(table, m, cat);
  return sub ? tirerLaMutation(sub, lancer, cat) : m;
}

/** Mutation EXPLICITE par **id** (sans tirage — ex. trait « Mutation (Cornes asymétriques) » résolu en id
 *  au spawn). null si inconnue. */
export function mutationById(id: string, cat: Catalogue): Mutation | null {
  const m = entreeDe('mutations', id, cat);
  return m ? { ...m, roll: 0 } : null;
}

/** Le tableau « corps ou esprit » de l'espèce : celui de sa race, ou de la race qu'elle nomme (`mutationsDeLaRace`) ; sans espèce, celui qui se dit tel (`sansEspece`).
 *  LDB 19 l.76-81 ; ADE3 70 l.47 */
export function natureDeMutationDe(speciesId: string | undefined, cat: Catalogue): EntreeDuDataset<'mutationNature'> {
  const espece = entreeDe('species', speciesId, cat);
  const race = espece?.mutationsDeLaRace?.id ?? espece?.refChar ?? speciesId;
  const nature = collectionDuCatalogue('mutationNature', cat).find((d) => (race === undefined ? d.sansEspece : d.race === race));
  return garanti(nature, race ?? 'sansEspece', 'document de la nature de la mutation pour la race');
}
