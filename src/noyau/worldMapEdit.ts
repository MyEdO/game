/**
 * ÉCRIVAINS de la carte du monde (WorldMap → WorldMap) — ceux de l'éditeur, dont la carte vit hors du
 * store. Les lectures de jeu (routes offertes, lieux visibles, services) vivent dans `./worldMap`.
 * Chaque écrivain rend une NOUVELLE carte ; un refus rend la carte reçue, inchangée. L'id d'un lieu ou
 * d'une route neuve vient de l'hôte (#2817).
 */
import { idDeLieuSchema, idDEtablissementSchema, idDeRegionSchema } from '../data/schemas/grammaire/lieu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { uniqueSlugId } from '../data/schemas/slug';
import { couchageDAubergeSchema } from '../data/schemas/grammaire/hebergement';
import { choixDuNoeud } from './codex/editFields';
import type { TravelMode } from '../engine/travel';
import type { IdDeRegion } from '../lib/idDeLieu';
import { villeDe, villesDe } from '../data/schemas/grammaire/region';
import { t } from '../i18n';
import {
  estUnHebergement,
  nomDuPoi,
  couchagesDeLAubergeDeScene,
  couchagesDuType,
  placeServices,
  sceneAubergeOffer,
  SERVICE_CITE,
  noeudsDuCadre,
  cadreDe,
  type MapPlace,
  type MarcheDAuteur,
  type MapRoute,
  type MapRouteTrace,
  type CouchageDAuberge,
  type PlacePoi,
  type PlaceService,
  type Region,
  type RoutePeril,
  type WorldMap,
} from './worldMap';
import { UNITES_DU_PLAN_DE_CARTE } from './routesDuPlan';
import type { Scene } from './monde/scene';
import type { Acces } from '../data/schemas/grammaire/acces';
import type { CollectionDuDecor, DecorDeCarte, PoseDeCarte, TraceDeCarte, ZoneDeCarte } from '../data/schemas/grammaire/decor';
import { hash32 } from '../lib/hash';
import { EMPTY_FLOW } from '../engine/flowCore';
import { offresRenommees } from './monde/usable';
import { SEIGNEUR, type Siege } from '../data/schemas/grammaire/gouvernement';
import type { Offre } from '../data/schemas/grammaire/offre';
import { NATURE_DES_MOTIFS } from '../data/schemas/motifs';

type Pos = MapPlace['pos'];

/** Bornes d'une position de lieu, en % du canvas de la carte. */
export const BORNES_DE_CARTE = { x: { min: 2, max: 98 }, y: { min: 4, max: 96 } } as const;

/** Route d'une liaison neuve. */
const ROUTE_PAR_DEFAUT = { km: 10, modes: ['pied'] } satisfies Pick<MapRouteTrace, 'km' | 'modes'>;

/** Péripétie d'auteur neuve d'une route. */
export const peripetieNeuve = (): RoutePeril => ({ label: 'Péripétie', chance: 10, effects: [] });

/** Port maritime neuf d'un lieu : petit port de production côtière. */
export const portNeuf = (): NonNullable<MapPlace['port']> => ({ taille: 2, richesse: 2, production: [] });

/** Marché terrestre neuf d'un lieu ; sa Taille et sa Richesse sont celles du lieu (`tailleEcrite`, `richesseEcrite`). */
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

export type PatchDeCarte = Partial<Pick<WorldMap, 'label' | 'params' | 'depart'>>;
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

/** L'établissement neuf de la sorte `kind` au lieu `lieu`, sous un identifiant dérivé de la sorte qu'aucun service du lieu
 *  ne porte, déclaré ou automatique (`uniqueSlugId`, `placeServices`) : celui de l'éditeur, et celui que bâtit l'Effet
 *  `batir`. #4277 */
export function etablissementNeuf(lieu: MapPlace, kind: PlaceService['kind']['id'], cat: Catalogue): PlaceService {
  const pris = new Set(placeServices(lieu, undefined, cat).map((sv) => sv.id));
  return { id: idDEtablissementSchema.parse(uniqueSlugId(kind, pris)), kind: { id: kind } };
}

/** Le patch du lieu `lieu` où l'établissement neuf `neuf` (`etablissementNeuf`) s'ajoute à ses services. #4277 */
export function etablissementAjoute(lieu: MapPlace, neuf: PlaceService): PatchDeLieu {
  return { services: [...(lieu.services ?? []), neuf] };
}

/** Le patch du lieu `lieu` où l'établissement de l'identifiant d'`ecrit` devient `ecrit`. */
export function etablissementEcrit(lieu: MapPlace, ecrit: PlaceService): PatchDeLieu {
  return { services: lieu.services!.map((sv) => (sv.id === ecrit.id ? ecrit : sv)) };
}

/** Le point d'intérêt du lieu `lieu` qui vise son service `id` (`PlacePoi.service`), le premier. */
const poiQuiVise = (lieu: MapPlace, id: string): PlacePoi | undefined => lieu.poi?.find((p) => p.service?.id === id);

