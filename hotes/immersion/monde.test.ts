import { Color, PlaneGeometry, SRGBColorSpace } from 'three';
import { describe, expect, it } from 'vitest';
import { geometrieDuMaillage, lotsDeLaGeometrie, ouvrirLeSol } from './monde';

/** Un triangle par surface ; la deuxième, `priseSeulement`, n'a que ses positions. */
const g = {
  positions: [0, 0, 0, 1, 0, 0, 0, 0, 1, 5, 5, 5, 6, 5, 5, 5, 5, 6, 2, 0, 0, 3, 0, 0, 2, 0, 1],
  normales: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1],
  couleurs: [0.5, 0.25, 1, 1, 0.5, 0.25, 1, 1, 0.5, 0.25, 1, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
  uv: [0, 0, 1, 0, 0, 1, 2, 0, 3, 0, 2, 1],
  surfaces: [
    { matiere: 'terrain--herbe', debut: 0, fin: 3 },
    { matiere: 'prop--tonneau', debut: 3, fin: 6, priseSeulement: true as const },
    { matiere: 'structure--plain', debut: 6, fin: 9 },
  ],
};

describe('géométrie du monde en maillage', () => {
  it('un groupe par surface peinte, les attributs rangés sur elles seules', () => {
    const { geometrie, matieres } = geometrieDuMaillage(g);
    expect(matieres).toEqual(['terrain--herbe', 'structure--plain']);
    expect(geometrie.groups).toEqual([{ start: 0, count: 3, materialIndex: 0 }, { start: 3, count: 3, materialIndex: 1 }]);
    expect([...geometrie.getAttribute('position').array].slice(9, 12)).toEqual([2, 0, 0]);
    expect(geometrie.getAttribute('uv').getX(3)).toBe(2);
  });

  it('convertit les couleurs sRGB des sommets en linéaire', () => {
    const { geometrie } = geometrieDuMaillage(g);
    const attendue = new Color().setRGB(0.5, 0.25, 1, SRGBColorSpace);
    const couleurs = geometrie.getAttribute('color');
    expect(couleurs.getX(0)).toBeCloseTo(attendue.r);
    expect(couleurs.getY(0)).toBeCloseTo(attendue.g);
    expect(couleurs.getX(3)).toBeCloseTo(1);
    expect(couleurs.getY(3)).toBeCloseTo(0);
  });
});

it('fait un lot de chaque groupe d’une géométrie', () => {
  const { geometrie, matieres } = geometrieDuMaillage(g), [herbe, plein] = lotsDeLaGeometrie(geometrie, matieres);
  expect([herbe, plein].map(({ mat, positions, normales, indices }) => [mat, [...positions], Array.from(normales.subarray(0, 4)), [...indices]])).toEqual([
    ['terrain--herbe', [0, 0, 0, 1, 0, 0, 0, 0, 1], [0, 127, 0, 0], [0, 1, 2]],
    ['structure--plain', [2, 0, 0, 3, 0, 0, 2, 0, 1], [0, 0, 127, 0], [0, 1, 2]],
  ]);
  expect(Array.from(plein.couleurs.subarray(0, 3))).toEqual([65535, 0, 0]);
});

describe('sol ouvert au-dessus des caves', () => {
  const aire = (g: PlaneGeometry | ReturnType<typeof ouvrirLeSol>) => {
    const p = (g.index ? g.toNonIndexed() : g).getAttribute('position');
    let somme = 0;
    for (let i = 0; i < p.count; i += 3) somme += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i)) - (p.getZ(i + 1) - p.getZ(i)) * (p.getX(i + 2) - p.getX(i))) / 2;
    return somme;
  };
  const trou = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }];

  it('perce le sol à la cote zéro, ses uv suivant la coupe', () => {
    const ouvert = ouvrirLeSol(new PlaneGeometry(10, 10).rotateX(-Math.PI / 2), [trou]);
    expect(aire(ouvert)).toBeCloseTo(98);
    const p = ouvert.getAttribute('position'), uv = ouvert.getAttribute('uv');
    for (let i = 0; i < p.count; i++) expect(uv.getX(i)).toBeCloseTo((p.getX(i) + 5) / 10);
  });

  it('laisse ce qui n’est pas à la cote zéro, et rend la géométrie telle quelle sans cave', () => {
    const plan = new PlaneGeometry(10, 10).rotateX(-Math.PI / 2).translate(0, 3, 0);
    expect(aire(ouvrirLeSol(plan, [trou]))).toBeCloseTo(100);
    expect(ouvrirLeSol(plan, [])).toBe(plan);
  });
});
