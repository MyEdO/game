/** Un Projectile magique écrit ses Dégâts, nuls compris, hors Souffle. LDB 46 l.106 ; #4995 */
import { describe, expect, it } from 'vitest';
import { entree as sortSchema } from './spells';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { idDeFixture } from '../../../idDeFixture.testkit';

const refuses = (plus: Record<string, unknown>): string[] => {
  const r = parserSousCatalogue(sortSchema, {
    id: idDeFixture('spell', 'projectile'), type: 'spells', label: 'Projectile', desc: 'Un projectile.', source: { book: 'guide-frenchy', page: 1 },
    ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: { kind: 'distance', value: 10, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, ...plus,
  }, catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('Dégâts d’un Projectile magique au parse', () => {
  it.each<[string, Record<string, unknown>, string[]]>([
    ['sans Dégâts écrits', { missile: true }, ['damage']],
    ['à Dégâts nuls', { missile: true, damage: 0 }, []],
    ['une édition qui en fait un Projectile sans Dégâts', { variants: [{ when: { coeur: '5e' }, missile: true }] }, ['variants.0.damage']],
    ['une édition qui garde les Dégâts de l’autre', { missile: true, damage: 3, variants: [{ when: { coeur: '5e' }, missile: true }] }, []],
    ['un Sort sans Projectile', {}, []],
  ])('%s', (_nom, plus, attendu) => {
    expect(refuses(plus)).toEqual(attendu);
  });
});
