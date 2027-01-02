import { describe, it, expect } from 'vitest';
import { deDeDispersion, demiDistance, rangeeADistance, rangeeDeDispersion, scatter } from './scatter';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/** Un diagramme de témoin sur 1d4 : deux directions depuis la cible, puis les pieds du lanceur et ceux de la cible. */
const CAT = catalogueDeTest({
  'dispersion.json': {
    id: 'dispersion', type: 'dispersion', label: 'Dispersion du témoin', die: { n: 1, sides: 4 }, distance: { n: 2, sides: 10 },
    entries: [
      { id: 'nord-ouest', min: 1, max: 1, depuis: 'cible', dx: -1, dy: -1 },
      { id: 'est', min: 2, max: 2, depuis: 'cible', dx: 1, dy: 0 },
      { id: 'lanceur', min: 3, max: 3, depuis: 'lanceur', dx: 0, dy: 0 },
      { id: 'cible', min: 4, max: 4, depuis: 'cible', dx: 0, dy: 0 },
    ],
  },
});

describe('scatter — Dispersion sur les dés tombés (LDB 14 l.140-149)', () => {
  it('la face tirée décale l’arme selon sa rangée, depuis la cible (l.144-147)', () => {
    // 2 m = 1 case.
    expect(scatter({ x: 0, y: 0 }, { x: 20, y: 20 }, 1, 2, 2, undefined, CAT)).toEqual({ x: 19, y: 19 });
    expect(scatter({ x: 0, y: 0 }, { x: 20, y: 20 }, 2, 2, 2, undefined, CAT)).toEqual({ x: 21, y: 20 });
  });

  it('une rangée sans décalage pose l’arme aux pieds de son origine, et ne demande aucun dé de distance (l.149)', () => {
    const from = { x: 3, y: 4 };
    const to = { x: 12, y: 9 };
    expect(scatter(from, to, 3, 18, 2, undefined, CAT)).toEqual(from);
    expect(scatter(from, to, 4, 18, 2, undefined, CAT)).toEqual(to);
    expect(rangeeADistance(rangeeDeDispersion(3, CAT))).toBe(false);
    expect(rangeeADistance(rangeeDeDispersion(1, CAT))).toBe(true);
  });

  it('le dé de direction est celui du document du catalogue', () => {
    expect(deDeDispersion(CAT)).toMatchObject({ n: 1, sides: 4 });
  });

  it('distance en mètres, convertie en cases à l’arrondi (l.149)', () => {
    // 7 m / 2 = round(3.5) = 4 cases → (10+4, 0).
    expect(scatter({ x: 0, y: 0 }, { x: 10, y: 0 }, 2, 7, 2, undefined, CAT)).toEqual({ x: 14, y: 0 });
  });

  it('plafond demi-distance (l.149) : une cible proche borne la distance à la moitié', () => {
    // Cible à 2 cases de 2 m : demi-distance 2 m.
    expect(demiDistance({ x: 0, y: 0 }, { x: 2, y: 0 }, 2)).toBe(2);
  });

  it('bornage carte : une dispersion hors-grille (coords négatives) est clampée à [0, w-1]×[0, h-1]', () => {
    // Nord-Ouest (-1,-1), 4 m = 2 cases : (1-2, 1-2) = (-1,-1) → (0,0).
    expect(scatter({ x: 5, y: 5 }, { x: 1, y: 1 }, 1, 4, 2, { w: 20, h: 15 }, CAT)).toEqual({ x: 0, y: 0 });
  });

  it('bornage carte : dépassement du bord opposé clampé à w-1', () => {
    // Est (+1,0), 18 m = 9 cases : x=28 → w-1=19.
    expect(scatter({ x: 0, y: 0 }, { x: 19, y: 0 }, 2, 18, 2, { w: 20, h: 15 }, CAT)).toEqual({ x: 19, y: 0 });
  });

  it('le lecteur nomme le document de Dispersion absent', () => {
    expect(() => scatter({ x: 0, y: 0 }, { x: 2, y: 0 }, 1, 2, 2, undefined, catalogueDeTest({}))).toThrow('dispersion.json');
  });
});
