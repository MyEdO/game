/** Un titre cité (`titresCites`) désigne UN livre : le registre se refuse au chargement sinon (#5359). */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './books';

const livre = (id: string, titresCites?: string[]) => ({
  id, type: 'books' as const, label: `Livre ${id}`, abbr: id, language: 'VO', folder: null, ...(titresCites ? { titresCites } : {}),
});

const lire = (livres: ReturnType<typeof livre>[]) => parserSousCatalogue(schema, livres, catalogueDeTest({ 'books.json': livres }));

describe('books.json — `titresCites`', () => {
  it('un livre porte plusieurs titres, et un livre sans titre passe', () => {
    expect(lire([livre('a', ['WFRP', 'Warhammer Fantasy Roleplay']), livre('b', ['Sea of Claws']), livre('c')]).success).toBe(true);
  });

  it('un titre qui désigne deux livres se refuse, casse et ponctuation indifférentes', () => {
    const r = lire([livre('a', ['Sea of Claws']), livre('b', ['SEA OF CLAWS'])]);
    expect(r.error?.issues.map((i) => i.message)).toEqual(['books.json : le titre cité « SEA OF CLAWS » désigne deux livres, « a » et « b ».']);
  });
});
