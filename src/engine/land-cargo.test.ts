import { describe, it, expect } from 'vitest';
import {
  availabilityPct, rollFindMerchant, rollCargoQuantity, rollRandomLandCargo,
  rollWineQuality, landCargoBasePrice, wineEvalDifficulty, wineEvalReveal, rollMerchantSkill, sellDemandTarget,
  sellOfferPct, landDumpingPct, rollTradeRumour, biensDeLaRumeur, minCargoEnc, partialSurchargePct, gossipRule,
  tradeRumourApplies, tradeRumourMult, type LandMarketProfile, type TradeRumour,
} from './landCargo';
import { cargoTotalEnc, findCargoById, removeCargo } from './cargo';
import type { RNG } from './dice';
import { deMax, desEnSuite } from './dice.testkit';
import { lieuDeTest } from './lieuDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { schema } from '../data/schemas/defs/land-cargo';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const seq = (...vals: number[]): RNG => desEnSuite(vals, { boucle: true, borne: true });

const source = { book: 'mort-sur-le-reik-compagnon', page: 72 } as const;
const d100 = { n: 1, sides: 100 };

const document = {
  id: 'land-cargo',
  type: 'land-cargo',
  label: 'Cargaison terrestre',
  prixDuLivre: { encParPrix: 10, source },
  achat: {
    multiplicateurDeDisponibilite: 10,
    competenceDuMarchand: { d10: 2, plus: 30 },
    pctSurcoutPartiel: 10,
    encMin: 10,
    difficulteEvaluationVin: 'intermediaire',
    difficulteEvaluationVinFacile: 'accessible',
    seuilResistanceAlcool: 50,
    source,
  },
  vente: {
    cibleParTaille: 10,
    bonusDeCommerce: 30,
    pctDeBradage: 50,
    offreParRichesse: [
      { min: 1, max: 1, label: 'Misérable', pct: -50 },
      { min: 2, max: 2, label: 'Pauvre', pct: -20 },
      { min: 3, max: 3, label: 'Moyen', pct: 0 },
      { min: 4, max: 4, label: 'Animé', pct: 5 },
      { min: 5, max: 5, label: 'Prospère', pct: 10 },
    ],
    source: { ...source, page: 74 },
  },
  ragot: { difficulty: 'complexe', source: { ...source, page: 74 } },
  qualiteDuVin: {
    die: { n: 1, sides: 10 },
    entries: [
      { min: 1, max: 1, label: 'Médiocre', price: 0.5, source },
      { min: 2, max: 3, label: 'Passable', price: 1, source },
      { min: 4, max: 5, label: 'Moyen', price: 1.5, source },
      { min: 6, max: 7, label: 'Bon', price: 3, source },
      { min: 8, max: 9, label: 'Excellent', price: 6, source },
      { min: 10, max: 10, label: 'Supérieur', price: 12, source },
    ],
  },
  rumeurs: {
    die: d100,
    entries: [
      { id: 'rumeur-de-fixture', min: 1, max: 5, biens: ['produits-de-luxe-terre', 'vin-eau-de-vie', 'vivres'], desc: 'Rumeur de la fixture', source: { ...source, page: 78 } },
    ],
  },
} satisfies Catalogue['land-cargo.json'];

type Colonne = NonNullable<LivreDeTest['cargaisons-aleatoires.json']>[number];
const marchandisesTerrestres = [
  'vivres', 'armement', 'produits-de-luxe-terre', 'metal', 'bois-terre', 'vin-eau-de-vie', 'laine-terre',
] as const satisfies readonly Colonne['entries'][number]['id'][];

