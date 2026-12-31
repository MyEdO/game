import { describe, it, expect } from 'vitest';
import { desEnSuite } from '../engine/dice.testkit';
import { bibliothequeDe, collectionDuCatalogue, composer, entreeDe, type Catalogue } from './schemas/catalogue/catalogue';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { mutationTablePlayerLabel, mutationTableRows } from './schemas/catalogue/mutations';
import { mutationAuxDes } from '../engine/mutationsDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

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

describe('Les Tableaux de Corruption suivent le cœur (LDB 19 l.112-163 ; CRB 043 l.84-136)', () => {
  const sous = (coeur: '4e' | '5e') => composer(bibliothequeDe(catalogueDuBanc()), { regles: {}, coeur });
  const coeurDuLivre = (id: string, cat: Catalogue) => entreeDe('books', entreeDe('mutations', id, cat)?.source?.book ?? '', cat)?.coeur;

  it.each(['4e', '5e'] as const)('%s : chaque rangée porte la description et l’effet de son livre, le dé couvert de 1 à 100', (coeur) => {
    const cat = sous(coeur);
    for (const table of ['physique', 'mentale']) {
      const rangees = mutationTableRows(table, cat);
      expect(rangees.flatMap(({ min, max }) => Array.from({ length: max - min + 1 }, (_, i) => min + i))).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
      expect(rangees.filter(({ id }) => coeurDuLivre(id, cat) !== coeur)).toEqual([]);
    }
  });

  it('5e : les rangées neuves se tirent à leur place, celles que le 4e a seul n’y sont plus', () => {
    const [au4e, au5e] = (['4e', '5e'] as const).map((c) => (de: number) => mutationAuxDes('physique', desEnSuite([de]), sous(c)).id);
    expect([au5e(78), au5e(93)]).toEqual(['protuberances-epineuses', 'pieds-palmes-5e']);
    expect([au4e(78), au4e(93)]).not.toEqual([au5e(78), au5e(93)]);
    expect(mutationTableRows('physique', sous('5e')).filter(({ id }) => id === 'choix-du-mj' || id === 'suintement-de-pus')).toEqual([]);
  });

  it('les Tableaux des Puissances de la Ruine valent aux deux cœurs', () => {
    const tables = (c: '4e' | '5e') => collectionDuCatalogue('mutationTables', sous(c)).filter((t) => t.id !== 'physique' && t.id !== 'mentale');
    expect(tables('5e')).toEqual(tables('4e'));
  });
});
