import { BoxGeometry, Color, Group, type InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Points, Scene, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { VAPEUR, brulerLesFoyers, eclairerLaMatiere, foyersDuModele, foyersPoses, vapeursPosees } from './flammes';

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

  it('un brassin chaud fume par son dessus, sans luire', () => {
    const brassin = decor(VAPEUR, [-0.3, 0.3]);
    expect(foyersDuModele(brassin)).toEqual([]);
    const [vapeur, ...autres] = vapeursPosees(brassin, [new Matrix4().setPosition(5, 0, 0)], true);
    expect(autres).toEqual([]);
    expect(vapeur.genre).toBe('vapeur');
    expect(vapeur.place.distanceTo(new Vector3(5, 1.02, 0))).toBeLessThan(1e-6);
    expect(vapeur.largeurM).toBeCloseTo(0.64);
  });

  it('un décor éteint n’en a pas', () => {
    expect(foyersDuModele(decor('fer', [0]))).toEqual([]);
  });

  it('suivent la pose du décor', () => {
    const pose = new Matrix4().makeRotationY(Math.PI / 2).setPosition(10, 2, 0);
    const [{ place, abrite }] = foyersPoses(foyersDuModele(decor('flamme', [1])), [pose], true, '#ffbf66');
    expect(place.distanceTo(new Vector3(10, 3, -1))).toBeLessThan(1e-6);
    expect(abrite).toBe(true);
  });
});

describe('les flammes', () => {
  it.each(['flamme', 'vitres'])('le ton de la pose colore le halo et chaque point de %s', (matiere) => {
    const scene = new Scene(), modele = foyersDuModele(decor(matiere, [0]));
    const flammes = brulerLesFoyers(scene, foyersPoses(modele, [new Matrix4()], true, '#c4e3ff'));
    const teintes = (scene.children[0] as Points).geometry.getAttribute('teinte');
    expect(teintes.count).toBe(2);
    for (let i = 0; i < teintes.count; i++) expect(new Color().fromBufferAttribute(teintes, i).getHexString()).toBe('c4e3ff');
    flammes.demonter();
  });

  it.each(['vitres', 'braises'])('les exemplaires de %s allumés et éteints restent indépendants', (name) => {
    const base = new MeshStandardMaterial({ name, color: '#332211' });
    const froide = base.clone(), chaude = base.clone(), eteinte = base.clone();
    eclairerLaMatiere(froide, '#c4e3ff', 3);
    eclairerLaMatiere(chaude, '#ffbf66', 3);
    eclairerLaMatiere(eteinte, undefined, 3);
    expect(froide.emissive.getHexString()).toBe('c4e3ff');
    expect(chaude.emissive.getHexString()).toBe('ffbf66');
    expect(froide.emissiveIntensity).toBe(3);
    expect(eteinte.emissiveIntensity).toBe(0);
    expect(chaude.transparent).toBe(name === 'vitres');
    expect(base.color.getHexString()).toBe('332211');
    expect(base.emissive.getHex()).toBe(0);
  });

  it('remplacent la flamme modelée, en feu si elle est haute', () => {
    const matiere = new MeshStandardMaterial({ name: 'flamme' }), modele = (h: number) => new Group().add(Object.assign(new Mesh(new BoxGeometry(0.02, h, 0.02), matiere), { name: 'emet' }));
    eclairerLaMatiere(matiere, '#ffbf66', 3);
    expect(matiere.visible).toBe(false);
    expect([0.045, 0.6].map((h) => foyersDuModele(modele(h))[0].genre)).toEqual(['flammeche', 'feu']);
  });

  it('brûlent dans une lanterne au bout d’une chandelle posée au fond de son verre', () => {
    const scene = new Scene(), [foyer] = foyersPoses(foyersDuModele(new Group().add(Object.assign(new Mesh(new BoxGeometry(0.2, 0.3, 0.2).translate(0, 1, 0), new MeshStandardMaterial({ name: 'vitres' })), { name: 'emet' }))), [new Matrix4()], false, '#ffbf66');
    const flammes = brulerLesFoyers(scene, [foyer]), chandelles = scene.children[1] as InstancedMesh, pose = new Matrix4();
    chandelles.getMatrixAt(0, pose);
    const [haut, bas] = [0.5, -0.5].map((y) => new Vector3(0, y, 0).applyMatrix4(pose).y);
    expect(bas).toBeCloseTo(0.85);
    expect(haut).toBeLessThan(foyer.place.y);
    expect(haut).toBeGreaterThan(foyer.place.y - 0.06);
    flammes.demonter();
    expect(scene.children).toEqual([]);
  });

  it('gardent le ton de chaque pose du halo aux braises volantes', () => {
    const scene = new Scene(), modele = foyersDuModele(decor('braises', [-0.26, 0.26]));
    const tons = ['#ff8c3a', '#c4e3ff'];
    const flammes = brulerLesFoyers(scene, tons.flatMap((ton, i) => foyersPoses(modele, [new Matrix4().makeTranslation(i, 0, 0)], false, ton)));
    expect(scene.children).toHaveLength(1);
    const teintes = (scene.children[0] as Points).geometry.getAttribute('teinte');
    const points = 1 + 5 + 14;
    expect(teintes.count).toBe(2 * points);
    for (let i = 0; i < teintes.count; i++) {
      const couleur = new Color().fromBufferAttribute(teintes, i);
      expect(couleur.getHexString()).toBe(tons[Math.floor(i / points)].slice(1));
    }
    flammes.demonter();
  });

  it('une grande vasque porte plus de langues, et de plus hautes, que le brasero, la plus haute au milieu', () => {
    const langues = (largeurM: number) => {
      const scene = new Scene(), flammes = brulerLesFoyers(scene, [{ place: new Vector3(), largeurM, genre: 'feu', abrite: true, couleur: '#ff8c3a' }]);
      const geometrie = (scene.children[0] as Points).geometry, formes = geometrie.getAttribute('forme'), teintes = geometrie.getAttribute('teinte');
      const hauteurs = Array.from({ length: formes.count - 1 }, (_, i) => teintes.getW(i + 1));
      flammes.demonter();
      return hauteurs;
    };
    const brasero = langues(0.56), vasque = langues(1.168);
    expect(brasero).toHaveLength(5);
    expect(vasque.length).toBeGreaterThan(2 * brasero.length);
    for (const h of [brasero, vasque]) expect(h[0]).toBe(Math.max(...h));
    expect(vasque[0]).toBeGreaterThan(1.5 * brasero[0]);
  });

  it('se dessinent d’un seul tirage, et s’en vont avec la scène', () => {
    const scene = new Scene(), foyers = foyersPoses(foyersDuModele(decor('braises', [0, 1])), [new Matrix4()], false, '#ff8c3a');
    const flammes = brulerLesFoyers(scene, [...foyers, { place: new Vector3(), largeurM: 0.3, genre: 'lampe', abrite: false, couleur: '#ffe6b3' }]);
    expect(scene.children).toHaveLength(1);
    expect((scene.children[0] as Points).geometry.getAttribute('position').count).toBe(1 + 13 + 14 + 2);
    flammes.demonter();
    expect(scene.children).toEqual([]);
  });
});
