/**
 * MyEdO/game#5484 — le bien d'un héros en donnée : une mention de dotation désigne sa sorte d'établissement
 * (`dotationDeMentionSchema.sorte`) pour la seule nature `immeuble` ; un établissement réservé au bien d'un héros
 * (`placeServiceSchema.bienDeHeros`) n'a pas de tenant d'auteur. Sorte d'établissement de FIXTURE (`catalogueAvec`).
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { dotationDeMentionSchema } from '../grammaire/reference';
import { placeServiceSchema } from './worldmap';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';

const CATALOGUE = catalogueAvec({ 'lieux-services.json': [{ id: 'maison-de-test', type: 'lieux-services', label: 'Maison de test' }] });
const SORTE = { id: 'maison-de-test' };

/** Les chemins et messages du refus de `doc` par `schema`, vides s'il parse. */
const refus = (schema: z.ZodType, doc: unknown): string[] => {
  const r = parserSousCatalogue(schema, doc, CATALOGUE);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

describe('#5484 — la sorte d’établissement d’une mention', () => {
  it('un immeuble désigne sa sorte d’établissement', () => {
    expect(refus(dotationDeMentionSchema, { label: 'Maison de test', nature: 'immeuble', sorte: SORTE })).toEqual([]);
  });

  it('une mention d’une autre nature ne désigne aucune sorte', () => {
    expect(refus(dotationDeMentionSchema, { label: 'Droits de test', nature: 'titre', sorte: SORTE }))
      .toEqual(['sorte seule une mention de lieu (nature « immeuble ») désigne une sorte d’établissement.']);
  });
});

describe('#5484 — l’établissement réservé au bien d’un héros', () => {
  const service = { id: 'maison', kind: SORTE, bienDeHeros: true };

  it('se réserve sans tenant d’auteur', () => {
    expect(refus(placeServiceSchema, service)).toEqual([]);
  });

  it('un tenant d’auteur y est refusé', () => {
    expect(refus(placeServiceSchema, { ...service, tenant: { faction: { id: 'faction-de-test' } } }))
      .toContain('tenant un établissement réservé au bien d’un héros n’a pas de tenant d’auteur : la partie le donne au héros.');
  });
});
