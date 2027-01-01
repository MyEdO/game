/**
 * Une coque suit l'horloge : son air baisse sous l'eau et remonte à l'air libre, ses gens suffoquent quand il est épuisé, sa
 * pression l'éprouve. DPG 30 l.115-119 ; LDB 18 l.342-344
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etatDeLaJauge } from '../engine/jauges';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import type { Combatant } from '../engine/types';
import { bord } from '../hote/bord';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { garanti } from '../lib/garanti';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { finalizeBattle } from './combat/victoire';
import { programmerUnDocument } from './documentProgramme.testkit';
import { avecLaPosition } from './compagnies';
import { type Scene } from './monde/scene';
import { poserLAltitude } from './monde/shipPostes';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { sleepParty } from './restFlow';
import { buildRiverDayCascade, continueRiverDayAfterCascade } from './riverVoyageFlow';
import { continuerLeTempsEnMer } from './voyageEnMer/journee';
import { persistHullWounds } from './voyageEnMer/coque';
import type { MapRoute, WorldMap } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const [NAUTILE, NEF, CLOCHE, OXYGENE] = ['nautile-de-test', 'nef-sans-reserve-de-test', 'cloche-de-test', 'oxygene-de-test'];
/** La profondeur sûre de chaque coque de fixture, en pieds. */
const SURE = 90;
const SOURCE = { book: 'livre-de-base', page: 1 };
const immerge = (vrai: boolean) => ({ kind: 'compare' as const, subject: { who: 'caster' as const, field: 'altitudeEnPieds' as const }, op: vrai ? '<' as const : '>=' as const, value: 0 });
const horloge = <F>(minutes: number, on: 'soi' | 'aBord' | 'sonVehicule', flow: F) => ({ trigger: 'onHorloge' as const, tousLes: { minutes }, on, flow });
const ops = <O>(...liste: O[]) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: liste } });
const deplacer = (id: string, delta: number) => ops({ op: 'jauge' as const, jauge: { id }, delta });
/** Une réserve au rythme de la fixture : `parMinute` sous l'eau, un point toutes les `enSurface` minutes à l'air libre. */
const respirer = (id: string, parMinute: number, enSurface: number) => [
  horloge(1, 'aBord', { kind: 'si' as const, condition: { kind: 'all' as const, of: [immerge(true), { kind: 'compare' as const, subject: { who: 'caster' as const, jauge: { id } }, op: '<=' as const, value: 0 }] },
    alors: ops({ op: 'suffocate' as const, durationRounds: 1 }) }),
  horloge(1, 'sonVehicule', { kind: 'si' as const, condition: immerge(true), alors: deplacer(id, -parMinute) }),
  horloge(enSurface, 'sonVehicule', { kind: 'si' as const, condition: immerge(false), alors: deplacer(id, 1) }),
];
const submersible = (id: string, reserve?: string) => ({
  ...vehiculeDuLivreDeTest(id), voies: [{ voie: { id: 'maritime' } }, { voie: { id: 'fluvial' } }, { voie: { id: 'sous-marin' } }], manoeuvre: 0, profondeurSure: SURE, ...(reserve ? { reserve: { id: reserve } } : {}),
  hull: { char: { endurance: 40, B: 300 }, bodyShape: 'vehicule' as const }, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] },
  propulsions: [{ propulsion: { id: 'avirons' }, m: 4, crew: 1 }],
});

const LIVRE = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
const AIR = garanti(LIVRE['jauges.json']!.find((j) => j.id === 'air'), 'air', 'jauge livrée');
const palier = (min: number, max: number, id: string) => ({ min, max, id, label: id, desc: 'Palier de test.', source: SOURCE });
const CAT = catalogueDeTest({
  ...LIVRE,
  'jauges.json': [...LIVRE['jauges.json']!, {
    id: OXYGENE, type: 'jauges' as const, label: 'Oxygène', porteur: 'vehicule' as const, base: 10, surete: { min: 1, max: 10 }, facteurs: [],
    paliers: [palier(0, 0, 'vide'), palier(1, 10, 'plein')], effects: respirer(OXYGENE, 2, 5), source: SOURCE,
  }],
  'vehicles.json': [...LIVRE['vehicles.json']!, submersible(NAUTILE, 'air'), submersible(CLOCHE, OXYGENE), submersible(NEF)],
} as LivreDeTest);

