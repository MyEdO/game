/**
 * Le dé de TIRAGE d'une table (`deDeTirageSchema`) est un `DiceSpec` NdM : `{ n, sides }`, entiers de 1, sans
 * multiplicateur ni ajout, jamais une expression (#1669, #4056).
 */
import { describe, expect, it } from 'vitest';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { OP_DEFS } from './mecanique/opsRecursives';
import { deDeTirageSchema } from './valeurs/des';

describe('deDeTirageSchema', () => {
  it('admet NdM', () => {
    for (const de of [{ n: 1, sides: 10 }, { n: 2, sides: 10 }, { n: 1, sides: 100 }]) expect(deDeTirageSchema.safeParse(de).success, JSON.stringify(de)).toBe(true);
  });

  it('refuse l’expression, zéro dé ou zéro face, le fractionnaire et la clé hors NdM', () => {
    for (const de of ['1d10', 'd100', { n: 0, sides: 10 }, { n: 1, sides: 0 }, { n: 1.5, sides: 10 }, { n: 1, sides: 10, plus: 1 }]) {
      expect(deDeTirageSchema.safeParse(de).success, JSON.stringify(de)).toBe(false);
    }
  });
});

describe('les rangées en ligne d’un `rollTable` couvrent leur dé', () => {
  const D10 = { n: 1, sides: 10 };
  const fautes = (champs: object, ...bornes: [number, number][]): string[] => {
    const r = parserSousCatalogue(OP_DEFS.rollTable, { op: 'rollTable', die: D10, ...champs, entries: bornes.map(([min, max]) => ({ min, max, ops: [] })) }, catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  it.each<[string, object, [number, number][]]>([
    ['de la première à la dernière face', {}, [[1, 7], [8, 10]]],
    ['sous un modificateur, le dé décalé', { mod: 5 }, [[6, 10], [11, 15]]],
    ['les DR négatifs ajoutés portent la dernière au-delà des faces', { drAjoute: 'negatif' }, [[1, 10], [11, 99]]],
  ])('%s : admis', (_, champs, bornes) => expect(fautes(champs, ...bornes)).toEqual([]));
  it.each<[string, object, [number, number][]]>([
    ['des faces hautes sans rangée', {}, [[1, 7]]],
    ['un trou', {}, [[1, 4], [6, 10]]],
    ['un chevauchement', {}, [[1, 6], [5, 10]]],
    ['un modificateur que les rangées ignorent', { mod: 5 }, [[1, 10]]],
  ])('%s : refusé', (_, champs, bornes) => expect(fautes(champs, ...bornes)).toEqual(['entries']));
});
