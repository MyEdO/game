import type { RNG } from '../engine/dice';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import * as sousCatalogue from './schemas/catalogue/mutations';

export type { MutationTable, MutationTableRow } from './schemas/catalogue/mutations';

export const mutationTableIds = () => sousCatalogue.mutationTableIds(catalogueDuProcessus());
export const mutationTablePlayerLabel = (table: string) => sousCatalogue.mutationTablePlayerLabel(table, catalogueDuProcessus());
export const mutationTableRows = (table: string) => sousCatalogue.mutationTableRows(table, catalogueDuProcessus());
export const mutationAt = (table: string, roll: number) => sousCatalogue.mutationAt(table, roll, catalogueDuProcessus());
export const rollMutation = (table: string, rng: RNG, forcedRoll?: number) =>
  sousCatalogue.rollMutation(table, rng, forcedRoll, catalogueDuProcessus());
export const mutationById = (id: string) => sousCatalogue.mutationById(id, catalogueDuProcessus());
