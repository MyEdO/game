/**
 * Les ÉTAPES de voyage qu'un jour ouvre ou clôt : la Météo de chacune, ses postes, son camp et sa fin, pour le groupe comme pour une compagnie
 * du tour. EDOC 08 l.9, l.50, l.90 ; DSLF 116 l.5 ; MyEdO/game#7127
 */
import { quitterLAbriDeLEtape } from '../engine/exposure';
import { garanti } from '../lib/garanti';
import { touchActors } from './combatOrParty';
import { etapeResumee, decalageMeteoDeLaRoute, saisonDeLaRoute } from './worldMap';
import { entamerLesVivresAssures } from '../engine/provisions';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { memoParIdentite } from '../lib/memoParIdentite';
import { collectionDuCatalogue, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableOuverte, type BandeOuverte } from '../engine/tables';
import type { CascadeStepMeta } from './pendings/etape';
import { weatherDie, weatherFromRoll, weatherCondition, weatherRef, type SaisonDeMeteo, type Weather } from '../engine/travelStages';
import {
  buildExposureSteps,
  buildStageSteps,
  etapeDeLEpreuve,
  dispenseParLePleinAir,
  epreuvesDeFaimDeLEtape,
  suffixeDEtape,
  campDu,
  campeAuSoir,
} from './travelPostes';
import { ouvrirLeCamp } from './campDuTrajet';
import { lireEnTable, type TableStepDef, type TableStepRow } from './cascade';
import { coutureStep, tableStep, tableStepDone, type TableSpec, pousseSi } from './rollSeam';
import { evenementDuTerrain } from './rencontresDeVoyage';
import { etapeDePlanification } from './planificationDuVoyage';
import { t } from '../i18n';
import { effectifDesVoyageurs, type VoyageursDuTrajet, decalageDeMeteoDesVoyageurs } from './compagnies';
import {
  dureeDuPlan,
  dureParSesEtapes,
  ecrireLEtatDEtape,
  etapeSuivanteAtteinte,
  finDEtapeAtteinte,
  metaDesVoyageurs,
  profilDuTrajet,
  trajetDEtape,
  voyageursDuMeta,
} from './voyageursDuTrajet';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDeDonnee } from '../engine/journal';
import type { TravelPlan } from './travelFlow';

/**
 * MÉTÉO D'ÉTAPE (#1426) — UNE table par SAISON, DÉRIVÉE de la donnée (`weather.json` : des
 * fourchettes PLATES `{min, max, weather}`, les DEUX bornes authorées), jamais réécrite à la main.
 * Les deux bornes viennent de la rangée : reconstruire la basse par POSITION donnerait deux vérités
 * sur un même jet — la rangée APPLIQUÉE (`step.table.result`) et la ligne AFFICHÉE (`weatherFromRoll`,
 * qui lit les `min` authorés) divergeraient dès qu'une borne est éditée au Codex.
 * La saison du profil de voyage de la route (`saisonDeLaRoute`), prise une fois à l'ouverture de l'Étape et portée par
 * son `meta`, choisit la TABLE, jamais un modificateur de dé (EDOC 08 l.50, l.92). Le `mod` de l'étape somme le
 * décalage de la région de la route quand ce profil l'admet (`decalageMeteoDeLaRoute`, EDOC 08 l.62-66) et celui d'un
 * événement (`TravelPlan.prochaineMeteo`, EDOC 08 l.230), borné à la table (`clamp: 'plage'`, MyEdO/game#5490) ; la
 * dernière rangée de chaque saison, ouverte en haut, lit le résultat au-delà de la dernière face (EDOC 08 l.230 ;
 * LDB 40 l.86 ; MDG 15 l.174).
 */
export const STAGE_WEATHER_KIND = 'etape-meteo';

/** Le décalage `mod` du jet de météo d'étape (EDOC 08 l.62-66, l.230), borné à la table (MyEdO/game#5490) ; rien sans décalage. */
export const decalageDeLaMeteo = (mod: number) => (mod === 0 ? {} : { mod, clamp: 'plage' as const });
const STAGE_WEATHER_STEP_ID = 'etape-meteo';
const ETAPE_FIN_KIND = 'etapeFinDEtape';
const ETAPE_CAMP_KIND = 'etapeCamp';
export const stageWeatherTableId = (season: SaisonDeMeteo['id']): string => `stage-weather-${season}`;

