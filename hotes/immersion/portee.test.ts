import { BoxGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DECORS, parVoisinage, PORTEES_M, suivreLaPortee, suivreLesDecors, VOISINAGE } from './portee';

describe('suivreLaPortee', () => {
  /** Deux maillages au même lieu, dans un monde décalé de 100 m. */
  function monde() {
    const parent = new Group();
    parent.position.x = 100;
    const maillages = (['pres', 'dedans'] as const).map((portee) => {
      const maillage = new Mesh(new BoxGeometry(2, 2, 2));
      maillage.geometry.computeBoundingSphere();
      parent.add(maillage);
      return { maillage, portee };
    });
    const actualiser = suivreLaPortee(maillages);
    return (x: number, dedansM?: number) => { const change = actualiser(new Vector3(x, 0, 0), dedansM); return [change, ...maillages.map((m) => m.maillage.visible)]; };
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

describe('suivreLesDecors', () => {
  const DE_LOIN_M = 300;
  /** Trois décors vus à moins de `DE_LOIN_M`, à 0, 20 et 1 000 m, dans un monde décalé de 100 m. */
  function decors(abrite: boolean) {
    const parent = new Group(), maillage = new InstancedMesh(new BoxGeometry(2, 0, 0), new MeshBasicMaterial(), 3);
    parent.position.x = 100;
    parent.add(maillage);
    [0, 20, 1000].forEach((x, i) => maillage.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, 0)));
    const actualiser = suivreLesDecors([{ abrite, dessins: [{ dessin: maillage, deM: 0, aM: DE_LOIN_M }] }]);
    return (x: number, dedansM?: number) => {
      const change = actualiser(new Vector3(100 + x, 0, 0), dedansM);
      return [change, ...Array.from({ length: maillage.count }, (_, i) => maillage.instanceMatrix.array[16 * i + 12])];
    };
  }

  it('garde les instances que l’œil distingue, et les rend toutes à leur place', () => {
    const vus = decors(false);
    expect([vus(0), vus(1), vus(1000), vus(20 + DE_LOIN_M), vus(0)]).toEqual([[true, 0, 20], [false, 0, 20], [true, 1000], [true], [true, 0, 20]]);
  });

  it('montre de près ce qui est sous un toit, et de haut ce qu’ouvre une coupe', () => {
    const vus = decors(true);
    expect([vus(DECORS.dedansM + 1), vus(DECORS.dedansM + 1, 60)]).toEqual([[true, 20], [true, 0, 20]]);
  });

  it('dessine au loin l’ébauche d’un modèle, et le modèle de près, chaque instance une fois', () => {
    const parent = new Group(), [maillage, ebauche] = [0, 1].map(() => new InstancedMesh(new BoxGeometry(2, 0, 0), new MeshBasicMaterial(), 2));
    parent.add(maillage, ebauche);
    const [finM, loin] = [14, 19];
    for (const m of [maillage, ebauche]) [0, loin].forEach((x, i) => m.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, 0)));
    const actualiser = suivreLesDecors([{ abrite: false, dessins: [{ dessin: maillage, deM: 0, aM: finM }, { dessin: ebauche, deM: finM, aM: 300 }] }]);
    const vus = (x: number) => { actualiser(new Vector3(x, 0, 0)); return [maillage, ebauche].map((m) => Array.from({ length: m.count }, (_, i) => m.instanceMatrix.array[16 * i + 12])); };
    expect([vus(0), vus(loin), vus(loin / 2)]).toEqual([[[0], [loin]], [[loin], [0]], [[0, loin], []]]);
  });
});

describe('parVoisinage', () => {
  const poser = (facettes: number, abrite = false) => {
    const maillage = new InstancedMesh(new IcosahedronGeometry(1, facettes), new MeshBasicMaterial(), 3);
    [0, 5, 4 * VOISINAGE.coteM].forEach((x, i) => maillage.setMatrixAt(i, new Matrix4().makeTranslation(x + 1, 0, 1)));
    return parVoisinage({ abrite, dessins: [{ dessin: maillage, deM: 0, aM: 300 }] }).map(({ dessins: [{ dessin }] }) => Array.from({ length: dessin.count }, (_, i) => dessin.instanceMatrix.array[16 * i + 12]));
  };

  it('partage par carré de ville un décor lourd à dessiner, et laisse entier celui qui pèse peu ou qui est sous un toit', () => {
    expect([poser(40), poser(1), poser(40, true)]).toEqual([[[1, 6], [4 * VOISINAGE.coteM + 1]], [[1, 6, 4 * VOISINAGE.coteM + 1]], [[1, 6, 4 * VOISINAGE.coteM + 1]]]);
  });
});
