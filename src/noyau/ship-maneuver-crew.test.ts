import { describe, it, expect } from 'vitest';
import { deriveManeuverFromCrew } from './shipManeuver';
import type { Combatant } from '../engine/types';

const mkShip = (): Combatant =>
  ({ id: 'ship', name: 'Navire', creatureId: 'bateau-de-patrouille', conditions: [], wounds: { current: 50, max: 50 } }) as unknown as Combatant;

describe('Manœuvre = Test d’équipage (MDG 14)', () => {
  it('deriveManeuverFromCrew : le total d’équipage est le DR de Navigation ; le virage réussit si DR final ≥ 1 (ch.14)', () => {
    const ship = mkShip();
    expect(deriveManeuverFromCrew(ship, 5, 'maritime').dr).toBe(5);
    expect(deriveManeuverFromCrew(ship, 20, 'maritime').success).toBe(true);  // large total → succès
    expect(deriveManeuverFromCrew(ship, -20, 'maritime').success).toBe(false); // très négatif → le cap tient
  });
});
