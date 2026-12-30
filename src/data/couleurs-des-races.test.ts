/**
 * Garde générique (#5415) : toute rangée des tableaux de couleur des yeux et des cheveux d'une race livrée, hors rangée
 * au choix, désigne sa couleur du nuancier, que porte la figurine de qui la tire. LDB 06 l.428-452
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';

describe('couleurs des races', () => {
  it('chaque rangée tirable des tableaux de couleur désigne sa couleur du nuancier', () => {
    const sansCouleur = collectionDuCatalogue('races', catalogueDuProcessus()).flatMap((race) =>
      (['yeux', 'cheveux'] as const).flatMap((tableau) =>
        race[tableau].entries.filter((r) => !r.choixLibre && r.couleur === undefined).map((r) => `${race.id} ${tableau} ${r.id}`)));
    expect(sansCouleur).toEqual([]);
  });
});
