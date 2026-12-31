import { describe, expect, it } from 'vitest';
import { atelierDeBati } from './atelier';
import { poserMascaron } from './mascaron';

describe('le mascaron d’un ancêtre', () => {
  const pose = { type: 'mascaron', cote: 0, x: 1, y: 3, z: 0, w: 0.8, h: 1.2, couleur: '#8a8a8a', expression: 'ancetre' } as const;
  const points = () => { const a = atelierDeBati(); poserMascaron(a, pose); return a.pieces.flatMap((p) => p.faces).flatMap((f) => f.pts); };
  it('tient dans sa dalle et se partage en deux moitiés semblables', () => {
    const pts = points(), xs = pts.map(([x]) => x), ys = pts.map(([, y]) => y);
    expect([Math.min(...xs) >= 1 - 0.4 - 5e-3, Math.max(...xs) <= 1 + 0.4 + 5e-3, Math.min(...ys) >= 3 - 0.6 - 5e-3, Math.max(...ys) <= 3 + 0.6 + 5e-3]).toEqual([true, true, true, true]);
    const cles = new Set(pts.map(([x, y, z]) => `${(x - 1).toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`.replace('-0.0000', '0.0000')));
    for (const [x, y, z] of pts) expect(cles.has(`${(1 - x).toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`.replace('-0.0000', '0.0000'))).toBe(true);
  });
  it('avance son nez hors du mur, au-dessus d’une barbe', () => {
    const [, y] = points().reduce((p, q) => q[2] > p[2] ? q : p);
    expect(y).toBeGreaterThan(3 - 0.4);
    expect(y).toBeLessThan(3 + 0.3);
  });
});