/** Ce qui refuse de retirer l'établissement `id` du lieu `lieu` : le point d'intérêt qui le vise (`poiQuiVise`), dit ;
 *  `undefined` sans lui. #4277 */
export function refusDeRetirerLEtablissement(lieu: MapPlace, id: string, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  const poi = poiQuiVise(lieu, id);
  return poi && t('ecran.editeur.lieu.etablissement.vise', { poi: nomDuPoi(poi, placeServices(lieu, undefined, cat)) });
}

/** Le patch du lieu `lieu` où son établissement `id` est détruit en jeu : retiré avec les points d'intérêt qui le visent
 *  (un point d'intérêt a exactement une cible), les listes vidées retirées. Lustria 87 l.11 */
export function etablissementDetruit(lieu: MapPlace, id: string): PatchDeLieu {
  const services = (lieu.services ?? []).filter((sv) => sv.id !== id);
  const poi = (lieu.poi ?? []).filter((p) => p.service?.id !== id);
  return { services: services.length ? services : undefined, ...(lieu.poi ? { poi: poi.length ? poi : undefined } : {}) };
}

/** Le patch du lieu `lieu` où son établissement `id` est retiré, la liste vidée retirée ; refusé (`undefined`) tant
 *  qu'un point d'intérêt le vise (`poiQuiVise`). #4277 */
export function etablissementRetire(lieu: MapPlace, id: string): PatchDeLieu | undefined {
  if (poiQuiVise(lieu, id)) return undefined;
  const services = (lieu.services ?? []).filter((sv) => sv.id !== id);
  return { services: services.length ? services : undefined };
}

/** L'offre neuve d'un établissement qui porte déjà `offres` : sous le premier identifiant `offre`, `offre-2`… qu'elles
 *  laissent libre (`uniqueSlugId`), libellée, sans enchaînement. #5476 */
export function offreNeuve(offres: readonly Offre[] = []): Offre {
  const id = uniqueSlugId('offre', new Set(offres.map((o) => o.id)));
  return { id, label: t('ecran.editeur.offre.neuve'), flow: EMPTY_FLOW };
}

/** Le patch du lieu `lieu` où l'offre `de` de son établissement `service` prend l'identifiant `vers` (`offresRenommees`) ;
 *  `undefined` quand rien ne change. #5476 */
export function offreRenommee(lieu: MapPlace, service: string, de: string, vers: string): PatchDeLieu | undefined {
  const sv = lieu.services?.find((x) => x.id === service);
  const offres = sv?.offres && offresRenommees(sv.offres, de, vers);
  return !offres || offres === sv.offres ? undefined : etablissementEcrit(lieu, { ...sv, offres });
}

/** Le siège neuf d'un gouvernement qui porte déjà `sieges` : sous le premier identifiant `siege`, `siege-2`… qu'ils laissent
 *  libre (`uniqueSlugId`), libellé. #7769 */
export const siegeNeuf = (sieges: readonly Siege[]): Siege =>
  ({ id: uniqueSlugId('siege', new Set(sieges.map((s) => s.id))), label: t('ecran.editeur.siege.neuf') });

/** Le patch du lieu `lieu` où le siège `de` de son gouvernement prend l'identifiant `vers`, trimé, son départage avec lui ;
 *  `undefined` quand rien ne change : un identifiant vide, déjà pris, ou celui de la voix du seigneur (`SEIGNEUR`). #7769 */
export function siegeRenomme(lieu: MapPlace, de: string, vers: string): PatchDeLieu | undefined {
  const g = lieu.gouvernement;
  const id = vers.trim();
  if (!g || !id || id === SEIGNEUR || !g.sieges.some((s) => s.id === de) || g.sieges.some((s) => s.id === id)) return undefined;
  return { gouvernement: { ...g, sieges: g.sieges.map((s) => (s.id === de ? { ...s, id } : s)), ...(g.departage?.id === de ? { departage: { ...g.departage, id } } : {}) } };
}

/** Les couchages d'auberge d'un hébergement : ceux qu'il vend (`vendus`) et ceux de son type (`duType`), à la source
 *  desquels un couchage s'ajoute. Le niveau commun de l'établissement d'un lieu (`couchagesDeLHebergement`) et de la scène
 *  (`couchagesDeLaScene`). #4277 #5149 */
interface CouchagesDUnHebergement {
  vendus: readonly CouchageDAuberge[];
  duType: readonly CouchageDAuberge[];
}

/** Ajouter ou retirer un couchage d'auberge, par son id (`couchagesChanges`). */
export type ChangementDeCouchage = { ajouter: CouchageDAuberge['id'] } | { retirer: CouchageDAuberge['id'] };

/** Les couchages d'auberge vendus par l'hébergement `h` ou proposés par son type, aux libellés du schéma (`couchageDAubergeSchema`). #4277 */
export function couchagesAuChoix(h: CouchagesDUnHebergement, cat: Catalogue = catalogueDuProcessus()): { id: CouchageDAuberge['id']; libelle: string; vendu: boolean }[] {
  return choixDuNoeud(couchageDAubergeSchema.shape.id, cat)!.flatMap(({ valeur, libelle }) => {
    const id = valeur as CouchageDAuberge['id'];
    const vendu = h.vendus.some((c) => c.id === id);
    return vendu || h.duType.some((c) => c.id === id) ? [{ id, libelle, vendu }] : [];
  });
}

