/**
 * LES HÉROS DES RENCONTRES D'HÔTE (#4829, #5252) : un héros au profil de combat chiffré, qui porte ses objets, pour les
 * rencontres qu'un test d'hôte mène à leur issue (`jouerLaRencontre`) ; et la rencontre qui ouvre « Je te renie ! »
 * (#4904) : une horreur de fixture et un groupe dont le premier est au seuil de sa Corruption.
 */
import type { Combatant } from '../engine/types';
import { corruptionThreshold } from '../engine/corruption';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';

/** Un héros du groupe au profil `cc` en Capacité de Combat et de Tir, qui porte les objets `trappings`. */
export function heros(id: string, cc: number, trappings: readonly string[], over: Partial<Combatant> = {}): Combatant {
  const h = combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { 'capacite-de-combat': cc, 'capacite-de-tir': cc, endurance: 40, force: 40 }, fate: 2, ...over });
  poserLInventaire(h, trappings.map((t) => itemFromTrappingById(t, idsDeTest)!));
  recomputeLoadout(h);
  return h;
}

/** Un héros du groupe au profil `cc`, qu'un beau parleur ne Sonne guère : l'issue de la rencontre se joue aux armes. LDB 10 l.95 */
export function herosMefiant(id: string, cc: number, trappings: readonly string[]): Combatant {
  const h = heros(id, cc, trappings);
  h.characteristics.intelligence = 90;
  return h;
}

/** L'id de l'horreur de fixture que `poserLHorreurDeTest` pose. */
export const HORREUR_DE_TEST = 'horreur-de-test';

/** Pose pour les tests du fichier une horreur qui expose à la Corruption mineure (LDB 17), que deux héros d'épée
 *  abattent. */
export function poserLHorreurDeTest(): void {
  poserLeDataset('creatures', (livre) => [...livre, {
    id: HORREUR_DE_TEST, type: 'creatures', label: 'Horreur de test', titre: null, folder: 'Test', source: { book: 'LDB', page: 0 },
    char: { M: 4, 'capacite-de-combat': 10, 'capacite-de-tir': 10, force: 10, endurance: 10, initiative: 1, agilite: 1, dexterite: 10, intelligence: 10, 'force-mentale': 10, sociabilite: 10, B: 1 },
    traits: [{ id: 'arme', value: 1 }, { id: 'corruption', arg: 'mineure' }], optionals: [], skills: [], talents: [], trappings: [], spells: [], desc: '',
  } as never]);
}

/** Deux héros d'épée, `h1` au seuil de sa Corruption, sans Force Mentale et avec de la Résilience : vainqueurs de
 *  l'horreur, la mutation est proposée à `h1` et « Je te renie ! » (LDB 17 l.67) attend son choix. */
export function groupeAuSeuilDeCorruption(): Combatant[] {
  const h = heros('h1', 70, ['epee-batarde'], { species: 'humains-reiklander', characteristics: { 'capacite-de-combat': 70, 'force-mentale': 1, endurance: 40, force: 40 } as Combatant['characteristics'], resilience: 3 });
  h.corruption = corruptionThreshold(h);
  return [h, heros('h2', 70, ['epee-batarde'])];
}
