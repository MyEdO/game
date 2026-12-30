// Le toit creusé d'une maison au contact de ce qu'il porte.
import { describe, expect, it } from 'vitest';
import { batir, m, maison, rectangle, type Maison } from '../../../bati.testkit';

const logis = (tourelles: Maison['tourelles']) => {
  const e = maison('logis', rectangle(10, 10, 20, 18));
  return batir(30, [{ ...e, batisseur: { ...e.batisseur as Maison, rise: 5, rives: 'coyau', tourelles } }]);
};
/** Les triangles d'une matière, chacun par ses trois points. */
const facesDe = ({ lots }: ReturnType<typeof batir>, mat: string) => lots.filter((l) => l.mat === mat)
  .flatMap(({ positions, indices }) => Array.from({ length: indices.length / 3 }, (_, i) => [0, 1, 2].map((k) => [...positions.slice(3 * indices[3 * i + k], 3 * indices[3 * i + k] + 3)])));

describe('la silhouette d’une maison', () => {
  it('assoit une tourelle dans le toit creusé qui la porte, sans le soulever autour d’elle', () => {
    const toits = [[], [{ x: 15 / m, y: 14 / m, radiusM: 1.6, futM: 6, flecheM: 5 }]].map((tourelles) => facesDe(logis(tourelles), 'roof'));
    const hauteur = (faces: number[][][], x: number, z: number) => Math.max(...faces.flatMap(([a, b, c]) => {
      const aire = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
      const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / aire, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / aire;
      return Math.abs(aire) > 1e-9 && u >= 0 && v >= 0 && u + v <= 1 ? [a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])] : [];
    }).filter((y) => y < 6.72 + 5.4));
    const ecarts = Array.from({ length: 48 }, (_, i) => (i + 0.5) * Math.PI / 24).map((angle) => {
      const [nu, coiffe] = toits.map((faces) => hauteur(faces, 15 + 1.8 * Math.cos(angle), 14 + 1.8 * Math.sin(angle)));
      return Math.abs(coiffe - nu);
    });
    expect(Math.max(...ecarts)).toBeLessThan(0.1);
  });
});
