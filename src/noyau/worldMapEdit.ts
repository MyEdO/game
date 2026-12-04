/**
 * ÉCRIVAINS de la carte du monde (WorldMap → WorldMap) — ceux de l'éditeur, dont la carte vit hors du
 * store. Les lectures de jeu (routes offertes, lieux visibles, services) vivent dans `./worldMap`.
 * Chaque écrivain rend une NOUVELLE carte ; un refus rend la carte reçue, inchangée. L'id d'un lieu ou
 * d'une route neuve vient de l'hôte (#2817).
 */
import { idDeLieuSchema, idDEtablissementSchema } from '../data/schemas/grammaire/lieu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { uniqueSlugId } from '../data/schemas/slug';
import { offreDAubergeSchema } from '../data/schemas/grammaire/hebergement';
import { choixDuNoeud } from './codex/editFields';
import type { TravelMode } from '../engine/travel';
import { t } from '../i18n';
import {
  estUnHebergement,
  nomDuPoi,
  offresDeLAubergeDeScene,
  offresDuType,
  placeServices,
  sceneAubergeOffer,
  SERVICE_CITE,
  UNITES_DU_PLAN_DE_CARTE,
  type MapPlace,
  type MarcheDAuteur,
  type MapRoute,
  type MapRouteTrace,
  type OffreDAuberge,
  type PlacePoi,
  type PlaceService,
  type Acces,
  type RoutePeril,
  type WorldMap,
} from './worldMap';
import type { Scene } from './monde/scene';
import type { DecorDeCarte, PoseDeCarte, TraceDeCarte, ZoneDeCarte } from '../data/schemas/grammaire/decor';
import { hash32 } from '../lib/hash';
import { NATURE_DES_MOTIFS } from '../data/schemas/motifs';

type Pos = MapPlace['pos'];

/** Bornes d'une position de lieu, en % du canvas de la carte. */
export const BORNES_DE_CARTE = { x: { min: 2, max: 98 }, y: { min: 4, max: 96 } } as const;

/** Route d'une liaison neuve. */
const ROUTE_PAR_DEFAUT: Pick<MapRouteTrace, 'km' | 'modes'> = { km: 10, modes: ['pied'] };

/** Péripétie d'auteur neuve d'une route. */
export const peripetieNeuve = (): RoutePeril => ({ label: 'Péripétie', chancePct: 10, effects: [] });

/** Port maritime neuf d'un lieu : petit port de production côtière. */
export const portNeuf = (): NonNullable<MapPlace['port']> => ({ taille: 2, richesse: 2, production: [] });

/** Marché terrestre neuf d'un lieu ; sa Taille et sa Richesse sont celles du lieu (`tailleDuLieu`, `richesseDuLieu`). */
export const marcheNeuf = (): MarcheDAuteur => ({ produits: [] });

/** Écart sous lequel deux lieux se chevauchent, et pas du décalage d'un ajout au même point. */
const CHEVAUCHEMENT = 4;
const DECALAGE = 8;

/** `v` plafonné aux bornes `b`. */
const plafonne = (v: number, b: { min: number; max: number }) => Math.max(b.min, Math.min(b.max, v));
const borne = (v: number, b: { min: number; max: number }) => Math.round(plafonne(v, b));

/** Position plafonnée aux bornes de la carte, arrondie au point entier. */
function dansLesBornes(pos: Pos): Pos {
  return { x: borne(pos.x, BORNES_DE_CARTE.x), y: borne(pos.y, BORNES_DE_CARTE.y) };
}

export type PatchDeCarte = Partial<Pick<WorldMap, 'label' | 'params'>>;
export type PatchDeLieu = Partial<Omit<MapPlace, 'id'>>;
export type PatchDeRoute = Partial<Omit<MapRouteTrace, 'id' | 'a' | 'b'>> | Acces;

export function majCarte(map: WorldMap, patch: PatchDeCarte): WorldMap {
  return { ...map, ...patch };
}

