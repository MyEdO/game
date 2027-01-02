/** Un trajet de mer ou de fleuve dont l'aube est déjà tirée : sa première journée s'ouvre sans dé de météo. */
import { cielPose, type CielDeMer } from '../engine/ciel';
import { type WindDirection } from '../engine/navigationAuVent';
import { meteosActives } from '../engine/seaVoyage';
import { buildRiverPlan } from './etatDeLaDescente';
import type { RiverVoyageState } from './jourDuFleuve';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { type SeaVoyageState } from './voyageEnMer/etat';
import type { TravelPlan } from './devisDeTrajet';
import { choixDePaieOuverts } from './conseilDeBord';
import { draineCascade } from './cascade.testkit';
import type { Jeu } from './etat';

const METEO: CielDeMer = { precipitations: 'aucune', temperature: 'mediane', visibilite: 'degage', vent: 'brise-fraiche' };

type PlanEnMer = TravelPlan & { sea: SeaVoyageState & { weather: CielDeMer; windFrom: WindDirection } };
type PlanDeDescente = TravelPlan & { river: RiverVoyageState & Required<Pick<RiverVoyageState, 'windForce' | 'windDir'>> };

/** `buildSeaPlan`, sous une météo posée que couvrent les météos imposées au navire. */
export function planEnMer(...args: Parameters<typeof buildSeaPlan>): PlanEnMer | null {
  const plan = buildSeaPlan(...args);
  const { vessel, gameTime } = args[0]();
  const weather = Object.assign({ ...METEO }, ...meteosActives(vessel?.meteosImposees, gameTime).map((m) => (m.meteo ? cielPose(m.meteo) : {})));
  return plan?.sea ? { ...plan, sea: { ...plan.sea, weather, windFrom: 'ouest' } } : null;
}

/** `buildRiverPlan`, sous un vent posé. */
export function planDeDescente(...args: Parameters<typeof buildRiverPlan>): PlanDeDescente | null {
  const plan = buildRiverPlan(...args);
  return plan?.river ? { ...plan, river: { ...plan.river, windForce: 'leger', windDir: 'arriere' } } : null;
}

/** Tient le Conseil de bord qui attend : la première paie que la bourse couvre, les dés du recalcul, puis sa fermeture. */
export function tenirLeConseil(get: () => Jeu): void {
  get().fenetreChoisir('conseil', 'paie', choixDePaieOuverts(get())[0]);
  draineCascade(get);
  get().fenetreFermer('conseil');
}
