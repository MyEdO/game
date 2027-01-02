import type { IdDeLieu } from '../../lib/idDeLieu';
import { chargeDuNavireDeCampagne } from '../carriers';
import { kmDeLaRoute } from '../mesureDesRoutes';
import { designeLeLieu } from '../worldMap';
import type { WorldMap, MapRoute } from '../worldMap';
import type { TravelPlan } from '../travelFlow';
import { varierLaJaugeDuNavire } from '../shipCrew';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { seaMilesPerDay } from '../../engine/seaNavigation';
import { modDuVoyageRapide } from '../../engine/seaVoyage';
import { rangeeDeVoyage, TABLES_DE_VOYAGE } from '../../engine/travelTables';
import { enjeuDuTirage, ouvrirLaConsequence } from '../rangeesDeTable';
import { DEFAULT_VOYAGE_ORDERS } from '../voyageCadence';
import type { VoyageOrders, VoyageCadence } from '../voyageCadence';
import { rudeEpreuveMoraleDelta, jaugeDuMoral } from '../../engine/crewMorale';
import { cloturer } from '../effets/suites';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import { tableStep } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { entreeDeDonnee, entreeDeJalon } from '../../engine/journal';
import { maladiesAuDepart } from '../voyageursDuTrajet';
import { voyageShip } from './coque';
import { refusDAppareiller } from './croisiere';
import { zoneDuTrajet } from './meteo';
import { noteSeaLine, tell, patchSea } from './journal';
import { PALIER_RAPIDE } from './tirages';
import { embuscadeDuLarge, openAuthoredSeaAmbush } from './abordage';

/** Construit le TravelPlan d'une TRAVERSÉE (voie de procédure `mer`) sur le navire de campagne — `null` si aucun
 *  navire ; une coque à 0 Blessure navigue (MDG 70 l.5, l.23). La coque de trajet repart des Blessures PERSISTÉES (#30). */
export function buildSeaPlan(
  get: Get, routeId: string, fromPlaceId: IdDeLieu, toPlaceId: IdDeLieu,
  route: Pick<MapRoute, 'id' | 'km' | 'seaHeading' | 'voie'>,
  opts: { pace?: number; propulsion?: string; cadence?: VoyageCadence } = {},
): TravelPlan | null {
  const ship = voyageShip(get, route.voie?.id);
  if (!ship || refusDAppareiller(ship.vessel, chargeDuNavireDeCampagne(get(), get().catalogue), route.voie?.id, get().catalogue)) return null;
  const heading = route.seaHeading;
  if (!heading) throw new Error(`buildSeaPlan: route mer sans seaHeading — cap requis, jamais de défaut silencieux (#416, pit #408)`);
  // ORDRES permanents (couche `voyageCadence`) : `DEFAULT_VOYAGE_ORDERS` faute de cadence passée.
  const orders: VoyageOrders = { cadence: opts.cadence ?? DEFAULT_VOYAGE_ORDERS.cadence };
  const km = kmDeLaRoute(get().worldMap, route);
  const zone = zoneDuTrajet(get, fromPlaceId, toPlaceId, km);
  return {
    routeId, fromPlaceId, toPlaceId, mode: 'mer', hoursPerDay: 24, km, kmDone: 0, interrupted: false, diseasesAtStart: maladiesAuDepart(get(), 'groupe'),
    orders,
    vehicle: { ...ship.hull, ...(opts.propulsion ? { propulsionVoulue: opts.propulsion } : {}) },
    sea: {
      heading,
      debutDuJour: get().gameTime, daysAtSea: 0, lines: [], milesToday: 0, hullAtDayStart: ship.hull.wounds.current,
      ...(opts.pace ? { forcePace: opts.pace } : {}), // Forcer le rythme (MDG 61 l.58-68)
      ...(zone ? { zone } : {}),
    },
  };
}

// ── LONGS VOYAGES TRÈS RAPIDES (MDG 78 l.21-37) ──────────────────────────────────────────────────

/** Milles d'un jour de CROISIÈRE au M `m`, de nuit comme de jour sous `deNuit` (`vogueDeNuit`), hors vent, événement et Test de
 *  Progression. MDG 78 l.56-69, l.75. Source unique de la carte du monde et du noyau (#3059). */
export function millesDeCroisiere(m: number, deNuit: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return seaMilesPerDay(m, deNuit, 0, cat);
}

export const JOURS_DE_MER_INESTIMABLES = -1;

/** Jours de mer pour couvrir `milles` au M de croisière `m`, sous les milles par jour du `courant` ;
 *  `JOURS_DE_MER_INESTIMABLES` : le navire n'avance pas. MDG 67 l.43 ; MDG 78 l.25. */