/** Patch d'un lieu ; une position posée est plafonnée aux bornes de la carte. */
export function majLieu(map: WorldMap, id: string, patch: PatchDeLieu): WorldMap {
  const p = patch.pos ? { ...patch, pos: dansLesBornes(patch.pos) } : patch;
  return { ...map, places: map.places.map((x) => (x.id === id ? { ...x, ...p } : x)) };
}

/** Patch d'une route ; des modes vidés retombent sur ceux d'une liaison neuve. Refusé s'il retire un mode
 *  qui porte un billet : la route n'offrirait plus le véhicule de son billet (`fautesDuBillet`,
 *  `data/schemas/defs-scenes/worldmap.ts`). */
export function majRoute(map: WorldMap, id: string, patch: PatchDeRoute): WorldMap {
  const p = 'modes' in patch && patch.modes?.length === 0 ? { ...patch, modes: [...ROUTE_PAR_DEFAUT.modes] } : patch;
  const route = map.routes.find((r) => r.id === id);
  const modes = 'modes' in p ? p.modes : undefined;
  if (route && modes && Object.keys(route.billets ?? {}).some((mode) => !modes.includes(mode as TravelMode))) return map;
  return { ...map, routes: map.routes.map((r) => (r.id === id ? ({ ...r, ...p } as MapRoute) : r)) };
}

/** Bornes d'une position de point d'intérêt (`PlacePoi.pos`), en % du plan de son lieu. */
export const BORNES_DU_PLAN_DE_LIEU = { x: { min: 0, max: 100 }, y: { min: 0, max: 100 } } as const;

/** Les points d'intérêt du lieu `lieu` de la carte `map` devenus `f(poi)`, une liste vidée retirée ; refusé pour un lieu
 *  inconnu. */
function surLesPoints(map: WorldMap, lieu: string, f: (poi: readonly PlacePoi[]) => PlacePoi[]): WorldMap {
  const place = map.places.find((p) => p.id === lieu);
  if (!place) return map;
  const poi = f(place.poi ?? []);
  return majLieu(map, lieu, { poi: poi.length ? poi : undefined });
}

/** Pose le point d'intérêt `poi` au plan du lieu `lieu`, sa position plafonnée aux bornes du plan
 *  (`BORNES_DU_PLAN_DE_LIEU`). Refusé pour un id qu'un point de la carte porte déjà. */
export function ajouterPoi(map: WorldMap, lieu: string, poi: PlacePoi): WorldMap {
  if (map.places.some((p) => p.poi?.some((x) => x.id === poi.id))) return map;
  return surLesPoints(map, lieu, (liste) => [...liste, { ...poi, pos: { x: borne(poi.pos.x, BORNES_DU_PLAN_DE_LIEU.x), y: borne(poi.pos.y, BORNES_DU_PLAN_DE_LIEU.y) } }]);
}

/** Pose le point d'intérêt `id` du lieu `lieu` à `pos`, plafonnée aux bornes du plan (`BORNES_DU_PLAN_DE_LIEU`). */
export function deplacerPoi(map: WorldMap, lieu: string, id: string, pos: Pos): WorldMap {
  const ici = { x: borne(pos.x, BORNES_DU_PLAN_DE_LIEU.x), y: borne(pos.y, BORNES_DU_PLAN_DE_LIEU.y) };
  return surLesPoints(map, lieu, (liste) => liste.map((x) => (x.id === id ? { ...x, pos: ici } : x)));
}

/** Retire le point d'intérêt `id` du lieu `lieu`. */
export function retirerPoi(map: WorldMap, lieu: string, id: string): WorldMap {
  return surLesPoints(map, lieu, (liste) => liste.filter((x) => x.id !== id));
}

/** La cible d'un point d'intérêt : une scène, nommée par son `label`, ou un service résolu du lieu, nommé par ce service
 *  (`nomDuPoi`). #4277 */
export type CibleDuPoi = Pick<Extract<PlacePoi, { sceneId: object }>, 'label' | 'sceneId'> | Pick<Extract<PlacePoi, { service: object }>, 'service'>;

