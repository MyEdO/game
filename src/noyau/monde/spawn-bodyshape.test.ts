import { describe, it, expect } from 'vitest';
import { statblockToCombatant } from './spawn';
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { sourceDeLaGraine } from '../rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

// LDB 76 l.15-29.
describe('statblockToCombatant — bodyShape dérivée de l’espèce AUTHORÉE (#142 LOT 5), jamais du label', () => {
  it('espèce authorée non-humanoïde → table de localisation de CETTE espèce', () => {
    const sb = { type: 'statblock' as const, label: 'Bête sauvage', char: { B: 10 } };
    expect(statblockToCombatant(sb, 'x', sourceDeLaGraine, { x: 0, y: 0 }, { species: 'loup' }, undefined, cat).bodyShape).toBe('quadrupede');
    expect(statblockToCombatant(sb, 'y', sourceDeLaGraine, { x: 0, y: 0 }, { species: 'araignee-geante' }, undefined, cat).bodyShape).toBe('araignee');
  });

  it('renommer le label ne change RIEN à la forme du corps (le label est de l’affichage)', () => {
    const shapeArachnee = (label: string) => statblockToCombatant({ type: 'statblock', label, char: { B: 10 } }, 'z', sourceDeLaGraine, { x: 0, y: 0 }, { species: 'araignee-geante' }, undefined, cat).bodyShape;
    expect(shapeArachnee('serpent')).toBe('araignee'); // label coïncidant avec un id de créature ≠ id
    expect(shapeArachnee('Grosse Araignée')).toBe('araignee');
  });

  it('sans espèce authorée → repli humanoïde', () => {
    expect(statblockToCombatant({ type: 'statblock', label: 'Cultiste', char: { B: 10 } }, 'w', sourceDeLaGraine, { x: 0, y: 0 }, undefined, undefined, cat).bodyShape).toBe('humanoide');
  });
});
