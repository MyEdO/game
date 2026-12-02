/**
 * Carte du monde (#T2 Voyage) — graphe de LIEUX et de ROUTES au niveau PROJET, même philosophie
 * que le schéma de Scène : tout est de la DONNÉE, créée/éditée dans l'éditeur (onglet « Monde »),
 * rien n'est codé en dur. Le voyage RAW (vitesses, 6 h/jour, coûts, péripéties) est résolu par
 * `engine/travel.ts` + `noyau/travelFlow.ts` ; ce module ne porte que le schéma et ses helpers purs.
 *
 * Tous les réglages RAW sont PARAMÉTRABLES par l'auteur : km, modes autorisés, prix par mode
 * (sous/km — défauts RAW LDB 51 l.178-189), Déplacement du véhicule (modèles rapides/lents, M ±1, LDB 51 l.178),
 * seuil du d10 de péripétie (défaut 8, LDB 51 l.208 ; 0 = désactivé), péripéties d'auteur (probabilité
 * par jour + Effects), cible d'embuscade du « Attaqués ! », heures de voyage/jour et plafond de
 * marche forcée au niveau carte.
 */
import type { IconId } from '../data/schemas/icons';
import type { Scene } from './monde/scene';
import type { CampaignVessel, EtatDeJeu } from './etat';
import { milieuDeLaCoque } from '../engine/coque';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import type { RegionsDeProjet } from '../data/schemas/defs-scenes/projet';
import type { z } from 'zod';
import type {
  landMarketProfileSchema,
  mapPlaceSchema,
  mapRouteSchema,
  placePoiSchema,
  placeServiceSchema,
  portProfileSchema,
  routePerilSchema,
  worldMapParamsSchema,
} from '../data/schemas/defs-scenes/worldmap';
import type { champsDAcces, refusDAccesSchema } from '../data/schemas/grammaire/acces';
import type { offreDAubergeSchema, reposDAubergeSchema } from '../data/schemas/grammaire/hebergement';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs';
import type { routeBilletSchema } from '../data/schemas/grammaire/route';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { noeudDe } from '../engine/factions';
import { positionDuGroupe } from './compagnies';
import type { IdDeLieu, IdDEtablissement } from '../lib/idDeLieu';
import { idDeLieuSchema, idDEtablissementSchema, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { tableTotale } from '../lib/tableTotale';
import { normalizeScene, reposDeLaScene } from './monde/scene';
import { isEchangeable, type PortProfile } from '../engine/seaVoyage';
import { findCargoEntryById } from '../engine/cargo';
import { type LandMarketProfile } from '../engine/landCargo';
import { isTradeHubEntry } from '../engine/cargo';
import type { RestPlaces } from './restFlow';
import { evalCondition, type ConditionCtx } from '../engine/flowCore';
import { findNavalPortById, libelleOuAbsence, semencesDeScene } from '../data';
import { colonneDeLaTaille } from '../engine/disponibilite';
import type { Settlement } from '../data/schemas/grammaire/valeurs';
import type { TenantDAuteur } from '../data/schemas/grammaire/faction';
import type { Id } from '../data/schemas/grammaire/ref';

/** Le marché qu'un auteur pose sur un lieu : le profil du moteur sans sa Taille ni sa Richesse, que porte le lieu
 *  (`tailleDuLieu`, `richesseDuLieu`). */
export type MarcheDAuteur = z.output<typeof landMarketProfileSchema>;

type ChampsDAmarrage = Pick<z.output<typeof mapPlaceSchema>, 'amarrage' | 'constructeurDeBateaux' | 'materiauxCaleSeche'>;

export interface CaleSecheFluviale {
  constructeur?: ChampsDAmarrage['constructeurDeBateaux'];
  materiauxPourLeGroupe?: ChampsDAmarrage['materiauxCaleSeche'];
}

type PortSansReference = PortProfile & { ref?: undefined };
type PortDuDocument = PortSansReference | (Omit<z.input<typeof portProfileSchema>, 'ref'> & { ref: string });

/** Lieu posé sur la carte. On y arrive par un trajet (`arriverAuLieu`) ; « Explorer » entre dans sa `scene`. */
export interface MapPlace extends ChampsDAmarrage {
  id: IdDeLieu;
  label: string;
  /** Position sur la carte en % du canvas (0-100). */
  pos: { x: number; y: number };
  /** Scène liée, une scène du projet. */
  scene: { id: string };
  /** Point d'arrivée nommé dans la scène (sinon heroStart). */
  entry?: string;
  /** Icône du médaillon (id du registre src/data/schemas/icons), défaut `navigation/point-d-entree`. */
  icon?: IconId;
  /** Profil COMMERCIAL de port (Index des ports, MDG 15 l.439-506) — présent = ce lieu est un port
   *  maritime (commerce, événements d'escale, chantier). `ref` (#217) : id de
   *  `naval-ports.json` — les champs `PortProfile` ci-dessous sont alors des SURCHARGES locales
   *  par-dessus le catalogue (sparse en authoring JSON, résolues/complétées au chargement du projet
   *  par `resolvePortRef`, `parseProject`) ; le type reste NON-partiel car tout consommateur aval lit
   *  `place.port` APRÈS résolution (jamais la forme sparse brute). */
  port?: PortSansReference | (PortProfile & { ref: string });
  /** Taille d'un lieu SANS port (`tailleDuLieu`), MSRC 13 l.44-50 ; absente : le lieu n'est pas une agglomération. */
  taille?: number;
  /** Richesse d'un lieu SANS port (`richesseDuLieu`), MSRC 13 l.52-60. */
  richesse?: number;
  /** Indices de COMMERCE TERRESTRE/FLUVIAL (Index géographique, MSRC 13 l.183-278) — présent = ce Lieu
   *  offre des opportunités de commerce de cargaison (achat/vente/rumeurs). Colonne Produits,
   *  éditable par l'auteur ; la Taille et la Richesse sont celles du lieu (`marcheDuLieu`). */
  market?: MarcheDAuteur;
  /** SERVICES EXTENSIBLES du lieu au-delà du port et du marché (#343) — auberge/temple/forgeron/guilde…,
   *  `kind` désigne une entrée du catalogue `lieux-services.json`. Port et marché NE sont PAS dupliqués ici : ils
   *  gardent leur propre champ riche (`port`/`market`) et `placeServices` les compose avec ceux-ci en
   *  une liste unique. Un établissement d'hébergement porte sa qualité et ses offres d'auberge (`rest`). */
  services?: PlaceService[];
  /** POI (#345 phase 5, option A) : marqueurs cliquables du PLAN de ce lieu (onglet Plan du hub,
   *  `MapCanvas` en second consommateur — AUCUNE forme nouvelle, juste des marqueurs). Position en
   *  coordonnées PLAN-LOCALES 0-100 (indépendantes de `pos`, qui reste la position du lieu sur la
   *  carte du MONDE). Absent/vide ⇒ le lieu n'offre pas d'onglet Plan. */
  poi?: PlacePoi[];
  /** Bande d'ambiance du hub de ce lieu (id du registre des fonds de l'hôte) — surcharge le défaut
   *  éventuel porté par le service (`lieux-services.json`, ex. auberge). Éditable dans `WorldMapEditor`. */
  backdrop?: z.output<typeof mapPlaceSchema>['backdrop'];
  /** Ce que le groupe voit et sait du lieu en y arrivant, lu à l'écran du lieu. */
  prose?: string;
  source?: SourceRef;
  adapteDe?: SourceRef;
  /** Le lieu EXISTE-t-il sur la carte (algèbre `Condition`, cf. `evalCondition`) — axe NŒUD du gating
   *  narratif : une destination n'apparaît qu'une fois RÉVÉLÉE par le récit (`setFlag`). Absente =
   *  toujours visible. Lue par `visiblePlaces` (le rendu et le cadrage consomment la liste FILTRÉE). */
  when?: z.output<typeof mapPlaceSchema>['when'];
  /** Entrées de fiche de dossier de chapitre couvertes (`couvreSchema`, #2290). */
  couvre?: string[];
  /** La faction qui tient le lieu, en donnée d'auteur ; le tenant joué se lit par `tenantDe`. #5473 */
  tenant?: TenantDAuteur;
  /** Les factions déclarées présentes au lieu (`factionsPresentes`). #5473 */
  presences?: Id<'faction'>[];
}

/** Un POI de PLAN (#345 phase 5) : cible EXCLUSIVE `sceneId` (transition vers une scène du projet,
 *  `quitterLaScene`), nommée par son `label`, OU `service` (id d'un service que le lieu RÉSOUT — `placeServices`, dont
 *  le port/marché AUTOMATIQUES `'port'`/`'marche'` — le MÊME panneau de service que l'onglet Services), nommé par ce
 *  service (`nomDuPoi`). `id` STABLE (référencé par l'éditeur et les tests, `validateScene`). */
type PoiDuSchema = z.output<typeof placePoiSchema>;

export type PlacePoi = Omit<PoiDuSchema, 'label' | 'sceneId' | 'service'> & (
  | { label: string; sceneId: NonNullable<PoiDuSchema['sceneId']>; service?: undefined }
  | { label?: undefined; sceneId?: undefined; service: NonNullable<PoiDuSchema['service']> }
);

/** Un ÉTABLISSEMENT attaché à un lieu (catalogue `lieux-services.json`) — hors port/marché, qui portent leur propre
 *  schéma riche. `id` STABLE, unique dans le lieu (#4277) : un lieu porte plusieurs établissements d'un même type ;
 *  `kind` désigne l'entrée du catalogue ; `label` = surcharge d'affichage facultative d'auteur ; `rest` = qualité et
 *  offres d'auberge d'un établissement d'hébergement (`hebergement` du catalogue, `estUnHebergement`) ; son accès réservé
 *  (`Acces`). */
export type PlaceService = Omit<z.output<typeof placeServiceSchema>, 'when' | 'refus'> & Acces;

/** Une offre d'auberge d'un établissement (`offreDAubergeSchema`). */
export type OffreDAuberge = z.output<typeof offreDAubergeSchema>;

/** La qualité et les offres d'auberge d'un établissement d'hébergement (`reposDAubergeSchema`). */
export type ReposDAuberge = z.output<typeof reposDAubergeSchema>;

/** L'établissement `s` est-il d'hébergement (`hebergement` de son type au catalogue `lieux-services.json`) ? */
export function estUnHebergement(s: PlaceService, cat: Catalogue = catalogueDuProcessus()): boolean {
  return entreeDeLaCollection(cat['lieux-services.json'] ?? [], s.kind.id, cat)?.hebergement === true;
}

/** Les offres d'auberge par défaut du type d'établissement `kind` (`offres` du catalogue `lieux-services.json`) ; aucune
 *  pour un type qui n'en porte pas. */
export function offresDuType(kind: string, cat: Catalogue = catalogueDuProcessus()): readonly OffreDAuberge[] {
  return entreeDeLaCollection(cat['lieux-services.json'] ?? [], kind, cat)?.offres ?? [];
}

/** Péripétie d'AUTEUR sur une route : tirée chaque jour de voyage à `chancePct` %. */
export type RoutePeril = z.infer<typeof routePerilSchema>;

/** Route entre deux lieux (`a` ↔ `b`, bidirectionnelle par défaut), praticable ou fermable. */
export type MapRoute = MapRouteTrace & Acces;

/** L'ACCÈS RÉSERVÉ d'une route ou d'un établissement (`champsDAcces`, algèbre `Condition`) — pour la route, axe ARÊTE du
 *  gating narratif, indépendant de `MapPlace.when` : un tronçon se ferme sans que le lieu déjà visité cesse d'exister
 *  sur la carte. `when` absent = toujours ouvert ; posé, il vient avec `refus`, la raison JOUEUR de la fermeture
 *  (infobulle — arbitrage 2026-08-24, jamais inline par défaut). Jugé par `refusDAcces`. */
export type Acces =
  | { when?: undefined; refus?: z.infer<typeof refusDAccesSchema> }
  | { when: NonNullable<z.output<typeof champsDAcces.when>>; refus: z.infer<typeof refusDAccesSchema> };

/** La raison de la fermeture de l'accès `acces` sous `ctx`, ou `null` : il est ouvert. Source unique du verdict d'un
 *  accès réservé, route et établissement. PUR. */
export function refusDAcces(acces: Acces, ctx: ConditionCtx): string | null {
  return acces.when !== undefined && !evalCondition(acces.when, ctx) ? acces.refus.texte : null;
}

/** Billet d'auteur d'un passage payant (EDO 01 l.142) : un forfait par place, payé une fois, d'avance,
 *  au départ de la route qui le porte, valable pour elle et pour sa `suite`. */
export type RouteBillet = z.output<typeof routeBilletSchema>;

/** Clé d'un billet : sa première route, son véhicule et son lieu de départ — un billet se marchande
 *  UNE fois (EDO 01 l.142). */
export function cleDeBillet(routeId: string, vehicule: string, depuis: string): string {
  return `${routeId}|${vehicule}|${depuis}`;
}

/** Le tracé d'une route, hors praticabilité ; ses billets à leur forme de sortie, par mode de la route. */
export type MapRouteTrace = Omit<z.output<typeof mapRouteSchema>, 'when' | 'refus' | 'billets'> & { billets?: Partial<Record<string, RouteBillet>> };

/** Réglages RAW de voyage au niveau de la carte. */
export type WorldMapParams = z.infer<typeof worldMapParamsSchema>;

export interface WorldMap {
  id: string;
  label: string;
  params?: WorldMapParams;
  /** Image de fond (URL, chemin d'asset public, ou data URI) : une VRAIE carte derrière les lieux.
   *  Présente ⇒ les lieux sont rendus à leurs `pos` EXACTS (pas de déchevauchement — la carte a sa
   *  propre échelle et des points dispersés). Absente ⇒ fond au parchemin + déchevauchement (schématique).
   *  `km` reste authoré par route (la position sur la carte est purement visuelle). */
  background?: string;
  places: MapPlace[];
  routes: MapRoute[];
}

/** Un porteur `T` dont l'`id` s'écrit en texte, avant le parse qui le marque. */
type IdEcrit<T> = T extends unknown ? Omit<T, 'id'> & { id: string } : never;
/** Une route dont les extrémités s'écrivent en texte. */
type RouteEcrite = MapRoute extends infer R ? (R extends unknown ? Omit<R, 'a' | 'b' | 'from'> & { a: { id: string }; b: { id: string }; from?: { id: string } } : never) : never;
/** Un lieu écrit en TypeScript (scénario de test) : son id et ceux de ses établissements en texte. */
type LieuEcrit = Omit<MapPlace, 'id' | 'services'> & { id: string; services?: IdEcrit<PlaceService>[] };
/** Une carte écrite en TypeScript (scénario de test), ses ids de lieu en texte. */
export type CarteEcrite = Omit<WorldMap, 'places' | 'routes'> & { places: LieuEcrit[]; routes: RouteEcrite[] };

/** Le lieu écrit `l`, ses ids parsés par les feuilles qui les déclarent (`idDeLieuSchema`, `idDEtablissementSchema`). */
function lieuEcrit(l: LieuEcrit): MapPlace {
  const { services, ...lieu } = l;
  return { ...lieu, id: idDeLieuSchema.parse(l.id), ...(services ? { services: services.map((sv) => ({ ...sv, id: idDEtablissementSchema.parse(sv.id) })) } : {}) };
}

/** La carte écrite `c`, ses lieux (`lieuEcrit`) et les extrémités de ses routes parsés ; la validation du projet
 *  (`exigerUnProjetJouable`) refuse une extrémité qui ne désigne aucun de ses lieux. */
export function carteEcrite(c: CarteEcrite): WorldMap {
  const lieu = (ref: { id: string }) => ({ id: idDeLieuSchema.parse(ref.id) });
  return { ...c, places: c.places.map(lieuEcrit), routes: c.routes.map(({ a, b, from, ...r }) => ({ ...r, a: lieu(a), b: lieu(b), ...(from ? { from: lieu(from) } : {}) })) };
}

/** Carte neuve, au libellé de la semence (`semences-de-scene.json`, `carte`) ; l'`id` vient de l'appelant, que l'hôte forge unique (`idDEntropie`, #2817). */
export function emptyWorldMap(id: string): WorldMap {
  return { id, label: semencesDeScene.carte, places: [], routes: [] };
}

/**
 * Résout un `MapPlace.port` par RÉFÉRENCE (#217) : `ref` absent → inchangé. `ref` présent → les champs
 * du catalogue `naval-ports.json` servent de DÉFAUTS, tout champ déjà présent sur `port` (surcharge
 * locale d'auteur, authoring SPARSE toléré en entrée — `Partial<PortProfile>`) l'emporte. `ref` inconnu
 * → erreur EXPLICITE (fail-fast, jamais un port silencieusement vide). Appelée par `parseProject`
 * (chargement de projet, entrée déjà résolue/concrète ou sparse à plat) et par l'éditeur au moment où
 * l'auteur choisit une réf au picker (`WorldMapEditor` — entrée sparse `{ ref }` : choisir une réf REMPLACE
 * le profil par celui du catalogue).
 * Inverse : `portVersDepot`.
 */
export function resolvePortRef(port: PortDuDocument | undefined): MapPlace['port'] {
  if (!port || port.ref === undefined) return port;
  const trouve = findNavalPortById(port.ref);
  if (!trouve) {
    throw new Error(`Lieu-port : réf de port inconnue "${port.ref}" (absente de naval-ports.json).`);
  }
  const def = structuredClone(trouve); // #2097
  return {
    ref: port.ref,
    taille: port.taille ?? def.taille,
    richesse: port.richesse ?? def.richesse,
    production: port.production ?? def.production ?? [],
    surplus: port.surplus ?? def.surplus,
    demande: port.demande ?? def.demande,
    cosmopolite: port.cosmopolite ?? def.cosmopolite,
    signal: port.signal ?? def.signal,
  };
}

/** Égalité PROFONDE de deux valeurs JSON (tableaux ordonnés, objets à clés sans ordre). */
function egalJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => egalJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * FORME CANONIQUE d'un port (dépôt) : une surcharge égale au catalogue disparaît. Sans `ref`, le port
 * est rendu tel quel (même référence). Avec `ref`, il ne garde que `ref` et chaque champ qui DIFFÈRE du défaut que `resolvePortRef({ ref })` en tire — source UNIQUE des défauts
 * comme de l'erreur de `ref` inconnue.
 */
export function portVersDepot(port: MapPlace['port']): PortDuDocument | undefined {
  if (!port || port.ref === undefined) return port;
  const { ref: _ref, ...defauts } = resolvePortRef({ ref: port.ref })!;
  const clesSurchargees = (Object.keys(defauts) as (keyof typeof defauts)[]).filter(
    (k) => port[k] !== undefined && !egalJson(port[k], defauts[k]),
  );
  const surcharges = tableTotale(clesSurchargees, (k) => port[k]) as Partial<typeof defauts>;
  return { ref: port.ref, ...surcharges };
}

/** Le lieu dont `sceneId` est la scène. */
export function placeOfScene(map: WorldMap | null | undefined, sceneId: string | undefined): MapPlace | undefined {
  if (!map || !sceneId) return undefined;
  return map.places.find((p) => p.scene.id === sceneId);
}

/** Le lieu où se tient la scène `sceneId` : celui dont elle est la scène (`placeOfScene`), sinon celui dont un point
 *  d'intérêt (`PlacePoi.sceneId`) ou un établissement (`PlaceService.scene`) y mène. */
export function lieuDeLaScene(map: WorldMap | null | undefined, sceneId: string | undefined): MapPlace | undefined {
  if (!map || !sceneId) return undefined;
  return placeOfScene(map, sceneId) ?? map.places.find((p) => p.poi?.some((poi) => poi.sceneId?.id === sceneId)
    || p.services?.some((sv) => sv.scene?.id === sceneId));
}

/** La carte `carte` où le nœud `ref` (le lieu, ou l'un de ses établissements) devient `ecrire(le sien)`. */
export function carteAvecLeNoeud(carte: WorldMap, ref: RefDeLieu, ecrire: <N extends MapPlace | PlaceService>(noeud: N) => N): WorldMap {
  const lieu = (p: MapPlace): MapPlace => (ref.etablissement === undefined
    ? ecrire(p)
    : { ...p, services: (p.services ?? []).map((sv) => (sv.id === ref.etablissement ? ecrire(sv) : sv)) });
  return { ...carte, places: carte.places.map((p) => (p.id === ref.lieu ? lieu(p) : p)) };
}

/** Le refus d'un geste qui désigne le nœud `ref` : la carte de l'état ne le porte pas. */
export const refusDuNoeud = (s: Pick<EtatDeJeu, 'worldMap'>, ref: RefDeLieu): string | null =>
  (noeudDe(s.worldMap, ref) ? null : t('carte.refus.lieuInconnu', { lieu: ref.etablissement ?? ref.lieu }));

export function placeById(map: WorldMap, id: IdDeLieu): MapPlace | undefined {
  return map.places.find((p) => p.id === id);
}

/** Le nom du lieu `id` de la carte `map`, son absence nommée sans carte ni lieu (`libelleOuAbsence`). */
export function nomDuLieu(map: WorldMap | null | undefined, id: IdDeLieu) {
  return libelleOuAbsence(map ? placeById(map, id) : undefined, 'lieu', id);
}

/** La Taille du lieu `place`, MSRC 13 l.44-50 : celle de son port résolu, sinon la sienne ; `undefined` hors
 *  agglomération. SEUL lecteur de la Taille d'un lieu. */
export function tailleDuLieu(place: Pick<MapPlace, 'port' | 'taille'>): number | undefined {
  return place.port?.taille ?? place.taille;
}

/** La Richesse du lieu `place`, MSRC 13 l.52-60 : celle de son port résolu, sinon la sienne. SEUL lecteur de la Richesse
 *  d'un lieu. */
export function richesseDuLieu(place: Pick<MapPlace, 'port' | 'richesse'>): number | undefined {
  return place.port?.richesse ?? place.richesse;
}

/** La colonne de Disponibilité d'un marchand, LDB 59 l.25-34 : la `surcharge` de son entité, sinon la colonne de la Taille
 *  du `lieu` où il se tient (`colonneDeLaTaille`) ; `undefined` hors de tout lieu de taille connue, la faute d'auteur que
 *  refuse `validateScene`. SEULE résolution, du hub comme de la scène. */
export function colonneDeDisponibiliteDuMarchand(surcharge: Settlement | undefined, lieu: Pick<MapPlace, 'port' | 'taille'> | undefined, cat: Catalogue = catalogueDuProcessus()): Settlement | undefined {
  if (surcharge) return surcharge;
  const taille = lieu && tailleDuLieu(lieu);
  return taille === undefined ? undefined : colonneDeLaTaille(taille, cat);
}

/** Le profil de marché que le moteur reçoit du lieu `place` : son marché d'auteur à la Taille et à la Richesse du lieu
 *  (`tailleDuLieu`, `richesseDuLieu`) ; `undefined` sans marché, ou sans l'une d'elles, le document en cours d'édition que
 *  refuse `mapPlaceSchema`. */
export function marcheDuLieu(place: MapPlace): LandMarketProfile | undefined {
  const taille = tailleDuLieu(place);
  const richesse = richesseDuLieu(place);
  return place.market && taille !== undefined && richesse !== undefined ? { ...place.market, taille, richesse } : undefined;
}

/** Ce que lit le lieu où se tient le groupe : la position de la compagnie du groupe (`positionDuGroupe`) et la carte. */
export type EtatDuLieuDuGroupe = Pick<EtatDeJeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>;

/** Le lieu où se tient le groupe (`positionDuGroupe`), `undefined` en route ou hors carte. */
export function lieuDuGroupe(s: EtatDuLieuDuGroupe): MapPlace | undefined {
  const lieu = positionDuGroupe(s)?.lieu;
  return lieu && s.worldMap ? placeById(s.worldMap, lieu) : undefined;
}

function regionDeLaScene(regions: RegionsDeProjet | undefined, id: string | undefined): string | undefined {
  return id === undefined ? undefined : Object.entries(regions ?? {}).find(([, [, scenes]]) => scenes.includes(id))?.[0];
}

/** CRB 046 l.5, l.89 ; LDB 22 l.64 */
export function regionDuLieu(s: Pick<EtatDeJeu, 'campaignDoc' | 'worldMap'>, lieuId: IdDeLieu | undefined): string | undefined {
  const lieu = lieuId && s.worldMap ? placeById(s.worldMap, lieuId) : undefined;
  return regionDeLaScene(s.campaignDoc?.regions, lieu?.scene.id);
}

/** CRB 046 l.5, l.89 ; LDB 22 l.64 */
export function regionDeLaHalte(s: Pick<EtatDeJeu, 'campaignDoc' | 'travelPlan' | 'worldMap'>): string | undefined {
  const routeId = s.travelPlan?.routeId;
  const route = s.worldMap?.routes.find((r) => r.id === routeId);
  return regionDeLaScene(s.campaignDoc?.regions, route?.ancreRegionaleDesHaltes?.id);
}

/** CRB 046 l.5, l.89 ; LDB 22 l.64 */
export function regionDuGroupe(s: Pick<EtatDeJeu, 'campaignDoc' | 'enSceneDepuis' | 'compagnies' | 'compagnieDuGroupe' | 'lieuOuvert' | 'scene' | 'travelPlan' | 'worldMap'>): string | undefined {
  const regions = s.campaignDoc?.regions;
  if (!regions) return undefined;
  const lieu = s.lieuOuvert ? lieuDuGroupe(s) : undefined;
  if (lieu) return regionDeLaScene(regions, lieu.scene.id);
  if (s.travelPlan && s.enSceneDepuis === null) return undefined;
  const sceneId = s.scene?.id;
  return regionDeLaScene(regions, sceneId) ?? regionDeLaScene(regions, lieuDeLaScene(s.worldMap, sceneId)?.scene.id);
}

/** MSRC 7 l.109-111 */
export function caleSecheDuLieu(lieu: MapPlace | undefined): CaleSecheFluviale | undefined {
  if (lieu?.amarrage !== 'cale-seche') return undefined;
  return { constructeur: lieu.constructeurDeBateaux, materiauxPourLeGroupe: lieu.materiauxCaleSeche };
}

/** MSRC 7 l.172-178 */
export function estBateauFluvial(vessel: Pick<CampaignVessel, 'vehicleId'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return milieuDeLaCoque({ creatureId: vessel.vehicleId }, undefined, cat) === 'fluvial';
}

/** Le quai du navire de campagne posé au lieu du groupe. MDG 15 l.319 ; MSRC 7 l.109-111 */
export function quaiDuGroupe(s: EtatDuLieuDuGroupe, vessel: Pick<CampaignVessel, 'vehicleId'>): { escale?: IdDeLieu } {
  const lieu = lieuDuGroupe(s);
  return lieu && (lieu.port || estBateauFluvial(vessel)) ? { escale: lieu.id } : {};
}

/** Catégorie d'un service résolu — routage du hub de lieu (#343). `port`/`marche`/`auberge` ont un
 *  panneau dédié ; `autre` = service de catalogue générique (temple/forgeron/guilde…). */
export type PlaceServiceCategory = 'port' | 'marche' | 'auberge' | 'autre';

/** Le tronc d'un service résolu (`ResolvedPlaceService`). `port` pointe la donnée existante du nœud ; `market` est le
 *  profil que le moteur reçoit du lieu (`marcheDuLieu`). */
interface ServiceResolu {
  /** id de routage : `'port'`, `'marche'`, l'`id` d'un établissement déclaré, ou `'auberge'` (dérivée de la scène). */
  id: IdDEtablissement | (typeof SERVICE_CITE)[keyof typeof SERVICE_CITE];
  /** L'entrée du catalogue `lieux-services.json` dont le service est une instance. */
  kind: string;
  label: string;
  /** Le `label` est le nom que l'auteur a donné à l'établissement (`PlaceService.label`), pas le libellé de son type. */
  nommeParLAuteur?: true;
  icon?: IconId;
  desc?: string;
  port?: NonNullable<MapPlace['port']>;
  market?: LandMarketProfile;
  /** Réplique de boniment (catalogue `lieux-services.json`) du bandeau d'interlocuteur statique. */
  hostLine?: string;
  /** Bande d'ambiance par défaut (catalogue `lieux-services.json`, id du registre des fonds de l'hôte). */
  backdrop?: string;
  /** Archétype marchand (catalogue `lieux-services.json`, ex. `armurier` pour le forgeron) — porte vers
   *  le système marchand EXISTANT (`ouvrirLaBoutique`, #369), aucun système neuf. */
  merchantArchetype?: string;
  /** Écran plein-champ EXISTANT vers lequel le service porte (catalogue `lieux-services.json`) :
   *  `port` = l'écran de port (onglet Chantier par défaut), sous garde de navire de campagne. */
  opensScreen?: 'port';
  /** Libellé du bouton d'entrée du service qui porte un `opensScreen` (catalogue). */
  enterLabel?: string;
  /** L'accès réservé de l'établissement déclaré (`PlaceService`), référencé ; absent : toujours ouvert. */
  acces?: Acces;
  /** La scène de l'établissement déclaré (`PlaceService.scene`). */
  scene?: PlaceService['scene'];
}

/** Une offre d'auberge de la nuit : celle d'un établissement, ou celle de son type au catalogue (`offresDuType`). */
export type OffreDuRepos = Omit<OffreDAuberge, 'source'>;

/** Les offres d'une auberge de scène, hors de tout établissement déclaré : celles du type `auberge` au catalogue. */
export const offresDeLAubergeDeScene = (cat: Catalogue = catalogueDuProcessus()): readonly OffreDAuberge[] => offresDuType(SERVICE_CITE.auberge, cat);

/** Le repos d'un établissement d'hébergement, résolu une fois (`placeServices`) : ses lieux de repos, sa qualité et ses
 *  offres d'auberge, RÉFÉRENCÉES depuis leur porteur. */
export interface ReposDeLEtablissement {
  places: RestPlaces;
  quality: QualiteDeRepos;
  offres: readonly OffreDuRepos[];
}

/** Un établissement d'hébergement résolu : il porte TOUJOURS son repos (celui de l'établissement déclaré, ou celui de la
 *  scène pour l'auberge dérivée). */
export type ServiceDHebergement = ServiceResolu & { category: 'auberge'; rest: ReposDeLEtablissement };

/** Un service RÉSOLU d'un lieu (sortie de `placeServices`) — vocabulaire UNIQUE consommé par le hub de lieu (#343) et
 *  l'auberge : un établissement d'hébergement, ou un service sans repos. */
export type ResolvedPlaceService = ServiceDHebergement | (ServiceResolu & { category: Exclude<PlaceServiceCategory, 'auberge'>; rest?: never });

/** Icône (id du registre `src/data/schemas/icons`) d'un service résolu : le catalogue (`lieux-services.json`) fournit
 *  la sienne via `placeServices`, sinon un défaut générique. PUR (id → id), source unique partagée par le
 *  hub, le plan et l'aperçu d'éditeur. */
export function serviceIcon(s: ResolvedPlaceService): IconId {
  return s.icon ?? 'navigation/point-d-entree';
}

/** Le nom d'un point d'intérêt : son `label` s'il mène à une scène, le nom du service résolu qu'il vise sinon
 *  (`services`, sortie de `placeServices`), son id à défaut. PUR, source unique du nom d'un point d'intérêt. */
export function nomDuPoi(poi: PlacePoi, services: readonly ResolvedPlaceService[]): string {
  if (poi.service === undefined) return poi.label;
  const id = poi.service.id;
  return services.find((s) => s.id === id)?.label ?? id;
}

/** id STABLE du marchand VIRTUEL d'un service de lieu (#369) : le service de catalogue (forgeron…) n'a
 *  aucune `SceneEntity` de scène — l'écran marchand s'ouvre quand même, keyé sur cet id pour son propre
 *  stock persistant (`merchantStocks`). PUR/testable, source unique du format. */
export function placeServiceMerchantId(ref: Required<RefDeLieu>): string {
  return `lieu:${ref.lieu}:${ref.etablissement}`;
}

/** Le repos en AUBERGE porté par une scène (`rest.auberge`, ou la première `restZone` qui l'offre), résolu par
 *  `reposDeLaScene` — la scène reste la SOURCE de vérité, référencée jamais copiée sur le nœud. */
export function sceneAubergeOffer(scene?: Scene): ReturnType<typeof reposDeLaScene> | undefined {
  if (!scene) return undefined;
  if (scene.rest?.auberge) return reposDeLaScene(scene);
  const zone = (scene.restZones ?? []).find((z) => z.places.auberge);
  return zone && reposDeLaScene(scene, zone);
}

/** Les services de lieu que le CODE cite par id (`placeServices`), typés par l'espace
 *  `lieux-services.json` de `IdsParEspace`. */
export const SERVICE_CITE = { port: 'port', marche: 'marche', auberge: 'auberge' } as const satisfies Record<string, IdsParEspace['lieux-services.json']>;

/**
 * API UNIQUE des SERVICES d'un lieu (#343) : compose en UNE liste le port (`place.port`), le marché
 * (`marcheDuLieu`) et les services extensibles du catalogue (`place.services`, `lieux-services.json`),
 * plus l'auberge — l'établissement d'hébergement déclaré, OU, sans lui, dérivée de l'offre de repos de la scène liée. Zéro
 * duplication de vérité : chaque payload RÉFÉRENCE sa donnée d'origine (port/offre de repos), le marché se composant
 * à la Taille et à la Richesse du lieu ; il n'en est jamais recopié une seconde source. Consommée par le hub de lieu, l'écran du lieu (`lieuEnVue`), le
 * repos (`reposDuLieu`), l'auberge (`recueillirLesRumeurs`), l'échoppe (`ouvrirLaBoutique`) et `validateScene`.
 */
export function placeServices(place: MapPlace, scene?: Scene, cat: Catalogue = catalogueDuProcessus()): ResolvedPlaceService[] {
  const out: ResolvedPlaceService[] = [];
  const defs = cat['lieux-services.json'] ?? [];
  if (place.port) {
    const def = garanti(entreeDeLaCollection(defs, SERVICE_CITE.port, cat), SERVICE_CITE.port, 'service de lieu');
    out.push({ id: 'port', kind: SERVICE_CITE.port, category: 'port', label: def.label, icon: def.icon, desc: def.desc, port: place.port, hostLine: def.hostLine, backdrop: def.backdrop?.id });
  }
  const market = marcheDuLieu(place);
  if (market) {
    const def = garanti(entreeDeLaCollection(defs, SERVICE_CITE.marche, cat), SERVICE_CITE.marche, 'service de lieu');
    out.push({ id: 'marche', kind: SERVICE_CITE.marche, category: 'marche', label: def.label, icon: def.icon, desc: def.desc, market, hostLine: def.hostLine, backdrop: def.backdrop?.id });
  }
  for (const s of place.services ?? []) {
    const def = entreeDeLaCollection(defs, s.kind.id, cat);
    const service: ServiceResolu = {
      id: s.id,
      kind: s.kind.id,
      label: s.label ?? def?.label ?? s.kind.id,
      ...(s.label !== undefined ? { nommeParLAuteur: true as const } : {}),
      icon: def?.icon,
      desc: def?.desc,
      hostLine: def?.hostLine,
      backdrop: def?.backdrop?.id,
      merchantArchetype: def?.merchantArchetype?.id,
      opensScreen: def?.opensScreen,
      enterLabel: def?.enterLabel,
      acces: s,
      ...(s.scene ? { scene: s.scene } : {}),
    };
    out.push(def?.hebergement
      ? { ...service, category: 'auberge', rest: { places: { auberge: true }, quality: s.rest?.quality ?? 'normale', offres: s.rest?.offres ?? def.offres ?? [] } }
      : { ...service, category: 'autre' });
  }
  // Auberge DÉRIVÉE de la scène si le lieu ne déclare aucun service d'hébergement mais que la scène offre
  // le couchage en auberge — source unique = la scène.
  if (!out.some((sv) => sv.category === 'auberge')) {
    const repos = sceneAubergeOffer(scene);
    if (repos) {
      const def = garanti(entreeDeLaCollection(defs, SERVICE_CITE.auberge, cat), SERVICE_CITE.auberge, 'service de lieu');
      const rest: ReposDeLEtablissement = { ...repos, offres: repos.offres ?? def.offres ?? [] };
      out.push({ id: 'auberge', kind: SERVICE_CITE.auberge, category: 'auberge', label: def.label, icon: def.icon, desc: def.desc, rest, hostLine: def.hostLine, backdrop: def.backdrop?.id });
    }
  }
  return out;
}

/** Colonne Produits/Production d'un profil commercial, TERRESTRE ou MARITIME (MSRC 13 ; MDG 15 l.321) :
 *  la plaque tournante (entrée marqueur `tradeHub`) et les seules MARCHANDISES, en libellés. PUR. */
export function produitsDuProfil(
  production: readonly string[] | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { plaque: string | null; marchandises: string[] } {
  const produits = (production ?? []).map((id) => ({ id, entree: findCargoEntryById(id, cat) }));
  return {
    plaque: produits.find(({ entree }) => isTradeHubEntry(entree))?.entree?.label ?? null,
    marchandises: produits.filter(({ entree }) => !entree || isEchangeable(entree))
      .map(({ id, entree }) => entree?.label ?? id),
  };
}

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

/** Lieux EXISTANTS de la carte (`MapPlace.when`) — frère NŒUD de `routesFrom` : source unique de la
 *  liste de lieux offerte au joueur (rendu, cadrage, déchevauchement). `ctx` absent : aucune
 *  évaluation, tous les lieux sont rendus. */
export function visiblePlaces(map: WorldMap, ctx?: ConditionCtx): MapPlace[] {
  return map.places.filter((p) => p.when == null || ctx == null || evalCondition(p.when, ctx));
}

/** Routes que la carte du monde TRACE et rend cliquables depuis `placeId`, dans l'ordre de `map.routes` :
 *  les deux extrémités parmi `visiblePlaces`, et offertes par `routesEtat` (ouvertes ou fermées-consultables).
 *  Lue par le rendu (`WorldMapView`) et l'outillage de recette (`__wfrp.routes`/`clickRoute`). */
export function routesCliquables(map: WorldMap, placeId: IdDeLieu, ctx?: ConditionCtx): { route: MapRoute; ouverte: boolean }[] {
  const visibles = new Set(visiblePlaces(map, ctx).map((p) => p.id));
  const etats = new Map(routesEtat(map, placeId, ctx).map((e) => [e.route.id, e]));
  return map.routes.flatMap((r) => {
    const e = etats.get(r.id);
    return e && visibles.has(r.a.id) && visibles.has(r.b.id) ? [e] : [];
  });
}

/** L'autre extrémité d'une route. */
export function otherEnd(route: MapRoute, placeId: IdDeLieu): IdDeLieu {
  return route.a.id === placeId ? route.b.id : route.a.id;
}

// ── Anti-chevauchement des médaillons (rendu seulement — n'affecte JAMAIS `pos`) ─────────────
/** Le cadre de la carte, en unités du viewBox. */
export const CADRE = { w: 100, h: 64 } as const;

/** Écart mini visé entre deux médaillons (unités viewBox) : un médaillon et son cartouche s'y lisent sans se coller. */
const ECART_DES_MEDAILLONS = 8;

/** La position de rendu de chaque lieu de `places` sur la carte `map`, en unités du viewBox (x 0..100, y 0..64) : à
 *  son `pos` exact sur une vraie carte de fond (`background`), écartée de ses voisins sinon (`declutterPositions`). */
export function positionsDeRendu(map: WorldMap, places: readonly MapPlace[]): Map<string, { x: number; y: number }> {
  const pts = places.map((p) => ({ id: p.id, x: p.pos.x, y: p.pos.y * 0.64 }));
  return map.background ? new Map(pts.map((p) => [p.id, { x: p.x, y: p.y }])) : declutterPositions(pts, ECART_DES_MEDAILLONS, 80);
}

/** Point de rendu d'un lieu : id + position en unités du viewBox de la carte (x 0..100, y 0..64). */
export interface RenderPoint { id: string; x: number; y: number }

/** Hash déterministe d'un id → angle de séparation stable (aucune entropie : la carte ne « bouge »
 *  pas d'un rendu à l'autre, même contrainte que `routeCurve` côté vue). */
function hashAngle(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((h >>> 0) % 360) * (Math.PI / 180);
}

/**
 * Écarte les médaillons trop proches, de façon PURE et DÉTERMINISTE, pour rendre lisibles les
 * grandes cartes où 27+ lieux se chevauchent au centre (ex. le Reik). Répulsion itérative des
 * PAIRES dont la distance est < `minDist` : chaque paire est repoussée le long de son axe de la
 * moitié du déficit de chaque côté (les deux bougent symétriquement) ; deux points EXACTEMENT
 * confondus sont séparés selon un angle dérivé de la somme de leurs id (déterministe, pas de RNG).
 * Le résultat est borné dans le cadre `[0..w] × [0..h]`. N'affecte QUE les positions de rendu —
 * les `pos` d'authoring restent intacts (la donnée n'est pas mutée).
 *
 * @param points   positions de rendu `{id, x, y}` (l'ordre d'entrée fixe l'ordre de résolution des paires)
 * @param minDist  distance minimale visée entre deux médaillons (unités viewBox)
 * @param iterations passes de relaxation (chaque passe rapproche du minimum sans jamais « exploser »)
 * @param frame    cadre de bornage (défaut : le viewBox de la carte, 100 × 64)
 * @returns une `Map<id, {x, y}>` des positions écartées, dans le MÊME repère que l'entrée.
 */
export function declutterPositions(
  points: RenderPoint[],
  minDist: number,
  iterations = 60,
  frame: { w: number; h: number } = CADRE,
): Map<string, { x: number; y: number }> {
  // Copie de travail (on ne mute pas l'entrée) ; l'ordre est celui de `points` → déterministe.
  const pts = points.map((p) => ({ id: p.id, x: p.x, y: p.y }));
  const clamp = (v: number, max: number) => (v < 0 ? 0 : v > max ? max : v);

  for (let it = 0; it < iterations; it++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        if (dist >= minDist) continue;
        if (dist < 1e-6) {
          // Points confondus : séparer selon un angle dérivé des id (stable, sans RNG).
          const ang = hashAngle(a.id + '|' + b.id);
          dx = Math.cos(ang); dy = Math.sin(ang); dist = 1;
        }
        // Décalage : chaque point s'éloigne de la moitié du déficit le long de l'axe de la paire.
        const push = (minDist - dist) / 2;
        const ux = dx / dist, uy = dy / dist;
        a.x = clamp(a.x - ux * push, frame.w); a.y = clamp(a.y - uy * push, frame.h);
        b.x = clamp(b.x + ux * push, frame.w); b.y = clamp(b.y + uy * push, frame.h);
        moved = true;
      }
    }
    if (!moved) break; // convergé : toutes les paires respectent déjà `minDist`.
  }

  const out = new Map<string, { x: number; y: number }>();
  for (const p of pts) out.set(p.id, { x: p.x, y: p.y });
  return out;
}

