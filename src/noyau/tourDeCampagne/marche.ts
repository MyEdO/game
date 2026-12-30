import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { RaisonDuRefus } from '../../engine/journal';
import { compagnieParId } from '../compagnies';
import { cadreDe, enVille, otherEnd, routesConnues } from '../worldMap';
import type { MapRoute } from '../worldMap';
import { conditionCtxDe } from '../bourseFlow';
import { refusDEntrer } from '../entree';
import { devisDeTrajet, parLesEaux, refusDuTrajet, vitesseAPied } from '../travelFlow';
import { marcheursDe } from '../voyageursDuTrajet';
import type { DevisDeTrajet } from '../travelFlow';
import type { TravelMode } from '../../engine/travel';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDuSiege } from '../placeAssiegee';
import { memoParValeur } from '../../lib/memoParIdentite';
import type { OrdreDeCampagne } from './etat';

/** Le refus de la marche de la compagnie `id` par la route `route` depuis `lieu` au mode `mode`, à l'allure
 *  `heuresParJour` : le siège qui ferme son départ ou son arrivée (`refusDuSiege`), puis le verdict du trajet (`refusDuTrajet`), passage payé compris, et le membre qui refuse d'embarquer (`refusDEntrer`) ; `null` : elle marche. Verdict UNIQUE
 *  de la marche, de l'offre d'ordres, du refus d'`ordonner`, de la résolution du tour et du Dijkstra de l'IA. PUR. */
export const refusDeLaMarche = (s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, heuresParJour?: number, aPied?: number): RaisonDuRefus | null =>
  refusDuSiege(s, id, lieu, otherEnd(route, lieu)) ?? refusDuTrajet(s, { compagnie: id }, route, lieu, mode, { hoursPerDay: heuresParJour }, aPied)
  ?? (parLesEaux(route, mode, catalogueDu(s)) ? refusDEntrer(s, 'eaux', marcheursDe(s, { compagnie: id })) : null);

/** Chaque mode de la route `route`, puis la selle, hors mer. */
const modesCandidats = (route: MapRoute): TravelMode[] => [...new Set<TravelMode>([...route.modes, 'monture'])].filter((m) => m !== 'mer');

/** Les modes où la compagnie `id` peut voyager par la route `route` depuis `lieu`, à l'allure `heuresParJour` : ceux
 *  de la route (`modesCandidats`, plan § 3.14) que sa marche admet (`refusDeLaMarche`), dans cet ordre.
 *  Plan § 3.18 ; PUR. */
export function modesDeLaCompagnie(s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, heuresParJour?: number, aPied?: number): TravelMode[] {
  return modesCandidats(route).filter((m) => refusDeLaMarche(s, id, route, lieu, m, heuresParJour, aPied) === null);
}

/** Les routes d'un lieu que la compagnie `id` connaît (`routesConnues`), ouvertes à elle par au moins un mode
 *  (`modesDeLaCompagnie`), à sa vitesse à pied `aPied` (`vitesseAPied`) ; ses conditions lues une fois pour tous les
 *  lieux. MyEdO/game#7023 ; MyEdO/game#5982 */
export function routesOuvertes(s: Jeu, id: IdDeCompagnie, aPied: number = vitesseAPied(s, { compagnie: id })): (lieu: IdDeLieu) => MapRoute[] {
  const { worldMap } = s;
  if (!worldMap) return () => [];
  const ctx = conditionCtxDe(s, id);
  return memoParValeur((lieu: IdDeLieu) => routesConnues(worldMap, lieu, ctx).filter((r) => modesCandidats(r).some((m) => refusDeLaMarche(s, id, r, lieu, m, undefined, aPied) === null)));
}

/** Le devis du voyage de la compagnie `id` par la route `route` depuis `lieu` au mode `mode`, à l'allure `heuresParJour` :
 *  le devis du trajet de la compagnie (`devisDeTrajet`), à sa vitesse à pied `aPied`. */
export const devisDeMarche = (s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, heuresParJour?: number, aPied?: number): DevisDeTrajet =>
  devisDeTrajet(s, { compagnie: id }, route, lieu, mode, { hoursPerDay: heuresParJour }, aPied);

/** La compagnie `id` marche-t-elle par la route `route` jusqu'à `vers` sans prendre le tour : ses deux bouts d'une même
 *  région à plan (`cadreDe`), en ville (`enVille`), hors du site de son expédition, que le tour visite
 *  (`Compagnie.pilotage.expedition`). Valeur maison du tour. PUR. MyEdO/game#7024 */
export function marcheSurLeChamp(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, route: MapRoute, vers: IdDeLieu): boolean {
  const expedition = compagnieParId(s, id)?.pilotage?.expedition;
  return cadreDe(s.worldMap, { route: route.id }) !== null && [route.a.id, route.b.id].every((lieu) => enVille(s.worldMap, { lieu }, catalogueDu(s)))
    && !(expedition && !expedition.visitee && expedition.site === vers);
}

/** Les ordres qui font marcher : par une route, ou du camp jusqu'à un lieu. */
export type OrdreDuCamp = Extract<OrdreDeCampagne, { verbe: 'sortir' | 'camper' }>;
