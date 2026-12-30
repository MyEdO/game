import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { compareEquip } from '../engine/equipCompare';
import { itemFromTrappingById, gabaritDObjet } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { poserLInventaire } from '../engine/items/pose';

const hero = (p: { weapons?: Partial<Weapon>[]; items?: Partial<ItemInstance>[] }): Combatant =>
  ({ id: 'h', name: 'H', weapons: (p.weapons ?? []) as Weapon[], items: (p.items ?? []) as ItemInstance[] } as unknown as Combatant);
const it_ = (p: Partial<ItemInstance>): ItemInstance =>
  ({ uid: p.uid ?? 'n', label: 'X', kind: 'melee', qualities: [], enc: 0, equipped: false, ...p } as ItemInstance);

describe('compareEquip sous le corpus', () => {
  it('bouclier (LDB 62 l.33-35) : compare la Protection (Protectrice N, LDB 62 l.294), exclut l’objet lui-même', () => {
    const cat = catalogueDuProcessus();
    const h = hero({ weapons: [{ ...weaponFromItem(itemFromTrappingById('bouclier-targe', idsDeTest, undefined, undefined, cat)!, undefined, undefined, undefined, cat), uid: 'cur', label: 'Bouclier (Targe)', qualities: [{ id: 'protectrice', value: 1 }, { id: 'defensive' }] }] });
    const grand = it_({ ...itemFromTrappingById('bouclier-grand', idsDeTest, undefined, undefined, cat)!, uid: 'new', label: 'Bouclier (Grand)', qualities: [{ id: 'protectrice', value: 3 }, { id: 'defensive' }] });
    const c = compareEquip(grand, h, cat);
    expect(c.slot).toBe('shield');
    expect(c.currentName).toBe('Bouclier (Targe)');
    expect(c.rows[0].trend).toBe('up');
  });

  it('Atout Protectrice sans être un bouclier (ADE II 12 l.16) : comparé comme une arme de mêlée', () => {
    const cat = catalogueDuProcessus();
    const poing = itemFromTrappingById('poing-de-fer', idsDeTest, undefined, undefined, cat)!;
    expect(poing.qualities.some((q) => q.id === 'protectrice'), 'PRÉMISSE : porte Protectrice').toBe(true);
    const c = compareEquip(poing, hero({}), cat);
    expect(c.slot).toBe('melee');
    expect(c.rows.map((r) => r.label)).toEqual(['Dégâts', 'Allonge', 'Qualités']);
  });

  it('l’arme DÉRIVÉE d’un objet porté (Crochet, LDB 73) est l’arme actuelle comparée à un objet d’étal (#2907)', () => {
    const cat = catalogueDuProcessus();
    const h = herosDeScenario(idsDeTest, 'soldat');
    poserLInventaire(h, [...(h.items ?? []), { ...itemFromTrappingById('crochet', idsDeTest, undefined, undefined, cat)!, equipped: true }]);
    for (const lo of h.loadouts ?? []) { lo.main = undefined; lo.secondaire = undefined; }
    recomputeLoadout(h, cat);
    const c = compareEquip(gabaritDObjet('arme-simple', undefined, undefined, cat)!, h, cat);
    expect(c.currentName).toBe('Crochet');
  });
});
