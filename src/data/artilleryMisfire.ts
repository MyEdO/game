import artilleryMisfireJson from './artillery-misfire.json';
import { deDeTirageDe, rangeesDe, type RangeeDe } from './schemas/rangees';
import type { DeDeTable } from '../engine/tables';
import type * as incidentsDeSalve from './schemas/defs/artillery-misfire';
import { deDeSalve } from './schemas/catalogue/artilleryMisfire';

export const artilleryMisfireDie = (): DeDeTable => deDeSalve(deDeTirageDe<typeof incidentsDeSalve>(artilleryMisfireJson));

/** AA 10 l.264, l.270-277. */
export type ArtilleryMisfireEntry = RangeeDe<typeof incidentsDeSalve>;

export const ARTILLERY_MISFIRE = rangeesDe<typeof incidentsDeSalve>(artilleryMisfireJson);
