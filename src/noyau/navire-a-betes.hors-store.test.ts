/**
 * Un navire que mènent des bêtes : il va sans voile ni rames, au Dressage, à tout vent ; ses bêtes perdues, il s'arrête en mer,
 * au fleuve et en bataille, et la forteresse sombre. TOS 24 l.9-47 ; MDG 13 l.17-24, l.274-298 ; MSRC 07 l.11-17, l.38
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { profilDeTractionSchema } from '../data/schemas/grammaire/deplacement';
import { schema as vehiculesSchema } from '../data/schemas/defs/vehicles';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { drFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { reliefEtToitureDeTest } from '../scenes/test-fixture';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { applierDe } from './cascade';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combatFlow';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import type { CampaignVessel } from './etat';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { buildRiverDayCascade, continueRiverDayAfterCascade } from './riverVoyageFlow';
import { aCoule, buildVoyageCrewStep, mDeCroisiere, refusDuDepartEnMer } from './seaVoyageFlow';
import { navigationDuNavire, propulsionEnJeu, shipUndercrew } from './shipCrew';
import { shipManeuverParams } from './shipManeuver';
import { baseHoursPerDay } from './travelFlow';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import type { Scene } from './monde/scene';
import type { MapRoute, WorldMap } from './worldMap';

const [NEF, NEF_A_VOILES, HOWDAH, CHALAND] = ['nef-de-test', 'nef-a-voiles-de-test', 'howdah-de-test', 'chaland-hale-de-test'];
const coqueDe = { hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' as const }, manoeuvre: 0, ship: { crew: 4, lengthM: 10, capacity: 100, traits: [] } };
const attelee = { propulsion: { id: 'bete-captive' as const }, betes: { min: 1, max: 1 }, spec: 'chien', m: 6, crew: 2 };
const enMer = { ...coqueDe, voies: [{ voie: { id: 'maritime' as const } }], stations: [{ station: { id: 'pont' as const } }, { station: { id: 'attelage' as const } }] };
const FIXTURES: NonNullable<LivreDeTest['vehicles.json']> = [
  { ...vehiculeDuLivreDeTest(NEF), ...enMer, propulsions: [attelee] },
  { ...vehiculeDuLivreDeTest(NEF_A_VOILES), ...enMer, propulsions: [attelee, { propulsion: { id: 'voile' }, m: 5, crew: 1 }] },
  { ...vehiculeDuLivreDeTest(HOWDAH), ...enMer, propulsions: [{ ...attelee, perte: [{ op: 'condition', id: { id: 'naufrage' }, value: 1 }] }] },
  { ...vehiculeDuLivreDeTest(CHALAND), ...enMer, voies: [{ voie: { id: 'fluvial' } }], propulsions: [{ propulsion: { id: 'attelage' }, betes: { min: 2, max: 4 }, m: 3, crew: 1 }] },
];
const LIVRE = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
const CAT = catalogueDeTest({ ...LIVRE, 'vehicles.json': [...LIVRE['vehicles.json']!, ...FIXTURES] });

const route = (id: string, corps: Partial<MapRoute>): MapRoute => ({ id, a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: ['mer'], perilDie: 0, ...corps } as MapRoute);
const MER = route('mer', { voie: { id: 'maritime' }, seaHeading: 'est' });
const FLEUVE = route('fleuve', { voie: { id: 'fluvial' }, modes: [CHALAND] as never });
const carte: WorldMap = {
  id: 'm', label: 'Eaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [MER, FLEUVE],
};
const scene = (vehicleId: string): Scene => ({
  type: 'scene', id: 's', label: 'Bataille navale', metresPerTile: 5, dimensions: { w: 12, h: 12 }, ...reliefEtToitureDeTest(),
  layers: [{ z: 0, tiles: Array.from({ length: 144 }, () => 'eau') }],
  entities: [
    { id: 'coque-campagne', kind: 'personnage', vehicule: { id: vehicleId }, pos: { x: 6, y: 6 }, facing: 'E' },
    { id: 'coque-ennemie', kind: 'personnage', vehicule: { id: NEF_A_VOILES }, pos: { x: 1, y: 1 } },
    { id: 'corsaire', kind: 'personnage', creature: { id: 'gobelin' }, pos: { x: 1, y: 8 } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [
    { entityId: { id: 'coque-ennemie' }, side: 'ennemi' },
    { entityId: { id: 'corsaire' }, side: 'ennemi' },
    { entityId: { id: 'coque-campagne' }, side: 'allie', navireDeCampagne: true },
  ] }],
} as unknown as Scene);

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const vaisseau = (vehicleId: string): CampaignVessel => ({ uid: 'nef-1', vehicleId, jauges: moralDeTest() });
const bete = (uid: string, id: string): Possession => ({ uid, nature: 'bete', ownerId: get().party[0].id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id } } as unknown as Possession);
const etats = () => (get().vessel?.conditions ?? []).map((e) => e.id);
/** La fin de chaque verbe du jeu (`partie.ts`, `appeler`). */
const finDuGeste = () => constaterLesMisesHorsDeCombat(get, set);
const atteler = (...uids: string[]) => { for (const uid of uids) get().affecterALaStation(uid as never, 'attelage'); finDuGeste(); };
/** `vehicleId` au groupe et ses bêtes à l'attelage. */
const armer = (vehicleId: string, betes: Possession[] = [bete('b1', 'chien')]) => {
  set({ vessel: vaisseau(vehicleId), possessions: betes });
  atteler(...betes.map((b) => b.uid));
};
const tuer = (uid: string) => {
  const engagee = get().battle?.combatants.find((x) => x.id === uid);
  if (engagee) engagee.dead = true;
  else set({ possessions: get().possessions.map((p) => (p.uid === uid && p.nature === 'bete' ? { ...p, destroyed: true, corps: { ...p.corps, dead: true } } : p)) });
};
const appareiller = () => set({ travelPlan: planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER)! });
const sousLeVent = (vent: string, windFrom = 'est') => {
  const plan = garanti(get().travelPlan, MER.id, 'traversée');
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, modeToday: undefined, weather: { ...plan.sea!.weather!, vent }, windFrom } } as never });
};
const coque = (): Combatant => garanti(get().travelPlan?.vehicle, 'trajet', 'coque du trajet');
const milles = (): number => {
  const step = garanti(buildVoyageCrewStep(get, 'progression', 'equipage-progression' as never), 'progression', 'Test de Progression');
  const joue = { ...step, result: drFixe(1) } as never;
  applierDe('equipage-progression')!(get, set, joue, undefined, { steps: [joue], index: 0 });
  return get().travelPlan!.sea!.milesToday!;
};
const combattre = (): Combatant => {
  get().lancerLeCombat('enc');
  return garanti(get().battle!.combatants.find((c) => c.id === 'coque-campagne'), 'coque-campagne', 'coque engagée');
};

