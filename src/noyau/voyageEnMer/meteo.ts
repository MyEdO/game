import type { IdDeLieu } from '../../lib/idDeLieu';
import { occupantsDuNavire } from '../carriers';
import { decalageDeMeteoDesVoyageurs } from '../compagnies';
import { placeById, merChaudeSurLaRoute } from '../worldMap';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { currentSeason } from '../../engine/travelStages';
import { meteoDeMer, seaWeatherLabel, directionOpposee, VENT_DOMINANT, windForces, axesImposes } from '../../engine/seaWeather';
import type { SeaWeather, WindDirection } from '../../engine/seaWeather';
import { deDuChangementDeCap, rangeesDuChangementDeCap, zoneDeLaTraversee } from '../../engine/seaNavigation';
import {
  evenementsDeBord,
  deDesEvenementsDeBord,
  evenementsDePort,
  deDesEvenementsDePort,
  paliersDeVoyageRapide,
  deDuVoyageRapide,
} from '../../engine/seaVoyage';
import { meteosDuJourDeMer } from '../meteoDuLieu';
import { faitDuDeplacement } from '../../engine/faitsDeJauge';
import { decompterLeFacteur, dejaCompte, etatDeLaJauge, jaugesDuPorteur } from '../../engine/jauges';
import type { FacteurDeJauge, Jauge } from '../../engine/jauges';
import { ccDuTesteur, conditionCtxDe } from '../bourseFlow';
import { evalCondition } from '../../engine/flowCore';
import type { EffectOp } from '../../engine/flowCore';
import type { DemandeDe } from '../../engine/faitsDOp';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import { tableStep } from '../etapesATable';
import { pousseSi } from '../bandes';
import { dieStep } from '../etapesSansTest';
import type { BuiltCascadeStep } from '../stepBrand';
import { etapeDuVentVariable, forceDuJour } from '../ventVariable';
import type { TableStepDef } from '../cascade';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { appliquerAuNavire, navireVise } from '../navireOps';
import {
  METEO_EN_MER,
  METEO_QUI_EMPIRE,
  DIRECTION_DU_VENT,
  FACTEUR_DU_BORD,
  SEA_BOARD_EVENT_TABLE,
  EVENEMENT_DE_PORT,
  PALIER_RAPIDE,
  CHANGEMENT_DE_CAP,
} from './tirages';
import { noteSeaLine } from './journal';

/** Journée de PURE ROUTINE, seule résolue d'un bloc sous ordres (`jouerLaJournee` commandée) : ni crise, ni
 *  infestation. #275 */
export function seaDayAllRoutine(get: Get): boolean {
  const sea = get().travelPlan!.sea!;
  return !sea.crisis && !get().vessel?.infestation;
}

/** Les axes de la météo du jour, un dé chacun, et ceux qu'une mer chaude décale. MDG 63 l.5-23 */
const AXES_DE_LA_METEO = ['precipitations', 'temperature', 'visibilite', 'vent'] as const satisfies readonly (keyof SeaWeather)[];
const AXES_D_UNE_MER_CHAUDE: ReadonlySet<keyof SeaWeather> = new Set(['temperature', 'visibilite']);
const tableDeLAxe = (axe: keyof SeaWeather) => `${METEO_EN_MER}-${axe}`;

/** Les étapes de l'aube : un dé par axe qu'aucune météo imposée ne fixe, la mise à jour de la force du vent dès le deuxième
 *  jour, le dé de chaque météo qui peut empirer, puis la direction du vent, qui ouvre la journée.
 *  MDG 63 l.5-23, l.89-108 ; MDG 79 l.73, l.76, l.78, l.86, l.90, l.167, l.175 */
export function etapesDeLaMeteo(get: Get): BuiltCascadeStep[] {
  const { travelPlan, gameTime, catalogue, worldMap } = get();
  const plan = garanti(travelPlan, METEO_EN_MER, 'traversée en cours');
  const imposees = meteosDuJourDeMer(get());
  const { seasonMod, warmSeaMod, windTickThreshold, windTicksPerDay } = meteoDeMer(catalogue);
  const saison = seasonMod.saisons[currentSeason(gameTime, catalogue)];
  const merChaude = merChaudeSurLaRoute(worldMap, plan.routeId) ? warmSeaMod : 0;
  const duBord = decalageDeMeteoDesVoyageurs(get(), 'groupe');
  const stake = stakeRef('voyage', METEO_EN_MER, undefined, catalogue);
  const commun = { worldOwner: true, icon: 'voyage/vague' } as const;
  const steps: BuiltCascadeStep[] = [];
  for (const axe of AXES_DE_LA_METEO) {
    if (imposees.some((v) => v.meteo?.[axe])) continue;
    if (axe === 'vent' && plan.sea?.weather) { steps.push(etapeDuVentVariable(windTickThreshold, windTicksPerDay)); continue; }
    pousseSi(steps, tableStep({
      ...commun, id: tableDeLAxe(axe), kind: METEO_EN_MER, label: t(`step.seaWeather.${axe}`), stake,
      table: { tableId: tableDeLAxe(axe), mod: saison + duBord + (AXES_D_UNE_MER_CHAUDE.has(axe) ? merChaude : 0), clamp: 'plage' },
    }));
  }
  imposees.forEach(({ aggravation }, rang) => aggravation && pousseSi(steps, dieStep({
    ...commun, id: `${METEO_QUI_EMPIRE}-${rang}`, kind: METEO_QUI_EMPIRE, label: t('step.seaWeatherWorsens', { seuil: aggravation.seuil }),
    spec: { ...aggravation.de.dice }, stake, meta: { rang },
  })));
  pousseSi(steps, tableStep({ ...commun, id: DIRECTION_DU_VENT, kind: DIRECTION_DU_VENT, icon: 'voyage/boussole', label: t('step.windDirection'), stake, table: { tableId: DIRECTION_DU_VENT } }));
  return steps;
}