export function joursDeMer(milles: number, m: number, deNuit: boolean, cat: Catalogue = catalogueDuProcessus(), courant = 0): number {
  if (milles <= 0) return 0;
  const parJour = m <= 0 ? 0 : millesDeCroisiere(m, deNuit, cat) + courant;
  return parJour <= 0 ? JOURS_DE_MER_INESTIMABLES : Math.ceil(milles / parJour);
}

/** Durée d'une traversée de `km` milles au M de croisière `m`, un jour au moins, sinon comme `joursDeMer`. MDG 78 l.25. */
export function dureeDeTraversee(km: number, m: number, deNuit: boolean, cat: Catalogue = catalogueDuProcessus(), courant = 0): number {
  const jours = joursDeMer(km, m, deNuit, cat, courant);
  return jours === JOURS_DE_MER_INESTIMABLES ? jours : Math.max(1, jours);
}

/** Le Moral d'un Test d'équipage RÉSOLU : un type de Test dont le total négatif coûte du Moral (`moraleOnNegativeDR`,
 *  la Rude épreuve) le retire au navire de campagne, où que le Test se joue (traversée rapide, nœud de Flow).
 *  MDG 73 l.55 */
export function moralDuTestDEquipage(get: Get, set: Set, step: CascadeStep): void {
  const ship = get().travelPlan?.vehicle;
  const type = typeof step.meta?.crewTestType === 'string' ? entreeDe('crewTestTypes', step.meta.crewTestType, get().catalogue) : undefined;
  if (!ship || !step.result || !type?.moraleOnNegativeDR) return;
  const j = varierLaJaugeDuNavire(get, set, ship, jaugeDuMoral(get().catalogue), rudeEpreuveMoraleDelta(step.result.sl));
  if (j.length) noteSeaLine(get, set, j);
}

/** Le Test d'équipage de la traversée rapide : la Rude épreuve (MDG 78 l.27). */
export const TEST_DU_VOYAGE_RAPIDE = 'rude-epreuve';

/** Le tirage du palier de la traversée rapide, aux DR `crewDR` de la Rude épreuve. MDG 78 l.28-37 */
export function etapeDuPalierRapide(get: Get, crewDR: number): BuiltCascadeStep {
  const { vessel, catalogue, travelPlan } = get();
  const { weeks } = garanti(travelPlan?.sea?.fast, PALIER_RAPIDE, 'traversée rapide');
  return garanti(tableStep({
    id: PALIER_RAPIDE, kind: PALIER_RAPIDE, worldOwner: true, icon: 'voyage/vague', label: t('step.seaFastPalier'),
    table: { tableId: TABLES_DE_VOYAGE.rapide, mod: modDuVoyageRapide(crewDR, vessel?.jauges, weeks, catalogue) },
    stake: enjeuDuTirage(TABLES_DE_VOYAGE.rapide, catalogue),
  }), PALIER_RAPIDE, 'tirage du voyage rapide');
}

/** Achève une traversée rapide (RÉ-ENTRANT) : une embuscade ANCRÉE (#212) non déclenchée INTERROMPT
 *  d'abord (le reste s'achève en rapide APRÈS le combat, la cascade du tirage s'étant SUSPENDUE
 *  — resumée au teardown de combat, `resumeSuspendedCascade`) ; sinon
 *  raconte puis applique le palier, consomme l'eau des tonneaux (comme le détaillé) et ouvre le
 *  temps de traversée qui s'achève à l'accostage. */
export function finalizeFastVoyage(get: Get, set: Set): void {
  const plan = get().travelPlan;
  const fast = plan?.sea?.fast;
  if (!plan?.sea || !fast?.pendingFinalize) return;
  // Embuscade ANCRÉE non déclenchée : le rythme forcé du voyage rapide court-circuite la vigie —
  // l'abordage surgit à son ancrage et SURPREND le navire (pas de Test de Perception jour par jour).
  const route = (get().worldMap as WorldMap | undefined)?.routes.find((r) => r.id === plan.routeId);
  if (embuscadeDuLarge(plan.sea, route)) {
    tell(get, set, [entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: designeLeLieu(get().worldMap, plan.toPlaceId), rapide: true })]);
    openAuthoredSeaAmbush(get, set, route, false); // reprise post-combat → ce finalize s'exécute à nouveau (ambushFired le saute)
    return;
  }
  patchSea(get, set, { fast: { ...fast, pendingFinalize: false } });
  const palier = fast.palierId === undefined ? undefined : rangeeDeVoyage('rapide', fast.palierId, get().catalogue);
  if (palier) tell(get, set, [entreeDeDonnee({ category: 'effectTableRows', id: palier.id }, { nature: 'prose' })]);
  cloturer(get, set, palier && ouvrirLaConsequence(get, set, palier), [{ verbe: 'acheverLeVoyageRapide' }]);
}
