/** La météo prévue et les étapes d’une journée de route. */
import { jetDuCiel } from './tirageDuCiel';
import { attelageDuTrajet, tractionDe, vehiculeDuGroupeEnRoute } from './attelage';
import { rythmeDuTrajet } from './machineEnRoute';
import { garanti } from '../lib/garanti';
import type { Jeu } from './etat';
import { profilDeVoyageDeLaRoute } from './worldMap';
import { saisonDeLaRoute } from './meteoDeLaRoute';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { regle } from '../data/schemas/catalogue/catalogue';
import { MINUTES_PER_DAY } from '../engine/clock';
import { suffixeDEtape } from './travelPostes';
import { lireEnTable } from './tableDEtape';
import { jouerLaSequence } from './rollSeam';
import { coutureStep } from './etapesSansTest';
import { tableStep, tableStepDone, type TableSpec } from './etapesATable';
import { pousseSi } from './bandes';
import { t } from '../i18n';
import { type VoyageursDuTrajet } from './compagnies';
import { dureParSesEtapes, finDEtapeAtteinte, metaDesVoyageurs, seuilDEtape, trajetDEtape, voyageursDuMeta } from './voyageursDuTrajet';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import { type Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { vehiculeAuPas } from './problemeDeVehicule';
import { solDeLaRoute, type TravelPlan, type TravelRecapDay, vitesseSurLaRoute } from './devisDeTrajet';
import { METEO_PREVUE_KIND, STAGE_WEATHER_KIND, ETAPE_FIN_KIND } from './genresDuTrajet';

/** La vitesse (km/h) du trajet en cours, telle que le groupe la tient aujourd'hui : l'Encombrement et les États du moment à pied,
 *  l'allure et les Incidents de la veille en selle ou à l'attelage, l'état et le rythme de la machine. EDOC 044 l.99 ; EW 16 l.35-41 */
export function vitesseDuTrajet(s: Jeu & CatalogueDeLaPartie): number {
  const { catalogue: cat, worldMap, party, possessions } = s;
  const plan = garanti(s.travelPlan, 'vitesseDuTrajet', 'trajet en cours');
  const route = garanti(worldMap?.routes.find((r) => r.id === plan.routeId), plan.routeId, 'route du trajet');
  const possede = vehiculeDuGroupeEnRoute(s);
  const mene = possede ? tractionDe(s, possede, cat, rythmeDuTrajet(s, cat)?.bonusM) : { attelage: attelageDuTrajet(s, cat) };
  return vitesseSurLaRoute(worldMap, solDeLaRoute(worldMap, route, plan.contourne, possede, cat), party, possessions, plan.mode, vehiculeAuPas(plan, cat) ? (possede && plan.allure && 'pas') : plan.allure, cat, mene,
    plan.etapes === undefined ? undefined : { nombre: plan.etapes, heures: plan.hoursPerDay });
}

const STAGE_WEATHER_STEP_ID = 'etape-meteo';
/** Le `meta` d'une étape de l'Étape de rang `etape` du trajet des `voyageurs`, un jour qui finit à `kmFin` km, au nombre
 *  d'Étapes de sa pose (`kmAuSoir`). */
const metaDeLEtape = (get: Get, voyageurs: VoyageursDuTrajet, etape: number, kmFin: number) =>
  ({ etape, kmFin, etapes: garanti(trajetDEtape(get(), voyageurs)?.etapes, 'etapes', 'Étapes du trajet'), ...metaDesVoyageurs(voyageurs) });

/** Les km parcourus au soir que porte l'étape `step` (`metaDeLEtape`), au rang d'Étape qu'ils valaient à sa pose quand le
 *  trajet dure ce que durent ses Étapes (`dureParSesEtapes`), leur nombre changé depuis. LSS 34 l.7 */
export function kmAuSoir(get: Get, step: CascadeStep): number {
  const voyageurs = voyageursDuMeta(step.meta);
  const kmFin = Number(garanti(step.meta?.kmFin, step.id, 'km parcourus au soir'));
  if (!dureParSesEtapes(get(), voyageurs)) return kmFin;
  const { etapes, km } = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
  return Math.min(km, (kmFin * Number(step.meta?.etapes)) / garanti(etapes, step.id, 'Étapes du trajet'));
}

/** L'étape `spec` au tirage déjà tombé `prevue`, relu à sa table. */
function etapeDuTempsPrevu(get: Get, spec: Omit<TableSpec, 'table'>, { roll, ...table }: NonNullable<TravelPlan['meteosPrevues']>[string]): BuiltCascadeStep | undefined {
  return tableStepDone({ ...spec, table }, lireEnTable(table, { roll, total: roll + (table.mod ?? 0) }, { get }), get().catalogue);
}

/** Fait tomber d'avance, pour `lanceur`, la Météo des Étapes à venir du trajet terrestre du groupe qui s'ouvrent dans les `jours`
 *  jours, sans passer la saison en cours ; `false` : aucune à prévoir. ISS 12 l.33-35 ; EDOC 052 l.5 */
export function prevoirLaMeteo(get: Get, set: Set, jours: number, lanceur: Combatant): boolean {
  const s = get(), plan = s.travelPlan;
  const route = s.worldMap?.routes.find((r) => r.id === plan?.routeId);
  if (!s.worldMap || !plan || !route || plan.etapes === undefined || plan.sea || plan.river || plan.air) return false;
  const saison = saisonDeLaRoute(s, plan.routeId, s.catalogue);
  const kmParJour = plan.hoursPerDay * vitesseDuTrajet(s);
  if (kmParJour <= 0) return false;
  const steps: BuiltCascadeStep[] = [];
  for (let index = plan.etapesOuvertes ?? 0, rang = 1; index < plan.etapes; index += 1, rang += 1) {
    const jour = Math.ceil(Math.max(0, seuilDEtape(plan, index) - plan.kmDone) / kmParJour);
    if (jour > jours || saisonDeLaRoute({ ...s, gameTime: s.gameTime + jour * MINUTES_PER_DAY }, plan.routeId, s.catalogue).id !== saison.id) break;
    const prevue = plan.meteosPrevues?.[index];
    const spec: Omit<TableSpec, 'table'> = {
      id: `${METEO_PREVUE_KIND}${suffixeDEtape(index)}`, kind: METEO_PREVUE_KIND, actorId: lanceur.id, icon: 'voyage/vague', label: t('step.ciel.temps'),
      stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, s.catalogue), meta: { etape: index, rang },
    };
    pousseSi(steps, prevue ? etapeDuTempsPrevu(get, spec, prevue) : tableStep({
      ...spec, table: jetDuCiel(s, plan.routeId, 'groupe', 'temps', rang === 1 ? plan.prochaineMeteo?.mod : 0, saison),
    }));
  }
  if (!steps.length) return false;
  jouerLaSequence(get, set, { title: t('step.ciel.temps'), icon: 'voyage/vague', purpose: 'test', steps });
  return true;
}

