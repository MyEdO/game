import { BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PORTEES_M, suivreLaPortee } from './portee';

describe('suivreLaPortee', () => {
  /** Deux maillages au même lieu, à `x` mètres dans un monde décalé de 100 m, et le compte de leurs départs. */
  function monde() {
    const parent = new Group(), departs = { pres: 0, dedans: 0 };
    parent.position.x = 100;
    const maillages = (['pres', 'dedans'] as const).map((portee) => {
      const maillage = new Mesh(new BoxGeometry(2, 2, 2));
      maillage.geometry.computeBoundingSphere();
      maillage.geometry.addEventListener('dispose', () => { departs[portee]++; });
      parent.add(maillage);
      return { maillage, portee };
    });
    const actualiser = suivreLaPortee(maillages);
    return { departs, vus: (x: number, dedansM?: number) => { const change = actualiser(new Vector3(x, 0, 0), dedansM); return [change, ...maillages.map((m) => m.maillage.visible)]; } };
  }

  it('montre un détail de près, un dedans de ses abords, et ne dit un changement qu’à leur seuil', () => {
    const { vus } = monde();
    expect([vus(100), vus(100 + PORTEES_M.dedans), vus(105 + PORTEES_M.dedans), vus(105 + PORTEES_M.pres), vus(110 + PORTEES_M.pres)])
      .toEqual([[true, true, true], [false, true, true], [true, true, false], [true, false, false], [false, false, false]]);
  });

  it('montre d’en haut les dedans qu’une coupe ouvre', () => {
    const { vus } = monde();
    expect([vus(145), vus(145, 60)]).toEqual([[true, true, false], [true, true, true]]);
  });

  it('rend à la carte graphique la place d’un maillage qui s’éloigne, une fois par passage', () => {
    const { departs, vus } = monde();
    for (const x of [300, 100, 105 + PORTEES_M.dedans]) vus(x);
    expect(departs).toEqual({ pres: 0, dedans: 0 });
    for (const x of [300, 310, 100, 300]) vus(x);
    expect(departs).toEqual({ pres: 2, dedans: 2 });
  });
});
