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
import type { IdDeMotifDe } from '../data/schemas/motifs';
import type { DecorDeCarte } from '../data/schemas/grammaire/decor';
import type { Scene } from './monde/scene';
import type { CampaignVessel, EtatDeJeu, EtatObserve } from './etat';
import type { Get, Set } from './flowTypes';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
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
import type { Acces } from '../data/schemas/grammaire/acces';
import type { Offre, OffreDEtablissement } from '../data/schemas/grammaire/offre';
import type { NiveauDEtablissement } from '../data/schemas/grammaire/etablissement';
import type { couchageDAubergeSchema, reposDAubergeSchema } from '../data/schemas/grammaire/hebergement';
import type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
import type { routeBilletSchema } from '../data/schemas/grammaire/route';
import type { TravelMode } from '../engine/travel';
import type { EtatDeLEtablissement } from '../engine/croissances';
import { constructionsDebout } from '../engine/constructions';
import type { Designe, RaisonDuRefus } from '../engine/journal';
import { ligneeDeRegion, villeDe, villesDe, villesParentesDe, type regionSchema } from '../data/schemas/grammaire/region';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { NomDeDonnee } from '../i18n/playerText';
import { noeudDe } from '../engine/factions';
import { compagnieDeLaPlace, compagnieParId, employeurDuGroupe, placeDuHeros } from './compagnies';
import type { IdDeCompagnie, IdDeRoute } from './designations';
import type { IdDeLieu, IdDEtablissement, IdDeRegion } from '../lib/idDeLieu';
import { idDeLieuSchema, idDEtablissementSchema, idDeRegionSchema, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { tableTotale } from '../lib/tableTotale';
import { normalizeScene, reposDeLaScene } from './monde/scene';
import { memoByRef } from './monde/sceneMemo';
import type { PortProfile } from '../engine/seaVoyage';
import { findCargoEntryById, isEchangeable } from '../engine/cargo';
import { type LandMarketProfile } from '../engine/landCargo';
import { isTradeHubEntry } from '../engine/cargo';
import type { RestPlaces } from './restFlow';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition, objetsQuiCouvrent, refusDAcces, type ConditionCtx } from '../engine/flowCore';
import { trouveDans } from '../engine/milieux';
import { libelleOuAbsence } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { colonneDeLaTaille } from '../engine/disponibilite';
import {
  apportsActifs,
  croissanceDuLieu,
  estUneAgglomeration,
  niveauEnVue,
  richesseEcrite,
  tailleEcrite,
  type VueDuRavitaillement,
  marqueDeLaSorte,
  marquesActives,
  tenuALOeuvre,
} from '../engine/croissances';
import { settlementSchema, type Settlement } from '../data/schemas/grammaire/valeurs/enums';
import type { compagnieDeDepartSchema, TenantDAuteur } from '../data/schemas/grammaire/faction';
import type { Id } from '../data/schemas/grammaire/ref';
import type { ChefsDuLieu, EffectifDuLieu } from '../data/schemas/grammaire/effectif';

/** Le marché qu'un auteur pose sur un lieu : le profil du moteur sans sa Taille ni sa Richesse, que porte le lieu
 *  (`tailleEcrite`, `richesseEcrite`). */
export type MarcheDAuteur = z.output<typeof landMarketProfileSchema>;

type ChampsDAmarrage = Pick<z.output<typeof mapPlaceSchema>, 'amarrage' | 'constructeurDeBateaux' | 'materiauxCaleSeche'>;

/** Qui répare une coque au lieu, et ce qu'il fournit au groupe qui la répare. MSRC 30 l.5-7 */
export interface InstallationsDuLieu {
  constructeur?: ChampsDAmarrage['constructeurDeBateaux'];
  materiauxPourLeGroupe?: ChampsDAmarrage['materiauxCaleSeche'];
}

type PortSansReference = PortProfile & { navalPort?: undefined };
type PortDuDocument = PortSansReference | (Omit<z.input<typeof portProfileSchema>, 'navalPort'> & { navalPort: { id: string } });

/** Lieu posé sur la carte. On y arrive par un trajet (`arriverAuLieu`) ; « Explorer » entre dans sa `scene`. */
export interface MapPlace extends ChampsDAmarrage {
  id: IdDeLieu;
  label: string;
  /** Position sur la carte, en unités du plan (`pointDuPlanSchema`). */
  pos: { x: number; y: number };
  /** Scène liée, une scène du projet. */
  scene: { id: string };
  /** Point d'arrivée nommé dans la scène (sinon heroStart). */
  entry?: string;
  /** Symbole du lieu (id du registre src/data/schemas/motifs), surcharge celui de sa Taille (`motifDuLieu`). */
  motif?: IdDeMotifDe<'seme' | 'symbole'>;
  /** Les armoiries du lieu (`emblemeSchema`), montrées près de son symbole. MyEdO/game#5638 */
  embleme?: z.output<typeof mapPlaceSchema>['embleme'];
  /** Profil COMMERCIAL de port (Index des ports, MDG 81 l.132-195) — présent = ce lieu est un port
   *  maritime (commerce, événements d'escale, chantier). `ref` (#217) : id de
   *  `naval-ports.json` — les champs `PortProfile` ci-dessous sont alors des SURCHARGES locales
   *  par-dessus le catalogue (sparse en authoring JSON, résolues/complétées au chargement du projet
   *  par `resolvePortRef`, `parseProject`) ; le type reste NON-partiel car tout consommateur aval lit
   *  `place.port` APRÈS résolution (jamais la forme sparse brute). */
  port?: PortSansReference | (PortProfile & { navalPort: { id: string } });
  /** Taille d'un lieu SANS port (`tailleEcrite`), MSRC 40 l.43-49 ; absente : le lieu n'est pas une agglomération. */
  taille?: number;
  /** Richesse d'un lieu SANS port (`richesseEcrite`), MSRC 40 l.51-59. */
  richesse?: number;
  /** Ceux que l'impôt du lieu frappe (`recettes`, `noyau/villes.ts`). MSRC 40 l.178-263 */
  habitants?: number;
  /** Indices de COMMERCE TERRESTRE/FLUVIAL (Index géographique, MSRC 40 l.178-271) — présent = ce Lieu
   *  offre des opportunités de commerce de cargaison (achat/vente/rumeurs). Colonne Produits,
   *  éditable par l'auteur ; la Taille et la Richesse sont celles du lieu en jeu (`marcheDuLieu`). */
  market?: MarcheDAuteur;
  /** Le droit que la ville lève à ses portes (`peagesDuTrajet`). EDOC 027 l.7 */
  octroi?: z.output<typeof mapPlaceSchema>['octroi'];
  /** SERVICES EXTENSIBLES du lieu au-delà du port et du marché (#343) — auberge/temple/forgeron/guilde…,
   *  `kind` désigne une entrée du catalogue `lieux-services.json`. Port et marché NE sont PAS dupliqués ici : ils
   *  gardent leur propre champ riche (`port`/`market`) et `placeServices` les compose avec ceux-ci en
   *  une liste unique. Un établissement d'hébergement porte sa qualité et ses couchages d'auberge (`rest`). */
  services?: PlaceService[];
  /** POI (#345 phase 5, option A) : marqueurs cliquables du PLAN de ce lieu (onglet Plan du hub,
   *  `MapCanvas` en second consommateur — AUCUNE forme nouvelle, juste des marqueurs). Position en
   *  coordonnées PLAN-LOCALES 0-100 (indépendantes de `pos`, qui reste la position du lieu sur la
   *  carte du MONDE). Absent/vide ⇒ le lieu n'offre pas d'onglet Plan. */
  poi?: PlacePoi[];
  /** Bande d'ambiance du hub de ce lieu (id du registre des fonds de l'hôte) — surcharge le défaut
   *  éventuel porté par le service (`lieux-services.json`, ex. auberge). Éditable dans `WorldMapEditor`. */
  backdrop?: z.output<typeof mapPlaceSchema>['backdrop'];
  /** L'enceinte du lieu : la scène de son assaut. MyEdO/game#7566 */
  assaut?: z.output<typeof mapPlaceSchema>['assaut'];
  /** Ce qui clôt le lieu quand les murs de ses scènes ne le montrent pas. #4277 */
  enceinte?: z.output<typeof mapPlaceSchema>['enceinte'];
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
  /** Les factions dont une bande peut y camper (`noyau/camps.ts`). MyEdO/game#7875 */
  heberge?: Id<'faction'>[];
  /** Les compagnies qu'une partie neuve pose au lieu (`poserLesCompagniesDeDepart`). MyEdO/game#5585 */
  compagnies?: CompagnieDeDepart[];
  /** Qui y siège et comment s'y tranche une affaire (`noyau/affairesDeVille.ts`). MyEdO/game#7769 */
  gouvernement?: z.output<typeof mapPlaceSchema>['gouvernement'];
  /** La région la plus interne où se tient le lieu (`regionDe`). MyEdO/game#5490 */
  region?: { id: IdDeRegion };
  /** La croissance du lieu (`croissanceDuLieu`), dont les paliers atteints relèvent sa Taille et sa Richesse en jeu
   *  (`tailleDuLieu`, `richesseDuLieu`). MyEdO/game#5480 */
  croissance?: { id: Id<'croissance'> };
  /** Site à fouiller, connu ou à découvrir. Lustria 84 l.9-11, l.44 */
  site?: z.output<typeof mapPlaceSchema>['site'];
  /** Ce que le lieu ajoute à la présence du Guet. DSLF 084 l.13-22 */
  presenceDuGuet?: number;
  /** Le Guet compté du lieu : sa faction, et combien d'hommes le mettent au complet (`presenceDuGuet`). MyEdO/game#7672 */
  guet?: z.output<typeof mapPlaceSchema>['guet'];
  /** Les hommes en armes du lieu, qui le défendent au nom de son tenant (`noyau/garde.ts`) ; absent : ils ne sont pas comptés.
   *  MSRC 40 l.269-274 ; MyEdO/game#7672 */
  effectif?: EffectifDuLieu;
  /** Le chef de départ de chaque poste du lieu (`chefDuPoste`, `noyau/garde.ts`) ; absent à un poste : il n'en a jamais.
   *  MyEdO/game#7672 */
  chefs?: ChefsDuLieu;
  /** La table du contrôle des cargaisons à l'entrée du lieu (`controleDeCargaison.ts`). Salzenmund 69 l.31 */
  controle?: z.output<typeof mapPlaceSchema>['controle'];
  /** Ce que le lieu rapporte à la bande qui le tient, à chaque clôture du tour (`rapporterLeLieu`). MyEdO/game#7431 */
  rapporte?: z.output<typeof mapPlaceSchema>['rapporte'];
}

