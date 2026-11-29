import { catalogueDuProcessus } from './catalogueDuProcessus';
import { oupsDie as deSousCatalogue, oupsMisfire as incidentSousCatalogue, oupsTable as tableSousCatalogue } from './schemas/catalogue/oups';
import { memoParVersion } from './versionDataset';

export type { OupsKind } from './schemas/catalogue/oups';

export const oupsTable = memoParVersion('oups', () => tableSousCatalogue(catalogueDuProcessus()));
export const oupsMisfire = memoParVersion('oups', () => incidentSousCatalogue(catalogueDuProcessus()));
export const oupsDie = () => deSousCatalogue(catalogueDuProcessus());
