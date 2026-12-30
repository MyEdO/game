import { describe, it, expect } from 'vitest';
import { combatOrder, comparerLInitiative, initiativeDue } from './combatSetup';
import { catalogueDuBanc, catalogueDuJeu5e } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const c = (id: string, initiative: number, agilite: number) => combattantDeTest({ id, camp: 'ennemis', initiative, characteristics: { initiative, agilite } });

describe('initiativeDue — ce que l’Initiative de combat demande (LDB 13 l.29, l.35-43 ; CRB 033 l.29)', () => {
  it.each([
    ['fixed-i', { par: 'valeur', valeur: 45 }],
    ['test-i', { par: 'test', ajout: 0 }],
    ['roll-i', { par: 'de', mod: 45 }],
    ['roll-bi', { par: 'de', mod: 4 + 3 }],
  ] as const)('4e, %s', (methode, due) => {
    expect(initiativeDue(c('a', 45, 30), [], catalogueDuBanc({ 'combat-methode-initiative': methode }))).toEqual(due);
  });

  it('5e : un d10 et le Bonus d’Initiative', () => {
    expect(initiativeDue(c('a', 45, 30), [], catalogueDuJeu5e())).toEqual({ par: 'de', mod: 4 });
  });
});

describe('comparerLInitiative et combatOrder (LDB 13 l.31)', () => {
  const cat = catalogueDuBanc();

  it('l’Initiative décroissante, puis l’Agilité ; l’égalité exacte rend 0', () => {
    expect(combatOrder([c('a', 40, 30), c('b', 50, 30), c('c', 40, 40)], false, cat)).toEqual(['b', 'c', 'a']);
    expect(comparerLInitiative(c('a', 40, 30), c('b', 40, 30), [], cat)).toBe(0);
  });
});
