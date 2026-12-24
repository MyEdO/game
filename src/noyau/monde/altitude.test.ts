import { describe, expect, it } from 'vitest';
import { altitudeDeLaScene } from './altitude';
import type { PorteDuBati } from './bati/portesDuBati';
import type { Emprise, Scene } from './scene';

const carre = (x0: number, y0: number, cote: number) => [{ x: x0, y: y0 }, { x: x0 + cote, y: y0 }, { x: x0 + cote, y: y0 + cote }, { x: x0, y: y0 + cote }];
/** Une butte de 10 m : son pied, puis son sommet plat, 30 m plus haut sur la pente. */
const BUTTE = [{ id: 'pied', altitudeM: 0, contour: carre(0, 0, 100) }, { id: 'sommet', altitudeM: 10, contour: carre(30, 30, 40) }];
const emprise = (id: string, contour: Emprise['contour'], batisseur?: object) => ({ id, contour, ...(batisseur && { batisseur }) }) as Emprise;
const porte = (id: string, x: number, z: number, reste: Partial<PorteDuBati> = {}): PorteDuBati =>
  ({ id: `${id}-porte`, emprise: id, cote: 0, x, z, nx: 0, nz: -1, largeur: 1, hauteur: 2, ...reste });
const lever = (emprises: Emprise[], portes: PorteDuBati[] = [], batiments?: Scene['batiments']) =>
  altitudeDeLaScene({ courbesDeNiveau: BUTTE, emprises, batiments, metresPerTile: 1 } as Scene, portes)!;

describe('altitudeDeLaScene', () => {
  it('n’a rien à dire d’une scène sans courbe', () => {
    expect(altitudeDeLaScene({ emprises: [emprise('m', carre(0, 0, 8))], metresPerTile: 1 } as Scene, [])).toBeUndefined();
  });

  it('monte d’une courbe à celle qu’elle contient, à la proportion des distances, et reste à zéro dehors', () => {
    const { a } = lever([]);
    expect([[-5, 50], [15, 50], [22.5, 50], [50, 50]].map(([x, z]) => a(x, z))).toEqual([0, 5, 7.5, 10].map((h) => expect.closeTo(h, 5)));
  });

  it('tient une maison au niveau de la rue devant ses portes ; sans porte, à la moyenne de ses angles', () => {
    const contour = carre(6, 46, 12);
    expect(lever([emprise('m', contour)]).deLEmprise('m')).toBeCloseTo(4);
    const { a, deLEmprise } = lever([emprise('m', contour)], [porte('m', 6, 52, { nx: -1, nz: 0 })]);
    expect(deLEmprise('m')).toBeCloseTo(2);
    expect([a(7, 50), a(17, 50)], 'le même plancher d’un mur à l’autre').toEqual([deLEmprise('m'), deLEmprise('m')]);
  });

  it('donne un seul niveau aux maisons d’un bâtiment et à celles qu’une porte joint', () => {
    const deux = [emprise('bas', carre(3, 46, 6)), emprise('haut', carre(9, 46, 6))], rue = porte('bas', 3, 49, { nx: -1, nz: 0 });
    for (const { deLEmprise } of [
      lever(deux, [rue], [{ id: 'logis', emprises: ['bas', 'haut'] }] as Scene['batiments']),
      lever(deux, [rue, porte('bas', 9, 49, { voisine: { emprise: 'haut', cote: 3 } })]),
    ]) expect([deLEmprise('bas'), deLEmprise('haut')]).toEqual([expect.closeTo(1), expect.closeTo(1)]);
  });

  it('raccorde la rue à chaque seuil, et la rend au terrain plus loin', () => {
    const { rue, deLEmprise } = lever([emprise('m', carre(6, 46, 12))], [porte('m', 6, 47, { nx: -1, nz: 0 }), porte('m', 18, 57, { nx: 1, nz: 0 })]);
    expect(deLEmprise('m'), 'la moyenne des deux rues').toBeCloseTo(4);
    expect([rue(5.5, 47), rue(18.5, 57)]).toEqual([expect.closeTo(4), expect.closeTo(4)]);
    expect(rue(24, 57), 'hors de portée').toBeCloseTo(8);
  });

  it('laisse une clôture suivre le terrain', () => {
    const { deLEmprise, a } = lever([emprise('mur', carre(6, 46, 12), { type: 'cloture' })]);
    expect(deLEmprise('mur')).toBeUndefined();
    expect([a(6, 52), a(18, 52)]).toEqual([expect.closeTo(2), expect.closeTo(6)]);
  });

  it('tient ce qui est en l’air au niveau de la maison la plus proche, et non à la rue', () => {
    const { a, deLEmprise } = lever([emprise('m', carre(6, 46, 12))]);
    expect(a(18.5, 52, 6)).toBeCloseTo(deLEmprise('m')!);
    expect(a(18.5, 52)).toBeCloseTo(18.5 / 3);
  });
});
