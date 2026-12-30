/** LDB 04 l.93-101 ; NADJ 50 l.11-20 ; ADE II 08 l.11-20 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './especes-aleatoires';

const vide = catalogueDeTest({});
const source = { book: idDeFixtureSousCatalogue('book', 'livre-des-especes-de-test', undefined, vide), page: 1 };
const colline = idDeFixtureSousCatalogue('race', 'race-de-la-colline', undefined, vide);
const vallee = idDeFixtureSousCatalogue('race', 'race-de-la-vallee', undefined, vide);
const colonne = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-des-especes-de-test', 'colonne', vide);
const ouvrirLaVallee = idDeFixtureSousCatalogue('regleOptionnelle', 'ouvrir-la-vallee', undefined, vide);

type EspeceDeTest = NonNullable<LivreDeTest['species.json']>[number];

const espece = (id: string, race: EspeceDeTest['refChar']['id']): EspeceDeTest => ({
  id, type: 'species', label: id, source, refChar: { id: race }, refCareer: { id: colonne },
  movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [],
  baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
    dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
});

const especeDeLaColline = espece('espece-de-la-colline', colline);
const especeDeLaVallee = espece('espece-de-la-vallee', vallee);
const livre: LivreDeTest = {
  'books.json': [{ id: source.book, type: 'books', label: 'Livre des espèces de test', abbr: 'LET', langue: null, folder: null }],
  'races.json': [documentDeRaceDeTest(colline, source), documentDeRaceDeTest(vallee, source)],
  'species.json': [especeDeLaColline, { ...especeDeLaVallee, gatedByRule: { id: ouvrirLaVallee } }],
  'reglesOptionnelles.json': [
    { id: ouvrirLaVallee, type: 'reglesOptionnelles', label: 'Ouvrir la vallée', citation: 'Règle de test', group: 'Test', kind: 'flag', default: false },
  ],
};

const catalogue = catalogueDeTest(livre);
const catalogueSansCondition = catalogueDeTest({ ...livre, 'species.json': [especeDeLaColline, especeDeLaVallee] });
const tableDeLaColline = {
  id: 'table-de-la-colline', type: 'especes-aleatoires', label: 'Table de la colline', source,
  die: { n: 1, sides: 10 }, entries: [{ id: especeDeLaColline.id, min: 1, max: 10 }],
};
const tableDesDeuxRaces = {
  ...tableDeLaColline, id: 'table-des-deux-races', label: 'Table des deux races',
  entries: [{ id: especeDeLaColline.id, min: 1, max: 5 }, { id: especeDeLaVallee.id, min: 6, max: 10 }],
};

describe('especes-aleatoires.json — couverture du dé', () => {
  it('accepte une table qui couvre le d10 d’un seul tenant', () => {
    expect(parserSousCatalogue(schema, [tableDesDeuxRaces], catalogueSansCondition).success).toBe(true);
  });

  it('refuse, en le nommant, un trou entre deux rangées', () => {
    const tableAvecTrou = {
      ...tableDesDeuxRaces,
      entries: [{ id: especeDeLaColline.id, min: 1, max: 4 }, { id: especeDeLaVallee.id, min: 6, max: 10 }],
    };
    const resultat = parserSousCatalogue(schema, [tableAvecTrou], catalogueSansCondition);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'entries'],
        message: "especes-aleatoires.json › table-des-deux-races : les rangées ne couvrent pas le 1d10 d'un seul tenant"
          + ' — la rangée 6-10 (espece-de-la-vallee) commence à 6 au lieu de 5.',
      }),
    ]);
  });
});

describe('especes-aleatoires.json — un seul document par jeu de races', () => {
  it('refuse, en nommant le jeu et les deux documents, un second document au même jeu de races', () => {
    const doublon = { ...tableDesDeuxRaces, id: 'table-en-double' };
    const resultat = parserSousCatalogue(schema, [tableDeLaColline, tableDesDeuxRaces, doublon], catalogue);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: [2, 'entries'],
        message: 'especes-aleatoires.json › table-en-double : le jeu de races « race-de-la-colline, race-de-la-vallee » est déjà celui du document « table-des-deux-races » : un seul document par jeu de races.',
      }),
    ]);
  });

  it('accepte un second document à un jeu de races différent', () => {
    expect(parserSousCatalogue(schema, [tableDeLaColline, tableDesDeuxRaces], catalogue).success).toBe(true);
  });

  it('exige les tableaux des jeux de races atteignables dans le catalogue passé', () => {
    const tables = [tableDesDeuxRaces];
    expect(parserSousCatalogue(schema, tables, catalogueSansCondition).success).toBe(true);
    const resultat = parserSousCatalogue(schema, tables, catalogue);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ message: 'especes-aleatoires.json : aucun document pour le jeu de races « race-de-la-colline ».' }),
    ]);
    expect(parserSousCatalogue(schema, tables, catalogueSansCondition).success).toBe(true);
  });
});