/** Les rangées de la table d'une saison : la fourchette AUTHORÉE de `weather.json`, ouverte par `tableOuverte`, l'id
 *  stable étant la météo. Aucune borne n'est recalculée — c'est ce que `weatherFromRoll` lit pour la ligne montrée. */
export const stageWeatherRows = (entries: readonly (BandeOuverte & { weather: { id: string } })[]): TableStepRow[] =>
  tableOuverte(entries).map((r) => ({ id: r.weather.id, min: r.min, max: r.max }));

/** Les tables de météo par saison — FAMILLE dérivée de `weather` du catalogue lu (#1692) : chaque catalogue a les
 *  siennes, donc une saison ajoutée au Codex a sa table et une saison retirée n'en a plus — pour TOUS les lecteurs, y
 *  compris une cascade reprise d'une sauvegarde, jamais seulement pour celui qui ouvre l'étape. */
const tablesDeMeteo = memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
  collectionDuCatalogue('weather', cat).map((saison) => [stageWeatherTableId(saison.id), {
    label: t('step.stageWeather'),
    die: weatherDie(saison.id, cat),
    rows: stageWeatherRows(saison.entries),
    lines: (die) => [weatherCondition(weatherFromRoll(die, saison.id, cat), cat).label],
  }]),
));

/** Le `meta` d'une étape de l'Étape de rang `etape` du trajet des `voyageurs`, un jour qui finit à `kmFin` km, au nombre
 *  d'Étapes de sa pose (`kmAuSoir`). */
const metaDeLEtape = (get: Get, voyageurs: VoyageursDuTrajet, etape: number, kmFin: number) =>
  ({ etape, kmFin, etapes: garanti(trajetDEtape(get(), voyageurs)?.etapes, 'etapes', 'Étapes du trajet'), ...metaDesVoyageurs(voyageurs) });

/** Les km parcourus au soir que porte l'étape `step` (`metaDeLEtape`), au rang d'Étape qu'ils valaient à sa pose quand le
 *  trajet dure ce que durent ses Étapes (`dureParSesEtapes`), leur nombre changé depuis. LSS 34 l.7 */
function kmAuSoir(get: Get, step: CascadeStep): number {
  const voyageurs = voyageursDuMeta(step.meta);
  const kmFin = Number(garanti(step.meta?.kmFin, step.id, 'km parcourus au soir'));
  if (!dureParSesEtapes(get(), voyageurs)) return kmFin;
  const trajet = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
  return Math.min(trajet.km, (kmFin * dureeDuPlan(trajet, Number(step.meta?.etapes))) / dureeDuPlan(trajet));
}

/** L'étape `spec` au tirage déjà tombé `prevue`, relu à sa table. */
export function etapeDuTempsPrevu(get: Get, spec: Omit<TableSpec, 'table'>, { roll, ...table }: NonNullable<TravelPlan['meteosPrevues']>[string]): BuiltCascadeStep | undefined {
  return tableStepDone({ ...spec, table }, lireEnTable(table, { roll, total: roll + (table.mod ?? 0) }, { get }), get().catalogue);
}

/** La Météo « au début de chaque étape » de rang `index` (EDOC 08 l.50) du trajet des `voyageurs`, un jour qui finit à
 *  `kmFin` km. Construite quand l'Étape s'ouvre, elle sert le `mod` du prochain jet qu'un événement des Étapes passées a
 *  posé (EDOC 08 l.230). Son applier ouvre l'Étape et insère ce que son temps commande. */
function etapeDeMeteo(get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep[] {
  const { catalogue, travelPlan, worldMap } = get();
  const { routeId } = garanti(trajetDEtape(get(), voyageurs), 'etape-meteo', 'trajet en cours');
  const saison = saisonDeLaRoute(get(), routeId, catalogue);
  const prevue = voyageurs === 'groupe' ? travelPlan?.meteosPrevues?.[index] : undefined;
  const steps: BuiltCascadeStep[] = [];
  const spec: Omit<TableSpec, 'table'> = {
    id: `${STAGE_WEATHER_STEP_ID}${suffixeDEtape(index)}`, kind: STAGE_WEATHER_KIND, worldOwner: true, icon: 'voyage/vague',
    label: t('step.stageWeather'),
    stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, catalogue),
    meta: { ...metaDeLEtape(get, voyageurs, index, kmFin), saison: saison.id },
  };
  pousseSi(steps, prevue ? etapeDuTempsPrevu(get, spec, prevue) : tableStep({
    ...spec, table: { tableId: stageWeatherTableId(saison.id), ...decalageDeLaMeteo(decalageMeteoDeLaRoute(worldMap, routeId, catalogue) + (travelPlan?.prochaineMeteo?.mod ?? 0) + decalageDeMeteoDesVoyageurs(get(), voyageurs)) },
  }));
  return steps;
}

