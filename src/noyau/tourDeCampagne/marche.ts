import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie, IdDePossession } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { bateauxDeLaRoute } from '../bateauDuVoyage';
import { compagnieParId } from '../compagnies';
import {
  enVille,
  villeDuLieu,
} from '../worldMap';
import { otherEnd, routesConnues } from '../routesDuPlan';
import type { MapRoute } from '../worldMap';
import { conditionCtxDe } from '../bourseFlow';
import { devisDeTrajet, refusDuTrajet, vitesseAPied } from '../devisDeTrajet';
import type { DevisDeTrajet } from '../devisDeTrajet';
import { refusDEntrer } from '../entree';
import { parLesEaux } from '../travelFlow';
import { marcheursDe } from '../voyageursDuTrajet';
import type { TravelMode } from '../../engine/travel';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDuSiege } from '../placeAssiegee';
import { memoParValeur } from '../../lib/memoParIdentite';
import type { OrdreDeCampagne } from './etat';

/** Le refus de la marche de la compagnie `id` par la route `route` depuis `lieu` au mode `mode`, à l'allure
 *  `heuresParJour`, sur son bateau `bateau` : le siège qui ferme son départ ou son arrivée (`refusDuSiege`), puis le verdict du trajet (`refusDuTrajet`), passage payé compris, et le membre qui refuse d'embarquer (`refusDEntrer`) ; `null` : elle marche. Verdict UNIQUE
 *  de la marche, de l'offre d'ordres, du refus d'`ordonner`, de la résolution du tour et du Dijkstra de l'IA. PUR. */
export const refusDeLaMarche = (s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, heuresParJour?: number, aPied?: number, bateau?: IdDePossession): RaisonDuRefus | null =>
  refusDuSiege(s, id, lieu, otherEnd(route, lieu)) ?? refusDuTrajet(s, { compagnie: id }, route, lieu, mode, { hoursPerDay: heuresParJour, bateau }, aPied)
  ?? (parLesEaux(route, mode, catalogueDu(s)) ? refusDEntrer(s, 'eaux', marcheursDe(s, { compagnie: id })) : null);

/** Chaque mode de la route `route`, puis la selle, hors mer. */
const modesCandidats = (route: MapRoute): TravelMode[] => [...new Set<TravelMode>([...route.modes, 'monture'])].filter((m) => m !== 'mer');

/** Les modes où la compagnie `id` peut voyager par la route `route` depuis `lieu`, à l'allure `heuresParJour` : ceux
 *  de la route (`modesCandidats`, plan § 3.14) que sa marche admet (`refusDeLaMarche`), dans cet ordre.
 *  Plan § 3.18 ; PUR. */
export function modesDeLaCompagnie(s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, heuresParJour?: number, aPied?: number): TravelMode[] {
  return modesCandidats(route).filter((m) => refusDeLaMarche(s, id, route, lieu, m, heuresParJour, aPied) === null);
}

/** Une façon de faire une route : un mode, et le bateau à soi qui le porte. */
export interface FaconDeMarcher { mode: TravelMode; bateau?: IdDePossession }

/** Les façons dont la compagnie `id` peut faire la route `route` depuis `lieu` : ses modes (`modesDeLaCompagnie`), puis chacun de ses bateaux
 *  (`bateauxDeLaRoute`) que sa marche admet (`refusDeLaMarche`). PUR. MyEdO/game#8024 */
export const faconsDeLaCompagnie = (s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, heuresParJour?: number, aPied?: number): FaconDeMarcher[] => [
  ...modesDeLaCompagnie(s, id, route, lieu, heuresParJour, aPied).map((mode) => ({ mode })),
  ...bateauxDeLaRoute(s, id, route).filter((b) => refusDeLaMarche(s, id, route, lieu, b.vehicleId, heuresParJour, aPied, b.uid) === null).map((b) => ({ mode: b.vehicleId, bateau: b.uid })),
];

/** Les routes d'un lieu que la compagnie `id` connaît (`routesConnues`), ouvertes à elle d'au moins une façon
 *  (`faconsDeLaCompagnie`), à sa vitesse à pied `aPied` (`vitesseAPied`) ; ses conditions lues une fois pour tous les
 *  lieux. MyEdO/game#7023 ; MyEdO/game#5982 */
export function routesOuvertes(s: Jeu, id: IdDeCompagnie, aPied: number = vitesseAPied(s, { compagnie: id })): (lieu: IdDeLieu) => MapRoute[] {
  const { worldMap } = s;
  if (!worldMap) return () => [];
  const ctx = conditionCtxDe(s, id);
  return memoParValeur((lieu: IdDeLieu) => routesConnues(worldMap, lieu, ctx).filter((r) => modesCandidats(r).some((m) => refusDeLaMarche(s, id, r, lieu, m, undefined, aPied) === null)
    || bateauxDeLaRoute(s, id, r).some((b) => refusDeLaMarche(s, id, r, lieu, b.vehicleId, undefined, aPied, b.uid) === null)));
}

/** Le devis du voyage de la compagnie `id` par la route `route` depuis `lieu` au mode `mode`, à l'allure `heuresParJour` :
 *  le devis du trajet de la compagnie (`devisDeTrajet`), à sa vitesse à pied `aPied`, sur son bateau `bateau`. */
export const devisDeMarche = (s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu, mode: TravelMode, heuresParJour?: number, aPied?: number, bateau?: IdDePossession): DevisDeTrajet =>
  devisDeTrajet(s, { compagnie: id }, route, lieu, mode, { hoursPerDay: heuresParJour, bateau }, aPied);

/** La compagnie `id` marche-t-elle par la route `route` jusqu'à `vers` sans prendre le tour : ses deux bouts d'une même
 *  ville (`villeDuLieu`), aux seuls milieux de ville (`enVille`), hors du site de son expédition, que le tour visite
 *  (`Compagnie.pilotage.expedition`). Valeur maison du tour. PUR. MyEdO/game#7024 */
export function marcheSurLeChamp(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, route: MapRoute, vers: IdDeLieu): boolean {
  const expedition = compagnieParId(s, id)?.pilotage?.expedition;
  const ville = villeDuLieu(s.worldMap, route.a.id);
  return ville !== undefined && ville === villeDuLieu(s.worldMap, route.b.id) && [route.a.id, route.b.id].every((lieu) => enVille(s.worldMap, { lieu }, catalogueDu(s)))
    && !(expedition && !expedition.visitee && expedition.site === vers);
}

/** Les ordres qui font marcher : par une route, ou du camp jusqu'à un lieu. */
export type OrdreDuCamp = Extract<OrdreDeCampagne, { verbe: 'sortir' | 'camper' }>;
