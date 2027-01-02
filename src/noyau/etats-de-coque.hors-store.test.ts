/**
 * Les États d'une coque pèsent sur son Mouvement, durent et passent d'un cadre à l'autre : catalogue de fixture, gestes du
 * noyau. MDG 69 l.15, MDG 70 l.19-25, l.49-102 ; MSRC 28 l.22, MSRC 29 l.29-61
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { ConditionInstance, Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { projeterLesEtats } from '../engine/conditions';
import { drDuCritiqueDeNavire, propulsionAvarieeDuNavire } from '../engine/shipCritical';
import { TIME_COST } from '../engine/timeCost';
import { garanti } from '../lib/garanti';
import { reliefEtToitureDeTest } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { fixtureText } from '../i18n/fixtureText';
import { applierDe } from './cascade';
import { finalizeBattle } from './combat/victoire';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { avecLaPosition } from './compagnies';
import type { CampaignVessel } from './etat';
import { appliquerAuNavire } from './navireOps';
import { planDeDescente, planEnMer } from './aubeDeVoyage.testkit';
import { mDeCroisiere, refusDAppareiller } from './voyageEnMer/croisiere';
import { voyageShip } from './voyageEnMer/coque';
import { buildRiverDayCascade } from './riverVoyageFlow';
import { vitesseDeDescente } from './etatDeLaDescente';
import { applyShipManeuver, deriveManeuver, deriveManeuverFromCrew, shipManeuverParams } from './shipManeuver';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import type { Scene } from './monde/scene';
import type { MapRoute, WorldMap } from './worldMap';

const NEF = 'nef-de-fixture';
const VOILES_LACHES = 'voiles-laches-de-fixture';
const LOURD = 'lourd-de-fixture';
const ENLISE = 'enlise-de-fixture';
const GRIPPE = 'grippe-de-fixture';
const BRASIER = 'brasier-de-fixture';
const INFILTRE = 'infiltre-de-fixture';
const EPHEMERE = 'ephemere-de-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const etat = (id: string, corps: object) => ({ id, type: 'etats', label: id, desc: 'État de test.', source: SOURCE, marqueCouleur: '#779966', ...corps });

const CAT = (() => {
  const base = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
  return catalogueDeTest({
    ...base,
    'etats.json': [...base['etats.json']!,
      etat(VOILES_LACHES, { persistsAfterCombat: true, localisation: { id: 'greement' }, passive: [{ op: 'moveScale', num: 0, den: 1 }] }),
      etat(LOURD, { persistsAfterCombat: true, passive: [{ op: 'moveMod', mod: -1 }, { op: 'skillDRBonus', skill: { id: 'voile' }, bonus: -1 }] }),
      etat(GRIPPE, { persistsAfterCombat: true, passive: [{ op: 'skillDRBonus', skill: { id: 'metier', spec: 'ingenieur' }, bonus: -1 }] }),
      etat(ENLISE, { persistsAfterCombat: true, passive: [{ op: 'moveScale', num: 0, den: 1 }] }),
      etat(BRASIER, { persistsAfterCombat: true, effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true }] } } }] }),
      etat(INFILTRE, { persistsAfterCombat: true, effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: LOURD }, value: 1 }] } } }] }),
      etat(EPHEMERE, {}),
    ],
    'vehicles.json': [...base['vehicles.json']!, {
      ...vehiculeDuLivreDeTest(NEF), voies: [{ voie: { id: 'maritime' } }, { voie: { id: 'fluvial' } }],
      hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' },
      manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] },
      propulsions: [{ propulsion: { id: 'voile' }, m: 8, crew: 2 }, { propulsion: { id: 'avirons' }, m: 4, crew: 1 }],
    }],
  } as never);
})();

const route = (id: string, corps: Partial<MapRoute>): MapRoute => ({ id, a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 5000, modes: ['mer'], ...corps } as MapRoute);
const MER = route('mer', { voie: { id: 'maritime' }, seaHeading: 'est' });
const FLEUVE = route('fleuve', { voie: { id: 'fluvial' }, modes: ['barge-fluviale'] });
const carte: WorldMap = {
  id: 'm', label: 'Eaux',
  places: [
    { id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Aval', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [MER, FLEUVE],
};
const scene = (): Scene => ({
  type: 'scene', id: 's', label: 'Bataille navale', dimensions: { w: 12, h: 12 }, ...reliefEtToitureDeTest(),
  layers: [{ z: 0, tiles: new Array(144).fill('eau') }],
  entities: [
    { id: 'coque-campagne', kind: 'personnage', vehicule: { id: NEF }, pos: { x: 6, y: 6 }, facing: 'E' },
    { id: 'coque-ennemie', kind: 'personnage', vehicule: { id: NEF }, pos: { x: 1, y: 1 } },
  ],
  dialogues: [], triggers: [], flags: {},
  encounters: [{ id: 'enc', members: [
    { entityId: { id: 'coque-ennemie' }, camp: 'ennemis' },
    { entityId: { id: 'coque-campagne' }, camp: 'groupe', navireDeCampagne: true },
  ] }],
} as unknown as Scene);

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);
const vaisseau = (over: Partial<CampaignVessel> = {}): CampaignVessel => ({ uid: 'nef-1', vehicleId: NEF, jauges: moralDeTest(), ...over });
const pion = (id: string, over: Partial<ConditionInstance> = {}): ConditionInstance => ({ id, value: 1, ...over });
/** Pose un État par l'op d'auteur, sur la coque visée par le jeu. */
const poser = (id: string, op: object = {}) =>
  appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'condition', id: { id }, value: 1, ...op } as GameOp] }, { idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime });
const ids = (c: Pick<CampaignVessel, 'conditions'> | undefined) => (c?.conditions ?? []).map((e) => e.id);
const appareiller = () => set({ travelPlan: planEnMer(get, MER.id, lieuDeTest('A'), lieuDeTest('B'), MER)! });
const coque = (): Combatant => garanti(get().travelPlan?.vehicle, 'trajet', 'coque du trajet');
const combattre = (): Combatant => {
  get().lancerLeCombat('enc');
  return garanti(get().battle!.combatants.find((c) => c.id === 'coque-campagne'), 'coque-campagne', 'coque engagée');
};

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  get().lancerLaScene(scene());
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2), battle: null, travelPlan: null, worldMap: carte,
    ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480, vessel: vaisseau(),
  });
});

/** Le Mouvement de la nef sous `etats` : en mer, au fleuve, en combat. */
const mouvements = (...etats: string[]): number[] => {
  set({ vessel: vaisseau(etats.length ? { conditions: etats.map((id) => pion(id)) } : {}) });
  const enCombat = garanti(voyageShip(get, 'maritime'), NEF, 'coque bâtie').hull;
  const auFleuve = garanti(voyageShip(get, 'fluvial'), NEF, 'coque bâtie').hull;
  return [mDeCroisiere(get().vessel!, 'maritime', CAT), vitesseDeDescente(FLEUVE, 'barge-fluviale', auFleuve, lieuDeTest('A'), CAT), shipManeuverParams(enCombat, 'maritime', CAT).baseM];
};

describe('un État de coque pèse sur le Mouvement par la lecture des Critiques (MDG 70 l.21, l.49-102)', () => {
  it('sans localisation il ralentit le navire, en mer, au fleuve et en combat', () => {
    expect(mouvements()).toEqual([8, 8, 8]);
    expect(mouvements(LOURD)).toEqual([7, 7, 7]);
  });

  it('localisé, il n’arrête que les propulsions de sa localisation : les avirons prennent le relais', () => {
    expect(mouvements(VOILES_LACHES)).toEqual([4, 4, 4]);
    expect(mouvements(VOILES_LACHES, LOURD)).toEqual([3, 3, 3]);
    const { hull } = voyageShip(get, 'maritime')!;
    expect(propulsionAvarieeDuNavire(NEF, undefined, 'maritime', hull, undefined, CAT)!.propulsion.id).toBe('avirons');
  });

  it('sans localisation, une immobilisation retient le navire à quai', () => {
    set({ vessel: vaisseau({ conditions: [pion(ENLISE)] }) });
    expect(refusDAppareiller(get().vessel!, 0, 'maritime', CAT)).toEqual({ motif: 'immobile' });
  });

  it('son DR de Compétence frappe les Tests de cette seule Compétence (MDG 70 l.21)', () => {
    const navire = { conditions: [pion(LOURD)] };
    expect([drDuCritiqueDeNavire(navire, { id: 'voile' }, CAT), drDuCritiqueDeNavire(navire, { id: 'ramer' }, CAT)]).toEqual([-1, 0]);
    const machine = { conditions: [pion(GRIPPE)] };
    expect(['ingenieur', 'charpentier'].map((spec) => drDuCritiqueDeNavire(machine, { id: 'metier', spec }, CAT))).toEqual([-1, 0]);
  });
});