/** Le port où mouille `vehicleId`, et deux héros qui savent mener ses bêtes. */
const mouiller = (vehicleId: string) => {
  get().lancerLaScene(scene(vehicleId));
  const dressage = (spec: string) => ({ id: 'dressage', spec, characteristic: 'intelligence', advances: 20 });
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2).map((h) => ({ ...h, skills: [...h.skills.filter((s) => s.id !== 'dressage'), dressage('chien'), dressage('monstres-marins'), { id: 'conduite-d-attelage', characteristic: 'agilite', advances: 20 }] })) as Combatant[],
    battle: null, travelPlan: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480, vessel: null, possessions: [],
  });
};

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  mouiller(NEF);
});

describe('il va sans voile ni rames, au Dressage (TOS 24 l.11)', () => {
  it.each([['calme-plat', 'est'], ['brise-fraiche', 'est'], ['brise-fraiche', 'ouest']])('sous %s du %s, sa journée fait la même distance', (vent, de) => {
    armer(NEF);
    appareiller();
    sousLeVent(vent, de);
    expect(propulsionEnJeu(get, coque())).toMatchObject({ m: 6, crew: 2, propulsion: { id: 'bete-captive' }, avarie: { bloque: false } });
    const step = garanti(buildVoyageCrewStep(get, 'progression', 'equipage-progression' as never), 'progression', 'Test');
    expect(step.participants!.map((p) => p.teste?.skill)).toContainEqual({ id: 'dressage', spec: 'chien' });
    const auVent = milles();
    sousLeVent('calme-plat');
    expect([auVent > 0, milles()]).toEqual([true, auVent]);
  });

  it('sous le minimum de bras de sa propulsion, il manque de bras (MDG 12 l.303)', () => {
    armer(NEF);
    appareiller();
    const plein = shipUndercrew(get, coque(), get().party);
    set({ party: get().party.slice(0, 1) });
    expect(shipUndercrew(get, coque(), get().party)).not.toEqual(plein);
  });
});

