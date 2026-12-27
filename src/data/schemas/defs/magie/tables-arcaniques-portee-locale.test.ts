/** #2968 P-local — les références de table d’un phénomène se jugent dans la collection du document. */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ESPACES_DU_FICHIER } from '../../_cles-de-dataset.generated';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue, lecteurDe, parserSousCatalogue } from '../../catalogue/references';
import { collectionsDuDocument, listeCle, ouvrirPortees, porteesOuvertes, sitesDeLaPortee } from '../../grammaire/collection-cle';
import { espaceDe, mesureDuParse, ref, type PorteeLocale } from '../../grammaire/ref';
import { file, schema } from './arcane-phenomena';

const source = { book: idDeFixtureSousCatalogue('book', 'livre-des-portees-de-test', undefined, catalogueDeTest({})), page: 1 };
const tableEtrangere = {
  id: 'table-etrangere-de-test', type: 'tables', kind: 'tiree', label: 'Table étrangère de test', source,
  die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'heal', amount: 1 }] }],
} satisfies NonNullable<LivreDeTest['tables.json']>[number];
const catalogue = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre des portées de test', abbr: 'LPT', language: null, folder: null }],
  'tables.json': [tableEtrangere],
});

const tableLocale = (id: string) => ({
  id, label: id, source, desc: 'Table locale de test.',
  die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, label: 'Résultat de test' }],
});
const document = {
  id: 'phenomenes-de-test', type: 'arcane-phenomena', label: 'Phénomènes de test',
  saturationLevels: [], windSaturationEffects: [],
  phenomena: [
    { id: 'tempete-de-test', kind: 'tempete', label: 'Tempête de test', source, desc: 'Tempête de test.', fluxTableId: { id: 'flux-de-test' } },
    { id: 'corruption-de-jour', kind: 'corruption', label: 'Corruption de jour', source, desc: 'Corruption de jour.', tableId: { id: 'corruption-de-test' } },
    { id: 'corruption-de-nuit', kind: 'corruption', label: 'Corruption de nuit', source, desc: 'Corruption de nuit.', tableId: { id: 'corruption-de-test' } },
  ],
  tables: [tableLocale('flux-de-test'), tableLocale('corruption-de-test')],
};

const messages = (doc: unknown): string => {
  const r = parserSousCatalogue(schema, doc, catalogue);
  expect(r.success, 'le document a parsé alors qu’il devait être refusé').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};

const avec = (rang: number, cle: string, valeur: unknown) => ({
  ...document,
  phenomena: document.phenomena.map((p, index) => (index === rang ? { ...p, [cle]: valeur } : p)),
});

const PORTEURS = [
  { porteur: 'arcane-phenomena.json › phenomena[].fluxTableId', rang: 0, cle: 'fluxTableId', connue: 'corruption-de-test' },
  { porteur: 'arcane-phenomena.json › phenomena[].tableId', rang: 1, cle: 'tableId', connue: 'flux-de-test' },
];

