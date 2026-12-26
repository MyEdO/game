import { describe, it, expect } from 'vitest';
import { maneuverCrewTotal, deriveManeuverFromCrew } from './shipManeuver';
import type { Combatant } from '../engine/types';
import { drFixe } from '../engine/tests.testkit';

const mkShip = (): Combatant =>
  ({ id: 'ship', name: 'Navire', creatureId: 'bateau-de-patrouille', conditions: [], wounds: { current: 50, max: 50 } }) as unknown as Combatant;

describe('Manœuvre = Test d’équipage (MDG 14)', () => {
  const parts = [
    { roleId: 'timonier', result: { roll: 30, target: 50, sl: drFixe(2) } },
    { roleId: 'mousse', result: { roll: 40, target: 50, sl: drFixe(1) } },
  ];

  it('maneuverCrewTotal : Σ des DR, rôle ESSENTIEL ×2, + DR plats du navire', () => {
    expect(maneuverCrewTotal(parts, 'timonier')).toBe(2 * 2 + 1); // Timonier essentiel → 4 + 1
    expect(maneuverCrewTotal(parts, 'mousse')).toBe(2 + 1 * 2);   // Mousse essentiel → 2 + 2
    expect(maneuverCrewTotal(parts, 'timonier', undefined, -1)).toBe(4);
  });

  // LDB 12 l.110 ; #1019.
  it('Manque de bras (MDG 14 l.55) : −2 DR par tranche, puis plafond au Succès Minime, qui ne remonte aucun total', () => {
    const manque = { dr: -2, capSuccesMinime: true };
    expect(maneuverCrewTotal(parts, 'timonier', manque), '5 − 2 = 3, plafonné à 1').toBe(1);
    expect(maneuverCrewTotal([parts[1]], 'timonier', manque), '1 − 2').toBe(-1);
  });

  it('un contributeur NON lancé (témoin pas résolu) est ignoré', () => {
    expect(maneuverCrewTotal([parts[0], { roleId: 'mousse', result: null }], 'timonier')).toBe(4);
  });

  it('deriveManeuverFromCrew : le total d’équipage est le DR de Navigation ; le virage réussit si DR final ≥ 1 (ch.14)', () => {
    const ship = mkShip();
    expect(deriveManeuverFromCrew(ship, 5, 'maritime').dr).toBe(5);
    expect(deriveManeuverFromCrew(ship, 20, 'maritime').success).toBe(true);  // large total → succès
    expect(deriveManeuverFromCrew(ship, -20, 'maritime').success).toBe(false); // très négatif → le cap tient
  });
});
