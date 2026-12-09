import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { fireTriggers } from './triggeredEffects';
import type { Combatant } from '../engine/types';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { DELITE_A_ZERO, poserLesTraitsDuBannissement } from './bannissement.testkit';

/**
 * Instable : LDB 85 l.199. Trait `instable` en DONNÉE (`effects` onRoundEnd) ; l'écart d'Avantage (`engagedAdvantageGap`)
 * se calcule au dispatcher sur la `battle`.
 */
const mk = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'u', label: 'Zombie', kind: 'ennemi',
  armour: { corps: 4 } as Combatant['armour'], // PA 4 : doit être IGNORÉ (perte directe)
  wounds: blessuresDeBase(8), engagedWith: [],
  ...over,
});

const battle = (cs: Combatant[]) => (() => ({ battle: { combatants: cs } })) as never;
const roundEnd = (get: never, c: Combatant) => fireTriggers(get, c, 'onRoundEnd', { rng: desDuTest });

describe('Instable — perte de PB = écart d’Avantage avec l’adversaire Engagé supérieur', () => {
  it('Avantage 0 vs adversaire Engagé à 2 → perd 2 PB (PA ignorée)', () => {
    const z = mk({ traits: [{ id: 'instable' }] as never, advantage: elanFixe(0), engagedWith: ['h'] as never });
    const h = mk({ id: 'h', kind: 'heros', advantage: elanFixe(2), engagedWith: ['u'] as never });
    roundEnd(battle([z, h]) as never, z);
    expect(z.wounds.current).toBe(6); // 8 − 2, sans déduire les 4 PA
  });
  it('Avantage ÉGAL ou supérieur → aucune perte (pas d’adversaire « supérieur »)', () => {
    const z = mk({ traits: [{ id: 'instable' }] as never, advantage: elanFixe(2), engagedWith: ['h'] as never });
    const h = mk({ id: 'h', kind: 'heros', advantage: elanFixe(2), engagedWith: ['u'] as never });
    roundEnd(battle([z, h]) as never, z);
    expect(z.wounds.current).toBe(8); // gap = 0
  });
  it('NON engagé → aucune perte (même si l’adversaire a plus d’Avantage)', () => {
    const z = mk({ traits: [{ id: 'instable' }] as never, advantage: elanFixe(0), engagedWith: [] as never });
    const h = mk({ id: 'h', kind: 'heros', advantage: elanFixe(3), engagedWith: [] as never });
    roundEnd(battle([z, h]) as never, z);
    expect(z.wounds.current).toBe(8);
  });
  it('créature SANS Instable → inerte (pas de perte relationnelle)', () => {
    const z = mk({ traits: [{ id: 'bestial' }] as never, advantage: elanFixe(0), engagedWith: ['h'] as never });
    const h = mk({ id: 'h', kind: 'heros', advantage: elanFixe(3), engagedWith: ['u'] as never });
    roundEnd(battle([z, h]) as never, z);
    expect(z.wounds.current).toBe(8);
  });
});

describe('délité à 0 PB en fin de Round (op `banish`, narration `unravel`) : LDB 85 l.199', () => {
  poserLesTraitsDuBannissement();
  it('à 0 PB : exactement le fait de mort `dissolution`, et le décès constaté', () => {
    const z = mk({ traits: [{ id: DELITE_A_ZERO }], wounds: blessuresDeBase(8, 0) });
    expect(roundEnd(battle([z]) as never, z)).toEqual([{ sorte: 'fait', nom: 'Zombie', fait: { genre: 'mort', cible: 'u', camp: 'hostile', cause: 'dissolution', valeur: -1 } }]);
    expect(z).toMatchObject({ dead: true, deces: { genre: 'dissolution' } });
  });
});
