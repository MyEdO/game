import { Sphere, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PORTEES_M, suivreLaPortee } from './portee';

describe('suivreLaPortee', () => {
  /** Un détail et un dedans au même lieu, de deux mètres de côté. */
  function monde() {
    const lots = (['pres', 'dedans'] as const).map((portee) => ({ lot: { sphere: new Sphere(new Vector3(100, 0, 0), Math.sqrt(3)), montre: false }, portee })), actualiser = suivreLaPortee(lots, PORTEES_M);
    return (x: number, dedansM?: number) => { const change = actualiser(new Vector3(x, 0, 0), dedansM); return [change, ...lots.map(({ lot }) => lot.montre)]; };
  }

  it('montre un détail de près, un dedans de ses abords, et ne dit un changement qu’à leur seuil', () => {
    const vus = monde();
    expect([vus(100), vus(100 + PORTEES_M.dedans), vus(105 + PORTEES_M.dedans), vus(105 + PORTEES_M.pres), vus(110 + PORTEES_M.pres)])
      .toEqual([[true, true, true], [false, true, true], [true, true, false], [true, false, false], [false, false, false]]);
  });

  it('montre d’en haut les dedans qu’une coupe ouvre', () => {
    const vus = monde();
    expect([vus(145), vus(145, 60)]).toEqual([[true, true, false], [true, true, true]]);
  });
});