/** Les couchages que vend l'hébergement `h` après le changement `c` : le couchage ajouté à la source de ce couchage de son type
 *  (`duType`), sans prix ni risque propres, ou le couchage retiré, une liste vidée gardée : il ne vend alors rien ; refusé
 *  (`undefined`) pour un couchage qu'il vend déjà ou que son type ne porte pas, ou un couchage retiré qu'il ne vend pas. #4277 */
export function couchagesChanges(h: CouchagesDUnHebergement, c: ChangementDeCouchage): CouchageDAuberge[] | undefined {
  if ('retirer' in c) return h.vendus.some((o) => o.id === c.retirer) ? h.vendus.filter((o) => o.id !== c.retirer) : undefined;
  const duType = h.duType.find((o) => o.id === c.ajouter);
  return !duType || h.vendus.some((o) => o.id === c.ajouter) ? undefined : [...h.vendus, { id: c.ajouter, source: duType.source }];
}

/** Les couchages de l'établissement `service` : ceux qu'il déclare, sinon ceux de son type (`couchagesDuType`) ;
 *  `undefined` s'il n'héberge pas (`estUnHebergement`). */
function couchagesDeLHebergement(service: PlaceService, cat: Catalogue): CouchagesDUnHebergement | undefined {
  if (!estUnHebergement(service, cat)) return undefined;
  const duType = couchagesDuType(service.kind.id, cat);
  return { vendus: service.rest?.couchages ?? duType, duType };
}

/** Les couchages de l'auberge de la scène `scene` : ceux qu'elle déclare (`rest.couchages`), sinon ceux de l'auberge de
 *  scène (`couchagesDeLAubergeDeScene`) ; `undefined` pour une scène qui n'offre pas l'auberge (`sceneAubergeOffer`). #5149 */
export function couchagesDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus()): CouchagesDUnHebergement | undefined {
  if (!sceneAubergeOffer(scene)) return undefined;
  const duType = couchagesDeLAubergeDeScene(cat);
  return { vendus: scene.rest?.couchages ?? duType, duType };
}

/** Chaque couchage d'auberge vendu ou non par l'établissement `id` du lieu `lieu` (`couchagesAuChoix`) ; `undefined` pour un
 *  établissement absent ou qui n'héberge pas. #4277 */
