/** #1681, #5070. */
import { describe, expect, it } from 'vitest';
import { adresseDeTest, catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { schema } from './stakes';

const livre = {
  'books.json': [{
    id: 'livre-des-enjeux-de-test', type: 'books', label: 'Livre des enjeux de test',
    abbr: 'LET', language: null, folder: null,
  }],
} satisfies LivreDeTest;
const catalogueSansFoyer = catalogueDeTest(livre);
const source = { book: idDeFixtureSousCatalogue('book', livre['books.json'][0].id, undefined, catalogueSansFoyer), page: 1 };
const foyer = {
  id: 'foyer-des-enjeux-de-test', type: 'regles', label: 'Foyer des enjeux de test', source,
  descRef: adresseDeTest(source.book),
} satisfies NonNullable<LivreDeTest['regles.json']>[number];
const catalogue = catalogueDeTest({ ...livre, 'regles.json': [foyer] });

const rule = { type: 'regle', id: idDeFixtureSousCatalogue('regle', foyer.id, undefined, catalogue) } as const;
const [nuit, voyage, flux, combatSansGabarit, combatSurSource] = [
  {
    id: 'enjeu-de-nuit-de-test', type: 'stakes', label: 'Enjeu de nuit de test', source,
    cascade: 'nuit', template: 'Gabarit de nuit', form: 'descripteur', rule,
  },
  {
    id: 'enjeu-de-voyage-de-test', type: 'stakes', label: 'Enjeu de voyage de test', source,
    cascade: 'voyage', template: 'Gabarit de voyage', form: 'descripteur', rule,
  },
  {
    id: 'enjeu-de-flux-de-test', type: 'stakes', label: 'Enjeu de flux de test', source,
    cascade: 'flux', template: 'Gabarit de flux', form: 'descripteur', entryCategory: 'symptoms',
  },
  {
    id: 'enjeu-de-combat-de-test', type: 'stakes', label: 'Enjeu de combat de test', source,
    cascade: 'combat', rule,
  },
  {
    id: 'enjeu-de-combat-sur-source-de-test', type: 'stakes', label: 'Enjeu de combat sur source de test', source,
    cascade: 'combat', template: 'Gabarit de combat', form: 'descripteur', entryFromSource: true,
  },
] as const satisfies NonNullable<LivreDeTest['stakes.json']>;

const refus = (doc: unknown) => parserSousCatalogue(schema, doc, catalogue).error?.issues;

describe('stakes.json — une collection, quatre cascades, leurs invariants gardés au parse', () => {
  it('accepte les quatre cascades quand le foyer cité figure dans le catalogue reçu', () => {
    const doc = [nuit, voyage, flux, combatSansGabarit, combatSurSource];
    expect(parserSousCatalogue(schema, doc, catalogue).success).toBe(true);
    expect(parserSousCatalogue(schema, doc, catalogueSansFoyer).error?.issues).toEqual(
      [0, 1, 3].map((rang) => expect.objectContaining({
        path: [rang, 'rule', 'id'],
        message: expect.stringContaining(`« ${foyer.id} » est absent du catalogue`),
      })),
    );
    expect(parserSousCatalogue(schema, doc, catalogue).success).toBe(true);
  });

  it('`form` et `template` vont ensemble', () => {
    const { form: _forme, ...sansForme } = nuit;
    expect(refus([sansForme])).toContainEqual(expect.objectContaining({
      path: [0, 'form'], message: expect.stringContaining('la forme qualifie le gabarit'),
    }));
  });

  it('une cascade à PORTE refuse une entrée sans foyer ni catégorie d’entrée ; le voyage l’admet', () => {
    const { rule: _foyerDeNuit, ...nuitSansFoyer } = nuit;
    expect(refus([nuitSansFoyer])).toContainEqual(expect.objectContaining({
      path: [0, 'rule'], message: expect.stringContaining('ni foyer (rule) ni catégorie d’entrée'),
    }));
    const { rule: _foyerDeVoyage, ...voyageSansFoyer } = voyage;
    expect(parserSousCatalogue(schema, [voyageSansFoyer], catalogue).success).toBe(true);
  });

  it('une clé de CHARGE d’une autre cascade est refusée, en nommant la cascade', () => {
    expect(refus([{ ...voyage, entryCategory: flux.entryCategory }])).toContainEqual(expect.objectContaining({
      message: expect.stringContaining('« entryCategory » n’appartient qu’au(x) cas cascade « nuit, flux, combat »'),
    }));
  });

  it('l’id est la seule identité : deux entrées ne portent pas le même, une `cle` est refusée', () => {
    expect(refus([combatSansGabarit, { ...combatSurSource, id: combatSansGabarit.id }])).toContainEqual(expect.objectContaining({
      message: expect.stringContaining(`« ${combatSansGabarit.id} » dupliqué`),
    }));
    expect(refus([{ ...voyage, cle: 'fleuveNavigation' }])).toContainEqual(expect.objectContaining({
      message: expect.stringContaining('Clé non reconnue : "cle"'),
    }));
  });

  it('une catégorie d’entrée sans pool est refusée', () => {
    expect(refus([{ ...flux, entryCategory: 'categorie-sans-pool' }])).toContainEqual(expect.objectContaining({
      path: [0, 'entryCategory'],
      message: expect.stringContaining('la catégorie d’entrée « categorie-sans-pool » n’a aucun pool'),
    }));
  });
});
