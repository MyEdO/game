/** Les Défauts qu'une altération d'arme empire. VDM 33 l.96 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { applyEnchants } from '../weaponDamage';
import { sommeDesModificateursDR, type Weapon } from '../types';
import { dangerousNine, reloadDRTarget, vsDefenseDRAdjust } from './dispatch';

const cat = catalogueDuProcessus();
const arme = (qualities: string[], reload?: number): Weapon =>
  ({ id: 'arme', label: 'Arme', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: qualities.map((id) => ({ id })), ...(reload ? { reload } : {}) }) as unknown as Weapon;
const empirer = (w: Weapon) => applyEnchants(w, [{ removeType: 'atout', empirerLesDefauts: true }]);

describe('Défauts empirés', () => {
  it('Dangereuse : la Maladresse vient aussi sur un 8', () => {
    const w = arme(['dangereuse']);
    expect([84, 91, 73].map((de) => dangerousNine(w, de, false, cat))).toEqual([false, true, false]);
    expect([84, 91, 73].map((de) => dangerousNine(empirer(w), de, false, cat))).toEqual([true, true, false]);
  });
  it('Recharge doublée, Lente à +2 DR', () => {
    expect([arme([], 3), empirer(arme([], 3))].map((w) => reloadDRTarget(w, cat))).toEqual([3, 6]);
    expect([arme(['lente']), empirer(arme(['lente']))].map((w) => sommeDesModificateursDR(vsDefenseDRAdjust(w, cat)))).toEqual([1, 2]);
  });
  it('rien sans le Défaut', () => {
    const w = empirer(arme(['pointue']));
    expect([dangerousNine(w, 84, false, cat), reloadDRTarget(w, cat), sommeDesModificateursDR(vsDefenseDRAdjust(w, cat))]).toEqual([false, 0, 0]);
  });
});
