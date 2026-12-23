/**
 * LE GIBIER DU CATALOGUE LIVRÉ (#7466) : toute bête qu'un chasseur vise se trouve quelque part, se vend entière, et rend au
 * dépeçage une viande qui nourrit sans se vendre et une dépouille qui ne vaut jamais plus qu'elle. DSLF 124 l.5-24
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { VIANDE_DE_GIBIER } from '../engine/consumables';
import { toBrass } from '../engine/money';

const cat = catalogueDuProcessus();
type Objet = ReturnType<typeof objets>[number];
function objets() { return collectionDuCatalogue('trappings', cat); }
const prixDeVente = (o: Objet | undefined): number => (o?.valeurDeRevente && o.price && typeof o.price === 'object' ? toBrass(o.price) : 0);

describe('gibier livré', () => {
  const gibiers = objets().filter((o) => o.gibier);

  it('chaque bête a un prix de vente', () => {
    expect(gibiers).not.toHaveLength(0);
    expect(gibiers.filter((o) => prixDeVente(o) === 0).map((o) => o.id)).toEqual([]);
  });

  it('chaque dépouille se vend, sans dépasser le prix de sa bête', () => {
    const fautives = gibiers.filter(({ gibier, ...o }) => {
      if (!gibier?.depouille) return false;
      const prix = prixDeVente(entreeDe('trappings', gibier.depouille.id, cat));
      return prix === 0 || prix > prixDeVente(o as Objet);
    });
    expect(fautives.map((o) => o.id)).toEqual([]);
  });

  it('la viande nourrit et n’a pas de prix', () => {
    const viande = entreeDe('trappings', VIANDE_DE_GIBIER, cat);
    expect([viande?.capabilities?.isRations, viande?.price, viande?.availability]).toEqual([true, null, null]);
  });
});
