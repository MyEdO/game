import { catalogueDuProcessus } from './catalogueDuProcessus';
import { oupsMisfire as incidentSousCatalogue, oupsTable as tableSousCatalogue } from './schemas/catalogue/oups';
import { memoParVersion } from './versionDataset';

export const oupsTable = memoParVersion('oups', () => tableSousCatalogue(catalogueDuProcessus()));
export const oupsMisfire = memoParVersion('oups', () => incidentSousCatalogue(catalogueDuProcessus()));
