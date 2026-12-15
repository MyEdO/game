import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Availability } from '../engine/types';
import { projeter } from '../hote/projection';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { familleDeLArticle, rangDeRarete } from './marchandEnVue';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';

const ARTICLE = 'article-prive-de-projection';
const source = { book: 'livre-de-base', page: 291 };

function catalogueDuMarchand(label: string, availability: Availability, famille: string): Catalogue {
  const commun = catalogueDuBanc();
  return catalogueDeTest({
    'reglesOptionnelles.json': commun['reglesOptionnelles.json'],
    'calendarMonths.json': commun['calendarMonths.json'],
    'calendarWeekdays.json': commun['calendarWeekdays.json'],
    'calendarIntercalary.json': commun['calendarIntercalary.json'],
    'calendarPhases.json': commun['calendarPhases.json'],
    'trappings.json': [{
      type: 'trappings', accord: 'masculin', id: ARTICLE, label, categorie: 'trapping', subType: null, qualities: [],
      availability, price: { gold: 0, silver: 0, brass: 30 }, source,
    }],
    'merchantFamilies.json': [
      { type: 'merchantFamilies', id: famille, label: famille, match: { categorie: 'trapping' } },
      { type: 'merchantFamilies', id: 'divers-de-projection', label: 'Divers du banc', match: {} },
    ],
  });
}

const a = catalogueDuMarchand('Article du banc A', 'commune', 'famille-du-banc-a');
const b = catalogueDuMarchand('Article du banc B', 'rare', 'famille-du-banc-b');

describe('classement et choix du marchand sous le catalogue reçu', () => {
  it('classe le même article par sa disponibilité et sa famille dans chaque catalogue', () => {
    const projection = (cat: Catalogue) => [rangDeRarete(ARTICLE, cat), familleDeLArticle(ARTICLE, cat)];

    expect(projection(a)).toEqual([0, 'famille-du-banc-a']);
    expect(projection(b)).toEqual([2, 'famille-du-banc-b']);
    expect(projection(a)).toEqual([0, 'famille-du-banc-a']);
  });

  it('nomme le même article du panier sous le catalogue passé au réglage', () => {
    const { getState } = ouvrirLeBanc({
      etat: {
        merchant: {
          entityId: 'marchand-du-banc', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'marchand-du-banc', settlement: 'ville', resaleRate: 0.5,
          stock: [], cart: [{ id: ARTICLE, qty: 1 }], bargainLocked: false,
        },
      },
    });
    const lecture = (cat: Catalogue) =>
      reglageDuChoixDeFenetre(getState(), 'marchand', 'oterDuPanier', undefined, cat).valeurs;

    expect(lecture(a)).toEqual([{ valeur: ARTICLE, libelle: 'Article du banc A', refus: null }]);
    expect(lecture(b)).toEqual([{ valeur: ARTICLE, libelle: 'Article du banc B', refus: null }]);
    expect(lecture(a)).toEqual([{ valeur: ARTICLE, libelle: 'Article du banc A', refus: null }]);
  });

  it('projette le panier de l’hôte avec le catalogue courant du même banc', () => {
    const banc = ouvrirLeBanc({
      catalogue: a,
      etat: {
        merchant: {
          entityId: 'marchand-du-banc', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'marchand-du-banc', settlement: 'ville', resaleRate: 0.5,
          stock: [], cart: [{ id: ARTICLE, qty: 1 }], bargainLocked: false,
        },
      },
    });
    const a0 = banc.getState();
    banc.recomposer(b);
    const bEtat = banc.getState();
    banc.recomposer(a);
    const a1 = banc.getState();

    ouvrirLeBanc({ catalogue: b });
    const panier = (etat: typeof a0) =>
      projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }).marchand?.panier.lignes;
    const panierInitial = panier(a0);
    expect(panierInitial).toMatchObject([{ id: ARTICLE, nom: 'Article du banc A' }]);
    expect(panier(bEtat)).toMatchObject([{ id: ARTICLE, nom: 'Article du banc B' }]);
    expect(panier(a1)).toEqual(panierInitial);
  });
});