describe('#2968 P-local — les tables arcaniques désignées par ref(portee)', () => {
  it('le document de test parse et ses trois références sont des repères local:tables', () => {
    expect(parserSousCatalogue(schema, document, catalogue).success).toBe(true);
    const locales = jugerSousCatalogue(catalogue, () => mesureDuParse(schema, document)).reperes.filter((r) => r.type === 'local:tables');
    expect(locales).toEqual([
      { path: ['phenomena', 0, 'fluxTableId', 'id'], type: 'local:tables', parCle: false },
      { path: ['phenomena', 1, 'tableId', 'id'], type: 'local:tables', parCle: false },
      { path: ['phenomena', 2, 'tableId', 'id'], type: 'local:tables', parCle: false },
    ]);
  });

  it.each(PORTEURS)('$porteur accepte une référence connue', ({ rang, cle, connue }) => {
    expect(parserSousCatalogue(schema, avec(rang, cle, { id: connue }), catalogue).success).toBe(true);
  });

  it.each(PORTEURS)('$porteur refuse une référence inconnue et nomme son chemin, sa collection et son id', ({ rang, cle }) => {
    const resultat = parserSousCatalogue(schema, avec(rang, cle, { id: 'table-inconnue' }), catalogue);
    expect(resultat.error?.issues).toEqual([
      expect.objectContaining({
        path: ['phenomena', rang, cle, 'id'],
        message: '« table-inconnue » est absent du catalogue des tables arcaniques (collection « tables » du document).',
      }),
    ]);
  });

  it.each(PORTEURS)('$porteur refuse une référence écrite en id nu', ({ rang, cle, connue }) => {
    expect(parserSousCatalogue(schema, avec(rang, cle, connue), catalogue).success).toBe(false);
  });

  it.each(PORTEURS)('$porteur refuse l’id d’une table connue du catalogue dans tables.json', ({ rang, cle }) => {
    const id = tableEtrangere.id;
    expect(lecteurDe(catalogue)(espaceDe('table'))?.has(id)).toBe(true);
    expect(document.tables.some((t) => t.id === id)).toBe(false);
    expect(messages(avec(rang, cle, { id }))).toContain(`« ${id} » est absent du catalogue des tables arcaniques`);
  });

  it('une table ajoutée au document est désignable et une table retirée ne l’est plus', () => {
    const ajoutee = tableLocale('table-ajoutee-de-test');
    const doc = avec(0, 'fluxTableId', { id: ajoutee.id });
    expect(parserSousCatalogue(schema, { ...doc, tables: [...doc.tables, ajoutee] }, catalogue).success).toBe(true);
    const sansFlux = { ...document, tables: document.tables.filter((t) => t.id !== 'flux-de-test') };
    expect(messages(sansFlux)).toContain('« flux-de-test » est absent du catalogue des tables arcaniques');
  });

  it('un id local n’entre dans aucun espace de l’index des ids', () => {
    expect(collectionsDuDocument(schema, document).filter(({ marque }) => marque.espace).map(({ suite }) => suite)).toEqual(['saturationLevels', 'phenomena']);
    expect(ESPACES_DU_FICHIER[file]?.map(({ pas }) => pas)).toEqual([[{ champ: 'saturationLevels' }], [{ champ: 'phenomena' }]]);
  });

  it('la collection d’une portée est une liste à clé et refuse une table en double', () => {
    expect(messages({ ...document, tables: [...document.tables, document.tables[0]] })).toContain('dupliqué');
  });
});

it('un ouvreur ouvert de nouveau garde ses portées, et en juge les sites', () => {
  const liste: PorteeLocale = { collection: 'liste', catalogue: 'éléments' };
  const absente: PorteeLocale = { collection: 'ailleurs', catalogue: 'éléments d’ailleurs' };
  const element = z.strictObject({ id: z.string() });
  const objet = ouvrirPortees(z.strictObject({ liste: listeCle(element, 'id'), cible: ref(liste), autre: ref(absente).optional() }), [liste]);
  const deNouveau = ouvrirPortees(objet, [absente], 'vide');
  expect(porteesOuvertes(deNouveau)).toEqual([liste, absente]);
  expect(sitesDeLaPortee(deNouveau, { liste: [{ id: 'a' }], cible: { id: 'a' } }, liste).map((s) => s.id)).toEqual(['a']);
});

describe('ouvrirPortees refuse une portée invalide à la construction', () => {
  const element = z.strictObject({ id: z.string() });

  it('une collection qui n’est ni une liste à clé ni un record marqué', () => {
    const portee: PorteeLocale = { collection: 'liste', catalogue: 'éléments' };
    expect(() => ouvrirPortees(z.strictObject({ liste: z.array(element), cible: ref(portee) }), [portee])).toThrow(/n’est aucune liste à clé/);
  });

  it('une collection marquée espace', () => {
    const portee: PorteeLocale = { collection: 'liste', catalogue: 'éléments' };
    expect(() => ouvrirPortees(z.strictObject({ liste: listeCle(element, 'id', { espace: {} }), cible: ref(portee) }), [portee])).toThrow(/un id local n’entre dans aucun catalogue global/);
  });

  it('une portée qu’aucune référence de l’arbre ne désigne', () => {
    const portee: PorteeLocale = { collection: 'liste', catalogue: 'éléments' };
    expect(() => ouvrirPortees(z.strictObject({ liste: listeCle(element, 'id') }), [portee])).toThrow(/n’a aucune référence/);
  });
});
