import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DECORS, PORTEES_M, suivreLaPortee, suivreLesDecors } from './portee';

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

describe('suivreLesDecors', () => {
  /** Trois décors d'un mètre de rayon, à 0, 20 et 1 000 m, dans un monde décalé de 100 m. */
  function decors(abrite: boolean) {
    const parent = new Group(), maillage = new InstancedMesh(new BoxGeometry(2, 0, 0), new MeshBasicMaterial(), 3);
    parent.position.x = 100;
    parent.add(maillage);
    [0, 20, 1000].forEach((x, i) => maillage.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, 0)));
    const actualiser = suivreLesDecors([{ maillage, abrite }]);
    return (x: number, dedansM?: number) => {
      const change = actualiser(new Vector3(100 + x, 0, 0), dedansM);
      return [change, ...Array.from({ length: maillage.count }, (_, i) => maillage.instanceMatrix.array[16 * i + 12])];
    };
  }

  it('garde les instances que l’œil distingue, et les rend toutes à leur place', () => {
    const vus = decors(false);
    expect([vus(0), vus(1), vus(1000), vus(20 + DECORS.rayons), vus(0)]).toEqual([[true, 0, 20], [false, 0, 20], [true, 1000], [true], [true, 0, 20]]);
  });

  it('montre de près ce qui est sous un toit, et de haut ce qu’ouvre une coupe', () => {
    const vus = decors(true);
    expect([vus(DECORS.dedansM + 1), vus(DECORS.dedansM + 1, 60)]).toEqual([[true, 20], [true, 0, 20]]);
  });
});
