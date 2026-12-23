import { catalogueDuProcessus } from './catalogueDuProcessus';
import * as sousCatalogue from './schemas/catalogue/mutations';

export type { MutationTable } from './schemas/catalogue/mutations';

export const mutationTableIds = () => sousCatalogue.mutationTableIds(catalogueDuProcessus());
export const mutationTablePlayerLabel = (table: string) => sousCatalogue.mutationTablePlayerLabel(table, catalogueDuProcessus());
export const mutationTableRows = (table: string) => sousCatalogue.mutationTableRows(table, catalogueDuProcessus());
export const mutationById = (id: string) => sousCatalogue.mutationById(id, catalogueDuProcessus());
