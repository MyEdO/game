import { describe, expect, it } from 'vitest';
import { champDuSol } from './champDuSol';
import { touffesAuPiedDesMurs } from './herbes';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const dans = (x: number, z: number) => x > 0 && x < 200 && z > 0 && z < 20;
/** Deux maisons mitoyennes au mur x = 100, sous une usure `usure`. */
const maisons = [rectangle(0, 0, 100, 20), rectangle(100, 0, 200, 20).reverse()];
const pousse = (usure: number, portes: { x: number; z: number; largeur: number }[] = []) =>
  touffesAuPiedDesMurs(maisons, champDuSol(maisons, [{ terrain: 'boue', usure, contour: rectangle(-20, -20, 220, 40) }], { ville: 'pave', cour: 'terre', campagne: 'herbe' }), portes);

describe('touffesAuPiedDesMurs', () => {
  it('pousse dehors, au pied des murs, quel que soit le sens du tracé, jamais dans un mur mitoyen', () => {
    const touffes = pousse(0);
    expect(touffes.filter(({ x, z }) => dans(x, z))).toEqual([]);
    for (const maison of [0, 1]) expect(touffes.filter((t) => t.z < 0 && Math.floor(t.x / 100) === maison).length).toBeGreaterThan(10);
  });

  it('pousse moins sur un sol usé', () => {
    expect(pousse(1).length).toBeLessThan(pousse(0).length / 2);
  });

  it('laisse un seuil libre', () => {
    const porte = { x: 50, z: 0, largeur: 40 };
    expect(pousse(0, [porte]).filter((t) => t.z < 0 && Math.abs(t.x - 50) < 20)).toEqual([]);
    expect(pousse(0).filter((t) => t.z < 0 && Math.abs(t.x - 50) < 20).length).toBeGreaterThan(5);
  });
});
