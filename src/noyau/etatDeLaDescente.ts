/** La descente d’un fleuve : son plan, son bateau et sa vitesse. */
import { kmDeLaRoute } from './mesureDesRoutes';
import { etapesDuTrajet } from './etapesDuTrajet';
import { entreeDe, type Catalogue, regle } from '../data/schemas/catalogue/catalogue';
import { avecLaRouteFinie, navireAmarreAilleurs } from './compagnies';
import type { IdDeLieu } from '../lib/idDeLieu';
import { designeLeLieu, estBateauFluvial, placeById, type MapPlace, type MapRoute } from './worldMap';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { rechargerLeNavire } from './voyageEnMer/coque';
import { estUnAeronef } from '../engine/airNavigation';
import { maladiesAuDepart, marcheursDe } from './voyageursDuTrajet';
import { finishRecap, segmentDuVoyage } from './travelFlow';
import { arriverAuTerme, soignerALArrivee } from './arriveeDuVoyage';
import type { TravelPlan, TravelRecapDay } from './devisDeTrajet';
import type { TravelMode } from '../engine/travel';
import { vehicleCombatant} from '../engine/vehicle';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { navalMoveMod, navalMoveMult, navalMVersLAval } from '../engine/navalTraits';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { nomDuNavire } from './carriers';
import { membreAuTest, peutTenter } from '../engine/skills';
import { retirerLEtat } from '../engine/poseDesEtats';
import { type Combatant, type VehicleData } from '../engine/types';
import { type GroupeDuTest } from './jetDeGroupe';
import { equipageApte } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { DEFAULT_VOYAGE_ORDERS, type VoyageCadence, type VoyageOrders } from './voyageCadence';
import type { Get, Set } from './flowTypes';
import { t } from '../i18n';
import { mApresAvarie, avarieDeLaPropulsion} from '../engine/shipCritical';
import type { Jeu } from './etat';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { aAugmente, riverNavSkill, riverPropulsion } from './propulsionDeRiviere';
import { sensDuCourant } from './courantDeRiviere';

