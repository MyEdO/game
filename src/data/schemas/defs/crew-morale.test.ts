/** MDG 14 l.188, l.199. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { schema } from './crew-morale';

const source = { book: 'livre-du-moral-de-test', page: 1 };
const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre du Moral de test', abbr: 'LMT', language: null, folder: null }],
});
const bandes = [
  { id: 'moral-bas-de-test', label: 'Moral bas de test', min: null, max: 0 },
  { id: 'moral-median-de-test', label: 'Moral médian de test', min: 1, max: 3 },
  { id: 'moral-haut-de-test', label: 'Moral haut de test', min: 4, max: null },
].map((bande) => ({ ...bande, captainCmdDR: 0, crewTestDR: 0, desc: 'Bande de test.', source }));
const document = {
  id: 'moral-de-test', type: 'crew-morale', label: 'Moral de test', source,
  base: 0, factors: [], bands: bandes,
};

describe('crew-morale.json — les bandes de Moral couvrent le score d’un seul tenant', () => {
  it('accepte les bandes, puis refuse une bande du milieu sans plafond', () => {
    expect(parserSousCatalogue(schema, document, cat).success).toBe(true);
    const resultat = parserSousCatalogue(schema, { ...document, bands: [bandes[0], { ...bandes[1], max: null }, bandes[2]] }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['bands'],
        message: "crew-morale.json : les bandes ne couvrent pas le score de Moral d'un seul tenant"
          + " — la bande « moral-median-de-test » n'a pas de borne haute.",
      }),
    ]);
  });

  it('refuse la première bande refermée par un plancher, en la nommant', () => {
    const resultat = parserSousCatalogue(schema, { ...document, bands: [{ ...bandes[0], min: 0 }, bandes[1], bandes[2]] }, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['bands'],
        message: "crew-morale.json : les bandes ne couvrent pas le score de Moral d'un seul tenant"
          + ' — la bande « moral-bas-de-test » est la PREMIÈRE et porte un plancher (0) : sa borne basse reste OUVERTE (`min: null`).',
      }),
    ]);
  });
});
