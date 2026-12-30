import { describe, expect, it } from 'vitest';
import { planteAu, touffeAu, type NatureDuSol } from './prairie';

/** Les plantes d'un pré carré de 60 m sous une usure `usure`, un point par mètre, à `murM` du mur le plus proche. */
const pre = (murM: number, usure = 0.1) => Array.from({ length: 3600 }, (_, k) => planteAu(k % 60, Math.floor(k / 60), 3, murM, (k * 0.618) % 1, usure));

describe('planteAu', () => {
  it('garnit un pré d’herbes et de fleurs, et ne laisse qu’un gazon foulé au pied des murs', () => {
    expect(pre(20).every((t) => t !== null)).toBe(true);
    expect(new Set(pre(20).map((t) => t!.plante)).size).toBeGreaterThan(4);
    const foule = pre(3);
    expect(new Set(foule.map((t) => t?.plante))).toEqual(new Set(['gazon']));
  });

  it('tient rase une pelouse, sans fleur haute ni ronce', () => {
    const pelouse = pre(20, 0.6);
    expect(new Set(pelouse.map((t) => t!.plante))).toEqual(new Set(['gazon', 'trefle']));
    expect(Math.max(...pelouse.map((t) => t!.taille))).toBeLessThan(0.55);
  });
});

describe('touffeAu', () => {
  it('ne pousse ni dans une maison ni à travers son mur, quel que soit le sol', () => {
    const touffes = (murM: number) => (['pre', 'chemin', 'nappe', 'terre'] as NatureDuSol[]).map((sol) => Array.from({ length: 900 }, (_, k) => touffeAu(sol, { x: k % 30, z: Math.floor(k / 30), bordM: 0.2, murM, sort: (k * 0.618) % 1, usure: 0.1 })).filter(Boolean).length);
    expect(touffes(0)).toEqual([0, 0, 0, 0]);
    expect(touffes(0.1)).toEqual([0, 0, 0, 0]);
    expect(Math.min(...touffes(12))).toBeGreaterThan(0);
  });
});
