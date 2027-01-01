/**
 * Les ÉTAPES de voyage qu'un jour ouvre ou clôt : la Météo de chacune, ses postes, son camp et sa fin, pour le groupe comme pour une compagnie
 * du tour. EDOC 048 l.9, EDOC 052 l.5, l.41 ; DSLF 116 l.5 ; MyEdO/game#7127
 */
import type { TravelPlan } from './devisDeTrajet';
import { pousseSi } from './bandes';
import { tableStep, tableStepDone, type TableSpec } from './etapesATable';
import { coutureStep } from './etapesSansTest';
import { lireEnTable } from './tableDEtape';
import { quitterLAbriDeLEtape } from '../engine/exposure';
import { garanti } from '../lib/garanti';
import { touchActors } from './combatOrParty';
import { etapeResumee } from './worldMap';
import { saisonDeLaRoute } from './meteoDeLaRoute';
import { jetDuCiel, tablesDuCiel } from './tirageDuCiel';
import { refDuDegre } from '../engine/ciel';
import { entamerLesVivresAssures } from '../engine/provisions';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { type Weather } from '../engine/travelStages';
import {
  buildExposureSteps,
  buildStageSteps,
  etapeDeLEpreuve,
  dispenseParLePleinAir,
  epreuvesDeFaimDeLEtape,
  campDu,
  campeAuSoir,
} from './travelPostes';
import { suffixeDEtape } from './etapesDuTrajet';
import { ouvrirLeCamp } from './campDuTrajet';
import { evenementDuTerrain } from './rencontresDeVoyage';
import { etapeDePlanification } from './planificationDuVoyage';
import { t } from '../i18n';
import { effectifDesVoyageurs, type VoyageursDuTrajet } from './compagnies';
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

export const STAGE_WEATHER_KIND = 'etape-meteo';

const STAGE_WEATHER_STEP_ID = 'etape-meteo';
const ETAPE_FIN_KIND = 'etapeFinDEtape';
const ETAPE_CAMP_KIND = 'etapeCamp';

/** Le `meta` d'une étape de l'Étape de rang `etape` du trajet des `voyageurs`, un jour qui finit à `kmFin` km, au nombre
 *  d'Étapes de sa pose (`kmAuSoir`). */
const metaDeLEtape = (get: Get, voyageurs: VoyageursDuTrajet, etape: number, kmFin: number) =>
  ({ etape, kmFin, etapes: garanti(trajetDEtape(get(), voyageurs)?.etapes, 'etapes', 'Étapes du trajet'), ...metaDesVoyageurs(voyageurs) });

/** Les km parcourus au soir que porte l'étape `step` (`metaDeLEtape`), au rang d'Étape qu'ils valaient à sa pose quand le
 *  trajet dure ce que durent ses Étapes (`dureParSesEtapes`), leur nombre changé depuis. LSS 34 l.7 */
function kmAuSoir(get: Get, step: CascadeStep): number {
  const voyageurs = voyageursDuMeta(step.meta);
  const kmFin = garanti(step.meta?.kmFin, step.id, 'km parcourus au soir');
  if (!dureParSesEtapes(get(), voyageurs)) return kmFin;
  const trajet = garanti(trajetDEtape(get(), voyageurs), step.id, 'trajet en cours');
  return Math.min(trajet.km, (kmFin * dureeDuPlan(trajet, garanti(step.meta?.etapes, step.id, 'Étapes à la pose'))) / dureeDuPlan(trajet));
}

/** L'étape `spec` au tirage déjà tombé `prevue`, relu à sa table. */
export function etapeDuTempsPrevu(get: Get, spec: Omit<TableSpec, 'table'>, { roll, ...table }: NonNullable<TravelPlan['meteosPrevues']>[string]): BuiltCascadeStep | undefined {
  return tableStepDone({ ...spec, table }, lireEnTable(table, { roll, total: roll + (table.mod ?? 0) }, { get }), get().catalogue);
}

