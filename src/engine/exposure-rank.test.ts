import { describe, it, expect } from 'vitest';
import { applyExposureFailure, exposureFailureRank } from './exposure';
import { perteSansCritique } from './conditions';
import { catalogueDExposition } from './expositionDeTest.testkit';
import { makeRNG } from './dice';
import type { Combatant } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';

const cat = catalogueDExposition();

/** Rang d'échec d'Exposition déduit des effets déjà posés (#3517). LDB 18 l.328/332. */
const dummy = (): Combatant => combattantDeTest({ camp: 'groupe' });

describe('exposureFailureRank — rang d’échec lu des effets d’Exposition du héros', () => {
  for (const kind of ['froid', 'chaleur'] as const) {
    it(`${kind} : enchaîner le rang rendu sur applyExposureFailure escalade 1 → 2 → 3`, () => {
      const c = dummy();
      const rangs: number[] = [];
      for (let i = 0; i < 3; i++) {
        const rang = exposureFailureRank(c, kind, cat);
        rangs.push(rang);
        applyExposureFailure(c, rang, makeRNG(1).int(1, 10), kind, 0, cat, perteSansCritique(cat));
      }
      expect(rangs).toEqual([1, 2, 3]);
    });
  }
});
