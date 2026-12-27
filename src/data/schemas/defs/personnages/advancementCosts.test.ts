/** Les bandes de `advancementCosts.json` couvrent, table par table (clé `progression`), les Augmentations déjà achetées
 *  d'un seul tenant depuis 0 jusqu'à leur borne haute : ouverte au LDB, 14 au CRB. LDB 07 l.51-70 ; CRB 045 l.33-52 ; #6899 */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../../validate';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';

const FICHIER = 'advancementCosts.json';
const source = { book: 'livre-des-couts-de-test', page: 1 };
const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre des coûts de test', abbr: 'LCT', language: null, folder: null }],
});

/** Une bande de la table `progression` (absente : la table de base) de `min` à `max`, son libellé dérivé. */
const bande = (min: number, max: number | null, progression?: '5e') => ({
  id: `bande-${progression ?? 'base'}-${min}`, type: 'advancementCosts', label: max === null ? `${min}+` : max === min ? `${min}` : `${min}–${max}`,
  ...(progression ? { progression } : {}), min, max, coutCarac: 10, coutCompetence: 5, source,
});
const BASE = [bande(0, 2), bande(3, null)];
/** La table 5e d'une bande par Augmentation, de 0 à `jusqua`. */
const TABLE_5E = (jusqua: number) => Array.from({ length: jusqua + 1 }, (_, i) => bande(i, i, '5e'));
const REFUS = /les bandes ne couvrent pas les Augmentations déjà achetées d'un seul tenant/;

describe('advancementCosts.json — chaque table couvre ses bandes d’un seul tenant', () => {
  it('admet la table 5e fermée à 14, refuse qu’elle s’arrête avant ou aille au-delà (CRB 045 l.33-52)', () => {
    expect(validateDataset(FICHIER, [...BASE, ...TABLE_5E(14)], cat)).toBeNull();
    expect(validateDataset(FICHIER, [...BASE, ...TABLE_5E(13)], cat)).toMatch(/s'arrête à 13 au lieu de 14/);
    expect(validateDataset(FICHIER, [...BASE, ...TABLE_5E(15)], cat)).toMatch(REFUS);
  });

  it('refuse un trou dans la table 5e, en nommant la bande', () => {
    const troue = TABLE_5E(14).filter((b) => b.min !== 2);
    expect(validateDataset(FICHIER, [...BASE, ...troue], cat)).toMatch(/la bande « bande-5e-3 » commence à 3 au lieu de 2/);
  });

  it('témoin de la table du LDB : ouverte admise, fermée ou trouée refusée (LDB 07 l.70)', () => {
    expect(validateDataset(FICHIER, [...BASE, ...TABLE_5E(14)], cat)).toBeNull();
    expect(validateDataset(FICHIER, [bande(0, 2), bande(3, 3), ...TABLE_5E(14)], cat)).toMatch(/borne haute reste OUVERTE/);
    expect(validateDataset(FICHIER, [bande(0, 2), bande(4, null), ...TABLE_5E(14)], cat)).toMatch(REFUS);
  });
});
