import { describe, expect, it } from 'vitest';
import type { Scene } from '../scene';
import { altitudeDeLaScene } from '../altitude';
import { lotsDuTerrain } from './ouvragesDeTerre';

const ORIGINE = { x: 0, z: 0 };
const TERRASSES = [{ id: 'bas', altitudeM: 0, contour: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }] }, { id: 'haut', altitudeM: 3, contour: [{ x: 20, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 20 }, { x: 20, y: 20 }] }];
/** Un escalier de 6 m, large de 4, du bas de la terrasse à son bord ; `tour` décale son premier point, `envers` le sens de son tracé. */
const escalier = (envers: boolean, tour: 0 | 2) => {
  const c = [{ x: 14, y: 12 }, { x: 14, y: 8 }, { x: 20, y: 8 }, { x: 20, y: 12 }], trace = envers ? [c[1], c[0], c[3], c[2]] : c;
  return [...trace.slice(tour), ...trace.slice(0, tour)];
};
/** Les faces du terrain : la matière, les trois sommets, et la normale de chacun d'eux que donne leur tour. */
function faces(contour?: ReturnType<typeof escalier>) {
  const altitude = altitudeDeLaScene({ terrasses: TERRASSES, ...(contour && { montees: [{ id: 'm', marches: true, contour }] }), metresPerTile: 1 } as unknown as Scene, [])!;
  return lotsDuTerrain(altitude, ORIGINE).flatMap(({ mat, positions, indices }) => Array.from({ length: indices.length / 3 }, (_, t) => {
    const s = [0, 1, 2].map((k) => [...positions.subarray(3 * indices[3 * t + k], 3 * indices[3 * t + k] + 3)]), [a, b, c] = s;
    const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    return { mat, s, n: n.map((x) => x / l), aire: l / 2 };
  }));
}

describe('lotsDuTerrain', () => {
  it('dresse le mur d’une terrasse de son pied enfoui à son niveau, face au bas, sous un couronnement', () => {
    const mur = faces().filter((f) => f.mat === 'fieldstone' && f.s.every(([x]) => Math.abs(x - 20) < 1e-4));
    expect(mur.length).toBeGreaterThan(0);
    for (const { n } of mur) expect(n[0]).toBeCloseTo(-1, 5);
    const ys = mur.flatMap((f) => f.s.map((p) => p[1]));
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(Math.max(...ys)).toBeCloseTo(3, 5);
    expect(Math.max(...faces().flatMap((f) => f.s.map((p) => p[1])))).toBeGreaterThan(3);
  });

  it.each([[false, 0], [false, 2], [true, 0], [true, 2]] as const)('monte un escalier du bas au haut, ses marches vers le ciel et vers qui monte (envers %s, premier point %i)', (envers, tour) => {
    const dans = faces(escalier(envers, tour)).filter((f) => f.mat === 'stone' && f.s.every(([x, , z]) => x > 13.99 && x < 20.01 && z > 7.99 && z < 12.01) && f.s.some(([, , z]) => z < 8.01) === f.s.some(([, , z]) => z < 8.01));
    const plats = dans.filter((f) => f.n[1] > 0.99 && f.s.some(([, , z]) => Math.abs(z - 8) < 1e-4) || f.n[1] > 0.99 && f.s.some(([, , z]) => Math.abs(z - 12) < 1e-4));
    const niveaux = [...new Set(plats.map((f) => f.s[0][1].toFixed(3)))].map(Number).sort((a, b) => a - b);
    expect(niveaux.length).toBeGreaterThanOrEqual(18);
    expect(niveaux[niveaux.length - 1]).toBeCloseTo(3, 3);
    const contremarches = dans.filter((f) => Math.abs(f.n[0]) > 0.99 && f.s.some(([, , z]) => Math.abs(z - 8) < 1e-4) && f.s.some(([, , z]) => Math.abs(z - 12) < 1e-4));
    expect(contremarches.length).toBeGreaterThanOrEqual(36);
    expect(contremarches.every((f) => f.n[0] < 0)).toBe(true);
  });
});
