import artilleryMisfireJson from './artillery-misfire.json';
import { rangeesDe, type RangeeDe } from './schemas/rangees';
import type { DeDeTable } from '../engine/tables';
import type * as incidentsDeSalve from './schemas/defs/artillery-misfire';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { artilleryMisfireDie as artilleryMisfireDieSousCatalogue } from './schemas/catalogue/artilleryMisfire';

export const artilleryMisfireDie = (): DeDeTable => artilleryMisfireDieSousCatalogue(catalogueDuProcessus());

/** AA 10 l.264, l.270-277. */
export type ArtilleryMisfireEntry = RangeeDe<typeof incidentsDeSalve>;

export const ARTILLERY_MISFIRE = rangeesDe<typeof incidentsDeSalve>(artilleryMisfireJson);
