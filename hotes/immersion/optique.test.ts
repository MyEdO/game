import { PerspectiveCamera, RGFormat, Scene, type Camera, WebGLRenderTarget, type Vector2 } from 'three';
import { expect, it, vi } from 'vitest';
import { atmosphere } from './atmosphere';
import { renduDePapier } from './carte.testkit';
import { lens } from './optique';

it('compile en parallèle les deux passes dans leurs cibles de dessin et rend aussitôt la cible précédente', async () => {
  const { rendu } = renduDePapier(), scene = new Scene(), camera = new PerspectiveCamera();
  const terminer: (() => void)[] = [];
  const passes: { scene: Scene; oeil: Camera; cible: WebGLRenderTarget | null }[] = [];
  let cible: WebGLRenderTarget | null = null;
  const ciblePrecedente = new WebGLRenderTarget();
  const setRenderTarget = vi.fn((suivante: WebGLRenderTarget | null) => { cible = suivante; });
  const render = vi.fn((s: Scene, oeil: Camera) => ({ scene: s, oeil, cible }));
  Object.assign(rendu, {
    extensions: { has: () => true }, getRenderTarget: () => ciblePrecedente,
    getActiveCubeFace: () => 2, getActiveMipmapLevel: () => 1,
    getDrawingBufferSize: (taille: Vector2) => taille.set(4, 4), setRenderTarget, render,
    compileAsync(s: Scene, oeil: Camera) {
      passes.push({ scene: s, oeil, cible });
      return new Promise<Scene>((resolve) => { terminer.push(() => resolve(s)); });
    },
  });
  const { programmes, peindre } = lens(rendu, scene, camera, atmosphere(), { x: 0, z: 0 });
  expect(passes).toHaveLength(2);
  expect(passes[0].cible?.texture.format).toBe(RGFormat);
  expect(passes[1].cible).toBeNull();
  expect(setRenderTarget).toHaveBeenLastCalledWith(ciblePrecedente, 2, 1);
  terminer[1]();
  terminer[0]();
  expect(await programmes).toEqual(passes.map((p) => p.scene));
  peindre();
  expect(render.mock.results.slice(1).map(({ value }) => value)).toEqual(passes);
});