it('le barreur du fleuve en subit le DR ; sans État, sa barre est inchangée (MSRC 27 l.7 ; MDG 70 l.21)', () => {
  const navigation = (conditions?: CampaignVessel['conditions']) => {
    const [barreur, ...autres] = get().party;
    set({
      vessel: vaisseau({ conditions }), travelPlan: null,
      party: [{ ...barreur, skills: [...barreur.skills.filter((s) => s.id !== 'voile'), { id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }] }, ...autres],
    });
    set({ travelPlan: garanti(planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, 'barge-fluviale'), FLEUVE.id, 'descente') });
    return garanti(buildRiverDayCascade(get, set, FLEUVE).steps.find((s) => s.kind === 'fleuveNavigation'), FLEUVE.id, 'Navigation').modsDR?.map(({ dr }) => dr) ?? [];
  };
  expect([navigation(), navigation([pion(LOURD)])]).toEqual([[], [-1]]);
});

describe('au gré du courant (MSRC 28 l.22, MSRC 29 l.35-39)', () => {
  const jet = { sl: 3, success: verdictFixe(true) };
  const bloquee = () => ({ ...voyageShip(get, 'fluvial')!.hull, conditions: [pion(ENLISE)] });

  it('en combat sur un fleuve, une nef sans propulsion avance au quart de son Mouvement et ne vire pas, quel que soit son Test', () => {
    for (const r of [deriveManeuver(bloquee(), jet, 'fluvial', CAT), deriveManeuverFromCrew(bloquee(), 9, 'fluvial', CAT)]) {
      expect([r.movement, r.success]).toEqual([2, false]);
    }
  });

  it('en mer, elle n’avance pas ; mue, elle vire sur les deux eaux', () => {
    expect(deriveManeuver(bloquee(), jet, 'maritime', CAT).movement).toBe(0);
    const mue = voyageShip(get, 'fluvial')!.hull;
    expect(['fluvial', 'maritime'].map((voie) => deriveManeuver(mue, jet, voie, CAT).success)).toEqual([true, true]);
  });

  it('sa Manœuvre la porte en aval de son cap sans le changer', () => {
    combattre();
    const avant = { ...get().battle!.combatants.find((c) => c.id === 'coque-campagne')!.pos! };
    const cap = get().facing['coque-campagne'];
    applyShipManeuver(get, set, 'coque-campagne', deriveManeuver(bloquee(), jet, 'fluvial', CAT), 2);
    expect(get().facing['coque-campagne']).toBe(cap);
    expect(get().battle!.combatants.find((c) => c.id === 'coque-campagne')!.pos).not.toEqual(avant);
  });
});

describe('sans propulsion, au fleuve (MSRC 28 l.22, MSRC 29 l.35-39)', () => {
  const descendre = () => {
    const [barreur, ...autres] = get().party;
    set({ party: [{ ...barreur, skills: [...barreur.skills.filter((s) => s.id !== 'voile'), { id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 }] }, ...autres] });
    set({ travelPlan: garanti(planDeDescente(get, FLEUVE.id, lieuDeTest('A'), lieuDeTest('B'), FLEUVE, 'barge-fluviale'), FLEUVE.id, 'descente') });
  };

  it('la barre dit au joueur que la nef ne vire pas ; mue, elle vire sans un mot', () => {
    descendre();
    const engagee = combattre();
    const virer = () => ditParLeGeste(banc, () => applyShipManeuver(get, set, 'coque-campagne', deriveManeuver(engagee, { sl: 3, success: verdictFixe(true) }, 'fluvial', CAT), 2)).refus;
    expect(virer()).toBeNull();
    projeterLesEtats(engagee, [pion(ENLISE)]);
    expect(virer()).toEqual({ motif: 'virageSansPropulsion' });
  });

  it('la réparation du gréement lève tout État qui bloque la propulsion, quel que soit son livre', () => {
    descendre();
    poser(ENLISE);
    poser(LOURD);
    applierDe('fleuveReparationDeCommande')!(get, set, { id: 'r', kind: 'fleuveReparationDeCommande', label: fixtureText('Réparation'), result: { roll: 1, target: 50, sl: drFixe(4), success: verdictFixe(true) } }, undefined, { steps: [], index: 0 });
    expect([ids(coque()), ids(get().vessel!)]).toEqual([[LOURD], [LOURD]]);
  });
});