/** La météo que les dés de l'aube `steps` et les météos imposées au navire donnent à la journée. */
export function meteoTiree(get: Get, steps: readonly CascadeStep[]): { weather: SeaWeather; windFrom: WindDirection } {
  const { travelPlan, catalogue } = get();
  const { table, roseDesVents } = meteoDeMer(catalogue);
  const imposees = meteosDuJourDeMer(get());
  const de = (tableId: string) => steps.find((s) => s.table?.tableId === tableId)?.table?.result?.die;
  const rangee = (axe: keyof SeaWeather) => {
    const die = de(tableDeLAxe(axe));
    return die === undefined ? undefined : findTableEntry(table.entries, die);
  };
  const veille = travelPlan?.sea?.weather?.vent;
  const axes: Partial<SeaWeather> = {
    precipitations: rangee('precipitations')?.precipitations.id, temperature: rangee('temperature')?.temperature.id, visibilite: rangee('visibilite')?.visibilite.id,
    vent: rangee('vent')?.vent.id ?? (veille && !imposees.some((v) => v.meteo?.vent) ? forceDuJour(windForces(catalogue), veille, steps) : undefined),
  };
  imposees.forEach(({ meteo, aggravation }, rang) => {
    if (meteo) Object.assign(axes, axesImposes(meteo));
    const empire = steps.find((s) => s.kind === METEO_QUI_EMPIRE && s.meta?.rang === rang)?.de?.result?.total ?? 0;
    if (aggravation && empire >= aggravation.seuil) Object.assign(axes, axesImposes(aggravation.meteo));
  });
  const { direction } = findTableEntry(roseDesVents.entries, garanti(de(DIRECTION_DU_VENT), DIRECTION_DU_VENT, 'direction du vent tirée'));
  return {
    weather: {
      precipitations: garanti(axes.precipitations, 'precipitations', 'Précipitations du jour'), temperature: garanti(axes.temperature, 'temperature', 'Température du jour'),
      visibilite: garanti(axes.visibilite, 'visibilite', 'Visibilité du jour'), vent: garanti(axes.vent, 'vent', 'force du vent du jour'),
    },
    windFrom: direction !== 'dominant' ? direction : imposees.some((v) => v.ventInverse) ? directionOpposee(VENT_DOMINANT) : VENT_DOMINANT,
  };
}

/** La feuille qui compte le facteur `facteur` de la jauge `jauge` au navire, et sa base. */
export const feuilleDuFacteur = (jauge: Jauge['id'], facteur: string): EffectOp => ({ type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: jauge }, facteur: { id: facteur } }] });
export const baseDuFacteur = (get: Get, f: FacteurDeJauge): Parameters<typeof appliquerAuNavire>[3] => ({ idNeuf: get().forgerUnId, auteurId: null, label: dataLabel(f.label) });

/** Combien d'occupants du navire de campagne (`occupantsDuNavire`) remplissent `quand`, chacun jugé seul. SWC 03 l.410 ; HEPG 46 l.83 */
function occupantsQui(get: Get, quand: NonNullable<FacteurDeJauge['aBord']>['when']): number {
  const { catalogue: cat } = get();
  const cc = conditionCtxDe(get());
  return occupantsDuNavire(get(), cat).filter((c) => {
    const sien = ccDuTesteur(cc, c, cat);
    return evalCondition(quand, { ...sien, caster: sien.target }, cat);
  }).length;
}

/** Règle les facteurs des jauges du navire sur ses occupants : compte celui qu'ils remplissent, retire celui qu'ils ne
 *  remplissent plus ; rend le premier dé qu'un compte attend, à la porte. SWC 03 l.410 ; HEPG 46 l.83 */
