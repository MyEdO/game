import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { MaisonDOffice, MeubleDOffice, SourceDeLumiere } from '../../src/noyau/index';
import type { FoyerPose } from './flammes';
import { meublerAutour } from './mobilierAutour';

const ORIGINE = { x: 100, z: 200 };
/** Une table d'un mètre au point `x`, `z` du relevé. */
const table = (x: number, z: number, sol = 0): MeubleDOffice => ({
  prop: 'table', emprise: 'a', x, z, lacet: 0, niveau: 0, sol, haut: 0.8, contour: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => ({ x: x + u, y: z + v })),
});
const maison = (emprise: string, x: number, meubles: MeubleDOffice[]): MaisonDOffice => ({ emprise, boite: { x0: x - 4, y0: 196, x1: x + 4, y1: 204 }, meubles: () => meubles });
/** Une chandelle au milieu de la table. */
const CHANDELLE: FoyerPose = { place: new Vector3(0, 1, 0), largeurM: 0.02, genre: 'flammeche', abrite: true, couleur: '#ffbf66' };
const SOURCE: SourceDeLumiere = { cle: 'posee/table', x: 0, y: 0, z: 0, hM: 0, rayonCases: 10, couleur: '#ffbf66', energie: 1, scintillement: null, visuel: null, son: null };
const monter = (maisons: MaisonDOffice[]) => {
  const groupe = new Group(), changer = vi.fn(), charger = vi.fn(async () => ({
    maillages: [{ place: new Matrix4(), dessins: [{ dessin: new InstancedMesh(new BoxGeometry(1, 0.8, 1), new MeshBasicMaterial(), 1), deM: 0, aM: 300 }] }], foyers: [CHANDELLE], source: SOURCE,
  }));
  const flammes = { tenir: vi.fn(), animer: vi.fn(), demonter: vi.fn() };
  return { groupe, changer, charger, flammes, mobilier: meublerAutour(maisons, groupe, { origine: ORIGINE, altitudeDe: () => 2, pauvre: () => false, charger, changer, bruler: () => flammes }) };
};
const poses = (groupe: Group) => groupe.children.flatMap((o) => Array.from({ length: (o as InstancedMesh).count }, (_, i) => {
  const m = new Matrix4();
  (o as InstancedMesh).getMatrixAt(i, m);
  return new Vector3().setFromMatrixPosition(m).toArray();
}));

describe('meublerAutour', () => {
  it('pose les meubles à portée de l’œil, à l’altitude de leur maison, et les retire quand il s’éloigne', async () => {
    const { groupe, changer, charger, mobilier } = monter([maison('a', 100, [table(101, 200), table(99, 201)]), maison('b', 160, [table(160, 200)])]);
    mobilier.suivre(new Vector3(0, 3.6, 0));
    await vi.waitFor(() => expect(groupe.children).toHaveLength(1));
    expect(changer).toHaveBeenCalled();
    expect(mobilier.suivre(new Vector3(0, 3.6, 0))).toBe(true);
    expect(poses(groupe)).toEqual([[1, 2, 0], [-1, 2, 1]]);
    expect(mobilier.suivre(new Vector3(1, 3.6, 0))).toBe(false);
    mobilier.suivre(new Vector3(60, 3.6, 0));
    expect(poses(groupe)).toEqual([[60, 2, 0]]);
    expect(charger).toHaveBeenCalledTimes(1);
  });
  it('allume la chandelle d’un meuble montré, la garde la même d’un tri à l’autre, et l’éteint quand l’œil s’éloigne', async () => {
    const { groupe, flammes, mobilier } = monter([maison('a', 100, [table(101, 200)])]);
    mobilier.suivre(new Vector3(0, 3.6, 0));
    await vi.waitFor(() => expect(groupe.children).toHaveLength(1));
    mobilier.suivre(new Vector3(0, 3.6, 0));
    const [feu] = mobilier.feux();
    expect([feu.place.toArray(), feu.solM(), feu.abrite]).toEqual([[1, 3, 0], 2, true]);
    expect(flammes.tenir.mock.lastCall![0]).toHaveLength(1);
    mobilier.suivre(new Vector3(3, 3.6, 0));
    expect(mobilier.feux()[0]).toBe(feu);
    expect(flammes.tenir).toHaveBeenCalledTimes(1);
    mobilier.suivre(new Vector3(60, 3.6, 0));
    expect([mobilier.feux(), flammes.tenir.mock.lastCall![0]]).toEqual([[], []]);
  });
  it('arrête l’œil au meuble de son étage, et le laisse s’en écarter', () => {
    const { mobilier } = monter([maison('a', 100, [table(101, 200)])]), libre = (de: number, vers: number, y = 0) => mobilier.passageLibre({ x: de, y: 200 }, { x: vers, y: 200 }, y, 0.36);
    expect([libre(99.5, 99.9), libre(99.9, 100.3), libre(100.3, 100.1), libre(99.9, 100.3, 3)]).toEqual([true, false, true, true]);
  });
});
