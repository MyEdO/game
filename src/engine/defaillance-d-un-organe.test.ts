/** La Défaillance d'un organe pèse sur les seuls Tests de l'organe que nomme la maladie. LRCC 17 l.118-120 ; Lustria 79 l.146-158 ; #5934 */
import { drPassifs, type EtatTestCtx } from './porteeDUnTest';
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { contractDiseaseOnce } from './disease';
import { deFixe } from './dice.testkit';
import { auxDes } from './maladie.testkit';

const cat = catalogueDuProcessus();
const dr = (malade: boolean, test: EtatTestCtx) => {
  const c = combattantDeTest({ id: 'h', camp: 'groupe' });
  if (malade) contractDiseaseOnce(c, 'decomposoeil-sanglante', auxDes(deFixe(5), cat), { incubation: 'instant' }, cat);
  return drPassifs(c, test, cat).reduce((n, l) => n + l.dr, 0);
};

describe('la Décomposœil sanglante atteint les yeux', () => {
  it('−3 DR à la Perception par la vue, rien à l’ouïe ni ailleurs', () => {
    const perception = (sense: 'vue' | 'ouie') => ({ skill: { id: 'perception' }, sense }) as EtatTestCtx;
    expect([dr(true, perception('vue')), dr(true, perception('ouie')), dr(true, { skill: { id: 'langue' } }), dr(false, perception('vue'))]).toEqual([-3, 0, 0, 0]);
  });
});
