/** MDG 14 l.143, l.151-179. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { schema } from './crew-morale';

const source = { book: 'livre-du-moral-de-test', page: 1 };
const jauge = (id: string, plus: object = {}) => ({
  id, type: 'jauges', label: id, porteur: 'navire', base: 0, facteurs: [{ id: 'solde-de-test', label: 'Solde de test', effect: { sign: 1, dice: { n: 1, sides: 10 } }, source }], source, ...plus,
});
const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre du Moral de test', abbr: 'LMT', language: null, folder: null }],
  'jauges.json': [jauge('moral-de-test', { cadence: { semaines: 1 } }), jauge('jauge-sans-cadence')] as unknown as LivreDeTest['jauges.json'],
});
const document = {
  id: 'moral-de-test', type: 'crew-morale', label: 'Moral de test', source, jauge: { id: 'moral-de-test' },
  paies: [{ facteur: { id: 'solde-de-test' }, mul: 1, recommandee: true }],
  circonstances: [{ fait: 'maladie', facteur: { id: 'solde-de-test' } }],
};
const fautes = (plus: object) => (parserSousCatalogue(schema, { ...document, ...plus }, cat).error?.issues ?? []).map((i) => i.path.join('.'));

describe('crew-morale.json — le bord et la jauge du Moral', () => {
  it('admet une jauge de navire à recalcul périodique, et la refuse sans recalcul', () => {
    expect(fautes({})).toEqual([]);
    expect(fautes({ jauge: { id: 'jauge-sans-cadence' } })).toEqual(['jauge.id']);
  });

  it('refuse une paie ou un constat dont le facteur n’est pas de la jauge', () => {
    expect(fautes({ paies: [{ facteur: { id: 'inconnu' }, mul: 1 }] })).toEqual(['paies.0.facteur.id']);
    expect(fautes({ circonstances: [{ fait: 'maladie', facteur: { id: 'inconnu' } }] })).toEqual(['circonstances.0.facteur.id']);
  });
});
