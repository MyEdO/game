import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { coqueDuNavireDeCampagne } from './voyageEnMer/coque';
import { reparationTemporaireTient } from './voyageEnMer/reparationTemporaire';
import { finalizeBattle } from './combat/victoire';
import { seaMagicContext } from './combatOrParty';
import { createHero } from '../engine/character';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { type Scene } from './monde/scene';
import { reliefEtToitureDeTest } from '../scenes/scene.testkit';
import type { CampaignVessel } from './etat';
import { lireSave, snapshotSave } from './persistance/save';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// #230 — le nom d'INSTANCE du navire de campagne (affichage) se propage aux coques spawnées.

const vessel = (over: Partial<CampaignVessel> = {}): CampaignVessel => ({
  uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), ...over,
});

describe('#230 — voyageShip (coque de trajet maritime) porte le nom d’instance', () => {
  beforeEach(() => { banc.setState({ gameTime: 0 }); });

  it('la coque de trajet reprend le nom d’instance quand il est posé', () => {
    banc.setState({ vessel: vessel({ label: 'Le Cormoran' }) });
    const plan = planEnMer(banc.getState, 'r', lieuDeTest('a'), lieuDeTest('b'), { id: 'mer', km: 100, seaHeading: 'est' });
    expect(plan?.vehicle?.label).toBe('Le Cormoran');
    expect(plan?.vehicle?.creatureId).toBe('cogue'); // le rendu reste keyé par creatureId
  });

  it('sans nom d’instance : la coque garde le label du TYPE', () => {
    banc.setState({ vessel: vessel() });
    const plan = planEnMer(banc.getState, 'r', lieuDeTest('a'), lieuDeTest('b'), { id: 'mer', km: 100, seaHeading: 'est' });
    expect(plan?.vehicle?.label).toBe(entreeDe('vehicles', 'cogue', catalogueDuProcessus())!.label);
  });

  it('le trajet rechargé reconnaît toujours le navire qui était parti', () => {
    banc.setState({ vessel: vessel() });
    const plan = planEnMer(banc.getState, 'r', lieuDeTest('a'), lieuDeTest('b'), { id: 'mer', km: 100, seaHeading: 'est' })!;
    banc.setState({ travelPlan: plan });
    const enregistre = snapshotSave(banc.getState(), '2026-11-19T00:00:00.000Z');
    const relu = lireSave(JSON.stringify(enregistre), null);
    if (typeof relu === 'string') throw new Error(relu);
    const { travelPlan, vessel: navireRelu } = relu.data;
    expect(coqueDuNavireDeCampagne(travelPlan, navireRelu)).toBe(travelPlan!.vehicle);
    expect(coqueDuNavireDeCampagne(travelPlan, vessel({ uid: 'navire-2' }))).toBeUndefined();
  });
});

describe('#4227 — identité du navire de campagne en combat', () => {
  const scene = (): Scene => ({
    type: 'scene', id: 's', label: 'Bataille navale', dimensions: { w: 8, h: 8 }, ...reliefEtToitureDeTest(),
    layers: [{ z: 0, tiles: new Array(64).fill('eau') }],
    entities: [
      { id: 'coque-campagne', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 1, y: 1 } },
      { id: 'coque-ennemie', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 6, y: 6 } },
    ],
    dialogues: [], triggers: [], flags: {},
    encounters: [{ id: 'enc-naval', members: [
      { entityId: { id: 'coque-ennemie' }, camp: 'ennemis' },
      { entityId: { id: 'coque-campagne' }, camp: 'groupe', navireDeCampagne: true },
    ] }],
  });

  function combat(s = scene(), navire: CampaignVessel | null = vessel({ label: 'Le Cormoran', wounds: { current: 12, max: 100 }, conditions: [{ id: 'reparation-temporaire', value: 1 }] })) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero], battle: null });
    banc.getState().lancerLaScene(s);
    banc.setState({ vessel: navire });
    banc.getState().lancerLeCombat('enc-naval');
    const combatants = banc.getState().battle!.combatants;
    const mine = combatants.find((c) => c.id === 'coque-campagne')!;
    const foe = combatants.find((c) => c.id === 'coque-ennemie')!;
    return { mine, foe };
  }

  it('seule la coque désignée reçoit le nom et les Blessures de campagne et les rend à la fin', () => {
    const { mine, foe } = combat();
    expect(mine).toMatchObject({ creatureId: 'cogue', label: 'Le Cormoran', wounds: { current: 12 } });
    expect(foe).toMatchObject({ creatureId: 'cogue', label: entreeDe('vehicles', 'cogue', catalogueDuProcessus())!.label, wounds: { current: foe.wounds.max } });
    expect(seaMagicContext(banc.getState()).atSea).toBe(true);
    expect(reparationTemporaireTient(mine)).toBe(true);
    expect(reparationTemporaireTient(foe)).toBe(false);
    poserLesBlessures(mine, { ...mine.wounds, current: 9 });
    poserLesBlessures(foe, { ...foe.wounds, current: 19 });
    finalizeBattle(banc.getState, banc.setState);
    expect(banc.getState().vessel!.wounds!.current).toBe(9);
  });

  it('une désignation ambiguë entre deux alliés de même type ne transfère aucun état', () => {
    const s = scene();
    Object.assign(s.encounters[0].members![0], { camp: 'groupe', navireDeCampagne: true });
    const { mine, foe } = combat(s);
    expect([mine, foe].map((c) => c.label).sort()).toEqual([1, 2].map((n) => `${entreeDe('vehicles', 'cogue', catalogueDuProcessus())!.label} ${n}`));
    expect(seaMagicContext(banc.getState()).atSea).toBe(false);
    finalizeBattle(banc.getState, banc.setState);
    expect(banc.getState().vessel!.wounds!.current).toBe(12);
  });

  it('la coque de la rencontre ne peut écraser un nouveau navire du même type', () => {
    const { mine } = combat();
    poserLesBlessures(mine, { ...mine.wounds, current: 9 });
    banc.setState({ vessel: vessel({ uid: 'navire-2', wounds: { current: 23, max: 100 } }) });
    expect(seaMagicContext(banc.getState()).atSea).toBe(false);
    finalizeBattle(banc.getState, banc.setState);
    expect(banc.getState().vessel!.wounds!.current).toBe(23);
  });

  it('une rencontre désignée sans navire de campagne garde ses deux coques normales', () => {
    const { mine, foe } = combat(scene(), null);
    expect([mine, foe].map((c) => c.label).sort()).toEqual([1, 2].map((n) => `${entreeDe('vehicles', 'cogue', catalogueDuProcessus())!.label} ${n}`));
    finalizeBattle(banc.getState, banc.setState);
    expect(banc.getState().vessel).toBeNull();
  });
});