describe('ses bêtes perdues, il s’arrête (TOS 24 l.11)', () => {
  it('sans bête à l’attelage il n’appareille pas, remis en bêtes il repart', () => {
    set({ vessel: vaisseau(NEF), possessions: [bete('b1', 'chien')] });
    finDuGeste();
    expect([etats(), refusDuDepartEnMer(get, 'maritime')]).toEqual([['betes-perdues'], { motif: 'immobile' }]);
    atteler('b1');
    expect([etats(), refusDuDepartEnMer(get, 'maritime')]).toEqual([[], null]);
  });

  it('en mer, la bête morte le laisse encalminé, et la sauvegarde le relit ainsi', () => {
    armer('moissonneur-funeste', [bete('b1', 'drake-infernal')]);
    appareiller();
    expect(milles()).toBeGreaterThan(0);
    tuer('b1');
    finDuGeste();
    finDuGeste();
    expect([etats(), milles(), mDeCroisiere(get().vessel!, 'maritime', CAT)]).toEqual([['betes-perdues'], 0, 0]);
    const save = sauverLeBanc(banc);
    set({ vessel: vaisseau(NEF), possessions: [], travelPlan: null });
    chargerSurLeBanc(banc, save);
    finDuGeste();
    expect([etats(), propulsionEnJeu(get, coque()).avarie.bloque]).toEqual([['betes-perdues'], true]);
  });

  it('doté de voiles, il continue à la voile', () => {
    armer(NEF_A_VOILES);
    appareiller();
    expect(navigationDuNavire(get, coque())).toEqual({ id: 'dressage', spec: 'chien' });
    tuer('b1');
    finDuGeste();
    expect([propulsionEnJeu(get, coque()).propulsion.id, propulsionEnJeu(get, coque()).avarie.bloque]).toEqual(['voile', false]);
  });

  it('en bataille, la bête morte bloque la coque, et la coque engagée garde l’État', () => {
    armer(NEF);
    const engagee = combattre();
    checkBattleOver(get, set);
    expect([engagee.conditions.map((e) => e.id), shipManeuverParams(engagee, 'maritime', CAT)]).toEqual([[], expect.objectContaining({ baseM: 6, competence: { id: 'dressage', spec: 'chien' }, propulsionBloquee: false })]);
    tuer('b1');
    checkBattleOver(get, set);
    expect([engagee.conditions.map((e) => e.id), shipManeuverParams(engagee, 'maritime', CAT).propulsionBloquee]).toEqual([['betes-perdues'], true]);
  });
});

// MDG 13 l.672, l.736
it('alourdi ou la quille déchiquetée, il manœuvre au Dressage à −1 DR', () => {
  const quille = critiqueLu('navire', 'coque', 6).critique.rangee.id;
  const dressage = { id: 'dressage', spec: 'monstres-marins' } as const;
  expect([drDuCritiqueDeNavire({ conditions: [{ id: 'alourdi', value: 1 }] }, dressage, CAT), drDuCritiqueDeNavire({ conditions: [], critEntriesSuffered: [quille] }, dressage, CAT)]).toEqual([-1, -1]);
});

describe('la forteresse sombre avec sa bête (TOS 24 l.19)', () => {
  it('en mer, elle coule', () => {
    armer(HOWDAH);
    appareiller();
    expect(aCoule(get)).toBe(false);
    tuer('b1');
    finDuGeste();
    expect([aCoule(get), etats()]).toEqual([true, ['betes-perdues', 'naufrage']]);
  });

  it('dételée sans mort, elle s’arrête sans couler', () => {
    armer(HOWDAH);
    appareiller();
    get().affecterALaStation('b1' as never, null);
    finDuGeste();
    expect([aCoule(get), etats()]).toEqual([false, ['betes-perdues']]);
  });

  it('en bataille, elle sombre avec son bord', () => {
    mouiller(HOWDAH);
    armer(HOWDAH);
    const engagee = combattre();
    tuer('b1');
    checkBattleOver(get, set);
    expect(engagee.conditions.map((e) => e.id)).toEqual(['betes-perdues', 'naufrage']);
    expect(get().battle).toBeNull();
  });
});

