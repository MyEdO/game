import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const w = (uid: string, label: string): ItemInstance =>
  ({ uid, label, kind: 'melee', qualities: [], enc: 1, equipped: true, hands: 1, damage: { plusBF: true, flat: 4 } }) as ItemInstance;

const hero = (): Combatant =>
  combattantDeTest({
    id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 },
    conditions: [], wounds: blessuresDeBase(12), advantage: elanFixe(0),
    items: [w('e', 'Épée'), w('ha', 'Hache')],
    loadouts: [{ id: 'lo-epee', main: 'e' }, { id: 'lo-hache', main: 'ha' }],
    activeLoadoutId: 'lo-epee',
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  });

const setBattle = (over: Partial<{ loadoutSwapped: boolean }> = {}) =>
  banc.setState({
    battle: {
      combatants: [hero()], order: ['h'], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, loadoutSwapped: false,
      over: null, log: [], ...over,
    } as never,
  });

const active = () => banc.getState().battle!.combatants.find((c) => c.id === 'h')!;

describe('prendreLaPanoplie', () => {
  it('bascule le set actif du combattant ACTIF et re-dérive ses armes', () => {
    setBattle();
    banc.getState().prendreLaPanoplie('h', 'lo-hache');
    expect(active().activeLoadoutId).toBe('lo-hache');
    expect(active().weapons.some((x) => x.label === 'Hache')).toBe(true);
    expect(banc.getState().battle!.loadoutSwapped).toBe(true);
  });

  it('1 switch gratuit par tour : le 2ᵉ est refusé', () => {
    setBattle();
    banc.getState().prendreLaPanoplie('h', 'lo-hache');
    banc.getState().prendreLaPanoplie('h', 'lo-epee'); // refusé (déjà switché)
    expect(active().activeLoadoutId).toBe('lo-hache');
  });

  it('au tour suivant (loadoutSwapped reset) le switch est de nouveau possible', () => {
    setBattle({ loadoutSwapped: false });
    banc.getState().prendreLaPanoplie('h', 'lo-hache');
    expect(active().activeLoadoutId).toBe('lo-hache');
    // simule un nouveau tour
    banc.setState({ battle: { ...banc.getState().battle!, loadoutSwapped: false } });
    banc.getState().prendreLaPanoplie('h', 'lo-epee');
    expect(active().activeLoadoutId).toBe('lo-epee');
  });
});
