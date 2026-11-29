import { catalogueDuProcessus } from './catalogueDuProcessus';
import { effectTableDie as deSousCatalogue, findEffectTableById as tableSousCatalogue } from './schemas/catalogue/effectTables';
import { datasetDe } from './schemas/datasets';
import type * as tablesDEffets from './schemas/defs/tables';
import effectTablesJson from './tables.json';

export type { EffectTableLue } from './schemas/catalogue/effectTables';

/** Toutes les tables d'effets vivantes du Compendium. */
export const effectTables = datasetDe<typeof tablesDEffets>(effectTablesJson);

export const findEffectTableById = (id: string) => tableSousCatalogue(id, catalogueDuProcessus());
export const effectTableDie = (id: string) => deSousCatalogue(id, catalogueDuProcessus());
