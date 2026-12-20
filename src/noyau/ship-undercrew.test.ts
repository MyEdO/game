import { describe, it, expect } from 'vitest';
import { shipUndercrew } from './shipCrew';
import type { Combatant } from '../engine/types';
import type { Get } from './flowTypes';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

// Coque hors campagne (#2853 lecture 4) : réputée à sa Caractéristique Équipage (cogue 15, vehicles.json) moins ses
// `crewIds` hors d'état (`exposedCrew`), contre le (É) de sa voile (8) ; Taille Moyenne, petit équipage (MDG 12 l.303).
const crewman = (id: string): Combatant =>
  ({ id, name: id, kind: 'ennemi', pos: { x: 0, y: 0 }, wounds: { current: 5, max: 5 } }) as unknown as Combatant;
const crew = Array.from({ length: 15 }, (_, i) => crewman(`m${i}`));
const cogue = {
  id: 'ship', name: 'Cogue', kind: 'ennemi', bodyShape: 'vehicule', creatureId: 'cogue',
  pos: { x: 5, y: 5 }, crewIds: crew.map((c) => c.id),
} as unknown as Combatant;
const combatants = [cogue, ...crew];
const get = (() => ({})) as unknown as Get;
/** Les `n` premiers marins tombés à 0 Blessure. */
const tues = (n: number) => combatants.map((c, i) => (i >= 1 && i <= n ? (blessuresSurLeProfil({ ...c, wounds: blessuresDeBase(5, 0) }) as Combatant) : c));

describe('shipUndercrew d’une coque hors campagne — son Équipage moins ses marins hors d’état, contre son (É) (MDG 12 l.41 ; MDG 14 l.55)', () => {
  it('équipage complet → aucune pénalité', () => {
    expect(shipUndercrew(get, cogue, combatants)).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
  });

  it('7 marins tués → 8 présents, le (É) tenu → aucune pénalité', () => {
    expect(shipUndercrew(get, cogue, tues(7))).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
  });

  it('8 marins tués → 7 présents sous le (É) d’un petit équipage → −2 DR, plafond Succès Minime', () => {
    expect(shipUndercrew(get, cogue, tues(8))).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true });
  });
});
