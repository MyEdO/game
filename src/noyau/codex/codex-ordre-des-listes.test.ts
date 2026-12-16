import { describe, expect, it } from 'vitest';
import { CODEX_GROUPS, categoriesIn } from './registry';

describe('l’ordre des listes du Compendium', () => {
  it('chaque catégorie qui ne garde pas l’ordre du livre liste ses entrées dans l’ordre alphabétique de leur libellé, celui de son rail de lettres', () => {
    let triees = 0;
    for (const g of CODEX_GROUPS) for (const c of categoriesIn(g)) {
      if (c.ordre === 'livre') continue;
      const libelles = c.items.map((i) => i.label);
      expect(libelles, c.key).toEqual([...libelles].sort((a, b) => a.localeCompare(b, 'fr')));
      triees++;
    }
    expect(triees).toBeGreaterThan(0);
  });
});
