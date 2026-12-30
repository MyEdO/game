/** Le courant d'une route fluviale (`MapRoute.aval`, `MapRoute.courantNegligeable`, `MapRoute.sansCourant`) et la surcharge du
 *  bateau, et ce qu'ils changent à sa vitesse (`regles.json › courant-des-rivieres`). LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { navigationFluviale, type SensDuCourant } from '../engine/riverNavigation';
import type { CargoOverload } from '../engine/seaVoyage';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { MapRoute } from './worldMap';

/** Le sens d'un trajet parti de `depuis` sur l'eau de `route` ; `undefined` sur une eau sans courant. */
export const sensDuCourant = ({ aval }: Pick<MapRoute, 'aval'>, depuis: IdDeLieu): SensDuCourant | undefined =>
  aval && (aval.id === depuis ? 'amont' : 'aval');

/** La vitesse d'un bateau qui va à `vitesse` en eau morte, parti de `depuis` sur `route`, sa cale au palier `cale` : vers
 *  l'amont, la plus grande des deux pertes. LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
export function auCourant(vitesse: number, route: Pick<MapRoute, 'aval' | 'courantNegligeable'>, depuis: IdDeLieu, cat: Catalogue, cale?: Pick<CargoOverload, 'palierId'>): number {
  const sens = route.courantNegligeable ? undefined : sensDuCourant(route, depuis), taux = entreeDe('regles', 'courant-des-rivieres', cat)?.courant;
  if (!taux) return vitesse;
  const rang = navigationFluviale(cat).surcharge.paliers.findIndex(({ id }) => id === cale?.palierId) + 1;
  const surcharge = taux.surcharge ? Math.min(taux.surcharge.plafond, rang * taux.surcharge.parPalier) : 0;
  const change = sens === 'amont' ? -Math.max(taux.amont, surcharge) : (sens ? taux.aval : 0) - surcharge;
  return vitesse * (1 + change / 100);
}