/** Une région de la carte (`regionSchema`). MyEdO/game#5490 */
export type Region = z.output<typeof regionSchema>;

/** Une compagnie de départ d'un lieu (`compagnieDeDepartSchema`). */
export type CompagnieDeDepart = z.output<typeof compagnieDeDepartSchema>;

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
 *  couchages d'auberge d'un établissement d'hébergement (`hebergement` du catalogue, `estUnHebergement`) ; son accès réservé
 *  (`Acces`) ; ce que la partie seule en écrit (`EtatDeLEtablissement`). */
export type PlaceService = Omit<z.output<typeof placeServiceSchema>, 'when' | 'refus'> & Acces & EtatDeLEtablissement;

/** Un couchage d'auberge d'un établissement (`couchageDAubergeSchema`). */
export type CouchageDAuberge = z.output<typeof couchageDAubergeSchema>;

/** La qualité et les couchages d'auberge d'un établissement d'hébergement (`reposDAubergeSchema`). */
export type ReposDAuberge = z.output<typeof reposDAubergeSchema>;

/** L'établissement `s` est-il d'hébergement (`hebergement` de son type au catalogue `lieux-services.json`) ? */
export function estUnHebergement(s: PlaceService, cat: Catalogue = catalogueDuProcessus()): boolean {
  return entreeDeLaCollection(cat['lieux-services.json'] ?? [], s.kind.id, cat)?.hebergement === true;
}

/** Les couchages d'auberge par défaut du type d'établissement `kind` (`couchages` du catalogue `lieux-services.json`) ; aucun
 *  pour un type qui n'en porte pas. */
export function couchagesDuType(kind: string, cat: Catalogue = catalogueDuProcessus()): readonly CouchageDAuberge[] {
  return entreeDeLaCollection(cat['lieux-services.json'] ?? [], kind, cat)?.couchages ?? [];
}

/** Péripétie d'AUTEUR sur une route : tirée chaque jour de voyage à `chance` %. */
export type RoutePeril = z.infer<typeof routePerilSchema>;

/** Route entre deux lieux (`a` ↔ `b`, bidirectionnelle par défaut), praticable ou fermable. */
export type MapRoute = MapRouteTrace & Acces;

/** La route `route` dessert-elle le mode `mode` : un de ses modes, ou la selle là où elle offre la marche. Source
 *  unique du verdict d'un trajet (`refusDuTrajet`) et de la save du tour. EDOC 043 l.5 ; PUR. */
export const modeDesservi = (route: Pick<MapRoute, 'modes'>, mode: TravelMode): boolean =>
  route.modes.includes(mode) || (mode === 'monture' && route.modes.includes('pied'));

/** La route `route` se fait-elle par la mer (`procedureDeLaVoie`), sa distance en milles (`distanceDeRoute`) ? */
export const routeEnMer = (route: Pick<MapRoute, 'voie'>, cat: Catalogue): boolean => procedureDeLaVoie(route.voie?.id, cat) === 'mer';

/** Billet d'auteur d'un passage payant (EDO 09 l.67) : un forfait par place, payé une fois, d'avance,
 *  au départ de la route qui le porte, valable pour elle et pour sa `suite`. */
export type RouteBillet = z.output<typeof routeBilletSchema>;

/** Clé d'un billet : sa première route, son véhicule et son lieu de départ — un billet se marchande
 *  UNE fois (EDO 09 l.67). */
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
  places: MapPlace[];
  routes: MapRoute[];
  regions?: Region[];
  /** Le lieu où se tient le groupe à l'ouverture d'une partie sur la carte, et au lancement quand la scène d'entrée n'est la
   *  scène d'aucun lieu (`poserLeDepart`). MyEdO/game#5490, MyEdO/game#7148 */
  depart?: { id: IdDeLieu };
  decor?: DecorDeCarte;
  /** Les kilomètres que vaut un centième de sa largeur, une unité du cadre (`CADRE`). MyEdO/game#5629 */
  echelle?: number;
  /** La scène de l'enceinte qu'on bâtit à un lieu ouvert (`enceinteDuLieu`, `noyau/constructionsDuLieu.ts`). MyEdO/game#6075 */
  enceinteBatie?: z.output<typeof mapPlaceSchema>['assaut'];
}

/** Un porteur `T` dont l'`id` s'écrit en texte, avant le parse qui le marque. */
type IdEcrit<T> = T extends unknown ? Omit<T, 'id'> & { id: string } : never;
/** Une route dont les extrémités s'écrivent en texte. */
type RouteEcrite = MapRoute extends infer R ? (R extends unknown ? Omit<R, 'a' | 'b' | 'from' | 'region'> & { a: { id: string }; b: { id: string }; from?: { id: string }; region?: { id: string } } : never) : never;
/** Un lieu écrit en TypeScript (scénario de test) : son id, ceux de ses établissements et de sa région en texte. */
type LieuEcrit = Omit<MapPlace, 'id' | 'services' | 'region'> & { id: string; services?: IdEcrit<PlaceService>[]; region?: { id: string } };
/** Une région écrite en TypeScript (scénario de test), son id et celui de son parent en texte. */
type RegionEcrite = Omit<Region, 'id' | 'parent'> & { id: string; parent?: { id: string } };
/** Une carte écrite en TypeScript (scénario de test), ses ids de lieu et de région en texte. */
export type CarteEcrite = Omit<WorldMap, 'places' | 'routes' | 'regions' | 'depart'> & { places: LieuEcrit[]; routes: RouteEcrite[]; regions?: RegionEcrite[]; depart?: { id: string } };

/** Le lieu écrit `l`, ses ids parsés par les feuilles qui les déclarent (`idDeLieuSchema`, `idDEtablissementSchema`). */
function lieuEcrit(l: LieuEcrit): MapPlace {
  const { services, region, ...lieu } = l;
  return {
    ...lieu, id: idDeLieuSchema.parse(l.id), ...(services ? { services: services.map((sv) => ({ ...sv, id: idDEtablissementSchema.parse(sv.id) })) } : {}),
    ...regionEcrite(region),
  };
}

/** La région écrite `region`, son id parsé par la feuille qui le déclare (`idDeRegionSchema`). */
const regionEcrite = (region: { id: string } | undefined) => (region ? { region: { id: idDeRegionSchema.parse(region.id) } } : {});

