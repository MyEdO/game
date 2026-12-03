import { describe, it, expect } from 'vitest';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, lireCritiqueDeStructure } from './structureCritical';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDuBanc();

describe('lireCritiqueDeStructure (AA 10 l.112-127)', () => {
  it('Effondrement (96+) : destruction sans Blessures supplémentaires', () => {
    const r = lireCritiqueDeStructure(98, cat);
    expect(r.critique).toEqual({ rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'effondrement' }, effondree: true });
    expect(r.wounds).toBe(0);
  });

  it('Secouée (36-50) : une Blessure supplémentaire, sans destruction', () => {
    const r = lireCritiqueDeStructure(40, cat);
    expect(r.critique).toEqual({ rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'secouee' } });
    expect(r.wounds).toBe(1);
  });

  it('Blessure Triviale (Ébréchée, 01-35) : aucune Blessure supplémentaire', () => {
    const r = lireCritiqueDeStructure(10, cat);
    expect(r.critique).toEqual({ rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'ebrechee' }, triviale: true });
    expect(r.wounds).toBe(0);
  });

  it('Effondrement partiel (81-90) : trois Blessures supplémentaires', () => {
    const r = lireCritiqueDeStructure(85, cat);
    expect(r.critique.rangee.id).toBe('effondrement-partiel');
    expect(r.wounds).toBe(3);
  });

  it("CONTRAT de la donnée : chaque entrée porte une `note` NON VIDE (effets verbatim sur les personnes)", () => {
    const sansNote = tableDesCritiquesDeStructure(cat).filter((e) => !e.note || !e.note.trim()).map((e) => e.id);
    expect(sansNote).toEqual([]);
  });
});
