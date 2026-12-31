/** Le Trait Inflammable : −20 aux Tests contre En flammes, et les Blessures de cet État doublées. Lustria 69 l.7-9 ; #5934 */
import { combatTestPenalty } from '../porteeDUnTest';
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { combattantDeTest } from '../combattantDeTest.testkit';
import { idsDeTest } from '../idsDeTest.testkit';
import { applyOps } from '../ops';
import type { EffectSource } from '../types';

const cat = catalogueDuProcessus();
const corps = (inflammable: boolean) => combattantDeTest({ id: 'h', camp: 'ennemis', traits: inflammable ? [{ id: 'inflammable' }] : [] });
const perdu = (inflammable: boolean, source?: EffectSource) => {
  const c = corps(inflammable);
  const avant = c.wounds.current;
  applyOps(c, [{ op: 'wounds', amount: 3 }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat, ...(source ? { source } : {}) });
  return avant - c.wounds.current;
};

describe('Inflammable (Lustria 69 l.7-9)', () => {
  it('double les Blessures d’En flammes, pas celles d’un autre État ni d’un coup', () => {
    const feu: EffectSource = { kind: 'etat', id: 'en-flammes' };
    expect([perdu(true, feu), perdu(false, feu), perdu(true, { kind: 'etat', id: 'hemorragique' }), perdu(true)]).toEqual([6, 3, 3, 3]);
  });

  it('pèse −20 sur le Test qui évite ou retire En flammes, rien sur celui d’un autre État', () => {
    const mod = (contexte: 'enFlammes' | 'etat') => combatTestPenalty(corps(true), { skill: { id: 'athletisme' }, contexte }, cat);
    expect([mod('enFlammes'), mod('etat')]).toEqual([-20, 0]);
  });
});
