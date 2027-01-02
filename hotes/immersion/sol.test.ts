import { Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { solDeCampagne, solDeLaVille } from './sol';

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
  it('porte un arbre au-delà des murs et le paysage jusqu’aux angles du panorama', () => {
    const sol = solDeCampagne(ETENDUE);
    expect(sousLePied(sol, 75, -140)).toBe(true);
    for (const x of [-5230, 0, 5230]) for (const z of [-5230, 5230]) expect(sousLePied(sol, x, z)).toBe(true);
    expect(sousLePied(sol, 0, 0)).toBe(false);
    expect(sousLePied(sol, -100, 5)).toBe(true);
    sol.computeBoundingBox();
    const { min, max } = sol.boundingBox!;
    expect(aire(sol)).toBeCloseTo((max.x - min.x) * (max.z - min.z) - 200 * 200, 0);
  });

  it('couvre toute l’étendue une seule fois, face au ciel', () => {
    expect(aire(solDeLaVille(ETENDUE))).toBeCloseTo(200 * 200, 0);
  });

  it.each([44, 41])('ferme les colonnes au-delà des deux extrémités du lit à ±%i m', (fin) => {
    const sol = solDeLaVille(ETENDUE, [{ x: -fin, nord: -5, sud: 15 }, { x: fin, nord: -5, sud: 15 }]);
    const terrain = new Mesh(sol), p = sol.getAttribute('position');
    const impacts = (x: number, z: number) => new Raycaster(new Vector3(x, 10, z), new Vector3(0, -1, 0)).intersectObject(terrain).length;
    for (const sens of [-1, 1]) {
      for (const z of [-20, 7, 37]) expect(impacts(sens * (fin + 1), z)).toBe(1);
      expect(impacts(sens * (fin - 1), 7)).toBe(0);
      for (const z of [-20, 37]) expect(impacts(sens * (fin - 1), z)).toBe(1);
    }
    expect(aire(sol)).toBeCloseTo(200 * 200 - 2 * fin * 20, 0);
    for (let i = 0; i < p.count; i += 3) expect(p.getX(i + 2)).toBeGreaterThan(p.getX(i));
  });

  it('laisse ouvert le lit du fleuve', () => {
    const sol = solDeLaVille(ETENDUE, [{ x: -200, nord: -5, sud: 15 }, { x: 200, nord: -5, sud: 15 }]);
    expect([[-20, -10], [-20, 5], [-20, 20], [80, 5], [80, -50]].map(([x, z]) => sousLePied(sol, x, z))).toEqual([true, false, true, false, true]);
    expect(aire(sol)).toBeCloseTo(200 * 180, 0);
  });
});
