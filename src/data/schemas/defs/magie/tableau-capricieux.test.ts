/** MSRC 15 l.162-170. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, LIVRE_DE_TEST, SOURCE_DE_TEST } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './tableau-capricieux';

const cat = catalogueDeTest(LIVRE_DE_TEST);
const table = {
  id: 'caprices-de-fixture', type: 'tableau-capricieux', label: 'Caprices de test',
  maison: 'Document synthétique pour le test.',
  source: SOURCE_DE_TEST,
  die: { n: 1, sides: 10 },
  entries: [
    { id: 'caprice-bas', min: 1, max: 3, dr: -1 },
    { id: 'caprice-median', min: 4, max: 6, dr: 0 },
    { id: 'caprice-haut', min: 7, max: 10, dr: 1 },
  ],
};

describe('tableau-capricieux.json — rangées', () => {
  it('accepte une table qui couvre le d10', () => {
    expect(parserSousCatalogue(schema, table, cat).success).toBe(true);
  });

  it('refuse une rangée retirée en nommant le trou dans le d10', () => {
    const resultat = parserSousCatalogue(schema, { ...table, entries: [table.entries[0], table.entries[2]] }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['entries'],
        message: "tableau-capricieux.json › caprices-de-fixture : les rangées ne couvrent pas le 1d10 d'un seul tenant"
          + ' — la rangée « caprice-haut » (7-10) commence à 7 au lieu de 4.',
      }),
    ]);
  });
});