const cargaisons: NonNullable<LivreDeTest['cargoes.json']> = [
  { id: 'vivres', type: 'cargoes', voie: 'terre', label: 'Vivres', price: { printemps: 1, ete: 0.5, automne: 0.25, hiver: 0.5 }, source },
  { id: 'armement', type: 'cargoes', voie: 'terre', label: 'Armement', price: { printemps: 12, ete: 10, automne: 8, hiver: 10 }, source },
  { id: 'produits-de-luxe-terre', type: 'cargoes', voie: 'terre', label: 'Produits de luxe', price: { printemps: 50, ete: 50, automne: 50, hiver: 50 }, source },
  { id: 'metal', type: 'cargoes', voie: 'terre', label: 'Métal', price: { printemps: 8, ete: 8, automne: 8, hiver: 8 }, source },
  { id: 'bois-terre', type: 'cargoes', voie: 'terre', label: 'Bois', price: { printemps: 3, ete: 1.5, automne: 2, hiver: 3.5 }, source },
  { id: 'vin-eau-de-vie', type: 'cargoes', voie: 'terre', label: 'Vin', wine: true, price: { printemps: 3, ete: 3, automne: 3, hiver: 3 }, source },
  { id: 'laine-terre', type: 'cargoes', voie: 'terre', label: 'Laine', price: { printemps: 1, ete: 1.5, automne: 2, hiver: 3 }, source },
  { id: 'commerce-terre', type: 'cargoes', voie: 'terre', label: 'Commerce', echangeable: false, tradeHub: true, source },
];

/** MSRC 13 l.71-78 */
const colonne = (saison: Colonne['saison'], maximums: readonly number[]): Colonne => ({
  id: 'cargaisons-terre-' + saison,
  type: 'cargaisons-aleatoires',
  label: 'Cargaisons terrestres ' + saison,
  voie: 'terre',
  saison,
  die: d100,
  source,
  entries: marchandisesTerrestres.map((id, i) => ({ id, min: i === 0 ? 1 : maximums[i - 1] + 1, max: maximums[i] })),
});

const colonnes = [
  colonne('printemps', [9, 15, 20, 30, 55, 75, 100]),
  colonne('ete', [19, 23, 29, 39, 74, 85, 100]),
  colonne('automne', [35, 40, 44, 60, 80, 95, 100]),
];

const catalogueDuCommerce = ({
  documentDuCommerce = document,
  cargaisonsDisponibles = cargaisons,
}: {
  documentDuCommerce?: Catalogue['land-cargo.json'];
  cargaisonsDisponibles?: typeof cargaisons;
} = {}) => catalogueDeTest({
  'land-cargo.json': documentDuCommerce,
  'cargoes.json': cargaisonsDisponibles,
  'cargaisons-aleatoires.json': colonnes,
});
const cat = catalogueDuCommerce();

// Exemples canoniques de l'Index géographique du Reikland (MSRC 13 l.164-174).
const grunburg: LandMarketProfile = { taille: 3, richesse: 2, produits: ['commerce-terre'] };      // Ville, Richesse Moyenne
const kemperbad: LandMarketProfile = { taille: 3, richesse: 4, produits: ['armement', 'commerce-terre', 'metal', 'vin-eau-de-vie'], wineBonusEchelons: 2 };
const hameau: LandMarketProfile = { taille: 1, richesse: 1, produits: ['subsistance'] };

it('relit le barème, le Commerce, le Vin et le Ragot dans le catalogue transmis', () => {
  const autre = catalogueDuCommerce({
    cargaisonsDisponibles: cargaisons.filter(({ id }) => id !== 'commerce-terre'),
    documentDuCommerce: {
      ...document,
      prixDuLivre: { ...document.prixDuLivre, encParPrix: 5 },
      vente: {
        ...document.vente,
        cibleParTaille: 12,
        offreParRichesse: document.vente.offreParRichesse.map((ligne) => ligne.min === 2 ? { ...ligne, pct: -5 } : ligne),
      },
      ragot: { ...document.ragot, difficulty: 'accessible' },
      qualiteDuVin: {
        ...document.qualiteDuVin,
        entries: document.qualiteDuVin.entries.map((ligne) => ligne.min === 6 ? { ...ligne, label: 'Vin de la seconde fixture', price: 7 } : ligne),
      },
    },
  });

  const mesure = (sous: Catalogue) => {
    const { label, price } = rollWineQuality(seq(6), 0, sous);
    return {
      demande: sellDemandTarget(grunburg, sous),
      offre: sellOfferPct(grunburg, sous),
      label,
      price,
      ragot: gossipRule(sous).difficulty,
    };
  };
  const a = { demande: 60, offre: 80, label: 'Bon', price: 0.3, ragot: 'complexe' };
  expect(mesure(cat)).toEqual(a);
  expect(mesure(autre)).toEqual({ demande: 36, offre: 95, label: 'Vin de la seconde fixture', price: 1.4, ragot: 'accessible' });
  expect(mesure(cat)).toEqual(a);
});