/** La Météo « au début de chaque étape » de rang `index` (EDOC 052 l.5) du trajet des `voyageurs`, un jour qui finit à
 *  `kmFin` km. Construite quand l'Étape s'ouvre, elle sert le `mod` du prochain jet qu'un événement des Étapes passées a
 *  posé (EDOC 054 l.51). Son applier ouvre l'Étape et insère ce que son temps commande. */
export function etapeDeMeteo(get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep[] {
  const { catalogue, travelPlan } = get();
  const { routeId } = garanti(trajetDEtape(get(), voyageurs), 'etape-meteo', 'trajet en cours');
  const saison = saisonDeLaRoute(get(), routeId, catalogue);
  const prevue = voyageurs === 'groupe' ? travelPlan?.meteosPrevues?.[index] : undefined;
  const steps: BuiltCascadeStep[] = [];
  const spec: Omit<TableSpec, 'table'> = {
    id: `${STAGE_WEATHER_STEP_ID}${suffixeDEtape(index)}`, kind: STAGE_WEATHER_KIND, worldOwner: true, icon: 'voyage/vague',
    label: t('step.ciel.temps'),
    stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, catalogue),
    meta: { ...metaDeLEtape(get, voyageurs, index, kmFin), saison: saison.id },
  };
  pousseSi(steps, prevue ? etapeDuTempsPrevu(get, spec, prevue) : tableStep({
    ...spec, table: jetDuCiel(get(), routeId, voyageurs, 'temps', travelPlan?.prochaineMeteo?.mod, saison),
  }));
  return steps;
}

