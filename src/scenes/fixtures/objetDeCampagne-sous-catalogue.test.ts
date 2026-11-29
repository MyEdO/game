/**
 * L'objet de campagne d'une suite (`objetDeCampagne`) entre par le parse de son schéma sous le catalogue passé (#5070) :
 * une source qui cite un livre du seul catalogue de la suite y est admise, et refusée sous un catalogue sans lui.
 */
import { describe, expect, it } from 'vitest';
import { objetDeCampagne } from './objetDeCampagne.testkit';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idDeFixture } from '../../data/idDeFixture.testkit';

const LIVRE = idDeFixture('book', 'livre-de-la-fixture-objet-de-campagne');
const source = { book: LIVRE, page: 1 };

describe('objetDeCampagne — sous le catalogue passé', () => {
  it('le livre du catalogue de la suite est admis', () => {
    expect(objetDeCampagne({ source }, catalogueAvec({ 'books.json': [{ id: LIVRE, type: 'books', label: 'Livre de la fixture' }] as never })).source).toEqual(source);
  });

  it('sous un catalogue sans lui, l’objet est refusé', () => {
    expect(() => objetDeCampagne({ source }, catalogueDuProcessus())).toThrow(new RegExp(LIVRE));
  });
});
