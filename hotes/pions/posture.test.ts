import { describe, expect, it } from 'vitest';
import { deTroisQuarts } from './posture';

const trace = (d: string) => `<path d="${d}"/>`;

describe('un tracé passé en trois quarts', () => {
  it('rend une courbe abrégée comme la courbe entière qu’elle abrège', () => {
    expect(deTroisQuarts(trace('M0,0Q4,6 8,0T16,0t8,0'))).toBe(deTroisQuarts(trace('M0,0Q4,6 8,0Q12,-6 16,0Q20,6 24,0')));
    expect(deTroisQuarts(trace('M0,0C1,4 6,5 8,0S15,-5 16,0s7,5 8,0'))).toBe(deTroisQuarts(trace('M0,0C1,4 6,5 8,0C10,-5 15,-5 16,0C17,5 23,5 24,0')));
  });

  it('part du point courant quand rien de la même courbe ne précède', () => {
    expect(deTroisQuarts(trace('M2,1T8,3'))).toBe(deTroisQuarts(trace('M2,1Q2,1 8,3')));
    expect(deTroisQuarts(trace('M0,0Q4,6 8,0S15,-5 16,0'))).toBe(deTroisQuarts(trace('M0,0Q4,6 8,0C8,0 15,-5 16,0')));
  });
});
