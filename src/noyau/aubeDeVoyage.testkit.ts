/** Un trajet de mer ou de fleuve dont l'aube est déjà tirée : sa première journée s'ouvre sans dé de météo. */
import { axesImposes, type SeaWeather, type WindDirection } from '../engine/seaWeather';
import { meteosActives } from '../engine/seaVoyage';
import { buildRiverPlan, type RiverVoyageState } from './riverVoyageFlow';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { type SeaVoyageState } from './voyageEnMer/etat';
import type { TravelPlan } from './travelFlow';

const METEO: SeaWeather = { precipitations: 'aucune', temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' };

type PlanEnMer = TravelPlan & { sea: SeaVoyageState & { weather: SeaWeather; windFrom: WindDirection } };
type PlanDeDescente = TravelPlan & { river: RiverVoyageState & Required<Pick<RiverVoyageState, 'windForce' | 'windDir'>> };

/** `buildSeaPlan`, sous une météo posée que couvrent les météos imposées au navire. */
export function planEnMer(...args: Parameters<typeof buildSeaPlan>): PlanEnMer | null {
  const plan = buildSeaPlan(...args);
  const { vessel, gameTime } = args[0]();
  const weather = Object.assign({ ...METEO }, ...meteosActives(vessel?.meteosImposees, gameTime).map((m) => (m.meteo ? axesImposes(m.meteo) : {})));
  return plan?.sea ? { ...plan, sea: { ...plan.sea, weather, windFrom: 'ouest' } } : null;
}

/** `buildRiverPlan`, sous un vent posé. */
export function planDeDescente(...args: Parameters<typeof buildRiverPlan>): PlanDeDescente | null {
  const plan = buildRiverPlan(...args);
  return plan?.river ? { ...plan, river: { ...plan.river, windForce: 'leger', windDir: 'arriere' } } : null;
}
