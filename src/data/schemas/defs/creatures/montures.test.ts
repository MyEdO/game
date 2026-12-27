/** EDOC 07 l.12-93. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './montures';

const espece = {
  id: 'espece-des-mules-de-test', type: 'planDeBestiaire', label: 'Espèce des mules de test',
  omis: 'Fixture sans rendu.', localisations: 'quadrupede', maison: 'Entrée de test',
} satisfies NonNullable<LivreDeTest['planDeBestiaire.json']>[number];
const livre = {
  'books.json': [{
    id: 'livre-des-montures-de-test', type: 'books', label: 'Livre des montures de test',
    abbr: 'LMT', language: null, folder: null,
  }],
  'planDeBestiaire.json': [espece],
} satisfies LivreDeTest;
const catSansCreature = catalogueDeTest(livre);
const source = { book: idDeFixtureSousCatalogue('book', livre['books.json'][0].id, undefined, catSansCreature), page: 1 };
const creature = {
  id: 'mule-des-dunes-de-test', type: 'creatures', label: 'Mule des dunes de test', source,
  title: null, folder: null, char: {},
  appearance: { species: idDeFixtureSousCatalogue('planDeBestiaire', espece.id, undefined, catSansCreature) },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
} satisfies NonNullable<LivreDeTest['creatures.json']>[number];
const cat = catalogueDeTest({ ...livre, 'creatures.json': [creature] });

const profiles = [{
  id: 'monture-des-dunes-de-test', type: 'montures', label: 'Monture des dunes de test', source,
  m: 4, e: 40, trot: true, encPortee: 8,
  creatureIds: [idDeFixtureSousCatalogue('creature', creature.id, undefined, cat)],
}] satisfies NonNullable<LivreDeTest['montures.json']>;

describe('montures.json — une créature, un seul profil', () => {
  it('accepte un profil dont la créature figure dans le catalogue reçu', () => {
    expect(parserSousCatalogue(schema, profiles, cat).success).toBe(true);
    expect(parserSousCatalogue(schema, profiles, catSansCreature).error?.issues).toEqual([
      expect.objectContaining({
        path: [0, 'creatureIds', 0],
        message: expect.stringContaining(`« ${creature.id} » est absent du catalogue`),
      }),
    ]);
    expect(parserSousCatalogue(schema, profiles, cat).success).toBe(true);
  });

  it('refuse, en les nommant, deux profils qui citent la même créature', () => {
    const [premier] = profiles;
    const second = { ...premier, id: 'monture-de-bat-de-test', label: 'Monture de bât de test' };
    expect(parserSousCatalogue(schema, [premier, second], cat).error?.issues).toEqual([
      expect.objectContaining({
        path: [1, 'creatureIds'],
        message: `montures.json : la créature « ${creature.id} » est citée par les profils « ${premier.id} » et « ${second.id} » — une créature, un seul profil de monture.`,
      }),
    ]);
  });
});
