/** La descente d’un fleuve : son plan, son bateau et sa vitesse. */
import { kmDeLaRoute } from './mesureDesRoutes';
import { etapesDuTrajet } from './etapesDuTrajet';
import { entreeDe, type Catalogue, regle } from '../data/schemas/catalogue/catalogue';
import { avecLaRouteFinie, navireAmarreAilleurs } from './compagnies';
import type { IdDeLieu } from '../lib/idDeLieu';
import { designeLeLieu, estBateauFluvial, placeById, type MapPlace, type MapRoute } from './worldMap';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { rechargerLesAvariesDuNavire } from './voyageEnMer/coque';
import { estUnAeronef } from '../engine/airNavigation';
import { maladiesAuDepart, marcheursDe } from './voyageursDuTrajet';
import { finishRecap, segmentDuVoyage } from './travelFlow';
import { arriverAuTerme, soignerALArrivee } from './arriveeDuVoyage';
import type { TravelPlan, TravelRecapDay } from './devisDeTrajet';
import type { TravelMode } from '../engine/travel';
import { vehicleCombatant} from '../engine/vehicle';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { navalMoveMod } from '../engine/navalTraits';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { competenceCouverte } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { nomDuNavire } from './carriers';
import { membreAuTest, peutTenter, possesses } from '../engine/skills';
import { retirerLEtat } from '../engine/poseDesEtats';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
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
import type { SensDuCourant } from '../engine/riverNavigation';
import { riverNavSkill, riverPropulsion } from './propulsionDeRiviere';

/** État FLUVIAL d'un TravelPlan (route `river`) — persiste avec le plan. */
export interface RiverVoyageState {
  /** Ordre du départ : forcer la rame chaque jour (`etapeDeLaRameForcee`). CRB 032 l.69 */
  rameForcee?: true;
  /** Force du vent du jour et sa direction relative, tirées à l'aube (`etapesDuVent`) : absentes avant la première.
   *  MSRC 28 l.5 */
  windForce?: string;
  windDir?: RiverWindDirId;
  /** La journée de `windForce` est close : la prochaine aube la met à jour. */
  ventDu?: true;
  daysAfloat: number;
  /** CONTEXTE TRANSITOIRE du jour EN COURS (posé par `buildRiverDayCascade`, lu et effacé par
   *  `continueRiverDayAfterCascade`) : les entrées de vitesse de la journée que le calcul de km lit
   *  à la clôture de la cascade du jour. Aucune règle propre : les variables du jour
   *  (baseKm/pourcentageDuVent/drift) y sont mises de côté pour être relues après les jets
   *  influençables. Jamais persisté au-delà d'une journée. */
  day?: RiverDayContext;
  /** Les heures de route que le bateau doit encore à un barrage ou à une écluse (`perdreDesHeures`) : la journée close en
   *  solde les siennes, le reste passe aux suivantes. MSRC 31 l.11 ; MSRC 24 l.25 */
  heuresDues?: number;
  /** Les écluses de la route déjà franchies (`MapRoute.ecluses`). MSRC 24 l.5-7 */
  eclusesFranchies?: number;
  /** Les Blessures que le bateau a coûtées à la porte de l'écluse en cours, et celles qu'elle a. MSRC 24 l.25 */
  porteAbimee?: number;
  blessuresDeLaPorte?: number;
  /** La journée close, figée pendant l'Exposition hydrique (`exposition`) puis pendant les Tests de Contraction
   *  (`contagion`) : chaque cascade close du jour y verse ses lignes (`stepRecapLines`). */
  pendingFinish?: { etape: 'exposition' | 'contagion'; jour: TravelRecapDay };
}

/** Instantané d'un jour fluvial clos (#4574) : le vent du jour (MSRC 28 l.5), sa part de vitesse ou la dérive qui a
 *  fait ses km, et le barreur ou le réparateur de gréement qui ont manqué. */
export interface RiverRecapChrome {
  vent: { force: string; direction: RiverWindDirId };
  pourcentageDuVent: number;
  derive: boolean;
  sansBarreur?: true;
  sansReparateur?: true;
  /** Le bateau a passé la journée échoué. MSRC 29 l.55 */
  echoue?: true;
  /** L'arrêt du moteur : ses minutes, et les km qu'il a coûtés au jour. MSRC 39 l.248-258 */
  panne?: { minutes: number; perdus: number };
}

