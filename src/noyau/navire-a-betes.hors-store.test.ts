/**
 * Un navire que mènent des bêtes : il va sans voile ni rames, au Dressage, à tout vent ; ses bêtes perdues, il s'arrête en mer,
 * au fleuve et en bataille, et la forteresse sombre. TOS 24 l.9-47 ; MDG 60 l.7-14, MDG 63 l.110-134 ; MSRC 27 l.5-11, MSRC 28 l.22
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { profilDeTractionSchema } from '../data/schemas/grammaire/deplacement';
import { schema as vehiculesSchema } from '../data/schemas/defs/voyage/vehicles';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { appliquerCritiqueDeNavire, drDuCritiqueDeNavire } from '../engine/shipCritical';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { cleDeDe } from '../engine/faitsDOp';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { fixtureText } from '../i18n/fixtureText';
import { sinistrerLesCoques } from './possessionsFlow';
import { garanti } from '../lib/garanti';
import { reliefEtToitureDeTest } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { applierDe } from './cascade';
import { draineCascade, jouerLInitiative } from './cascade.testkit';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { resolveQualities } from '../engine/qualities/dispatch';
import { attackEnv } from './combat/environnement';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { runEnemyAI } from './combat/tourDeLIA';
import { aiTurnLog } from './combat/journalIA';
import { areaTargets } from './combatArea';
import { mountMovement } from './mount';
import { capEnCombat } from './planDeNavire';
import { beginShipwreck } from './shipwreck';
import { ficheDuPorteur } from './ficheDuPorteur';
import { nomDuNavire } from './carriers';
import { DIR8_DELTA } from '../geometry/dir8';
import { laBeteEnJeu } from './monde/combatants';
import { provenanceDesNavires } from './planDeNavire';
import { auContact, footprintN, footprintTiles } from './monde/footprint';
import { servablePostes, stationTenue, vehiculeDeBord } from './monde/shipPostes';
import { mostArmedSide, postesPretsAFaireFeu } from './monde/shipBattery';
import { targetArc } from './monde/fireArc';
import { echelleDe } from '../geometry/grid';
import { compagnonsDuHeros } from '../engine/mountTravel';
import { isOutOfAction } from '../engine/poseDesEtats';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import type { CampaignVessel } from './etat';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { buildRiverDayCascade, continueRiverDayAfterCascade, reparationDeCommande } from './riverVoyageFlow';
import { aCoule } from './voyageEnMer/coque';
import { buildVoyageCrewStep } from './voyageEnMer/equipage';
import { combattreEnMer } from './voyageEnMer/abordage';
import { mDeCroisiere, refusDuDepartEnMer } from './voyageEnMer/croisiere';
import { navigationDuNavire, shipCrewAssignments, shipUndercrew } from './shipCrew';
import { propulsionEnJeu } from './conseilDeBord';
import { shipManeuverParams } from './shipManeuver';
import { baseHoursPerDay } from './devisDeTrajet';
import { bargeDuLivreDeTest, vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import type { Scene, SceneEntity } from './monde/scene';
import type { MapRoute, WorldMap } from './worldMap';
import { bordeeDeLIA } from './equipageEnCombat.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const [NEF, NEF_A_VOILES, HOWDAH, CHALAND, NEF_A_PONTS] = ['nef-de-test', 'nef-a-voiles-de-test', 'howdah-de-test', 'chaland-hale-de-test', 'nef-a-ponts-de-test'];
const coqueDe = { hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' as const }, manoeuvre: 0, ship: { crew: 4, longueurM: 10, capacity: 100, traits: [] } };
const attelee = { propulsion: { id: 'bete-captive' as const }, betes: { min: 1, max: 1 }, spec: 'chien', m: 6, crew: 2 };
const enMer = { ...coqueDe, voies: [{ voie: { id: 'maritime' as const } }], stations: [{ station: { id: 'pont' as const } }, { station: { id: 'attelage' as const } }] };
const FIXTURES: NonNullable<LivreDeTest['vehicles.json']> = [
  { ...vehiculeDuLivreDeTest(NEF), ...enMer, propulsions: [attelee] },
  { ...vehiculeDuLivreDeTest(NEF_A_VOILES), ...enMer, propulsions: [attelee, { propulsion: { id: 'voile' }, m: 5, crew: 1 }] },
  { ...vehiculeDuLivreDeTest(HOWDAH), ...enMer, propulsions: [{ ...attelee, perte: [{ op: 'condition', id: { id: 'naufrage' }, value: 1 }] }] },
  { ...bargeDuLivreDeTest(NEF_A_PONTS), ...enMer, propulsions: [attelee] },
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
    { id: 'coque-ennemie', kind: 'personnage', vehicule: { id: NEF_A_VOILES }, pos: { x: 1, y: 3 } },
    { id: 'corsaire', kind: 'personnage', creature: { id: 'gobelin' }, pos: { x: 1, y: 8 } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [
    { entityId: { id: 'coque-ennemie' }, camp: 'ennemis' },
    { entityId: { id: 'corsaire' }, camp: 'ennemis' },
    { entityId: { id: 'coque-campagne' }, camp: 'groupe', navireDeCampagne: true },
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

  it('sous le minimum de bras de sa propulsion, il manque de bras (MDG 56 l.107)', () => {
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

// MDG 70 l.21, l.83
it('alourdi ou la quille déchiquetée, il manœuvre au Dressage à −1 DR', () => {
  const quille = critiqueLu('navire', 'coque', 6).critique.rangee.id;
  const dressage = { id: 'dressage', spec: 'monstres-marins' } as const;
  expect([drDuCritiqueDeNavire({ conditions: [{ id: 'alourdi', value: 1 }] }, dressage, CAT), drDuCritiqueDeNavire({ conditions: [], critEntriesSuffered: [quille] }, dressage, CAT)]).toEqual([-1, -1]);
});

describe('la forteresse sombre avec sa bête (TOS 24 l.19)', () => {
  it('en mer, elle coule', () => {
    armer(HOWDAH);
    appareiller();
    expect(aCoule(get())).toBe(false);
    tuer('b1');
    finDuGeste();
    expect([aCoule(get()), etats()]).toEqual([true, ['betes-perdues', 'naufrage']]);
  });

  it('dételée sans mort, elle s’arrête sans couler', () => {
    armer(HOWDAH);
    appareiller();
    get().affecterALaStation('b1' as never, null);
    finDuGeste();
    expect([aCoule(get()), etats()]).toEqual([false, ['betes-perdues']]);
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

describe('un bateau halé descend le fleuve sans code propre (MSRC 27 l.5-11, MSRC 28 l.22)', () => {
  const journee = () => {
    set({ travelPlan: garanti(planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, CHALAND as never), FLEUVE.id, 'descente') });
    const reparable = !!reparationDeCommande(get);
    const { steps } = buildRiverDayCascade(get, set, FLEUVE);
    const { baseKm, forceDrift, sansReparateur } = get().travelPlan!.river!.day!;
    const navigation = steps.find((s) => s.kind === 'fleuveNavigation')?.teste?.skill?.id;
    const reparation = !!sansReparateur || reparable;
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
    expect([propulsionEnJeu(get, coque()).avarie.bloque, aCoule(get())]).toEqual([true, sombre]);
  });
});

describe('la bête en bataille (TOS 24 l.9-31)', () => {
  const en = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
  const jeune = (uid = 'b1') => bete(uid, 'jeune-drake-infernal');
  const couvre = (c: Combatant) => footprintTiles(c.pos!, footprintN(c, CAT));
  const auContactDe = (a: Combatant, b: Combatant) => auContact(get().scene!, a, b, CAT);
  /** La rade de `navire`, la coque adverse tirée par `leviathan` et menée par `corsaire`. */
  const deuxNavires = (navire: string, adverse: Partial<SceneEntity> = {}, corps: Partial<Scene> = {}) => {
    const s = scene(navire);
    const [campagne, ennemie, corsaire] = s.entities;
    const entities: SceneEntity[] = [
      campagne, { ...ennemie, vehicule: { id: NEF }, facing: 'S', equipage: personnagesDeScene('corsaire', 'leviathan'), ...adverse }, corsaire,
      { id: 'leviathan', kind: 'personnage', creature: { id: 'jeune-drake-infernal' }, pos: ennemie.pos, station: { id: 'attelage' }, ...(adverse.pos ? { pos: adverse.pos } : {}) },
    ];
    get().lancerLaScene({ ...s, ...corps, entities, encounters: [{ ...s.encounters![0], members: [{ entityId: { id: 'leviathan' }, camp: 'ennemis' }, ...s.encounters![0].members!] }] });
    set({ possessions: [], vessel: null });
  };
  const blesser = (c: Combatant, reste = 0) => { poserLesBlessures(c, { ...c.wounds, current: reste }); if (reste <= 0) c.dead = true; };

  it('elle se tient devant la proue, hors de la coque, à son tour, et garde le rang de personne', () => {
    armer(NEF, [jeune()]);
    const coqueEngagee = combattre();
    const b = en('b1'), marin = en(get().party[0].id);
    expect(couvre(b).some((c) => c.x === coqueEngagee.pos!.x && c.y === coqueEngagee.pos!.y)).toBe(false);
    expect([auContactDe(b, coqueEngagee), Math.min(...couvre(b).map((c) => c.x)) > coqueEngagee.pos!.x, b.offTerrain]).toEqual([true, true, false]);
    expect([get().battle!.order.includes('b1'), get().battle!.order.includes(marin.id)]).toEqual([true, false]);
    expect(coqueEngagee.crewIds).toContain('b1');
  });

  it('elle suit la coque qui avance et qui vire, et ne la quitte pas de son propre pas', () => {
    armer(NEF, [jeune()]);
    combattre();
    const [avant, cote] = [{ ...en('b1').pos! }, footprintN(en('b1'), CAT)];
    get().avancerLeNavire('coque-campagne', 1);
    expect([en('coque-campagne').pos!.x, en('b1').pos!.x - avant.x]).toEqual([7, 1]);
    get().virerLeNavire('coque-campagne', 2);
    expect(en('b1').pos!.y).toBe(en('coque-campagne').pos!.y + 1);
    get().virerLeNavire('coque-campagne', 4);
    expect(en('b1').pos!.y + cote).toBe(en('coque-campagne').pos!.y);
    expect(mountMovement(get().battle!, en('b1'), echelleDe(get().scene), CAT)).toBe(0);
    blesser(en('coque-campagne'));
    expect(mountMovement(get().battle!, en('b1'), echelleDe(get().scene), CAT)).toBeGreaterThan(0);
  });

  it('un navire à ponts la mène de même, jamais sur ses ponts', () => {
    mouiller(NEF_A_PONTS);
    get().lancerLaScene({ ...scene(NEF_A_PONTS), metresPerTile: 2, dimensions: { w: 40, h: 30 }, layers: [{ z: 0, tiles: Array.from({ length: 1200 }, () => 'eau') }],
      entities: scene(NEF_A_PONTS).entities.map((e) => (e.id === 'coque-campagne' ? { ...e, pos: { x: 14, y: 14 } } : e)) });
    armer(NEF_A_PONTS, [jeune()]);
    combattre();
    const horsDuBord = () => {
      const { cases, flottaison } = provenanceDesNavires(get().scene!, CAT);
      return couvre(en('b1')).every((c) => !cases.has(`${c.x},${c.y},0`) && !flottaison.has(`${c.x},${c.y},0`));
    };
    const depart = { ...en('b1').pos! };
    expect([horsDuBord(), depart.x > 14]).toEqual([true, true]);
    expect(get().avancerLeNavire('coque-campagne', 2)).toBe(2);
    expect([en('b1').pos!.x - depart.x, horsDuBord()]).toEqual([2, true]);
    get().virerLeNavire('coque-campagne', 4);
    expect([en('b1').pos!.x < depart.x, horsDuBord()]).toEqual([true, true]);
  });

  it('elle n’est ni un marin ni sous le couvert de la coque', () => {
    armer(NEF, [jeune()]);
    const c = combattre();
    const tous = get().battle!.combatants;
    expect(shipCrewAssignments(c, tous, 'manoeuvre', { id: 'dressage' }, CAT).map((a) => a.crew.id)).not.toContain('b1');
    expect(shipUndercrew(get, c, tous)).toEqual(shipUndercrew(get, { ...c, crewIds: c.crewIds!.filter((id) => id !== 'b1') }, tous));
    expect([vehiculeDeBord(tous, en('b1'), CAT), stationTenue(tous, en('b1'), CAT)?.id]).toEqual([undefined, 'attelage']);
    const tir = attackEnv(get, en('corsaire'), en('b1'), garanti(en('corsaire').weapons[0], 'corsaire', 'arme'));
    expect(tir.env.some((l) => 'source' in l && JSON.stringify(l.source).includes('couvert'))).toBe(false);
  });

  it('la coque percée ou son équipage touché, elle n’encaisse rien', () => {
    armer(NEF, [jeune()]);
    const c = combattre();
    const equipage = [en('b1')];
    const eclats = critiqueLu('navire', 'coque', 1);
    appliquerCritiqueDeNavire(c, equipage, { ...eclats, shrapnel: 6 }, idsDeTest, null, { shrapnelHit: [{ op: 'wounds', amount: 3 }], des: new Map() }, CAT);
    const heros = get().party[0], arme = { ...garanti(en(heros.id).weapons[0], heros.id, 'arme'), qualities: [{ id: 'explosion', value: 3 }] };
    const [explosion] = resolveQualities(arme, CAT);
    const victimes = areaTargets(get().scene, get().battle!.combatants, echelleDe(get().scene), () => [en('b1'), en(heros.id)])(explosion)(
      { primaryTarget: c }, CAT);
    expect([en('b1').wounds.current, victimes.map((v) => v.id)]).toEqual([en('b1').wounds.max, [heros.id]]);
  });

  it('un Critique à l’Équipage tombe sur un marin, jamais sur elle', () => {
    armer(NEF, [jeune()]);
    const c = combattre();
    draineCascade(get);
    c.crewIds = ['b1', get().party[0].id];
    const tireur = en('corsaire'), weapon = garanti(tireur.weapons[0], tireur.id, 'arme');
    const jet = { label: 'CC', base: 60, modifier: 0, target: 60, roll: 43, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const };
    const coup = { mode: 'melee' as const, weapon, res: toucheAuJetPose(tireur, c, weapon, jet, 2, { deFace: false }, false) };
    subirLesCritiques(banc, { coqueId: c.id, auteurId: tireur.id, file: ['aTirer'], coup: { ctx: { attackerId: tireur.id, attackerKind: tireur.camp, weapon: dataLabel(weapon.label), coup }, lieu: 'corps', origine: 'coup-critique' } }, { localisation: 5 });
    draineCascade(get);
    expect(get().battle!.log.flatMap(({ entree }) => (entree.sorte === 'critiqueDeNavire' && 'marin' in entree.critique ? [entree.critique.marin] : []))).toEqual([get().party[0].label]);
    expect(en('b1').wounds.current).toBe(en('b1').wounds.max);
  });

  it('l’équipage tué, le navire est pris bien qu’elle vive ; coulé, elle reste à l’eau et garde son tour', () => {
    deuxNavires(NEF);
    combattre();
    const [ordre, leviathan] = [get().battle!.order, en('leviathan')];
    expect([ordre.includes('leviathan'), auContactDe(leviathan, en('coque-ennemie'))]).toEqual([true, true]);
    blesser(en('corsaire'));
    checkBattleOver(get, set);
    expect([en('coque-ennemie').exitReason, isOutOfAction(leviathan, CAT), get().battle?.over]).toEqual(['prise', false, null]);

    deuxNavires(NEF);
    combattre();
    blesser(en('coque-ennemie'));
    checkBattleOver(get, set);
    expect([en('corsaire').exitReason, isOutOfAction(en('leviathan'), CAT), get().battle!.order.includes('leviathan')]).toEqual(['naufrage', false, true]);
  });

  it('visée et tuée, elle arrête son navire au Round même', () => {
    deuxNavires(NEF);
    combattre();
    blesser(en('leviathan'));
    checkBattleOver(get, set);
    expect([en('coque-ennemie').conditions.map((e) => e.id), en('coque-ennemie').exitReason, shipManeuverParams(en('coque-ennemie'), 'maritime', CAT).propulsionBloquee]).toEqual([['betes-perdues'], undefined, true]);
  });

  it('en combat à terre, la bête attelée reste à l’eau ; dételée, elle accompagne son maître', () => {
    armer(NEF, [jeune()]);
    const [maitre] = get().party;
    expect(compagnonsDuHeros(maitre, get().possessions, CAT)).toEqual([]);
    get().affecterALaStation('b1', null);
    expect(compagnonsDuHeros(maitre, get().possessions, CAT).map((x) => x.bete.uid)).toEqual(['b1']);
  });

  it('relue au milieu, la bataille la garde à sa place, et elle suit encore', () => {
    mouiller('avant-coureur');
    armer('avant-coureur', [jeune()]);
    combattre();
    get().avancerLeNavire('coque-campagne', 1);
    const [pos, ordre] = [{ ...en('b1').pos! }, get().battle!.order];
    const save = sauverLeBanc(banc);
    set({ battle: null });
    chargerSurLeBanc(banc, save);
    expect([en('b1').pos, get().battle!.order]).toEqual([pos, ordre]);
    get().virerLeNavire('coque-campagne', 4);
    expect(en('b1').pos!.x).toBeLessThan(en('coque-campagne').pos!.x);
  });

  it('deux bœufs halent leur bateau depuis la berge ; l’un tombé, il s’arrête', () => {
    mouiller(CHALAND);
    const tiles = Array.from({ length: 144 }, (_, i) => ([4, 5].includes(Math.floor(i / 12)) ? 'herbe' : 'eau'));
    get().lancerLaScene({ ...scene(CHALAND), layers: [{ z: 0, tiles }] });
    armer(CHALAND, [bete('b1', 'boeuf'), bete('b2', 'boeuf')]);
    const c = combattre();
    expect(['b1', 'b2'].map((id) => couvre(en(id)).every((k) => [4, 5].includes(k.y)))).toEqual([true, true]);
    expect(en('b1').pos).not.toEqual(en('b2').pos);
    checkBattleOver(get, set);
    expect(c.conditions).toEqual([]);
    tuer('b2');
    checkBattleOver(get, set);
    expect(c.conditions.map((e) => e.id)).toEqual(['betes-perdues']);
  });

  const CANONS = (['tribord', 'babord', 'proue'] as const).map((side) => ({ engin: { id: 'canon-moyen' as const }, side, munitions: { 'boulet-et-poudre': 12 }, selectedAmmo: { id: 'boulet-et-poudre' as const } }));
  const auTourDe = (id: string) => {
    if (get().pendingRoundStart) get().fenetreValider('debutDuRound');
    draineCascade(get);
    const { battle } = get();
    set({ battle: { ...battle!, turn: battle!.order.indexOf(id) } });
    runEnemyAI(get, set, id);
  };
  const gestes = () => get().battle!.log.flatMap(({ entree }) => (entree.sorte === 'geste' ? [entree.geste] : []));
  const bordees = () => gestes().flatMap((g) => (g.verbe === 'lacherLaBordee' ? [g.cible.id] : []));

  it.each([['b1', 1, 0], ['coque-campagne', 0, 1]])('l’IA d’un navire tire sur %s, celle dont la bordée emporte le plus', (visee, bete1, coque1) => {
    get().lancerLaScene({ ...scene(NEF), entities: scene(NEF).entities.map((e) => (e.id === 'coque-ennemie' ? { ...e, pos: { x: 1, y: 6 }, facing: 'S', postes: CANONS, equipage: personnagesDeScene('corsaire') } : e)) });
    armer(NEF, [jeune()]);
    combattre();
    en('corsaire').shipRole = 'artilleur';
    if (bete1) poserLesBlessures(en('b1'), { ...en('b1').wounds, current: 1 });
    if (coque1) poserLesBlessures(en('coque-campagne'), { ...en('coque-campagne').wounds, current: 1 });
    auTourDe('coque-ennemie');
    expect(bordees()).toEqual([visee]);
  });

  it('le joueur la vise de sa bordée', () => {
    deuxNavires(NEF, { pos: { x: 6, y: 1 }, facing: 'E' });
    get().lancerLaScene({ ...get().scene!, entities: get().scene!.entities.map((e) => (e.id === 'coque-campagne' ? { ...e, postes: CANONS } : e)) });
    combattre();
    jouerLInitiative(get);
    expect(bordeeDeLIA(banc, en('coque-campagne'), 'leviathan')).toBe(true);
    expect(bordees()).toEqual(['leviathan']);
  });

  it.each([[true, 'coque-campagne'], [false, 'soldat-de-test']])('à son tour, elle mord la coque adverse, ou un corps à l’eau (%s, %s)', (coqueAuContact, cible) => {
    deuxNavires(NEF, { pos: coqueAuContact ? { x: 2, y: 6 } : { x: 2, y: 9 }, facing: 'E' });
    combattre();
    const [heros] = get().party;
    if (!coqueAuContact) {
      en('coque-campagne').crewIds = en('coque-campagne').crewIds!.filter((id) => id !== heros.id);
      en(heros.id).pos = { x: 6, y: 9 };
    }
    auTourDe('leviathan');
    expect(aiTurnLog().slice(-1)[0]).toMatchObject({ id: 'leviathan', action: `melee ${cible}` });
  });

  it('au contact d’un pont, elle n’entre pas dans l’abordage ; à la bataille suivante, elle est devant la proue', () => {
    armer(NEF, [jeune()]);
    appareiller();
    combattreEnMer(get, set, { op: 'combatEnMer', adversaire: { id: 'gobelin', count: 1 } }, 'Assaut');
    checkBattleOver(get, set);
    const surLePont = get().battle!.combatants;
    expect([surLePont.map((c) => c.id).includes('b1'), surLePont.filter((c) => c.conditions.some((e) => e.id === 'betes-perdues')), get().possessions.map((p) => laBeteEnJeu(get(), garanti(p.nature === 'bete' ? p : null, p.uid, 'bête')).station)]).toEqual([false, [], ['attelage']]);
    for (const c of surLePont) if (c.camp === 'ennemis') blesser(c);
    checkBattleOver(get, set);
    set({ battle: null, travelPlan: null });
    get().entrerDansLaScene(scene(NEF));
    const c = combattre();
    expect([auContactDe(en('b1'), c), c.conditions]).toEqual([true, []]);
  });

  it.each([['moissonneur-funeste', 'drake-infernal', undefined], ['forteresse-de-mort', 'dragon-des-mers', 'naufrage'], ['avant-coureur', 'jeune-drake-infernal', undefined]] as const)('%s : sa bête tuée en bataille', (navire, animal, sort) => {
    mouiller(navire);
    armer(navire, [bete('b1', animal)]);
    const c = combattre();
    expect([auContactDe(en('b1'), c), get().battle!.order.includes('b1')]).toEqual([true, true]);
    blesser(en('b1'));
    checkBattleOver(get, set);
    expect(c.conditions.map((e) => e.id)).toEqual(['betes-perdues', ...(sort ? [sort] : [])]);
  });

  it('surgi à son avantage de position, le navire a sa bête devant sa proue', () => {
    deuxNavires(NEF, { pos: { x: 6, y: 1 }, postes: CANONS });
    get().lancerLaScene({ ...get().scene!, encounters: [{ ...get().scene!.encounters![0], surprise: 'groupe' }] });
    combattre();
    draineCascade(get);
    const [h, b, d] = [en('coque-ennemie').pos!, en('leviathan').pos!, DIR8_DELTA[capEnCombat(get(), 'coque-ennemie')!]];
    expect(gestes().map((g) => g.verbe)).toContain('surgir');
    expect((b.x + 1 - h.x) * d.gx + (b.y + 1 - h.y) * d.gy).toBeGreaterThan(0);
    expect(targetArc(capEnCombat(get(), 'coque-ennemie')!, { x: en('coque-campagne').pos!.x - h.x, y: en('coque-campagne').pos!.y - h.y }), 'son bord le plus armé en batterie').toBe(mostArmedSide(postesPretsAFaireFeu(en('coque-ennemie'))));
    expect(servablePostes(get().scene, en('leviathan'), get().battle!.combatants, CAT)).toEqual([]);
  });

  it('le navire de campagne perdu en mer, sa bête lui survit, dételée ; celle du bord sombre avec lui', () => {
    armer(NEF, [jeune(), bete('b2', 'chien')]);
    get().affecterALaStation('b2', null);
    appareiller();
    beginShipwreck(get, set, {});
    draineCascade(get);
    expect(get().vessel).toBeNull();
    expect(get().possessions.map((p) => [p.uid, p.destroyed ?? false, laBeteEnJeu(get(), garanti(p.nature === 'bete' ? p : null, p.uid, 'bête')).station])).toEqual([['b1', false, undefined], ['b2', true, undefined]]);
  });

  it('le navire de campagne perdu à quai, sa bête reste, dételée', () => {
    armer(NEF, [jeune()]);
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A') } });
    sinistrerLesCoques(get, set, 100, new Map([[cleDeDe(0, 'coque'), 1]]), { libelle: fixtureText('Incendie du port') });
    expect(get().vessel).toBeNull();
    expect(get().possessions.map((p) => [p.destroyed ?? false, laBeteEnJeu(get(), garanti(p.nature === 'bete' ? p : null, p.uid, 'bête')).station])).toEqual([[false, undefined]]);
  });

  it('sa fiche dit le navire qu’elle tire, en bataille et hors bataille', () => {
    deuxNavires(NEF);
    armer(NEF, [jeune()]);
    expect(ficheDuPorteur(get(), 'b1')?.tire).toBe(nomDuNavire(get().vessel!, CAT));
    combattre();
    expect(['b1', 'leviathan', get().party[0].id].map((id) => ficheDuPorteur(get(), id)?.tire)).toEqual([en('coque-campagne').label, en('coque-ennemie').label, undefined]);
  });

  it('sa bête tuée, le navire qui porte aussi des voiles continue en bataille', () => {
    mouiller(NEF_A_VOILES);
    armer(NEF_A_VOILES, [jeune()]);
    const c = combattre();
    blesser(en('b1'));
    checkBattleOver(get, set);
    expect([c.conditions.map((e) => e.id), propulsionEnJeu(get, c)]).toMatchObject([['betes-perdues'], { propulsion: { id: 'voile' }, avarie: { bloque: false } }]);
  });

  it('deux navires, chacun sa bête, l’IA des deux côtés', () => {
    deuxNavires(NEF, { pos: { x: 1, y: 6 }, facing: 'E', postes: CANONS });
    armer(NEF, [jeune()]);
    get().ensemencerLeTirage(7);
    combattre();
    for (const c of get().battle!.combatants) if (c.camp === 'groupe') c.aiControlled = true;
    const tours = new Set<string>();
    for (let i = 0; i < 4000 && get().battle && !get().battle!.over; i++) {
      if (get().pendingRoundStart) get().fenetreValider('debutDuRound');
      const { battle } = get();
      if (battle) tours.add(battle.order[battle.turn]);
      draineCascade(get);
      banc.avancer(100);
      const c = get().battle?.combatants ?? [];
      for (const [b, h] of [['b1', 'coque-campagne'], ['leviathan', 'coque-ennemie']]) {
        const [bte, coq] = [c.find((x) => x.id === b), c.find((x) => x.id === h)];
        if (bte && coq && !isOutOfAction(bte, CAT) && !isOutOfAction(coq, CAT) && !coq.exitReason) expect(auContactDe(bte, coq), `${b} ${JSON.stringify([bte.pos, coq.pos])}`).toBe(true);
      }
    }
    expect([...tours]).toEqual(expect.arrayContaining(['b1', 'leviathan', 'coque-campagne', 'coque-ennemie']));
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

  it('un navire sans Encombrement propre : il pèse sur son renflouage (MDG 67 l.9)', () => {
    expect(refus({ enc: undefined })).toEqual(['un navire sans Encombrement propre ne se renfloue pas à son poids']);
  });
});
