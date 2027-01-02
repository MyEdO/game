import { Group } from 'three';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { afterEach, expect, it, vi } from 'vitest';
import { catalogueDeTest } from '../../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import { type PoseDeDecor, reperesDuReleve } from '../../../src/noyau/index';
import { respiration } from '../respiration';
import { decorsPoses, pauvreteDe } from './poses';
import type { Servis } from './contrat';

afterEach(() => { vi.restoreAllMocks(); });

const pose = (prop: string, x: number): PoseDeDecor => ({ prop, cle: prop + x, ancre: { x, y: 1 }, piedM: 0, cap: 'N', case: { x, y: 1, z: 0 } });
const charger = (poses: PoseDeDecor[], respirer = respiration(), signal = new AbortController().signal, avancer: (part: number) => void = () => {}) => {
  const servis: Servis = {
    decors: new Map(poses.map(({ prop }) => [prop, { fichier: prop, modele: prop, surfaces: [] }])),
    textures: '', fichiers: new Set(), compressees: new Map(), kits: new Map(), vehicules: new Map(), corps: new Map(),
  };
  const depart = reperesDuReleve({ origineDuReleve: { x: 90, z: 40 }, metresPerTile: 2 }).enScene({ x: 70, y: 42 });
  return decorsPoses(poses, catalogueDeTest({}), 'ete', 2, servis, () => 'ciel', [], (p) => p.x > 0, { depart, respirer, signal, avancer });
};

it('charge chaque modèle une fois, par proximité de sa pose la plus proche, et conserve les états et le volume du modèle en panne', async () => {
  const avertir = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const lire = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (nom) => {
    if (nom === 'chariot') throw new Error('HTTP 503');
    return { scene: new Group() } as GLTF;
  });
  const parts: number[] = [];
  const { decors, decorsServis } = await charger([pose('banc', 0), pose('arbre', 40), pose('chariot', -7), pose('arbre', -10)], undefined, undefined, (part) => parts.push(part));
  expect(parts).toEqual([1 / 3, 2 / 3, 1]);
  expect(lire.mock.calls.map(([nom]) => nom)).toEqual(['arbre', 'chariot', 'banc']);
  expect(avertir).toHaveBeenCalledOnce();
  expect(decorsServis).toEqual(new Set(['arbre', 'banc']));
  expect(decors.filter((d) => d.noeud === 'arbre').map((d) => [d.vieilli, d.poses[0].elements[12]])).toEqual([[true, 80], [false, -20]]);
});

it('termine les décors sans modèle à lire', async () => {
  const parts: number[] = [];
  await charger([], undefined, undefined, (part) => parts.push(part));
  expect(parts).toEqual([1]);
});

it('borne les lectures simultanées et arrête les départs après un abandon', async () => {
  const vie = new AbortController();
  const poses = Array.from({ length: 40 }, (_, i) => pose(String(i), i));
  const lire = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => {
    await new Promise((suite) => setTimeout(suite));
    vie.abort();
    return { scene: new Group() } as GLTF;
  });
  const avancer = vi.fn();
  await expect(charger(poses, respiration(vie.signal), vie.signal, avancer)).rejects.toMatchObject({ name: 'AbortError' });
  expect(avancer).not.toHaveBeenCalled();
  expect(lire.mock.calls.length).toBeGreaterThan(1);
  expect(lire.mock.calls.length).toBeLessThan(poses.length);
});

it('annule une lecture suspendue sans interrompre une autre visite du même modèle', async () => {
  const une = new AbortController(), autre = new AbortController(), requetes: Request[] = [];
  const poses = [pose('https://exemple.invalid/arbre.glb', 1)];
  const lire = vi.spyOn(globalThis, 'fetch').mockImplementation((requete) => new Promise<Response>((_, refuser) => {
    const demande = requete as Request;
    requetes.push(demande);
    demande.signal.addEventListener('abort', () => refuser(demande.signal.reason), { once: true });
  }));
  const premiere = charger(poses, respiration(une.signal), une.signal);
  await vi.waitFor(() => expect(lire).toHaveBeenCalledOnce());
  const seconde = charger(poses, respiration(autre.signal), autre.signal);
  await vi.waitFor(() => expect(lire).toHaveBeenCalledTimes(2));
  une.abort(new Error('retour au titre'));
  await expect(premiere).rejects.toThrow('retour au titre');
  expect(requetes.map((r) => r.signal.aborted)).toEqual([true, false]);
  autre.abort();
  await expect(seconde).rejects.toMatchObject({ name: 'AbortError' });
});

it('consulte le budget pendant le regroupement avant la première lecture', async () => {
  const lire = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValue({ scene: new Group() } as GLTF);
  const respirer = vi.fn(async () => {}).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('interrompu'));
  await expect(charger([pose('arbre', 1), pose('arbre', 2)], respirer)).rejects.toThrow('interrompu');
  expect(lire).not.toHaveBeenCalled();
});

it('vieillit au dedans et à moins de trois mètres des côtés, y compris au-delà d’une limite de cellule', () => {
  const contour = [{ x: -12, y: -4 }, { x: -9, y: -4 }, { x: -9, y: 0 }, { x: -12, y: 0 }];
  const pauvre = pauvreteDe([{ contour, batisseur: { type: 'maisonMarchande', delabrement: 'forte' } }] as Parameters<typeof pauvreteDe>[0], 2);
  expect(pauvre({ x: -10, y: -2 })).toBe(true);
  expect(pauvre({ x: -7.51, y: -2 })).toBe(true);
  expect(pauvre({ x: -7.5, y: -2 })).toBe(false);
  expect(pauvre({ x: -8, y: 1.2 })).toBe(false);
  expect(pauvre({ x: 40, y: -2 })).toBe(false);
});
