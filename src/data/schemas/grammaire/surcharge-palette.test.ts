/** #1903 */
import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { schema as materialsSchema } from '../defs/scene/materials';

const BASE = { metal: '#8fd4ff' };
const ROLE = { metal: '#8fd4ff', metalH: '#e6f7ff' };
const HORS_FORMAT = { metal: 'bleu' };

const catalogue = catalogueDeTest({});
const plan = { id: 'plan-de-palette-de-test', type: 'materials', label: 'Plan du témoin', domain: 'roof', vueDeDessus: true };
const doc = (palette: Record<string, string>) => [
  plan,
  { id: 'palette-test', type: 'materials', label: 'Essai', domain: 'objet', palette },
];

describe('surcharge de palette persistée : clés dans SLOTS, valeurs #rrggbb (#1903)', () => {
  it('matière objet : une base #rrggbb passe', () => {
    expect(parserSousCatalogue(materialsSchema, doc(BASE), catalogue).success).toBe(true);
  });

  it('matière objet : une clé de rôle est refusée', () => {
    const resultat = parserSousCatalogue(materialsSchema, doc(ROLE), catalogue);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ code: 'unrecognized_keys', path: [1, 'palette'], keys: ['metalH'] }),
    ]);
  });

  it('matière objet : une couleur hors format est refusée', () => {
    const resultat = parserSousCatalogue(materialsSchema, doc(HORS_FORMAT), catalogue);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ path: [1, 'palette', 'metal'], message: 'couleur hexadécimale « #rrggbb » attendue' }),
    ]);
  });
});