export const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Coque de campagne (Blessures persistées, #30) ou coque du mode choisi, sur la voie `voie` (MSRC 32 l.21-27). */
function riverHull(vessel: Jeu['vessel'], ficheDeRoute: VehicleData, voie: string | undefined, cat: Catalogue): Combatant | null {
  const ficheDeCampagne = vessel && entreeDe('vehicles', vessel.vehicleId, cat);
  const profilDeCampagne = ficheDeCampagne?.ship && ficheDeCampagne.hull ? ficheDeCampagne : undefined;
  const navire = profilDeCampagne ? vessel : undefined;
  const coque = vehicleCombatant(profilDeCampagne ?? ficheDeRoute, navire?.uid, voie, cat);
  if (!coque) return null;
  coque.camp = 'groupe';
  if (navire) {
    lierLaCoqueDeCampagne(coque, navire);
    coque.label = nomDuNavire(navire, cat);
    rechargerLeNavire(coque, navire, cat);
  }
  return coque;
}

/** Un « batelier » : un PJ vivant qui a augmenté la `competence` de Navigation du bateau (MSRC 27 l.5-11),
 *  Spécialisation sœur comprise (`possesses`, LDB 09 l.569). Sans batelier, on paie un passeur (repli
 *  transport payant côté `partirEnVoyage`). */
export function hasBatelier(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return party.some((h) => !h.dead && aAugmente(h, competence, cat));
}

/** Coque de la descente jouable avec le pilote de sa Compétence (MSRC 27 l.5-11, MSRC 29 l.31, l.47) ; sans navire à lui, le groupe
 *  embarque chez le transporteur que nomme le billet d'auteur de la route, et n'en tient pas la barre. LDB 51 l.172 */
export function coqueDeDescente(
  s: Pick<Jeu, 'party' | 'vessel' | 'compagnies' | 'compagnieDuGroupe'>,
  route: MapRoute, mode: TravelMode, cat: Catalogue = catalogueDuProcessus(),
): Combatant | null {
  if (procedureDeLaVoie(route.voie?.id, cat) !== 'fleuve' || !route.modes.includes(mode) || mode === 'pied' || mode === 'monture' || mode === 'mer') return null;
  const fiche = entreeDe('vehicles', mode, cat);
  if (!fiche?.ship || !fiche.hull) return null;
  const { vessel } = s;
  if (!vessel && route.billets?.[mode]) return null;
  const coque = riverHull((vessel && navireAmarreAilleurs(s) && estBateauFluvial(vessel, cat)) || estUnAeronef(vessel?.vehicleId, cat) ? null : vessel, fiche, route.voie?.id, cat);
  return coque && hasBatelier(s.party, riverNavSkill(coque, cat), cat) ? coque : null;
}

/** Vitesse de la descente d'une coque partie de `depuis` ; propulsion bloquée, la vitesse normale dont la dérive se compte (`riverDriftKm`).
 *  MSRC 28 l.22, l.25, MSRC 32 l.21-27 ; LDB 51 l.178 ; MDG 56 l.97 ; MDG 70 l.58-66, l.97-102 ; MSRC 39 l.21, l.27, l.73. */
export function vitesseDeDescente(route: MapRoute, mode: TravelMode, coque: Combatant, depuis: IdDeLieu, cat: Catalogue = catalogueDuProcessus()): number {
  const { propulsion, m, avarie } = riverPropulsion(coque, cat);
  const { mMod } = avarieDeLaPropulsion(propulsion, { conditions: coque.conditions }, cat);
  const { num, den } = navalMoveMult(coque, cat);
  const auFil = route.courantNegligeable || sensDuCourant(route, depuis) !== 'aval' ? 0 : navalMVersLAval(coque, cat);
  const normale = (((route.speed?.[mode] ?? m + navalMoveMod(coque, cat)) + auFil) * num) / den;
  return avarie.bloque ? Math.max(0, normale + mMod) : mApresAvarie(normale, avarie);
}

export function buildRiverPlan(get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu, route: MapRoute, mode: TravelMode, opts: { cadence?: VoyageCadence; rythme?: number } = {}): TravelPlan | null {
  const etat = get();
  const coque = coqueDeDescente(etat, route, mode, etat.catalogue);
  if (!coque) return null;
  const orders: VoyageOrders = { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence };
  const km = kmDeLaRoute(etat.worldMap, route);
  // Lustria 83 l.15-16, l.131
  const etapes = regle('voyage-etapes', etat.catalogue)
    ? etapesDuTrajet(etat, { routeId, km, mode }, marcheursDe(etat, 'groupe'), undefined, riverPropulsion(coque, etat.catalogue).m) : undefined;
  return {
    routeId, fromPlaceId, toPlaceId, mode, hoursPerDay: 24, km, kmDone: 0, interrupted: false, diseasesAtStart: maladiesAuDepart(etat, 'groupe'),
    ...(etapes === undefined ? {} : { etapes }),
    orders,
    vehicle: coque,
    river: { daysAfloat: 0, ...(opts.rythme ? { rameForcee: true as const } : {}) },
  };
}

/** La route du trajet en cours et le lieu où elle mène ; `undefined` quand la carte ne les porte plus. */
export function trajetDuPlan(get: Get): { route: MapRoute; to: MapPlace } | undefined {
  const { worldMap, travelPlan } = get();
  const route = worldMap?.routes.find((r) => r.id === travelPlan?.routeId);
  const to = worldMap && travelPlan ? placeById(worldMap, travelPlan.toPlaceId) : undefined;
  return route && to && { route, to };
}

/** L'accostage à `to` sur la voie de procédure `eaux`, le navire de campagne de cette voie à quai : le récit du segment
 *  (`finishRecap`) porte ses journées `jours`, comme une arrivée à terre. */
export function accosterLeTrajet(get: Get, set: Set, to: MapPlace, jours: TravelRecapDay[], eaux: 'fleuve' | 'air'): void {
  const { travelPlan, vessel, catalogue } = get();
  const plan = garanti(travelPlan, to.id, 'trajet qui accoste');
  const accoste = vessel && procedureDeLaVoie(premiereVoie(vessel.vehicleId, catalogue), catalogue) === eaux && estLeNavireDeCampagne(plan.vehicle, vessel);
  const nettoyes = accoste && to.amarrage ? vessel.etatsJusquAuNettoyage ?? [] : [];
  const conditions = (vessel?.conditions ?? []).filter(({ id }) => !nettoyes.includes(id));
  const nettoyage = nettoyes.flatMap((etat) => retirerLEtat(plan.vehicle!, etat, 'tous', catalogue, { libelle: t('fleuve.nettoyageDeLaCoque') }));
  set({
    travelPlan: null, ...avecLaRouteFinie(get(), get().compagnieDuGroupe, plan.routeId, get().gameTime),
    ...(accoste ? { vessel: { ...vessel, escale: to.id, ...(nettoyes.length ? { conditions: conditions.length ? conditions : undefined, etatsJusquAuNettoyage: undefined } : {}) } } : {}),
  });
  log(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: designeLeLieu(get().worldMap, to.id), eaux }), ...nettoyage, ...soignerALArrivee(get, set, 'groupe', plan.diseasesAtStart)]);
  finishRecap(get, set, segmentDuVoyage(plan, jours), 'arrived');
  arriverAuTerme(get, set, to, plan.routeId);
}

/** La barre du jour : le Test de Navigation de la coque et le groupe qui le jette, l'équipage apte. MSRC 27 l.7 */
export function barreDuJour(get: Get): { test: { skill: RefDesignee }; groupe: GroupeDuTest } {
  const { party, travelPlan, catalogue } = get();
  const membres = equipageApte(party);
  const test = { skill: riverNavSkill(travelPlan?.vehicle, catalogue) };
  const rameur = riverPropulsion(travelPlan?.vehicle, catalogue).propulsion.vent === 'autres'
    ? membreAuTest(membres.filter((h) => peutTenter(h, test, catalogue)), test, 'meilleur', catalogue) : undefined;
  return { test, groupe: { membres, ...(rameur ? { impose: rameur } : {}) } };
}
