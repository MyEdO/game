import { entreeDe } from './schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { structures } from './index';
import { SIZE_ORDER } from '../engine/size';
import { structureCombatant } from '../engine/structures';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/**
 * Catalogue AA « Tableau des Structures Courantes » (AA 76 l.17-82, VERBATIM) — les 11 lignes « Structures »
 * (AA 76 l.31-42) au catalogue `structures.json` (5 colonnes ENC / Limite d'Encombrement / Endurance / Blessures /
 * Pénalité de Couvert, DISTINCT du profil ADE II 29 à 2 colonnes BE/B) ; ses lignes « Véhicules » et « Navires
 * fluviaux » (AA 76 l.21-30) sont des entrées de `vehicles.json`, qui citent AA en `alsoIn`. `BE` se dérive de
 * l'Endurance BRUTE de la table par troncature à la dizaine (convention Bonus = dizaines).
 * « Mur de pierre » (AA 76 l.38) coexiste avec « mur-en-pierre » (ADE II, BE 12/B 40, Impénétrable) :
 * collision de livres à valeurs DIVERGENTES, résolue par coexistence sourcée (#450), pas par tranchage.
 */
describe('Structures AA (AA 76 l.17-82)', () => {
  it('Mur de château : ENC N/A, Limite 150, Endurance 65 → BE 6, Blessures 100, Couvert Très Difficile', () => {
    const s = entreeDe('structures', 'mur-de-chateau', catalogueDuProcessus())!;
    expect(s.enc).toBeUndefined();
    expect(s.encLimit).toBe(150);
    expect(s.char).toEqual({ BE: 6, B: 100 });
    expect(s.couvertPenalty).toBe('tresDifficile');
    expect(s.kind).toBe('mur');
    expect(s.source).toEqual({ book: 'aux-armes', page: 120 });
  });

  it('Mur de forteresse naine : Limite 200, Endurance 80 → BE 8, Blessures 150, Couvert Très Difficile', () => {
    const s = entreeDe('structures', 'mur-de-forteresse-naine', catalogueDuProcessus())!;
    expect(s.encLimit).toBe(200);
    expect(s.char).toEqual({ BE: 8, B: 150 });
    expect(s.couvertPenalty).toBe('tresDifficile');
  });

  it('Herse et Solide porte en bois : aucune Pénalité de Couvert (N/A dans la table)', () => {
    expect(entreeDe('structures', 'herse', catalogueDuProcessus())!.couvertPenalty).toBeUndefined();
    expect(entreeDe('structures', 'solide-porte-en-bois', catalogueDuProcessus())!.couvertPenalty).toBeUndefined();
  });

  it('Mur de pierre (AA) : Limite 100, Endurance 60 → BE 6, Blessures 50, Couvert Difficile — coexiste avec mur-en-pierre (ADE II)', () => {
    const aa = entreeDe('structures', 'mur-de-pierre-aa', catalogueDuProcessus())!;
    expect(aa.encLimit).toBe(100);
    expect(aa.char).toEqual({ BE: 6, B: 50 });
    expect(aa.couvertPenalty).toBe('difficile');
    expect(aa.kind).toBe('mur');
    expect(aa.source).toMatchObject({ book: 'aux-armes', page: 120 });

    const adeII = entreeDe('structures', 'mur-en-pierre', catalogueDuProcessus())!;
    expect(adeII.char).toEqual({ BE: 12, B: 40 });
    expect(adeII.source).toMatchObject({ book: 'archives-de-l-empire-2', page: 89 });
  });

  it("Solide porte en bois : SEULE nouvelle entrée AA de kind 'porte' (Bélier applicable)", () => {
    const ids = ['cloture-en-clayonnage', 'herse',
      'mantelet-de-bois', 'mur-a-ossature-en-bois', 'mur-de-chateau', 'mur-de-forteresse-naine',
      'mur-de-pierre-aa', 'mur-en-pierres-seches', 'palissade-de-pieux', 'solide-porte-en-bois',
      'terrassement'];
    expect(ids).toHaveLength(11);
    for (const id of ids) {
      const s = entreeDe('structures', id, catalogueDuProcessus());
      expect(s, `${id} manquant`).toBeTruthy();
      expect(s!.kind).toBe(id === 'solide-porte-en-bois' ? 'porte' : 'mur');
      expect(s!.source.book).toBe('aux-armes');
      // La table court sur DEUX folios (`src/data/structures-folio.test.ts` atteste lequel par entrée).
      expect([119, 120]).toContain(s!.source.page);
    }
  });

  it('aucun `Combatant` bâti par `structureCombatant` ne porte `size` dans le catalogue livré', () => {
    const cat = catalogueDuProcessus();
    expect(structures.length).toBeGreaterThan(0);
    const porteurs = structures.filter((s) => structureCombatant(s, undefined, cat).size !== undefined).map((s) => s.id);
    expect(porteurs).toEqual([]);
  });

  /**
   * `AA 77 l.7` exige une Taille pour compter le Bonus d'Endurance d'une Structure, et le RAW la laisse
   * à déterminer (« Le MJ doit déterminer la Taille de la Structure attaquée ») : chaque entrée la porte
   * en valeur MAISON, avec sa raison. DÉRIVÉ du dataset (aucun cardinal, aucune liste re-tapée).
   */
  it('Toute Structure porte sa Taille et la RAISON maison qui la nomme (AA 77 l.7)', () => {
    const sansTaille = structures.filter((s) => !(s.size in SIZE_ORDER));
    expect(sansTaille.map((s) => s.id)).toEqual([]);
    const sansRaison = structures.filter((s) => !s.maison?.includes('Taille maison'));
    expect(sansRaison.map((s) => s.id)).toEqual([]);
  });
});
