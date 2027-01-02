import { HalfFloatType, UnsignedByteType, UnsignedIntType, PerspectiveCamera, RGFormat, Scene, type Camera, WebGLRenderTarget, type Vector2 } from 'three';
import { expect, it, vi } from 'vitest';
import { atmosphere } from './atmosphere';
import { renduDePapier } from './carte.testkit';
import { lens } from './optique';

it.each([true, false])('compile les passes, restaure la cible et dessine le monde avec EXT_color_buffer_float = %s', async (flottant) => {
  const { rendu } = renduDePapier(), scene = new Scene(), camera = new PerspectiveCamera();
  const terminer: (() => void)[] = [];
  const passes: { scene: Scene; oeil: Camera; cible: WebGLRenderTarget | null }[] = [];
  let cible: WebGLRenderTarget | null = null;
  const ciblePrecedente = new WebGLRenderTarget();
  const setRenderTarget = vi.fn((suivante: WebGLRenderTarget | null) => { cible = suivante; });
  const render = vi.fn((s: Scene, oeil: Camera) => ({ scene: s, oeil, cible }));
  Object.assign(rendu, {
    extensions: { has: (nom: string) => nom === 'EXT_color_buffer_float' && flottant }, getRenderTarget: () => ciblePrecedente,
    getActiveCubeFace: () => 2, getActiveMipmapLevel: () => 1,
    getDrawingBufferSize: (taille: Vector2) => taille.set(4, 4), setRenderTarget, render,
    compileAsync(s: Scene, oeil: Camera) {
      passes.push({ scene: s, oeil, cible });
      return new Promise<Scene>((resolve) => { terminer.push(() => resolve(s)); });
    },
  });
  const { programmes, peindre, rt } = lens(rendu, scene, camera, atmosphere(), { x: 0, z: 0 });
  expect(passes).toHaveLength(2);
  expect(passes[0].cible?.texture.format).toBe(RGFormat);
  expect(passes[1].cible).toBeNull();
  expect(setRenderTarget).toHaveBeenLastCalledWith(ciblePrecedente, 2, 1);
  terminer[1]();
  terminer[0]();
  expect(await programmes).toEqual(passes.map((p) => p.scene));
  peindre();
  const monde = render.mock.results[0].value?.cible;
  expect(monde).toBe(rt);
  expect(monde?.texture.type).toBe(flottant ? HalfFloatType : UnsignedByteType);
  expect(monde?.depthTexture?.type).toBe(UnsignedIntType);
  expect(monde?.samples).toBe(4);
  expect(render.mock.results.slice(1).map(({ value }) => value)).toEqual(passes);
});
