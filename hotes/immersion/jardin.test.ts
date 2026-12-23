// @vitest-environment jsdom
import { Texture, type MeshStandardMaterial, type Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { atmosphere } from './atmosphere';
import { matiereDuVolume } from './matieres';

/** Le pavé d'une ville aux contours `contours` : l'échelle et le décalage de sa toile d'ombre, et ce que son shader en lit. */
async function ombre(contours: { x: number; z: number }[][]) {
  const scale = vi.fn(), translate = vi.fn();
  const pinceau = new Proxy({}, { get: (_, geste) => geste === 'scale' ? scale : geste === 'translate' ? translate : () => {}, set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pinceau as never);
  const pave = await matiereDuVolume('street', { albedo: null, teinte: true, relief: null, arm: null }, async () => new Texture(),
    { atmosphere: atmosphere(), origine: { x: 0, z: 0 }, contours, emblemes: async () => new Texture() }) as MeshStandardMaterial;
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '', fragmentShader: '#include <map_fragment>\n#include <opaque_fragment>' };
  pave.onBeforeCompile(shader as never, undefined as never);
  return { echelle: scale.mock.calls[0], decalage: translate.mock.calls[0].map((v: number) => v + 0), cadre: (shader.uniforms.cadre.value as Vector3).toArray(), fragment: shader.fragmentShader };
}
const rectangle = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

describe('ombre au pied du bâti', () => {
  it('Ubersreik garde sa toile : 1 280 m depuis x = 270, z = 0', async () => {
    const o = await ombre([rectangle(442.8, 303.3, 1364.25, 1016.25)]);
    expect([o.echelle, o.decalage, o.cadre]).toEqual([[1.6, 1.6], [-270, 0], [270, 0, 1280]]);
  });

  it.each([
    ['à l’ouest de l’origine du relevé', [-20, 124, 18, 170]],
    ['plus large que 1 280 m', [-900, -300, 1100, 200]],
  ] as const)('une ville %s tient entière dans la toile que lit le pavé', async (_, [x0, z0, x1, z1]) => {
    const { echelle, decalage, cadre: [x, z, cote], fragment } = await ombre([rectangle(x0, z0, x1, z1)]);
    expect([x < x0, z < z0, x + cote > x1, z + cote > z1]).toEqual([true, true, true, true]);
    expect([echelle, decalage]).toEqual([[2048 / cote, 2048 / cote], [-x, -z]]);
    expect(fragment).toContain('texture2D(shade,(site.xz-cadre.xy)/cadre.z)');
  });
});
