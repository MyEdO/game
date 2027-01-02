/** MDG 71-77. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './crew-test-types';

const vide = catalogueDeTest({});
const source = { book: idDeFixtureSousCatalogue('book', 'livre-des-roles-de-test', undefined, vide), page: 1 };
const roleA = {
  id: 'vigie-de-fixture', type: 'crew-roles' as const, label: 'Vigie de test', skills: [],
  profil: { id: idDeFixtureSousCatalogue('creature', 'equipier-de-fixture', undefined, vide) },
  desc: 'Poste de test.', source,
};
const roleB = { ...roleA, id: 'timonier-de-fixture', label: 'Timonier de test' };
const livre = {
  'books.json': [{ id: source.book, type: 'books', label: 'Livre des Rôles de test', abbr: 'LRT', langue: null, folder: null }],
  'crew-roles.json': [roleA, roleB],
} satisfies LivreDeTest;
const cat = catalogueDeTest(livre);
const catSansRole = catalogueDeTest({ ...livre, 'crew-roles.json': [roleA] });

const typeDeTest = {
  id: 'manoeuvre-de-fixture', label: 'Manœuvre de test', roles: [roleA.id, roleB.id],
  essential: { id: roleA.id }, source,
};
const document = {
  id: 'tests-d-equipage-de-fixture', type: 'crew-test-types', label: 'Tests d’équipage de test',
  source, types: [typeDeTest], manqueDeBras: { dr: -2, tranchePct: 10 },
};
const avec = (cle: 'essential' | 'roles', valeur: unknown) => ({
  ...document, types: [{ ...typeDeTest, [cle]: valeur }],
});

describe('rôles du Test d’équipage désignés par leur catalogue', () => {
  it('accepte une référence connue comme rôle essentiel', () => {
    expect(parserSousCatalogue(schema, avec('essential', { id: roleB.id }), cat).success).toBe(true);
  });

  it('refuse une référence essentielle inconnue en nommant son catalogue', () => {
    const resultat = parserSousCatalogue(schema, avec('essential', { id: 'role-inexistant' }), cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['types', 0, 'essential', 'id'],
        message: '« role-inexistant » est absent du catalogue des rôles d’équipage (crew-roles.json).',
      }),
    ]);
  });

  it('refuse un rôle essentiel écrit en id nu', () => {
    const resultat = parserSousCatalogue(schema, avec('essential', roleA.id), cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({ code: 'invalid_type', path: ['types', 0, 'essential'] }),
    ]);
  });

  it('trouve les contributeurs dans le catalogue passé au parse', () => {
    expect(parserSousCatalogue(schema, document, cat).success).toBe(true);
    expect(parserSousCatalogue(schema, document, catSansRole).error?.issues).toEqual([
      expect.objectContaining({
        path: ['types', 0, 'roles', 1],
        message: '« timonier-de-fixture » est absent du catalogue des rôles d’équipage (crew-roles.json).',
      }),
    ]);
    expect(parserSousCatalogue(schema, document, cat).success).toBe(true);
  });

  it('refuse un rôle inconnu dans la liste en nommant son catalogue', () => {
    const resultat = parserSousCatalogue(schema, avec('roles', [roleA.id, 'role-inexistant']), cat);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['types', 0, 'roles', 1],
        message: '« role-inexistant » est absent du catalogue des rôles d’équipage (crew-roles.json).',
      }),
    ]);
  });
});
