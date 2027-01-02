/** Les routes d’une carte : partir, joindre, mesurer une distance. */
import type { IdDeLieu } from '../lib/idDeLieu';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition, objetsQuiCouvrent, type ConditionCtx } from '../engine/conditionsDuFlux';
import { refusDAcces } from '../engine/flowCore';
import { lignee, type MapPlace, type MapRoute, regionDe, type WorldMap } from './worldMap';

/** Routes EMPRUNTABLES depuis un lieu : reliées à `placeId`, — si à sens unique (`from`) — initiables
 *  depuis lui, et PRATICABLES (`MapRoute.when`). Une route `from` reliant les deux mêmes ports que sa
 *  jumelle n'est offerte QUE dans son sens. `ctx` (fabriqué chez l'appelant — `condCtx`, `bourseFlow.ts`)
 *  absent : aucune évaluation, toutes les routes reliées sont rendues.
 *
 *  Lecteur du VOYAGE : le moteur ne propose jamais un trajet fermé, et n'en démarre jamais un —
 *  `partirEnVoyage` (`travelFlow.ts`) réévalue `when` au départ, au même niveau que le sens unique `from`.
 *  La VUE lit `routesEtat`, qui rend aussi les trajets fermés — le joueur doit VOIR qu'il ne peut plus
 *  y aller (et pourquoi). */
export function routesFrom(map: WorldMap, placeId: IdDeLieu, ctx?: ConditionCtx): MapRoute[] {
  return map.routes.filter(
    (r) =>
      (r.a.id === placeId || r.b.id === placeId) &&
      (r.from == null || r.from.id === placeId) &&
      (ctx == null || refusDAcces(r, ctx) === null),
  );
}

/** ÉTAT des routes d'un lieu pour la VUE : les MÊMES routes reliées/initiables que `routesFrom`, mais
 *  TOUTES rendues, chacune avec son verdict de praticabilité (`ouverte`). Un trajet fermé reste à
 *  l'écran en affordance refusée (`MapRoute.refus`, `GatedAction`) ; c'est le seul lecteur qui expose
 *  les routes fermées — le VOYAGE consomme `routesFrom`. `ctx` absent : tout est ouvert. */
export function routesEtat(
  map: WorldMap,
  placeId: IdDeLieu,
  ctx?: ConditionCtx,
): { route: MapRoute; ouverte: boolean }[] {
  return map.routes
    .filter((r) => (r.a.id === placeId || r.b.id === placeId) && (r.from == null || r.from.id === placeId))
    .map((r) => ({ route: r, ouverte: ctx == null || refusDAcces(r, ctx) === null }));
}

/** Les routes de la carte `map` dont le lieu `placeId` est un bout, dans un sens ou dans l'autre. PUR. */
export const routesDuLieu = (map: Pick<WorldMap, 'routes'>, placeId: IdDeLieu): MapRoute[] => map.routes.filter((r) => r.a.id === placeId || r.b.id === placeId);

/** Lieux EXISTANTS de la carte pour l'acteur du contexte `ctx`, son brouillard — frère NŒUD de `routesFrom` : source
 *  unique de la liste de lieux offerte au joueur (rendu, cadrage) et des lieux qu'un acteur connaît. Un lieu y est quand
 *  son `MapPlace.when` est vrai, ou qu'un objet porté par l'effectif de sa compagnie (`ConditionCtx.compagnie.porteurs`)
 *  le couvre (`objetsQuiCouvrent`) : une route dont il est un bout, une région de sa lignée ; ou qu'une rumeur le lui fait
 *  connaître (`ConditionCtx.compagnie.lieuxDits`). `ctx` absent : aucune évaluation, tous les lieux sont rendus.
 *  EDOC 053 l.37 ; MyEdO/game#7023 ; MyEdO/game#7128 */
export function visiblePlaces(map: WorldMap, ctx?: ConditionCtx): MapPlace[] {
  const porteurs = ctx?.compagnie?.porteurs ?? [];
  const couvert = (p: MapPlace) => objetsQuiCouvrent(porteurs, {
    routes: routesDuLieu(map, p.id).map((r) => r.id),
    regions: lignee(map, regionDe(map, { lieu: p.id })).map((r) => r.id),
  }).some(({ items }) => items.length > 0);
  return map.places.filter((p) =>
    p.when == null || ctx == null || evalCondition(p.when, ctx, catalogueDu({ catalogue: ctx.monde?.cat })) || couvert(p) || ctx.compagnie?.lieuxDits.includes(p.id),
  );
}

/** Le prédicat des routes du lieu `lieu` CONNUES de l'acteur du contexte `ctx` : leur autre bout (`otherEnd`) est dans
 *  son brouillard (`visiblePlaces`) ; le lieu où il se tient lui est connu par sa présence. Seule règle de
 *  `routesConnues` et de `routesCliquables`. MyEdO/game#7023 */
function autreBoutConnu(map: WorldMap, lieu: IdDeLieu, ctx: ConditionCtx | undefined): (r: MapRoute) => boolean {
  const visibles = new Set(visiblePlaces(map, ctx).map((p) => p.id));
  return (r) => visibles.has(otherEnd(r, lieu));
}

/** Routes que l'acteur du contexte `ctx` emprunte depuis `lieu` (`routesFrom`) et qu'il connaît (`autreBoutConnu`).
 *  Porte unique des routes qu'un acteur choisit : l'offre d'ordres et le Dijkstra de l'IA (`routesOuvertes`), et le départ
 *  du groupe (`refusDeDepart`, `travelFlow.ts`). MyEdO/game#7023 */
