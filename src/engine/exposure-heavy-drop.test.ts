import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { heaviestPossession, dropHeaviestPossession } from './exposure';
import type { Combatant, ItemInstance } from './types';
import { faitsDe, type Applique } from './faits';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

/**
 * « Vous débarrasser d'une Possession lourde annule 1 Test échoué » (LDB 18 l.332, Exposition
 * CHALEUR). Aucun seuil inventé : la Possession lourde = l'objet PORTÉ à l'Encombrement le plus
 * élevé (strictement positif).
 */
const dummy = (items: Partial<ItemInstance>[] = []): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', name: 'Cobaye', camp: 'groupe', movement: 4,
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 25, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 45 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: items as ItemInstance[],
  }) as unknown as Combatant);

describe('heaviestPossession — Possession lourde (LDB 18 l.332)', () => {
  it('aucun objet → undefined', () => {
    expect(heaviestPossession(dummy())).toBeUndefined();
  });

  it('objets tous à Encombrement 0 → undefined (rien de « lourd » à jeter)', () => {
    const c = dummy([{ uid: 'a', label: 'Dague', kind: 'melee', qualities: [], equipped: true, enc: 0 }]);
    expect(heaviestPossession(c)).toBeUndefined();
  });

  it('renvoie l’objet le plus lourd (Encombrement max), pas le premier ni le dernier', () => {
    const c = dummy([
      { uid: 'a', label: 'Gourde', kind: 'misc', qualities: [], equipped: false, enc: 1 },
      { uid: 'b', label: 'Armure lourde', kind: 'armor', qualities: [], equipped: true, enc: 4 },
      { uid: 'c', label: 'Sac de couchage', kind: 'misc', qualities: [], equipped: false, enc: 1 },
    ]);
    expect(heaviestPossession(c)?.uid).toBe('b');
  });

  it('compte ce que l’objet pèse au porteur : l’armure portée un de moins, le contenu d’un sac rien (LDB 61 l.29 ; LDB 64 l.5)', () => {
    const c = dummy([
      { uid: 'armure', label: 'Armure', kind: 'armor', qualities: [], equipped: true, enc: 3 },
      { uid: 'enclume', label: 'Enclume', kind: 'misc', qualities: [], equipped: false, enc: 5, inside: 'sac' },
      { uid: 'hallebarde', label: 'Hallebarde', kind: 'melee', qualities: [], equipped: false, enc: 3 },
      { uid: 'sac', label: 'Sac', kind: 'misc', qualities: [], equipped: false, enc: 1 },
    ]);
    expect(heaviestPossession(c)?.uid).toBe('hallebarde');
  });
});

describe('dropHeaviestPossession — se débarrasser (LDB 18 l.332)', () => {
  const source = { libelle: fixtureText('Possession lourde') };

  it('rien à jeter : aucun fait, inventaire inchangé', () => {
    const c = dummy();
    const a: Applique = [];
    dropHeaviestPossession(c, a, source, catalogueDuProcessus());
    expect([a, c.items]).toEqual([[], []]);
  });

  it('retire l’objet le plus lourd de l’inventaire et le dit par EXACTEMENT un fait de possession négatif, sous sa source', () => {
    const c = dummy([
      { uid: 'a', label: 'Gourde', kind: 'misc', qualities: [], equipped: false, enc: 1 },
      { uid: 'b', label: 'Armure lourde', kind: 'armor', qualities: [], equipped: true, enc: 4 },
    ]);
    const a: Applique = [];
    dropHeaviestPossession(c, a, source, catalogueDuProcessus());
    expect(faitsDe(a)).toEqual([expect.objectContaining({ genre: 'possession', cible: c.id, objet: { custom: 'Armure lourde' }, valeur: -1 })]);
    expect(a[0]).toMatchObject({ source });
    expect(c.items?.map((it) => it.uid)).toEqual(['a']); // seule la légère reste
  });

  it('un contenant part avec son contenu (LDB 64 l.5)', () => {
    const c = dummy([
      { uid: 'malle', label: 'Malle', kind: 'misc', qualities: [], equipped: false, enc: 4 },
      { uid: 'corde', label: 'Corde', kind: 'misc', qualities: [], equipped: false, enc: 1, inside: 'malle' },
      { uid: 'gourde', label: 'Gourde', kind: 'misc', qualities: [], equipped: false, enc: 1 },
    ]);
    dropHeaviestPossession(c, [], source, catalogueDuProcessus());
    expect(c.items?.map((it) => it.uid)).toEqual(['gourde']);
  });
});
