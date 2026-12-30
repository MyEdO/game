import { describe, it, expect } from 'vitest';
import { repairCostBrass, repairWeaponCostBrass, isRepairable, itemRepairCostBrass } from './repair';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const cat = catalogueDeTest({
  'qualities.json': [{
    id: 'solide', type: 'qualities', label: 'Solide', polarite: 'atout', subType: 'objet', desc: 'Qualité de la fixture.',
    source: { book: 'livre-de-base', page: 292 }, capabilities: { repetable: true, encaisse: true }, indice: { label: 'Indice' },
  }],
});

describe('repair — réparation armure (LDB 63 l.62)', () => {
  it('10 % du prix de base par PA perdu', () => {
    expect(repairCostBrass({ qualities: [], pa: 2, usure: { corps: 1 } }, 120)).toBe(12);
    expect(repairCostBrass({ qualities: [], pa: 3, usure: { corps: 2 } }, 120)).toBe(24);
  });
  it('les PA perdus de chaque Emplacement s’additionnent (LDB 63 l.62 : 1 au Corps et 1 aux Bras → 20 %)', () => {
    expect(repairCostBrass({ qualities: [], pa: 2, usure: { corps: 1, brasG: 1 } }, 60)).toBe(12);
  });
  it('pièce brisée (PA nette < 0, LDB 63 l.21) → 30 % du prix de base', () => {
    expect(repairCostBrass({ qualities: [], pa: 1, usure: { corps: 2 } }, 100)).toBe(30);
    expect(repairCostBrass({ qualities: [], pa: 1, usure: { corps: 2, brasG: 1 } }, 100)).toBe(30);
  });
  it('un Dégât de plus ne fait jamais baisser le prix : 10 % par PA perdu au moins', () => {
    expect(repairCostBrass({ qualities: [], pa: 2, usure: { brasG: 2, brasD: 2, corps: 2 } }, 1000)).toBe(600);
    expect(repairCostBrass({ qualities: [], pa: 2, usure: { brasG: 2, brasD: 2, corps: 3 } }, 1000)).toBe(700);
  });
  it('pièce à 0 PA nette : encore utilisable, 10 % par PA perdu (LDB 63 l.19, l.62)', () => {
    expect(repairCostBrass({ qualities: [], pa: 1, usure: { corps: 1 } }, 100)).toBe(10);
  });
  it('non endommagée → 0', () => {
    expect(repairCostBrass({ qualities: [], pa: 2 }, 100)).toBe(0);
  });
});

describe('repair — réparation arme (LDB 62 l.133)', () => {
  const sword = (dt: number) => ({ kind: 'melee', damage: { plusBF: true, flat: 4 }, damageTaken: dt } as any);
  it('Solide (N) absorbe les N premiers Dégâts : une épée +4 Solide 1 à 4 Dégâts reste réparable (LDB 60 l.30)', () => {
    const solide = { ...sword(4), qualities: [{ id: 'solide', value: 1 }] };
    expect(isRepairable(solide, cat)).toBe(true);
    expect(repairWeaponCostBrass(solide, 200, cat)).toBe(80);
  });
  it('10 % du prix de base par point de Dégâts subi', () => {
    expect(repairWeaponCostBrass(sword(1), 200, cat)).toBe(20); // 1 point × 10 % de 200
    expect(repairWeaponCostBrass(sword(3), 200, cat)).toBe(60); // 3 points × 10 %
  });
  it('arme réduite à l’état improvisé (Dégâts +0) : irréparable → 0', () => {
    expect(repairWeaponCostBrass(sword(4), 200, cat)).toBe(0); // flat 4 − 4 = 0 → improvisée
    expect(isRepairable(sword(4), cat)).toBe(false);
    expect(isRepairable(sword(2), cat)).toBe(true);
  });
  it('non endommagée → 0 / non réparable', () => {
    expect(repairWeaponCostBrass(sword(0), 200, cat)).toBe(0);
    expect(isRepairable(sword(0), cat)).toBe(false);
  });
  it('itemRepairCostBrass : dispatch par kind (arme vs armure)', () => {
    expect(itemRepairCostBrass(sword(2), 200, cat)).toBe(40); // arme : 2 × 10 %
    expect(itemRepairCostBrass({ kind: 'armor', pa: 3, usure: { corps: 2 } } as any, 120, cat)).toBe(24); // armure : 2 PA × 10 %
  });
});
