/** Une chute compte ses mètres entiers, la réduction du Test déduite d'abord. LDB 15 l.80, l.82 ; CRB 037 l.45 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CHUTE_DE_TEST } from './chute.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { applyFall } from './movement';

const blessuresDe = (metres: number, coeur?: Coeur): number => {
  const cat = catalogueDeTest({ 'regles.json': [CHUTE_DE_TEST], 'reglesOptionnelles.json': REGLES_DES_FLUX, ...(coeur ? { coeur } : {}) });
  let perdues = 0;
  applyFall(combattantDeTest({ characteristics: { endurance: 0 } }), metres, 0, (n) => { perdues = n; }, cat);
  return perdues;
};

describe('applyFall — 3 Dégâts par mètre entier', () => {
  it.each([[2.73, 6], [3, 9], [0.9, 0], [4.1 - 1.1, 9]])('%f m : %i Dégâts, aux deux cœurs', (metres, degats) => {
    expect([blessuresDe(metres), blessuresDe(metres, '5e')]).toEqual([degats, degats]);
  });
});
