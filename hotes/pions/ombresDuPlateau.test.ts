import { describe, expect, it } from 'vitest';
import { ombresDuPlateau, type Masse } from './ombresDuPlateau';

const colonne = (x: number, y: number, hM: number): Masse => [0, hM].flatMap((h) => [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([dx, dy]) => [x + dx, y + dy, h] as const));
const point = (x: number, y: number): [number, number] => [x, y];
/** Les abscisses extrêmes d'un tracé. */
const etendue = (svg: string) => { const xs = [.../ d="([^"]*)"/.exec(svg)![1].matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((m) => Number(m[1])); return [Math.min(...xs), Math.max(...xs)]; };

describe('les ombres portées du plateau (`ombresDuPlateau`) (MyEdO/game#5217)', () => {
  it('couche l’ombre d’une masse à l’est, d’autant plus loin qu’elle est haute', () => {
    const [basse, haute] = [2, 8].map((h) => etendue(ombresDuPlateau([colonne(4, 4, h)], 2, 1).auSol(0, point)));
    expect(basse[0]).toBeCloseTo(3.5, 1);
    expect(haute[1]).toBeGreaterThan(basse[1]);
  });

  it('ne la pose que sur les cases plus basses que son sommet, et dans leurs bords', () => {
    const { surLaCase } = ombresDuPlateau([colonne(4, 4, 8)], 2, 1);
    const [g, d] = etendue(surLaCase(5, 4, 4, point));
    expect([g >= 4.5, d <= 5.5]).toEqual([true, true]);
    expect(surLaCase(5, 4, 8, point)).toBe('');
    expect(surLaCase(3, 4, 0, point)).toBe('');
  });

  it('pâlit dans l’obscurité', () => {
    const force = (palier: number) => Number(/opacity="([^"]*)"/.exec(ombresDuPlateau([colonne(0, 0, 4)], 2, palier).auSol(0, point))![1]);
    expect(force(0)).toBeLessThan(force(1));
  });
});
