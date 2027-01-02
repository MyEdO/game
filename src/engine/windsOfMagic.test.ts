import { describe, it, expect } from 'vitest';
import { windsModFromRoll, hasSecondeVue, windsModLine } from './windsOfMagic';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { deDesVents } from '../data/schemas/catalogue/vents-tourbillonnants';
import { combattantDeTest } from './combattantDeTest.testkit';

const catalogue = catalogueDeTest({
  'vents-tourbillonnants.json': {
    id: 'force-des-vents', type: 'vents-tourbillonnants', label: 'Vents Tourbillonnants',
    die: { n: 1, sides: 10 },
    entries: [
      { id: 'tres-faibles', label: 'Vents très faibles', min: 1, max: 1, mod: -30 },
      { id: 'faibles', label: 'Vents faibles', min: 2, max: 3, mod: -10 },
      { id: 'stables', label: 'Vents stables', min: 4, max: 7, mod: 0 },
      { id: 'forts', label: 'Vents forts', min: 8, max: 9, mod: 10 },
      { id: 'tres-forts', label: 'Vents très forts', min: 10, max: 10, mod: 30 },
    ],
  },
});

/** Option : Vents Tourbillonnants (LDB 46 l.182-192). Table verbatim l.186-192. */
describe('windsOfMagic — Tableau des Vents Tourbillonnants (LDB 46 l.186-192)', () => {
  it('mappe chaque fourchette 1d10 sur son modificateur verbatim', () => {
    expect(windsModFromRoll(1, catalogue)).toBe(-30);
    expect(windsModFromRoll(2, catalogue)).toBe(-10);
    expect(windsModFromRoll(3, catalogue)).toBe(-10);
    expect(windsModFromRoll(4, catalogue)).toBe(0);
    expect(windsModFromRoll(5, catalogue)).toBe(0);
    expect(windsModFromRoll(6, catalogue)).toBe(0);
    expect(windsModFromRoll(7, catalogue)).toBe(0);
    expect(windsModFromRoll(8, catalogue)).toBe(10);
    expect(windsModFromRoll(9, catalogue)).toBe(10);
    expect(windsModFromRoll(10, catalogue)).toBe(30);
  });

  it('lit le dé, la force et la ligne de journal du même livre privé', () => {
    const prive = catalogueDeTest({
      'vents-tourbillonnants.json': {
        id: 'force-des-vents', type: 'vents-tourbillonnants', label: 'Vents privés', die: { n: 1, sides: 6 },
        entries: [{ id: 'ligne-absente-du-processus', label: 'Vent privé', min: 1, max: 6, mod: 47 }],
      },
    });
    expect([deDesVents(prive), deDesVents(catalogue)]).toMatchObject([{ n: 1, sides: 6 }, { n: 1, sides: 10 }]);
    const tirage = { roll: 6, mod: windsModFromRoll(6, prive) };
    expect(windsModLine(tirage, prive)).toEqual({
      label: 'Vent privé', value: 47, famille: 'jet', ref: { category: 'ventsTourbillonnants', id: 'ligne-absente-du-processus' },
    });
  });

  it('hasSecondeVue : le Talent dont la donnée voit les Vents (`voitLesVents`), possédé au moins une fois', () => {
    const talent = (id: string, plus: object) => ({ id, type: 'talents', label: id, max: 1, test: null, source: { book: 'livre-de-base', page: 1 }, ...plus });
    const voyants = catalogueDeTest({ 'talents.json': [talent('voyant-de-test', { combat: { voitLesVents: true } }), talent('aveugle-de-test', {})] as never });
    const porteur = (talentId: string, times: number) => combattantDeTest({ talents: [{ id: talentId, times }] });
    expect(hasSecondeVue(porteur('voyant-de-test', 1), voyants)).toBe(true);
    expect(hasSecondeVue(porteur('aveugle-de-test', 1), voyants)).toBe(false);
    expect(hasSecondeVue(porteur('voyant-de-test', 0), voyants)).toBe(false);
  });
});