describe('Commerce terrestre MSRC 13 — ACHAT (l.22-131)', () => {
  it('disponibilité : (Taille + Richesse) × 10 % — Grünburg = 50 % (l.164)', () => {
    expect(availabilityPct(grunburg, cat)).toBe(50);
    expect(availabilityPct(hameau, cat)).toBe(20);
  });

  it('Emplacement « Commerce » lance DEUX fois (l.28) : locale + cargaison aléatoire', () => {
    const r = rollFindMerchant(grunburg, seq(23, 90), cat); // 23 ≤ 50 trouvé ; 90 > 50 pas de 2ᵉ
    expect(r).toMatchObject({ pct: 50, localRoll: 23, localFound: true, randomRoll: 90, randomFound: false });
    const noCommerce = rollFindMerchant(hameau, seq(10), cat);
    expect(noCommerce.randomRoll).toBeUndefined(); // un seul jet hors Commerce
  });

  it('taille de cargaison : (Taille+Richesse) × [d100 arrondi dizaine sup.] — Grünburg d100 46 → 50 × 5 = 250 (l.168)', () => {
    expect(rollCargoQuantity(grunburg, seq(46)).enc).toBe(250); // Grünburg a « Commerce » mais NE tire PAS sa Richesse du Commerce → pas d'inversion
    // Centre tirant sa Richesse du Commerce (`commerceRichesse`) : on inverse le d100 (36 → 63) et on garde
    // le plus grand arrondi (l.40-42) — 70.
    const centre: LandMarketProfile = { taille: 3, richesse: 2, produits: ['commerce-terre'], commerceRichesse: true };
    expect(rollCargoQuantity(centre, seq(36)).enc).toBe(350); // max(40, 70) × 5
    // Hameau (hors commerce) : pas d'inversion — 36 → 40 × 2 = 80.
    expect(rollCargoQuantity(hameau, seq(36)).enc).toBe(80);
  });

  it('type de cargaison par SAISON (l.71-78) : d100 65 au printemps → Vin (l.166)', () => {
    expect(rollRandomLandCargo('printemps', seq(65), cat).id).toBe('vin-eau-de-vie');
    expect(rollRandomLandCargo('automne', seq(20), cat).id).toBe('vivres');
    expect(rollRandomLandCargo('ete', seq(90), cat).id).toBe('laine-terre');
  });

  it('prix de base par saison (l.84-91), en CO par point d’Enc : Métal = 8 CO les 10 Enc → 0,8 ; Vivres = 0,25 en automne → 0,025', () => {
    expect(landCargoBasePrice(findCargoById('metal', cat)!, 'automne', hameau, seq(), cat).basePrice).toBe(0.8);
    expect(landCargoBasePrice(findCargoById('vivres', cat)!, 'automne', hameau, seq(), cat).basePrice).toBe(0.025);
  });

  it('qualité SECRÈTE du Vin (l.91, l.97-104) : d10 6 → Bon = 3 CO les 10 Enc → 0,3 par point d’Enc ; Kemperbad +2 échelons', () => {
    expect(rollWineQuality(seq(6), 0, cat)).toMatchObject({ roll: 6, label: 'Bon', price: 0.3 });
    // Kemperbad : +2 échelons — d10 4 (Moyen, idx 2) → idx 4 = Excellent (6 CO les 10 Enc).
    expect(landCargoBasePrice(findCargoById('vin-eau-de-vie', cat)!, 'printemps', kemperbad, seq(4), cat).basePrice).toBe(0.6);
    // Le Vin ne suit PAS la colonne saisonnière : le prix vient de la table de qualité.
    expect(landCargoBasePrice(findCargoById('vin-eau-de-vie', cat)!, 'printemps', grunburg, seq(6), cat).basePrice).toBe(0.3);
  });

  it('Test d’Évaluation du Vin : Intermédiaire, ou Accessible avec Résistance à l’alcool ≥ 50 (l.95)', () => {
    expect(wineEvalDifficulty(30, cat)).toBe('intermediaire');
    expect(wineEvalDifficulty(50, cat)).toBe('accessible');
  });

  it('Révélation de la qualité du Vin (l.95) : succès → vraie qualité ; échec → fausse indication décalée du DR', () => {
    const bon = rollWineQuality(seq(6), 0, cat).qualite;
    expect([bon.rang, bon.libelles[bon.rang]]).toEqual([3, 'Bon']);
    expect(wineEvalReveal(bon, true, 2)).toBe(3);
    expect(wineEvalReveal(bon, false, -2)).toBe(5);
    expect(bon.libelles[5]).toBe('Supérieur');
    const superieur = rollWineQuality(seq(10), 0, cat).qualite;
    expect([superieur.rang, superieur.libelles[superieur.rang]]).toEqual([5, 'Supérieur']);
    expect(wineEvalReveal(superieur, false, -2)).toBe(3);
  });

  it('Marchandage : marchand 2d10+30 (l.129) ; lot partiel +10 %, mini 10 Enc (l.131)', () => {
    expect(rollMerchantSkill(seq(6, 4), cat)).toBe(40); // 6+4+30
    expect(partialSurchargePct(cat)).toBe(10);
    expect(minCargoEnc(cat)).toBe(10);
  });
});

