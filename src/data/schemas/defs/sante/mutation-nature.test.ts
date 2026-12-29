/** LDB 19 l.76-81 ; ADE II 02 l.172-177 ; NADJ 15 l.174. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { lecteurDe, parserSousCatalogue } from '../../catalogue/references';
import { espaceDe } from '../../grammaire/ref';
import { schema } from './mutation-nature';

const vide = catalogueDeTest({});
const source = { book: idDeFixtureSousCatalogue('book', 'livre-des-mutations-de-test', undefined, vide), page: 1 };
const RACES = ['race-de-fixture-a', 'race-de-fixture-b'];
const tableEtrangere = 'table-de-corruption-de-fixture';
const mutation = idDeFixtureSousCatalogue('mutation', 'mutation-de-fixture', undefined, vide);
const tablesDeMutation = ['physique', 'mentale', tableEtrangere].map((id) => ({
  id, type: 'mutationTables' as const, label: id, source, die: { n: 1, sides: 1 },
  entries: [{ id: mutation, min: 1, max: 1 }],
}));
const livre = {
  'books.json': [{ id: source.book, type: 'books', label: 'Livre des mutations de test', abbr: 'LMT', langue: null, folder: null }],
  'races.json': RACES.map((race) => documentDeRaceDeTest(race, source)),
  'mutationTables.json': tablesDeMutation,
} satisfies LivreDeTest;
const cat = catalogueDeTest(livre);
const catalogueSansLaSecondeRace = catalogueDeTest({ ...livre, 'races.json': [livre['races.json'][0]] });

type Rangee = { id: string; min: number; max: number };
const document = (race: string, entries: Rangee[]) => ({
  id: 'nature-' + race, type: 'mutation-nature', label: race, race: { id: race }, die: { n: 1, sides: 100 }, source, entries,
});
const moitie: Rangee[] = [{ id: 'physique', min: 1, max: 50 }, { id: 'mentale', min: 51, max: 100 }];
const toutes = () => RACES.map((race) => document(race, moitie));

describe('mutation-nature.json — un document par race du catalogue, son dé couvert', () => {
  it('accepte un document par race, chacun couvrant le d100 d’un seul tenant', () => {
    expect(parserSousCatalogue(schema, toutes(), cat).success).toBe(true);
  });

  it('refuse, en le nommant, un trou entre deux rangées', () => {
    const docs = toutes();
    docs[0] = document(RACES[0], [{ id: 'physique', min: 1, max: 50 }, { id: 'mentale', min: 52, max: 100 }]);
    expect(parserSousCatalogue(schema, docs, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'entries'],
        message: "mutation-nature.json › nature-race-de-fixture-a : les rangées ne couvrent pas le 1d100 d'un seul tenant"
          + ' — la rangée 52-100 (mentale) commence à 52 au lieu de 51.',
      }),
    ]);
  });

  it('refuse une race tirée par deux documents, en les nommant', () => {
    const docs = [...toutes(), { ...document(RACES[1], moitie), id: 'nature-bis' }];
    expect(parserSousCatalogue(schema, docs, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: [2, 'race'],
        message: 'mutation-nature.json › nature-bis : la race « race-de-fixture-b » est déjà celle du document'
          + ' « nature-race-de-fixture-b » : un seul document par race.',
      }),
    ]);
  });

  it('exige un document pour chaque race du catalogue passé', () => {
    const docs = [document(RACES[0], moitie)];
    const resultat = parserSousCatalogue(schema, docs, cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: [],
        message: 'mutation-nature.json : aucun document ne tire la nature de la mutation de la race « race-de-fixture-b ».',
      }),
    ]);
    expect(parserSousCatalogue(schema, docs, catalogueSansLaSecondeRace).success).toBe(true);
    expect(parserSousCatalogue(schema, docs, cat).error?.issues).toEqual(resultat.error?.issues);
  });

  it('refuse, en la nommant, une race absente du catalogue', () => {
    const docs = [...toutes(), document('race-absente', moitie)];
    expect(parserSousCatalogue(schema, docs, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: [2, 'race', 'id'],
        message: '« race-absente » est absent du catalogue des races (races.json).',
      }),
    ]);
  });

  it('refuse une rangée dont le Tableau de Corruption connu est hors des deux natures', () => {
    expect(lecteurDe(cat)(espaceDe('mutationTable'))?.has(tableEtrangere)).toBe(true);
    const docs = toutes();
    docs[0] = document(RACES[0], [{ id: tableEtrangere, min: 1, max: 50 }, moitie[1]]);
    expect(parserSousCatalogue(schema, docs, cat).error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'entries', 0, 'id'],
        message: 'mutation-nature.json › nature-race-de-fixture-a : la rangée 1-50 tire « table-de-corruption-de-fixture »,'
          + " qui n'est pas une nature de mutation (physique, mentale).",
      }),
    ]);
  });
});
