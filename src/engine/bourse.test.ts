import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bourseInstanceOf, setBourseBrass, withBourseMoney } from './bourse';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';

describe('Bourse personnelle', () => {
  // LDB 64 l.11
  it('matérialise la bourse du catalogue reçu pour un même solde', () => {
    const catalogue = (label: string) => catalogueDeTest({
      'trappings.json': [{
        id: 'bourse', type: 'trappings', accord: 'masculin', label, categorie: 'trapping', subType: null,
        availability: null, price: null, qualities: [], source: { book: 'livre-de-base', page: 301 },
      }],
    });
    const a = catalogue('Bourse du premier banc');
    const b = catalogue('Bourse du second banc');

    for (const [cat, label] of [[a, 'Bourse du premier banc'], [b, 'Bourse du second banc'], [a, 'Bourse du premier banc']] as const) {
      const porteur = combattantDeTest({ items: [] });
      expect(setBourseBrass(porteur, 4, idsDeTest, cat)).toBe(4);
      expect(bourseInstanceOf(porteur)).toMatchObject({
        trappingId: 'bourse', label, money: { gold: 0, silver: 0, brass: 4 },
      });
    }
  });

  it('nomme la bourse absente du catalogue et préserve l’inventaire du porteur', () => {
    const porteur = combattantDeTest({ items: [] });
    const cat = catalogueDeTest({});

    expect(() => withBourseMoney(porteur, { gold: 0, silver: 0, brass: 4 }, idsDeTest, cat))
      .toThrow('[Bourse du catalogue] « bourse »');
    expect(porteur.items).toEqual([]);
  });
});