describe('Commerce terrestre MSRC 13 — VENTE (l.133-160)', () => {
  it('Demande : Taille × 10 (+30 si Commerce) — Kemperbad = 60 % (l.172)', () => {
    expect(sellDemandTarget(kemperbad, cat)).toBe(60); // 3×10 + 30 (commerce)
    expect(sellDemandTarget(hameau, cat)).toBe(10);    // 1×10, pas de commerce
  });

  it('Mise à prix par Indice de richesse — Kemperbad, Prospère (4), à 105 % du prix de base (MSRC 13 l.174, #1664)', () => {
    expect(sellOfferPct(kemperbad, cat)).toBe(105);
    expect(sellOfferPct(hameau, cat)).toBe(50);
    expect(sellOfferPct(grunburg, cat)).toBe(80);
  });

  it('bradage : moitié du prix de base à un Lieu « Commerce » (l.160), sinon impossible', () => {
    expect(landDumpingPct(grunburg, cat)).toBe(50);
    expect(landDumpingPct(hameau, cat)).toBeNull();
  });
});

describe('Commerce terrestre MSRC 13 — dé des tables (l.97, l.283 ; #1667)', () => {
  it('la qualité du vin et la rumeur se tirent au `die` VIVANT de leur table', () => {
    const autre = catalogueDuCommerce({
      documentDuCommerce: {
        ...document,
        qualiteDuVin: { ...document.qualiteDuVin, die: { n: 1, sides: 1 } },
        rumeurs: { ...document.rumeurs, die: { n: 1, sides: 5 } },
      },
    });
    expect(rollWineQuality(deMax, 0, autre), 'd1 → Médiocre').toMatchObject({ roll: 1, label: 'Médiocre' });
    expect(rollTradeRumour('land-cargo.json', deMax, autre), 'd5 au max → 01-05').toMatchObject({ min: 1, max: 5 });
  });
});