export function routesConnues(map: WorldMap, lieu: IdDeLieu, ctx: ConditionCtx): MapRoute[] {
  return routesFrom(map, lieu, ctx).filter(autreBoutConnu(map, lieu, ctx));
}

/** Routes que la carte du monde TRACE et rend cliquables depuis `placeId`, dans l'ordre de `map.routes` : offertes par
 *  `routesEtat` (ouvertes ou fermées-consultables) et connues (`autreBoutConnu`), la règle de `routesConnues`.
 *  Lue par les vues de la carte et du lieu (`carteEnVue`, `lieuEnVue`) et par le refus d'ordonner une marche
 *  (`refusDOrdonner`, `tourDeCampagne/ordres.ts`). */
export function routesCliquables(map: WorldMap, placeId: IdDeLieu, ctx?: ConditionCtx): { route: MapRoute; ouverte: boolean }[] {
  const connue = autreBoutConnu(map, placeId, ctx);
  return routesEtat(map, placeId, ctx).filter((e) => connue(e.route));
}

/** L'autre extrémité d'une route. */
export function otherEnd(route: MapRoute, placeId: IdDeLieu): IdDeLieu {
  return route.a.id === placeId ? route.b.id : route.a.id;
}

/** Les distances depuis le nœud `depart` (Dijkstra sur les arcs `voisins(noeud)`, chacun vers son nœud à son coût,
 *  nœuds égaux à distance pris par id), l'arc d'entrée de chaque nœud atteint (`precedent`) et l'arc du premier pas vers
 *  lui (`premierPas`), sans jamais entrer dans un nœud de `evites` ; sous `arrivee`, le parcours s'arrête à elle, les nœuds plus
 *  lointains restant provisoires. PUR. */
export function distancesDepuis<N extends string, A>(
  depart: N, voisins: (noeud: N) => Iterable<{ noeud: N; cout: number; arc: A }>, evites: ReadonlySet<N> = new Set(), arrivee?: N,
): { distance: Map<N, number>; precedent: Map<N, A>; premierPas: Map<N, A> } {
  const distance = new Map<N, number>([[depart, 0]]);
  const precedent = new Map<N, A>();
  const premierPas = new Map<N, A>();
  const atteints = new Set<N>();
  for (;;) {
    let ici: N | undefined;
    for (const [noeud, d] of distance) {
      if (atteints.has(noeud)) continue;
      if (ici === undefined || d < distance.get(ici)! || (d === distance.get(ici)! && noeud < ici)) ici = noeud;
    }
    if (ici === undefined || ici === arrivee) return { distance, precedent, premierPas };
    atteints.add(ici);
    for (const { noeud: la, cout, arc } of voisins(ici)) {
      const d = distance.get(ici)! + cout;
      if (evites.has(la) || atteints.has(la) || (distance.has(la) && distance.get(la)! <= d)) continue;
      distance.set(la, d);
      precedent.set(la, arc);
      premierPas.set(la, premierPas.get(ici) ?? arc);
    }
  }
}

/** Les arcs des routes `routes` qui partent du lieu `lieu`, chacune vers son autre bout (`otherEnd`) au coût
 *  `cout(route)` : les voisins d'un lieu pour `distancesDepuis`. PUR. */
export const arcsDesRoutes = (routes: readonly MapRoute[], lieu: IdDeLieu, cout: (route: MapRoute) => number) =>
  routes.map((r) => ({ noeud: otherEnd(r, lieu), cout: cout(r), arc: r }));


// ── Cadre du plan de la carte ─────────────────────────────────────────────────────────────
/** Le cadre de la carte, en unités du viewBox. */
export const CADRE = { w: 100, h: 64 } as const;

/** Les unités de la position d'un lieu (`MapPlace.pos`, en % du cadre) que vaut le côté du cadre de l'élément `Plan`
 *  (0..1 sur chaque axe) : le point `(u, v)` de ce cadre est la position `(u, v) × UNITES_DU_PLAN_DE_CARTE`. */
export const UNITES_DU_PLAN_DE_CARTE = 100;

/** Le point `p` en unités de la position d'un lieu, porté au cadre de la carte (`CADRE`), où les distances se mesurent. */
export const auCadre = (p: { x: number; y: number }): { x: number; y: number } => ({ x: (p.x * CADRE.w) / UNITES_DU_PLAN_DE_CARTE, y: (p.y * CADRE.h) / UNITES_DU_PLAN_DE_CARTE });

/** Le point `q` du cadre de la carte (`CADRE`), en unités de la position d'un lieu : l'inverse d'`auCadre`. */
export const enPosition = (q: { x: number; y: number }): { x: number; y: number } => ({ x: (q.x * UNITES_DU_PLAN_DE_CARTE) / CADRE.w, y: (q.y * UNITES_DU_PLAN_DE_CARTE) / CADRE.h });

/** La largeur du symbole d'un lieu (`PlanDeLaCarte.symbole`), en fraction de la largeur du plan. */
export const LARGEUR_DU_SYMBOLE = 0.042;

/** Le rayon, en unités du cadre de la carte (`CADRE`), sous lequel un point touche un lieu, une pose, un sommet ou un
 *  point du décor : la demi-largeur du symbole d'un lieu (`LARGEUR_DU_SYMBOLE`, fraction de la largeur du plan, que vaut
 *  `CADRE.w`). */
export const RAYON_DU_LIEU = (LARGEUR_DU_SYMBOLE * CADRE.w) / 2;
