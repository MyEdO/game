import type { Id } from '../data/schemas/grammaire/ref';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import type { MeteoImposeeDuNavire } from '../engine/seaVoyage';
import type { CielDeMer } from '../engine/ciel';
import { currentSeason, type Season } from '../engine/travelStages';
import { garanti } from '../lib/garanti';
import { MINUTES_PER_DAY } from '../engine/clock';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { carteDeMer } from './carteDeMer.testkit';
import { avecLaPosition } from './compagnies';
import { buildRiverPlan } from './etatDeLaDescente';
import { continueRiverDayAfterExposure } from './perilsDuFleuve';
import { runRiverDays } from './riverVoyageFlow';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { continueSeaDayAfterExhaustion, runSeaDay, startFastVoyage } from './voyageEnMer/journee';
import type { WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const unJourDe = (saison: Season): number => garanti(
  Array.from({ length: 400 }, (_, jour) => jour * MINUTES_PER_DAY + 8 * 60).find((m) => currentSeason(m, get().catalogue) === saison), saison, 'jour de la saison');

/** Un navire de campagne, son barreur et sa route, à l'aube d'un jour de `saison`. */
function aQuai(saison: Season = 'ete', carte: WorldMap = carteDeMer): void {
  banc.abandonner();
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3).map((h, i) => (i ? h : {
      ...h, skills: [...h.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }, { id: 'voile', spec: 'chaland', characteristic: 'agilite' as const, advances: 10 }],
    })),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null, pendingRest: null,
    pendingCascade: null, suspendedCascades: [], gameTime: unJourDe(saison), lastUpkeepDay: 0, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }], daysToEvent: 5 },
  });
}

/** Joue l'aube aux faces `faces`, sans un dé de trop : les dés ouverts à la porte. */
function aube(jouer: typeof runSeaDay, faces: number[]) {
  const des = vi.spyOn(battleRng(), 'int').mockImplementation(desEnSuite(faces).int);
  try {
    jouer(get, set);
    expect(des, 'aucun dé hors de la porte').toHaveBeenCalledTimes(faces.length);
  } finally {
    des.mockRestore();
  }
  return get().pendingCascade!.participants.flatMap((e) => (e.table?.result ? [[e.table.tableId, e.table.result.die]] : e.de?.result ? [[e.kind, e.de.result.total]] : []));
}

/** Prend la mer à l'aube d'un jour neuf, sous les météos `imposees`. */
function enMer(faces: number[], { saison, carte, imposees }: { saison?: Season; carte?: WorldMap; imposees?: Omit<MeteoImposeeDuNavire, 'label' | 'jusqua'>[] } = {}) {
  aQuai(saison, carte);
  if (imposees) set({ vessel: { ...get().vessel!, meteosImposees: imposees.map((m) => ({ label: 'Météo imposée', jusqua: get().gameTime + MINUTES_PER_DAY, ...m })) } });
  set({ travelPlan: buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0]) });
  expect(get().travelPlan!.sea!.weather, 'aucune météo avant la première aube').toBeUndefined();
  const des = aube(runSeaDay, faces);
  const { weather, windFrom, meteoDue } = get().travelPlan!.sea!;
  return { des, weather, windFrom, meteoDue };
}

/** Le lendemain d'un jour de mer au vent `veille`. */
function lendemain(veille: Id<'forceDeVent'>, faces: number[], imposees?: MeteoImposeeDuNavire[]) {
  enMer([1, 1, 1, 3, 1]);
  const { travelPlan } = get();
  set({ pendingCascade: null, vessel: { ...get().vessel!, daysToEvent: 5, meteosImposees: imposees }, travelPlan: { ...travelPlan!, sea: { ...travelPlan!.sea!, meteoDue: true, weather: { ...travelPlan!.sea!.weather!, vent: veille } } } });
  const des = aube(runSeaDay, faces);
  return { des, vent: get().travelPlan!.sea!.weather!.vent };
}

const METEO = ['ciel-precipitations-mer-des-griffes', 'ciel-temperature-mer-des-griffes', 'ciel-visibilite-mer-des-griffes', 'ciel-vent-mer-des-griffes', 'mer-vent-direction'];
const temps = (precipitations: CielDeMer['precipitations'], temperature: CielDeMer['temperature'], visibilite: CielDeMer['visibilite'], vent: CielDeMer['vent']): CielDeMer => ({ precipitations, temperature, visibilite, vent });