describe('un bateau halé descend le fleuve sans code propre (MSRC 07 l.11-17, l.38)', () => {
  const journee = () => {
    set({ travelPlan: garanti(planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, CHALAND as never), FLEUVE.id, 'descente') });
    const { steps } = buildRiverDayCascade(get, set, FLEUVE);
    const { baseKm, forceDrift, sansReparateur } = get().travelPlan!.river!.day!;
    const navigation = steps.find((s) => s.kind === 'fleuveNavigation')?.teste?.skill?.id;
    const reparation = !!sansReparateur || steps.some((s) => s.kind === 'fleuveReparationDeCommande');
    continueRiverDayAfterCascade(get, set);
    return { m: baseKm / baseHoursPerDay(get().worldMap!), forceDrift, navigation, reparation };
  };

  it('deux bœufs le tirent à la Conduite d’attelage ; un seul, il dérive et rien ne le répare', () => {
    armer(CHALAND, [bete('b1', 'boeuf'), bete('b2', 'boeuf')]);
    expect(journee()).toEqual({ m: 3, forceDrift: false, navigation: 'conduite-d-attelage', reparation: false });
    set({ travelPlan: null });
    tuer('b2');
    finDuGeste();
    expect([etats(), journee()]).toEqual([['betes-perdues'], { m: 3, forceDrift: true, navigation: 'conduite-d-attelage', reparation: false }]);
  });
});

describe('les trois navires de Temple of Spite', () => {
  it.each([['moissonneur-funeste', 'drake-infernal', 6, 2, false], ['forteresse-de-mort', 'dragon-des-mers', 6, 2, true], ['avant-coureur', 'jeune-drake-infernal', 4, 1, false]] as const)('%s', (navire, animal, m, crew, sombre) => {
    armer(navire, [bete('b1', animal)]);
    appareiller();
    sousLeVent('calme-plat');
    expect(propulsionEnJeu(get, coque())).toMatchObject({ m, crew, competence: { id: 'dressage', spec: 'monstres-marins' }, avarie: { bloque: false } });
    tuer('b1');
    finDuGeste();
    expect([propulsionEnJeu(get, coque()).avarie.bloque, aCoule(get)]).toEqual([true, sombre]);
  });
});

describe('ce que le schéma refuse', () => {
  const profil = (p: object) => parserSousCatalogue(profilDeTractionSchema, { propulsion: { id: 'bete-captive' }, betes: { min: 1, max: 1 }, spec: 'chien', ...p }, CAT).success;
  const vehicule = (over: object) => parserSousCatalogue(vehiculesSchema as never, [{ ...FIXTURES[0], source: { book: 'livre-de-base', page: 1 }, ...over }], CAT) as { success: boolean; error?: { issues: { message: string }[] } };
  const refus = (over: object) => vehicule(over).error?.issues.map((i) => i.message.split(' : ')[1]);

  it('un Mouvement sans équipage, une perte sans Mouvement', () => {
    expect([{ m: 6, crew: 2 }, {}, { m: 6 }, { crew: 2 }, { perte: [{ op: 'condition', id: { id: 'naufrage' }, value: 1 }] }].map(profil)).toEqual([true, true, false, false, false]);
  });

  it('un navire à bêtes sans station, ou sans Mouvement', () => {
    expect(vehicule({}).error?.issues).toBeUndefined();
    expect(refus({ stations: [{ station: { id: 'pont' } }] })).toEqual(['la propulsion « bete-captive » exige la station « attelage »']);
    expect(refus({ propulsions: [{ propulsion: { id: 'bete-captive' }, betes: { min: 1, max: 1 }, spec: 'chien' }] })).toEqual(['la propulsion « bete-captive » d’un navire exige son Mouvement']);
  });
});