/** La carte écrite `c`, ses lieux (`lieuEcrit`) et les extrémités de ses routes parsés ; la validation du projet
 *  (`exigerUnProjetJouable`) refuse une extrémité qui ne désigne aucun de ses lieux. */
export function carteEcrite(c: CarteEcrite): WorldMap {
  const lieu = (ref: { id: string }) => ({ id: idDeLieuSchema.parse(ref.id) });
  const { regions, depart, ...carte } = c;
  return {
    ...carte, places: c.places.map(lieuEcrit),
    routes: c.routes.map(({ a, b, from, region, ...r }) => ({ ...r, a: lieu(a), b: lieu(b), ...(from ? { from: lieu(from) } : {}), ...regionEcrite(region) })),
    ...(regions ? { regions: regions.map(({ parent, ...r }) => ({ ...r, id: idDeRegionSchema.parse(r.id), ...(parent ? { parent: { id: idDeRegionSchema.parse(parent.id) } } : {}) })) } : {}),
    ...(depart ? { depart: lieu(depart) } : {}),
  };
}

/** Carte neuve, au libellé de la semence (`semences-de-scene.json`, `carte`) ; l'`id` vient de l'appelant, que l'hôte forge unique (`idDEntropie`, #2817). */
export function emptyWorldMap(id: string, cat: Catalogue = catalogueDuProcessus()): WorldMap {
  return { id, label: cat['semences-de-scene.json'].carte, places: [], routes: [] };
}

/**
 * Résout un `MapPlace.port` par RÉFÉRENCE (#217) : `navalPort` absent → inchangé. `navalPort` présent → les champs
 * du catalogue `naval-ports.json` servent de DÉFAUTS, tout champ déjà présent sur `port` (surcharge
 * locale d'auteur, authoring SPARSE toléré en entrée — `Partial<PortProfile>`) l'emporte. `navalPort` inconnu
 * → erreur EXPLICITE (fail-fast, jamais un port silencieusement vide). Appelée par `parseProject`
 * (chargement de projet, entrée déjà résolue/concrète ou sparse à plat) et par l'éditeur au moment où
 * l'auteur choisit une réf au picker (`WorldMapEditor` — entrée sparse `{ navalPort }` : choisir une réf REMPLACE
 * le profil par celui du catalogue).
 * Inverse : `portVersDepot`.
 */
