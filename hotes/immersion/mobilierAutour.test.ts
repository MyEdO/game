import { BoxGeometry, Matrix4, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { MaisonDOffice, MeubleDOffice, SourceDeLumiere } from '../../src/noyau/index';
import type { FoyerPose } from './flammes';
import { meublerAutour } from './mobilierAutour';

const ORIGINE = { x: 100, z: 200 };
/** Une table d'un mètre au point `x`, `z` du relevé. */
const table = (x: number, z: number, sol = 0): MeubleDOffice => ({
  prop: 'table', emprise: 'a', x, z, lacet: 0, niveau: 0, sol, haut: 0.8, contour: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([u, v]) => ({ x: x + u, y: z + v })),
});
const maison = (emprise: string, x: number, meubles: MeubleDOffice[]): MaisonDOffice => ({ emprise, boite: { x0: x - 4, y0: 196, x1: x + 4, y1: 204 }, avancer: () => true, meubles: () => meubles, manques: () => [] });
/** Une chandelle au milieu de la table. */
const CHANDELLE: FoyerPose = { place: new Vector3(0, 1, 0), largeurM: 0.02, genre: 'flammeche', abrite: true, couleur: '#ffbf66' };
const SOURCE: SourceDeLumiere = { cle: 'posee/table', x: 0, y: 0, z: 0, hM: 0, rayonCases: 10, couleur: '#ffbf66', energie: 1, scintillement: null, visuel: null, son: null };
const monter = (maisons: MaisonDOffice[]) => {
  const vie = new AbortController(), compiler = vi.fn(async () => {}), oublier = vi.fn(), poses: number[][] = [];
  const decor = vi.fn(() => ({
    preparer: async (compilerObjet: (objet: Object3D) => Promise<unknown>) => { await compilerObjet(new Object3D()); },
    placer: (toutes: ArrayLike<number>) => { poses.splice(0, Infinity, ...Array.from({ length: toutes.length / 16 }, (_, i) => [12, 13, 14].map((k) => toutes[16 * i + k]))); },
    oublier,
  }));
  const changer = vi.fn(), charger = vi.fn(async () => ({
    maillages: [{ place: new Matrix4(), dessins: [{ geometrie: new BoxGeometry(1, 0.8, 1), matiere: new MeshBasicMaterial(), peint: true, ombre: true, deM: 0, aM: 300 }] }], foyers: [CHANDELLE], source: SOURCE,
  }));
  const flammes = { tenir: vi.fn(), animer: vi.fn(), demonter: vi.fn() };
  return { poses, changer, charger, flammes, vie, compiler, decor, oublier, mobilier: meublerAutour(maisons, { decor }, { compiler, signal: vie.signal, origine: ORIGINE, altitudeDe: () => 2, pauvre: () => false, charger, changer, bruler: () => flammes }) };
};

/** L'œil se tient en `x` jusqu'à ce que ses maisons soient meublées, et leurs modèles lus. */
const seTenir = async ({ changer, mobilier }: ReturnType<typeof monter>, x: number) => {
  do {
    changer.mockClear();
    mobilier.suivre(new Vector3(x, 3.6, 0));
    await new Promise((suite) => { setTimeout(suite); });
  } while (changer.mock.calls.length);
};

