import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { canActFirst } from './turnEconomy';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

const hero = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'H', name: 'H', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [],
    weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }],
    armour: {}, skills: [], talents: [], movement: 4, pos: { x: 0, y: 0 }, ...over,
  })) as unknown as Combatant;

describe('canActFirst — pré-emption d’initiative en début de Round (LDB 17 l.25)', () => {
  // Ordre par défaut [E, H] : l'ennemi est en tête, donc le héros peut se placer devant lui.
  const duel = (h: Combatant, e: Combatant, over: Partial<BattleState> = {}): BattleState =>
    ({
      combatants: [h, e], order: [e.id, h.id], turn: 0, round: 2, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...over,
    }) as unknown as BattleState;

  it('héros avec ≥1 Chance, pas déjà en tête → true', () => {
    const h = hero({ id: 'H', fortune: 1 });
    const e = hero({ id: 'E', camp: 'ennemis' });
    expect(canActFirst(h, duel(h, e))).toBe(true);
  });

  it('héros sans Chance → false', () => {
    const h = hero({ id: 'H', fortune: 0 });
    const e = hero({ id: 'E', camp: 'ennemis' });
    expect(canActFirst(h, duel(h, e))).toBe(false);
  });

  it('héros déjà en tête de l’ordre → false', () => {
    const h = hero({ id: 'H', fortune: 1 });
    const e = hero({ id: 'E', camp: 'ennemis' });
    expect(canActFirst(h, duel(h, e, { order: ['H', 'E'] }))).toBe(false);
  });

  it('un ennemi (même avec de la Chance) → false', () => {
    const h = hero({ id: 'H' });
    const e = hero({ id: 'E', camp: 'ennemis', fortune: 5 });
    expect(canActFirst(e, duel(h, e))).toBe(false);
  });

  it('héros hors de combat (Inconscient) → false', () => {
    const h = hero({ id: 'H', fortune: 2, conditions: [{ id: 'inconscient', value: 1 }] });
    const e = hero({ id: 'E', camp: 'ennemis' });
    expect(canActFirst(h, duel(h, e))).toBe(false);
  });
});
