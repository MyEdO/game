/**
 * La MÉTÉO PRÉVUE : le temps des Étapes à venir, tombé d'avance pour qui l'a cherché. ISS 12 l.33-35 ; EDOC 08 l.50
 */
import { garanti } from '../lib/garanti';
import { porteurParId } from './monde/combatants';
import { decalageMeteoDeLaRoute, saisonDeLaRoute } from './worldMap';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { MINUTES_PER_DAY } from '../engine/clock';
import { suffixeDEtape } from './travelPostes';
import { tableStep, jouerLaSequence, type TableSpec, pousseSi } from './rollSeam';
import { t } from '../i18n';
import { decalageDeMeteoDesVoyageurs } from './compagnies';
import { seuilDEtape } from './voyageursDuTrajet';
import type { BuiltCascadeStep } from './stepBrand';
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { STAGE_WEATHER_KIND, decalageDeLaMeteo, stageWeatherTableId, etapeDuTempsPrevu } from './etapesDuJour';
import { vitesseDuTrajet } from './travelFlow';

const METEO_PREVUE_KIND = 'meteoPrevue';

/** Fait tomber d'avance, pour `lanceur`, la Météo des Étapes à venir du trajet terrestre du groupe qui s'ouvrent dans les `jours`
 *  jours, sans passer la saison en cours ; `false` : aucune à prévoir. ISS 12 l.33-35 ; EDOC 08 l.50 */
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
      id: `${METEO_PREVUE_KIND}${suffixeDEtape(index)}`, kind: METEO_PREVUE_KIND, actorId: lanceur.id, icon: 'voyage/vague', label: t('step.stageWeather'),
      stake: stakeRef('voyage', STAGE_WEATHER_KIND, undefined, s.catalogue), meta: { etape: index, rang },
    };
    pousseSi(steps, prevue ? etapeDuTempsPrevu(get, spec, prevue) : tableStep({
      ...spec, table: { tableId: stageWeatherTableId(saison.id), ...decalageDeLaMeteo(decalageMeteoDeLaRoute(s.worldMap, plan.routeId, s.catalogue) + (rang === 1 ? plan.prochaineMeteo?.mod ?? 0 : 0) + decalageDeMeteoDesVoyageurs(s, 'groupe')) },
    }));
  }
  if (!steps.length) return false;
  jouerLaSequence(get, set, { title: t('step.stageWeather'), icon: 'voyage/vague', purpose: 'test', steps });
  return true;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [METEO_PREVUE_KIND] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [METEO_PREVUE_KIND]: (get, set, step) => {
      const table = step.table, tiree = table?.result, plan = get().travelPlan;
      if (!table || !tiree || !plan) return {};
      const { tableId, mod, clamp } = table;
      set({ travelPlan: { ...plan, meteosPrevues: { ...plan.meteosPrevues, [String(step.meta?.etape)]: { tableId, ...(mod === undefined ? {} : { mod }), ...(clamp === 'plage' ? { clamp } : {}), roll: tiree.roll } } } });
      const lanceur = porteurParId(get(), garanti(step.actorId, step.id, 'lanceur'));
      return { applique: [{ sorte: 'revelation', revele: { quoi: 'meteo', etape: Number(step.meta?.rang), temps: tiree.id }, ...(lanceur?.camp === 'groupe' ? { auSiegeDe: lanceur.id } : { auMJ: true as const }) }] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
