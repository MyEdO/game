import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Points, Scene, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { brulerLesFoyers, foyersDuModele, foyersPoses } from './flammes';

/** Un décor dont le nœud qui luit porte, en matière `matiere`, une boîte de 4 cm à chacune des `places`. */
function decor(matiere: string, places: readonly number[]) {
  const boites = places.map((x) => new BoxGeometry(0.04, 0.04, 0.04).translate(x, 1, 0));
  const luit = new Mesh(mergeGeometries(boites), new MeshStandardMaterial({ name: matiere }));
  luit.name = 'emet';
  return new Group().add(luit);
}

describe('les foyers d’un décor', () => {
  it('chaque mèche d’un lustre est le sien', () => {
    const foyers = foyersDuModele(decor('flamme', [-0.4, 0, 0.4]));
    expect(foyers.map((f) => f.genre)).toEqual(['flammeche', 'flammeche', 'flammeche']);
    expect(foyers.map((f) => f.place.x).sort((a, b) => a - b).map((x) => Math.round(x * 100) / 100)).toEqual([-0.4, 0, 0.4]);
  });

  it('les vitres d’une lanterne n’en font qu’un, et deux lanternes deux', () => {
    expect(foyersDuModele(decor('vitres', [-0.6, -0.5, 0.5, 0.6]))).toHaveLength(2);
  });

  it('les braises d’un âtre brûlent d’un seul feu, large comme elles', () => {
    const [feu, ...autres] = foyersDuModele(decor('braises', [-0.3, 0.3]));
    expect(autres).toEqual([]);
    expect(feu.largeurM).toBeCloseTo(0.64);
  });

  it('un décor éteint n’en a pas', () => {
    expect(foyersDuModele(decor('fer', [0]))).toEqual([]);
  });

  it('suivent la pose du décor', () => {
    const pose = new Matrix4().makeRotationY(Math.PI / 2).setPosition(10, 2, 0);
    const [{ place, abrite }] = foyersPoses(foyersDuModele(decor('flamme', [1])), [pose], true);
    expect(place.distanceTo(new Vector3(10, 3, -1))).toBeLessThan(1e-6);
    expect(abrite).toBe(true);
  });
});

describe('les flammes', () => {
  it('se dessinent d’un seul tirage, et s’en vont avec la scène', () => {
    const scene = new Scene(), foyers = foyersPoses(foyersDuModele(decor('braises', [0, 1])), [new Matrix4()], false);
    const flammes = brulerLesFoyers(scene, [...foyers, { place: new Vector3(), largeurM: 0.3, genre: 'lampe', abrite: false }]);
    expect(scene.children).toHaveLength(1);
    expect((scene.children[0] as Points).geometry.getAttribute('position').count).toBe(1 + 37 + 14 + 1);
    flammes.demonter();
    expect(scene.children).toEqual([]);
  });
});
