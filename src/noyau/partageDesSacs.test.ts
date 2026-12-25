/** Le partage des sacs d'une compagnie (`donsDesSacs`). MyEdO/game#7616 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { BANDAGES } from '../engine/healing';
import type { Combatant, ItemInstance } from '../engine/types';
import { donsDesSacs } from './partageDesSacs';

const objets = (id: string, n: number, reste: Partial<ItemInstance>): ItemInstance[] =>
  Array.from({ length: n }, (_, i) => ({ uid: `${id}-${reste.trappingId}-${i}`, label: 'objet', kind: 'divers', enc: 0, equipped: false, qty: 1, ...reste } as ItemInstance));
const membre = (id: string, rations: number, { dead = false, bandages = 0 } = {}): Combatant => combattantDeTest({
  id, label: id, dead, items: [...objets(id, rations, { trappingId: 'vivre', capabilities: { isRations: true } }), ...objets(id, bandages, { trappingId: BANDAGES })],
});
/** Ce que chacun porte de `trappingId` une fois les dons faits. */
const apres = (membres: readonly Combatant[], trappingId = 'vivre'): Record<string, number> => {
  const dons = new Map(donsDesSacs(membres).map(({ uid, vers }) => [uid, vers]));
  const compte = Object.fromEntries(membres.map((h) => [h.id, 0]));
  for (const h of membres) for (const it of h.items ?? []) if (it.trappingId === trappingId) compte[dons.get(it.uid) ?? h.id]++;
  return compte;
};

describe('donsDesSacs', () => {
  it('les vivres d’un mort passent aux vivants, au plus démuni d’abord', () => {
    expect(apres([membre('mort', 5, { dead: true }), membre('a', 0), membre('b', 2)])).toEqual({ mort: 0, a: 4, b: 3 });
  });
  it('qui n’a plus rien reçoit du mieux pourvu, jusqu’à un d’écart', () => {
    expect(apres([membre('a', 0), membre('b', 7), membre('c', 2)])).toEqual({ a: 3, b: 3, c: 3 });
  });
  it('tant que chacun en a, chacun garde les siens', () => {
    expect(donsDesSacs([membre('a', 1), membre('b', 9)])).toEqual([]);
  });
  it('les Bandages se partagent à part des vivres', () => {
    const bande = [membre('mort', 0, { dead: true, bandages: 2 }), membre('a', 3), membre('b', 3)];
    expect(apres(bande, BANDAGES)).toEqual({ mort: 0, a: 1, b: 1 });
    expect(apres(bande)).toEqual({ mort: 0, a: 3, b: 3 });
  });
  it('tous morts, rien ne bouge', () => {
    expect(donsDesSacs([membre('mort', 5, { dead: true })])).toEqual([]);
  });
});
