import { poserLEtat } from '../engine/poseDesEtats';
import type { Banc } from './banc.testkit';

/** Pose sur la coque du trajet du banc l'État `id`, à `pions`, d'auteur `auteur` (le péril qui l'a causé), par la porte de pose ;
 *  rend ses faits. */
export function poserSurLaCoqueDuTrajet(banc: Banc, id: string, auteur: string | null = null, pions = 1): ReturnType<typeof poserLEtat> {
  const plan = banc.getState().travelPlan!;
  const vehicle = structuredClone(plan.vehicle!);
  const faits = poserLEtat<string>(vehicle, id, pions, banc.getState().catalogue, { auteur });
  banc.setState({ travelPlan: { ...plan, vehicle } });
  return faits;
}