describe('Commerce terrestre MSRC 13 — RUMEURS (l.176-303)', () => {
  it('une rangée du Tableau des rumeurs porte son id, unique, et désigne au moins un bien (l.283)', () => {
    const { desc: _desc, ...sansTexte } = document.rumeurs.entries[0];
    const cellule = { kind: 'cellule', sec: 'section-de-fixture', secOcc: 1, row: '01-05', col: 'Rumeur', sum: '0123456789abcdef' };
    const rangee = { ...sansTexte, descRef: { book: source.book, ch: '13', parts: [cellule] } };
    const { id: _id, ...sansId } = rangee;
    const avec = (entries: readonly object[]) => parserSousCatalogue(schema, { ...document, rumeurs: { ...document.rumeurs, entries } }, catalogueDuProcessus()).success;
    expect([avec([rangee]), avec([{ ...rangee, biens: [] }]), avec([sansId]), avec([rangee, { ...rangee, min: 6, max: 10 }])]).toEqual([true, false, false, false]);
  });

  it('tire une rumeur au d100 : ses biens sont demandés, jamais offerts', () => {
    const rum = rollTradeRumour('land-cargo.json', seq(3), cat); // 01-05
    expect(rum.biens).toEqual(['produits-de-luxe-terre', 'vin-eau-de-vie', 'vivres']);
    expect([biensDeLaRumeur(rum, 'demande'), biensDeLaRumeur(rum, 'offre')]).toEqual([rum.biens, undefined]);
  });

  it('board CROSS-LIEU (l.180) : le prix double UNIQUEMENT au Lieu désigné, pour le bien visé et la compagnie qui l’a entendue', () => {
    const [porteur, autre] = ['compagnie-a', 'compagnie-b'];
    const board: TradeRumour[] = [
      { porteur, placeId: lieuDeTest('altdorf'), biens: ['vin-eau-de-vie', 'vivres'], mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: 'rangee-de-test', heardDay: 3 },
    ];
    expect(tradeRumourApplies(board[0], porteur, lieuDeTest('altdorf'), 'vin-eau-de-vie', 'land-cargo.json')).toBe(true);
    expect(tradeRumourApplies(board[0], porteur, lieuDeTest('altdorf'), 'metal', 'land-cargo.json')).toBe(false); // bien hors rumeur
    expect(tradeRumourApplies(board[0], porteur, lieuDeTest('kemperbad'), 'vin-eau-de-vie', 'land-cargo.json')).toBe(false); // autre Lieu
    expect(tradeRumourApplies(board[0], autre, lieuDeTest('altdorf'), 'vin-eau-de-vie', 'land-cargo.json')).toBe(false); // autre compagnie
    expect(tradeRumourApplies(board[0], porteur, lieuDeTest('altdorf'), 'vin-eau-de-vie', 'contrebande.json')).toBe(false); // autre table
    expect(tradeRumourMult(board, porteur, lieuDeTest('altdorf'), 'vin-eau-de-vie')).toBe(2);
    expect(tradeRumourMult(board, porteur, lieuDeTest('altdorf'), 'metal')).toBe(1);
    expect(tradeRumourMult(board, porteur, lieuDeTest('kemperbad'), 'vin-eau-de-vie')).toBe(1);
    expect(tradeRumourMult(board, autre, lieuDeTest('altdorf'), 'vin-eau-de-vie')).toBe(1);
    expect(tradeRumourMult([], porteur, lieuDeTest('altdorf'), 'vin-eau-de-vie')).toBe(1);
  });
});

describe('Tronc commun partagé (mer + terre) — CargoLot', () => {
  it('cargoTotalEnc / removeCargo fonctionnent identiquement pour la cargaison terrestre', () => {
    const lots = [{ uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: 250, basePriceGold: 3 }, { uid: 'lot-2', cargoId: 'metal', enc: 40, basePriceGold: 8 }];
    expect(cargoTotalEnc(lots)).toBe(290);
    const r = removeCargo(lots, 'vin-eau-de-vie', 100);
    expect(r.removed).toBe(100);
    expect(cargoTotalEnc(r.lots)).toBe(190);
  });
});
