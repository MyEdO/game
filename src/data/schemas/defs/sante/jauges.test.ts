/** EERC 108 l.5-39 ; MyEdO/game#7711 : les constats que lit une jauge de lieu ou de chef. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './jauges';

const source = { book: 'livre-des-lieux-de-test', page: 1 };
const cat = catalogueDeTest({ 'books.json': [{ id: source.book, type: 'books', label: 'Livre des lieux de test', abbr: 'LLT', language: null, folder: null }] });
const jauge = {
  id: 'humeur-de-test', type: 'jauges', label: 'Humeur de test', porteur: 'lieu', base: 0, cadence: { semaines: 1 }, source,
  facteurs: [{ id: 'corvee-de-test', label: 'Corvée de test', effect: { sign: -1, dice: { n: 1, sides: 10 } }, source }],
  circonstances: [{ fait: 'corvee', facteur: { id: 'corvee-de-test' } }],
};
const fautes = (plus: object) => (parserSousCatalogue(schema, [{ ...jauge, ...plus }], cat).error?.issues ?? []).map((i) => i.path.join('.'));

describe('jauges.json — les constats d’un lieu', () => {
  it('une jauge de lieu à recalcul périodique les lit ; sans recalcul, ou d’un navire, elle est refusée', () => {
    expect(fautes({})).toEqual([]);
    expect(fautes({ cadence: undefined })).toContain('0.circonstances');
    expect(fautes({ porteur: 'navire' })).toContain('0.circonstances');
  });

  it('un constat nomme un facteur de la jauge ; un lieu n’a ni règle de Groupe ni âge', () => {
    expect(fautes({ circonstances: [{ fait: 'corvee', facteur: { id: 'inconnu' } }] })).toEqual(['0.circonstances.0.facteur.id']);
    expect(fautes({ revueA: 'aventure' })).toContain('0.revueA');
  });

  it('une jauge de chef lit ce qui arrive à un chef, selon son caractère ; un lieu ne lit ni l’un ni l’autre', () => {
    const circonstances = [{ fait: 'sansGages', caractere: 'interet', facteur: { id: 'corvee-de-test' } }];
    expect(fautes({ porteur: 'chef', circonstances })).toEqual([]);
    expect(fautes({ circonstances })).toEqual(['0.circonstances.0.fait', '0.circonstances.0.caractere']);
    expect(fautes({ porteur: 'chef' })).toEqual(['0.circonstances.0.fait']);
  });

  it('seul le palier d’une jauge de chef règle la conduite d’un chef', () => {
    const paliers = [{ id: 'palier-de-test', label: 'Palier de test', desc: 'Texte de test.', min: null, max: null, conduite: 'seVend', source }];
    expect(fautes({ porteur: 'avisDeChef', circonstances: undefined, paliers })).toEqual([]);
    expect(fautes({ paliers })).toEqual(['0.paliers.0.conduite']);
  });
});
