/**
 * CLIQUET UNITAIRE de l'UNION (#1548) — `inferFields` classe un champ-TABLEAU sur l'union de ses
 * éléments à travers TOUTES les entrées, jamais sur le premier échantillon non-null.
 *
 * Pourquoi un cliquet unitaire EN PLUS du scan générique (`editfields-listes-objets.test.ts`) :
 * mesuré 2026-08-31, le scan générique reste VERT sous l'algorithme « premier échantillon », parce
 * qu'il filtre d'abord `dedicatedFieldKeys`/`refFieldCfg` — les champs que la donnée réelle ferait
 * basculer y sont tous couverts par un éditeur dédié. Il mesure la DONNÉE du dépôt ; celui-ci mesure
 * l'ALGORITHME, et mord donc même si la donnée change.
 */
import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { z } from 'zod';
import { nommerChamps } from '../../data/schemas/grammaire/meta';
import { gatingDeStatutSchema } from '../../data/schemas/grammaire/valeurs';
import { testEtenduDActiviteSchema } from '../../data/schemas/grammaire/ouvrage';
import { inferFields, unionDuNoeud, varianteCourante } from './editFields';

const CAT = catalogueDeTest({});

const kindDe = (entries: Record<string, unknown>[], key: string): string =>
  inferFields(entries, {}, CAT).find((f) => f.key === key)!.kind;

describe('inferFields — un champ-tableau se classe sur l’UNION de ses éléments (#1548)', () => {
  it('un `[]` en tête ne fait pas passer une liste d’OBJETS pour une liste de chaînes', () => {
    expect(kindDe([{ k: [] }, { k: [{ a: 1 }] }], 'k')).toBe('json');
  });

  it('un `[]` en tête ne fait pas passer une liste de TABLEAUX pour une liste de chaînes', () => {
    expect(kindDe([{ k: [] }, { k: [['a']] }], 'k')).toBe('json');
  });

  it('un objet APRÈS des chaînes fait tomber le champ en json (l’union, pas la 1re entrée)', () => {
    expect(kindDe([{ k: ['a'] }, { k: [{ a: 1 }] }], 'k')).toBe('json');
  });

  it('une liste HOMOGÈNE de chaînes reste `stringList`, de nombres `numberList`', () => {
    expect(kindDe([{ k: [] }, { k: ['a'] }, { k: ['b', 'c'] }], 'k')).toBe('stringList');
    expect(kindDe([{ k: [] }, { k: [1] }, { k: [2, 3] }], 'k')).toBe('numberList');
  });

  it('un champ-tableau VIDE partout reste `stringList` (aucun élément ne contredit)', () => {
    expect(kindDe([{ k: [] }, { k: [] }], 'k')).toBe('stringList');
  });

  it('un champ NON-tableau garde le classement de son premier échantillon non-null', () => {
    expect(kindDe([{ k: null }, { k: 3 }], 'k')).toBe('number');
    expect(inferFields([{ k: null }, { k: 3 }], {}, CAT).find((f) => f.key === 'k')!.nullable).toBe(true);
  });
});

it('`gating.cannotDefend` s’édite sous ses deux formes nommées : toute défense, ou celles de certaines Compétences (LDB 16 l.125)', () => {
  expect(unionDuNoeud(gatingDeStatutSchema.shape.cannotDefend, CAT)?.variantes.map((v) => v.libelle)).toEqual(['toute défense', 'défense par ces Compétences']);
});

it('une saisie inachevée garde la variante de ses clés, et n’en a aucune quand plusieurs les déclarent', () => {
  const etendu = unionDuNoeud(testEtenduDActiviteSchema, CAT)!;
  expect(varianteCourante(etendu, { ouvrage: {} })?.cle).not.toBe(varianteCourante(etendu, { drPerStage: 2 })!.cle);
  const u = unionDuNoeud(z.union([
    nommerChamps(z.strictObject({ de: z.number(), note: z.string().optional() }), { de: { label: 'dé' }, note: { label: 'note' } }),
    nommerChamps(z.strictObject({ cible: z.number(), note: z.string().optional(), lieu: z.string().optional() }), { cible: { label: 'cible' }, note: { label: 'note' }, lieu: { label: 'lieu' } }),
  ]), CAT)!;
  expect(varianteCourante(u, { lieu: 'ici' })?.cle).toBe(varianteCourante(u, { cible: 2 })!.cle);
  expect([{ note: 'x' }, {}].map((v) => varianteCourante(u, v))).toEqual([undefined, undefined]);
});
