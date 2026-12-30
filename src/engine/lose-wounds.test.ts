import { elanFixe } from './elan.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { applyZeroWounds, loseWounds } from './conditions';
import { setRule, resetRule } from './policy';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import type { Applique, FaitApplique } from './faits';

/** Les faits du puits, entrée par entrée : une entrée `ligne` y vaut `null`. */
const faitsDuPuits = (a: Applique): (FaitApplique | null)[] => a.map((e) => (e.sorte === 'fait' ? e.fait : null));

/** « Gunther », héros à 8 PB sur 10 et 3 Avantages. */
const gunther = (pb = 8, avantage = 3) => combattantDeTest({ id: 'gunther', label: 'Gunther', camp: 'groupe', wounds: blessuresDeBase(10, pb), advantage: elanFixe(avantage)});
/** « Ilyanwe saignée », 2 Hémorragique, au PB donné. */
const ilyanwe = (pb: number) => combattantDeTest({ id: 'ilyanwe', label: 'Ilyanwe', camp: 'groupe', wounds: blessuresDeBase(18, pb), conditions: [{ id: 'hemorragique', value: 2 }] });
const puits = (): Applique => ([]);

describe('loseWounds — les PB perdus, versés dans le puits (LDB 18 l.13, l.15 ; LDB 14 l.217)', () => {
  afterEach(() => resetRule('combat-aa-avantage-groupe'));

  it('perdre des PB : le fait de Blessures, puis tout l’Avantage perdu', () => {
    const c = gunther();
    const a = puits();
    expect(loseWounds(c, 5, null, a, 'sans')).toBe(5);
    expect(faitsDuPuits(a)).toEqual([
      { genre: 'blessures', cible: 'gunther', camp: 'groupe', valeur: -5, mitigation: 'sans' },
      { genre: 'avantage', unite: 'avantage', cible: 'gunther', camp: 'groupe', valeur: -3, total: 0 },
    ]);
    expect(c.wounds.current).toBe(3);
    expect(c.advantage).toBe(0);
  });

  it('tomber à 0 PB : la perte RÉELLE, l’Avantage perdu, puis l’État À Terre, une entrée de fait chacun', () => {
    const c = gunther(2, 2);
    const a = puits();
    expect(loseWounds(c, 5, null, a, { pa: 'ignores', be: 'deduit' })).toBe(2);
    expect(faitsDuPuits(a)).toEqual([
      { genre: 'blessures', cible: 'gunther', camp: 'groupe', valeur: -2, mitigation: { pa: 'ignores', be: 'deduit' } },
      { genre: 'avantage', unite: 'avantage', cible: 'gunther', camp: 'groupe', valeur: -2, total: 0 },
      { genre: 'etat', cible: 'gunther', camp: 'groupe', id: 'a-terre', valeur: 1 },
    ]);
    expect(c.wounds.current).toBe(0);
  });

  it('porteur d’Hémorragique à 0 PB : un fait d’À Terre et un d’Inconscient (LDB 16 l.105)', () => {
    const a = puits();
    loseWounds(ilyanwe(3), 10, null, a, null);
    expect(faitsDuPuits(a)).toEqual([
      { genre: 'blessures', cible: 'ilyanwe', camp: 'groupe', valeur: -3 },
      { genre: 'etat', cible: 'ilyanwe', camp: 'groupe', id: 'a-terre', valeur: 1 },
      { genre: 'etat', cible: 'ilyanwe', camp: 'groupe', id: 'inconscient', valeur: 1 },
    ]);
  });

  it('sans Avantage : le seul fait de Blessures', () => {
    const a = puits();
    expect(loseWounds(gunther(8, 0), 2, null, a, null)).toBe(2);
    expect(faitsDuPuits(a)).toEqual([{ genre: 'blessures', cible: 'gunther', camp: 'groupe', valeur: -2 }]);
  });

  it('Avantage de groupe : l’Avantage du porteur ne bouge pas, aucun fait d’Avantage (AA 84 l.5)', () => {
    setRule('combat-aa-avantage-groupe', true);
    const c = gunther();
    const a = puits();
    expect(loseWounds(c, 2, null, a, null)).toBe(2);
    expect(faitsDuPuits(a)).toEqual([{ genre: 'blessures', cible: 'gunther', camp: 'groupe', valeur: -2 }]);
    expect(c.advantage).toBe(3);
  });

  it('déjà à 0 PB, ou montant nul : rien de perdu, Avantage inchangé', () => {
    const c = gunther(0, 2);
    const a = puits();
    expect(loseWounds(c, 5, null, a, 'sans')).toBe(0);
    expect(loseWounds(gunther(5, 2), 0, null, a, 'sans')).toBe(0);
    expect(a).toEqual([]);
    expect(c.advantage).toBe(2);
  });

  it('la mitigation est requise : aucun appelant ne l’omet en silence', () => {
    // @ts-expect-error mitigation omise
    loseWounds(gunther(), 1, null, puits());
  });
});

describe('applyZeroWounds — la variation des pions, versée dans le puits (LDB 18 l.15 ; LDB 16 l.115)', () => {
  it('À Terre déjà porté : aucune entrée', () => {
    const c = combattantDeTest({ id: 'gunther', label: 'Gunther', camp: 'groupe', wounds: blessuresDeBase(10, 0), conditions: [{ id: 'a-terre', value: 1 }] });
    const a = puits();
    applyZeroWounds(c, null, a);
    expect(a).toEqual([]);
  });

  it('porteur déjà Inconscient : l’État À Terre posé et dit (LDB 18 l.15)', () => {
    const c = combattantDeTest({ id: 'gunther', label: 'Gunther', camp: 'groupe', wounds: blessuresDeBase(10, 2), conditions: [{ id: 'inconscient', value: 1 }] });
    const a = puits();
    loseWounds(c, 5, null, a, null);
    expect(faitsDuPuits(a)).toEqual([{ genre: 'blessures', cible: 'gunther', camp: 'groupe', valeur: -2 }, { genre: 'etat', cible: 'gunther', camp: 'groupe', id: 'a-terre', valeur: 1 }]);
  });

  it('rejoué sur un porteur déjà posé : un seul fait par État', () => {
    const c = ilyanwe(0);
    const a = puits();
    applyZeroWounds(c, null, a);
    applyZeroWounds(c, null, a);
    expect(faitsDuPuits(a)).toEqual([
      { genre: 'etat', cible: 'ilyanwe', camp: 'groupe', id: 'a-terre', valeur: 1 },
      { genre: 'etat', cible: 'ilyanwe', camp: 'groupe', id: 'inconscient', valeur: 1 },
    ]);
  });
});