/** Le point d'intérêt `id` du lieu `lieu` tourné vers `cible`, son identifiant, sa position et son icône gardés. #4277 */
export function ciblerPoi(map: WorldMap, lieu: string, id: string, cible: CibleDuPoi): WorldMap {
  return surLesPoints(map, lieu, (liste) => liste.map((x) => (x.id === id ? { id: x.id, pos: x.pos, ...(x.icon ? { icon: x.icon } : {}), ...cible } : x)));
}

/** Les types d'établissement qu'un lieu déclare (`MapPlace.services`) : chaque entrée du catalogue `lieux-services.json`
 *  hors du port et du marché, que le lieu porte en profil (`MapPlace.port`, `MapPlace.market`). #4277 */
export const typesDEtablissement = (cat: Catalogue = catalogueDuProcessus()) => (cat['lieux-services.json'] ?? []).filter((sv) => sv.id !== SERVICE_CITE.port && sv.id !== SERVICE_CITE.marche);

/** Le patch du lieu `lieu` où un établissement neuf du type `kind` s'ajoute à ses services, sous un identifiant dérivé du
 *  type qu'aucun service du lieu ne porte, déclaré ou automatique (`uniqueSlugId`, `placeServices`). #4277 */
export function etablissementAjoute(lieu: MapPlace, kind: PlaceService['kind']['id'], cat: Catalogue = catalogueDuProcessus()): PatchDeLieu {
  const pris = new Set(placeServices(lieu, undefined, cat).map((sv) => sv.id));
  const neuf: PlaceService = { id: idDEtablissementSchema.parse(uniqueSlugId(kind, pris)), kind: { id: kind } };
  return { services: [...(lieu.services ?? []), neuf] };
}

/** Le point d'intérêt du lieu `lieu` qui vise son service `id` (`PlacePoi.service`), le premier. */
const poiQuiVise = (lieu: MapPlace, id: string): PlacePoi | undefined => lieu.poi?.find((p) => p.service?.id === id);

/** Ce qui refuse de retirer l'établissement `id` du lieu `lieu` : le point d'intérêt qui le vise (`poiQuiVise`), dit ;
 *  `undefined` sans lui. #4277 */
export function refusDeRetirerLEtablissement(lieu: MapPlace, id: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const poi = poiQuiVise(lieu, id);
  return poi && t('ecran.editeur.lieu.etablissement.vise', { poi: nomDuPoi(poi, placeServices(lieu, undefined, cat)) });
}

/** Le patch du lieu `lieu` où son établissement `id` est retiré, la liste vidée retirée ; refusé (`undefined`) tant
 *  qu'un point d'intérêt le vise (`poiQuiVise`). #4277 */
export function etablissementRetire(lieu: MapPlace, id: string): PatchDeLieu | undefined {
  if (poiQuiVise(lieu, id)) return undefined;
  const services = (lieu.services ?? []).filter((sv) => sv.id !== id);
  return { services: services.length ? services : undefined };
}

/** Les offres d'auberge d'un hébergement : celles qu'il vend (`vendues`) et celles de son type (`duType`), à la source
 *  desquelles une offre s'ajoute. Le niveau commun de l'établissement d'un lieu (`offresDeLHebergement`) et de la scène
 *  (`offresDeLaScene`). #4277 #5149 */
interface OffresDUnHebergement {
  vendues: readonly OffreDAuberge[];
  duType: readonly OffreDAuberge[];
}

/** Ajouter ou retirer une offre d'auberge, par son id (`offresChangees`). */
export type ChangementDOffre = { ajouter: OffreDAuberge['id'] } | { retirer: OffreDAuberge['id'] };

/** Les offres d'auberge vendues par l'hébergement `h` ou proposées par son type, aux libellés du schéma (`offreDAubergeSchema`). #4277 */
export function offresAuChoix(h: OffresDUnHebergement, cat: Catalogue = catalogueDuProcessus()): { id: OffreDAuberge['id']; libelle: string; vendue: boolean }[] {
  return choixDuNoeud(offreDAubergeSchema.shape.id, cat)!.flatMap(({ valeur, libelle }) => {
    const id = valeur as OffreDAuberge['id'];
    const vendue = h.vendues.some((offre) => offre.id === id);
    return vendue || h.duType.some((offre) => offre.id === id) ? [{ id, libelle, vendue }] : [];
  });
}