/** Le Test au départ du trajet des `voyageurs` que porte son profil de voyage (`profilDuTrajet`, `etapeOrientation`), aucun
 *  sans. EDOC 08 l.27 */
function etapeDOrientation(get: Get, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  const { routeId, contourne } = garanti(trajetDEtape(get(), voyageurs), 'etapeOrientation', 'trajet en cours');
  return profilDuTrajet(worldMap, routeId, contourne, catalogue).orientation
    ? [coutureStep({ id: 'etape-orientation', kind: 'etapeOrientation', icon: 'voyage/boussole', label: t('step.stageOrientation'), meta: metaDesVoyageurs(voyageurs) })]
    : [];
}

/** La fin de l'Étape de rang `index` du trajet des `voyageurs` (`etapeFinDEtape`), un jour qui finit à `kmFin` km : son
 *  applier insère les jets d'Exposition, puis l'ouverture de l'Étape suivante si le jour l'atteint. EDOC 08 l.90 */
const etapeDeFinDEtape = (get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep =>
  coutureStep({ id: `stage-fin${suffixeDEtape(index)}`, kind: ETAPE_FIN_KIND, icon: 'repos/froid', label: t('step.stageFin'), meta: metaDeLEtape(get, voyageurs, index, kmFin) });

/** Le camp du soir de l'Étape en cours des `voyageurs` (`ouvrirLeCamp`), sa fin derrière lui : celui d'une compagnie du tour suit les
 *  postes de l'Étape `meta`, celui du groupe finit sa journée. DSLF 116 l.5 */
export const etapeDuCampDuSoir = (voyageurs: VoyageursDuTrajet, meta: CascadeStepMeta = {}): BuiltCascadeStep =>
  coutureStep({ id: `etape-camp${suffixeDEtape(meta.etape as number | undefined)}`, kind: ETAPE_CAMP_KIND, icon: 'repos/campement', label: t('step.campDuSoir'), meta: { ...meta, ...metaDesVoyageurs(voyageurs) } });

/** Les km que le groupe aura parcourus au soir, sa chaîne de Conduite comprise. EDOC 07 l.229 */
function kmDuGroupeAuSoir(get: Get): number {
  const plan = garanti(get().travelPlan, 'etapeCamp', 'trajet en cours');
  return Math.min(plan.km, plan.kmDone + (plan.land?.forcedPaceResult?.km ?? 0));
}

/**
 * La première Étape EDOC que le trajet des `voyageurs`, `kmFin` km parcourus, ouvre ou clôt (EDOC 08 l.9) : au départ, le
 * Test qui change le nombre d'Étapes (l.27) puis la Météo de la première (l.50), sinon la fin de l'Étape en cours si la
 * suivante s'ouvre ou si l'arrivée la clôt (l.90). La suite se chaîne pas à pas, chaque ouverture construite quand on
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
  if (ouvertes === 0) return [...etapeDOrientation(get, voyageurs), ...etapeDePlanification(get, voyageurs), ...etapeDeMeteo(get, voyageurs, 0, kmFin)];
  return finDEtapeAtteinte(plan, ouvertes - 1, kmFin) ? [etapeDeFinDEtape(get, voyageurs, ouvertes - 1, kmFin)] : [];
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [STAGE_WEATHER_KIND, ETAPE_CAMP_KIND, ETAPE_FIN_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [STAGE_WEATHER_KIND]: (get, set, step) => {
      const tiree = step.table?.result;
      if (!tiree) return {};
      const index = Number(step.meta?.etape);
      const kmFin = kmAuSoir(get, step);
      const w = tiree.id as Weather;
      const season = garanti(step.meta?.saison, step.id, 'saison d’Étape');
      const voyageurs = voyageursDuMeta(step.meta);
      // La Météo tirée ouvre son Étape et sert le `mod` du prochain jet.
      ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, etapesOuvertes: index + 1 }));
      const plan = get().travelPlan;
      if (plan?.prochaineMeteo) {
        const { prochaineMeteo: _servie, ...reste } = plan;
        set({ travelPlan: reste });
      }
      // CONTEXTE DU JOUR : il vit dans l'état (`plan.recap.days[dernier]`, poussé avant le build) — une
      // fenêtre de pose peut s'intercaler entre le dé et la suite, donc la pile ne peut pas le porter.
      const jours = get().travelPlan?.recap?.days ?? [];
      const recapDay = jours.length ? jours[jours.length - 1] : undefined;
      if (recapDay) recapDay.weather = { id: w, roll: tiree.roll };
      // Les étapes qui DÉPENDENT du temps qu'il fait : elles n'existaient pas avant que le dé tombe. #3534 ; #5790
      const { evenementDu } = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      if (evenementDu) ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, evenementDu: undefined }));
      const postes = buildStageSteps(get, set, voyageurs, w, season, index);
      const stage = garanti(trajetDEtape(get(), voyageurs)?.stage, step.id, 'Étape ouverte');
      const { bande, applique } = buildExposureSteps(get(), voyageurs, stage, 'ouverture');
      const trajet = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      return {
        applique: [entreeDeDonnee(weatherRef(w)), ...applique],
        insert: [
          ...etapeDeLEpreuve(get(), voyageurs, w, index), ...bande, ...postes, ...(evenementDu ? evenementDuTerrain(get, voyageurs, `etape-evenement-du${suffixeDEtape(index)}`) : []),
          ...(campeAuSoir(get(), trajet) ? (voyageurs === 'groupe' ? [] : [etapeDuCampDuSoir(voyageurs, metaDeLEtape(get, voyageurs, index, kmFin))])
            : trajet.etapesDeMarche !== undefined || finDEtapeAtteinte(trajet, index, kmFin) ? [etapeDeFinDEtape(get, voyageurs, index, kmFin)] : []),
        ],
      };
    },
    /** Rien quand l'Étape a déjà campé, ni sous une interruption : la reprise y revient (`runTravelDays`). DSLF 116 l.5 */
    [ETAPE_CAMP_KIND]: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      if (!campDu(get(), voyageurs) || (voyageurs === 'groupe' && get().travelPlan?.interrupted)) return {};
      const { index } = garanti(trajetDEtape(get(), voyageurs)?.stage, step.id, 'Étape en cours');
      const kmFin = voyageurs === 'groupe' ? kmDuGroupeAuSoir(get) : kmAuSoir(get, step);
      const fin = etapeDeFinDEtape(get, voyageurs, index, kmFin);
      return { insert: [...ouvrirLeCamp(get, set, voyageurs), { ...fin, meta: { ...fin.meta, auSoir: true } }] };
    },
    /** EDOC 08 l.9, l.90, l.141 ; Lustria 83 l.72 */
    [ETAPE_FIN_KIND]: (get, set, step) => {
      const voyageurs = voyageursDuMeta(step.meta);
      const plan = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
      const stage = garanti(plan.stage, step.id, 'Étape terrestre en cours');
      const kmFin = kmAuSoir(get, step);
      // DSLF 118 l.46-49
      if (plan.etapesDeMarche !== undefined && !finDEtapeAtteinte(plan, stage.index, kmFin)) return {};
      const { bande, applique } = dispenseParLePleinAir(stage) ? { bande: [], applique: [] } : buildExposureSteps(get(), voyageurs, stage, 'fin');
      const { worldMap, catalogue } = get();
      const effectif = effectifDesVoyageurs(get(), voyageurs);
      for (const h of effectif) quitterLAbriDeLEtape(h);
      if (etapeResumee(worldMap, plan.routeId, catalogue)) entamerLesVivresAssures(effectif, applique, catalogue);
      ecrireLEtatDEtape(set, voyageurs, (e) => ({ ...e, stage: { ...stage, close: true } }));
      set(touchActors(get()));
      return { applique, insert: [
        ...bande,
        ...epreuvesDeFaimDeLEtape(get, voyageurs),
        ...(etapeSuivanteAtteinte(plan, stage.index, kmFin) ? [
          ...etapeDeMeteo(get, voyageurs, stage.index + 1, kmFin),
          ...(step.meta?.auSoir && voyageurs === 'groupe' ? [etapeDuCampDuSoir('groupe', { etape: stage.index + 1 })] : []),
        ] : []),
      ] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDeMeteo],
} satisfies FragmentDeTables;
