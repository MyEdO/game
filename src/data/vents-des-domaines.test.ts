import { describe, it, expect } from 'vitest';
import { findDomainById } from './index';
import { tableTotale } from '../lib/tableTotale';

describe('Vent d’un Domaine (LDB 48 desc « Domaine du Feu (Aqshy) »)', () => {
  it('les 8 Vents élémentaires et Dhar sont portés chacun par leur Domaine', () => {
    const vents = { feu: 'Aqshy', cieux: 'Azyr', metal: 'Chamon', bete: 'Ghur', vie: 'Ghyran', lumiere: 'Hysh', mort: 'Shyish', ombres: 'Ulgu', dhar: 'Dhar' };
    expect(tableTotale(Object.keys(vents), (id) => findDomainById(id)?.ventDeMagie)).toEqual(vents);
  });
  it('un domaine non élémentaire n’a pas de Vent propre', () => {
    expect(findDomainById('necromancie')).toBeDefined();
    expect(findDomainById('necromancie')?.ventDeMagie).toBeUndefined();
  });
});
