import { describe, expect, it } from 'vitest';
import { partDuCielA, suivreLEncaissement, type Ecran } from './encaissement';

const pave = (x0: number, x1: number, hautM: number): Ecran => ({ contour: [{ x: x0, z: -40 }, { x: x1, z: -40 }, { x: x1, z: 40 }, { x: x0, z: 40 }], hautM });

describe('la part de ciel d’un œil entre des murs', () => {
  it('est entière en plein champ, et d’autant plus mince que la rue est étroite et ses maisons hautes', () => {
    const rue = (large: number, hautM: number) => partDuCielA([pave(-large / 2 - 8, -large / 2, hautM), pave(large / 2, large / 2 + 8, hautM)], 0, 0, 1.7);
    expect(partDuCielA([], 0, 0, 1.7)).toBe(1);
    expect(rue(3, 12)).toBeLessThan(rue(12, 12));
    expect(rue(3, 12)).toBeLessThan(rue(3, 4));
    expect(rue(3, 12)).toBeLessThan(0.55);
    expect(rue(3, 12)).toBeGreaterThan(0.3);
    expect(rue(50, 6)).toBeGreaterThan(0.95);
  });

  it('est entière au-dessus des toits, et suit l’œil qui marche', () => {
    const maisons = [pave(-10, -1.5, 9), pave(1.5, 10, 9)], suivre = suivreLEncaissement(maisons);
    expect(partDuCielA(maisons, 0, 0, 20)).toBe(1);
    expect(suivre(0, 0, 1.7)).toBe(partDuCielA(maisons, 0, 0, 1.7));
    expect(suivre(0, 0, 20)).toBe(1);
  });
});
