/**
 * PRIX D'OFFRE — les deux tableaux de vente lus en bandes (`findTableEntryIndex`, `./tables`, #1463 L-gram-3) depuis le
 * catalogue REÇU : chaque bande rend son prix en % du prix de base, la dernière bande maritime est OUVERTE (« ou plus »),
 * une valeur qu'aucune bande ne couvre est REFUSÉE et NOMMÉE.
 */
import { describe, it, expect } from 'vitest';
import { offerPricePct, type PortProfile } from './seaVoyage';
import { sellOfferPct, type LandMarketProfile } from './landCargo';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'mer-des-griffes', page: 1 } as const;
const d10 = { n: 1, sides: 10 };

const cat = catalogueDeTest({
  'sea-cargo.json': {
    id: 'sea-cargo', type: 'sea-cargo', label: 'Commerce maritime de test', source,
    prixDuLivre: { encParPrix: 1, source },
    achat: {
      multiplicateurDeDisponibilite: 1,
      competenceDuMarchand: { d10: 1, plus: 0 }, competenceGrandPort: { d10: 1, plus: 0 },
      drVendeurAchatPartiel: 0, drVendeurSurplus: 0, source,
    },
    vente: {
      prixDOffre: [{ min: 1, max: 1, pct: -40 }, { min: 2, max: 3, pct: -10 }, { min: 4, max: null, pct: 20 }],
      cibleParTailleSansProduction: 10, bonusDeCommerce: 0,
      ragotSiProduction: { difficulty: 'intermediaire', cibleParTaille: 10, millesMin: 0 },
      ragotSiSurplus: { difficulty: 'intermediaire', cibleParTaille: 10 },
      drDuVendeur: { sansProduction: 0, demande: 0, production: 0, surplus: 0 }, pctDeBradage: 0, source,
    },
    surcharge: { pctPlafond: 100, seuilInclus: false, paliers: [], source },
    opportunite: {
      encInvestiMax: false, test: { skill: { id: 'marchandage' }, difficulty: 'intermediaire' },
      drCible: 10, tentativesMax: 1, outcomes: [], source,
    },
  },
  'land-cargo.json': {
    id: 'land-cargo', type: 'land-cargo', label: 'Commerce terrestre de test',
    prixDuLivre: { encParPrix: 1, source },
    achat: {
      multiplicateurDeDisponibilite: 1, competenceDuMarchand: { d10: 1, plus: 0 }, pctSurcoutPartiel: 0, encMin: 1,
      difficulteEvaluationVin: 'intermediaire', difficulteEvaluationVinFacile: 'accessible', seuilResistanceAlcool: 50, source,
    },
    vente: {
      cibleParTaille: 10, bonusDeCommerce: 0, pctDeBradage: 50,
      offreParRichesse: [{ min: 1, max: 2, label: 'Bande basse', pct: -30 }, { min: 3, max: 3, label: 'Bande haute', pct: 15 }],
      source,
    },
    ragot: { difficulty: 'complexe', source },
    qualiteDuVin: { die: d10, entries: [{ min: 1, max: 10, label: 'Vin de test', price: 1, source }] },
    rumeurs: { die: d10, entries: [{ id: 'rumeur-de-test', min: 1, max: 10, biens: [], desc: 'Rumeur de test', source }] },
  },
});

/** Port forgé dont la somme Richesse + Taille + Demande vaut exactement `somme`. */
const port = (somme: number): PortProfile => ({ taille: 0, richesse: somme, production: [] });
/** Lieu terrestre forgé d'Indice de richesse `richesse`. */
const lieu = (richesse: number): LandMarketProfile => ({ taille: 1, richesse, produits: [] });

describe('prix d’offre — lecture par bandes du catalogue reçu (#1463 L-gram-3)', () => {
  it('MER : chaque somme prend le prix de SA bande, la bande ouverte couvre tout au-dessus de son seuil, la somme sous la table est refusée', () => {
    expect([1, 2, 3, 4, 40].map((somme) => offerPricePct(port(somme), 'cargaison-de-test', cat))).toEqual([60, 90, 90, 120, 120]);
    expect(() => offerPricePct(port(0), 'cargaison-de-test', cat)).toThrow(/= 0, hors du tableau .* cargaison-de-test/);
  });

  it('TERRE : chaque indice prend le prix de SA bande, un indice hors des bandes est refusé en le nommant', () => {
    expect([1, 2, 3].map((richesse) => sellOfferPct(lieu(richesse), cat))).toEqual([70, 70, 115]);
    for (const richesse of [0, 4]) expect(() => sellOfferPct(lieu(richesse), cat)).toThrow(new RegExp(`Indice de richesse ${richesse} hors du tableau`));
  });
});
