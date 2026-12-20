import { describe, it, expect } from 'vitest';
import { shipUndercrew } from './shipCrew';
import type { Combatant } from '../engine/types';
import type { Get } from './flowTypes';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

// Cogue : Caractéristique Équipage 15 (vehicles.json). Un marin « présent » = crewId vivant (exposedCrew : !dead && PB>0).
const crewman = (id: string): Combatant =>
  ({ id, name: id, kind: 'ennemi', pos: { x: 0, y: 0 }, wounds: { current: 5, max: 5 } }) as unknown as Combatant;
const crew = Array.from({ length: 15 }, (_, i) => crewman(`m${i}`));
const cogue = {
  id: 'ship', name: 'Cogue', kind: 'ennemi', bodyShape: 'vehicule', creatureId: 'cogue',
  navireDeCampagneUid: 'navire-1',
  pos: { x: 5, y: 5 }, crewIds: crew.map((c) => c.id),
} as unknown as Combatant;
const combatants = [cogue, ...crew];
const get = (() => ({})) as unknown as Get;
/** Les `n` premiers marins tombés à 0 Blessure. */
const tues = (n: number) => combatants.map((c, i) => (i >= 1 && i <= n ? (blessuresSurLeProfil({ ...c, wounds: blessuresDeBase(5, 0) }) as Combatant) : c));

describe('shipUndercrew — la Caractéristique Équipage moins les marins hors d’état (MDG 14 l.55)', () => {
  it('équipage complet → aucune pénalité', () => {
    expect(shipUndercrew(get, cogue, combatants)).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
  });

  it('2 marins tués → présent 13/15 = 13 % manquant → 1 tranche (−2 DR, plafond Succès Minime)', () => {
    expect(shipUndercrew(get, cogue, tues(2))).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true });
  });

  it('5 marins tués → présent 10/15 = 33 % manquant → 3 tranches (−6 DR, plafond Succès Minime)', () => {
    expect(shipUndercrew(get, cogue, tues(5))).toEqual({ tranches: 3, dr: -6, capSuccesMinime: true });
  });
});
