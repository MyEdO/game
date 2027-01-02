// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { boiteDe, lignesDe, matriceDe, parLaMatrice, segmentsDe, simplifies, transformes, IDENTITE } from './trace';

describe('les tracés lus en points', () => {
  it('redessinent une courbe en traits droits, en moins de points, à l’écart donné près', () => {
    const rond = transformes(segmentsDe('M-10,0a10,10 0 1 1 20,0a10,10 0 1 1 -20,0Z'), IDENTITE), droits = simplifies(rond, 0.05), points = droits.filter(([l]) => l !== 'Z').map(([, x, y]) => [x, y] as const);
    expect(droits[droits.length - 1]).toEqual(['Z']);
    expect(points.length).toBeLessThan(lignesDe(rond)[0].points.length);
    expect(points.every(([x, y]) => Math.abs(Math.hypot(x, y) - 10) < 0.05)).toBe(true);
    boiteDe(points).forEach((v, i) => expect(v).toBeCloseTo([-10, -10, 20, 20][i], 0));
  });

  it('suivent un attribut `transform` dans l’ordre où il s’écrit', () => {
    const [x, y] = parLaMatrice(matriceDe('translate(10,5) rotate(90) scale(2) skewX(45)'), 1, 1);
    expect([x, y].map((v) => +v.toFixed(6))).toEqual([8, 9]);
  });
});
