/**
 * LA MESURE DES ROUTES : la longueur du tracé d'une route, à l'échelle de sa carte, et la distance que son trajet en tire.
 * LDB 51 l.178 ; MyEdO/game#5629
 */
import { arcsDesRoutes, auCadre, distancesDepuis, routesFrom } from './routesDuPlan';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import { garanti } from '../lib/garanti';
import { memoByRef } from './monde/sceneMemo';
import { cadreDe, noeudsDuCadre, type MapRoute, type WorldMap } from './worldMap';

/** Les points où passe la route `route` au cadre `cadre` de la carte `carte` (`MapRoute.points`) ; aucun hors du sien (`cadreDe`). PUR. MyEdO/game#5629 */
export const pointsPosesDeLaRoute = (carte: WorldMap, route: MapRoute, cadre: IdDeRegion | null): NonNullable<MapRoute['points']> =>
  (route.points && cadreDe(carte, { route: route.id }) === cadre ? route.points : []);

/** La longueur, en unités du cadre (`CADRE`), de la route `route` au cadre `cadre` de la carte `carte`, entre ses `noeuds` et par
 *  ses points (`pointsPosesDeLaRoute`) ; 0 sans ses deux bouts. PUR. MyEdO/game#5629 */
export function longueurTracee(carte: WorldMap, route: MapRoute, cadre: IdDeRegion | null, noeuds: ReturnType<typeof noeudsDuCadre>): number {
  const [a, b] = [noeuds.get(route.a.id), noeuds.get(route.b.id)];
  if (!a || !b) return 0;
  const trace = [a.pos, ...pointsPosesDeLaRoute(carte, route, cadre), b.pos].map(auCadre);
  return trace.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - trace[i].x, q.y - trace[i].y), 0);
}

/** Les kilomètres, au moins un, de chaque route du monde (`cadreDe`) qui n'en pose pas (`MapRoute.km`) : la longueur de son
 *  tracé (`longueurTracee`) à l'échelle de la carte (`WorldMap.echelle`) ; aucun sans échelle. MyEdO/game#5629 */
const kmMesures = memoByRef((carte: WorldMap): ReadonlyMap<string, number> => {
  const { echelle } = carte;
  if (echelle === undefined) return new Map();
  const noeuds = noeudsDuCadre(carte, null);
  return new Map(carte.routes.filter((r) => r.km === undefined && cadreDe(carte, { route: r.id }) === null)
    .map((r) => [r.id, Math.max(1, Math.round(longueurTracee(carte, r, null, noeuds) * echelle))]));
});

/** Les kilomètres que mesure le tracé de la route `route` de la carte `carte` (`kmMesures`) ; `undefined` quand elle pose les
 *  siens, ou qu'une carte en cours d'édition n'en mesure aucun. PUR. MyEdO/game#5629 */
export const kmDuTrace = (carte: WorldMap, route: Pick<MapRoute, 'id'>): number | undefined => kmMesures(carte).get(route.id);

/** La distance de la route `route` de la carte `carte`, en kilomètres, en milles par la mer (`routeEnMer`) : la sienne
 *  (`MapRoute.km`), sinon celle de son tracé (`kmDuTrace`). PUR. LDB 51 l.178 ; MyEdO/game#5629 */
export const kmDeLaRoute = (carte: WorldMap | null, route: Pick<MapRoute, 'id' | 'km'>): number =>
  route.km ?? garanti(kmDuTrace(garanti(carte, route.id, 'carte de la route'), route), route.id, 'distance de la route');

/** Les lieux de la carte `map` que ses routes relient à `depuis`, lui compris, du plus proche au plus lointain en
 *  kilomètres (`distancesDepuis`), à égalité par id. PUR. */
export const lieuxParDistance = (map: WorldMap, depuis: IdDeLieu): IdDeLieu[] =>
  [...distancesDepuis(depuis, (l) => arcsDesRoutes(routesFrom(map, l), l, (r) => kmDeLaRoute(map, r))).distance]
    .sort(([a, x], [b, y]) => x - y || (a < b ? -1 : 1)).map(([l]) => l);
