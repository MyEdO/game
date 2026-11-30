import { describe, it, expect } from 'vitest';
import { careers, careerLevels } from './index';

describe('careers/careerLevels — labelF (forme féminine d’affichage)', () => {
  it('tout labelF présent est non vide et DIFFÈRE du label (les épicènes l’omettent)', () => {
    expect(careers.some((c) => c.labelF !== undefined), 'carrières').toBe(true);
    expect(careerLevels.some((c) => c.labelF !== undefined), 'niveaux de carrière').toBe(true);
    for (const c of [...careers, ...careerLevels]) {
      if (c.labelF === undefined) continue;
      expect(c.labelF.length, c.label).toBeGreaterThan(0);
      expect(c.labelF, c.label).not.toBe(c.label);
    }
  });
});
