import artilleryMisfireJson from './artillery-misfire.json';
import { rangeesDe } from './schemas/rangees';
import type * as incidentsDeSalve from './schemas/defs/combat/artillery-misfire';

/** AA 10 l.264, l.270-277. */
export const ARTILLERY_MISFIRE = rangeesDe<typeof incidentsDeSalve>(artilleryMisfireJson);