describe('la météo du jour en mer se tire à l’aube, un dé par aspect (MDG 63 l.5-23, l.89-96)', () => {
  it.each<[Season, number[], CielDeMer, string]>([
    ['ete', [1, 1, 1, 1, 3], temps('aucune', 'caniculaire', 'degage', 'calme-plat'), 'ouest'],
    ['ete', [5, 9, 10, 2, 7], temps('aucune', 'froide', 'puree-de-pois', 'legere-brise'), 'nord'],
    ['automne', [7, 7, 7, 7, 8], temps('legeres', 'froide', 'brouillard', 'violente-tempete'), 'sud'],
    ['printemps', [7, 7, 7, 7, 9], temps('legeres', 'froide', 'brouillard', 'violente-tempete'), 'ouest'],
    ['hiver', [10, 10, 10, 10, 10], temps('aucune', 'glaciale', 'degage', 'calme-plat'), 'est'],
  ])('%s, aux dés %j', (saison, faces, weather, windFrom) => {
    const mod = { ete: 0, automne: 2, printemps: 2, hiver: 4 }[saison];
    expect(enMer(faces, { saison })).toEqual({
      des: METEO.map((id, i) => [id, faces[i] + (id === 'mer-vent-direction' ? 0 : mod)]), weather, windFrom, meteoDue: undefined,
    });
  });

  it('une mer chaude ôte 2, au moins 1, à la Température et à la Visibilité (MDG 63 l.7) ; hors de sa région, rien', () => {
    const chaude: WorldMap = {
      ...carteDeMer,
      regions: [{ id: regionDeTest('mer-du-sud'), label: 'Mer du Sud', merChaude: true }, { id: regionDeTest('golfe'), label: 'Golfe', parent: { id: regionDeTest('mer-du-sud') } }],
      routes: [{ ...carteDeMer.routes[0], region: { id: regionDeTest('golfe') } }],
    };
    expect(enMer([9, 2, 9, 9, 1], { carte: chaude }).des).toEqual([[METEO[0], 9], [METEO[1], 1], [METEO[2], 7], [METEO[3], 9], [METEO[4], 1]]);
    expect(enMer([9, 2, 9, 9, 1]).des).toEqual([[METEO[0], 9], [METEO[1], 2], [METEO[2], 9], [METEO[3], 9], [METEO[4], 1]]);
  });

  it('la journée close garde sa météo jusqu’à l’aube suivante', () => {
    enMer([1, 1, 1, 3, 1]);
    const { weather, windFrom } = get().travelPlan!.sea!;
    set({ pendingCascade: null });
    continueSeaDayAfterExhaustion(get, set);
    expect(get().travelPlan!.sea).toMatchObject({ weather, windFrom, meteoDue: true, daysAtSea: 1 });
  });

  it('la traversée rapide ne tire aucune météo (MDG 78 l.25-28)', () => {
    aQuai();
    startFastVoyage(get, set, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0]);
    expect(get().travelPlan!.sea!.weather).toBeUndefined();
    expect(get().pendingCascade!.participants.map((e) => e.kind)).toEqual(['equipage-voyage-rapide']);
  });
});

describe('la force du vent se met à jour quatre fois par jour (MDG 63 l.108)', () => {
  it.each<[string, Id<'forceDeVent'>, number[], [string, number][], string]>([
    ['aucun 1', 'vent-modere', [5, 7, 2, 10], [['vent-variable', 0]], 'vent-modere'],
    ['deux 1, deux fois plus fort', 'brise-fraiche', [1, 6, 1, 9, 3, 5], [['vent-variable', 2], ['vent-variable-direction', 2]], 'vent-violent'],
    ['un 1, plus léger', 'brise-fraiche', [4, 1, 4, 4, 6], [['vent-variable', 1], ['vent-variable-direction', 0]], 'legere-brise'],
    ['le Calme plat ne peut que forcir', 'calme-plat', [1, 1, 1, 1, 8, 3, 3, 3], [['vent-variable', 4], ['vent-variable-direction', 3]], 'vent-violent'],
    ['la Violente tempête ne peut que mollir', 'violente-tempete', [1, 1, 2, 2, 3, 8], [['vent-variable', 2], ['vent-variable-direction', 1]], 'vent-modere'],
  ])('%s', (_cas, veille, faces, bascules, vent) => {
    expect(lendemain(veille, [1, 1, 1, ...faces, 1])).toEqual({ des: [[METEO[0], 1], [METEO[1], 1], [METEO[2], 1], ...bascules, [METEO[4], 1]], vent });
  });
});

