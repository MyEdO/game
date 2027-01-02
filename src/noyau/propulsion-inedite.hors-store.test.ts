/**
 * Un véhicule dont la voie et les propulsions n'existent que dans le catalogue de la partie : il voyage, combat, change de
 * propulsion sous ses Critiques et s'immobilise. MDG 56 l.115 ; MDG 60 l.7-14, MDG 63 l.98-134, MDG 68 l.9-18, MDG 70 l.58-102
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { vehicleCombatant } from '../engine/vehicle';
import { rigDuNavire, tableDeLaCoque } from '../engine/shipBuild';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { baseHoursPerDay } from './devisDeTrajet';
import { refusDeDepart } from './travelFlow';
import { mDeCroisiere, refusDAppareiller } from './voyageEnMer/croisiere';
import { propulsionEnJeu } from './conseilDeBord';
import { shipManeuverParams } from './shipManeuver';
import { voyageEnVue } from './voyageEnVue';
import { seedBattleRng } from './battleRng';
import type { MapRoute, WorldMap } from './worldMap';
import { buildRiverDayCascade, continueRiverDayAfterCascade } from './riverVoyageFlow';
import { buildRiverPlan, coqueDeDescente } from './etatDeLaDescente';
import { navireDeLaCoque } from './voyageEnMer/coque';
import { trajetsDepuis } from './carteEnVue';
import { nomDuMode } from '../hote/ecran/carte';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

const NACELLE = 'nacelle-de-fixture';
const CANAL = 'canal-de-fixture';
const PEDALES = 'pedales-de-fixture';
const CERF_VOLANT = 'cerf-volant-de-fixture';
const RIVIERE = 'riviere-de-fixture';
const PIROGUE = 'pirogue-de-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;

const CAT = (() => {
  const base = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
  return catalogueDeTest({
    ...base,
    'propulsions.json': [...base['propulsions.json']!,
      { id: CERF_VOLANT, type: 'propulsions', label: 'Cerf-volant', source: SOURCE, skill: { id: 'escalade' }, vent: 'voiles', colonne: 'voile', localisations: ['greement'] },
      { id: PEDALES, type: 'propulsions', label: 'Pédales', source: SOURCE, skill: { id: 'athletisme' }, colonne: 'avirons', localisations: ['avirons'] },
    ],
    'voies-de-deplacement.json': [...base['voies-de-deplacement.json']!,
      { id: CANAL, type: 'voies-de-deplacement', label: 'Canal', source: SOURCE, procedure: 'mer', metresParPoint: 2, tableDeCoque: { id: 'navire' }, decor: { relief: ['relief-fleuve'], avant: [], equipage: 'barge' } },
      { id: RIVIERE, type: 'voies-de-deplacement', label: 'Rivière', source: SOURCE, procedure: 'fleuve', metresParPoint: 2, tableDeCoque: { id: 'navire-fluvial' }, decor: { relief: ['relief-fleuve'], avant: [], equipage: 'barge' } },
    ],
    'vehicles.json': [...base['vehicles.json']!, {
      ...vehiculeDuLivreDeTest(NACELLE), voies: [{ voie: { id: CANAL }, m: 7 }],
      hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' },
      manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] },
      propulsions: [{ propulsion: { id: CERF_VOLANT }, m: 5, crew: 2 }, { propulsion: { id: PEDALES }, m: 4, crew: 1 }],
    }, {
      ...vehiculeDuLivreDeTest(PIROGUE), voies: [{ voie: { id: RIVIERE } }],
      hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' },
      manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] },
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
const critique = (ou: 'greement' | 'avirons', jet: number) => critiqueLu('navire', ou, jet).critique.rangee.id;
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
    vessel: { uid: 'navire-1', vehicleId: NACELLE, jauges: moralDeTest() },
  } as never);
});

const nacelle = (critiques: string[] = []) => {
  const coque = vehicleCombatant(entreeDe('vehicles', NACELLE, CAT)!, undefined, undefined, CAT)!;
  coque.critEntriesSuffered = critiques;
  return coque;
};

const METEO = { precipitations: 'aucune', temperature: 'mediane', visibilite: 'degage' } as const;

describe('un véhicule à voie et propulsions inédites', () => {
  it('part par la carte sur sa voie, au Mouvement qu’elle lui fixe, sous les faits de sa première propulsion', () => {
    expect(refusDeDepart(get(), 'r1', 'mer')).toBeNull();
    get().partirEnVoyage('r1', 'mer');
    const plan = get().travelPlan!;
    expect([plan.vehicle!.voie, voyageEnVue(get())!.voie]).toEqual([CANAL, CANAL]);
    banc.setState({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: undefined, weather: { ...METEO, vent: 'legere-brise' }, windFrom: 'est' } } });
    const p = propulsionEnJeu(get, get().travelPlan!.vehicle!);
    expect([p.propulsion.id, p.m, p.competence, p.crew]).toEqual([CERF_VOLANT, 7, { id: 'escalade' }, 2]);
  });

  it('encalminé, il laisse la propulsion que le vent porte pour la suivante (MDG 63 l.132-134)', () => {
    get().partirEnVoyage('r1', 'mer');
    const plan = get().travelPlan!;
    banc.setState({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: undefined, weather: { ...METEO, vent: 'calme-plat' }, windFrom: 'est' } } });
    expect(propulsionEnJeu(get, get().travelPlan!.vehicle!).propulsion.id).toBe(PEDALES);
  });

  describe('le groupe choisit sa propulsion au départ (MDG 60 l.7-9)', () => {
    const offerts = (routes = carte.routes) => trajetsDepuis({ ...get(), worldMap: { ...carte, routes } }, { ...carte, routes }, carte.places[0])[0].modes;
    const enVigueur = (vent: string) => {
      const plan = get().travelPlan!;
      banc.setState({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: undefined, weather: { ...METEO, vent }, windFrom: 'est' } } } as never);
      return propulsionEnJeu(get, get().travelPlan!.vehicle!).propulsion.id;
    };

    it('chaque autre propulsion qui le meut est un départ à elle, et tient le trajet, hors du vent qui la porte', () => {
      expect(offerts().map((m) => [m.id, nomDuMode(m), m.conduite])).toEqual([['mer', 'En mer', null], [`mer/${PEDALES}`, 'En mer, pédales', { propulsion: PEDALES }]]);
      get().partirEnVoyage('r1', 'mer', { propulsion: PEDALES });
      expect(enVigueur('legere-brise')).toBe(PEDALES);
      expect(mDeCroisiere(navireDeLaCoque(get().travelPlan!.vehicle!), CANAL, CAT)).toBe(7);
    });

    it('la voile choisie, encalminée, laisse place à l’autre', () => {
      get().partirEnVoyage('r1', 'mer');
      banc.setState((s) => ({ travelPlan: { ...s.travelPlan!, vehicle: { ...s.travelPlan!.vehicle!, propulsionVoulue: CERF_VOLANT } } }));
      expect([enVigueur('legere-brise'), enVigueur('calme-plat')]).toEqual([CERF_VOLANT, PEDALES]);
    });

    it('celle que ses avaries bloquent ne se choisit pas', () => {
      banc.setState({ vessel: { ...get().vessel!, criticals: [BANCS_FRACASSES] } });
      expect(offerts().map((m) => m.id)).toEqual(['mer']);
      expect(refusDeDepart(get(), 'r1', 'mer', { propulsion: PEDALES })).toEqual({ motif: 'modeNonDesservi' });
    });

    it('sur un fleuve, une propulsion se choisit si l’un des siens a sa Compétence', () => {
      const riviere = [{ ...carte.routes[0], km: 40, modes: [PIROGUE], voie: { id: RIVIERE }, seaHeading: undefined }] as unknown as MapRoute[];
      const sait = (...ids: string[]) => banc.setState((s) => ({ vessel: null, party: s.party.map((h) => ({ ...h, skills: ids.map((id) => ({ id, characteristic: 'agilite' as const, advances: 5 })) })) }) as never);
      const rive = () => offerts(riviere).map((m) => m.id);
      sait('escalade', 'athletisme');
      expect(rive()).toEqual([PIROGUE, `${PIROGUE}/${PEDALES}`]);
      sait('athletisme');
      expect(rive()).toEqual([PIROGUE, `${PIROGUE}/${PEDALES}`]);
      expect([undefined, PEDALES].map((voulue) => coqueDeDescente(get(), riviere[0], PIROGUE, CAT, voulue)?.propulsionVoulue)).toEqual([undefined, PEDALES]);
      banc.setState({ worldMap: { ...carte, routes: riviere } });
      get().partirEnVoyage('r1', PIROGUE, { propulsion: PEDALES });
      expect(get().travelPlan?.vehicle?.propulsionVoulue).toBe(PEDALES);
      banc.setState({ travelPlan: null });
      sait('escalade');
      expect(rive()).toEqual([PIROGUE]);
    });
  });

  it('au combat, une zone qui calme le vent alentour encalmine la seule coque à sa portée (HEPG 46 l.135)', () => {
    get().partirEnVoyage('r1', 'mer');
    const plan = get().travelPlan!;
    const scene = { ...emptyScene('au-large'), metresPerTile: 2 as const };
    const sous = (x: number) => {
      const ship = { ...plan.vehicle!, pos: { x, y: 0 } };
      const travelPlan = { ...plan, vehicle: ship, sea: { ...plan.sea!, modeToday: undefined, weather: { ...METEO, vent: 'legere-brise' }, windFrom: 'est' as const } };
      const battle = { combatants: [ship], zones: [{ label: 'Élémentaire', tiles: [{ x: 0, y: 0 }], duration: { scale: 'rounds', left: 3 }, cielAlentour: { metres: 50, vent: -1 } }] };
      return propulsionEnJeu(() => ({ ...get(), scene, travelPlan, battle }) as never, ship).propulsion.id;
    };
    expect([sous(10), sous(60)]).toEqual([PEDALES, CERF_VOLANT]);
  });

  it('au combat, il lit la colonne et les Critiques de sa voie, et manœuvre à la Compétence de sa propulsion', () => {
    const coque = nacelle();
    expect(rigDuNavire(entreeDe('vehicles', NACELLE, CAT)!, CAT)).toBe('mixte');
    expect(tableDeLaCoque(coque, CAT)?.id).toBe('navire');
    expect(shipManeuverParams(coque, CANAL, CAT)).toMatchObject({ baseM: 7, competence: { id: 'escalade' }, propulsionBloquee: false });
  });

  it('mât brisé, sa seconde propulsion prend le relais ; bancs fracassés en plus, il s’immobilise (MDG 70 l.63-66, l.97-102)', () => {
    expect(shipManeuverParams(nacelle([MAT_BRISE]), CANAL, CAT)).toMatchObject({ baseM: 7, competence: { id: 'athletisme' }, propulsionBloquee: false });
    expect(shipManeuverParams(nacelle([MAT_BRISE, BANCS_FRACASSES]), CANAL, CAT).propulsionBloquee).toBe(true);
    const enRoute = (criticals: string[]) => ({ vehicleId: NACELLE, criticals });
    expect([[], [MAT_BRISE], [MAT_BRISE, BANCS_FRACASSES]].map((c) => mDeCroisiere(enRoute(c), CANAL, CAT))).toEqual([7, 7, 0]);
    expect([[MAT_BRISE], [MAT_BRISE, BANCS_FRACASSES]].map((c) => refusDAppareiller(enRoute(c), 0, CANAL, CAT))).toEqual([null, { motif: 'immobile' }]);
  });
});

// MSRC 28 l.22, l.25 ; MDG 70 l.63-66, l.97-102
describe('au fleuve, la descente suit la propulsion en vigueur', () => {
  /** La journée de descente de la pirogue sous `criticals`, sa cascade close sans jet. */
  const journee = (criticals: string[]) => {
    const route = { id: 'r2', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: [PIROGUE], voie: { id: RIVIERE }, aval: { id: lieuDeTest('B') }, courantNegligeable: true, inns: true, perilDie: 0 } as unknown as MapRoute;
    banc.setState({
      party: get().party.map((h, i) => (i ? h : { ...h, skills: [
        ...h.skills.filter((s) => s.id !== 'escalade' && s.id !== 'athletisme'),
        { id: 'escalade', characteristic: 'force', advances: 10 }, { id: 'athletisme', characteristic: 'agilite', advances: 10 },
      ] })),
      worldMap: { ...carte, routes: [route] }, vessel: { ...get().vessel!, vehicleId: PIROGUE, criticals },
    } as never);
    const plan = garanti(buildRiverPlan(get, route.id, lieuDeTest('A'), lieuDeTest('B'), route, PIROGUE as never), route.id, 'plan');
    banc.setState({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'arriere' } } });
    const { steps } = buildRiverDayCascade(get, banc.setState, route);
    const navigation = garanti(steps.find((s) => s.kind === 'fleuveNavigation'), route.id, 'navigation');
    const { baseKm, pourcentageDuVent, forceDrift } = get().travelPlan!.river!.day!;
    continueRiverDayAfterCascade(get, banc.setState);
    return {
      m: baseKm / baseHoursPerDay(get().worldMap!), auVent: pourcentageDuVent !== 0, forceDrift, competence: navigation.teste?.skill?.id,
      partParcourue: get().travelPlan!.kmDone / baseKm, malus: navigation.mods?.map((mod) => mod.value) ?? [],
    };
  };

  it('mât brisé, elle avance à la seconde propulsion, Compétence et vent compris', () => {
    expect(journee([])).toMatchObject({ m: 5, auVent: true, forceDrift: false, competence: 'escalade' });
    expect(journee([MAT_BRISE])).toEqual({ m: 4, auVent: false, forceDrift: false, competence: 'athletisme', partParcourue: 1, malus: [] });
  });

  it('voiles déchirées, elle garde la première, ralentie (MDG 70 l.58-66)', () => {
    expect(journee([critique('greement', 4)])).toMatchObject({ m: 3, forceDrift: false, competence: 'escalade' });
  });

  it('aucune propulsion ne meut : elle dérive au quart de sa vitesse normale, la Navigation à −10', () => {
    expect(journee([MAT_BRISE, BANCS_FRACASSES])).toMatchObject({ m: 5, forceDrift: true, partParcourue: 0.25, malus: [-10] });
  });
});

