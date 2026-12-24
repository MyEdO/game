import { describe, expect, it } from 'vitest';
import { solDeLaVille } from './sol';

const carre = (x: number, z: number) => [{ x, z }, { x: x + 20, z }, { x: x + 20, z: z + 20 }, { x, z: z + 20 }];
const ETENDUE = { x0: -100, z0: -100, x1: 100, z1: 100 };
/** L'aire (m²) de chaque groupe : l'herbe, puis les rues. */
function aires(g: ReturnType<typeof solDeLaVille>) {
  const p = g.getAttribute('position');
  return g.groups.map(({ start, count }) => {
    let somme = 0;
    for (let i = start; i < start + count; i += 3) somme += ((p.getZ(i + 1) - p.getZ(i)) * (p.getX(i + 2) - p.getX(i)) - (p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i))) / 2;
    return somme;
  });
}
/** Le groupe du sol en (`x`, `z`), ou `null` s'il est ouvert. */
function sousLePied(g: ReturnType<typeof solDeLaVille>, x: number, z: number) {
  const p = g.getAttribute('position');
  for (const { start, count, materialIndex } of g.groups) for (let i = start; i < start + count; i += 3) {
    const cotes = [0, 1, 2].map((k) => {
      const a = i + k, b = i + (k + 1) % 3;
      return (p.getX(b) - p.getX(a)) * (z - p.getZ(a)) - (p.getZ(b) - p.getZ(a)) * (x - p.getX(a));
    });
    if (cotes.every((c) => c <= 0)) return materialIndex;
  }
  return null;
}

describe('solDeLaVille', () => {
  it('couvre toute l’étendue une seule fois, face au ciel', () => {
    const [herbe, rues] = aires(solDeLaVille(ETENDUE, [carre(-30, -30), carre(10, 20)]));
    expect(rues).toBeGreaterThan(0);
    expect(herbe + rues).toBeCloseTo(200 * 200, 0);
  });

  it('pave entre les maisons et met l’herbe au-delà', () => {
    const sol = solDeLaVille(ETENDUE, [carre(-30, -30), carre(-30, 30)]);
    expect([[-20, 10], [-20, -35], [-20, 90], [80, 0]].map(([x, z]) => sousLePied(sol, x, z))).toEqual([1, 1, 0, 0]);
  });

  it('pave d’une maison à l’autre au plus court, sans remplir l’angle vide', () => {
    const sol = solDeLaVille(ETENDUE, [carre(-30, -30), carre(10, 20)]);
    expect([[0, 5], [-20, 35], [25, -35]].map(([x, z]) => sousLePied(sol, x, z))).toEqual([1, 0, 0]);
  });

  it('laisse ouvert le lit du fleuve, et pave les deux rives', () => {
    const lit = [{ x: -200, nord: -5, sud: 15 }, { x: 200, nord: -5, sud: 15 }];
    const sol = solDeLaVille(ETENDUE, [carre(-30, -40), carre(-30, 30)], lit);
    expect([[-20, -10], [-20, 5], [-20, 20], [80, 5], [80, -50]].map(([x, z]) => sousLePied(sol, x, z))).toEqual([1, null, 1, null, 0]);
    expect(aires(sol).reduce((a, b) => a + b)).toBeCloseTo(200 * 180, 0);
  });

  it('sans maison, n’a que de l’herbe', () => {
    expect(aires(solDeLaVille(ETENDUE, []))[1]).toBe(0);
  });
});
