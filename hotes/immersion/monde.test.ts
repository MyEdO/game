import { Color, SRGBColorSpace } from 'three';
import { describe, expect, it } from 'vitest';
import { geometrieDuMaillage } from './monde';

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
