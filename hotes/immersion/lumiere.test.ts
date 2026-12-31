import { ShaderChunk } from 'three';
import { expect, it } from 'vitest';
import './lumiere';

it("lit l'ombre du soleil en tente, sans tirage au hasard", () => {
  const [soleil] = ShaderChunk.shadowmap_pars_fragment.split('SHADOWMAP_TYPE_VSM');
  expect(soleil).toContain('shadow/=144.;');
  expect(soleil).not.toContain('= interleavedGradientNoise(');
});

it('écarte chaque face de sa propre ombre vers la lampe, au soleil et au feu', () => {
  for (const lampe of ['directional', 'point']) expect(ShaderChunk.shadowmap_vertex).toMatch(new RegExp(`-sign\\(dot\\(shadowWorldNormal,[^;]*${lampe}LightShadows\\[ i \\]\\.shadowNormalBias`));
});
