/** MDG 13 l.71, l.75. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './naval-progression';

const source = { book: 'livre-de-progression-de-test', page: 1 };
const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre de Progression de test', abbr: 'LPT', language: null, folder: null }],
});
const bandes = [
  { id: 'half', mode: 'half', min: null, max: 0, desc: 'Bande basse de test.', source },
  { id: 'normal', mode: 'normal', min: 1, max: 3, desc: 'Bande médiane de test.', source },
  { id: 'plus2', mode: 'plus2', min: 4, max: null, desc: 'Bande haute de test.', source },
];
const document = {
  id: 'progression-de-test', type: 'naval-progression', label: 'Progression de test', source, entries: bandes,
};

describe('naval-progression.json — les bandes de DR couvrent le Test de Navigation d’un seul tenant', () => {
  it('accepte les bandes, puis refuse une bande du milieu sans plancher', () => {
    expect(parserSousCatalogue(schema, document, cat).success).toBe(true);
    const resultat = parserSousCatalogue(schema, { ...document, entries: [bandes[0], { ...bandes[1], min: null }, bandes[2]] }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['entries'],
        message: "naval-progression.json : les bandes ne couvrent pas les DR du Test de Navigation d'un seul tenant"
          + ' — la bande « normal » commence à null au lieu de 1.',
      }),
    ]);
  });

  it('refuse une bande du milieu sans plafond, en la nommant', () => {
    const resultat = parserSousCatalogue(schema, { ...document, entries: [bandes[0], { ...bandes[1], max: null }, bandes[2]] }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['entries'],
        message: "naval-progression.json : les bandes ne couvrent pas les DR du Test de Navigation d'un seul tenant"
          + " — la bande « normal » n'a pas de borne haute.",
      }),
    ]);
  });
});
