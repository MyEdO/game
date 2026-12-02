import { describe, it, expect } from 'vitest';
import { lireCritiqueDeStructure } from './structureCritical';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDuBanc();

describe('lireCritiqueDeStructure (AA 10 l.112-127)', () => {
  it("Effondrement (96+) : destruction, AUCUNE op `wounds` (la chute à 0 = la BRÈCHE)", () => {
    const r = lireCritiqueDeStructure(98, cat);
    expect(r.id).toBe('effondrement');
    expect(r.destroyed).toBe(true);
    expect(r.ops).toEqual([]); // pas de Blessures chiffrées : Effondrement = destruction directe
    expect(r.log.join(' ')).toContain('Effondrement');
  });

  it("ligne à Blessures (Secouée, 36-50) : op `wounds` du montant exact, non détruite", () => {
    const r = lireCritiqueDeStructure(40, cat);
    expect(r.id).toBe('secouee');
    expect(r.destroyed).toBe(false);
    expect(r.ops).toEqual([{ op: 'wounds', amount: 1 }]); // Secouée = 1 Blessure supplémentaire
  });

  it("Blessure Triviale (Ébréchée, 01-35) : 0 Blessure → aucune op", () => {
    const r = lireCritiqueDeStructure(10, cat);
    expect(r.id).toBe('ebrechee');
    expect(r.entry.trivial).toBe(true);
    expect(r.destroyed).toBe(false);
    expect(r.ops).toEqual([]); // « T » : ne retire aucune Blessure
  });

  it("Effondrement partiel (81-90) : op `wounds` de 3", () => {
    const r = lireCritiqueDeStructure(85, cat);
    expect(r.id).toBe('effondrement-partiel');
    expect(r.ops).toEqual([{ op: 'wounds', amount: 3 }]);
  });

  it("CONTRAT de la donnée : chaque entrée porte une `note` NON VIDE (effets verbatim sur les personnes)", () => {
    // L'affichage de l'étape à table (#942 L2, `noyau/combatFlow` `STRUCTURE_CRIT_TABLE.lines`) rend
    // `log` PUIS `note` : une entrée sans note perdrait sa 2ᵉ ligne — la table entière doit en porter.
    const sansNote = tableDesCritiquesDeStructure(cat).filter((e) => !e.note || !e.note.trim()).map((e) => e.id);
    expect(sansNote).toEqual([]);
  });
});