describe('meublerAutour', () => {
  it.each([false, true])('attend la compilation avant de poser et d’allumer, démontage = %s', async (demonter) => {
    const rue = monter([maison('a', 100, [table(101, 200)])]);
    let finir!: () => void;
    rue.compiler.mockReturnValueOnce(new Promise<void>((suite) => { finir = suite; }));
    await seTenir(rue, 0);
    expect(rue.compiler).toHaveBeenCalledOnce();
    await seTenir(rue, 3);
    expect([rue.poses, rue.mobilier.feux()]).toEqual([[], []]);
    if (demonter) rue.vie.abort();
    finir();
    await new Promise((suite) => { setTimeout(suite); });
    expect(rue.changer).toHaveBeenCalledTimes(demonter ? 0 : 1);
    expect(rue.oublier).toHaveBeenCalledTimes(demonter ? 1 : 0);
    await seTenir(rue, 3);
    expect(rue.poses).toEqual(demonter ? [] : [[1, 2, 0]]);
    expect(rue.mobilier.feux()).toHaveLength(demonter ? 0 : 1);
  });

  it('ne crée aucun décor si le chargement aboutit après le démontage', async () => {
    const rue = monter([maison('a', 100, [table(101, 200)])]);
    rue.mobilier.suivre(new Vector3());
    rue.changer.mockClear();
    rue.mobilier.suivre(new Vector3());
    expect(rue.charger).toHaveBeenCalledOnce();
    rue.vie.abort();
    await new Promise((suite) => { setTimeout(suite); });
    expect(rue.decor).not.toHaveBeenCalled();
    expect(rue.changer).not.toHaveBeenCalled();
  });

  it.each(['charger', 'compiler'] as const)('reprend au retour après un échec de %s', async (etape) => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {}), erreur = new Error('interrompu');
    onTestFinished(() => { journal.mockRestore(); });
    const rue = monter([maison('a', 100, [table(101, 200)])]);
    rue[etape].mockRejectedValueOnce(erreur);
    await seTenir(rue, 0);
    await seTenir(rue, 3);
    expect(rue.charger).toHaveBeenCalledOnce();
    expect(journal).toHaveBeenCalledWith(expect.stringContaining('table'), erreur);
    expect(rue.oublier).toHaveBeenCalledTimes(etape === 'compiler' ? 1 : 0);
    expect([rue.poses, rue.mobilier.feux()]).toEqual([[], []]);
    await seTenir(rue, 60);
    await seTenir(rue, 0);
    expect(rue.charger).toHaveBeenCalledTimes(2);
    expect(rue.poses).toEqual([[1, 2, 0]]);
  });

  it('pose les meubles à portée de l’œil, à l’altitude de leur maison, et les retire quand il s’éloigne', async () => {
    const rue = monter([maison('a', 100, [table(101, 200), table(99, 201)]), maison('b', 160, [table(160, 200)])]), { poses, charger } = rue;
    await seTenir(rue, 0);
    expect(poses).toEqual([[1, 2, 0], [-1, 2, 1]]);
    await seTenir(rue, 60);
    expect(poses).toEqual([[60, 2, 0]]);
    expect(charger).toHaveBeenCalledTimes(1);
  });
  it('allume la chandelle d’un meuble montré, la garde la même d’un tri à l’autre, et l’éteint quand l’œil s’éloigne', async () => {
    const rue = monter([maison('a', 100, [table(101, 200)])]), { flammes, mobilier } = rue;
    await seTenir(rue, 0);
    const [feu] = mobilier.feux();
    expect([feu.place.toArray(), feu.solM(), feu.abrite]).toEqual([[1, 3, 0], 2, true]);
    expect(flammes.tenir.mock.lastCall![0]).toHaveLength(1);
    mobilier.suivre(new Vector3(3, 3.6, 0));
    expect(mobilier.feux()[0]).toBe(feu);
    expect(flammes.tenir).toHaveBeenCalledTimes(1);
    mobilier.suivre(new Vector3(60, 3.6, 0));
    expect([mobilier.feux(), flammes.tenir.mock.lastCall![0]]).toEqual([[], []]);
  });
  it('meuble une maison pièce par pièce, une par image', () => {
    let pieces = 3;
    const avancer = vi.fn(() => !--pieces), { mobilier, charger } = monter([{ ...maison('a', 100, [table(101, 200)]), avancer }]);
    const vus = Array.from({ length: 5 }, () => { mobilier.suivre(new Vector3(0, 3.6, 0)); return [avancer.mock.calls.length, charger.mock.calls.length]; });
    expect(vus).toEqual([[0, 0], [1, 0], [2, 0], [3, 1], [3, 1]]);
  });
  it('arrête l’œil au meuble de son étage, et le laisse s’en écarter', () => {
    const { mobilier } = monter([maison('a', 100, [table(101, 200)])]), libre = (de: number, vers: number, y = 0) => mobilier.passageLibre({ x: de, y: 200 }, { x: vers, y: 200 }, y, 0.36);
    expect([libre(99.5, 99.9), libre(99.9, 100.3), libre(100.3, 100.1), libre(99.9, 100.3, 3)]).toEqual([true, false, true, true]);
  });
});
