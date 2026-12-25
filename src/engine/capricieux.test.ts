import { describe, it, expect } from 'vitest';
import { drDuCapricieux } from './social';
import { deDuCapricieux } from '../data/schemas/catalogue/social';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const table = catalogueDuBanc()['tableau-capricieux.json']!;
const cat = catalogueDeTest({ 'tableau-capricieux.json': table });

/** Son application au DR du Test résolu est mesurée par `noyau/capricieux-flow.hors-store.test.ts`. MSRC 15 l.151-159 */
describe('drDuCapricieux — la table Capricieux (MSRC 15 l.151-159)', () => {
  it.each([
    [1, -2], [2, -1], [3, -1], [4, 0], [7, 0], [8, 1], [9, 1], [10, 2],
  ])('face %i → DR %i', (face, dr) => {
    expect(drDuCapricieux(face, cat)).toBe(dr);
  });

  it('le dé est celui que porte la table', () => {
    const court = catalogueDeTest({ 'tableau-capricieux.json': { ...table, die: { n: 1, sides: 4 } } });
    expect([cat, court].map(deDuCapricieux)).toMatchObject([{ n: 1, sides: 10 }, { n: 1, sides: 4 }]);
  });
});
