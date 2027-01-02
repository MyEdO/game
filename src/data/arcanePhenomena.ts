import arcaneJson from './arcane-phenomena.json';
import { datasetDe } from './schemas/datasets';
import type * as arcaneDef from './schemas/defs/magie/arcane-phenomena';

/** Le document VIVANT, lu ici seul : `data/overrides.ts` l'importe pour le seam. */
export const arcanePhenomenaData = datasetDe<typeof arcaneDef>(arcaneJson);
