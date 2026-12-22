/**
 * #6816 — une Qualité d'un livre du cœur 4e dit sa forme au cœur 5e par sa variante (CRB 086-087, CRB 084) ; le schéma
 * refuse au chargement celle qui ne la dit pas. Clément, #1816, 2026-09-18.
 * #738 — `artefacts` et `confere` d'une capacité magique. ADE II 04 l.25-36, l.216
 */
import { describe, expect, it } from 'vitest';
import { schema } from './qualities';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';

const LIVRE_4E = { id: 'livre-du-coeur-4e', type: 'books', label: 'Livre du cœur 4e', abbr: 'L4', language: 'VF', folder: null, coeur: '4e' } as const;
const SUPPLEMENT = { id: 'supplement-sans-coeur', type: 'books', label: 'Supplément', abbr: 'SUP', language: 'VF', folder: null } as const;
const LIVRE_5E = { id: 'livre-du-coeur-5e', type: 'books', label: 'Livre du cœur 5e', abbr: 'L5', language: 'VO', folder: null, coeur: '5e' } as const;
const cat = catalogueDeTest({ 'books.json': [LIVRE_4E, SUPPLEMENT, LIVRE_5E] });

const qualite = (book: string, variants?: unknown[]) => ({
  id: 'qualite-de-fixture', type: 'qualities', label: 'Qualité de fixture', polarite: 'atout', subType: 'objet', desc: 'Qualité de fixture.',
  source: { book, page: 1 }, ...(variants ? { variants } : {}),
});
const messages = (doc: unknown[]): string[] => {
  const r = parserSousCatalogue(schema, doc, cat);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('qualities.json — forme au cœur 5e d’une Qualité du cœur 4e (#6816)', () => {
  it('une Qualité du cœur 4e sans variante du cœur 5e est refusée', () => {
    expect(messages([qualite(LIVRE_4E.id)])).toEqual(['Qualité « qualite-de-fixture » du cœur 4e : sa variante du cœur 5e dit sa forme au CRB.']);
  });
  it('sa variante du cœur 5e, même d’identité, la rend admise', () => {
    expect(messages([qualite(LIVRE_4E.id, [{ when: { coeur: '5e' }, source: { book: LIVRE_5E.id, page: 2 } }])])).toEqual([]);
  });
  it('une Qualité d’un supplément ou du cœur 5e n’a pas à la dire', () => {
    expect(messages([qualite(SUPPLEMENT.id), { ...qualite(LIVRE_5E.id), id: 'qualite-du-coeur-5e' }])).toEqual([]);
  });
});

describe('qualities.json — genres d’artefact et Qualités conférées (ADE II 04 l.25-36, l.216, #738)', () => {
  const q = (id: string, champs: object = {}) => ({ ...qualite(SUPPLEMENT.id), id, ...champs });
  const avec = catalogueDeTest({
    'books.json': [SUPPLEMENT],
    'artefacts.json': [{ id: 'genre-738', type: 'artefacts', label: 'Genre', source: { book: SUPPLEMENT.id, page: 1 } }],
    'qualities.json': [q('simple-738'), q('conferante-738', { confere: [{ id: 'simple-738' }] })] as never,
  });
  const refus = (doc: unknown[]): string[] => {
    const r = parserSousCatalogue(schema, doc, avec);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  const genres = { artefacts: ['genre-738'] };

  it('`artefacts` sans la capacité `objetMagique` est refusé, avec elle admis', () => {
    expect(refus([q('capacite-738', genres)])).toEqual(['Qualité « capacite-738 » : seule une capacité magique (« objetMagique ») nomme des genres d’artefact.']);
    expect(refus([q('capacite-738', { ...genres, capabilities: { objetMagique: true } })])).toEqual([]);
  });
  it('un genre d’artefact inconnu est refusé', () => {
    expect(refus([q('capacite-738', { artefacts: ['inconnu-738'], capabilities: { objetMagique: true } })])).toHaveLength(1);
  });
  it('une Qualité conférée qui en confère elle-même est refusée, une Qualité simple admise', () => {
    expect(refus([q('capacite-738', { confere: [{ id: 'conferante-738' }] })])).toEqual(['Qualité « capacite-738 » : « conferante-738 » confère elle-même des Qualités, elle ne peut être conférée.']);
    expect(refus([q('capacite-738', { confere: [{ id: 'simple-738' }] })])).toEqual([]);
  });
});
