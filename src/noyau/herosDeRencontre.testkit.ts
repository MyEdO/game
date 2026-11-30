/**
 * LES HÉROS DES RENCONTRES D'HÔTE (#4829, #5252) : un héros au profil de combat chiffré, qui porte ses objets, pour les
 * rencontres qu'un test d'hôte mène à leur issue (`jouerLaRencontre`).
 */
import type { Combatant } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';

/** Un héros du groupe au profil `cc` en Capacité de Combat et de Tir, qui porte les objets `trappings`. */
export function heros(id: string, cc: number, trappings: readonly string[], over: Partial<Combatant> = {}): Combatant {
  const h = combattantDeTest({ id, label: id, kind: 'heros', characteristics: { 'capacite-de-combat': cc, 'capacite-de-tir': cc, endurance: 40, force: 40 }, fate: 2, ...over });
  h.items = trappings.map((t) => itemFromTrappingById(t, idsDeTest)!);
  recomputeLoadout(h);
  return h;
}
