import { describe, it, expect } from 'vitest';
import { scatter } from './scatter';
import type { RNG } from './dice';
import { deMax, desEnSuite } from './dice.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

// Dés scriptés : la face du diagramme d'abord, puis les 2d10 de distance ; un dé au-delà de la suite lève.
const seqRng = (seq: number[]): RNG => desEnSuite(seq);

/** Un diagramme de témoin sur 1d4 : deux directions depuis la cible, puis les pieds du lanceur et ceux de la cible. */
const CAT = catalogueDeTest({
  'dispersion.json': {
    id: 'dispersion', type: 'dispersion', label: 'Dispersion du témoin', die: { n: 1, sides: 4 },
    entries: [
      { id: 'nord-ouest', min: 1, max: 1, depuis: 'cible', dx: -1, dy: -1 },
      { id: 'est', min: 2, max: 2, depuis: 'cible', dx: 1, dy: 0 },
      { id: 'lanceur', min: 3, max: 3, depuis: 'lanceur', dx: 0, dy: 0 },
      { id: 'cible', min: 4, max: 4, depuis: 'cible', dx: 0, dy: 0 },
    ],
  },
});

describe('scatter — Dispersion d’une arme de jet ratée (LDB 14 l.144-151)', () => {
  it('la face tirée décale l’arme selon sa rangée, depuis la cible (l.146-149)', () => {
    // 2d10 = 1+1 = 2 m = 1 tuile ; demi-distance 20 m, non plafonnée.
    expect(scatter({ x: 0, y: 0 }, { x: 20, y: 20 }, seqRng([1, 1, 1]), 2, undefined, CAT)).toEqual({ x: 19, y: 19 });
    expect(scatter({ x: 0, y: 0 }, { x: 20, y: 20 }, seqRng([2, 1, 1]), 2, undefined, CAT)).toEqual({ x: 21, y: 20 });
  });

  it('une rangée sans décalage pose l’arme aux pieds de son origine, sans dé de distance (l.151)', () => {
    const from = { x: 3, y: 4 };
    const to = { x: 12, y: 9 };
    expect(scatter(from, to, seqRng([3]), 2, undefined, CAT)).toEqual(from);
    expect(scatter(from, to, seqRng([4]), 2, undefined, CAT)).toEqual(to);
  });

  it('le dé tiré est celui du document du catalogue', () => {
    // Dé maximal : la face 4 du 1d4 du témoin, aux pieds de la cible.
    expect(scatter({ x: 3, y: 4 }, { x: 12, y: 9 }, deMax, 2, undefined, CAT)).toEqual({ x: 12, y: 9 });
  });

  it('distance 2d10 m, convertie en tuiles à l’arrondi (l.151)', () => {
    // 2d10 = 3+4 = 7 m ; demi-distance = 10 m (cheb 10 × 2 m / 2) → 7 m non plafonnés.
    // 7 m / 2 = round(3.5) = 4 tuiles → (10+4, 0).
    expect(scatter({ x: 0, y: 0 }, { x: 10, y: 0 }, seqRng([2, 3, 4]), 2, undefined, CAT)).toEqual({ x: 14, y: 0 });
  });

  it('plafond demi-distance (l.151) : une cible PROCHE borne la distance à la moitié', () => {
    // Cible à 2 cases (cheb 2 × 2 m = 4 m → demi-distance = 2 m). 2d10 = 9+9 = 18 m, plafonné à 2 m.
    // 2 m / 2 = 1 tuile → (2+1, 0) = (3,0). SANS plafond ce serait 18 m → 9 tuiles → (11,0).
    expect(scatter({ x: 0, y: 0 }, { x: 2, y: 0 }, seqRng([2, 9, 9]), 2, undefined, CAT)).toEqual({ x: 3, y: 0 });
  });

  it('bornage carte : une dispersion hors-grille (coords négatives) est clampée à [0, w-1]×[0, h-1]', () => {
    // Nord-Ouest (-1,-1) ; demi-distance = 4 m (cheb 4 × 2 / 2) ; 2d10=18 → 4 m → 2 tuiles.
    // (1-2, 1-2) = (-1,-1) → clampé à (0,0).
    expect(scatter({ x: 5, y: 5 }, { x: 1, y: 1 }, seqRng([1, 9, 9]), 2, { w: 20, h: 15 }, CAT)).toEqual({ x: 0, y: 0 });
  });

  it('bornage carte : dépassement du bord opposé clampé à w-1', () => {
    // Est (+1,0) ; cible en bord droit (x=19) ; 2d10=18 → 9 tuiles → x=28 → clampé à w-1=19.
    expect(scatter({ x: 0, y: 0 }, { x: 19, y: 0 }, seqRng([2, 9, 9]), 2, { w: 20, h: 15 }, CAT)).toEqual({ x: 19, y: 0 });
  });

  it('le lecteur nomme le document de Dispersion absent', () => {
    expect(() => scatter({ x: 0, y: 0 }, { x: 2, y: 0 }, seqRng([1]), 2, undefined, catalogueDeTest({}))).toThrow('dispersion.json');
  });
});