/** Entrées de VITESSE d'une journée fluviale, figées au build de la cascade du jour (vent) et
 *  complétées par les appliers (dérive de perte de contrôle, louvoyage manqué → pourcentageDuVent annulé).
 *  Le km final : `kmDuJour`. */
export interface RiverDayContext {
  baseKm: number;
  /** Les km d'une journée à sa vitesse normale, sans courant ni vent, et le sens où le courant l'emporte : ce que lit la dérive
   *  (`kmDeDerive`). MSRC 28 l.22 */
  kmEnEauMorte: number;
  sens?: SensDuCourant;
  /** Les km que la rame forcée ajoute à `baseKm`, hors dérive. CRB 032 l.69 */
  kmForces?: number;
  /** % de vitesse du vent (Tableau des vents) — annulé par un louvoyage manqué (`fleuveVirementDeBord`). */
  pourcentageDuVent: number;
  /** Dérive DÉJÀ certaine à l'ouverture (Calme/hors de contrôle/gréement brisé) — les appliers la
   *  forcent aussi (perte de contrôle, chavirage, gréement en péril). */
  forceDrift: boolean;
  /** Personne ne peut tenter la Navigation du jour, ni l'Agilité qui la remplace à la voile. LDB 09 l.30 ; MSRC 27 l.11 */
  sansBarreur?: true;
  /** % de vitesse que perd le jour sous un barreur sans Voile, son Agilité manquée. MSRC 27 l.11 */
  ralentissement?: number;
  /** Le héros qui a tenu la Navigation du jour. MSRC 31 l.19 */
  timonier?: string;
  /** Gréement ou avirons brisés sans personne pour les réparer. MSRC 29 l.35-39 */
  sansReparateur?: true;
}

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
    rechargerLesAvariesDuNavire(coque, navire, cat);
    coque.upgrades = navire.upgrades ? [...navire.upgrades] : undefined;
  }
  return coque;
}

/** Un « batelier » : un PJ vivant qui a augmenté la `competence` de Navigation du bateau (MSRC 27 l.5-11),
 *  Spécialisation sœur comprise (`possesses`, LDB 09 l.569). Sans batelier, on paie un passeur (repli
 *  transport payant côté `partirEnVoyage`). */
export function hasBatelier(party: Combatant[], competence: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return party.some((h) => !h.dead && aAugmente(h, competence, cat));
}

/** `c` a-t-il augmenté `competence` (LDB 09 l.30, l.569) ? PUR. */
export function aAugmente(c: Combatant, competence: RefDesignee, cat: Catalogue): boolean {
  return possesses(c, competence, cat) && (c.skills ?? []).some((s) => (competenceCouverte(competence, s, cat) || competenceCouverte({ id: competence.id }, s, cat)) && s.advances > 0);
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

/** Vitesse de la descente ; propulsion bloquée, la vitesse normale dont la dérive se compte (`riverDriftKm`).
 *  MSRC 28 l.22, l.25, MSRC 32 l.21-27 ; LDB 51 l.178 ; MDG 56 l.97 ; MDG 70 l.58-66, l.97-102 ; MSRC 39 l.21. */
export function vitesseDeDescente(route: MapRoute, mode: TravelMode, coque: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { propulsion, m, avarie } = riverPropulsion(coque, cat);
  const { mMod } = avarieDeLaPropulsion(propulsion, { conditions: coque.conditions }, cat);
  const normale = route.speed?.[mode] ?? m + navalMoveMod(coque, cat);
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
  const membres = equipageApte(party, catalogue);
  const test = { skill: riverNavSkill(travelPlan?.vehicle, catalogue) };
  const rameur = riverPropulsion(travelPlan?.vehicle, catalogue).propulsion.vent === 'autres'
    ? membreAuTest(membres.filter((h) => peutTenter(h, test, catalogue)), test, 'meilleur', catalogue) : undefined;
  return { test, groupe: { membres, ...(rameur ? { impose: rameur } : {}) } };
}
