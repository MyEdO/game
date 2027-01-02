/**
 * LE VOYAGE EN VUE (#3534) — ce qu'un hôte montre d'un trajet en cours, terre, fleuve, mer ou air : d'où il part, où il va,
 * par quel moyen, sur quelle voie, la distance faite sur la distance du trajet dans son unité (`distanceDeRoute`),
 * la météo du jour (`activeDayWeather`), les événements racontés du jour en cours (`TravelPlan.evenements`), chaque
 * journée déjà close en route (`TravelPlan.log`), le plan de la carte vu du départ, mis en page sur les deux bouts du trajet (`planDepuis`), et la cadence
 * qu'il joue (`traverseeCommandee`), avec le geste de chaque cadence là où elle a un effet (`cadenceAUnEffet`). Lecteur PUR, lu par la projection des hôtes (`hote/projection.ts`).
 */
import { degreDuCiel } from '../engine/ciel';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IconId } from '../data/schemas/icons/index';
import type { IdDeCouche } from '../data/schemas/paysages/index';
import { premiereVoie, voieSansVehicule } from '../engine/coque';
import { cadreDe, placeById, profilDeVoyageDeLaRoute, routeEnMer } from './worldMap';
import { ECRAN_DE_LA_CARTE_DU_VOYAGE, type PlanMisEnPage } from './miseEnPageDuPlan';
import { planDepuis } from './carteEnVue';
import { activeDayWeather } from './meteoDuLieu';
import { distanceDeRoute, type Distance } from '../engine/travel';
import { type Weather } from '../engine/travelStages';
import type { DeDeTable } from '../engine/tables';
import type { CodexTarget } from '../engine/ruleRefs';
import { garanti } from '../lib/garanti';
import { tableSpec } from './tableDEtape';
import { modeEnVue, type ModeEnVue } from './carteEnVue';
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import type { RecapEvent, RecapLine } from './recapLine';
import type { NightEntry } from './restFlow';
import type { SeaRecapChrome } from './voyageEnMer/etat';
import type { RiverRecapChrome } from './etatDeLaDescente';
import type { AirRecapChrome } from './airVoyageFlow';
import type { TravelRecapDay } from './devisDeTrajet';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { CADENCES_AU_CHOIX, cadenceAUnEffet, traverseeCommandee, type VoyageCadence } from './voyageCadence';

/** Un événement raconté : la rangée tirée (`rangee`), le dé de sa table (`tableSpec`), le jet et le ton ; `deBord` : tiré à la table des
 *  événements de bord (MDG 79 l.52-74). */
export interface EvenementEnVue extends Pick<RecapEvent, 'jet' | 'tone'> { rangee: CodexTarget; de: DeDeTable; deBord: boolean }

/** L'événement raconté `e`, sa rangée désignée. PUR. */
function evenementEnVue({ source, ...e }: RecapEvent, cat: Catalogue): EvenementEnVue {
  return { ...e, rangee: { category: 'effectTableRows', id: source.id }, de: tableSpec({ tableId: source.table }, cat), deBord: source.table === TABLES_DE_VOYAGE.bord };
}

/** Une journée close en route : `depuis` et `jusqua`, ses bornes exactes dans l'unité du trajet ; `heures`, sa durée de
 *  route ; `meteo`, sa météo d'Étape par son id et son nom, `null` sans elle ; ses lignes, ses événements racontés, ses
 *  jets (`entrees`) ; `mer`, `fleuve` et `air`, l'instantané d'un jour de mer, de fleuve ou de vol, `null` hors d'eux. */
export interface JourneeEnVue {
  depuis: number; jusqua: number; heures: number;
  meteo: { id: Weather; nom: string } | null;
  lignes: RecapLine[]; evenements: EvenementEnVue[]; entrees: NightEntry[];
  mer: SeaRecapChrome | null;
  fleuve: RiverRecapChrome | null;
  air: AirRecapChrome | null;
}

