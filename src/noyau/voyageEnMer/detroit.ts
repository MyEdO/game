import type { TravelPlan } from '../devisDeTrajet';
import { RULE_REF } from '../../engine/ruleRefs';
import { directionOpposee, windAspect, sectionDuVent } from '../../engine/navigationAuVent';
import type { WindAspect } from '../../engine/navigationAuVent';
import { seaMilesPerDay } from '../../engine/seaNavigation';
import { findStrait } from '../../engine/seaPerils';
import type { StraitDef } from '../../engine/seaPerils';
import { shipHasNavalTrait, hullNavalTraits } from '../../engine/navalTraits';
import type { LigneDeDR } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { garanti } from '../../lib/garanti';
import { entreeDeJalon } from '../../engine/journal';
import { patchSea, tell, meteoDuJour } from './journal';
import { mDeCroisiere } from './croisiere';

/** Le Détroit de la route de `trajet`, à défaut celui en cours, que nul n'a apaisé aujourd'hui, et le sens de son courant le long du trajet. MDG 67 l.37-47 */
export function detroitTraverse(get: Get, trajet?: TravelPlan): { def: StraitDef; sens: -1 | 0 | 1 } | undefined {
  const { travelPlan, worldMap, catalogue } = get();
  const plan = trajet ?? travelPlan;
  const { detroit, courantDuDetroit } = worldMap?.routes.find((r) => r.id === plan?.routeId) ?? {};
  if (!detroit || !courantDuDetroit || !plan?.sea || plan.sea.detroitDuJour === 'apaise') return undefined;
  return { def: garanti(findStrait(detroit.id, catalogue), detroit.id, 'Détroit'), sens: DRIFT_ALONG_ROUTE[windAspect(plan.sea.heading, directionOpposee(courantDuDetroit))] };
}

/** Les milles qu'un jour de courant du Détroit donne (> 0) ou prend au trajet. MDG 67 l.43 */
export const millesDuCourant = (get: Get, trajet?: TravelPlan): number => {
  const detroit = detroitTraverse(get, trajet);
  return detroit ? detroit.sens * Math.round(seaMilesPerDay(detroit.def.m, true, 0, get().catalogue)) : 0;
};

/** Le courant du Détroit entraîne le navire au M du Détroit, une fois par jour, avant sa Progression. MDG 67 l.43 */
export function entrainerDansLeDetroit(get: Get, set: Set): void {
  const { travelPlan: plan } = get();
  const detroit = detroitTraverse(get);
  if (!detroit || !plan?.sea || plan.sea.detroitDuJour) return;
  const { def } = detroit;
  const kmDone = Math.min(plan.km, Math.max(0, plan.kmDone + millesDuCourant(get)));
  set({ travelPlan: { ...plan, kmDone } });
  patchSea(get, set, { detroitDuJour: 'entraine' });
  tell(get, set, [entreeDeJalon({ flux: 'detroit', moment: 'courant', detroit: { id: def.id, nom: def.label }, milles: Math.round(kmDone - plan.kmDone) })]);
}

/** Ce que le Détroit traversé retire à un Test de Navigation. MDG 67 l.45-47 */
export const drDuDetroit = (get: Get): LigneDeDR[] => {
  const def = detroitTraverse(get)?.def;
  return def ? [{ label: dataLabel(def.label), famille: 'jet', dr: def.navDR, ref: RULE_REF['echouer-en-mer'] }] : [];
};

/** Sens de la dérive sous le vent le long du trajet, par vent relatif (MDG 63 l.98-106, l.130). */
const DRIFT_ALONG_ROUTE: Record<WindAspect, -1 | 0 | 1> = { arriere: 1, lateral: 0, face: -1 };

/** La dérive du jour sous le vent, voiles affalées : `derive` milles, `vent` leur sens le long du trajet, `milles` ceux qu'ils
 *  lui donnent (> 0) ou lui prennent, au plus jusqu'au départ. MDG 63 l.98-106, l.130 */
export function deriveSousLeVent(get: Get): { derive: number; vent: -1 | 0 | 1; milles: number } {
  const plan = get().travelPlan!;
  const sea = plan.sea!;
  const hull = plan.vehicle!;
  const mNormal = mDeCroisiere({ vehicleId: hull.creatureId, upgrades: hull.upgrades }, plan.vehicle!.voie, get().catalogue);
  const derive = Math.round(seaMilesPerDay(mNormal, true, 0, get().catalogue) * (sectionDuVent(get().catalogue).affaler.driftPctOfSpeed / 100));
  const vent = DRIFT_ALONG_ROUTE[windAspect(sea.heading, meteoDuJour(sea).windFrom)];
  return { derive, vent, milles: Math.max(-plan.kmDone, vent * derive) };
}

/** Le navire du voyage porte-t-il encore une Ancre ? MDG 63 l.130, l.134 */
export const porteUneAncre = (get: Get): boolean => shipHasNavalTrait(hullNavalTraits(get().travelPlan!.vehicle!, get().catalogue), 'ancre');

/** Pose les milles du jour et sa cause `affale`, qui l'emporte sur `avaries` quand les deux tombent le même jour : nuls `aLAncre`, sinon
 *  ceux de la dérive (`deriveSousLeVent`). MDG 63 l.130 */
export function poserLaDeriveSousLeVent(get: Get, set: Set, aLAncre: boolean): void {
  if (aLAncre) return patchSea(get, set, { milesToday: 0, causeDuJour: { cause: 'affale', ancre: true } });
  const { milles, derive, vent } = deriveSousLeVent(get);
  patchSea(get, set, { milesToday: milles, causeDuJour: { cause: 'affale', derive, vent } });
}
