import { describe, it, expect } from 'vitest';
import { freeJumpTiles, maxJumpTiles, jumpNeedsTest } from './movement';

/** Saut (LDB 15 l.76) : saut libre `M/3` m, saut tenté `M/3 + 2` m (`maison`), en portée stricte à l'échelle. */
describe('règles de saut', () => {
  it('saut libre à 2 m par case : M/3 m en cases entières', () => {
    expect(freeJumpTiles(4, 2)).toBe(0); // 1,33 m
    expect(freeJumpTiles(6, 2)).toBe(1); // 2 m
    expect(freeJumpTiles(12, 2)).toBe(2); // 4 m
    expect(freeJumpTiles(0, 2)).toBe(0);
  });

  it('saut tenté à 2 m par case : M/3 + 2 m', () => {
    expect(maxJumpTiles(4, 2)).toBe(1); // 3,33 m
    expect(maxJumpTiles(6, 2)).toBe(2); // 4 m
  });

  it('à 10 m par case, aucun saut ne franchit une case', () => {
    expect(freeJumpTiles(12, 10)).toBe(0); // 4 m
    expect(maxJumpTiles(12, 10)).toBe(0); // 6 m
  });

  it('un saut exige un Test ssi sa distance dépasse le saut libre', () => {
    expect(jumpNeedsTest(4, 1, 2)).toBe(true);
    expect(jumpNeedsTest(6, 1, 2)).toBe(false);
    expect(jumpNeedsTest(6, 2, 2)).toBe(true);
  });
});