/** La journée close `d` en vue. PUR. */
export function journeeEnVue(d: TravelRecapDay, cat: Catalogue): JourneeEnVue {
  return {
    depuis: d.kmFrom, jusqua: d.kmTo, heures: d.hours,
    meteo: d.weather ? { id: d.weather.id, nom: degreDuCiel('temps', d.weather.id, cat).label } : null,
    lignes: d.lines, evenements: (d.events ?? []).map((e) => evenementEnVue(e, cat)), entrees: d.entries ?? [],
    mer: d.sea ?? null,
    fleuve: d.river ?? null,
    air: d.air ?? null,
  };
}

/** Le trajet en cours ; `mode` : le moyen par son id et son nom ; `km` et `fait` : des distances exactes dans l'unité
 *  `unite` ; `relief` : la couche que le profil de voyage de la route met à la place du ciel et du relief, `null` au plein air ;
 *  `meteo` : la météo du jour, son pictogramme et la couche qu'elle pose au paysage, `null` hors d'un jour qui l'a tirée ; `evenements` : les
 *  événements racontés du jour en cours, vide sans eux ; `journees` : chaque journée close en route, dans l'ordre ;
 *  `carte` : le plan de la carte, où `depart` et `arrivee` nomment les deux lieux du trajet et `route` sa route, par
 *  leur id ; `voie` : l'id de la voie du trajet (`voies-de-deplacement.json`), celle de sa coque, sinon la première de son
 *  véhicule, sinon la première qui joue la route ; `cadence` : celle que le trajet joue ; `cadences` : chaque cadence et le geste qui la fixe, celle de
 *  `DEFAULT_VOYAGE_ORDERS` en premier, vide là où elle n'a aucun effet. */
export interface VoyageEnVue {
  de: string; vers: string; depart: IdDeLieu; arrivee: IdDeLieu; route: string; carte: PlanMisEnPage; mode: ModeEnVue; voie: string; unite: Distance['unite']; km: number; fait: number;
  relief: IdDeCouche | null; meteo: { id: Weather; nom: string; icone: IconId; couche: IdDeCouche | null } | null; evenements: EvenementEnVue[]; journees: JourneeEnVue[];
  cadence: VoyageCadence; cadences: { cadence: VoyageCadence; geste: GesteDuNoyau }[];
}

/** Le trajet du groupe ; `null` : aucun, ou interrompu (un combat, une scène). PUR. */
export function voyageEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, cat = catalogueDu(s)): VoyageEnVue | null {
  const plan = s.travelPlan;
  if (!plan || plan.interrupted || !s.worldMap) return null;
  const map = s.worldMap;
  const lieu = (id: IdDeLieu) => garanti(placeById(map, id), id, 'lieu du trajet');
  const meteo = activeDayWeather(s);
  const voie = plan.vehicle?.voie ?? premiereVoie(plan.mode, cat) ?? voieSansVehicule(cat)?.id;
  const temps = meteo && degreDuCiel('temps', meteo, cat);
  const route = garanti(map.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
  return {
    de: lieu(plan.fromPlaceId).label, vers: lieu(plan.toPlaceId).label,
    depart: plan.fromPlaceId, arrivee: plan.toPlaceId, route: plan.routeId, carte: planDepuis(s, map, lieu(plan.fromPlaceId), ECRAN_DE_LA_CARTE_DU_VOYAGE, cadreDe(map, { route: plan.routeId }), [plan.fromPlaceId, plan.toPlaceId]),
    mode: modeEnVue(plan.mode, cat),
    voie: garanti(voie, plan.routeId, 'voie du trajet'),
    unite: distanceDeRoute(plan.km, routeEnMer(route, cat)).unite, km: plan.km, fait: plan.kmDone,
    relief: (plan.sea || plan.river ? undefined : profilDeVoyageDeLaRoute(map, plan.routeId, cat).relief) ?? null,
    meteo: meteo && temps ? { id: meteo, nom: temps.label, icone: temps.icon, couche: temps.couche ?? null } : null,
    evenements: (plan.evenements ?? []).map((e) => evenementEnVue(e, cat)),
    journees: (plan.log ?? []).map((d) => journeeEnVue(d, cat)),
    cadence: traverseeCommandee(s) ? 'commande' : 'jourParJour',
    cadences: cadenceAUnEffet(s) ? CADENCES_AU_CHOIX.map((cadence) => ({ cadence, geste: { verbe: 'fixerLaCadence', args: [cadence] } })) : [],
  };
}