const ROUTE = { a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, perilDie: 0 };
const MER: MapRoute = { ...ROUTE, id: 'mer', modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' };
const FLEUVE: MapRoute = { ...ROUTE, id: 'fleuve', modes: ['barge-fluviale'], voie: { id: 'fluvial' } };
const carte: WorldMap = {
  id: 'm', label: 'Eaux', routes: [MER, FLEUVE],
  places: [{ id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } }, { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } }],
};
const scene = (vehicleId: string, altitude?: number): Scene => ({
  ...emptyScene('s', 24, 24, CAT), metresPerTile: 4, layers: [{ z: 0, tiles: Array.from({ length: 576 }, () => 'eau') }],
  entities: [
    { id: 'coque', kind: 'personnage', vehicule: { id: vehicleId }, pos: { x: 18, y: 18 }, facing: 'E', ...(altitude ? { altitude } : {}) },
    { id: 'ennemie', kind: 'personnage', vehicule: { id: NEF }, pos: { x: 2, y: 2 }, equipage: personnagesDeScene('corsaire') },
    { id: 'corsaire', kind: 'personnage', creature: { id: 'gobelin' }, pos: { x: 2, y: 2 } },
  ],
  encounters: [{ id: 'enc', members: [
    { entityId: { id: 'ennemie' }, camp: 'ennemis' }, { entityId: { id: 'corsaire' }, camp: 'ennemis' },
    { entityId: { id: 'coque' }, camp: 'groupe', navireDeCampagne: true },
  ] }],
});

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const trajet = (): Combatant => garanti(get().travelPlan?.vehicle, 'trajet', 'coque du trajet');
const enBataille = (id = 'coque'): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const air = (portees: Combatant['jauges'], id = 'air'): number => etatDeLaJauge(portees, entreeDe('jauges', id, CAT)!).score;
const pertes = (): number[] => get().party.map((h) => h.wounds.max - h.wounds.current);
const heure = (): number => get().gameTime - DEPART;
const DEPART = 480;

/** Le groupe à bord de `vehicleId`, son air à `n`, au port. */
function armer(vehicleId = NAUTILE, n?: number, id = 'air'): void {
  banc = ouvrirLeBanc({ catalogue: CAT });
  get().lancerLaScene(scene(vehicleId));
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2), battle: null, travelPlan: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
    gameTime: DEPART, lastUpkeepDay: 0, lastNightDay: 0, vessel: { uid: 'nef-1', vehicleId, jauges: { ...moralDeTest(), ...(n === undefined ? {} : { [id]: { score: n } }) } },
  });
}
const appareiller = (interrompu = true): void => {
  const plan = garanti(planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER), MER.id, 'traversée');
  set({ travelPlan: { ...plan, interrupted: interrompu } });
};
/** Porte la coque du trajet à `pieds` sous la surface. */
function immerger(pieds = SURE): void {
  poserLAltitude([], trajet(), -pieds);
  persistHullWounds(get, set);
}
const passer = (minutes: number): void => { get().laisserPasserLeTemps(minutes); draineCascade(get); };
/** Le combat naval, la coque de campagne à l'actif. */
const combattre = (): void => { get().lancerLeCombat('enc', undefined, { noSurprise: true }); lancerLeRoundDu(banc); };
const passerLeRound = (): void => { franchirLeRound(banc, ['coque']); lancerLeRoundDu(banc); };

beforeEach(() => armer());

