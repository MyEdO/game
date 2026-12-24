/**
 * LA MÉTÉO DU LIEU (#5493) : le temps qu'il fait là où se tient le groupe et sa visibilité, que lisent le combat,
 * l'Exposition, le repos et le rendu. Chaque axe se replie seul : le temps est celui du jour de voyage terrestre actif,
 * sinon celui de la scène ; la visibilité celle du jour de mer actif, sinon celle de la scène. Un intérieur n'en a
 * aucun. #2533 c.6071899887 ; EDOC 08 l.82
 */
import type { Jeu } from './etat';
import type { TravelRecapDay } from './travelFlow';
import type { CirconstancesDeLaMagie } from '../engine/magieDesObjets';
import type { Weather } from '../engine/travelStages';
import { isIndoor } from './monde/scene';

/** Le temps (`weather.json › conditions`) et la visibilité (`sea-weather.json › visibilites`) du lieu, chacun absent
 *  quand rien ne le pose. */
export interface MeteoDuLieu {
  temps?: Weather;
  visibilite?: string;
}

/** Le jour de voyage EN COURS de `plan` (`plan.recap`, interruption comprise : l'embuscade se joue sous sa météo), ou
 *  clos, le dernier de `plan.log` : `ouvrirLeRepos` à la halte, `reprendreLeVoyage` à la reprise (#2533). */
export function jourDeVoyageActif(plan: Jeu['travelPlan']): TravelRecapDay | undefined {
  if (!plan) return undefined;
  return plan.recap ? plan.recap.days[plan.recap.days.length - 1] : plan.log?.[plan.log.length - 1];
}

/** Le temps du JOUR de voyage actif (EDOC 08 l.52-59), `undefined` hors voyage terrestre ou règle Étapes éteinte. */
export function activeDayWeather(etat: Pick<Jeu, 'travelPlan'>): Weather | undefined {
  return jourDeVoyageActif(etat.travelPlan)?.weather?.id;
}

/** La météo du lieu de `etat`, repliée axe par axe ; vide en intérieur. */
export function meteoDuLieu(etat: Pick<Jeu, 'scene' | 'travelPlan'>): MeteoDuLieu {
  const { scene } = etat;
  if (scene && isIndoor(scene)) return {};
  const temps = activeDayWeather(etat) ?? scene?.weather?.id;
  const visibilite = etat.travelPlan?.sea?.weather?.visibilite ?? scene?.visibilite?.id;
  return { ...(temps && { temps }), ...(visibilite && { visibilite }) };
}

/** L'heure, et si le groupe est en plein air : en voyage hors d'un combat, ou là où aucune scène n'est un intérieur. ADE II 04 l.167 */
export const circonstancesDuGroupe = (s: Pick<Jeu, 'gameTime' | 'travelPlan' | 'battle' | 'scene'>): CirconstancesDeLaMagie =>
  ({ gameTime: s.gameTime, pleinAir: (s.travelPlan !== null && !s.battle) || !s.scene || !isIndoor(s.scene) });