/** Les offres que vend l'hébergement `h` après le changement `c` : l'offre ajoutée à la source de cette offre de son type
 *  (`duType`), sans prix ni risque propres, ou l'offre retirée, une liste vidée gardée : il ne vend alors rien ; refusé
 *  (`undefined`) pour une offre qu'il vend déjà ou que son type ne porte pas, ou une offre retirée qu'il ne vend pas. #4277 */
export function offresChangees(h: OffresDUnHebergement, c: ChangementDOffre): OffreDAuberge[] | undefined {
  if ('retirer' in c) return h.vendues.some((o) => o.id === c.retirer) ? h.vendues.filter((o) => o.id !== c.retirer) : undefined;
  const duType = h.duType.find((o) => o.id === c.ajouter);
  return !duType || h.vendues.some((o) => o.id === c.ajouter) ? undefined : [...h.vendues, { id: c.ajouter, source: duType.source }];
}

/** Les offres de l'établissement `id` du lieu `lieu` : celles qu'il déclare, sinon celles de son type (`offresDuType`) ;
 *  `undefined` pour un établissement absent ou qui n'héberge pas (`estUnHebergement`). */
function offresDeLHebergement(lieu: MapPlace, id: string, cat: Catalogue): OffresDUnHebergement | undefined {
  const service = lieu.services?.find((sv) => sv.id === id);
  if (!service || !estUnHebergement(service, cat)) return undefined;
  const duType = offresDuType(service.kind.id, cat);
  return { vendues: service.rest?.offres ?? duType, duType };
}

/** Les offres de l'auberge de la scène `scene` : celles qu'elle déclare (`rest.offres`), sinon celles de l'auberge de
 *  scène (`offresDeLAubergeDeScene`) ; `undefined` pour une scène qui n'offre pas l'auberge (`sceneAubergeOffer`). #5149 */
export function offresDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus()): OffresDUnHebergement | undefined {
  if (!sceneAubergeOffer(scene)) return undefined;
  const duType = offresDeLAubergeDeScene(cat);
  return { vendues: scene.rest?.offres ?? duType, duType };
}

/** Chaque offre d'auberge vendue ou non par l'établissement `id` du lieu `lieu` (`offresAuChoix`) ; `undefined` pour un
 *  établissement absent ou qui n'héberge pas. #4277 */