describe('l’air d’une coque suit l’horloge (DPG 30 l.115-117)', () => {
  it.each([[60, 0, 0], [59, 1, 0]])('%i minutes sous l’eau : %i d’air, nul ne suffoque', (minutes, reste, perdues) => {
    appareiller();
    immerger();
    passer(minutes);
    expect([heure(), air(trajet().jauges), air(get().vessel!.jauges), ...pertes()]).toEqual([minutes, reste, reste, perdues, perdues]);
  });

  it('l’attente s’arrête à l’épuisement ; l’air manque à la 61e minute, une Blessure par Round écoulé sans lui, et l’air libre les rend', () => {
    appareiller();
    immerger();
    passer(120);
    expect([heure(), ...pertes()]).toEqual([60, 0, 0]);
    passer(1);
    expect([heure(), ...pertes()]).toEqual([61, 0, 0]);
    passer(2);
    expect([heure(), ...pertes()]).toEqual([63, 2, 2]);
    immerger(0);
    passer(3);
    expect([air(trajet().jauges), ...pertes(), get().party.some((h) => h.activeEffects?.some((e) => e.suffocates))]).toEqual([1, 3, 3, false]);
  });

  it('le repos que l’épuisement écourte ne rend sa suite qu’une fois fermé le document que ces minutes ouvrent (#4987)', () => {
    appareiller();
    immerger();
    programmerUnDocument(banc, 30);
    sleepParty(get, set, 1, { suite: [{ verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'repose' } }, porteur: { heroId: get().party[0].id } }] });
    expect([!!get().document, get().flags.repose]).toEqual([true, undefined]);
    get().fenetreFermer('document');
    draineCascade(get);
    expect([heure(), get().flags.repose]).toEqual([60, true]);
  });

  it.each([[180, 60], [179, 59], [90, 30], [600, 60]])('%i minutes de surface depuis zéro : %i', (minutes, rendu) => {
    armer(NAUTILE, 0);
    appareiller();
    passer(minutes);
    expect([heure(), air(trajet().jauges), air(get().vessel!.jauges)]).toEqual([minutes, rendu, rendu]);
  });

  it('au mouillage, la coque de campagne reprend son air sans ses gens', () => {
    armer(NAUTILE, 0);
    passer(180);
    expect([air(get().vessel!.jauges), ...pertes()]).toEqual([60, 0, 0]);
  });

  it('un second véhicule, sa réserve et ses cadences, sans code', () => {
    armer(CLOCHE, 10, OXYGENE);
    appareiller();
    immerger();
    passer(60);
    expect([heure(), air(trajet().jauges, OXYGENE)]).toEqual([5, 0]);
    immerger(0);
    passer(50);
    expect(air(trajet().jauges, OXYGENE)).toBe(10);
  });

  it('une journée de surface, sa réserve pleine, ne réécrit pas la partie à chaque minute', () => {
    appareiller();
    let ecritures = 0;
    const cesser = banc.subscribe(() => { ecritures += 1; });
    passer(MINUTES_PER_DAY);
    cesser();
    expect([heure(), air(trajet().jauges)]).toEqual([MINUTES_PER_DAY, 60]);
    expect(ecritures).toBeLessThan(MINUTES_PER_DAY / 2);
  });
});

describe('en bataille, le Round compte sa minute, une fois', () => {
  it('60 Rounds sous l’eau valent 60 minutes ; le 61e étouffe les gens du bord, et eux seuls', () => {
    get().lancerLaScene(scene(NAUTILE, -SURE));
    combattre();
    const ennemi = enBataille('corsaire').wounds.current;
    const depart = get().gameTime;
    for (let i = 0; i < 60; i++) passerLeRound();
    const aBord = () => get().party.map((h) => enBataille(h.id)).map((c) => c.wounds.max - c.wounds.current);
    expect([get().gameTime - depart, air(enBataille().jauges), ...aBord()]).toEqual([60, 0, 0, 0]);
    passerLeRound();
    expect([...aBord(), enBataille('corsaire').wounds.current]).toEqual([1, 1, ennemi]);
  });

  it('ouvert à 20 minutes d’air, il y reste ; la coque du trajet et celle du combat ne comptent qu’un passage', () => {
    armer(NAUTILE, 20);
    appareiller(false);
    immerger();
    combattre();
    expect([air(enBataille().jauges), air(get().vessel!.jauges)]).toEqual([20, 20]);
    passerLeRound();
    passerLeRound();
    expect([air(enBataille().jauges), air(trajet().jauges)]).toEqual([18, 20]);
    finalizeBattle(get, set);
    expect([air(trajet().jauges), air(get().vessel!.jauges)]).toEqual([18, 18]);
  });
});

