// @vitest-environment jsdom
import { MeshStandardMaterial, PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { EYE_H } from '../../src/noyau/index';
import { poserLesPortes } from './portes';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

/** L'aide que lit un visiteur en `(x, z)` tourné vers la porte de deux maisons mitoyennes, dont les murs font 0,25 m chacun. */
async function aideDepuis(x: number, z: number, contours = [rectangle(-3, -4, 3, 0), rectangle(-3, 0, 3, 4)]) {
  const racine = document.createElement('div'), camera = new PerspectiveCamera();
  const porte = { id: 'mitoyenne', emprise: 'nord', cote: -1, x: 0, z: 0, nx: 0, nz: -1, largeur: 1, hauteur: 2, baseM: 0, epaisseurM: 0.5 };
  const portes = await poserLesPortes(racine, camera, [porte], { decor: () => ({ placer: () => {}, oublier: () => {} }) }, { origine: { x: 0, z: 0 }, contours }, async () => new MeshStandardMaterial(),
    { flags: {} }, { auContact: () => new Set([porte.id]), passant: () => false });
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
