import { describe, expect, it } from 'vitest';
import { APPUI_DE_GALERIE_M } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import type { Emprise3 } from './angles';
import { JOUR_DE_GALERIE, type PieceDeBati } from './atelier';
import { boucheLaVitre, releverLesVitres } from './vitres';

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

describe('releverLesVitres', () => {
  it('relève le jour d’une galerie au-dessus de son garde-corps, et la vitre entière', () => {
    const plan = { anneau: [[0, 0], [4, 0], [4, 4], [0, 4]], sens: 1 } as unknown as Emprise3;
    const releve = (mat: string) => releverLesVitres([{ emprise: 'm', cote: 0, faces: [{ mat, pts: [[1, 3, 0], [3, 3, 0], [3, 5, 0], [1, 5, 0]], uv: [], lin: [1, 1, 1] }] } as unknown as PieceDeBati], new Map([['m', plan]])).get('m')!.map(({ bas, haut }) => [bas, haut]);
    expect(releve(JOUR_DE_GALERIE)).toEqual([[3 + APPUI_DE_GALERIE_M, 5]]);
    expect(releve('lattice')).toEqual([[3, 5]]);
      });
});
