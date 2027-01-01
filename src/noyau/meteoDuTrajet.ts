/** La météo prévue et les étapes d’une journée de route. */
import { attelageDuTrajet, tractionDe, vehiculeDuGroupeEnRoute } from './attelage';
import { rythmeDuTrajet } from './machineEnRoute';
import { garanti } from '../lib/garanti';
import type { Jeu } from './etat';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { vehiculeAuPas } from './problemeDeVehicule';
import { solDeLaRoute, type TravelPlan, type TravelRecapDay, vitesseSurLaRoute } from './devisDeTrajet';

/** La vitesse (km/h) du trajet en cours, telle que le groupe la tient aujourd'hui : l'Encombrement et les États du moment à pied,
 *  l'allure et les Incidents de la veille en selle ou à l'attelage, l'état et le rythme de la machine. EDOC 044 l.99 ; EW 16 l.35-41 */
export function vitesseDuTrajet(s: Jeu & CatalogueDeLaPartie): number {
  const { catalogue: cat, worldMap, party, possessions } = s;
  const plan = garanti(s.travelPlan, 'vitesseDuTrajet', 'trajet en cours');
  const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
  const possede = vehiculeDuGroupeEnRoute(s);
  const mene = possede ? tractionDe(s, possede, cat, rythmeDuTrajet(s, cat)?.bonusM) : { attelage: attelageDuTrajet(s, cat) };
  return vitesseSurLaRoute(worldMap, solDeLaRoute(worldMap, route, plan.contourne, possede, cat), plan.fromPlaceId, party, possessions, plan.mode, vehiculeAuPas(plan, cat) ? (possede && plan.allure && 'pas') : plan.allure, cat, mene,
    plan.etapes === undefined ? undefined : { nombre: plan.etapes, heures: plan.hoursPerDay, deMarche: plan.etapesDeMarche });
}

/** La Météo de l'Étape en cours, qui tient le jour où aucune Étape ne s'ouvre : celle du dernier jour clos du trajet,
 *  que la Météo d'une Étape ouverte ce jour remplace. EDOC 052 l.5 */
export function meteoQuiTient(plan: TravelPlan): Pick<TravelRecapDay, 'weather'> {
  const weather = plan.log?.[plan.log.length - 1]?.weather;
  return weather ? { weather } : {};
}

/** `etapes`, tenues à la scène en cours (`CascadeStep.sceneDeLEtape`) : le groupe qui la quitte ne les joue pas. #4115 ;
 *  MyEdO/game#6190 */
export const dansLaScene = (get: Get, etapes: BuiltCascadeStep[]): BuiltCascadeStep[] => {
  const sceneDeLEtape = get().scene?.id;
  return sceneDeLEtape === undefined ? etapes : etapes.map((e) => ({ ...e, sceneDeLEtape }));
};
