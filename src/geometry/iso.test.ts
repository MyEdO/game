import { describe, it, expect } from 'vitest';
import { depth, diamondPath, screenToTileF, TH, tileCenter, TW, type Dims } from './iso';

const ROTS = [0, 1, 2, 3] as const;
const cases = ({ w, h }: Dims) => Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) }));

describe('la projection et son inverse', () => {
  it('screenToTileF retrouve chaque centre de case, aux 4 crans', () => {
    for (const rot of ROTS) {
      const dims: Dims = { w: 6, h: 4, rot };
      for (const { x, y } of cases(dims)) {
        const { cx, cy } = tileCenter(x, y, dims);
        const f = screenToTileF(cx, cy, dims);
        expect([f.x, f.y]).toEqual([expect.closeTo(x, 5), expect.closeTo(y, 5)]);
      }
    }
  });

  it('un quart de losange vers la droite du centre donne vers l’arête E', () => {
    const dims: Dims = { w: 6, h: 4 };
    const { cx, cy } = tileCenter(2, 1, dims);
    const f = screenToTileF(cx + TW / 4, cy, dims);
    expect([f.x, f.y]).toEqual([expect.closeTo(2.25, 5), expect.closeTo(0.75, 5)]);
  });

  it('à chaque cran, la grille entière tient à droite du bord et un autre coin passe au sommet', () => {
    const sommets = ROTS.map((rot) => {
      const dims: Dims = { w: 6, h: 4, rot };
      const vues = cases(dims).map((c) => ({ ...c, ...tileCenter(c.x, c.y, dims) }));
      expect(Math.min(...vues.map((v) => v.cx - TW / 2)), `cran ${rot}`).toBe(0);
      const haut = vues.reduce((a, b) => (b.cy < a.cy ? b : a));
      return [haut.x, haut.y];
    });
    expect(sommets).toEqual([[0, 0], [5, 0], [5, 3], [0, 3]]);
  });

  it('le losange d’une case a ses quatre sommets à mi-largeur et à mi-hauteur du centre', () => {
    const dims: Dims = { w: 5, h: 5 };
    const { cx, cy } = tileCenter(2, 2, dims);
    expect(diamondPath(2, 2, dims)).toBe(`M${cx},${cy - TH / 2} L${cx + TW / 2},${cy} L${cx},${cy + TH / 2} L${cx - TW / 2},${cy} Z`);
  });
});

describe('la profondeur de tri', () => {
  it('suit la position écran (cy) aux 4 crans', () => {
    for (const rot of ROTS) {
      const dims: Dims = { w: 5, h: 5, rot };
      const cys = cases(dims).sort((a, b) => depth(a.x, a.y, dims) - depth(b.x, b.y, dims)).map((c) => tileCenter(c.x, c.y, dims).cy);
      expect(cys).toEqual([...cys].sort((a, b) => a - b));
    }
  });

  it('l’étage départage deux cases à la même place, et cède à une case plus avant', () => {
    const dims: Dims = { w: 5, h: 5 };
    expect(depth(1, 1, dims, 1)).toBeGreaterThan(depth(1, 1, dims, 0));
    expect(depth(1, 0, dims, 0), 'huit étages').toBeGreaterThan(depth(0, 0, dims, 8));
  });
});
