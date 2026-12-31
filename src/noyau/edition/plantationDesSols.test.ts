import { describe, expect, it } from 'vitest';
import { cat, enCases, maison, rectangle, rep } from '../../bati.testkit';
import { dansLeContour } from '../../geometry/contour';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import type { Scene } from '../monde/scene';
import { contourDuMeuble, poseDuMeuble } from './meublesDuTrace';
import { planterLeSol } from './plantationDesSols';

type Sol = NonNullable<Scene['sols']>[number];
const sol = (id: string, terrain: string, x0: number, y0: number, x1: number, y1: number): Sol => ({ id, terrain: { id: terrain as Sol['terrain']['id'] }, usure: 0, contour: enCases(rectangle(x0, y0, x1, y1)) });
/** Une pelouse où courent une allée d'ouest en est et une autre qui en part au sud. */
const pelouse = sol('pelouse', 'herbe', -0.5, 0, 40.5, 40), allee = sol('allee', 'route', 0, 10, 40, 13), branche = sol('branche', 'route', 18, 13, 22, 40);
const planter = (de: Sol, plantation: Partial<Parameters<typeof planterLeSol>[1]>, ville: { emprises?: ReturnType<typeof maison>[]; decors?: DecorPose[] } = {}) => {
  let n = 0;
  return planterLeSol(de, { prop: 'haie-de-buis', disposition: 'dehors', pasM: 2, ecartM: 0.3, ...plantation }, { emprises: [], decors: [], sols: [pelouse, allee, branche], ...ville }, rep, cat, () => `p-${++n}`);
};
const pieds = (decors: DecorPose[]) => decors.map((d) => poseDuMeuble(d, rep, cat));

describe('planterLeSol', () => {
  it('longe l’allée des deux côtés, sur la pelouse, et laisse libre celle qui en part', () => {
    const decors = planter(allee, {}), ici = pieds(decors);
    expect(ici.filter((p) => p.z < 10)).toHaveLength(20);
    expect(ici.filter((p) => p.z > 13).length).toBeGreaterThan(15);
    for (const p of decors.flatMap((d) => contourDuMeuble(d, rep, cat))) {
      expect(p.y > 9.75 && p.y < 13.25).toBe(false);
      expect(dansLeContour(p, [{ x: 18.05, y: 13 }, { x: 21.95, y: 13 }, { x: 21.95, y: 40 }, { x: 18.05, y: 40 }])).toBe(false);
    }
  });
  it('tourne vers l’allée ce qui se tient dehors, et vers le dedans ce qui borde un sol par l’intérieur', () => {
    const nord = pieds(planter(allee, { prop: 'banc-de-pierre', pasM: 10 })).filter((p) => p.z < 10);
    expect(nord.map(({ lacet }) => lacet)).toEqual([180, 180, 180, 180]);
    const dedans = pieds(planter(pelouse, { prop: 'banc-de-pierre', disposition: 'dedans', pasM: 10, ecartM: 1 }));
    expect(dedans.filter((p) => p.z < 3).map(({ lacet }) => lacet)).toEqual([180, 180, 180, 180]);
  });
  it('plante en rangs sur le sol choisi seulement, pas sur l’allée qui le couvre', () => {
    const rangs = pieds(planter(pelouse, { prop: 'pommier', disposition: 'rangs', pasM: 5, ecartM: 5 }));
    expect(rangs.length).toBeGreaterThan(30);
    expect(rangs.some(({ z }) => z > 9.9 && z < 13.1)).toBe(false);
  });
  it('laisse les maisons et leurs portes, et les décors déjà plantés', () => {
    const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
    const chez = maison('a', rectangle(4, 1, 12, 7.5), [porte]), devant = pieds(planter(allee, { ecartM: 0.6 }, { emprises: [chez] })).filter((p) => p.z < 10);
    expect(devant.length).toBeLessThan(20);
    expect(devant.some(({ x }) => Math.abs(x - 8) < 1.5)).toBe(false);
    const faits = planter(allee, {});
    expect(planter(allee, {}, { decors: faits })).toEqual([]);
  });
});