describe('l’équipage que nul combattant ne porte suffoque avec le bord (DPG 30 l.117 ; LDB 18 l.342-344)', () => {
  const inscrits = () => get().vessel!.crew ?? [];
  const enroler = (): void => set({ vessel: { ...get().vessel!, crew: [{ role: 'timonier', count: 3 }] } });

  it('60 minutes le laissent indemne ; à la 61e, son registre note une Blessure de moins à chacun ; l’air libre l’arrête', () => {
    enroler();
    appareiller();
    immerger();
    passer(60);
    expect(inscrits()).toEqual([{ role: 'timonier', count: 3 }]);
    passer(1);
    const [ligne] = inscrits(), blessures = ligne.blessures!;
    expect([ligne.count, blessures.length]).toEqual([3, 3]);
    passer(1);
    expect(inscrits()[0].blessures).toEqual(blessures.map((b) => b - 1));
    immerger(0);
    passer(5);
    expect(inscrits()[0].blessures).toEqual(blessures.map((b) => b - 1));
  });

  it('à 0 Blessure, le Round suivant le tue, et le registre le perd', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'timonier', count: 3, blessures: [0, 1] }], jauges: { ...get().vessel!.jauges, air: { score: 0 } } } });
    appareiller();
    immerger();
    passer(1);
    expect(inscrits()).toMatchObject([{ count: 2, blessures: expect.arrayContaining([0]) }]);
    passer(1);
    expect(inscrits()).toMatchObject([{ count: 1 }]);
  });

  it('en bataille, le navire de campagne perd son air pour son équipage aussi', () => {
    enroler();
    set({ vessel: { ...get().vessel!, jauges: { ...get().vessel!.jauges, air: { score: 1 } } } });
    appareiller(false);
    immerger();
    combattre();
    passerLeRound();
    expect(inscrits()[0].blessures).toBeUndefined();
    passerLeRound();
    expect(inscrits()[0].blessures).toHaveLength(3);
  });
});

describe('la traversée s’arrête à l’épuisement et rend la main', () => {
  // Sans Point de Destin : la mort d'un héros qui en tient un attend son choix.
  beforeEach(() => set({ party: get().party.map((h) => ({ ...h, fate: 0 })) }));

  /** Une traversée immergée, dix heures de mer devant elle. */
  const traverser = (): void => {
    appareiller(false);
    immerger();
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, debutDuJour: DEPART, tempsEnMer: { fin: DEPART + 600 } } } });
    continuerLeTempsEnMer(get, set);
  };

  it('en mer : à la minute de l’épuisement, puis reprise du même temps, Round par Round sous l’eau', () => {
    traverser();
    expect([heure(), air(trajet().jauges), get().travelRecap?.status, get().travelPlan?.interrupted, ...pertes()]).toEqual([60, 0, 'interrupted', true, 0, 0]);
    get().fenetreFermer('recitDeVoyage');
    immerger(0);
    get().reprendreLeVoyage();
    draineCascade(get);
    expect([heure() >= 600, air(trajet().jauges), ...pertes()]).toEqual([true, 60, 0, 0]);
  });

  it('restée sous l’eau, elle étouffe son bord jusqu’à sa perte, sans jouer la journée d’un bloc', () => {
    traverser();
    get().fenetreFermer('recitDeVoyage');
    get().reprendreLeVoyage();
    draineCascade(get);
    expect([get().partyWiped, heure() < 120]).toEqual([true, true]);
  });

  it.each(['jourParJour', 'commande'] as const)('au fleuve, %s : le reste du trajet attend un choix à l’épuisement', (cadence) => {
    const [barreur, ...autres] = get().party;
    set({ party: [{ ...barreur, skills: [...barreur.skills, { id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }, { id: 'ramer', characteristic: 'force', advances: 40 }] }, ...autres] });
    const plan = garanti(planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, 'barge-fluviale'), FLEUVE.id, 'descente');
    set({ travelPlan: { ...plan, orders: { ...plan.orders, cadence } } });
    immerger();
    buildRiverDayCascade(get, set, FLEUVE);
    continueRiverDayAfterCascade(get, set);
    expect([avanceJusquAuGenre(get, 'suiteDuTrajet').options?.length, heure(), air(trajet().jauges), ...pertes()]).toEqual([1, 60, 0, 0, 0]);
    draineCascade(get);
    expect([get().partyWiped, heure() < 120]).toEqual([true, true]);
  });
});

