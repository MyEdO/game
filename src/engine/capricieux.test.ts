import { describe, it, expect } from 'vitest';
import { tirerLeCapricieux } from './social';
import { deSelonLaPlage, desEnSuite } from './dice.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const table = catalogueDuBanc()['tableau-capricieux.json']!;
const cat = catalogueDeTest({ 'tableau-capricieux.json': table });

/**
 * Capricieux (Trait de créature, MSRC 15 l.151-159) : « lancez un dé selon le Tableau suivant : »
 * | 1d10 | 1 Soustraire 2 au DR | 2-3 Soustraire 1 au DR | 4-7 Utiliser le DR indiqué | 8-9 Ajouter 1 au DR | 10 Ajouter 2 au DR |.
 * Son application au DR du Test RÉSOLU est mesurée par `noyau/capricieux-flow.hors-store.test.ts`.
 */
describe('tirerLeCapricieux — la table Capricieux (MSRC 15 l.151-159)', () => {
  it.each([
    [1, -2], [2, -1], [3, -1], [4, 0], [7, 0], [8, 1], [9, 1], [10, 2],
  ])('face %i → DR %i', (face, dr) => {
    expect(tirerLeCapricieux(desEnSuite([face]), cat)).toEqual({ roll: face, dr });
  });

  it('le tirage se fait au dé que porte la table', () => {
    const court = catalogueDeTest({ 'tableau-capricieux.json': { ...table, die: { n: 1, sides: 4 } } });
    const rng = deSelonLaPlage((_min, max) => max);

    expect([cat, court, cat].map((sous) => tirerLeCapricieux(rng, sous))).toEqual([
      { roll: 10, dr: 2 }, { roll: 4, dr: 0 }, { roll: 10, dr: 2 },
    ]);
  });
});
