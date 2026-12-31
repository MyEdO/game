import artilleryMisfireJson from './artillery-misfire.json';
import { rangeesDe } from './schemas/rangees';
import type * as incidentsDeSalve from './schemas/defs/combat/artillery-misfire';

/** AA 79 l.38, l.44-51. */
export const ARTILLERY_MISFIRE = rangeesDe<typeof incidentsDeSalve>(artilleryMisfireJson);