export function offresDeLEtablissement(lieu: MapPlace, id: string, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof offresAuChoix> | undefined {
  const h = offresDeLHebergement(lieu, id, cat);
  return h && offresAuChoix(h, cat);
}

/** Le patch du lieu `lieu` où son établissement `id` vend ses offres changées par `c` (`offresChangees`) ; refusé
 *  (`undefined`) pour un établissement absent ou qui n'héberge pas, ou quand le changement est refusé. #4277 */
function surLesOffres(lieu: MapPlace, id: string, c: ChangementDOffre, cat: Catalogue): PatchDeLieu | undefined {
  const h = offresDeLHebergement(lieu, id, cat);
  const offres = h && offresChangees(h, c);
  if (!offres) return undefined;
  return { services: lieu.services!.map((sv) => (sv.id === id ? { ...sv, rest: { ...sv.rest, offres } } : sv)) };
}

/** Le patch du lieu `lieu` où son établissement `id` vend en plus l'offre `offre` (`surLesOffres`). #4277 */
export const offreAjoutee = (lieu: MapPlace, id: string, offre: OffreDAuberge['id'], cat: Catalogue = catalogueDuProcessus()): PatchDeLieu | undefined => surLesOffres(lieu, id, { ajouter: offre }, cat);

/** Le patch du lieu `lieu` où son établissement `id` ne vend plus l'offre `offre` (`surLesOffres`). #4277 */
export const offreRetiree = (lieu: MapPlace, id: string, offre: OffreDAuberge['id'], cat: Catalogue = catalogueDuProcessus()): PatchDeLieu | undefined => surLesOffres(lieu, id, { retirer: offre }, cat);

/** Coche ou décoche `mode` sur la route `id`. */
export function basculerMode(map: WorldMap, id: string, mode: TravelMode): WorldMap {
  const r = map.routes.find((x) => x.id === id);
  if (!r) return map;
  return majRoute(map, id, { modes: r.modes.includes(mode) ? r.modes.filter((x) => x !== mode) : [...r.modes, mode] });
}

/** Pose le lieu `id` à `pos`, décalé vers la droite tant qu'il chevauche un lieu, jusqu'à la borne de la
 *  carte ; il reçoit le libellé de la semence et la première scène du projet. Refusé pour un id déjà porté. */
export function ajouterLieu(map: WorldMap, id: string, pos: Pos, scenes: readonly { id: string }[], cat: Catalogue = catalogueDuProcessus()): WorldMap {
  if (map.places.some((p) => p.id === id)) return map;
  let ici = dansLesBornes(pos);
  const chevauche = (q: Pos) => map.places.some((p) => Math.abs(p.pos.x - q.x) < CHEVAUCHEMENT && Math.abs(p.pos.y - q.y) < CHEVAUCHEMENT);
  while (chevauche(ici) && ici.x < BORNES_DE_CARTE.x.max) ici = dansLesBornes({ x: ici.x + DECALAGE, y: ici.y });
  const lieu: MapPlace = { id: idDeLieuSchema.parse(id), label: cat['semences-de-scene.json'].lieu, pos: ici, scene: { id: scenes[0]?.id ?? '' } };
  return { ...map, places: [...map.places, lieu] };
}

/** Sens d'initiation que les routes de la paire a↔b offrent déjà (`MapRouteTrace.from`), hors de la route `sauf`. */
function sensOfferts(map: WorldMap, a: string, b: string, sauf?: string): Set<string> {
  const sens = new Set<string>();
  for (const r of map.routes) {
    if (r.id === sauf || !((r.a.id === a && r.b.id === b) || (r.a.id === b && r.b.id === a))) continue;
    if (r.from == null) { sens.add(a); sens.add(b); } else sens.add(r.from.id);
  }
  return sens;
}

/** Relie `a` à `b` par la route `id`. Une paire déjà reliée dans un seul sens reçoit la route de l'autre
 *  sens ; refusé pour un lieu inconnu, une boucle, un id déjà porté ou une paire reliée dans les deux sens. */
export function lierLieux(map: WorldMap, id: string, a: string, b: string): WorldMap {
  const lieuA = map.places.find((p) => p.id === a)?.id;
  const lieuB = map.places.find((p) => p.id === b)?.id;
  if (a === b || !lieuA || !lieuB || map.routes.some((r) => r.id === id)) return map;
  const sens = sensOfferts(map, a, b);
  if (sens.has(a) && sens.has(b)) return map;
  const from = sens.size === 0 ? undefined : sens.has(a) ? lieuB : lieuA;
  const route: MapRoute = { id, a: { id: lieuA }, b: { id: lieuB }, ...(from ? { from: { id: from } } : {}), ...ROUTE_PAR_DEFAUT, modes: [...ROUTE_PAR_DEFAUT.modes] };
  return { ...map, routes: [...map.routes, route] };
}

/** Oriente la route `id` depuis son extrémité `depuis`, ou dans les deux sens (`null`). Refusé pour une route
 *  inconnue, déjà dans ce sens, un lieu qui n'en est pas une extrémité, ou un sens qu'une autre route de la paire offre déjà
 *  (`sensOfferts`, comme `lierLieux`). */
export function orienterRoute(map: WorldMap, id: string, depuis: string | null): WorldMap {
  const route = map.routes.find((r) => r.id === id);
  if (!route || (route.from?.id ?? null) === depuis || (depuis !== null && depuis !== route.a.id && depuis !== route.b.id)) return map;
  const autres = sensOfferts(map, route.a.id, route.b.id, id);
  if ((depuis === null ? [route.a.id, route.b.id] : [depuis]).some((x) => autres.has(x))) return map;
  const { from: _from, ...sans } = route;
  const bout = depuis === route.a.id ? route.a : route.b;
  return { ...map, routes: map.routes.map((r) => (r.id === id ? (depuis === null ? sans : { ...sans, from: { id: bout.id } }) : r)) };
}

/** Retire les routes `ids` ; la `suite` d'un billet s'arrête avant la première route retirée. */
function sansRoutes(map: WorldMap, ids: ReadonlySet<string>): WorldMap {
  const routes = map.routes.filter((r) => !ids.has(r.id)).map((r) => {
    if (!r.billets) return r;
    const billets = Object.fromEntries(Object.entries(r.billets).map(([mode, billet]) => {
      const coupe = billet?.suite?.findIndex((x) => ids.has(x)) ?? -1;
      if (!billet || coupe < 0) return [mode, billet];
      const { suite, ...reste } = billet;
      return [mode, coupe === 0 ? reste : { ...reste, suite: suite!.slice(0, coupe) }];
    }));
    return { ...r, billets };
  });
  return { ...map, routes };
}

export function supprimerRoute(map: WorldMap, id: string): WorldMap {
  return sansRoutes(map, new Set([id]));
}

/** Retire le lieu `id` et, en cascade, ses routes. */
export function supprimerLieu(map: WorldMap, id: string): WorldMap {
  const routes = new Set(map.routes.filter((r) => r.a.id === id || r.b.id === id).map((r) => r.id));
  return { ...sansRoutes(map, routes), places: map.places.filter((p) => p.id !== id) };
}

/** Une collection du décor d'une carte (`WorldMap.decor`) : ses poses, ses zones, ses tracés. */
export type CollectionDuDecor = keyof DecorDeCarte;

/** Un élément de la collection `C` du décor. */
type ElementDuDecor<C extends CollectionDuDecor> = DecorDeCarte[C][number];

/** Le patch d'un élément de la collection `C` du décor : tout sauf son identifiant et sa graine. */
export type PatchDuDecor<C extends CollectionDuDecor> = Partial<Omit<ElementDuDecor<C>, 'id' | 'graine'>>;

/** Bornes d'un point du plan de la carte (`pointDuPlanSchema`), en ses unités (`UNITES_DU_PLAN_DE_CARTE`). */
const BORNES_DU_PLAN_DE_CARTE = { min: 0, max: UNITES_DU_PLAN_DE_CARTE } as const;

/** Position plafonnée au plan de la carte (`BORNES_DU_PLAN_DE_CARTE`), sans arrondi : le décor se dessine au point
 *  près. */
const dansLePlan = (pos: Pos): Pos => ({ x: plafonne(pos.x, BORNES_DU_PLAN_DE_CARTE), y: plafonne(pos.y, BORNES_DU_PLAN_DE_CARTE) });

/** La carte `map` dont la collection `collection` du décor devient `f(liste)`, le décor vidé retiré. */
function surLeDecor<C extends CollectionDuDecor>(map: WorldMap, collection: C, f: (liste: DecorDeCarte[C]) => DecorDeCarte[C]): WorldMap {
  const decor: DecorDeCarte = { poses: [], zones: [], traces: [], ...map.decor };
  const apres = { ...decor, [collection]: f(decor[collection]) };
  if (!apres.poses.length && !apres.zones.length && !apres.traces.length) {
    const { decor: _decor, ...sans } = map;
    return sans;
  }
  return { ...map, decor: apres };
}

/** L'id `id` est-il déjà porté dans la collection `collection` du décor de `map` ? */
const prisAuDecor = (map: WorldMap, collection: CollectionDuDecor, id: string) => (map.decor?.[collection] ?? []).some((e) => e.id === id);

/** Pose la pose `pose` au décor, sa position plafonnée au plan (`dansLePlan`). Refusé pour un id déjà porté. */
export function ajouterPose(map: WorldMap, pose: PoseDeCarte): WorldMap {
  if (prisAuDecor(map, 'poses', pose.id)) return map;
  return surLeDecor(map, 'poses', (poses) => [...poses, { ...pose, pos: dansLePlan(pose.pos) }]);
}

/** Pose la zone `id` du motif `motif` au contour `contour`, plafonné au plan, sa graine tirée de son id (`hash32`) : elle
 *  la garde à jamais. Refusé pour un id déjà porté ou un contour de moins de trois sommets. */
export function ajouterZone(map: WorldMap, id: string, motif: ZoneDeCarte['motif'], contour: readonly Pos[]): WorldMap {
  if (prisAuDecor(map, 'zones', id) || contour.length < 3) return map;
  return surLeDecor(map, 'zones', (zones) => [...zones, { id, motif, contour: contour.map(dansLePlan), graine: hash32(id) }]);
}

/** Pose le tracé `id` du motif `motif` par les points `points`, plafonnés au plan. Refusé pour un id déjà porté ou moins
 *  de deux points. */
export function ajouterTrace(map: WorldMap, id: string, motif: TraceDeCarte['motif'], points: readonly Pos[]): WorldMap {
  if (prisAuDecor(map, 'traces', id) || points.length < 2) return map;
  return surLeDecor(map, 'traces', (traces) => [...traces, { id, motif, points: points.map(dansLePlan) }]);
}

/** Retire l'élément `id` de la collection `collection` du décor. */
export function retirerDuDecor(map: WorldMap, collection: CollectionDuDecor, id: string): WorldMap {
  return surLeDecor(map, collection, (liste) => liste.filter((e) => e.id !== id) as typeof liste);
}

/** L'élément `e` du décor sans densité quand son motif n'est pas semé : seul un semis la lit (`semerLaZone`). */
function sansDensiteMorte<E extends ElementDuDecor<CollectionDuDecor>>(e: E): E {
  if (!('densite' in e) || NATURE_DES_MOTIFS[e.motif] === 'seme') return e;
  const { densite: _densite, ...sans } = e;
  return sans as E;
}

/** Patch de l'élément `id` de la collection `collection` du décor (son motif, sa densité, sa largeur, son lieu) ; son id
 *  et sa graine restent les siens, sa densité tombe avec un motif qui n'est pas semé (`sansDensiteMorte`). */
export function majDuDecor<C extends CollectionDuDecor>(map: WorldMap, collection: C, id: string, patch: PatchDuDecor<C>): WorldMap {
  return surLeDecor(map, collection, (liste) => liste.map((e) => (e.id === id ? sansDensiteMorte({ ...e, ...patch }) : e)) as DecorDeCarte[C]);
}

/** Pose la pose `id` du décor à `pos`, plafonnée au plan. */
export function deplacerPose(map: WorldMap, id: string, pos: Pos): WorldMap {
  return surLeDecor(map, 'poses', (poses) => poses.map((p) => (p.id === id ? { ...p, pos: dansLePlan(pos) } : p)));
}

/** Les `points` dont celui de rang `rang` est à `pos`, plafonnée au plan. */
const auRang = (points: readonly Pos[], rang: number, pos: Pos): Pos[] => points.map((p, i) => (i === rang ? dansLePlan(pos) : p));

/** Pose le sommet de rang `rang` du contour de la zone `id` du décor à `pos`, plafonnée au plan ; la zone garde son id et
 *  sa graine. */
export function deplacerSommet(map: WorldMap, id: string, rang: number, pos: Pos): WorldMap {
  return surLeDecor(map, 'zones', (zones) => zones.map((z) => (z.id === id ? { ...z, contour: auRang(z.contour, rang, pos) } : z)));
}

/** Pose le point de rang `rang` du tracé `id` du décor à `pos`, plafonnée au plan. */
export function deplacerPoint(map: WorldMap, id: string, rang: number, pos: Pos): WorldMap {
  return surLeDecor(map, 'traces', (traces) => traces.map((t) => (t.id === id ? { ...t, points: auRang(t.points, rang, pos) } : t)));
}