export function couchagesDeLEtablissement(lieu: MapPlace, id: string, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof couchagesAuChoix> | undefined {
  const service = lieu.services?.find((sv) => sv.id === id);
  const h = service && couchagesDeLHebergement(service, cat);
  return h && couchagesAuChoix(h, cat);
}

/** Le patch du lieu `lieu` où son établissement `id` vend ses couchages changés par `c` (`couchagesChanges`) ; refusé
 *  (`undefined`) pour un établissement absent ou qui n'héberge pas, ou quand le changement est refusé. #4277 */
function surLesCouchages(lieu: MapPlace, id: string, c: ChangementDeCouchage, cat: Catalogue): PatchDeLieu | undefined {
  const service = lieu.services?.find((sv) => sv.id === id);
  const h = service && couchagesDeLHebergement(service, cat);
  const couchages = h && couchagesChanges(h, c);
  return couchages && etablissementEcrit(lieu, { ...service, rest: { ...service.rest, couchages } });
}

/** Le patch du lieu `lieu` où son établissement `id` vend en plus le couchage `couchage` (`surLesCouchages`). #4277 */
export const couchageAjoute = (lieu: MapPlace, id: string, couchage: CouchageDAuberge['id'], cat: Catalogue = catalogueDuProcessus()): PatchDeLieu | undefined => surLesCouchages(lieu, id, { ajouter: couchage }, cat);

/** Le patch du lieu `lieu` où son établissement `id` ne vend plus le couchage `couchage` (`surLesCouchages`). #4277 */
export const couchageRetire = (lieu: MapPlace, id: string, couchage: CouchageDAuberge['id'], cat: Catalogue = catalogueDuProcessus()): PatchDeLieu | undefined => surLesCouchages(lieu, id, { retirer: couchage }, cat);

/** Coche ou décoche `mode` sur la route `id`. */
export function basculerMode(map: WorldMap, id: string, mode: TravelMode): WorldMap {
  const r = map.routes.find((x) => x.id === id);
  if (!r) return map;
  return majRoute(map, id, { modes: r.modes.includes(mode) ? r.modes.filter((x) => x !== mode) : [...r.modes, mode] });
}

/** La position `pos` aux bornes de la carte (`dansLesBornes`), décalée vers la droite tant qu'elle chevauche un nœud du
 *  cadre `cadre` de la carte `map` (`noeudsDuCadre`, symboles de ville compris) hors des nœuds d'id `sauf` : de la borne
 *  droite, elle repart de la borne gauche, et s'arrête après un tour de la ligne. MyEdO/game#4277 */
function horsDesNoeuds(map: WorldMap, cadre: IdDeRegion | null, pos: Pos, sauf: ReadonlySet<string> = new Set()): Pos {
  const noeuds = [...new Set(noeudsDuCadre(map, cadre).values())].filter((n) => !sauf.has(n.id));
  const chevauche = (q: Pos) => noeuds.some((n) => Math.abs(n.pos.x - q.x) < CHEVAUCHEMENT && Math.abs(n.pos.y - q.y) < CHEVAUCHEMENT);
  const { min, max } = BORNES_DE_CARTE.x;
  let ici = dansLesBornes(pos);
  for (let pas = Math.ceil((max - min) / DECALAGE) + 1; chevauche(ici) && pas > 0; pas--) ici = dansLesBornes({ x: ici.x === max ? min : ici.x + DECALAGE, y: ici.y });
  return ici;
}

/** Pose le lieu `id` à `pos` du cadre `cadre` (`null` : le monde ; sinon la ville dont il prend la région), hors des
 *  nœuds de ce cadre (`horsDesNoeuds`) ; il reçoit le libellé de la semence et la première scène du projet. Refusé pour
 *  un id déjà porté. MyEdO/game#4277 */
export function ajouterLieu(map: WorldMap, id: string, pos: Pos, scenes: readonly { id: string }[], cadre: IdDeRegion | null, cat: Catalogue = catalogueDuProcessus()): WorldMap {
  if (map.places.some((p) => p.id === id)) return map;
  const lieu: MapPlace = { id: idDeLieuSchema.parse(id), label: cat['semences-de-scene.json'].lieu, pos: horsDesNoeuds(map, cadre, pos), scene: { id: scenes[0]?.id ?? '' }, ...(cadre !== null && { region: { id: cadre } }) };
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
 *  sens. Une route du monde (`cadreDe`) ne pose aucune distance quand la carte a une échelle (`kmDeLaRoute`). Refusé pour un lieu
 *  inconnu, une boucle, un id déjà porté ou une paire reliée dans les deux sens. MyEdO/game#5629 */
export function lierLieux(map: WorldMap, id: string, a: string, b: string): WorldMap {
  const lieuA = map.places.find((p) => p.id === a)?.id;
  const lieuB = map.places.find((p) => p.id === b)?.id;
  if (a === b || !lieuA || !lieuB || map.routes.some((r) => r.id === id)) return map;
  const sens = sensOfferts(map, a, b);
  if (sens.has(a) && sens.has(b)) return map;
  const from = sens.size === 0 ? undefined : sens.has(a) ? lieuB : lieuA;
  const { km, modes } = ROUTE_PAR_DEFAUT;
  const route: MapRoute = { id, a: { id: lieuA }, b: { id: lieuB }, ...(from ? { from: { id: from } } : {}), modes: [...modes] };
  const liee = { ...map, routes: [...map.routes, route] };
  return map.echelle !== undefined && cadreDe(liee, { route: id }) === null ? liee : majRoute(liee, id, { km });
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

/** Retire le lieu `id` et, en cascade, ses routes, et le départ de la carte et le chef-lieu d'une région s'il l'est. */
export function supprimerLieu(map: WorldMap, id: string): WorldMap {
  const routes = new Set(map.routes.filter((r) => r.a.id === id || r.b.id === id).map((r) => r.id));
  const { depart, ...sansDepart } = sansRoutes(map, routes);
  const regions = map.regions?.map(({ chefLieu, ...r }) => (chefLieu && chefLieu.id !== id ? { ...r, chefLieu } : r));
  return { ...sansDepart, ...(depart && depart.id !== id ? { depart } : {}), ...(regions && { regions }), places: map.places.filter((p) => p.id !== id) };
}

/** Un élément de la collection `C` du décor. */
type ElementDuDecor<C extends CollectionDuDecor> = DecorDeCarte[C][number];

/** Le patch d'un élément de la collection `C` du décor : tout sauf son identifiant et sa graine. */
export type PatchDuDecor<C extends CollectionDuDecor> = Partial<Omit<ElementDuDecor<C>, 'id' | 'graine'>>;

/** Bornes d'un point du plan de la carte (`pointDuPlanSchema`), en ses unités (`UNITES_DU_PLAN_DE_CARTE`). */
const BORNES_DU_PLAN_DE_CARTE = { min: 0, max: UNITES_DU_PLAN_DE_CARTE } as const;

/** Position plafonnée au plan de la carte (`BORNES_DU_PLAN_DE_CARTE`), sans arrondi : le décor se dessine au point
 *  près. */
const dansLePlan = (pos: Pos): Pos => ({ x: plafonne(pos.x, BORNES_DU_PLAN_DE_CARTE), y: plafonne(pos.y, BORNES_DU_PLAN_DE_CARTE) });

/** Le porteur `porteur` d'un décor (la carte, ou le plan d'une ville, `Region.plan`) dont la collection `collection` du
 *  décor devient `f(liste)`, le décor vidé et sans milieu retiré. */
function surLeDecor<P extends { decor?: DecorDeCarte }, C extends CollectionDuDecor>(porteur: P, collection: C, f: (liste: DecorDeCarte[C]) => DecorDeCarte[C]): P {
  const decor: DecorDeCarte = { poses: [], zones: [], traces: [], ...porteur.decor };
  const apres = { ...decor, [collection]: f(decor[collection]) };
  if (!apres.poses.length && !apres.zones.length && !apres.traces.length && !apres.milieu) {
    const { decor: _decor, ...sans } = porteur;
    return sans as P;
  }
  return { ...porteur, decor: apres };
}

/** La carte `map` dont la collection `collection` de chacun de ses décors, le sien et celui du plan de chacune de ses
 *  villes, devient `f(liste)` (`surLeDecor`) : un élément désigné par son id, unique sur la carte, s'écrit dans le décor
 *  qui le porte. MyEdO/game#4277 */
function surLesDecors<C extends CollectionDuDecor>(map: WorldMap, collection: C, f: (liste: DecorDeCarte[C]) => DecorDeCarte[C]): WorldMap {
  const monde = surLeDecor(map, collection, f);
  return map.regions ? { ...monde, regions: map.regions.map((r) => (r.plan ? { ...r, plan: surLeDecor(r.plan, collection, f) } : r)) } : monde;
}

/** La carte `map` dont la collection `collection` du décor du cadre `cadre` (`null` : le sien ; sinon le plan de cette
 *  ville) devient `f(liste)` (`surLeDecor`). MyEdO/game#4277 */
const surLeDecorDuCadre = <C extends CollectionDuDecor>(map: WorldMap, cadre: IdDeRegion | null, collection: C, f: (liste: DecorDeCarte[C]) => DecorDeCarte[C]): WorldMap =>
  (cadre === null ? surLeDecor(map, collection, f) : surLaRegion(map, cadre, (r) => (r.plan ? { ...r, plan: surLeDecor(r.plan, collection, f) } : r)));

/** Le décor de la carte `carte` : les éléments du sien et du plan de chacune de ses villes (`Region.plan`), vide sans eux.
 *  MyEdO/game#4277 */
export function decorDe(carte: WorldMap): DecorDeCarte {
  const decors = [carte.decor, ...(carte.regions ?? []).map((r) => r.plan?.decor)].filter((d) => d !== undefined);
  return { poses: decors.flatMap((d) => d.poses), zones: decors.flatMap((d) => d.zones), traces: decors.flatMap((d) => d.traces) };
}

/** L'id `id` est-il déjà porté dans la collection `collection` du décor de `map` (`decorDe`) ? */
const prisAuDecor = (map: WorldMap, collection: CollectionDuDecor, id: string) => decorDe(map)[collection].some((e) => e.id === id);

/** Pose la pose `pose` au décor du cadre `cadre` (`surLeDecorDuCadre`), sa position plafonnée au plan (`dansLePlan`).
 *  Refusé pour un id déjà porté. */
export function ajouterPose(map: WorldMap, pose: PoseDeCarte, cadre: IdDeRegion | null): WorldMap {
  if (prisAuDecor(map, 'poses', pose.id)) return map;
  return surLeDecorDuCadre(map, cadre, 'poses', (poses) => [...poses, { ...pose, pos: dansLePlan(pose.pos) }]);
}

/** Pose la zone `id` du motif `motif` au contour `contour`, plafonné au plan, au décor du cadre `cadre`
 *  (`surLeDecorDuCadre`), sa graine tirée de son id (`hash32`) : elle la garde à jamais. Refusé pour un id déjà porté ou
 *  un contour de moins de trois sommets. */
export function ajouterZone(map: WorldMap, id: string, motif: ZoneDeCarte['motif'], contour: readonly Pos[], cadre: IdDeRegion | null): WorldMap {
  if (prisAuDecor(map, 'zones', id) || contour.length < 3) return map;
  return surLeDecorDuCadre(map, cadre, 'zones', (zones) => [...zones, { id, motif, contour: contour.map(dansLePlan), graine: hash32(id) }]);
}

/** Pose le tracé `id` du motif `motif` par les points `points`, plafonnés au plan, au décor du cadre `cadre`
 *  (`surLeDecorDuCadre`). Refusé pour un id déjà porté ou moins de deux points. */
export function ajouterTrace(map: WorldMap, id: string, motif: TraceDeCarte['motif'], points: readonly Pos[], cadre: IdDeRegion | null): WorldMap {
  if (prisAuDecor(map, 'traces', id) || points.length < 2) return map;
  return surLeDecorDuCadre(map, cadre, 'traces', (traces) => [...traces, { id, motif, points: points.map(dansLePlan) }]);
}

/** Retire l'élément `id` de la collection `collection` du décor qui le porte (`surLesDecors`). */
export function retirerDuDecor(map: WorldMap, collection: CollectionDuDecor, id: string): WorldMap {
  return surLesDecors(map, collection, (liste) => liste.filter((e) => e.id !== id) as typeof liste);
}

/** L'élément `e` du décor sans densité quand son motif n'est pas semé : seul un semis la lit (`semerLaZone`). */
function sansDensiteMorte<E extends ElementDuDecor<CollectionDuDecor>>(e: E): E {
  if (!('densite' in e) || NATURE_DES_MOTIFS[e.motif] === 'seme') return e;
  const { densite: _densite, ...sans } = e;
  return sans as E;
}

/** Patch de l'élément `id` de la collection `collection` du décor qui le porte (`surLesDecors`) ; son id
 *  et sa graine restent les siens, sa densité tombe avec un motif qui n'est pas semé (`sansDensiteMorte`). */
export function majDuDecor<C extends CollectionDuDecor>(map: WorldMap, collection: C, id: string, patch: PatchDuDecor<C>): WorldMap {
  return surLesDecors(map, collection, (liste) => liste.map((e) => (e.id === id ? sansDensiteMorte({ ...e, ...patch }) : e)) as DecorDeCarte[C]);
}

/** Pose la pose `id` du décor qui la porte (`surLesDecors`) à `pos`, plafonnée au plan. */
export function deplacerPose(map: WorldMap, id: string, pos: Pos): WorldMap {
  return surLesDecors(map, 'poses', (poses) => poses.map((p) => (p.id === id ? { ...p, pos: dansLePlan(pos) } : p)));
}

/** Les `points` dont celui de rang `rang` est à `pos`, plafonnée au plan. */
const auRang = (points: readonly Pos[], rang: number, pos: Pos): Pos[] => points.map((p, i) => (i === rang ? dansLePlan(pos) : p));

/** Les points de la route `id` (`MapRoute.points`) devenus `f(points)`, le champ retiré avec le dernier. */
const surLesPassages = (map: WorldMap, id: string, f: (points: readonly Pos[]) => Pos[]): WorldMap => ({
  ...map,
  routes: map.routes.map((r) => {
    if (r.id !== id) return r;
    const { points: avant = [], ...sans } = r;
    const points = f(avant);
    return points.length ? { ...sans, points } : sans;
  }),
});

/** Fait passer la route `id` par `pos`, plafonnée au plan, au rang `rang` de ses points. MyEdO/game#5629 */
export const ajouterPassage = (map: WorldMap, id: string, rang: number, pos: Pos): WorldMap =>
  surLesPassages(map, id, (points) => [...points.slice(0, rang), dansLePlan(pos), ...points.slice(rang)]);

/** Pose le point de rang `rang` de la route `id` à `pos`, plafonnée au plan. MyEdO/game#5629 */
export const deplacerPassage = (map: WorldMap, id: string, rang: number, pos: Pos): WorldMap => surLesPassages(map, id, (points) => auRang(points, rang, pos));

/** Retire le point de rang `rang` de la route `id`. MyEdO/game#5629 */
export const retirerPassage = (map: WorldMap, id: string, rang: number): WorldMap => surLesPassages(map, id, (points) => points.filter((_, i) => i !== rang));

/** Pose le sommet de rang `rang` du contour de la zone `id` du décor qui la porte (`surLesDecors`) à `pos`, plafonnée au plan ; la zone garde son id et
 *  sa graine. */
export function deplacerSommet(map: WorldMap, id: string, rang: number, pos: Pos): WorldMap {
  return surLesDecors(map, 'zones', (zones) => zones.map((z) => (z.id === id ? { ...z, contour: auRang(z.contour, rang, pos) } : z)));
}

/** Pose le point de rang `rang` du tracé `id` du décor qui le porte (`surLesDecors`) à `pos`, plafonnée au plan. */
export function deplacerPoint(map: WorldMap, id: string, rang: number, pos: Pos): WorldMap {
  return surLesDecors(map, 'traces', (traces) => traces.map((t) => (t.id === id ? { ...t, points: auRang(t.points, rang, pos) } : t)));
}

/** La région neuve `id` au libellé `label`, fille de la région `parent` (`null` : d'aucune), de contour `contour`
 *  (plafonné au plan) s'il en a un. Refusé pour un id déjà porté ou un contour de moins de trois sommets.
 *  MyEdO/game#5490 MyEdO/game#4277 */
export function ajouterRegion(map: WorldMap, id: string, label: string, parent: IdDeRegion | null, contour?: readonly Pos[]): WorldMap {
  if (map.regions?.some((r) => r.id === id) || (contour && contour.length < 3)) return map;
  const region: Region = { id: idDeRegionSchema.parse(id), label, ...(parent !== null && { parent: { id: parent } }), ...(contour ? { contour: contour.map(dansLePlan) } : {}) };
  return { ...map, regions: [...(map.regions ?? []), region] };
}

/** La carte `map` dont la région `id` devient `f(region)`. */
const surLaRegion = (map: WorldMap, id: string, f: (r: Region) => Region): WorldMap =>
  ({ ...map, regions: map.regions?.map((r) => (r.id === id ? f(r) : r)) });

/** Donne à la région `id`, sans contour, le contour `contour`, plafonné au plan ; telle quelle si elle en a un ou que
 *  le contour a moins de trois sommets. MyEdO/game#5490 */
export function tracerLeContourDeRegion(map: WorldMap, id: string, contour: readonly Pos[]): WorldMap {
  return contour.length < 3 ? map : surLaRegion(map, id, (r) => (r.contour ? r : { ...r, contour: contour.map(dansLePlan) }));
}

/** Pose le sommet de rang `rang` du contour de la région `id` à `pos`, plafonnée au plan. MyEdO/game#5490 */
export function deplacerSommetDeRegion(map: WorldMap, id: string, rang: number, pos: Pos): WorldMap {
  return surLaRegion(map, id, (r) => (r.contour ? { ...r, contour: auRang(r.contour, rang, pos) } : r));
}

/** Pose le symbole de la ville `id` (`Region.plan.pos`) à `pos` de son cadre parent, aux bornes de la carte
 *  (`dansLesBornes`) ; telle quelle sans plan. MyEdO/game#4277 */
export function deplacerLeSymboleDeVille(map: WorldMap, id: string, pos: Pos): WorldMap {
  return surLaRegion(map, id, (r) => (r.plan ? { ...r, plan: { ...r.plan, pos: dansLesBornes(pos) } } : r));
}

/** Retire la région `id` : les lieux et les routes qui la désignent n'ont plus de région, ses sous-régions passent à
 *  sa région parente, ou n'en ont plus ; la liste vidée retirée. MyEdO/game#5490 */
export function supprimerRegion(map: WorldMap, id: string): WorldMap {
  const region = map.regions?.find((r) => r.id === id);
  if (!region) return map;
  const sansRegion = <N extends { region?: { id: string } }>(n: N): N => {
    if (n.region?.id !== id) return n;
    const { region: _region, ...sans } = n;
    return sans as N;
  };
  const rattachee = (r: Region): Region => {
    if (r.parent?.id !== id) return r;
    const { parent: _parent, ...sans } = r;
    return region.parent ? { ...sans, parent: region.parent } : sans;
  };
  const { regions: _regions, ...carte } = map;
  const regions = map.regions!.filter((r) => r.id !== id).map(rattachee);
  return {
    ...carte,
    places: map.places.map(sansRegion),
    routes: map.routes.map(sansRegion),
    ...(regions.length ? { regions } : {}),
  };
}

/** Le côté, en unités de la position d'un lieu, du carré où le cadre d'une ville se porte dans son cadre parent
 *  (`reprojeter`). MyEdO/game#4277 */
export const COTE_D_UNE_VILLE = 20;

/** La carte `apres`, écrite depuis `avant`, où chaque nœud qui y change de cadre (`cadreDe`) — lieu, symbole de ville
 *  (`Region.plan.pos`), contour de région (`villeDe`), points d'une route (`MapRoute.points`) — est reprojeté dans son cadre d'arrivée : remonté de ville en
 *  ville parente jusqu'au cadre commun, le cadre de chaque ville porté sur un carré de côté `COTE_D_UNE_VILLE` autour
 *  de son symbole d'avant ; puis, s'il descend, la boîte de ce qui descend du même cadre commun au même cadre d'arrivée
 *  portée sur [10, 90] de ce cadre, proportions gardées, un nœud seul au centre. Le symbole d'une ville qui reçoit son
 *  plan se pose au centroïde des lieux et des symboles qui y entrent, sans eux à celui des points des contours qui y
 *  entrent, sinon à sa position écrite ; lieux et symboles se posent enfin un à un hors des nœuds de leur cadre
 *  (`horsDesNoeuds`), un contour et les points d'une route plafonnés au plan. `apres` telle quelle quand aucun nœud n'y change de cadre.
 *  MyEdO/game#4277 */
export function reprojeter(avant: WorldMap, apres: WorldMap): WorldMap {
  type Noeud = { sorte: 'lieu' | 'symbole' | 'contour' | 'passages'; id: string; points: readonly Pos[]; de: IdDeRegion | null; vers: IdDeRegion | null };
  const estUnNoeud = (n: Pick<Noeud, 'sorte'>) => n.sorte === 'lieu' || n.sorte === 'symbole';
  const regionsAvant = avant.regions ?? [];
  const regionsApres = apres.regions ?? [];
  const chaine = (regions: readonly Region[], cadre: IdDeRegion | null): (IdDeRegion | null)[] => [...villesDe(regions, regions.find((r) => r.id === cadre)).map((r) => r.id), null];
  const villeDeLaRegion = (regions: readonly Region[], r: Region): IdDeRegion | null => villeDe(regions, r)?.id ?? null;
  const noeuds: Noeud[] = [];
  for (const p of apres.places) {
    if (avant.places.some((q) => q.id === p.id)) noeuds.push({ sorte: 'lieu', id: p.id, points: [p.pos], de: cadreDe(avant, { lieu: p.id }), vers: cadreDe(apres, { lieu: p.id }) });
  }
  for (const r of regionsApres) {
    const r0 = regionsAvant.find((q) => q.id === r.id);
    if (r0 && r.plan && r0.plan) noeuds.push({ sorte: 'symbole', id: r.id, points: [r.plan.pos], de: cadreDe(avant, { ville: r.id }), vers: cadreDe(apres, { ville: r.id }) });
    if (r0 && r.contour) noeuds.push({ sorte: 'contour', id: r.id, points: r.contour, de: villeDeLaRegion(regionsAvant, r0), vers: villeDeLaRegion(regionsApres, r) });
  }
  for (const r of apres.routes) {
    if (r.points && avant.routes.some((q) => q.id === r.id)) noeuds.push({ sorte: 'passages', id: r.id, points: r.points, de: cadreDe(avant, { route: r.id }), vers: cadreDe(apres, { route: r.id }) });
  }
  const neuves = regionsApres.filter((r) => r.plan && regionsAvant.some((q) => q.id === r.id && !q.plan));
  const demi = UNITES_DU_PLAN_DE_CARTE / 2;
  const monte = (p: Pos, de: IdDeRegion | null, commun: IdDeRegion | null): Pos => {
    const villes = chaine(regionsAvant, de);
    return villes.slice(0, villes.indexOf(commun)).reduce((q, v) => {
      const symbole = regionsAvant.find((r) => r.id === v)!.plan!.pos;
      return { x: symbole.x + ((q.x - demi) * COTE_D_UNE_VILLE) / UNITES_DU_PLAN_DE_CARTE, y: symbole.y + ((q.y - demi) * COTE_D_UNE_VILLE) / UNITES_DU_PLAN_DE_CARTE };
    }, p);
  };
  const montes = noeuds.filter((n) => n.de !== n.vers).map((n) => {
    const arrivee = chaine(regionsApres, n.vers);
    const commun = chaine(regionsAvant, n.de).find((c) => arrivee.includes(c)) ?? null;
    return { ...n, commun, points: n.points.map((p) => monte(p, n.de, commun)) };
  });
  if (!montes.length && !neuves.length) return apres;
  const descendu = (n: (typeof montes)[number]): readonly Pos[] => {
    if (n.commun === n.vers) return n.points;
    const tous = montes.filter((o) => o.commun === n.commun && o.vers === n.vers).flatMap((o) => o.points);
    const [x0, x1, y0, y1] = [Math.min(...tous.map((p) => p.x)), Math.max(...tous.map((p) => p.x)), Math.min(...tous.map((p) => p.y)), Math.max(...tous.map((p) => p.y))];
    const cote = Math.max(x1 - x0, y1 - y0);
    const k = cote === 0 ? 0 : (UNITES_DU_PLAN_DE_CARTE * 0.8) / cote;
    return n.points.map((p) => ({ x: demi + (p.x - (x0 + x1) / 2) * k, y: demi + (p.y - (y0 + y1) / 2) * k }));
  };
  const poses = new Map(montes.map((n) => [`${n.sorte}:${n.id}`, descendu(n)]));
  const centroide = (r: Region): Pos => {
    const entrants = montes.filter((n) => n.vers === r.id);
    const noeudsEntrants = entrants.filter(estUnNoeud).flatMap((n) => n.points);
    const points = noeudsEntrants.length ? noeudsEntrants : entrants.flatMap((n) => n.points);
    return points.length ? { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length } : r.plan!.pos;
  };
  let carte: WorldMap = {
    ...apres,
    places: apres.places.map((p) => {
      const pos = poses.get(`lieu:${p.id}`)?.[0];
      return pos ? { ...p, pos } : p;
    }),
    routes: apres.routes.map((r) => {
      const points = poses.get(`passages:${r.id}`);
      return points ? { ...r, points: points.map(dansLePlan) } : r;
    }),
    ...(apres.regions && { regions: apres.regions.map((r) => {
      const contour = poses.get(`contour:${r.id}`);
      const symbole = poses.get(`symbole:${r.id}`)?.[0] ?? (neuves.includes(r) ? centroide(r) : undefined);
      return { ...r, ...(contour && { contour: contour.map(dansLePlan) }), ...(symbole && { plan: { ...r.plan!, pos: symbole } }) };
    }) }),
  };
  const aPoser = [...neuves.map((r) => r.id), ...montes.filter(estUnNoeud).map((n) => n.id)];
  const restants = new Set(aPoser);
  for (const id of aPoser) {
    const lieu = carte.places.find((p) => p.id === id);
    const region = carte.regions?.find((r) => r.id === id);
    const pos = lieu
      ? horsDesNoeuds(carte, cadreDe(carte, { lieu: lieu.id }), lieu.pos, restants)
      : horsDesNoeuds(carte, cadreDe(carte, { ville: region!.id }), region!.plan!.pos, restants);
    restants.delete(id);
    carte = lieu ? majLieu(carte, id, { pos }) : deplacerLeSymboleDeVille(carte, id, pos);
  }
  return carte;
}
