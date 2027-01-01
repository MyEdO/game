import { describe, it, expect } from 'vitest';
import { descRefSchemaDe, MIN_FRAGMENTS } from './valeurs/prose';
import { adresseDeTest, catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';

const descRefSchema = descRefSchemaDe();

const LIVRE = 'livre-de-l-adresse-de-test';
const CATALOGUE_AVEC_LIVRE = catalogueDeTest({
  'books.json': [{ id: LIVRE, type: 'books', label: 'Livre de l’adresse de test', abbr: 'LAT', langue: null, folder: null }],
});
const CATALOGUE_SANS_LIVRE = catalogueDeTest({});
const ADRESSE = adresseDeTest(LIVRE);

describe('descRefSchemaDe — le seuil d’une adresse', () => {
  it('au seuil, le schéma accepte l’adresse dans le catalogue qui porte le livre', () => {
    expect(ADRESSE.parts).toHaveLength(MIN_FRAGMENTS);
    expect(parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_AVEC_LIVRE).success).toBe(true);
  });

  it('le schéma vérifie la présence du livre pour une même adresse complète', () => {
    expect(parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_AVEC_LIVRE).success).toBe(true);
    const resultat = parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_SANS_LIVRE);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['book'] }),
    ]);
    expect(parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_AVEC_LIVRE).success).toBe(true);
  });

  it('sous le seuil, le schéma n’y voit pas une adresse', () => {
    const enComposition = { ...ADRESSE, parts: ADRESSE.parts.slice(0, MIN_FRAGMENTS - 1) };
    const resultat = parserSousCatalogue(descRefSchema, enComposition, CATALOGUE_AVEC_LIVRE);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['parts'] }),
    ]);
  });
});
