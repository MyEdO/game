import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  effectTableDie as deSousCatalogue,
  findEffectTableById as tableSousCatalogue,
  rangeesNommees as rangeesNommeesSousCatalogue,
} from './schemas/catalogue/effectTables';
import { datasetDe } from './schemas/datasets';
import type * as tablesDEffets from './schemas/defs/regles/tables';
import effectTablesJson from './tables.json';

/** Toutes les tables d'effets vivantes du Compendium. */
export const effectTables = datasetDe<typeof tablesDEffets>(effectTablesJson);

export const findEffectTableById = (id: string) => tableSousCatalogue(id, catalogueDuProcessus());
export const effectTableDie = (id: string) => deSousCatalogue(id, catalogueDuProcessus());
export const rangeesNommees = () => rangeesNommeesSousCatalogue(catalogueDuProcessus());
