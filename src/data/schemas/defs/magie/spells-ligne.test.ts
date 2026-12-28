/**
 * La Cible d'une ZdE en ligne au parse d'un Sort : `ligne-longueur` porte sa largeur, et elle seule ; une ligne part
 * du lanceur, sans `anchor`. LRCC 23 l.191, l.195, l.381
 */
import { describe, expect, it } from 'vitest';
import { entree as sortSchema } from './spells';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { idDeFixture } from '../../../idDeFixture.testkit';

const sort = (target: Record<string, unknown>): Record<string, unknown> => ({
  id: idDeFixture('spell', 'ligne'), type: 'spells', label: 'Ligne', desc: 'Une ligne.', source: { book: 'guide-frenchy', page: 1 },
  ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: { kind: 'self' }, target, duration: { kind: 'instant' },
});
const champsRefuses = (target: Record<string, unknown>): string[] => {
  const r = parserSousCatalogue(sortSchema, sort(target), catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('Cible en ligne : largeur et ancre au parse', () => {
  it.each<[string, Record<string, unknown>, string[]]>([
    ['ligne-largeur sans largeur', { kind: 'area', span: 'ligne-largeur', metres: 2 }, []],
    ['ligne-longueur avec sa largeur', { kind: 'area', span: 'ligne-longueur', metres: 8, largeurM: 1 }, []],
    ['ligne-longueur sans largeur', { kind: 'area', span: 'ligne-longueur', metres: 8 }, ['target.largeurM']],
    ['ligne-largeur avec une largeur', { kind: 'area', span: 'ligne-largeur', metres: 2, largeurM: 1 }, ['target.largeurM']],
    ['disque avec une largeur', { kind: 'area', span: 'radius', metres: 2, largeurM: 1 }, ['target.largeurM']],
    ['ligne ancrée sur la cible', { kind: 'area', span: 'ligne-largeur', metres: 2, anchor: 'target' }, ['target.anchor']],
  ])('%s', (_nom, target, refuses) => {
    expect(champsRefuses(target)).toEqual(refuses);
  });
});
