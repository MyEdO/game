import { catalogueDuProcessus } from './catalogueDuProcessus';
import { effectTableDie as deSousCatalogue, findEffectTableById as tableSousCatalogue } from './schemas/catalogue/effectTables';
import { datasetDe } from './schemas/datasets';
import type * as tablesDEffets from './schemas/defs/tables';
import effectTablesJson from './tables.json';

/** Toutes les tables d'effets vivantes du Compendium. */
export const effectTables = datasetDe<typeof tablesDEffets>(effectTablesJson);

export const findEffectTableById = (id: string) => tableSousCatalogue(id, catalogueDuProcessus());
export const effectTableDie = (id: string) => deSousCatalogue(id, catalogueDuProcessus());

/** Une rangée tirée par une étape de cascade (rangée à `id`, `TableStepRow.id`) et la table qui la porte. */
export type RangeeNommee = { table: (typeof effectTables)[number]; rangee: (typeof effectTables)[number]['entries'][number] & { id: string } };

/** Les rangées à `id` de toutes les tables d'effets vivantes, dans l'ordre : le pool d'enjeu et la fiche Codex
 *  `effectTableRows`. */
export const rangeesNommees = (): RangeeNommee[] =>
  effectTables.flatMap((table) => table.entries.flatMap((rangee) => (rangee.id !== undefined ? [{ table, rangee: { ...rangee, id: rangee.id } }] : [])));
