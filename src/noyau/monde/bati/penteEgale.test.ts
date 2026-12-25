import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import type { Emprise } from '../scene';
import { creerEmprise, toitAPenteEgale } from './tracerEmprise';

const cat = catalogueDuProcessus();
const rep = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 };
const enCases = (points: number[][]) => points.map(([x, y]) => ({ x: x / 2, y: y / 2 }));

function maison(points: number[][]): Emprise {
  return creerEmprise('m', enCases(points), rep, { style: { id: 'maison' }, batisseur: {
    type: 'maisonMarchande', genre: 'villas', floors: 2, story: 3.2, h: 6.72, rise: 3, couleurDuToit: '#41444b', enduit: '#afa08a', pierre: '#999183', style: 0, cheminee: false, sansFenetres: true,
  } });
}
const refus = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e)).error?.issues.map((i) => i.message) ?? [];

describe('le toit à pente égale', () => {
  const pentes = (e: Emprise) => {
    if (e.batisseur?.type !== 'maisonMarchande') throw new Error('une maison');
    return e.batisseur.toit!.pans.map(({ sommets: [a, b, ...reste] }) => {
      const l = Math.hypot(b.u - a.u, b.v - a.v), haut = reste.find((p) => p.t > 0)!;
      return haut.t / (Math.abs((b.u - a.u) * (haut.v - a.v) - (b.v - a.v) * (haut.u - a.u)) / l);
    });
  };
  const EN_T = [[0, 0], [20, 0], [20, 10], [11, 10], [11, 16], [9, 16], [9, 10], [0, 10]];

  it.each(['pignon', 'croupes'] as const)('donne la même pente au corps et à son avancée étroite, en %s', (forme) => {
    const p = pentes(toitAPenteEgale(maison(EN_T), rep, forme));
    for (const pente of p) expect(pente).toBeCloseTo(0.2, 9);
    expect(p).toHaveLength(forme === 'croupes' ? 8 : 5);
  });

  it('couvre un carré, un contour en U et un contour biais', () => {
    for (const c of [[[0, 0], [8, 0], [8, 8], [0, 8]], [[0, 0], [20, 0], [20, 15], [14, 15], [14, 6], [6, 6], [6, 15], [0, 15]], [[0, 0], [14, 1], [17, 9], [8, 7], [5, 13], [-2, 9]]])
      expect(refus(toitAPenteEgale(maison(c), rep, 'croupes')), JSON.stringify(c)).toEqual([]);
  });
});
