import { describe, it, expect } from 'vitest';
import { matieresDe } from './collections';

// Le couplage donnée → rendu (teintes par pan, liseré, rangs) est testé côté backend
// (`authoring/roofsSvg.test.ts`) ; ici, la DONNÉE seule.
describe('apparence de toit (JSON pur iso/plan)', () => {
  const matieres = matieresDe('roof');
  const couvrantes = matieres.filter((m) => m.couverture);
  const toiture = (id: string) => matieres.find((m) => m.id === id)!;

  it('porte des couvertures et un plan vu du dessus sans couverture', () => {
    expect(couvrantes.length).toBeGreaterThan(0);
    const plan = matieres.find((m) => m.vueDeDessus);
    expect(plan).toBeDefined();
    expect(plan?.couverture).toBeUndefined();
  });

  it('les matériaux de couverture portent la teinte de référence et le liseré de repli', () => {
    for (const m of couvrantes) {
      expect(m.N, m.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(m.line, m.id).toBeTruthy();
    }
  });

  it('avant-toit (VOLUME) : débord et soffite sur les couvertures, fascia dure des toitures de tuile et d’ardoise', () => {
    for (const m of couvrantes) {
      expect(m.eaveOverhangM ?? 0, m.id).toBeGreaterThan(0);
      expect(m.soffite, m.id).toBeTruthy();
    }
    // Chaume = bord arrondi : PAS de fascia dure.
    expect(toiture('chaume').fasciaDropM).toBeUndefined();
    expect(toiture('chaume').fascia).toBeUndefined();
    // Tuile & ardoise : fascia dure (planche de rive).
    for (const id of ['tuile', 'toit-ardoise']) {
      expect(toiture(id).fasciaDropM ?? 0, id).toBeGreaterThan(0);
      expect(toiture(id).fascia, id).toBeTruthy();
    }
  });

  it('chaque couverture nomme la famille du kit de sa faîtière et sa teinte (#4471)', () => {
    for (const m of couvrantes) {
      expect(m.kit, m.id).toBeTruthy();
      expect(m.ridgeCap, m.id).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
