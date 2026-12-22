/**
 * Un véhicule dont la voie et les propulsions n'existent que dans le catalogue de la partie : il voyage, combat, change de
 * propulsion sous ses Critiques et s'immobilise. MDG 12 l.311 ; MDG 13 l.17-24, l.262-298, l.573-582, l.710-756
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { vehicleCombatant } from '../engine/vehicle';
import { rigDuNavire } from '../engine/shipBuild';
import { cleDuCritiqueDeNavire, optsDeCritiqueDeCoque, resolveShipCriticalHit, rollShipCritical } from '../engine/shipCritical';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { emptyScene } from './monde/scene';
import { avecLaPosition } from './compagnies';
import { refusDeDepart } from './travelFlow';
import { mDeCroisiere, refusDAppareiller } from './seaVoyageFlow';
import { propulsionEnJeu } from './shipCrew';
import { shipManeuverParams } from './shipManeuver';
import { voyageEnVue } from './voyageEnVue';
import { seedBattleRng } from './battleRng';
import type { WorldMap } from './worldMap';

const NACELLE = 'nacelle-de-fixture';
const CANAL = 'canal-de-fixture';
const PEDALES = 'pedales-de-fixture';
const CERF_VOLANT = 'cerf-volant-de-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;

const CAT = (() => {
  const base = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
  return catalogueDeTest({
    ...base,
    'propulsions.json': [...base['propulsions.json']!,
      { id: CERF_VOLANT, type: 'propulsions', label: 'Cerf-volant', source: SOURCE, competence: { id: 'escalade' }, vent: 'voiles', colonne: 'voile', localisations: ['greement'] },
      { id: PEDALES, type: 'propulsions', label: 'Pédales', source: SOURCE, competence: { id: 'athletisme' }, colonne: 'avirons', localisations: ['avirons'] },
    ],
    'voies-de-deplacement.json': [...base['voies-de-deplacement.json']!,
      { id: CANAL, type: 'voies-de-deplacement', label: 'Canal', source: SOURCE, procedure: 'mer', locationTable: 'navire', criticalTable: 'ship-criticals', decor: { relief: ['relief-fleuve'], avant: [], equipage: 'barge' } },
    ],
    'vehicles.json': [...base['vehicles.json']!, {
      ...vehiculeDuLivreDeTest(NACELLE), voies: [{ voie: { id: CANAL }, m: 7 }],
      hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' },
      ship: { crew: 2, manoeuvre: 0, lengthM: 10, capacity: 100, traits: [] },
      propulsions: [{ propulsion: { id: CERF_VOLANT }, m: 5, crew: 2 }, { propulsion: { id: PEDALES }, m: 4, crew: 1 }],
    }],
  } as never);
})();

const carte = {
  id: 'm', label: 'Canaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: CANAL }, seaHeading: 'est' }],
} as unknown as WorldMap;

/** La clé d'un Critique de la Localisation `ou` au dé `jet`. */
const critique = (ou: 'greement' | 'avirons', jet: number) => cleDuCritiqueDeNavire(rollShipCritical(ou, makeRNG(1), jet));
const MAT_BRISE = critique('greement', 10);
const BANCS_FRACASSES = critique('avirons', 10);

let banc: Banc;
const get = () => banc.getState();
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  seedBattleRng(1);
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, travelPlan: null, journal: [], worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480,
    vessel: { uid: 'navire-1', vehicleId: NACELLE, morale: { score: 75, lastMoraleWeek: 0, factors: [] } },
  } as never);
});

const nacelle = (critiques: string[] = []) => {
  const coque = vehicleCombatant(entreeDe('vehicles', NACELLE, CAT)!, undefined, undefined, CAT)!;
  coque.critEntriesSuffered = critiques;
  return coque;
};