/** Le Test au départ du trajet des `voyageurs` que porte le profil de voyage de sa route (`etapeOrientation`), aucun
 *  sans. EDOC 050 l.9 */
function etapeDOrientation(get: Get, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  const { routeId } = garanti(trajetDEtape(get(), voyageurs), 'etapeOrientation', 'trajet en cours');
  return profilDeVoyageDeLaRoute(worldMap, routeId, catalogue).orientation
    ? [coutureStep({ id: 'etape-orientation', kind: 'etapeOrientation', icon: 'voyage/boussole', label: t('step.stageOrientation'), meta: metaDesVoyageurs(voyageurs) })]
    : [];
}

/** La fin de l'Étape de rang `index` du trajet des `voyageurs` (`etapeFinDEtape`), un jour qui finit à `kmFin` km : son
 *  applier insère les jets d'Exposition, puis l'ouverture de l'Étape suivante si le jour l'atteint. EDOC 052 l.43 */
export const etapeDeFinDEtape = (get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep =>
  coutureStep({ id: `stage-fin${suffixeDEtape(index)}`, kind: ETAPE_FIN_KIND, icon: 'repos/froid', label: t('step.stageFin'), meta: metaDeLEtape(get, voyageurs, index, kmFin) });

/**
 * La première Étape EDOC que le trajet des `voyageurs`, `kmFin` km parcourus, ouvre ou clôt (EDOC 048 l.9) : au départ, le
 * Test qui change le nombre d'Étapes (EDOC 050 l.9) puis la Météo de la première (EDOC 052 l.5), sinon la fin de l'Étape en cours si la
 * suivante s'ouvre ou si l'arrivée la clôt (EDOC 052 l.43). La suite se chaîne pas à pas, chaque ouverture construite quand on
 * l'atteint : l'applier de la Météo de k insère la fin de k si elle est due, celui de la fin de k la Météo de k+1. Un
 * jour qui n'en ouvre aucune ne tire ni Météo, ni Activité, ni Rencontre : celle de l'Étape en cours tient
 * (`meteoQuiTient`). Rien sous la règle `voyage-etapes` éteinte. MyEdO/game#7127
 *
 * La Météo est un dé de MONDE sur la table de SA SAISON ; le siège qui possède l'environnement la POSE (« Dés fixés »)
 * ou la voit passer. Ce qui DÉPEND du résultat (Test de Résistance de traversée, postes d'Étape) vit dans son APPLIER.
 */
export function etapesDuJour(get: Get, voyageurs: VoyageursDuTrajet, kmFin: number): BuiltCascadeStep[] {
  const plan = trajetDEtape(get(), voyageurs);
  if (!plan || plan.etapes === undefined || !regle('voyage-etapes', get().catalogue)) return [];
  const ouvertes = plan.etapesOuvertes ?? 0;
  if (ouvertes === 0) return [...etapeDOrientation(get, voyageurs), ...etapeDeMeteo(get, voyageurs, 0, kmFin)];
  return finDEtapeAtteinte(plan, ouvertes - 1, kmFin) ? [etapeDeFinDEtape(get, voyageurs, ouvertes - 1, kmFin)] : [];
}

/** La Météo de l'Étape en cours, qui tient le jour où aucune Étape ne s'ouvre : celle du dernier jour clos du trajet,
 *  que la Météo d'une Étape ouverte ce jour remplace. EDOC 052 l.5 */
export function meteoQuiTient(plan: TravelPlan): Pick<TravelRecapDay, 'weather'> {
  const weather = plan.log?.[plan.log.length - 1]?.weather;
  return weather ? { weather } : {};
}

/** `etapes`, tenues à la scène en cours (`CascadeStep.sceneDeLEtape`) : le groupe qui la quitte ne les joue pas. #4115 ;
 *  MyEdO/game#6190 */
export const dansLaScene = (get: Get, etapes: BuiltCascadeStep[]): BuiltCascadeStep[] => {
  const sceneDeLEtape = get().scene?.id;
  return sceneDeLEtape === undefined ? etapes : etapes.map((e) => ({ ...e, sceneDeLEtape }));
};
