import { catalogueDuProcessus } from './catalogueDuProcessus';
import { oupsDie as deSousCatalogue, oupsMisfire as incidentSousCatalogue, oupsTable as tableSousCatalogue } from './schemas/catalogue/oups';

export type { OupsKind } from './schemas/catalogue/oups';

export const oupsTable = () => tableSousCatalogue(catalogueDuProcessus());
export const oupsMisfire = () => incidentSousCatalogue(catalogueDuProcessus());
export const oupsDie = () => deSousCatalogue(catalogueDuProcessus());
