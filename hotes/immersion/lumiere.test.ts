import { ShaderChunk } from 'three';
import { expect, it } from 'vitest';
import './lumiere';

it("lit l'ombre du soleil en tente, sans tirage au hasard", () => {
  const [soleil] = ShaderChunk.shadowmap_pars_fragment.split('SHADOWMAP_TYPE_VSM');
  expect(soleil).toContain('shadow/=144.;');
  expect(soleil).not.toContain('= interleavedGradientNoise(');
});
