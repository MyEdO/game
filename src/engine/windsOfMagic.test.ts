import { describe, it, expect } from 'vitest';
import { windsModFromRoll, rollWindsOfMagic, hasSecondeVue, windsModLine } from './windsOfMagic';
import { makeRNG } from './dice';
import { deMax } from './dice.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from './types';

const catalogue = catalogueDeTest({
  'vents-tourbillonnants.json': {
    id: 'force-des-vents', type: 'vents-tourbillonnants', label: 'Vents Tourbillonnants',
    die: { n: 1, sides: 10 },
    entries: [
      { id: 'tres-faibles', label: 'Vents très faibles', min: 1, max: 1, mod: -30 },
      { id: 'faibles', label: 'Vents faibles', min: 2, max: 3, mod: -10 },
      { id: 'stables', label: 'Vents stables', min: 4, max: 7, mod: 0 },
      { id: 'forts', label: 'Vents forts', min: 8, max: 9, mod: 10 },
      { id: 'tres-forts', label: 'Vents très forts', min: 10, max: 10, mod: 30 },
    ],
  },
});

/** Option : Vents Tourbillonnants (LDB 46 l.179-190). Table verbatim l.183-190. */
describe('windsOfMagic — Tableau des Vents Tourbillonnants (LDB 46 l.183-190)', () => {
  it('mappe chaque fourchette 1d10 sur son modificateur verbatim', () => {
    expect(windsModFromRoll(1, catalogue)).toBe(-30);
    expect(windsModFromRoll(2, catalogue)).toBe(-10);
    expect(windsModFromRoll(3, catalogue)).toBe(-10);
    expect(windsModFromRoll(4, catalogue)).toBe(0);
    expect(windsModFromRoll(5, catalogue)).toBe(0);
    expect(windsModFromRoll(6, catalogue)).toBe(0);
    expect(windsModFromRoll(7, catalogue)).toBe(0);
    expect(windsModFromRoll(8, catalogue)).toBe(10);
    expect(windsModFromRoll(9, catalogue)).toBe(10);
    expect(windsModFromRoll(10, catalogue)).toBe(30);
  });

  it('tirage SEEDÉ : même seed → même force (déterminisme, coop/replay)', () => {
    const a = rollWindsOfMagic(makeRNG(1234), catalogue);
    const b = rollWindsOfMagic(makeRNG(1234), catalogue);
    expect(a).toEqual(b);
    expect(a.mod).toBe(windsModFromRoll(a.roll, catalogue));
  });

  it('lit le dé, la force et la ligne de journal du même livre privé', () => {
    const prive = catalogueDeTest({
      'vents-tourbillonnants.json': {
        id: 'force-des-vents', type: 'vents-tourbillonnants', label: 'Vents privés', die: { n: 1, sides: 6 },
        entries: [{ id: 'ligne-absente-du-processus', label: 'Vent privé', min: 1, max: 6, mod: 47 }],
      },
    });
    const tirage = rollWindsOfMagic(deMax, prive);
    expect(tirage).toEqual({ roll: 6, mod: 47 });
    expect(windsModLine(tirage, prive)).toEqual({
      label: 'Vent privé', value: 47, famille: 'jet', ref: { category: 'ventsTourbillonnants', id: 'ligne-absente-du-processus' },
    });
    expect(rollWindsOfMagic(deMax, catalogue)).toEqual({ roll: 10, mod: 30 });
  });

  it('hasSecondeVue : comparaison DIRECTE par id (talentId), pas hasTalent() littéral', () => {
    const withTalent = { talents: [{ talentId: 'seconde-vue', times: 1 }] } as unknown as Combatant;
    const without = { talents: [{ talentId: 'diction-instinctive', times: 1 }] } as unknown as Combatant;
    const zeroTimes = { talents: [{ talentId: 'seconde-vue', times: 0 }] } as unknown as Combatant;
    expect(hasSecondeVue(withTalent, catalogue)).toBe(true);
    expect(hasSecondeVue(without, catalogue)).toBe(false);
    expect(hasSecondeVue(zeroTimes, catalogue)).toBe(false);
  });
});
