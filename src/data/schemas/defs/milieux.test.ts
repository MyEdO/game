/** Un motif de zone ne dessine qu'un milieu (MyEdO/game#7466). */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { schema } from './milieux';

const LIVRE = 'livre-des-milieux-de-test';
const CAT = catalogueDeTest({ 'books.json': [{ id: LIVRE, type: 'books', label: 'Livre des milieux de test', abbr: 'LMI', language: null, folder: null }] });

const milieu = (id: string, motif?: string) => ({ type: 'milieux', id, label: id, source: { book: LIVRE, page: 1 }, ...(motif && { motif }) });
const fautes = (...milieux: object[]) => (parserSousCatalogue(schema, milieux, CAT).error?.issues ?? []).map((i) => i.path.join('.'));

describe('le motif d’un milieu (`milieux.json`)', () => {
  it('deux milieux du même motif sont refusés ; deux motifs, ou aucun, sont admis', () => {
    expect(fautes(milieu('a', 'eau/mer'), milieu('b'), milieu('c', 'eau/mer'))).toEqual(['2.motif']);
    expect(fautes(milieu('a', 'eau/mer'), milieu('b'), milieu('c', 'eau/marais'), milieu('d'))).toEqual([]);
  });

  it('un motif qui ne couvre pas de zone est refusé', () => {
    expect(fautes(milieu('a', 'eau/riviere'))).toEqual(['0.motif']);
  });
});
