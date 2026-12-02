import { describe, it, expect } from 'vitest';
import { lireCritiqueDeStructure } from './structureCritical';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDuBanc();

describe('lireCritiqueDeStructure (AA 10 l.112-127)', () => {
  it('Effondrement (96+) : destruction sans Blessures supplémentaires', () => {
    const r = lireCritiqueDeStructure(98, cat);
    expect(r.id).toBe('effondrement');
    expect(r.destroyed).toBe(true);
    expect(r.wounds).toBe(0);
    expect(r.log.join(' ')).toContain('Effondrement');
  });

  it('Secouée (36-50) : une Blessure supplémentaire, sans destruction', () => {
    const r = lireCritiqueDeStructure(40, cat);
    expect(r.id).toBe('secouee');
    expect(r.destroyed).toBe(false);
    expect(r.wounds).toBe(1);
  });

  it('Blessure Triviale (Ébréchée, 01-35) : aucune Blessure supplémentaire', () => {
    const r = lireCritiqueDeStructure(10, cat);
    expect(r.id).toBe('ebrechee');
    expect(r.entry.trivial).toBe(true);
    expect(r.destroyed).toBe(false);
    expect(r.wounds).toBe(0);
  });

  it('Effondrement partiel (81-90) : trois Blessures supplémentaires', () => {
    const r = lireCritiqueDeStructure(85, cat);
    expect(r.id).toBe('effondrement-partiel');
    expect(r.wounds).toBe(3);
  });

  it("CONTRAT de la donnée : chaque entrée porte une `note` NON VIDE (effets verbatim sur les personnes)", () => {
    // L'affichage de l'étape à table (#942 L2, `noyau/combatFlow` `STRUCTURE_CRIT_TABLE.lines`) rend
    // `log` PUIS `note` : une entrée sans note perdrait sa 2ᵉ ligne — la table entière doit en porter.
    const sansNote = tableDesCritiquesDeStructure(cat).filter((e) => !e.note || !e.note.trim()).map((e) => e.id);
    expect(sansNote).toEqual([]);
  });
});
