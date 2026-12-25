import { describe, expect, it } from 'vitest';
import { boucheLaVitre } from './vitres';

const vitre = { a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, bas: 1, haut: 2.4 };
const corps = (x0: number, y0: number, x1: number, y1: number, bas = 0, haut = 2) =>
  ({ contour: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], bas, haut });

describe('boucheLaVitre', () => {
  it('dit ce qui se dresse devant la vitre, des deux côtés de son mur', () => {
    expect([corps(0.2, 0.2, 0.8, 0.7), corps(0.2, -0.7, 0.8, -0.2), corps(-2, 0.1, 3, 0.6)].map((c) => boucheLaVitre(vitre, c))).toEqual([true, true, true]);
  });
  it('laisse ce qui est à côté, au large, sous l’appui ou au-dessus', () => {
    expect([corps(1.05, 0.1, 2, 0.6), corps(0.2, 0.6, 0.8, 1), corps(0, 0.1, 1, 0.5, 0, 1.2), corps(0, 0.1, 1, 0.5, 2.3, 3)].map((c) => boucheLaVitre(vitre, c))).toEqual([false, false, false, false]);
  });
});