/** La Météo « au début de chaque étape » de rang `index` (EDOC 052 l.5) du trajet des `voyageurs`, un jour qui finit à
 *  `kmFin` km. Construite quand l'Étape s'ouvre, elle sert le `mod` du prochain jet qu'un événement des Étapes passées a
 *  posé (EDOC 054 l.51). Son applier ouvre l'Étape et insère ce que son temps commande. */
function etapeDeMeteo(get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep[] {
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

/** Le Test au départ du trajet des `voyageurs` que porte son profil de voyage (`profilDuTrajet`, `etapeOrientation`), aucun
 *  sans. EDOC 050 l.9 */
function etapeDOrientation(get: Get, voyageurs: VoyageursDuTrajet): BuiltCascadeStep[] {
  const { catalogue, worldMap } = get();
  const { routeId, contourne } = garanti(trajetDEtape(get(), voyageurs), 'etapeOrientation', 'trajet en cours');
  return profilDuTrajet(worldMap, routeId, contourne, catalogue).orientation
    ? [coutureStep({ id: 'etape-orientation', kind: 'etapeOrientation', icon: 'voyage/boussole', label: t('step.stageOrientation'), meta: metaDesVoyageurs(voyageurs) })]
    : [];
}

/** La fin de l'Étape de rang `index` du trajet des `voyageurs` (`etapeFinDEtape`), un jour qui finit à `kmFin` km : son
 *  applier insère les jets d'Exposition, puis l'ouverture de l'Étape suivante si le jour l'atteint. EDOC 052 l.41 */
const etapeDeFinDEtape = (get: Get, voyageurs: VoyageursDuTrajet, index: number, kmFin: number): BuiltCascadeStep =>
  coutureStep({ id: `stage-fin${suffixeDEtape(index)}`, kind: ETAPE_FIN_KIND, icon: 'repos/froid', label: t('step.stageFin'), meta: metaDeLEtape(get, voyageurs, index, kmFin) });

/** Le camp du soir de l'Étape en cours des `voyageurs` (`ouvrirLeCamp`), sa fin derrière lui : celui d'une compagnie du tour suit les
 *  postes de l'Étape `meta`, celui du groupe finit sa journée. DSLF 116 l.5 */
export const etapeDuCampDuSoir = (voyageurs: VoyageursDuTrajet, meta: Omit<CascadeStepMeta, 'etape'> & { etape?: number } = {}): BuiltCascadeStep =>
  coutureStep({ id: `etape-camp${suffixeDEtape(meta.etape)}`, kind: ETAPE_CAMP_KIND, icon: 'repos/campement', label: t('step.campDuSoir'), meta: { ...meta, ...metaDesVoyageurs(voyageurs) } });

/** Les km que le groupe aura parcourus au soir, sa chaîne de Conduite comprise. EDOC 044 l.48 */
function kmDuGroupeAuSoir(get: Get): number {
  const plan = garanti(get().travelPlan, 'etapeCamp', 'trajet en cours');
  return Math.min(plan.km, plan.kmDone + (plan.land?.forcedPaceResult?.km ?? 0));
}

/**
 * La première Étape EDOC que le trajet des `voyageurs`, `kmFin` km parcourus, ouvre ou clôt (EDOC 048 l.9) : au départ, le
 * Test qui change le nombre d'Étapes (EDOC 050 l.9) puis la Météo de la première (EDOC 052 l.5), sinon la fin de l'Étape en cours si la
 * suivante s'ouvre ou si l'arrivée la clôt (EDOC 052 l.41). La suite se chaîne pas à pas, chaque ouverture construite quand on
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
        applique: [entreeDeDonnee(refDuDegre('temps', w)), ...applique],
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
    /** EDOC 048 l.9, EDOC 052 l.41, EDOC 053 l.15 ; Lustria 83 l.72 */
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
      set(touchActors(get(), effectif.map((h) => h.id)));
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
  famillesTirables: [tablesDuCiel],
} satisfies FragmentDeTables;
