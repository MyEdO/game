import { describe, it, expect } from 'vitest';
import { desEnSuite } from '../engine/dice.testkit';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { mutationTablePlayerLabel, mutationTableRows } from './schemas/catalogue/mutations';
import { mutationAuxDes } from '../engine/mutationsDeTest.testkit';

const livre = { id: 'livre-du-test', type: 'books', label: 'Livre de test', abbr: 'T.+', langue: 'VF', folder: null } as const;
const type = 'mutationTables' as const;
const catalogue = catalogueDeTest({
  'books.json': [livre],
  'mutations.json': [
    { id: 'sang-acide', type: 'mutations', label: 'Mutation simple', desc: '', kind: 'physique' },
    { id: 'tete-bestiale', type: 'mutations', label: 'Mutation à sous-table', desc: '', kind: 'physique' },
    { id: 'tete-bestiale-araignee-geante', type: 'mutations', label: 'Mutation de la sous-table Toute', desc: '', kind: 'physique' },
    { id: 'tete-bestiale-ours', type: 'mutations', label: 'Mutation de la sous-table Khorne', desc: '', kind: 'physique' },
  ],
  'mutationTables.json': [
    { id: 'table-du-test-toute', type, label: 'table des mutations (T.+)', die: { n: 1, sides: 8 }, entries: [
      { id: 'sang-acide', min: 1, max: 4 },
      { id: 'tete-bestiale', min: 5, max: 8, sousTable: { id: 'edoc-tete-bestiale-toute' } },
    ] },
    { id: 'table-du-test-khorne', type, label: 'Table Khorne', die: { n: 1, sides: 8 }, entries: [{ id: 'tete-bestiale', min: 1, max: 8, sousTable: { id: 'edoc-tete-bestiale-khorne' } }] },
    { id: 'edoc-tete-bestiale-toute', type, label: 'Sous-table Toute', die: { n: 1, sides: 6 }, entries: [{ id: 'tete-bestiale-araignee-geante', min: 1, max: 6 }] },
    { id: 'edoc-tete-bestiale-khorne', type, label: 'Sous-table Khorne', die: { n: 1, sides: 6 }, entries: [{ id: 'tete-bestiale-ours', min: 1, max: 6 }] },
  ],
});

describe('Table de Corruption du catalogue', () => {
  it('tire dans la table demandée', () => {
    expect(mutationAuxDes('table-du-test-toute', desEnSuite([4]), catalogue).id).toBe('sang-acide');
  });

  it('re-tire sur la sous-table que nomme la rangée tirée', () => {
    expect(mutationAuxDes('table-du-test-toute', desEnSuite([8, 6]), catalogue).id).toBe('tete-bestiale-araignee-geante');
    expect(mutationAuxDes('table-du-test-khorne', desEnSuite([8, 5]), catalogue).id).toBe('tete-bestiale-ours');
  });

  it('projette les libellés des mutations et retire la marque de livre du titre joueur', () => {
    const rows = mutationTableRows('table-du-test-toute', catalogue);
    expect(rows[0]).toEqual({ min: 1, max: 4, id: 'sang-acide', label: 'Mutation simple' });
    expect(mutationTableRows('table-du-test-toute', catalogue)).toBe(rows);
    expect(mutationTablePlayerLabel('table-du-test-toute', catalogue)).toBe('Table des mutations');
  });
});
