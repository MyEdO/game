import { beforeEach, describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { campaignStart } from '../engine/clock';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { type Scene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import type { MapRoute, WorldMap } from './worldMap';
import { lieuDuGroupe } from './worldMap';
import { checkBattleOver } from './combat/finDeCombat';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const scene = (id: string): Scene => avecRencontres({ ...emptyScene('scene-test', 10, 10), id, label: id }, id === 'depart' ? [{
  id: 'enc', enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 29, B: 8 } }, pos: { x: 5, y: 5 } }],
}] : []);
const CARTE: WorldMap = { id: 'c', label: 'c', places: [
  { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'depart' } },
  { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'arrivee' } },
], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 60, modes: ['pied'], perilDie: 0 }] };

function partir(minutes: number, effet: Effect, perils?: MapRoute['perils']): void {
  const h = blessuresSurLeProfil({
    id: 'h', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [1, 2, 3, 4, 5].map((n) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `r${n}`, enc: 0 })), movement: 4,
  }) as Combatant;
  get().chargerLeProjet({ scenes: [scene('depart'), scene('arrivee'), scene('ilot')], entryId: 'depart', worldMap: { ...CARTE, routes: [{ ...CARTE.routes[0], ...(perils ? { perils } : {}) }] }, projet: null });
  set({ party: [h], gameTime: campaignStart() });
  jouerFlowEntier(runFlow(get, banc.setState as never, { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: minutes, flow: { kind: 'effet', effet } } }, 'minuterie'));
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
}
function drainer(): void { for (let i = 0; i < 60 && get().pendingCascade; i++) avanceEtapeCascade(get); }
function gagner(): void {
  const b = get().battle!;
  for (const c of b.combatants) if (c.camp === 'ennemis') c.dead = true;
  set({ battle: { ...b } });
  checkBattleOver(get, banc.setState as never);
  get().fenetreFermer('victoire');
  banc.reprendreTout();
}

const VERS_L_ILOT: Effect = { type: 'transition', scene: { id: 'ilot' } };
const COMBAT: Effect = { type: 'startCombat', encounter: { id: 'enc' } };
const EN_ROUTE = 120, DE_NUIT = 16 * 60;
const jours = () => (get().gameTime - campaignStart()) / 60;

describe('Une scène quittée ou un combat sous un voyage, hors des périls du jour (MyEdO/game#6190)', () => {
  it('une transition que l’horloge joue en route interrompt le voyage au soir, sans péril ni halte dans la scène d’arrivée ; la reprise finit le trajet', () => {
    partir(EN_ROUTE, VERS_L_ILOT, [{ label: 'Éboulement', chance: 100, effects: [{ type: 'setFlag', flag: 'eboulement', value: true }] }]);
    drainer();
    expect(get().scene!.id).toBe('ilot');
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().travelRecap!.status).toBe('interrupted');
    expect([get().pendingRest, get().suspendedCascades]).toEqual([null, []]);
    expect(get().flags.eboulement).toBeUndefined();
    const km = get().travelPlan!.kmDone;
    expect(km).toBeGreaterThan(0);
    get().fenetreFermer('recitDeVoyage');
    get().reprendreLeVoyage();
    expect(get().travelPlan!.kmDone, 'le budget du jour est pris : la halte s’ouvre').toBe(km);
    expect(get().pendingRest!.travelHalt).toBe(true);
  });

  it('une transition que la nuit de halte joue : la nuit se dénoue une fois, la route ne reprend pas dans la scène d’arrivée', () => {
    partir(DE_NUIT, VERS_L_ILOT);
    drainer();
    expect([get().scene!.id, get().pendingRest!.travelHalt], 'prémisse : la halte s’ouvre dans la scène du départ').toEqual(['depart', true]);
    const km = get().travelPlan!.kmDone;
    get().fenetreValider('repos');
    drainer();
    expect(get().scene!.id).toBe('ilot');
    expect([get().travelPlan!.interrupted, get().travelPlan!.kmDone, get().pendingRest]).toEqual([true, km, null]);
    expect(jours(), 'une seule nuit').toBeLessThan(24);
    get().reprendreLeVoyage();
    drainer();
    expect(get().travelPlan!.kmDone).toBeGreaterThan(km);
  });

  it('un combat que l’horloge ouvre en route tient le jour, qui se dénoue une fois après la victoire, sur sa halte', () => {
    partir(EN_ROUTE, COMBAT);
    expect(get().battle).toBeTruthy();
    gagner();
    drainer();
    expect([get().battle, get().travelPlan!.interrupted, get().travelPlan!.log!.length, get().pendingRest!.travelHalt]).toEqual([null, false, 1, true]);
  });

  it('un combat que la nuit de halte ouvre interrompt le voyage : la nuit close et la victoire prise, il se reprend', () => {
    partir(DE_NUIT, COMBAT);
    drainer();
    const km = get().travelPlan!.kmDone;
    get().fenetreValider('repos');
    expect(get().battle, 'prémisse : la nuit ouvre le combat').toBeTruthy();
    drainer();
    gagner();
    drainer();
    expect([get().battle, get().travelPlan!.interrupted, get().travelPlan!.kmDone, get().pendingRest]).toEqual([null, true, km, null]);
    get().reprendreLeVoyage();
    drainer();
    expect(get().travelPlan!.kmDone).toBeGreaterThan(km);
  });

  it('une poursuite que l’horloge ouvre en route tient le jour, puis le jour se dénoue une fois, sur sa halte', () => {
    partir(EN_ROUTE, { type: 'startPursuit', partyRole: 'fleeing', distance: 5, escapeAt: 6, skill: { id: 'athletisme' }, foes: [{ id: 'gobelin' }], encounter: { id: 'enc' } });
    expect([get().pendingCascade!.purpose, get().suspendedCascades.map((c) => c.purpose)]).toEqual(['sequence', ['travelDay']]);
    drainer();
    if (get().battle) gagner();
    drainer();
    expect([get().battle, get().travelPlan!.interrupted, get().travelPlan!.log!.length, get().pendingRest!.travelHalt]).toEqual([null, false, 1, true]);
  });

  it('en route, le groupe n’est à aucun lieu : ni entrée ni écran de lieu', () => {
    partir(DE_NUIT, COMBAT);
    drainer();
    expect(lieuDuGroupe(get())).toBeUndefined();
    get().ouvrirLeLieu();
    expect(get().lieuOuvert).toBe(false);
  });
});