export function resolvePortRef(port: PortDuDocument | undefined, cat: Catalogue = catalogueDuProcessus()): MapPlace['port'] {
  if (!port || port.navalPort === undefined) return port;
  const trouve = entreeDe('navalPorts', port.navalPort.id, cat);
  if (!trouve) {
    throw new Error(`Lieu-port : réf de port inconnue "${port.navalPort.id}" (absente de naval-ports.json).`);
  }
  const def = structuredClone(trouve); // #2097
  return {
    navalPort: port.navalPort,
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
 * FORME CANONIQUE d'un port (dépôt) : une surcharge égale au catalogue disparaît. Sans `navalPort`, le port
 * est rendu tel quel (même référence). Avec `navalPort`, il ne garde que `navalPort` et chaque champ qui DIFFÈRE du défaut que `resolvePortRef({ navalPort })` en tire — source UNIQUE des défauts
 * comme de l'erreur de `navalPort` inconnu.
 */
export function portVersDepot(port: MapPlace['port'], cat: Catalogue = catalogueDuProcessus()): PortDuDocument | undefined {
  if (!port || port.navalPort === undefined) return port;
  const { navalPort: _navalPort, ...defauts } = resolvePortRef({ navalPort: port.navalPort }, cat)!;
  const clesSurchargees = (Object.keys(defauts) as (keyof typeof defauts)[]).filter(
    (k) => port[k] !== undefined && !egalJson(port[k], defauts[k]),
  );
  const surcharges = tableTotale(clesSurchargees, (k) => port[k]) as Partial<typeof defauts>;
  return { navalPort: port.navalPort, ...surcharges };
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

/** L'établissement dont `sceneId` est la scène (`PlaceService.scene`). */
export const etablissementDeLaScene = (map: WorldMap | null | undefined, sceneId: string | undefined): PlaceService | undefined =>
  sceneId === undefined ? undefined : map?.places.flatMap((p) => p.services ?? []).find((sv) => sv.scene?.id === sceneId);

/** Écrit la carte de l'état par `ecrire`, et dans la même écriture les états qu'elle entraîne (`entraine`) : seul
 *  écrivain de la carte et des Entreprises, que ses nœuds portent ; sans carte, rien. */
export const ecrireLaCarte = (get: Get, set: Set, ecrire: (carte: WorldMap) => WorldMap, entraine: Partial<Pick<EtatDeJeu, 'tenants' | 'compagnies' | 'entreprises'>> = {}): void => {
  const carte = get().worldMap;
  if (carte) set({ ...entraine, worldMap: ecrire(carte) });
};

/** La carte `carte` où le nœud `ref` (le lieu, ou l'un de ses établissements) devient `ecrire(le sien)`. */
export function carteAvecLeNoeud(carte: WorldMap, ref: RefDeLieu, ecrire: <N extends MapPlace | PlaceService>(noeud: N) => N): WorldMap {
  const lieu = (p: MapPlace): MapPlace => (ref.etablissement === undefined
    ? ecrire(p)
    : { ...p, services: (p.services ?? []).map((sv) => (sv.id === ref.etablissement ? ecrire(sv) : sv)) });
  return { ...carte, places: carte.places.map((p) => (p.id === ref.lieu ? lieu(p) : p)) };
}

/** Le refus d'un geste qui désigne le nœud `ref` : la carte de l'état ne le porte pas. */
export const refusDuNoeud = (s: Pick<EtatDeJeu, 'worldMap'>, ref: RefDeLieu): RaisonDuRefus | null =>
  (noeudDe(s.worldMap, ref) ? null : { motif: 'lieuInconnu', id: ref.etablissement ?? ref.lieu });

export function placeById(map: WorldMap, id: IdDeLieu): MapPlace | undefined {
  return map.places.find((p) => p.id === id);
}

/** Le nom du lieu `id` de la carte `map`, son absence nommée sans carte ni lieu (`libelleOuAbsence`). */
export function nomDuLieu(map: WorldMap | null | undefined, id: IdDeLieu) {
  return libelleOuAbsence(map ? placeById(map, id) : undefined, 'lieu', id);
}

/** Le lieu `id` de la carte `map` désigné au journal, nommé par `nomDuLieu`. */
export const designeLeLieu = (map: WorldMap | null | undefined, id: IdDeLieu): Designe => ({ id, nom: nomDuLieu(map, id) });

/** La route `id` de la carte de `s` désignée au journal : ses deux lieux. */
export function designeLaRoute(s: { readonly worldMap: WorldMap | null }, id: IdDeRoute): readonly [Designe, Designe] {
  const route = garanti(s.worldMap?.routes.find((x) => x.id === id), id, 'route désignée');
  return [designeLeLieu(s.worldMap, route.a.id), designeLeLieu(s.worldMap, route.b.id)];
}

/** Le nom de la route `route` de la carte `map` : « Départ – Arrivée », chaque bout nommé par `nomDuLieu`. */
export function nomDeLaRoute(map: WorldMap | null | undefined, route: Pick<MapRouteTrace, 'a' | 'b'>) {
  return t('carte.route', { depart: nomDuLieu(map, route.a.id), arrivee: nomDuLieu(map, route.b.id) });
}

/** Le nom du lieu `id` de la carte `map` que désigne le sujet d'un objet (`SourceDeLieux`) : une route (`nomDeLaRoute`)
 *  ou une région (son libellé) ; `null` quand la carte ne le porte pas. EDOC 053 l.35, l.37 ; MDG 80 l.27 */
export function nomDuSujetDeCarte(map: WorldMap | null | undefined, id: string): NomDeDonnee | null {
  const route = map?.routes.find((r) => r.id === id);
  // eslint-disable-next-line murs/marques -- #6853 : minteur de `NomDeDonnee` (`NommeurDeLieu`) — le nom d'une route est celui de ses deux bouts.
  if (route) return nomDeLaRoute(map, route) as NomDeDonnee;
  const region = map?.regions?.find((r) => r.id === id);
  return region ? dataLabel(region.label) : null;
}

/** La valeur EN JEU `cle` du lieu `place` sous `ctx` : la plus haute de sa valeur écrite `ecrite` et des paliers atteints de
 *  sa croissance (`croissanceDuLieu`), chaque prérequis évalué au lieu (`MondeEnLecture.lieuEvalue`) ; `undefined` sans
 *  valeur écrite. Lustria 86 l.64 */
function valeurEnJeu(place: MapPlace, ctx: ConditionCtx, cle: 'taille' | 'richesse', ecrite: number | undefined): number | undefined {
  const monde = ctx.monde;
  const croissance = monde && croissanceDuLieu(place, monde.cat);
  if (ecrite === undefined || !monde || !croissance) return ecrite;
  const auLieu: ConditionCtx = { ...ctx, monde: { ...monde, lieuEvalue: place.id } };
  return croissance.paliers.reduce((v, p) => {
    const palier = p[cle];
    return palier !== undefined && palier > v && evalCondition(p.prerequis, auLieu, monde.cat) ? palier : v;
  }, ecrite);
}

/** Le lieu `place` commerce-t-il avec l'extérieur sous `ctx` : la Condition `commerce` de la croissance qu'il déclare
 *  (`MapPlace.croissance`), évaluée au lieu, est vraie ; sans elle, rien ne le restreint, ni la croissance qu'il reçoit
 *  d'une règle (`partoutSous`). Lustria 86 l.5, l.74 */
export function commerceDuLieu(place: MapPlace, ctx: ConditionCtx): boolean {
  const monde = ctx.monde;
  const commerce = monde && place.croissance && croissanceDuLieu(place, monde.cat)?.commerce;
  return !commerce || evalCondition(commerce, { ...ctx, monde: { ...monde, lieuEvalue: place.id } }, monde.cat);
}

/** La Taille EN JEU du lieu `place` sous `ctx`, MSRC 40 l.43-49 : sa Taille écrite (`tailleEcrite`) relevée par les
 *  paliers atteints de sa croissance ; `undefined` hors agglomération. SEUL lecteur de la Taille jouée d'un lieu. */
export const tailleDuLieu = (place: MapPlace, ctx: ConditionCtx): number | undefined => valeurEnJeu(place, ctx, 'taille', tailleEcrite(place));

/** Le lieu `place` atteint-il sous `ctx`, à sa Taille en jeu, la colonne `seuil` (`colonneDeLaTaille`) ? LDB 59 l.25-34 */
export function atteintLaColonne(place: MapPlace, ctx: ConditionCtx, seuil: Settlement, cat: Catalogue): boolean {
  const taille = tailleDuLieu(place, ctx);
  const rang = (colonne: Settlement) => settlementSchema.options.indexOf(colonne);
  return taille !== undefined && rang(colonneDeLaTaille(taille, cat)) >= rang(seuil);
}

/** Le lieu `place` est-il sous `ctx` au moins une ville, et commerce-t-il ? EDOC 047 l.46 */
export const villeQuiCommerce = (place: MapPlace, ctx: ConditionCtx, cat: Catalogue): boolean =>
  commerceDuLieu(place, ctx) && atteintLaColonne(place, ctx, 'ville', cat);

/** La Richesse EN JEU du lieu `place` sous `ctx`, MSRC 40 l.51-59 : sa Richesse écrite (`richesseEcrite`) relevée par les
 *  paliers atteints de sa croissance, moins ce que la guerre lui a pris (`MondeEnLecture.pays`), sans descendre sous un. SEUL lecteur de la Richesse jouée d'un lieu. */
export function richesseDuLieu(place: MapPlace, ctx: ConditionCtx): number | undefined {
  const enPaix = valeurEnJeu(place, ctx, 'richesse', richesseEcrite(place));
  const perdue = ctx.monde?.pays(place.id).richesse ?? 0;
  return enPaix === undefined || perdue === 0 ? enPaix : Math.max(Math.min(enPaix, 1), enPaix - perdue);
}

/** La colonne de Disponibilité d'un marchand, LDB 59 l.25-34 : la `surcharge` de son entité, sinon la colonne de la Taille
 *  `taille` du lieu où il se tient (`colonneDeLaTaille`) ; `undefined` hors de tout lieu de taille connue, la faute
 *  d'auteur que refuse `validateScene`. SEULE résolution, du hub comme de la scène. */
export function colonneDeDisponibiliteDuMarchand(surcharge: Settlement | undefined, taille: number | undefined, cat: Catalogue = catalogueDuProcessus()): Settlement | undefined {
  if (surcharge) return surcharge;
  return taille === undefined ? undefined : colonneDeLaTaille(taille, cat);
}

/** Le marché du lieu `place` : celui de l'auteur, et ce qu'y produisent ses constructions debout, sous la règle `regie-des-lieux`, qui en ouvrent un à un lieu dont on connaît la Taille et la
 *  Richesse. SEUL lecteur de `MapPlace.market` en partie. MyEdO/game#6075 */
export function marcheEcrit(place: MapPlace, cat: Catalogue): MarcheDAuteur | undefined {
  const produits = richesseEcrite(place) !== undefined && tailleEcrite(place) !== undefined ? constructionsDebout(place, cat).flatMap((c) => c.produit?.id ?? []) : [];
  const batis = produits.length && regle('regie-des-lieux', cat) ? produits.filter((id) => !place.market?.produits.includes(id)) : [];
  return batis.length ? { ...place.market, produits: [...place.market?.produits ?? [], ...new Set(batis)] } : place.market;
}

/** Le profil de marché que le moteur reçoit du lieu `place` sous `ctx` : son marché (`marcheEcrit`) à la Taille et à la Richesse
 *  en jeu du lieu (`tailleDuLieu`, `richesseDuLieu`) ; `undefined` sans marché, hors commerce (`commerceDuLieu`), ou sans
 *  l'une d'elles, le document en cours d'édition que refuse `mapPlaceSchema`. MSRC 40 ; Lustria 86 l.52, l.74 */
export function marcheDuLieu(place: MapPlace, ctx: ConditionCtx): LandMarketProfile | undefined {
  const taille = tailleDuLieu(place, ctx);
  const richesse = richesseDuLieu(place, ctx);
  const marche = ctx.monde ? marcheEcrit(place, ctx.monde.cat) : place.market;
  return marche && taille !== undefined && richesse !== undefined && commerceDuLieu(place, ctx) ? { ...marche, taille, richesse } : undefined;
}

/** Le profil commercial que le moteur reçoit du port du lieu `place` sous `ctx` : son port résolu à la Taille et à la
 *  Richesse en jeu du lieu (`tailleDuLieu`, `richesseDuLieu`) ; `undefined` sans port ou hors commerce (`commerceDuLieu`).
 *  MDG 81 l.17-76 ; Lustria 86 l.64, l.74 */
export function portDuLieu(place: MapPlace, ctx: ConditionCtx): NonNullable<MapPlace['port']> | undefined {
  const port = commerceDuLieu(place, ctx) ? place.port : undefined;
  return port && { ...port, taille: garanti(tailleDuLieu(place, ctx), place.id, 'taille du port'), richesse: garanti(richesseDuLieu(place, ctx), place.id, 'richesse du port') };
}

/** Ce que lit le lieu où se tient une compagnie : les compagnies, celle du groupe et la carte. */
export type EtatDuLieuDuGroupe = Pick<EtatDeJeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>;

/** Le lieu où se tient la compagnie `compagnie`, par défaut celle du groupe : sa position (`Compagnie.position`),
 *  `undefined` en route ou hors carte. MyEdO/game#5214 */
export function lieuDuGroupe(s: EtatDuLieuDuGroupe, compagnie: IdDeCompagnie = s.compagnieDuGroupe): MapPlace | undefined {
  const lieu = compagnieParId(s, compagnie)?.position?.lieu;
  return lieu && s.worldMap ? placeById(s.worldMap, lieu) : undefined;
}

/** Le lieu où se tient le héros `heroId`, du groupe ou d'une réserve : celui de la compagnie de sa place (`lieuDuGroupe`) ;
 *  `undefined` en route, hors carte ou sans place. */
export function lieuDuHeros(s: EtatDuLieuDuGroupe & Pick<EtatDeJeu, 'party' | 'detenus'>, heroId: string): MapPlace | undefined {
  const place = placeDuHeros(s, heroId);
  return place && lieuDuGroupe(s, compagnieDeLaPlace(s, place));
}

/** Où se tient la carte d'une lecture régionale : un lieu, ou une route (la halte d'un trajet), entière ou à la portion
 *  `part` de son tracé, de 0 à son bout `a` à 1 à son bout `b` ; `horsPiste` : prise à travers champs. MyEdO/game#5490 ;
 *  MyEdO/game#5701 */
export type OuSurLaCarte = { lieu: IdDeLieu } | { route: string; part?: PartDeRoute; horsPiste?: true };

/** Une portion de route, de sa plus petite borne à sa plus grande ; un point, les deux égales. */
export type PartDeRoute = readonly [number, number];

/** Où se tient la compagnie `compagnie`, par défaut celle du groupe : son lieu (`Compagnie.position`), sinon la route de
 *  son trajet, au tour de campagne (`TourDeCampagne.trajets`) ou celui du groupe hors tour (`travelPlan`). MyEdO/game#5490, MyEdO/game#6501 */
export function ouSeTient(
  s: Pick<EtatObserve, 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne'> & Partial<Pick<EtatDeJeu, 'travelPlan'>>, compagnie: IdDeCompagnie = s.compagnieDuGroupe,
): OuSurLaCarte | undefined {
  const lieu = compagnieParId(s, compagnie)?.position?.lieu;
  if (lieu) return { lieu };
  const route = s.tourDeCampagne?.trajets[compagnie]?.route ?? (compagnie === s.compagnieDuGroupe ? s.travelPlan?.routeId : undefined);
  return route === undefined ? undefined : { route };
}

/** La région la plus interne où se tient `ou` sur la carte `carte` : celle de son lieu ou de sa route. CRB 046 l.5,
 *  l.89 ; LDB 22 l.64 ; MyEdO/game#5490 */
export function regionDe(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined): Region | undefined {
  if (!carte || !ou) return undefined;
  const noeud = 'lieu' in ou ? placeById(carte, ou.lieu) : carte.routes.find((r) => r.id === ou.route);
  const id = noeud?.region?.id;
  return id === undefined ? undefined : carte.regions?.find((r) => r.id === id);
}

/** La région à plan la plus proche du lieu `lieu` sur la carte `carte` (`villeDe`) ; `undefined` : il n'est dans aucune
 *  ville. DSLF 059 l.5 */
export const villeDuLieu = (carte: WorldMap | null | undefined, lieu: IdDeLieu): IdDeRegion | undefined =>
  villeDe(carte?.regions ?? [], regionDe(carte, { lieu }))?.id;

/** La région `region` puis ses régions parentes, de la plus interne à la plus large. */
export function lignee(carte: Pick<WorldMap, 'regions'> | null | undefined, region: Region | undefined): Region[] {
  return ligneeDeRegion(carte?.regions ?? [], region);
}

/** Les ids des régions où se tient `ou` sur la carte `carte`, de la plus interne à la plus large (`regionDe`, `lignee`). */
export const regionsDe = (carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined): IdDeRegion[] =>
  lignee(carte, regionDe(carte, ou)).map((r) => r.id);

/** Les Savoirs des régions de `regions`, chacun une fois (`Region.savoir`). EDOC 050 l.9 */
export const savoirsDesRegions = (regions: readonly Region[]): string[] => [...new Set(regions.flatMap((r) => r.savoir ?? []))];

/** Les Savoirs des régions où se tient la compagnie `compagnie`, par défaut celle du groupe (`ouSeTient`). CRB 021 l.530,
 *  l.566 */
export const savoirsDuLieu = (s: Pick<EtatObserve, 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne'> & Partial<Pick<EtatDeJeu, 'worldMap' | 'travelPlan'>>, compagnie: IdDeCompagnie = s.compagnieDuGroupe): string[] =>
  savoirsDesRegions(lignee(s.worldMap, regionDe(s.worldMap, ouSeTient(s, compagnie))));

/** Le cadre où se pose `ou` sur la carte `carte`, un lieu, une route ou le symbole d'une ville (`ville`) : l'id de la
 *  plus proche ville commune aux villes de chacun de ses bouts, celles de la région d'un lieu (`villesDe`), des deux
 *  lieux d'une route, ou les villes parentes d'une ville (`villesParentesDe`) ; `null` au monde. MyEdO/game#4277 */
export function cadreDe(carte: WorldMap | null | undefined, ou: OuSurLaCarte | { ville: IdDeRegion } | undefined): IdDeRegion | null {
  const regions = carte?.regions ?? [];
  const deLieu = (lieu: IdDeLieu) => villesDe(regions, regionDe(carte, { lieu }));
  const deRoute = (id: string) => {
    const route = carte?.routes.find((r) => r.id === id);
    return route ? [deLieu(route.a.id), deLieu(route.b.id)] : [];
  };
  const chaines = !ou ? []
    : 'ville' in ou ? [villesParentesDe(regions, regions.find((r) => r.id === ou.ville))]
    : 'lieu' in ou ? [deLieu(ou.lieu)]
    : deRoute(ou.route);
  return chaines[0]?.find((v) => chaines.every((c) => c.includes(v)))?.id ?? null;
}

/** Le cadre où se tient le groupe de `s` sur la carte `carte`, ou la compagnie qui l'emploie (`employeurDuGroupe`) : celui
 *  de son lieu ou de sa route (`cadreDe`). PUR. MyEdO/game#4277 ; MyEdO/game#7024 */
export const cadreDuGroupe = (s: Parameters<typeof ouSeTient>[0] & Parameters<typeof employeurDuGroupe>[0], carte: WorldMap): IdDeRegion | null =>
  cadreDe(carte, ouSeTient(s, employeurDuGroupe(s)?.id));

/** Ce que montre le cadre `cadre` (`null` : le monde ; sinon l'id d'une ville) de chaque lieu et de chaque ville de la
 *  carte `carte`, par leur id : le lieu lui-même quand sa ville est `cadre` (`cadreDe`), sinon le symbole de la ville de
 *  sa lignée dont `cadre` est le cadre ; une ville, de même, par son symbole ; absent hors de `cadre`. Chaque nœud à sa
 *  position dans `cadre` (`MapPlace.pos`, `Region.plan.pos`) et à sa région, celle du lieu ou la région parente de la
 *  ville ; un symbole est un seul nœud pour tout ce qu'il montre. MyEdO/game#4277 PUR. */
export function noeudsDuCadre(carte: WorldMap, cadre: IdDeRegion | null) {
  type Noeud = { id: string; pos: { x: number; y: number }; region: MapPlace['region']; porteur: MapPlace | Region };
  const symboles = new Map<string, Noeud>();
  const symbole = (v: Region): Noeud => {
    const n = symboles.get(v.id) ?? { id: v.id, pos: garanti(v.plan, v.id, 'plan de la ville').pos, region: v.parent, porteur: v };
    symboles.set(v.id, n);
    return n;
  };
  /** Le nœud de `porteur` au cadre, de chaîne de villes `chaine` (de la plus proche à la plus large) : lui-même quand
   *  `cadre` est la première, le symbole de la ville de la chaîne qui précède `cadre`, `undefined` hors de `cadre`. */
  const vu = (porteur: () => Noeud, chaine: readonly Region[]): Noeud | undefined => {
    const k = cadre === null ? chaine.length : chaine.findIndex((r) => r.id === cadre);
    return k < 0 ? undefined : k === 0 ? porteur() : symbole(chaine[k - 1]);
  };
  const noeuds = new Map<string, Noeud>();
  for (const p of carte.places) {
    const n = vu(() => ({ id: p.id, pos: p.pos, region: p.region, porteur: p }), villesDe(carte.regions ?? [], regionDe(carte, { lieu: p.id })));
    if (n) noeuds.set(p.id, n);
  }
  for (const v of (carte.regions ?? []).filter((r) => r.plan !== undefined)) {
    const n = vu(() => symbole(v), villesParentesDe(carte.regions ?? [], v));
    if (n) noeuds.set(v.id, n);
  }
  return noeuds;
}

/** Une portée régionale tirée dans la région `portee` touche-t-elle la région `ici` : `ici` est `portee` ou l'une de ses
 *  sous-régions. LDB 22 l.64 ; MyEdO/game#5490 */
export function dansLaRegion(carte: Pick<WorldMap, 'regions'> | null | undefined, portee: IdDeRegion, ici: Region | undefined): boolean {
  return lignee(carte, ici).some((r) => r.id === portee);
}

/** La région `region` est-elle au Nouveau Monde : l'une de sa lignée le déclare. Lustria 88 l.9 */
export function auNouveauMonde(carte: Pick<WorldMap, 'regions'> | null | undefined, region: Region | undefined): boolean {
  return lignee(carte, region).some((r) => r.nouveauMonde);
}

/** Les maladies que la région `region` et ses régions parentes font éprouver à l'arrivée (`Region.maladiesALArrivee`), chacune une fois. Lustria 79 l.111 */
export const maladiesALArrivee = (carte: Pick<WorldMap, 'regions'> | null | undefined, region: Region | undefined): Id<'maladie'>[] =>
  [...new Set(lignee(carte, region).flatMap((r) => r.maladiesALArrivee ?? []))];

/** Le profil de voyage `parDefaut` (`profils-de-voyage.json`, qui en garantit exactement un). */
export const profilParDefaut = (cat: Catalogue) => garanti(collectionDuCatalogue('profilsDeVoyage', cat).find((p) => p.parDefaut), 'parDefaut', 'profil de voyage par défaut');

/** Le profil de voyage où se tient `ou` : celui de sa région la plus interne qui en déclare un, le profil `parDefaut`
 *  sans (`profils-de-voyage.json`, qui en garantit exactement un). EDOC 050 l.7 ; MyEdO/game#6498 */
export function profilDeVoyageOu(carte: WorldMap | null | undefined, ou: OuSurLaCarte, cat: Catalogue): EntreeDuDataset<'profilsDeVoyage'> {
  const id = lignee(carte, regionDe(carte, ou)).find((r) => r.profilDeVoyage !== undefined)?.profilDeVoyage?.id;
  return id === undefined
    ? profilParDefaut(cat)
    : garanti(entreeDe('profilsDeVoyage', id, cat), id, 'profil de voyage');
}

/** Le profil de voyage de la route `route` (`profilDeVoyageOu`). */
export const profilDeVoyageDeLaRoute = (carte: WorldMap | null | undefined, route: string, cat: Catalogue = catalogueDuProcessus()): EntreeDuDataset<'profilsDeVoyage'> =>
  profilDeVoyageOu(carte, { route }, cat);

/** Le profil de voyage où se tient la compagnie `compagnie` : en route, ou à un lieu à explorer (`MapPlace.site`) ; aucun
 *  ailleurs. Lustria 83 l.66 ; LSS 36 l.9 */
export function profilDeVoyageIci(
  s: Pick<EtatObserve, 'compagnies' | 'compagnieDuGroupe' | 'travelPlan' | 'tourDeCampagne' | 'worldMap'>, cat: Catalogue, compagnie: IdDeCompagnie = s.compagnieDuGroupe,
): EntreeDuDataset<'profilsDeVoyage'> | undefined {
  const ou = ouSeTient(s, compagnie);
  if (!ou || ('lieu' in ou && !(s.worldMap && placeById(s.worldMap, ou.lieu)?.site))) return undefined;
  return profilDeVoyageOu(s.worldMap, ou, cat);
}

/** La route `route` se marche-t-elle sans Étape (`MapRoute.etapes` à 0) : ni Météo, ni Activité, ni Rencontre d'Étape. */
export const routeSansEtape = (carte: WorldMap | null | undefined, route: string): boolean =>
  carte?.routes.find((r) => r.id === route)?.etapes === 0;

/** L'Étape du trajet sur la route `route` résume-t-elle ses journées (`journeesResumees`) ? Lustria 83 l.17 */
export const etapeResumee = (carte: WorldMap | null | undefined, route: string, cat: Catalogue): boolean =>
  !routeSansEtape(carte, route) && !!profilDeVoyageDeLaRoute(carte, route, cat).journeesResumees;

/** Les milieux de la région `region` : ceux de la région la plus interne de sa lignée qui en déclare, aucun sans.
 *  VDM 75 l.40 ; MSRC 07 l.5 */
export function milieuxDe(carte: Pick<WorldMap, 'regions'> | null | undefined, region: Region | undefined): readonly string[] {
  return lignee(carte, region).find((r) => r.milieux !== undefined)?.milieux ?? [];
}

/** La valeur des rencontres de la région `region` : celle de la région la plus interne de sa lignée qui en déclare,
 *  sinon celle de la carte (`WorldMapParams`), `undefined` sans. MyEdO/game#7502 ; MyEdO/game#7134 */
export function valeurDesRencontresDe(carte: Pick<WorldMap, 'regions' | 'params'> | null | undefined, region: Region | undefined): number | undefined {
  return lignee(carte, region).find((r) => r.valeurDesRencontres !== undefined)?.valeurDesRencontres ?? carte?.params?.valeurDesRencontres;
}

/** `ou` est-il en ville sur la carte `carte` : les milieux de sa région (`regionDe`, `milieuxDe`) sont tous la ville ou
 *  l'un de ses descendants (`trouveDans`), et il en a. MyEdO/game#7191 */
export function enVille(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  const milieux = milieuxDe(carte, regionDe(carte, ou));
  return milieux.length > 0 && milieux.every((m) => trouveDans([m], ['ville'], cat));
}

/** Le lieu `lieu` de la carte `carte` est-il habité : une agglomération (`estUneAgglomeration`), ou un quartier de ville
 *  (`enVille`). LDB 57 l.36 ; MyEdO/game#6083, MyEdO/game#7616 */
export const estHabite = (carte: WorldMap | null | undefined, lieu: MapPlace, cat: Catalogue): boolean =>
  estUneAgglomeration(lieu) || enVille(carte, { lieu: lieu.id }, cat);

/** MSRC 30 l.5-7 */
export function caleSecheDuLieu(lieu: MapPlace | undefined): InstallationsDuLieu | undefined {
  if (lieu?.amarrage !== 'cale-seche') return undefined;
  return { constructeur: lieu.constructeurDeBateaux, materiauxPourLeGroupe: lieu.materiauxCaleSeche };
}

/** MSRC 32 l.21-27 */
export function estBateauFluvial(vessel: Pick<CampaignVessel, 'vehicleId'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return procedureDeLaVoie(premiereVoie(vessel.vehicleId, cat), cat) === 'fleuve';
}

/** Le navire s'arrête-t-il en tout lieu, sans Port : un bateau fluvial ou un aéronef. MSRC 30 l.5-7 ; DPG 29 l.21 */
export const accosteEnToutLieu = (vessel: Pick<CampaignVessel, 'vehicleId'>, cat: Catalogue): boolean =>
  ['fleuve', 'air'].includes(procedureDeLaVoie(premiereVoie(vessel.vehicleId, cat), cat));

/** Le quai du navire de campagne posé au lieu du groupe : son Port en fonction sous `ctx` (`portDuLieu`), ou tout lieu
 *  pour qui s'en passe (`accosteEnToutLieu`). MDG 81 l.13 ; MSRC 30 l.5-7 ; Lustria 86 l.30 */
export function quaiDuGroupe(s: EtatDuLieuDuGroupe, vessel: Pick<CampaignVessel, 'vehicleId'>, ctx: ConditionCtx, cat: Catalogue = catalogueDuProcessus()): { escale?: IdDeLieu } {
  const lieu = lieuDuGroupe(s);
  return lieu && (portDuLieu(lieu, ctx) || accosteEnToutLieu(vessel, cat)) ? { escale: lieu.id } : {};
}

/** Catégorie d'un service résolu — routage du hub de lieu (#343). `port`/`marche`/`auberge` ont un
 *  panneau dédié ; `autre` = service de catalogue générique (temple/forgeron/guilde…). */
export type PlaceServiceCategory = 'port' | 'marche' | 'auberge' | 'autre';

/** Une offre d'un service résolu, que le seul héros `preneur` prend quand il est dit. */
export type OffreOfferte = OffreDEtablissement & { preneur?: string };

/** Le tronc d'un service résolu (`ResolvedPlaceService`). `port` et `market` pointent la donnée d'auteur du nœud ; le
 *  profil que le moteur en reçoit se compose en jeu (`portDuLieu`, `marcheDuLieu`). */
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
  market?: MarcheDAuteur;
  /** Réplique de boniment (catalogue `lieux-services.json`) du bandeau d'interlocuteur statique. */
  hostLine?: string;
  /** Bande d'ambiance par défaut (catalogue `lieux-services.json`, id du registre des fonds de l'hôte). */
  backdrop?: string;
  /** Archétype marchand (catalogue `lieux-services.json`, ex. `armurier` pour le forgeron) — porte vers
   *  le système marchand EXISTANT (`ouvrirLaBoutique`, #369), aucun système neuf. */
  merchantArchetype?: string;
  /** Ce que le service offre au groupe : les offres de son type (catalogue `lieux-services.json`) puis les siennes, la
   *  sienne remplaçant celle du type sous le même id (`offresDuService`). */
  offres: readonly OffreOfferte[];
  /** L'accès réservé de l'établissement déclaré (`PlaceService`), référencé ; absent : toujours ouvert. */
  acces?: Acces;
  /** La scène de l'établissement déclaré (`PlaceService.scene`). */
  scene?: PlaceService['scene'];
}

/** Un couchage d'auberge de la nuit : celui d'un établissement, ou celui de son type au catalogue (`couchagesDuType`). */
export type CouchageDuRepos = Omit<CouchageDAuberge, 'source'>;

/** Les couchages d'une auberge de scène, hors de tout établissement déclaré : ceux du type `auberge` au catalogue. */
export const couchagesDeLAubergeDeScene = (cat: Catalogue = catalogueDuProcessus()): readonly CouchageDAuberge[] => couchagesDuType(SERVICE_CITE.auberge, cat);

/** Le repos d'un établissement d'hébergement, résolu une fois (`placeServices`) : ses lieux de repos, sa qualité et ses
 *  couchages d'auberge, RÉFÉRENCÉS depuis leur porteur. */
export interface ReposDeLEtablissement {
  places: RestPlaces;
  quality: QualiteDeRepos;
  couchages: readonly CouchageDuRepos[];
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
export function placeServiceMerchantId(ref: { lieu: IdDeLieu; etablissement: ServiceResolu['id'] }): string {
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

/** Les offres que décline une offre `parCible` (`offresParCible`, `noyau/cibleDesignee.ts`). */
type DeclinaisonParCible = (offre: OffreDEtablissement) => OffreOfferte[];

/** Les offres d'un service : celles de son type `duType`, puis les siennes `siennes`, la sienne remplaçant celle du type
 *  sous le même id, chacune à `parCible` déclinée par `parCible`, sans lui passée. `docs/plans/2026-12-01-lieu-unique.md` § 7.4 */
function offresDuService(parCible: DeclinaisonParCible | undefined, duType: readonly OffreDEtablissement[] = [], siennes: readonly OffreDEtablissement[] = []): OffreOfferte[] {
  const ids = new Set(siennes.map((o) => o.id));
  return [...duType.filter((o) => !ids.has(o.id)), ...siennes].flatMap((o) => (o.parCible ? parCible?.(o) ?? [] : [o]));
}

/** L'offre qui développe l'établissement `service` du lieu `place` : son prix est le coût du niveau suivant de sa sorte
 *  (`niveaux`), payé avant l'Effet `developper` ; aucune au plus haut niveau, ni quand ce niveau porte un crédit ou que la
 *  sorte est le bien d'un héros (`bienDeHeros`) : une Activité le développe. `docs/plans/2026-12-01-lieu-unique.md` § 3.3 ;
 *  ADE3 08 l.5 */
function offreQuiDeveloppe(place: MapPlace, service: PlaceService, sorte?: Pick<EntreeDuDataset<'lieuxServices'>, 'niveaux' | 'bienDeHeros'>): Offre[] {
  const suivant = niveauQuiSuit(service, sorte?.niveaux);
  return suivant && !suivant.credit && !sorte?.bienDeHeros
    ? [{ id: OFFRE_QUI_DEVELOPPE, flow: { kind: 'effet', effet: { type: 'developper', target: { lieu: { id: place.id }, etablissement: { id: service.id } } } }, price: suivant.price }]
    : [];
}

/** L'offre qui met au travail les gens de l'établissement `service` du lieu `place`, faite à qui le tient ou y investit tant
 *  qu'un d'eux a tiré sa Conscience professionnelle sans qu'un poste le tienne (`tenuALOeuvre`) ni qu'on le leur ait
 *  ordonné (`ordre`) : un Test de Commandement, à la Difficulté que fixe leur table, quoi qu'ils aient tiré. AA 74 l.203 */
function offreQuiMetAuTravail(place: MapPlace, service: PlaceService, cat: Catalogue): Offre[] {
  const libres = marquesActives(service).some((m) => m.conscience !== undefined && marqueDeLaSorte(service.kind.id, m.id, cat)?.poste?.conscience && !tenuALOeuvre(service, m.id, cat));
  if (!libres || service.ordre || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return [];
  const difficulty = findEffectTableById(CONSCIENCE_PROFESSIONNELLE, cat).entries.flatMap((r) => r.conscience?.bacle?.ordre ?? [])[0];
  return difficulty
    ? [{
      id: OFFRE_QUI_MET_AU_TRAVAIL, temps: { minutes: 60 },
      flow: {
        kind: 'test', test: { skill: { id: 'commandement' }, difficulty },
        reussite: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'mettreAuTravail', etablissement: { lieu: { id: place.id }, etablissement: { id: service.id } } }] } },
        echec: { kind: 'sequence', etapes: [] },
      },
      when: { kind: 'any', of: [{ kind: 'etablissements', sortes: [service.kind.id], min: 1, duHeros: true }, { kind: 'gereUneEntreprise', sorte: { id: service.kind.id } }] },
      refus: { texte: t('usable.mettre-au-travail.refus') },
    }]
    : [];
}

/** Le niveau suivant de l'établissement `service` parmi les `niveaux` de sa sorte ; `undefined` : il est au plus haut, ou
 *  sa sorte ne se développe pas. */
export const niveauQuiSuit = (service: Pick<PlaceService, 'niveau'>, niveaux: readonly NiveauDEtablissement[] | undefined): NiveauDEtablissement | undefined =>
  niveaux?.[service.niveau ?? 0];

/** L'offre qui développe un établissement (`offreQuiDeveloppe`). */
export const OFFRE_QUI_DEVELOPPE = 'developper';
/** L'offre qui met les gens d'un établissement au travail (`offreQuiMetAuTravail`). */
export const OFFRE_QUI_MET_AU_TRAVAIL = 'mettre-au-travail';

/**
 * API UNIQUE des SERVICES d'un lieu (#343) : compose en UNE liste le port (`place.port`), le marché
 * (`place.market`) et les services extensibles du catalogue (`place.services`, `lieux-services.json`),
 * plus l'auberge — l'établissement d'hébergement déclaré, OU, sans lui, dérivée de l'offre de repos de la scène liée. Zéro
 * duplication de vérité : chaque payload RÉFÉRENCE sa donnée d'origine (port, marché, offre de repos) ; il n'en est jamais
 * recopié une seconde source. Consommée par le hub de lieu, l'écran du lieu (`lieuEnVue`), le
 * repos (`reposDuLieu`), l'auberge (`recueillirLesRumeurs`), l'échoppe (`ouvrirLaBoutique`) et `validateScene`.
 * `vue.affiches` : les primes du lieu, offertes par ses établissements qui les affichent (`offresDesMandats`) ;
 * `vue.parCible` : ce qui décline leurs offres à `parCible`.
 */
export function placeServices(place: MapPlace, scene: Scene | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), vue: Pick<VueDuRavitaillement, 'niveauxEffectifs'> & { affiches?: () => readonly OffreDEtablissement[]; parCible?: DeclinaisonParCible } = {}): ResolvedPlaceService[] {
  const out: ResolvedPlaceService[] = [];
  const defs = cat['lieux-services.json'] ?? [];
  if (place.port) {
    const def = garanti(entreeDeLaCollection(defs, SERVICE_CITE.port, cat), SERVICE_CITE.port, 'service de lieu');
    out.push({ id: 'port', kind: SERVICE_CITE.port, category: 'port', label: def.label, icon: def.icon, desc: def.desc, port: place.port, hostLine: def.hostLine, backdrop: def.backdrop?.id, merchantArchetype: def.merchantArchetype?.id, offres: offresDuService(vue.parCible, def.offres) });
  }
  const marche = marcheEcrit(place, cat);
  if (marche) {
    const def = garanti(entreeDeLaCollection(defs, SERVICE_CITE.marche, cat), SERVICE_CITE.marche, 'service de lieu');
    out.push({ id: 'marche', kind: SERVICE_CITE.marche, category: 'marche', label: def.label, icon: def.icon, desc: def.desc, market: marche, hostLine: def.hostLine, backdrop: def.backdrop?.id, offres: offresDuService(vue.parCible, def.offres) });
  }
  for (const s of place.services ?? []) {
    const entree = entreeDeLaCollection(defs, s.kind.id, cat);
    // Une place de marché d'un lieu sans profil commercial n'est qu'un repère : ni halle, ni hôte qui l'annonce.
    const def = entree && s.kind.id === SERVICE_CITE.marche && !marche ? { ...entree, hostLine: undefined, offres: undefined } : entree;
    const service: ServiceResolu = {
      id: s.id,
      kind: s.kind.id,
      label: s.label ?? garanti(def, s.kind.id, 'sorte de lieu').label,
      ...(s.label !== undefined ? { nommeParLAuteur: true as const } : {}),
      icon: def?.icon,
      desc: def?.desc,
      hostLine: s.hostLine ?? def?.hostLine,
      backdrop: def?.backdrop?.id,
      merchantArchetype: def?.merchantArchetype?.id,
      offres: [...offresDuService(vue.parCible, def?.offres, s.offres), ...offreQuiDeveloppe(place, s, def), ...offreQuiMetAuTravail(place, s, cat), ...(def?.affiche ? vue.affiches?.() ?? [] : [])],
      acces: s,
      ...(s.scene ? { scene: s.scene } : {}),
    };
    const repos = apportsActifs(def?.niveaux, niveauEnVue(vue, place.id, s), s, cat).flatMap(({ apporte }) => apporte.rest ?? []).slice(-1)[0];
    const qualite = repos?.qualiteDuRepos ?? s.rest?.qualiteDuRepos ?? 'normale';
    out.push(def?.hebergement ? { ...service, category: 'auberge', rest: { places: { auberge: true }, quality: qualite, couchages: s.rest?.couchages ?? def.couchages ?? [] } }
      : repos ? { ...service, category: 'auberge', rest: { places: { maison: true }, quality: qualite, couchages: [] } } // ADE3 16 l.23
        : { ...service, category: 'autre' });
  }
  // Auberge DÉRIVÉE de la scène si le lieu ne déclare aucun service d'hébergement mais que la scène offre
  // le couchage en auberge — source unique = la scène.
  if (!out.some((sv) => sv.category === 'auberge' && sv.rest.places.auberge)) {
    const repos = sceneAubergeOffer(scene);
    if (repos) {
      const def = garanti(entreeDeLaCollection(defs, SERVICE_CITE.auberge, cat), SERVICE_CITE.auberge, 'service de lieu');
      const rest: ReposDeLEtablissement = { ...repos, couchages: repos.couchages ?? def.couchages ?? [] };
      out.push({ id: 'auberge', kind: SERVICE_CITE.auberge, category: 'auberge', label: def.label, icon: def.icon, desc: def.desc, rest, hostLine: def.hostLine, backdrop: def.backdrop?.id, offres: offresDuService(vue.parCible, def.offres) });
    }
  }
  return out;
}

/** Colonne Produits/Production d'un profil commercial, TERRESTRE ou MARITIME (MSRC 40 ; MDG 81 l.15) :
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

/** Lieux EXISTANTS de la carte pour l'acteur du contexte `ctx`, son brouillard — frère NŒUD de `routesFrom` : source
 *  unique de la liste de lieux offerte au joueur (rendu, cadrage) et des lieux qu'un acteur connaît. Un lieu y est quand
 *  son `MapPlace.when` est vrai, ou qu'un objet porté par l'effectif de sa compagnie (`ConditionCtx.compagnie.porteurs`)
 *  le couvre (`objetsQuiCouvrent`) : une route dont il est un bout, une région de sa lignée ; ou qu'une rumeur le lui fait
 *  connaître (`ConditionCtx.compagnie.lieuxDits`). `ctx` absent : aucune évaluation, tous les lieux sont rendus.
 *  EDOC 053 l.37 ; MyEdO/game#7023 ; MyEdO/game#7128 */
export function visiblePlaces(map: WorldMap, ctx?: ConditionCtx): MapPlace[] {
  const porteurs = ctx?.compagnie?.porteurs ?? [];
  const couvert = (p: MapPlace) => objetsQuiCouvrent(porteurs, {
    routes: map.routes.filter((r) => r.a.id === p.id || r.b.id === p.id).map((r) => r.id),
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
 *  lui (`premierPas`), sans jamais entrer dans un nœud de `evites`. PUR. */
export function distancesDepuis<N extends string, A>(
  depart: N, voisins: (noeud: N) => Iterable<{ noeud: N; cout: number; arc: A }>, evites: ReadonlySet<N> = new Set(),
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
    if (ici === undefined) return { distance, precedent, premierPas };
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

/** Les lieux de la carte `map` que ses routes relient à `depuis`, lui compris, du plus proche au plus lointain en
 *  kilomètres (`distancesDepuis`), à égalité par id. PUR. */
export const lieuxParDistance = (map: WorldMap, depuis: IdDeLieu): IdDeLieu[] =>
  [...distancesDepuis(depuis, (l) => arcsDesRoutes(routesFrom(map, l), l, (r) => kmDeLaRoute(map, r))).distance]
    .sort(([a, x], [b, y]) => x - y || (a < b ? -1 : 1)).map(([l]) => l);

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

/** La largeur du symbole d'un lieu (`PlanDeLaCarte.symbole`), en fraction de la largeur du plan. */
export const LARGEUR_DU_SYMBOLE = 0.042;

/** Le rayon, en unités du cadre de la carte (`CADRE`), sous lequel un point touche un lieu, une pose, un sommet ou un
 *  point du décor : la demi-largeur du symbole d'un lieu (`LARGEUR_DU_SYMBOLE`, fraction de la largeur du plan, que vaut
 *  `CADRE.w`). */
export const RAYON_DU_LIEU = (LARGEUR_DU_SYMBOLE * CADRE.w) / 2;

// ── Format de PROJET (export/import éditeur) ────────────────────────────────────────────────
// `{ type: 'projet', id, label, versionContenu, scenes, worldMap?, narratif }` (paquet de campagne
// auto-suffisant, #765 ; enveloppe PLATE depuis #1467 L1b, posée par la fabrique `document()` depuis
// #1552). Aucun numéro de forme : `projetSchema` est le contrôle de format (#2404).
import { validerFormeVivante, rapportDeFautes, lieuDe, cheminLisible, type Faute, type RefusDeFormeVivante } from '../data/schemas/validate';
import { projetSchema } from '../data/schemas/defs-scenes/projet';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import type { SourceRef } from '../data/schemas/grammaire/valeurs/source';
import { versDisque } from '../data/schemas/grammaire/prose';
import { collectionDuCatalogue, entreeDe, entreeDeLaCollection, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { CONSCIENCE_PROFESSIONNELLE } from '../engine/gages';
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
  { worldMap, activeAxes, narratif }: { worldMap?: WorldMap | null } & Pick<ProjectDoc, 'activeAxes' | 'narratif'>,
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
  return normalizeScene(scene as Scene, cat);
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
 *  sémantiques du seam — FK `activeAxes` → `axes.json`, FK `worldMap.places[].port.navalPort` →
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
  const { scenes, worldMap: carteRecue, activeAxes, narratif, ...identite } = doc;
  const worldMap = carteRecue && {
    ...carteRecue,
    places: carteRecue.places.map((p) => {
      const { port, ...lieu } = p;
      return port ? { ...p, port: resolvePortRef(port, cat) } : lieu;
    }),
  };
  return { ...identite, scenes: scenes.map((scene) => normalizeScene(scene, cat)), worldMap, activeAxes, narratif };
}

/**
 * FORME DÉPÔT d'un document de projet — le fichier que l'on commite sous `src/scenes/` : inverse de
 * TOUTES les matérialisations du chargement, la prose adressée (`versDisque`) et les ports par
 * référence (`portVersDepot`). Fonction PURE, elle rend une copie.
 */
export function projetVersDepot<T extends { worldMap?: WorldMap }>(doc: T, cat: Catalogue = catalogueDuProcessus()): Omit<T, 'worldMap'> & { worldMap?: CarteDuDocument } {
  const disque = versDisque(doc);
  const carte = disque.worldMap;
  if (!carte) return disque;
  return { ...disque, worldMap: { ...carte, places: carte.places.map((p) => (p.port ? { ...p, port: portVersDepot(p.port, cat) } : p)) } };
}

/** Le TEXTE du fichier commité d'un document de projet : sa forme dépôt (`projetVersDepot`), au format du dépôt. */
export function texteDuDepot<T extends { worldMap?: WorldMap }>(doc: T, cat: Catalogue = catalogueDuProcessus()): string {
  return `${JSON.stringify(projetVersDepot(doc, cat), null, 1)}\n`;
}