describe('sous la profondeur sûre, la coque craque (DPG 30 l.119)', () => {
  it.each([['manqués', 96, 3], ['réussis', 4, 0]])('un Test d’Endurance par 10 minutes, %s', (_nom, de, rates) => {
    armer(NEF);
    appareiller();
    immerger(SURE + 1);
    lesDesA(5, de, () => { passer(9); expect(trajet().wounds.current).toBe(300); passer(21); });
    expect([heure(), trajet().wounds.current, get().vessel!.wounds?.current]).toEqual([30, 300 - 30 * rates, 300 - 30 * rates]);
  });

  it('au-dessus, aucun Test ; en bataille, la cadence du trajet continue', () => {
    armer(NEF);
    appareiller(false);
    set({ travelPlan: { ...get().travelPlan!, interrupted: true } });
    lesDesA(5, 96, () => {
      passer(30);
      expect(trajet().wounds.current).toBe(300);
      immerger(SURE + 1);
      passer(8);
    });
    combattre();
    lesDesA(5, 96, () => {
      passerLeRound();
      expect(enBataille().wounds.current).toBe(300);
      passerLeRound();
      expect(enBataille().wounds.current).toBe(270);
    });
  });
});

it('relue, la partie garde l’air, ses cadences et la suite', () => {
  appareiller();
  immerger();
  passer(50);
  const relu = ouvrirLeBanc({ catalogue: CAT });
  chargerSurLeBanc(relu, sauverLeBanc(banc));
  relu.setState({ catalogue: CAT });
  const suites = [banc, relu].map((b) => { banc = b; passer(30); passer(2); return [heure(), air(trajet().jauges), air(get().vessel!.jauges), ...pertes()]; });
  expect(suites).toEqual([[62, 0, 0, 1, 1], [62, 0, 0, 1, 1]]);
});

it('à plusieurs sièges, le même temps joue la même suite', () => {
  const [a, b] = get().party.map((h) => h.id);
  set({ net: { ...get().net, mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' }, slots: [1, 2, 0, 0], ownership: { [a]: 1, [b]: 2 } } });
  appareiller();
  immerger();
  passer(120);
  passer(2);
  expect([heure(), air(trajet().jauges), ...pertes()]).toEqual([62, 0, 1, 1]);
});

it('un navire sans réserve ne reçoit ni jauge ni cadence, et l’horloge n’y coupe rien', () => {
  armer(NEF);
  appareiller();
  const { jauges } = get().vessel!;
  passer(MINUTES_PER_DAY);
  expect([heure(), trajet().jauges, trajet().cadences, get().vessel!.jauges]).toEqual([MINUTES_PER_DAY, undefined, undefined, jauges]);
});

it('l’écran dit les minutes d’air et ce qui attend à zéro, en voyage et en bataille', () => {
  armer(NAUTILE, 20);
  appareiller(false);
  const attendu = { libelle: AIR.label, valeur: '20 / 60', detail: 'À 0 : Le bord suffoque' };
  expect(bord(get(), false, 1)[0].elements.find((e) => e.id === 'reserve')).toMatchObject(attendu);
  combattre();
  passerLeRound();
  const zones = zonesDeLEcran(get(), projeter(get(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(get()), null, null, []);
  const [actif] = zones['combat.actif'];
  expect(actif.type === 'entite' && actif.elements.find((e) => e.id === 'reserve')).toMatchObject(attendu);
});