describe('une météo imposée au navire (MDG 79 l.73, l.76, l.167)', () => {
  it('fixe son axe, dont aucun dé ne se tire', () => {
    expect(enMer([1, 1, 1, 1], { imposees: [{ meteo: { vent: { id: 'vent-violent' } } }] })).toEqual({
      des: [[METEO[0], 1], [METEO[1], 1], [METEO[2], 1], [METEO[4], 1]], weather: temps('aucune', 'caniculaire', 'degage', 'vent-violent'), windFrom: 'ouest', meteoDue: undefined,
    });
  });

  it('échue, ne fixe plus rien', () => {
    aQuai();
    expect(lendemain('vent-modere', [1, 1, 1, 5, 5, 5, 5, 1], [{ label: 'Échue', jusqua: get().gameTime, meteo: { vent: { id: 'calme-plat' } } }]).vent).toBe('vent-modere');
  });

  it.each([[7, 'vent-violent'], [8, 'violente-tempete']])('Tempête : 1d10 chaque matin, %i donne « %s » (MDG 79 l.167)', (de, vent) => {
    const imposees: Omit<MeteoImposeeDuNavire, 'label' | 'jusqua'>[] = [{ meteo: { vent: { id: 'vent-violent' } }, aggravation: { de: { dice: { n: 1, sides: 10 } }, seuil: 8, meteo: { vent: { id: 'violente-tempete' } } } }];
    const { des, weather } = enMer([1, 1, 1, de, 1], { imposees });
    expect(des[3]).toEqual(['mer-meteo-imposee', de]);
    expect(weather!.vent).toBe(vent);
  });

  it('Vents inhabituels : le vent dominant vient de l’est, les autres directions restent (MDG 79 l.76)', () => {
    const vient = (direction: number) => enMer([1, 1, 1, 1, direction], { imposees: [{ ventInverse: true }] }).windFrom;
    expect([1, 6, 7, 8, 9, 10].map(vient)).toEqual(['est', 'est', 'nord', 'sud', 'ouest', 'est']);
  });
});

describe('le vent d’une descente (MSRC 28 l.5-17)', () => {
  /** Le premier jour d'une descente en barge aux dés `faces`. */
  function surLeFleuve(faces: number[]) {
    aQuai('ete', { ...carteDeMer, routes: [{ id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 400, modes: ['barge-fluviale'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 }] });
    set({ vessel: null, travelPlan: buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale') });
    expect(get().travelPlan!.river, 'aucun vent avant la première aube').toEqual({ daysAfloat: 0 });
    return aube(runRiverDays, faces);
  }
  const vent = () => { const { windForce, windDir, ventDu } = get().travelPlan!.river!; return { windForce, windDir, ventDu }; };

  it.each<[number[], string, string]>([[[1, 1], 'calme', 'arriere'], [[5, 7], 'modere', 'cote'], [[9, 8], 'tres-fort', 'contraire']])('2d10 au départ : %j', (faces, windForce, windDir) => {
    expect(surLeFleuve(faces)).toEqual([['fleuve-vent-force', faces[0]], ['fleuve-vent-direction', faces[1]]]);
    expect(vent()).toEqual({ windForce, windDir, ventDu: undefined });
  });

  it('puis quatre mises à jour de la force, la direction gardée', () => {
    surLeFleuve([5, 5]);
    const { travelPlan } = get();
    set({ pendingCascade: null, travelPlan: { ...travelPlan!, river: { ...travelPlan!.river!, ventDu: true } } });
    expect(aube(runRiverDays, [1, 2, 3, 1, 4, 9])).toEqual([['vent-variable', 2], ['vent-variable-direction', 1]]);
    expect(vent()).toEqual({ windForce: 'modere', windDir: 'cote', ventDu: undefined });
  });

  it('la journée close garde son vent jusqu’à l’aube suivante', () => {
    surLeFleuve([5, 5]);
    const { travelPlan } = get();
    set({ pendingCascade: null, travelPlan: { ...travelPlan!, river: { ...travelPlan!.river!, pendingFinish: { etape: 'exposition', jour: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } } } });
    continueRiverDayAfterExposure(get, set);
    expect(vent()).toEqual({ windForce: 'modere', windDir: 'cote', ventDu: true });
  });
});
