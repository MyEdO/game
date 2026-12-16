import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { CODEX_GROUPS } from './registry';
import { categoriesOffertes, compendium, entreesListees, ouvrirLeCompendium } from './session';

describe('l’ordre des listes du Compendium', () => {
  it('la liste de chaque catégorie qui ne garde pas l’ordre du livre est dans l’ordre alphabétique de ses libellés, celui de son rail de lettres', () => {
    const s = ouvrirLeCompendium(null, [], undefined, catalogueDuProcessus('bibliotheque'), null);
    let triees = 0;
    for (const f of CODEX_GROUPS) for (const { categorie } of categoriesOffertes(s, f)) {
      if (categorie.ordre === 'livre') continue;
      const libelles = entreesListees(compendium(s, { geste: 'categorie', categorie: categorie.key })).map((i) => i.label);
      expect(libelles, categorie.key).toEqual([...libelles].sort((a, b) => a.localeCompare(b, 'fr')));
      triees++;
    }
    expect(triees).toBeGreaterThan(0);
  });
});
