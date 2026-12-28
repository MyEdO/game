/**
 * Sorts de Magie mineure (LDB 10 l.715) : les producteurs de la création (`noyau/creation/defauts.ts`,
 * `PettySpellsSection`) lisent la sous-liste de la feuille
 * `idDe('spell', 'mineure')` (`idsDeLaSousListe`), jamais un filtre `famille` recopié (#1988).
 */
import { describe, it, expect } from 'vitest';
import { spells } from '../data';
import { idsDeLaSousListe } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const MINEURS = idsDeLaSousListe('spell', 'mineure', catalogueDuProcessus());

describe('sous-liste `mineure` des sorts', () => {
  it('rend, dans l’ordre de la donnée, les sorts dont la famille est `mineure` (0 écart)', () => {
    expect(MINEURS.length).toBeGreaterThan(0);
    expect([...MINEURS]).toEqual(spells.filter((s) => s.famille === 'mineure').map((s) => s.id));
  });
});
