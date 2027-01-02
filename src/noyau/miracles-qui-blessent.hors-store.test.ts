/** Ce qu'un Talent ajoute aux Miracles, joué sur plusieurs cibles et plusieurs dés, et lu par l'IA. LDB 10 l.552 ; CRB 021 l.316 ; #5878 */
import { describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { expectedSpellOutput } from './monde/pesees';
import { spellTargetHarm } from './monde/valeurDUneManoeuvre';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { cat, lancer, loin, lu, mage, ouvrir, pion, tourDe } from './sortsJoues.testkit';

const talent = (nom: string, combat: object) => ({ id: idDeFixture('talent', nom), type: 'talents', label: nom, source: { book: 'livre-de-base', page: 138 }, max: 5, test: null, combat });
const DEGATS = talent('miracles-haineux', { degatsDeMiracle: 1 });
const BLESSURES = talent('miracles-cruels', { blessuresDeMiracle: 2 });
poserLeDataset('talents', (livre) => [...livre, ...[DEGATS, BLESSURES] as unknown as typeof livre]);

const DE = { dice: { n: 1, sides: 10 } };
const touche = (...amounts: (number | typeof DE)[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: amounts.map((amount) => ({ op: 'wounds', amount })) } });
const suite = (...etapes: object[]) => ({ kind: 'sequence', etapes });
const sort = (nom: string, effects: object, famille: 'invocation' | 'arcane' = 'invocation', plus: Partial<SpellData> = {}) => sortDeTest(nom, {
  famille, cn: famille === 'arcane' ? 0 : undefined, range: { kind: 'distance', value: 50, unite: 'm' }, target: { kind: 'count', n: 3 }, effects, ...plus,
} as unknown as Partial<SpellData>);
const MIRACLES = [
  sort('fixe', touche(4)), sort('un-de', touche(DE)), sort('fixe-puis-de', touche(2, DE)), sort('de-puis-fixe', touche(DE, 2)),
  sort('deux-des-en-suite', suite(touche(DE), touche(DE))), sort('fixe-puis-de-en-suite', suite(touche(3), touche(DE))), sort('de-puis-fixe-en-suite', suite(touche(DE), touche(3))),
];
const ARCANE = sort('arcane', touche(DE), 'arcane');
const PROJECTILE = sort('projectile', EMPTY_FLOW, 'invocation', { missile: true, damage: 6 });
poserLesSorts(...MIRACLES, ARCANE, PROJECTILE);

const CIBLES = ['a', 'b', 'c'];
const partie = (talents: Combatant['talents']) => {
  const b = ouvrir('4e', [mage({ talents }), ...CIBLES.map((id, i) => pion(id, 'ennemis', 7 + i)), loin()], true);
  tourDe(b, 'mage');
  return b;
};
const pertes = (id: string, talents: Combatant['talents']): number[] => {
  const b = partie(talents);
  lancer(b, id, { sur: CIBLES, dr: 2 });
  return CIBLES.map((c) => 60 - lu(b, c).wounds.current);
};
const attendue = (id: string, talents: Combatant['talents'], lecture: 'valeur' | 'mal'): number => {
  const b = partie(talents);
  return (lecture === 'mal' ? spellTargetHarm : expectedSpellOutput)(lu(b, 'mage'), lu(b, 'a'), garanti(entreeDe('spells', id, cat(b)), id, 'sort de fixture'), cat(b));
};
const PORTEURS = [['Dégâts', DEGATS, 3, 3], ['Blessures', BLESSURES, 1, 2]] as const;

describe.each(PORTEURS)('un Talent qui ajoute des %s aux Miracles', (_quoi, { id: talentId }, times, plus) => {
  const talents = [{ id: talentId, times }];
  it.each(MIRACLES.map((m) => [m.label, m.id] as const))('« %s » : une fois par cible, à chacune', (_nom, id) => {
    const nues = pertes(id, []);
    expect(Math.min(...nues), 'prémisse : il blesse').toBeGreaterThan(0);
    expect(pertes(id, talents).map((n, i) => n - nues[i])).toEqual([plus, plus, plus]);
  });
  it('rien à un Sort', () => {
    expect(pertes(ARCANE.id, talents)).toEqual(pertes(ARCANE.id, []));
  });
  it.each(['valeur', 'mal'] as const)('l’IA en attend autant : %s', (lecture) => {
    const ecart = (id: string) => attendue(id, talents, lecture) - attendue(id, [], lecture);
    expect([...MIRACLES, PROJECTILE].map((m) => ecart(m.id))).toEqual([...MIRACLES, PROJECTILE].map(() => expect.closeTo(plus)));
    expect(ecart(ARCANE.id)).toBe(0);
  });
});
