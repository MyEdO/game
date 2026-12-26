import { describe, expect, it } from 'vitest';
import { planteAu } from './prairie';

/** Les plantes d'un pré carré de 60 m, un point par mètre, à `murM` du mur le plus proche. */
const pre = (murM: number) => Array.from({ length: 3600 }, (_, k) => planteAu(k % 60, Math.floor(k / 60), 3, murM, (k * 0.618) % 1));

describe('planteAu', () => {
  it('garnit un pré d’herbes et de fleurs, et ne laisse qu’un gazon foulé au pied des murs', () => {
    expect(pre(20).every((t) => t !== null)).toBe(true);
    expect(new Set(pre(20).map((t) => t!.plante)).size).toBeGreaterThan(4);
    const foule = pre(3);
    expect(new Set(foule.map((t) => t?.plante))).toEqual(new Set(['gazon', undefined]));
  });
});