describe('un État borné expire à son heure (LDB 72 l.18)', () => {
  it('à l’horloge, sur la coque du trajet et sur le navire de campagne', () => {
    appareiller();
    poser(LOURD, { durationHours: 2 });
    expect([ids(coque()), ids(get().vessel!)]).toEqual([[LOURD], [LOURD]]);
    get().avancerLeTemps(60);
    expect(ids(coque())).toEqual([LOURD]);
    get().avancerLeTemps(61);
    expect([ids(coque()), get().vessel!.conditions]).toEqual([[], undefined]);
  });

  it('en Rounds, sur la coque du trajet', () => {
    appareiller();
    poser(LOURD, { durationRounds: 5 });
    get().avancerLeTemps(4 * TIME_COST.combatRound);
    expect(ids(coque())).toEqual([LOURD]);
    get().avancerLeTemps(2 * TIME_COST.combatRound);
    expect([ids(coque()), get().vessel!.conditions]).toEqual([[], undefined]);
  });

  it('à quai, sur le navire de campagne', () => {
    poser(LOURD, { durationHours: 1 });
    expect(ids(get().vessel!)).toEqual([LOURD]);
    get().avancerLeTemps(61);
    expect(get().vessel!.conditions).toBeUndefined();
  });

  it('sa fin de Round joue une fois par Round, et la coque à 0 Blessure n’entre pas en agonie (MDG 70 l.5)', () => {
    appareiller();
    poser(BRASIER);
    get().avancerLeTemps(3 * TIME_COST.combatRound);
    expect([coque().wounds.current, get().vessel!.wounds!.current]).toEqual([37, 37]);
    get().avancerLeTemps(60);
    expect(coque()).toMatchObject({ wounds: { current: 0 }, conditions: [expect.objectContaining({ id: BRASIER })] });
  });

  it('un État qui en pose un autre avance à chaque Round, en route aussi (MDG 70 l.21-23)', () => {
    appareiller();
    poser(INFILTRE);
    get().avancerLeTemps(2 * TIME_COST.combatRound);
    expect(coque().conditions).toEqual([expect.objectContaining({ id: INFILTRE, value: 1 }), expect.objectContaining({ id: LOURD, value: 2 })]);
  });
});

describe('du voyage au combat, à l’escale et à la sauvegarde', () => {
  it('les persistants entrent en combat puis en sortent ; les autres et ceux de la rencontre tombent', () => {
    appareiller();
    poser(VOILES_LACHES);
    const engagee = combattre();
    expect(ids(engagee)).toEqual([VOILES_LACHES]);
    projeterLesEtats(engagee, [...engagee.conditions, pion(ENLISE), pion(EPHEMERE), pion(LOURD, { finDeRencontre: true })]);
    finalizeBattle(get, set);
    expect([ids(coque()), ids(get().vessel!)]).toEqual([[VOILES_LACHES, ENLISE], [VOILES_LACHES, ENLISE]]);
  });

  it('hors voyage aussi, la coque du combat rend ses États au navire de campagne', () => {
    projeterLesEtats(combattre(), [pion(LOURD)]);
    finalizeBattle(get, set);
    expect(ids(get().vessel!)).toEqual([LOURD]);
  });

  it('en combat, la coque du trajet attend sa jumelle : un seul porteur vit le temps', () => {
    appareiller();
    poser(LOURD, { durationHours: 1 });
    combattre();
    get().avancerLHorloge(61);
    expect(ids(get().battle!.combatants.find((c) => c.id === 'coque-campagne'))).toEqual([]);
    expect(ids(coque())).toEqual([LOURD]);
    finalizeBattle(get, set);
    expect([ids(coque()), get().vessel!.conditions]).toEqual([[], undefined]);
  });

  it('l’escale les garde, le départ les rend, et la sauvegarde les relit à l’identique', () => {
    appareiller();
    poser(VOILES_LACHES);
    set({ travelPlan: null });
    expect(ids(voyageShip(get, 'maritime')!.hull)).toEqual([VOILES_LACHES]);
    appareiller();
    expect(ids(coque())).toEqual([VOILES_LACHES]);
    const garde = structuredClone(get().vessel!.conditions);
    const save = sauverLeBanc(banc);
    set({ vessel: vaisseau(), travelPlan: null });
    chargerSurLeBanc(banc, save);
    expect([get().vessel!.conditions, coque().conditions]).toEqual([garde, garde]);
  });
});
