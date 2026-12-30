/**
 * Les champs `Combatant.conditions`, `Combatant.wounds` et `Combatant.items` sont fermés (#6842, lot C ; #6884 ; #6783) : hors de leurs portes, ni l'assignation, ni
 * `push`/`splice`, ni la mutation d'un champ d'instance ne compilent. Les contrats sont les `@ts-expect-error`, jugés
 * par le typecheck ; la reconstruction par décomposition reste licite.
 */
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';

/** Les écritures directes du champ, jamais appelées : le typecheck les refuse une à une. */
function ecrituresDirectes(c: Combatant): void {
  // @ts-expect-error — `push` n'existe pas sur la liste en lecture seule
  c.conditions.push({ id: 'sonne', value: 1 });
  // @ts-expect-error — `splice` n'existe pas sur la liste en lecture seule
  c.conditions.splice(0, 1);
  // @ts-expect-error — le champ est en lecture seule
  c.conditions = [];
  // @ts-expect-error — un champ d'instance est en lecture seule
  c.conditions[0].value -= 1;
  // @ts-expect-error — les Points courants sont en lecture seule
  c.wounds.current -= 1;
  // @ts-expect-error — le champ est en lecture seule
  c.wounds = { ...c.wounds, current: 1 };
  // @ts-expect-error — `push` n'existe pas sur l'inventaire en lecture seule
  c.items!.push(c.items![0]);
  // @ts-expect-error — `splice` n'existe pas sur l'inventaire en lecture seule
  c.items!.splice(0, 1);
  // @ts-expect-error — le champ est en lecture seule
  c.items = [];
}

describe('Combatant.conditions, Combatant.wounds et Combatant.items, champs fermés', () => {
  it('refuse toute écriture directe hors du socle (contrats jugés au typecheck)', () => {
    expect(ecrituresDirectes).toBeTypeOf('function');
  });
});
