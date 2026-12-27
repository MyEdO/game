/** #3578 L1 ; LDB 05 l.514-531. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './talents-aleatoires';

const source = { book: idDeFixtureSousCatalogue('book', 'livre-des-talents-de-test', undefined, catalogueDeTest({})), page: 1 };
const talents = ['talent-de-l-aube', 'talent-de-brume', 'talent-du-soir'].map((id) => ({
  id, type: 'talents' as const, label: id, max: 1, test: null, source,
}));
const [premier, median, dernier] = talents;
const livre = {
  'books.json': [{ id: source.book, type: 'books', label: 'Livre des Talents de test', abbr: 'LTT', language: null, folder: null }],
  'talents.json': talents,
} satisfies LivreDeTest;
const catalogue = catalogueDeTest(livre);
const catalogueSansTalent = catalogueDeTest({ ...livre, 'talents.json': [premier, dernier] });

const table = {
  id: 'table-des-talents-de-test', type: 'talents-aleatoires', label: 'Table des Talents de test', source,
  die: { n: 1, sides: 100 },
  entries: [{ id: premier.id, min: 1, max: 30 }, { id: median.id, min: 31, max: 60 }, { id: dernier.id, min: 61, max: 100 }],
};

describe('talents-aleatoires.json — références de Talent et couverture du dé', () => {
  it('juge les rangées sous le catalogue passé', () => {
    const document = [table];
    expect(parserSousCatalogue(schema, document, catalogue).success).toBe(true);
    const resultat = parserSousCatalogue(schema, document, catalogueSansTalent);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'entries', 1, 'id'],
        message: `« ${median.id} » est absent du catalogue des talents (talents.json).`,
      }),
    ]);
    expect(parserSousCatalogue(schema, document, catalogue).success).toBe(true);
  });

  it('refuse une rangée retirée en nommant le trou dans le d100', () => {
    const resultat = parserSousCatalogue(schema, [{ ...table, entries: [table.entries[0], table.entries[2]] }], catalogue);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'entries'],
        message: `talents-aleatoires.json › ${table.id} : les rangées ne couvrent pas le 1d100 d'un seul tenant`
          + ` — la rangée « ${dernier.id} » commence à 61 au lieu de 31.`,
      }),
    ]);
  });
});
