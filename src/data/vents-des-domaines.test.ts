import { describe, it, expect } from 'vitest';
import { findDomainByWind, findDomainById } from './index';

describe('findDomainByWind — Vent → id de domaine (LDB 48 desc « Domaine du Feu (Aqshy) »)', () => {
  it('les 8 Vents élémentaires + Dhar résolvent leur domaine', () => {
    expect(findDomainByWind('Aqshy')?.id).toBe('feu');
    expect(findDomainByWind('Azyr')?.id).toBe('cieux');
    expect(findDomainByWind('Chamon')?.id).toBe('metal');
    expect(findDomainByWind('Ghur')?.id).toBe('bete');
    expect(findDomainByWind('Ghyran')?.id).toBe('vie');
    expect(findDomainByWind('Hysh')?.id).toBe('lumiere');
    expect(findDomainByWind('Shyish')?.id).toBe('mort');
    expect(findDomainByWind('Ulgu')?.id).toBe('ombres');
    expect(findDomainByWind('Dhar')?.id).toBe('dhar');
  });
  it('un Vent inconnu → undefined', () => {
    expect(findDomainByWind('Inconnu')).toBeUndefined();
    expect(findDomainByWind(undefined)).toBeUndefined();
  });
  it('chaque domaine élémentaire porte le Vent extrait de son desc', () => {
    expect(findDomainById('bete')?.wind).toBe('Ghur');
    expect(findDomainById('feu')?.wind).toBe('Aqshy');
    // Un domaine non-élémentaire n'a pas de Vent propre.
    expect(findDomainById('necromancie')?.wind).toBeUndefined();
  });
});
