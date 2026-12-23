/** #7465 — une espèce offerte à la création nomme sa race, sa colonne de carrières et des bases en nombres ; une espèce hors
 *  de la création s'en passe. LDB 05 l.214 ; ADE3 68 l.5-31 */
import { describe, expect, it } from 'vitest';
import { schema } from './species';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { CHAR_KEYS } from '../../../engine/types';
import { idDeFixture } from '../../idDeFixture.testkit';
import { tableTotale } from '../../../lib/tableTotale';

const ESPECE = {
  id: idDeFixture('species', 'espece-de-la-fixture-7465'), type: 'species', label: 'Espèce de la fixture', source: { book: 'livre-de-base', page: 1 },
  movement: 4, fate: { fate: 1, resilience: 1, extra: 0 }, skills: [], talents: [], grantGroups: [],
};
const bases = (v: unknown) => tableTotale(CHAR_KEYS, () => v);
const fautes = (plus: object): string[] => {
  const r = parserSousCatalogue(schema, [{ ...ESPECE, ...plus }], catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.')).sort();
};
const ANIMALE = { refChar: 'renard', mutationsDeLaRace: { id: 'humain' }, baseChar: bases({ des: 1, fixe: 5 }) };

describe('species.json — espèce hors de la création', () => {
  it('REFUSE à une espèce offerte un plan de bestiaire pour race, une colonne absente et une variation', () => {
    expect(fautes(ANIMALE)).toEqual(['0.baseChar', '0.refCareer', '0.refChar']);
  });

  it('accepte les mêmes champs hors de la création, et une espèce offerte complète', () => {
    expect(fautes({ ...ANIMALE, horsDeLaCreation: true })).toEqual([]);
    expect(fautes({ refChar: 'humain', refCareer: 'humain', baseChar: bases(20) })).toEqual([]);
  });

  it('une espèce sans race nomme celle dont elle suit les mutations, une espèce à race jamais (ADE3 70 l.47)', () => {
    expect(fautes({ ...ANIMALE, horsDeLaCreation: true, mutationsDeLaRace: undefined })).toEqual(['0.mutationsDeLaRace']);
    expect(fautes({ refChar: 'humain', refCareer: 'humain', baseChar: bases(20), mutationsDeLaRace: { id: 'nain' } })).toEqual(['0.mutationsDeLaRace']);
  });
});