describe('le catalogue livré', () => {
  // MDG 60 l.7-9, MDG 70 l.63-66, l.97-102
  it('un navire à voiles et avirons, mât brisé, rame ; bancs fracassés, il s’arrête', () => {
    const chebec = (criticals: string[]) => mDeCroisiere({ vehicleId: 'chebec-arabien', criticals }, 'maritime', CAT);
    const m = Object.fromEntries(entreeDe('vehicles', 'chebec-arabien', CAT)!.propulsions!.flatMap((p) => ('m' in p ? [[p.propulsion.id, p.m]] : [])));
    expect([chebec([]), chebec([MAT_BRISE]), chebec([MAT_BRISE, BANCS_FRACASSES])]).toEqual([m.voile, m.avirons, 0]);
  });

  // MDG 56 l.97, l.115
  it('une cogue à vapeur lissée fait M 5, en croisière comme au combat', () => {
    const upgrades = [{ id: 'propulsion-a-vapeur' as const }, { id: 'lissage' as const }];
    const coque = vehicleCombatant(entreeDe('vehicles', 'cogue', CAT)!, undefined, 'maritime', CAT)!;
    coque.upgrades = upgrades;
    expect([mDeCroisiere({ vehicleId: 'cogue', upgrades }, 'maritime', CAT), shipManeuverParams(coque, 'maritime', CAT).baseM]).toEqual([5, 5]);
  });
});
