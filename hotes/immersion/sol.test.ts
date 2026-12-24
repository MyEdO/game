import { describe, expect, it } from 'vitest';
import { solDeLaVille } from './sol';

const ETENDUE = { x0: -100, z0: -100, x1: 100, z1: 100 };
function aire(g: ReturnType<typeof solDeLaVille>) {
  const p = g.getAttribute('position');
  let somme = 0;
  for (let i = 0; i < p.count; i += 3) somme += ((p.getZ(i + 1) - p.getZ(i)) * (p.getX(i + 2) - p.getX(i)) - (p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i))) / 2;
  return somme;
}
/** Vrai si le sol porte en (`x`, `z`). */
function sousLePied(g: ReturnType<typeof solDeLaVille>, x: number, z: number) {
  const p = g.getAttribute('position');
  return Array.from({ length: p.count / 3 }, (_, t) => 3 * t).some((i) => [0, 1, 2].every((k) => {
    const a = i + k, b = i + (k + 1) % 3;
    return (p.getX(b) - p.getX(a)) * (z - p.getZ(a)) - (p.getZ(b) - p.getZ(a)) * (x - p.getX(a)) <= 0;
  }));
}

describe('solDeLaVille', () => {
  it('couvre toute l’étendue une seule fois, face au ciel', () => {
    expect(aire(solDeLaVille(ETENDUE))).toBeCloseTo(200 * 200, 0);
  });

  it('laisse ouvert le lit du fleuve', () => {
    const sol = solDeLaVille(ETENDUE, [{ x: -200, nord: -5, sud: 15 }, { x: 200, nord: -5, sud: 15 }]);
    expect([[-20, -10], [-20, 5], [-20, 20], [80, 5], [80, -50]].map(([x, z]) => sousLePied(sol, x, z))).toEqual([true, false, true, false, true]);
    expect(aire(sol)).toBeCloseTo(200 * 180, 0);
  });
});
