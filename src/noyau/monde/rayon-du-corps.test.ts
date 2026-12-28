/** Le rayon du corps sur une scène au déplacement libre (`rayonDuCorps`). LDB 15 l.12 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { TAILLES_DOSEES } from '../../engine/tailles.testkit';
import { rayonDuCorps } from './footprint';

const cat = catalogueDeTest({ 'sizes.json': { ...TAILLES_DOSEES, radiusM: { minuscule: 0.1, tresPetite: 0.2, petite: 0.3, moyenne: 0.4, grande: 0.9, enorme: 1.6, monstrueuse: 2.5 } } });

describe('rayonDuCorps', () => {
  it('suit la Taille, Moyenne si elle n’est pas dite, et la moitié du côté d’une empreinte explicite', () => {
    expect([rayonDuCorps({ size: 'grande' }, 2, cat), rayonDuCorps({}, 2, cat), rayonDuCorps({ size: 'grande', footprint: 3 }, 2, cat), rayonDuCorps({ footprint: 3 }, 1.5, cat)]).toEqual([0.9, 0.4, 3, 2.25]);
  });

  it('un catalogue sans rayons le refuse', () => {
    expect(() => rayonDuCorps({}, 2, catalogueDeTest({ 'sizes.json': TAILLES_DOSEES }))).toThrow('rayon du corps');
  });
});
