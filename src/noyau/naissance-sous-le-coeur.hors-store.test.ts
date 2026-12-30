/** Un objet naît sous le cœur de sa partie : sa fiche porte à l'instance les colonnes de sa variante de cœur. #1816 ; #6968 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemsEncumbrance } from '../engine/items/charge';
import { porteeDeTir } from '../engine/items/munitions';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { weaponFromItem } from '../engine/items/lots';

const VIDE = catalogueDeTest({});
const ARME = 'arme-a-variante-de-coeur-de-test';
const GROUPE_4E = idDeFixtureSousCatalogue('weaponGroup', 'groupe-du-coeur-4e-de-test', undefined, VIDE);
const GROUPE_5E = idDeFixtureSousCatalogue('weaponGroup', 'groupe-du-coeur-5e-de-test', undefined, VIDE);

const LIVRE: LivreDeTest = {
  'trappings.json': [{
    id: ARME, type: 'trappings', label: 'Arme de test', accord: 'feminin', categorie: 'distance', subType: { id: GROUPE_4E },
    availability: null, price: null, qualities: [], damage: { plusBF: false, flat: 3 }, source: { book: 'livre-de-base', page: 1 },
    enc: 1, range: 20, hands: 1,
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 2 }, enc: 3, range: 50, hands: 2, subType: { id: GROUPE_5E } }],
  }],
};
const C4 = catalogueDeTest(LIVRE);
const C5 = composer(bibliothequeDe(C4), { regles: {}, coeur: '5e' });

/** L'arme née sous `cat`, tenue en main par un tireur, jouée par l'encombrement, la portée de tir, les mains et le Groupe. */
function jouee(cat: Catalogue) {
  const objet = itemFromTrappingById(ARME, idsDeTest, undefined, undefined, cat)!;
  const tireur = combattantDeTest({ camp: 'groupe', items: [objet] });
  const arme = weaponFromItem(objet, 'main', undefined, undefined, cat);
  return {
    instance: { enc: objet.enc, range: objet.range, hands: objet.hands, subType: objet.subType },
    encombrement: itemsEncumbrance([objet], cat),
    portee: porteeDeTir(trappingDuCatalogue(cat), tireur, arme, cat),
    mains: arme.hands,
    groupe: groupeDeLArme(arme, cat),
  };
}

describe('l’objet naît sous le cœur de la partie', () => {
  it('sous le cœur 5e, l’instance porte et joue les colonnes de la variante de cœur', () => {
    expect(jouee(C5)).toEqual({
      instance: { enc: 3, range: 50, hands: 2, subType: GROUPE_5E },
      encombrement: 3, portee: 50, mains: 2, groupe: GROUPE_5E,
    });
  });

  it('sous le cœur 4e, l’instance garde les colonnes de base', () => {
    expect(jouee(C4)).toEqual({
      instance: { enc: 1, range: 20, hands: 1, subType: GROUPE_4E },
      encombrement: 1, portee: 20, mains: 1, groupe: GROUPE_4E,
    });
  });
});
