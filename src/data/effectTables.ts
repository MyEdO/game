import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  rangeesNommees as rangeesNommeesSousCatalogue,
} from './schemas/catalogue/effectTables';
import { datasetDe } from './schemas/datasets';
import type * as tablesDEffets from './schemas/defs/regles/tables';
import effectTablesJson from './tables.json';

/** Toutes les tables d'effets vivantes du Compendium. */
export const effectTables = datasetDe<typeof tablesDEffets>(effectTablesJson);

export const rangeesNommees = () => rangeesNommeesSousCatalogue(catalogueDuProcessus());