// ── Format de PROJET (export/import éditeur) ────────────────────────────────────────────────
// `{ type: 'projet', id, label, versionContenu, scenes, worldMap?, narratif }` (paquet de campagne
// auto-suffisant, #765 ; enveloppe PLATE depuis #1467 L1b, posée par la fabrique `document()` depuis
// #1552). Aucun numéro de forme : `projetSchema` est le contrôle de format (#2404).
import { validerFormeVivante, rapportDeFautes, lieuDe, cheminLisible, type Faute, type RefusDeFormeVivante } from '../data/schemas/validate';
import { projetSchema, regionsDuPaquetSchema } from '../data/schemas/defs-scenes/projet';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import type { SourceRef } from '../data/schemas/grammaire/valeurs';
import { versDisque } from '../data/schemas/grammaire/prose';
import { entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Identité de campagne pour la bibliothèque (#766) — PLATE à la racine du document depuis #1467
 *  L1b, posée par l'enveloppe de `document()` depuis #1552. Le trio `id`/`label`/`versionContenu`
 *  est REQUIS (#1552, commentaire 5481625275 du 2026-08-31 : « Un projet se NOMME avant d'être
 *  enregistré (Recommandé) ») ; la PROVENANCE l'est aussi, sous la forme `source` OU `maison`. */
export interface ProjectIdentite {
  /** Type du document — l'enveloppe l'écrit dans le JSON et le schéma le vérifie au parse. */
  type: 'projet';
  id: string;
  label: string;
  icon?: IconId;
  /** Numéro de CONTENU de l'auteur, jamais un numéro de forme. */
  versionContenu: number;
  desc?: string;
  auteur?: string;
  /** Folio du livre dont la campagne est tirée — exclusif de `maison`, jamais des deux absents. */
  source?: SourceRef;
  /** Raison, en clair, d'une campagne qu'aucun livre ne publie. */
  maison?: string;
}

export interface ProjectDoc extends ProjectIdentite {
  scenes: Scene[];
  worldMap?: WorldMap;
  regions?: RegionsDeProjet;
  /** Axes de forces et faiblesses déclarés par le projet (#409, ids de `src/data/axes.json`).
   *  La lecture de projets existants garde le champ facultatif. */
  activeAxes?: string[];
  /** Bloc NARRATIF embarqué (#765) : affaires, indices, presets de PNJ, objets de la campagne —
   *  référence la règle globale PAR ID, jamais réinjecté dans `src/data` (`data/schemas/defs-scenes/narratif.ts`). */
  narratif: NarratifBlock;
}

/**
 * LE constructeur du document de projet — l'unique enveloppe que l'application ÉCRIT, quelle que
 * soit la sortie : « Enregistrer » et « Exporter JSON » de l'éditeur, import d'un fichier à la
 * bibliothèque, export d'une entrée. Il vit ICI, avec `ProjectDoc` et la porte `parseProject` : ce
 * qu'on écrit et ce qu'on relit ont un seul propriétaire.
 *
 * Les générateurs de campagne des projets y DÉLÈGUENT aussi (`projectDoc`) : une
 * seule fabrique de la forme (credo.md:3-4).
 *
 * ORDRE D'ÉCRITURE : `id`, `type`, `label`, le reste de l'identité, `narratif`, `scenes`,
 * puis `worldMap` et `activeAxes` — l'ordre des paquets GÉNÉRÉS, figé à l'octet par
 * la suite des générateurs de chaque projet (#1601). Les clés optionnelles ne s'écrivent que FOURNIES :
 * un `worldMap: undefined` posé se lirait « carte effacée » au diff du document, là où son absence
 * dit « aucune carte ».
 */
export function documentDeProjet(
  identite: ProjectIdentite,
  scenes: Scene[],
  { worldMap, regions, activeAxes, narratif }: { worldMap?: WorldMap | null } & Pick<ProjectDoc, 'regions' | 'activeAxes' | 'narratif'>,
): ProjectDoc {
  const { id, type, label, ...resteDeLIdentite } = identite;
  return {
    id,
    type,
    label,
    ...resteDeLIdentite,
    narratif,
    scenes,
    ...(worldMap ? { worldMap } : {}),
    ...(activeAxes ? { activeAxes } : {}),
    ...(regions ? { regions } : {}),
  };
}

/** Vue TS du document PROUVÉ par `projetSchema`. Le type se dérive par `DatasetDe`/`EntreeDe`
 *  (`data/schemas/datasets.ts`) ; la vue `ProjectDoc` reste parce qu'aucun sens d'assignation ne tient entre
 *  elle et le dérivé (`layers` optionnel au schéma, requis dans `Scene` ; `effectZones` divergent). */
type CarteDuDocument = Omit<WorldMap, 'places'> & {
  places: (Omit<MapPlace, 'port'> & { port?: PortDuDocument })[];
};

type ProjetProuve = Omit<ProjectDoc, 'worldMap'> & { worldMap?: CarteDuDocument };

/** Étape de la porte qui a refusé : document d'un autre format ou mal formé (`projetSchema`), prose
 *  adressée non matérialisée (la FORME DISQUE d'un projet livré, `proseNonMaterialisee`), ou entrée de
 *  bibliothèque (`campagneDeLEntree`, #1627). */
export type CauseDeRefus = 'schema' | 'prose-non-materialisee' | 'entree';

/** LE terme d'un projet, puis d'une scène, que la porte refuse : sans numéro de version, un document
 *  d'un autre format et un document fautif se refusent par le MÊME schéma (#2404). Sujet du rapport de
 *  la porte, et dit par chaque écran qui montre un refus. */
export const PROJET_AUTRE_FORMAT = 'Projet d’un autre format, ou mal formé';
export const SCENE_AUTRE_FORMAT = 'Scène d’un autre format, ou mal formée';

/** Refus de la porte `parseProject`, MESURÉ : la cause et les fautes (chemin + message), à charge de
 *  l'appelant de les dire à sa surface. Le `message` reste le rapport TECHNIQUE de la porte. Patron :
 *  `EntreeEnSceneNonAtteinte` (`entreeEnScene.ts`). */
export class ProjetRefuse extends Error {
  readonly cause: CauseDeRefus;
  readonly fautes: readonly Faute[];

  constructor(cause: CauseDeRefus, fautes: readonly Faute[], message: string) {
    super(message);
    this.name = 'ProjetRefuse';
    this.cause = cause;
    this.fautes = fautes;
  }
}

/** Toute erreur qui n'est pas un refus de la porte remonte telle quelle : SOURCE UNIQUE du
 *  traducteur de `ProjetRefuse` (`refusDeLaPorteDuProjet`). */
export function exigerUnRefus(err: unknown): asserts err is ProjetRefuse {
  if (!(err instanceof ProjetRefuse)) throw err;
}

/** Refus hors schéma : une seule faute, rapportée `Projet invalide : <faute>.` */
export function refusDeForme(cause: CauseDeRefus, chemin: readonly (string | number)[], faute: string, cat: Catalogue = catalogueDuProcessus()): ProjetRefuse {
  return new ProjetRefuse(cause, [{ chemin, lieu: lieuDe(projetSchema, undefined, chemin, cat), message: faute, code: cause }], `Projet invalide : ${faute}.`);
}

/** Une scène persistée HORS de son projet (filet de crash de l'éditeur, `editorAutosave.ts`), PROUVÉE
 *  par la porte de `parseProject` (`validerFormeVivante`, sur `sceneSchema`), puis `normalizeScene`. Les
 *  FK intra-document de `projetSchema` (`entity.presetId` → `narratif.presetsPnj`, références narratives
 *  des Effects) restent à la porte du projet : une scène seule n'a pas de narratif. Ce qui suit la porte
 *  est une faute du jeu, et se propage. */
export function parseSceneDeProjet(scene: unknown, cat: Catalogue = catalogueDuProcessus()): Scene {
  const refus = validerFormeVivante(sceneSchema, scene, cat);
  if (refus) throw refusDeFormeVivante('Scène', refus);
  return normalizeScene(scene as Scene);
}

function refusDeFormeVivante(sujet: 'Projet' | 'Scène', { cause, fautes }: RefusDeFormeVivante): ProjetRefuse {
  if (cause === 'schema') return new ProjetRefuse(cause, fautes, rapportDeFautes(sujet === 'Projet' ? PROJET_AUTRE_FORMAT : SCENE_AUTRE_FORMAT, fautes));
  return new ProjetRefuse(cause, fautes, `${sujet} invalide : ${fautes.map((f) => cheminLisible(f.lieu)).join(', ')} — ${fautes[0].message}`);
}

/** Parse un document de projet. `validerFormeVivante` (`projetSchema` sur la forme disque, puis la
 *  complétude de la prose sur le reçu, #2001) est le SEUL contrôle de forme (#2404) : un document d'un
 *  autre format, ou fautif, est REFUSÉ (`ProjetRefuse`, cause `schema`, rapport zod), jamais migré ; une
 *  prose adressée sans son texte (la forme disque d'un projet livré : un lecteur Node passe par
 *  `lireProjetLivre`) l'est sous la cause `prose-non-materialisee`. `projetSchema` porte la FORME et les
 *  sémantiques du seam — FK `activeAxes` → `axes.json`, FK `worldMap.places[].port.ref` →
 *  `naval-ports.json`, invariants du bloc narratif, FK intra-document `entity.presetId` →
 *  `narratif.presetsPnj`, invariant d'identité —, validé AVANT `resolvePortRef` et `normalizeScene`.
 *  Chaque scène ressort passée par `normalizeScene` (`scene.ts`), au SEUL point d'entrée. La porte
 *  juge chaque id sous `cat`. Elle n'altère JAMAIS ce qu'on lui passe. Ce qui suit la porte travaille sur un document PROUVÉ : une
 *  exception y est une faute du jeu, pas de l'auteur, et se propage. Inverse : `projetVersDepot`. */
export function parseProject(data: unknown, cat: Catalogue = catalogueDuProcessus()): ProjectDoc {
  const refus = validerFormeVivante(projetSchema, data, cat);
  if (refus) throw refusDeFormeVivante('Projet', refus);
  // La porte VIENT de prouver la forme : le document se relit donc sous sa VUE TS, en une conversion
  // (`ProjetProuve`, ci-dessus) plutôt que par un aller-retour `unknown`. Les champs d'identité sortent
  // du RESTE, typés : rien de ce que le document porte en plus ne peut s'y glisser muet.
  const doc = data as ProjetProuve;

  // Carte et lieux NEUFS : les ports se résolvent sur la copie, jamais sur le document reçu.
  const { scenes, worldMap: carteRecue, regions, activeAxes, narratif, ...identite } = doc;
  const worldMap = carteRecue && {
    ...carteRecue,
    places: carteRecue.places.map((p) => {
      const { port, ...lieu } = p;
      return port ? { ...p, port: resolvePortRef(port) } : lieu;
    }),
  };
  return { ...identite, scenes: scenes.map(normalizeScene), worldMap, activeAxes, narratif, ...(regions ? { regions } : {}) };
}

export function exigerLesRegionsDuPaquet(scenes: readonly Scene[], regions: RegionsDeProjet | undefined, cat: Catalogue): void {
  if (regions === undefined) return;
  const refus = validerFormeVivante(regionsDuPaquetSchema, { scenes, regions }, cat);
  if (refus) throw refusDeFormeVivante('Projet', refus);
}

/**
 * FORME DÉPÔT d'un document de projet — le fichier que l'on commite sous `src/scenes/` : inverse de
 * TOUTES les matérialisations du chargement, la prose adressée (`versDisque`) et les ports par
 * référence (`portVersDepot`). Fonction PURE, elle rend une copie.
 */
export function projetVersDepot<T extends { worldMap?: WorldMap }>(doc: T): Omit<T, 'worldMap'> & { worldMap?: CarteDuDocument } {
  const disque = versDisque(doc);
  const carte = disque.worldMap;
  if (!carte) return disque;
  return { ...disque, worldMap: { ...carte, places: carte.places.map((p) => (p.port ? { ...p, port: portVersDepot(p.port) } : p)) } };
}

/** Le TEXTE du fichier commité d'un document de projet : sa forme dépôt (`projetVersDepot`), au format du dépôt. */
export function texteDuDepot<T extends { worldMap?: WorldMap }>(doc: T): string {
  return `${JSON.stringify(projetVersDepot(doc), null, 1)}\n`;
}
