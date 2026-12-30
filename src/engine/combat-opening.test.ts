import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { combatOpening } from './combat';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { COND } from './etatsNommes';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

function mk(opts: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'c', camp: 'ennemis', advantage: elanFixe(0), conditions: [],
    characteristics: {} as never, size: 'moyenne', psychState: [], groups: [],
    weapons: [], armour: {} as never, skills: [], talents: [], movement: 4,
    wounds: blessuresDeBase(10), ...opts,
  }) as Combatant;
}

/**
 * Ouverture de combat (#78) — dérivée du RÉSULTAT de surprise (État Surpris déjà posé par
 * applySurprise), pas de l'intention. L'embuscade (héros surpris) prime sur l'assaut.
 */
describe('combatOpening — type d’ouverture dérivé de l’État Surpris', () => {
  it('un héros surpris → embuscade (on nous tombe dessus)', () => {
    const hero = mk({ id: 'h', camp: 'groupe', conditions: [{ id: COND.surpris, value: 1 }] });
    const enemy = mk({ id: 'e', camp: 'ennemis' });
    expect(combatOpening([hero, enemy], cat)).toBe('ambush');
  });

  it('un ennemi surpris, aucun héros surpris → assaut (on les prend par surprise)', () => {
    const hero = mk({ id: 'h', camp: 'groupe' });
    const enemy = mk({ id: 'e', camp: 'ennemis', conditions: [{ id: COND.surpris, value: 1 }] });
    expect(combatOpening([hero, enemy], cat)).toBe('assault');
  });

  it('personne surpris → combat ordinaire', () => {
    const hero = mk({ id: 'h', camp: 'groupe' });
    const enemy = mk({ id: 'e', camp: 'ennemis' });
    expect(combatOpening([hero, enemy], cat)).toBe('combat');
  });

  it('héros ET ennemi surpris → l’embuscade prime', () => {
    const hero = mk({ id: 'h', camp: 'groupe', conditions: [{ id: COND.surpris, value: 1 }] });
    const enemy = mk({ id: 'e', camp: 'ennemis', conditions: [{ id: COND.surpris, value: 1 }] });
    expect(combatOpening([hero, enemy], cat)).toBe('ambush');
  });
});
