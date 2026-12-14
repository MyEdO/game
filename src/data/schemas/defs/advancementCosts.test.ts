/** Les bandes de `advancementCosts.json` couvrent, table par table (clé `progression`), les Augmentations déjà achetées
 *  d'un seul tenant depuis 0 jusqu'à la borne haute de leur dernière bande. LDB 07 l.51-70 ; CRB 045 l.33-52 ; #6899 */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../validate';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';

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
const REFUS = /les bandes ne couvrent pas les Augmentations déjà achetées d'un seul tenant/;

describe('advancementCosts.json — chaque table couvre ses bandes d’un seul tenant', () => {
  it('admet une table 5e fermée à la borne haute de sa dernière bande, quelle qu’elle soit', () => {
    expect(validateDataset(FICHIER, [...BASE, bande(0, 1, '5e'), bande(2, 2, '5e')], cat)).toBeNull();
    expect(validateDataset(FICHIER, [...BASE, bande(0, 1, '5e'), bande(2, 2, '5e'), bande(3, 20, '5e')], cat)).toBeNull();
  });

  it('refuse un trou dans la table 5e, en nommant la bande', () => {
    expect(validateDataset(FICHIER, [...BASE, bande(0, 1, '5e'), bande(3, 4, '5e')], cat)).toMatch(/la bande « bande-5e-3 » commence à 3 au lieu de 2/);
  });

  it('témoin de la table de base : ouverte admise, un trou refusé', () => {
    expect(validateDataset(FICHIER, BASE, cat)).toBeNull();
    expect(validateDataset(FICHIER, [bande(0, 2), bande(4, null)], cat)).toMatch(REFUS);
  });
});
