import { describe, it, expect } from 'vitest';
import { adresseUnPassage, descRefSchema, MIN_FRAGMENTS } from './valeurs/prose';
import { adresseDeTest, catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';

const LIVRE = 'livre-de-l-adresse-de-test';
const CATALOGUE_AVEC_LIVRE = catalogueDeTest({
  'books.json': [{ id: LIVRE, type: 'books', label: 'Livre de l’adresse de test', abbr: 'LAT', language: null, folder: null }],
});
const CATALOGUE_SANS_LIVRE = catalogueDeTest({});
const ADRESSE = adresseDeTest(LIVRE);

describe('adresseUnPassage — même seuil que le schéma', () => {
  it('au seuil, la forme désigne un passage et le schéma l’accepte dans le catalogue qui porte le livre', () => {
    expect(ADRESSE.parts).toHaveLength(MIN_FRAGMENTS);
    expect(adresseUnPassage(ADRESSE)).toBe(true);
    expect(parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_AVEC_LIVRE).success).toBe(true);
  });

  it('le schéma vérifie la présence du livre pour une même adresse complète', () => {
    expect(adresseUnPassage(ADRESSE)).toBe(true);
    expect(parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_AVEC_LIVRE).success).toBe(true);
    const resultat = parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_SANS_LIVRE);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['book'] }),
    ]);
    expect(parserSousCatalogue(descRefSchema, ADRESSE, CATALOGUE_AVEC_LIVRE).success).toBe(true);
  });

  it('sous le seuil, ni l’écran ni le disque n’y voient une adresse', () => {
    const enComposition = { ...ADRESSE, parts: ADRESSE.parts.slice(0, MIN_FRAGMENTS - 1) };
    expect(adresseUnPassage(enComposition)).toBe(false);
    const resultat = parserSousCatalogue(descRefSchema, enComposition, CATALOGUE_AVEC_LIVRE);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['parts'] }),
    ]);
  });

  it('ce qui n’est pas une adresse n’en désigne aucune', () => {
    for (const x of [null, undefined, {}, { parts: 'a' }, 3]) expect(adresseUnPassage(x)).toBe(false);
  });
});
