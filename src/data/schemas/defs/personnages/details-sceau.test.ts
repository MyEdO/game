import { describe, expect, it } from 'vitest';
import { schema } from './details';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDeTest, documentDeRaceDeTest, LIVRE_DE_TEST, SOURCE_DE_TEST } from '../../catalogue/catalogueDeTest.testkit';

const RACE = documentDeRaceDeTest('race-de-fixture', { book: 'livre-de-la-race-de-fixture', page: 1 });
const CATALOGUE_AVEC_RACE = catalogueDeTest({ ...LIVRE_DE_TEST, 'races.json': [RACE] });
const CATALOGUE_SANS_RACE = catalogueDeTest(LIVRE_DE_TEST);

const AIDE = { all: 'Texte commun', bySpecies: {} };
const details = (cle: string) => ({
  id: 'details',
  type: 'details',
  label: 'Détails de test',
  maison: 'Document synthétique pour le test.',
  source: SOURCE_DE_TEST,
  texts: {
    nom: { ...AIDE, bySpecies: { [cle]: 'Texte propre à la race' } },
    age: AIDE,
    taille: AIDE,
  },
});

describe('details.json — les surcharges par race suivent le catalogue passé', () => {
  it('une même clé est acceptée seulement quand le catalogue contient la race', () => {
    const doc = details(RACE.id);
    expect(parserSousCatalogue(schema, doc, CATALOGUE_AVEC_RACE).success).toBe(true);
    const resultat = parserSousCatalogue(schema, doc, CATALOGUE_SANS_RACE);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['texts', 'nom', 'bySpecies', RACE.id] }),
    ]);
    expect(parserSousCatalogue(schema, doc, CATALOGUE_AVEC_RACE).success).toBe(true);
  });

  it.each(['race-absente', RACE.label, ''])('refuse la clé hors catalogue « %s »', (cle) => {
    const resultat = parserSousCatalogue(schema, details(cle), CATALOGUE_AVEC_RACE);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: ['texts', 'nom', 'bySpecies', cle] }),
    ]);
  });
});
