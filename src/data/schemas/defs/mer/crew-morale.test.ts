/** MDG 74 l.13, l.21-48. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './crew-morale';

const source = { book: 'livre-du-moral-de-test', page: 1 };
const jauge = (id: string, plus: object = {}) => ({
  id, type: 'jauges', label: id, porteur: 'navire', base: 0, facteurs: [{ id: 'solde-de-test', label: 'Solde de test', effet: { sign: 1, dice: { n: 1, sides: 10 } }, source }], source, ...plus,
});
const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre du Moral de test', abbr: 'LMT', langue: null, folder: null }],
  'jauges.json': [jauge('moral-de-test', { cadence: { semaines: 1 } }), jauge('jauge-sans-cadence')] as unknown as LivreDeTest['jauges.json'],
  'creatures.json': [{ id: 'officier-de-test', type: 'creatures', label: 'Officier de test' }] as unknown as LivreDeTest['creatures.json'],
});
const document = {
  id: 'moral-de-test', type: 'crew-morale', label: 'Moral de test', source, jauge: { id: 'moral-de-test' },
  paies: [{ facteur: { id: 'solde-de-test' }, foisLaSolde: 1, recommandee: true }],
  circonstances: [{ constatDuBord: 'maladie', facteur: { id: 'solde-de-test' } }],
  encadrement: { officier: { id: 'officier-de-test' }, paliers: [{ min: null, max: 10, facteur: { id: 'solde-de-test' } }, { min: 11, max: null }] },
};
const fautes = (plus: object) => (parserSousCatalogue(schema, { ...document, ...plus }, cat).error?.issues ?? []).map((i) => i.path.join('.'));

describe('crew-morale.json — le bord et la jauge du Moral', () => {
  it('admet une jauge de navire à recalcul périodique, et la refuse sans recalcul', () => {
    expect(fautes({})).toEqual([]);
    expect(fautes({ jauge: { id: 'jauge-sans-cadence' } })).toEqual(['jauge.id']);
  });

  it('refuse une paie ou un constat dont le facteur n’est pas de la jauge', () => {
    expect(fautes({ paies: [{ facteur: { id: 'inconnu' }, foisLaSolde: 1 }] })).toEqual(['paies.0.facteur.id']);
    expect(fautes({ circonstances: [{ constatDuBord: 'maladie', facteur: { id: 'inconnu' } }] })).toEqual(['circonstances.0.facteur.id']);
  });

  it('refuse un palier d’officiers dont le facteur n’est pas de la jauge, et des paliers qui ne sont pas d’un seul tenant (MDG 74 l.39, l.48)', () => {
    const paliers = (...p: object[]) => fautes({ encadrement: { officier: { id: 'officier-de-test' }, paliers: p } });
    const facteur = { id: 'solde-de-test' };
    expect(paliers({ min: null, max: 50 }, { min: 51, max: null, facteur })).toEqual([]);
    expect(paliers({ min: null, max: 60 }, { min: 51, max: null, facteur })).toEqual(['encadrement.paliers']);
    expect(paliers({ min: null, max: null, facteur: { id: 'inconnu' } })).toEqual(['encadrement.paliers.0.facteur.id']);
  });
});
