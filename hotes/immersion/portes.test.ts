// @vitest-environment jsdom
import { MeshStandardMaterial, Object3D, PerspectiveCamera } from 'three';
import { expect, it, vi } from 'vitest';
import { EYE_H, type PorteDuBati } from '../../src/noyau/index';
import { poserLesPortes } from './portes';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

/** L'aide que lit un visiteur en `(x, z)` tourné vers la porte de deux maisons mitoyennes, dont les murs font 0,25 m chacun. */
async function aideDepuis(x: number, z: number, contours = [rectangle(-3, -4, 3, 0), rectangle(-3, 0, 3, 4)]) {
  const racine = document.createElement('div'), camera = new PerspectiveCamera();
  const porte = { id: 'mitoyenne', emprise: 'nord', cote: -1, x: 0, z: 0, nx: 0, nz: -1, largeur: 1, hauteur: 2, baseM: 0, epaisseurM: 0.5 };
  const portes = await poserLesPortes(racine, camera, [porte], { decor: () => ({ preparer: async () => {}, placer: () => {}, oublier: () => {} }) }, { origine: { x: 0, z: 0 }, contours }, async () => new MeshStandardMaterial(),
    { flags: {} }, { signal: new AbortController().signal, auContact: () => new Set([porte.id]), passant: () => false });
  camera.position.set(x, EYE_H, z);
  camera.rotation.set(0, Math.atan2(x, z - porte.z), 0, 'YXZ');
  portes!.indiquer();
  const bouton = racine.querySelector('button')!;
  return bouton.hidden ? null : bouton.textContent;
}

it('une porte entre deux maisons mitoyennes s’ouvre des deux côtés, de près comme de loin', async () => {
  for (const [x, z] of [[0, -1.6], [0, 1.6], [0.2, 1.5], [-0.3, 2.5], [-0.3, -2.5]])
    expect(await aideDepuis(x, z), `depuis ${x}, ${z}`).toBe('E · Ouvrir la porte');
});

it('un mur dressé entre le visiteur et la porte la lui cache', async () => {
  const mur = rectangle(-1, 1, 1, 1.2);
  expect(await aideDepuis(0, 2, [mur])).toBeNull();
});

const simple: PorteDuBati = { id: 'simple', emprise: 'nord', cote: 0, x: 4, z: 0, nx: 0, nz: -1, largeur: 1, hauteur: 2 };
const ouvrage: PorteDuBati = { ...simple, id: 'ouvrage', x: 12, vantail: [{
  tranche: 0, portee: 'pres', mat: 'oak', positions: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0), normales: new Int8Array(12),
  couleurs: new Uint16Array(9), uv: new Float32Array(6), indices: Uint16Array.of(0, 1, 2),
}] };

it('ne pose aucun cadre si un vantail échoue et rend chaque décor si sa pose échoue', async () => {
  const oublier = vi.fn(), placer = vi.fn(), preparer = vi.fn(async () => {}), decor = vi.fn(() => ({ preparer, placer, oublier }));
  const portes = await poserLesPortes(document.createElement('div'), new PerspectiveCamera(), [simple, ouvrage], { decor },
    { origine: { x: 0, z: 0 }, contours: [] }, async (nom) => {
      if (nom === 'oak') throw new Error('matière indisponible');
      return new MeshStandardMaterial();
    }, { flags: {} }, { signal: new AbortController().signal, auContact: () => new Set(), passant: () => false });
  await expect(portes!.monter([simple, ouvrage])).rejects.toThrow('matière indisponible');
  expect(decor).not.toHaveBeenCalled();
  placer.mockImplementationOnce(() => {}).mockImplementationOnce(() => { throw new Error('pose interrompue'); });
  await expect(portes!.monter([simple])).rejects.toThrow('pose interrompue');
  expect(preparer).not.toHaveBeenCalled();
  expect(decor).toHaveBeenCalledTimes(4);
  expect(oublier).toHaveBeenCalledTimes(4);
  portes!.demonter();
});

it.each(['réussite', 'rejet', 'abandon', 'abandon avant création'])('attend tous les décors avant de poser cadres et vantaux tardifs · %s', async (issue) => {
  const vie = new AbortController(), oublier = vi.fn(), placer = vi.fn();
  const decor = vi.fn(() => ({
    preparer: async (compiler: (objet: Object3D) => Promise<unknown>) => { await compiler(new Object3D()); },
    placer, oublier,
  }));
  const portes = await poserLesPortes(document.createElement('div'), new PerspectiveCamera(), [simple, ouvrage], { decor },
    { origine: { x: 0, z: 0 }, contours: [] }, async () => new MeshStandardMaterial(),
    { flags: {} }, { signal: vie.signal, auContact: () => new Set(), passant: () => false });
  let commencer!: () => void, terminer!: () => void, refuser!: (erreur: Error) => void;
  const debut = new Promise<void>((suite) => { commencer = suite; });
  const attente = new Promise<void>((oui, non) => { terminer = oui; refuser = non; });
  const compiler = vi.fn(() => { commencer(); return attente; });
  const montage = portes!.monter([simple, ouvrage], compiler);
  if (issue === 'abandon avant création') {
    vie.abort();
    await expect(montage).rejects.toThrow();
    expect(decor).not.toHaveBeenCalled();
    portes!.demonter();
    return;
  }
  await Promise.race([debut, montage]);
  expect(compiler).toHaveBeenCalledTimes(5);
  expect(placer).not.toHaveBeenCalled();
  if (issue === 'rejet') refuser(new Error('compilation interrompue'));
  else terminer();
  if (issue === 'abandon') vie.abort();
  if (issue === 'réussite') {
    const effacer = await montage;
    expect(placer).toHaveBeenCalledTimes(5);
    expect(oublier).not.toHaveBeenCalled();
    effacer();
  } else {
    await expect(montage).rejects.toThrow();
    expect(placer).not.toHaveBeenCalled();
  }
  expect(oublier).toHaveBeenCalledTimes(5);
  portes!.demonter();
});

it('un habitant pousse la porte qu’il franchit et la laisse se refermer, pas celle qu’il longe', async () => {
  const porte: PorteDuBati = { id: 'chambre', emprise: 'nord', cote: 0, x: 0, z: 0, nx: 0, nz: -1, largeur: 1, hauteur: 2, baseM: 3 };
  const portes = (await poserLesPortes(document.createElement('div'), new PerspectiveCamera(), [porte], { decor: () => ({ preparer: async () => {}, placer: () => {}, oublier: () => {} }) },
    { origine: { x: 0, z: 0 }, contours: [] }, async () => new MeshStandardMaterial(), { flags: {} }, { signal: new AbortController().signal, auContact: () => new Set(), passant: () => false }))!;
  await portes.monter([porte]);
  const bouge = (...pas: Parameters<typeof portes.laisserPasser>[0]) => { portes.laisserPasser(pas); const oui = portes.avancer(1); portes.avancer(1); return oui; };
  expect(bouge({ de: { x: -1, z: 0.5 }, vers: { x: 1, z: 0.5 }, solM: 3 })).toBe(false);
  expect(bouge({ de: { x: 0, z: 1 }, vers: { x: 0, z: -2 }, solM: 0 })).toBe(false);
  expect(bouge({ de: { x: 0, z: 1 }, vers: { x: 0, z: -2 }, solM: 3 })).toBe(true);
  expect(bouge({ de: { x: 0, z: -0.4 }, vers: { x: 0, z: -2 }, solM: 3 })).toBe(false);
  expect(bouge()).toBe(true);
  expect(bouge()).toBe(false);
});
