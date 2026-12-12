import { expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { poserEtatAAuteur, removeCondition, stacks } from './conditions';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { avantageDuTest } from './reverseToken';
import { getTestPolicy } from './testPolicy';
import { cibleDuTest } from './tests';
import type { ReverseQuery } from './types';

/** CRB 042 l.13+47+49 */
it('un seul Désavantage au Test de Sociabilité, jusqu’au nettoyage', () => {
  const cat = composer({
    ...LIVRE_D_EXPOSITION,
    'etats.json': ['salissure', 'autre'].map((id) => ({
      ...LIVRE_D_EXPOSITION['etats.json'][0], id, label: id, nonCumulable: true, desavantageAuTestBrut: 'sociabilite',
    })),
  }, { coeur: '5e', regles: {} });
  const c = combattantDeTest();
  const cible = cibleDuTest(30, undefined, 0, getTestPolicy(cat));
  const solde = (q: ReverseQuery) => avantageDuTest(c, q, 19, cible, cat)?.solde ?? 0;
  const salir = (id: string) => poserEtatAAuteur(c, id, 1, null, {}, undefined, cat);
  salir('salissure');
  salir('salissure');
  expect(stacks(c, 'salissure', cat)).toBe(1);
  expect(solde({ characteristic: 'sociabilite' })).toBe(-1);
  expect(solde({ characteristic: 'agilite' })).toBe(0);
  expect(solde({ characteristic: 'sociabilite', skill: { id: 'charme' } })).toBe(0);
  salir('autre');
  expect(solde({ characteristic: 'sociabilite' })).toBe(-1);
  removeCondition(c, 'autre', 1, [], cat);
  removeCondition(c, 'salissure', 1, [], cat);
  expect(solde({ characteristic: 'sociabilite' })).toBe(0);
});