export function reglerLesFacteursDuBord(get: Get, set: Set): BuiltCascadeStep | undefined {
  const { catalogue: cat } = get();
  for (const jauge of jaugesDuPorteur('navire', cat)) for (const f of jauge.facteurs) {
    const { vessel } = get();
    if (!f.aBord || !vessel) continue;
    const avant = etatDeLaJauge(vessel.jauges, jauge);
    const compte = dejaCompte(avant, jauge, f.id);
    if (compte === occupantsQui(get, f.aBord.when) >= f.aBord.min) continue;
    if (compte) {
      const { etat, delta } = decompterLeFacteur(avant, jauge, f);
      set({ vessel: { ...vessel, jauges: { ...vessel.jauges, [jauge.id]: etat } } });
      const visee = navireVise(get());
      if (visee) noteSeaLine(get, set, faitDuDeplacement(visee.coque, jauge, delta, avant.score, etat.score, { facteur: { id: f.id, nom: f.label } }));
      continue;
    }
    const attendus: DemandeDe[] = [];
    appliquerAuNavire(get, set, feuilleDuFacteur(jauge.id, f.id), baseDuFacteur(get, f), { des: new Map(), ouvrir: (demande) => { attendus.push(demande); } });
    if (!attendus.length) continue;
    const [{ cle, spec }] = attendus;
    return dieStep({
      id: `${FACTEUR_DU_BORD}-${f.id}`, kind: FACTEUR_DU_BORD, worldOwner: true, icon: 'voyage/ancre', label: dataLabel(f.label), spec,
      meta: { jaugeRecalculee: jauge.id, facteurDeJauge: f.id, opsDeCle: cle },
    });
  }
  return undefined;
}

/** La zone de mer que passe une traversée de `milles` entre deux lieux, au port de chacun. SWC 02 l.37-43 */
export function zoneDuTrajet(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, depart: IdDeLieu, arrivee: IdDeLieu, milles: number) {
  const { worldMap } = get();
  const port = (lieu: IdDeLieu) => (worldMap ? placeById(worldMap, lieu)?.port?.navalPort?.id : undefined);
  return zoneDeLaTraversee(port(depart), port(arrivee), milles, catalogueDu(get()));
}

/** Les tables du voyage en mer. MDG 64 l.20-27 ; MDG 78 l.30-37, MDG 79 l.11, l.50, l.52-181 */
export const tablesDuVoyageEnMer = memoParIdentite((cat: Catalogue) => {
  const tables = new Map<string, TableStepDef>();
  if (cat['sea-events.json']) {
    const bord = evenementsDeBord(cat);
    tables.set(SEA_BOARD_EVENT_TABLE, {
      label: t('step.seaBoardEvent'),
      die: deDesEvenementsDeBord(cat),
      rows: bord.map(({ id, min, max }) => ({ id, min, max })),
      lines: (die) => [t('sv.boardEventLine', { label: findTableEntry(bord, die).label })],
    });
    const port = evenementsDePort(cat);
    tables.set(EVENEMENT_DE_PORT, {
      label: t('step.seaPortEvent'),
      die: deDesEvenementsDePort(cat),
      rows: port.map(({ id, min, max }) => ({ id, min, max })),
      lines: (die) => [dataLabel(findTableEntry(port, die).label)],
    });
    const rapide = paliersDeVoyageRapide(cat);
    tables.set(PALIER_RAPIDE, {
      label: t('step.seaFastPalier'),
      die: deDuVoyageRapide(cat),
      rows: rapide.map(({ id, min, max }) => ({ id, min, max })),
      lines: (die) => [dataLabel(findTableEntry(rapide, die).label)],
    });
  }
  if (cat['sea-weather.json']) {
    const { table, roseDesVents } = meteoDeMer(cat);
    for (const axe of AXES_DE_LA_METEO) {
      tables.set(tableDeLAxe(axe), {
        label: t(`step.seaWeather.${axe}`),
        die: deDeLaTableTiree(table),
        rows: table.entries.map(({ min, max }) => ({ id: String(min), min, max })),
        lines: (die) => [dataLabel(seaWeatherLabel({ [axe]: findTableEntry(table.entries, die)[axe].id }, cat))],
      });
    }
    tables.set(DIRECTION_DU_VENT, {
      label: t('step.windDirection'),
      die: deDeLaTableTiree(roseDesVents),
      rows: roseDesVents.entries.map(({ min, max }) => ({ id: String(min), min, max })),
      lines: (die) => [t(`sv.vent.${findTableEntry(roseDesVents.entries, die).direction}`)],
    });
  }
  if (cat['sea-navigation.json']) {
    const cap = rangeesDuChangementDeCap(cat);
    tables.set(CHANGEMENT_DE_CAP, {
      label: t('step.seaCourseChange'),
      die: deDuChangementDeCap(cat),
      rows: cap.map(({ min, max }) => ({ id: String(min), min, max })),
      lines: (die) => [dataLabel(findTableEntry(cap, die).desc)],
    });
  }
  return tables;
});