describe('un véhicule à voie et propulsions inédites', () => {
  it('part par la carte sur sa voie, au Mouvement qu’elle lui fixe, sous les faits de sa première propulsion', () => {
    expect(refusDeDepart(get(), 'r1', 'mer')).toBeNull();
    get().partirEnVoyage('r1', 'mer');
    const plan = get().travelPlan!;
    expect([plan.vehicle!.voie, voyageEnVue(get())!.voie]).toEqual([CANAL, CANAL]);
    banc.setState({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: undefined, weather: { ...plan.sea!.weather, vent: 'legere-brise' } } } });
    const p = propulsionEnJeu(get, get().travelPlan!.vehicle!);
    expect([p.propulsion.id, p.m, p.competence, p.crew]).toEqual([CERF_VOLANT, 7, { id: 'escalade' }, 2]);
  });

  it('encalminé, il laisse la propulsion que le vent porte pour la suivante (MDG 13 l.296-298)', () => {
    get().partirEnVoyage('r1', 'mer');
    const plan = get().travelPlan!;
    banc.setState({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: undefined, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    expect(propulsionEnJeu(get, get().travelPlan!.vehicle!).propulsion.id).toBe(PEDALES);
  });

  it('au combat, il lit la colonne et les Critiques de sa voie, et manœuvre à la Compétence de sa propulsion', () => {
    const coque = nacelle();
    expect(rigDuNavire(entreeDe('vehicles', NACELLE, CAT)!, CAT)).toBe('mixte');
    expect(optsDeCritiqueDeCoque(coque, null, CAT)).toEqual({ locationTable: 'navire', criticalTable: 'ship-criticals' });
    expect(resolveShipCriticalHit('mixte', makeRNG(1), 55, 1, optsDeCritiqueDeCoque(coque, null, CAT))).toMatchObject({ location: 'coque' });
    expect(shipManeuverParams(coque, CANAL, CAT)).toMatchObject({ baseM: 7, competence: { id: 'escalade' }, propulsionBloquee: false });
  });

  it('mât brisé, sa seconde propulsion prend le relais ; bancs fracassés en plus, il s’immobilise (MDG 13 l.715-718, l.751-756)', () => {
    expect(shipManeuverParams(nacelle([MAT_BRISE]), CANAL, CAT)).toMatchObject({ baseM: 7, competence: { id: 'athletisme' }, propulsionBloquee: false });
    expect(shipManeuverParams(nacelle([MAT_BRISE, BANCS_FRACASSES]), CANAL, CAT).propulsionBloquee).toBe(true);
    const enRoute = (criticals: string[]) => ({ vehicleId: NACELLE, criticals });
    expect([[], [MAT_BRISE], [MAT_BRISE, BANCS_FRACASSES]].map((c) => mDeCroisiere(enRoute(c), CANAL, CAT))).toEqual([7, 7, 0]);
    expect([[MAT_BRISE], [MAT_BRISE, BANCS_FRACASSES]].map((c) => refusDAppareiller(enRoute(c), 0, CANAL, CAT))).toEqual([null, { motif: 'immobile' }]);
  });
});

describe('le catalogue livré', () => {
  // MDG 13 l.17-19, l.715-718, l.751-756
  it('un navire à voiles et avirons, mât brisé, rame ; bancs fracassés, il s’arrête', () => {
    const chebec = (criticals: string[]) => mDeCroisiere({ vehicleId: 'chebec-arabien', criticals }, 'maritime', CAT);
    const m = Object.fromEntries(entreeDe('vehicles', 'chebec-arabien', CAT)!.propulsions!.map((p) => [p.propulsion.id, p.m]));
    expect([chebec([]), chebec([MAT_BRISE]), chebec([MAT_BRISE, BANCS_FRACASSES])]).toEqual([m.voile, m.avirons, 0]);
  });

  // MDG 12 l.293, l.311
  it('une cogue à vapeur lissée fait M 5, en croisière comme au combat', () => {
    const upgrades = [{ id: 'propulsion-a-vapeur' as const }, { id: 'lissage' as const }];
    const coque = vehicleCombatant(entreeDe('vehicles', 'cogue', CAT)!, undefined, 'maritime', CAT)!;
    coque.upgrades = upgrades;
    expect([mDeCroisiere({ vehicleId: 'cogue', upgrades }, 'maritime', CAT), shipManeuverParams(coque, 'maritime', CAT).baseM]).toEqual([5, 5]);
  });
});
