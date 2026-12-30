/** Le courant d'une route fluviale (`MapRoute.aval`, `MapRoute.sansCourant`), et ce qu'il change à la vitesse d'un bateau
 *  (`regles.json › courant-des-rivieres`). LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { MapRoute } from './worldMap';

/** Le sens d'un trajet parti de `depuis` sur l'eau de `route` ; `undefined` sur une eau sans courant. */
export const sensDuCourant = ({ aval }: Pick<MapRoute, 'aval'>, depuis: IdDeLieu): 'aval' | 'amont' | undefined =>
  aval && (aval.id === depuis ? 'amont' : 'aval');

/** La vitesse d'un bateau qui va à `vitesse` en eau morte, parti de `depuis` sur `route`. LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 */
export function auCourant(vitesse: number, route: Pick<MapRoute, 'aval'>, depuis: IdDeLieu, cat: Catalogue): number {
  const sens = sensDuCourant(route, depuis), taux = entreeDe('regles', 'courant-des-rivieres', cat)?.courant;
  return sens && taux ? vitesse * (1 + (sens === 'aval' ? taux.aval : -taux.amont) / 100) : vitesse;
}
