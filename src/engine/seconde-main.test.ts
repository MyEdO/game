// LDB 10 l.773 ; LDB 18 l.53 ; LDB 41 l.170 ; #1595 c.6229550544 ; #1667.
import { describe, it, expect, afterEach } from 'vitest';
import { lancerDeLaSecondeMain, causeDuCoupCritique } from './combat';
import { reverseRoll } from './tests';
import { DE_CENT } from './dice';
import { setRule, resetRule } from './policy';
import { sousLeDe } from '../data/deDeLaTable.testkit';

describe('lancerDeLaSecondeMain', () => {
  it('sans Critique : le lancer inversé', () => {
    expect(lancerDeLaSecondeMain({ critical: false }, 34)).toEqual({ lancer: 43 });
    expect(reverseRoll(34)).toBe(43);
  });

  it('sans Critique, un lancer du tableau présent ne compte pas', () => {
    expect(lancerDeLaSecondeMain({ critical: false, lancerDuTableau: 56 }, 34)).toEqual({ lancer: 43 });
  });

  it('Critique avec lancer du tableau : ce lancer', () => {
    expect(lancerDeLaSecondeMain({ critical: true, lancerDuTableau: 56 }, 34)).toEqual({ lancer: 56 });
  });

  it('Critique sans lancer du tableau ni Localisation (navire, structure) : le d100 du Test reste à lancer', () => {
    expect(lancerDeLaSecondeMain({ critical: true }, 34)).toEqual({ de: DE_CENT });
  });

  // LDB 85 l.98, l.134.
  it('Critique obtenu sur une touche sans prise ni Localisation : la Seconde main demande toujours le d100', () => {
    const touche = { critical: true, attackerRoll: 33, sansPrise: 'ethere' as const };
    expect(lancerDeLaSecondeMain(touche, 33)).toEqual({ de: DE_CENT });
  });
});

describe('lancerDeLaSecondeMain : le dé du tableau des Critiques de la Localisation', () => {
  afterEach(() => resetRule('combat-aa-blessures'));
  const D10 = { n: 1, sides: 10 };

  // LDB 10 l.773 ; LDB 18 l.53.
  it('sous un dé d10 posé sur le tableau du Corps, le Critique au Corps demande ce d10', () => {
    sousLeDe('criticalsCorps', D10, () => {
      expect(lancerDeLaSecondeMain({ critical: true, critLocation: 'corps' }, 34)).toEqual({ de: D10 });
    });
  });

  // LDB 18 l.53 : la Localisation relancée, pas celle de touche.
  it('la Localisation relancée porte la table : `critLocation` l’emporte sur `location`', () => {
    sousLeDe('criticalsTete', D10, () => {
      expect(lancerDeLaSecondeMain({ critical: true, location: 'brasD', critLocation: 'tete' }, 34)).toEqual({ de: D10 });
    });
  });

  // AA 07 l.32.
  it('sous `combat-aa-blessures` = aa, le tableau AA de la Localisation', () => {
    setRule('combat-aa-blessures', 'aa');
    sousLeDe('aaCriticalsCorps', D10, () => {
      expect(lancerDeLaSecondeMain({ critical: true, location: 'corps' }, 34)).toEqual({ de: D10 });
    });
  });
});

describe('causeDuCoupCritique', () => {
  // LDB 85 l.98 ; #1595 c.6229550544.
  it('un coup sans prise ne cause aucun Coup Critique, le Critique obtenu reste', () => {
    expect(causeDuCoupCritique({ critical: true, attackerRoll: 33, sansPrise: 'ethere' })).toBeNull();
    expect(causeDuCoupCritique({ critical: true, attackerRoll: 33 })).toBe('double');
  });
});
