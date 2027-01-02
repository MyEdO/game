import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { tableTotale } from '../lib/tableTotale';
import { makeRNG } from './dice';
import { auxDes, deFixe } from './dice.testkit';
import { AVAILABILITIES } from './types';
import {
  rollAvailability,
  rollStock,
  fullStock,
  dispoPct,
  type CatalogItem,
  barterRatio,
  barterRatios,
  priceAfterHalvings,
  availabilitySearchBonus,
  isTradable,
  outOfTradeReason,
  colonneDeLaTaille,
  disponibiliteEnSaison,
  disponibiliteDecalee,
} from './disponibilite';

const sourceDesSeuils = { book: 'livre-de-base', page: 290 };
const sourceDesRatios = { book: 'livre-de-base', page: 291 };
const ratio = (give: number, get: number) => ({ give, get });
type RatioDeTroc = ReturnType<typeof ratio>;
const ratiosDe = (...ratios: [RatioDeTroc, RatioDeTroc, RatioDeTroc, RatioDeTroc]) =>
  tableTotale(AVAILABILITIES, (_palier, index) => ratios[index]);
const marche: NonNullable<LivreDeTest['disponibilite.json']> = {
  id: 'disponibilite',
  type: 'disponibilite',
  label: 'Disponibilité et troc',
  dispoPct: [
    { availability: 'limitee', pct: { village: 30, ville: 60, cite: 90 }, source: sourceDesSeuils },
    { availability: 'rare', pct: { village: 15, ville: 30, cite: 45 }, source: sourceDesSeuils },
  ],
  barterRatios: [
    { give: 'commune', ratios: ratiosDe(ratio(1, 1), ratio(2, 1), ratio(4, 1), ratio(8, 1)), source: sourceDesRatios },
    { give: 'limitee', ratios: ratiosDe(ratio(1, 2), ratio(1, 1), ratio(2, 1), ratio(4, 1)), source: sourceDesRatios },
    { give: 'rare', ratios: ratiosDe(ratio(1, 4), ratio(1, 2), ratio(1, 1), ratio(2, 1)), source: sourceDesRatios },
    { give: 'exotique', ratios: ratiosDe(ratio(1, 8), ratio(1, 4), ratio(1, 2), ratio(1, 1)), source: sourceDesRatios },
  ],
  colonneParTaille: { 1: 'village', 2: 'village', 3: 'ville', 4: 'cite' },
  provenanceDeColonneParTaille: { maison: 'Configuration des colonnes de la fixture.' },
};

const catalogue = catalogueDeTest({
  'disponibilite.json': marche,
  'reglesOptionnelles.json': [{
    id: 'marche-cite-stock',
    type: 'reglesOptionnelles',
    label: 'Stock de cité',
    citation: 'LDB 59 l.34',
    maison: 'Quantité de base dans la fixture.',
    group: 'Marché',
    kind: 'param',
    default: 99,
    min: 1,
    max: 999,
  }],
});

describe('disponibilite — Disponibilité RAW (LDB 59 l.13-34, p.290-291)', () => {
  it('table RAW : Limitée 30/60/90, Rare 15/30/45', () => {
    expect(dispoPct(catalogue).limitee).toEqual({ village: 30, ville: 60, cite: 90 });
    expect(dispoPct(catalogue).rare).toEqual({ village: 15, ville: 30, cite: 45 });
  });
  it('Commune → toujours en stock (sans Test)', () => {
    const r = rollAvailability('commune', 'village', auxDes(makeRNG(1)), 0, catalogue);
    expect(r.inStock).toBe(true);
    expect(r.test).toBeUndefined();
    expect(r.qty).toBe(2); // LDB 59 l.34
  });
  it('Exotique → jamais en stock', () => {
    expect(rollAvailability('exotique', 'cite', auxDes(makeRNG(1)), 0, catalogue).inStock).toBe(false);
  });
  it('Limitée à la Ville : un seed réussit, un autre échoue ; Test exposé', () => {
    let win = -1, lose = -1;
    for (let s = 1; s < 50 && (win < 0 || lose < 0); s++) {
      const r = rollAvailability('limitee', 'ville', auxDes(makeRNG(s)), 0, catalogue);
      if (r.inStock && win < 0) win = s;
      if (!r.inStock && lose < 0) lose = s;
    }
    expect(win).toBeGreaterThan(0);
    expect(lose).toBeGreaterThan(0);
    const r = rollAvailability('limitee', 'ville', auxDes(makeRNG(win)), 0, catalogue);
    expect(r.test).toMatchObject({ target: 60 });
    expect(r.qty).toBeGreaterThanOrEqual(1); // LDB 59 l.34
  });
  it('Rare en stock : quantité = ceil(base/2) (÷2 arrondi sup.)', () => {
    let s = 1;
    while (!rollAvailability('rare', 'village', auxDes(makeRNG(s)), 0, catalogue).inStock && s < 200) s++;
    expect(rollAvailability('rare', 'village', auxDes(makeRNG(s)), 0, catalogue).qty).toBe(1);
  });
  it('rollStock : déterministe (même seed → même stock), filtre Exotique, curaté forcé', () => {
    const articles: CatalogItem[] = [
      { id: 'epee', label: 'Épée', availability: 'commune' },
      { id: 'arquebuse', label: 'Arquebuse', availability: 'rare' },
      { id: 'clavecin', label: 'Clavecin', availability: 'exotique' },
    ];
    const a = rollStock(articles, 'ville', auxDes(makeRNG(7)), [], 0, catalogue);
    const b = rollStock(articles, 'ville', auxDes(makeRNG(7)), [], 0, catalogue);
    expect(a).toEqual(b); // déterministe
    expect(a.stock.find((l) => l.id === 'epee')!.qty).toBeGreaterThan(0); // LDB 59 l.17
    expect(a.stock.find((l) => l.id === 'clavecin')).toBeUndefined(); // LDB 59 l.21
    const withCurated = rollStock(articles, 'ville', auxDes(makeRNG(7)), ['clavecin'], 0, catalogue); // curated = ids stables
    expect(withCurated.stock.find((l) => l.id === 'clavecin')!.qty).toBeGreaterThan(0); // curaté forcé
  });
  it('fullStock (système simplifié, LDB 59 l.15) : tout sauf Exotique/null en stock sans Test', () => {
    const articles: CatalogItem[] = [
      { id: 'epee', label: 'Épée', availability: 'commune' },
      { id: 'arquebuse', label: 'Arquebuse', availability: 'rare' },
      { id: 'clavecin', label: 'Clavecin', availability: 'exotique' },
      { id: 'nd', label: 'Inconnu', availability: null },
    ];
    const s = fullStock(articles, 'ville', auxDes(makeRNG(7)), [], catalogue);
    expect(s.find((l) => l.id === 'epee')!.qty).toBeGreaterThan(0);
    expect(s.find((l) => l.id === 'arquebuse')!.qty).toBeGreaterThan(0);
    expect(s.every((l) => l.test === undefined)).toBe(true); // aucun Test de Disponibilité
    expect(s.find((l) => l.id === 'clavecin')).toBeUndefined(); // LDB 59 l.21
    expect(s.find((l) => l.id === 'nd')).toBeUndefined(); // availability nulle exclue
  });
});

describe('disponibilite — recherche active (LDB 59 l.50)', () => {
  it('availabilitySearchBonus : +10 par circonstance, plafonné à +20', () => {
    expect(availabilitySearchBonus({})).toBe(0);
    expect(availabilitySearchBonus({ coherentCareer: true })).toBe(10);
    expect(availabilitySearchBonus({ diligent: true, coherentCareer: true })).toBe(20);
    expect(availabilitySearchBonus({ diligent: true, coherentCareer: true, gossipDay: true })).toBe(20); // LDB 59 l.50
  });
  it('rollAvailability : +bonus élève la cible du Test (Rare Village 15 % → 35 % à +20)', () => {
    // Un seed qui échoue à 15 % mais réussit à 35 % prouve que le bonus a bougé la cible.
    let s = 1;
    for (; s < 300; s++) {
      const base = rollAvailability('rare', 'village', auxDes(makeRNG(s)), 0, catalogue);
      const boosted = rollAvailability('rare', 'village', auxDes(makeRNG(s)), 20, catalogue);
      if (!base.inStock && boosted.inStock) break;
    }
    expect(s).toBeLessThan(300);
    expect(rollAvailability('rare', 'village', auxDes(makeRNG(s)), 20, catalogue).test).toMatchObject({ target: 35 }); // LDB 59 l.50
  });
});

describe('disponibilite — Baisse des prix : Disponibilité acheteur (LDB 59 l.60-62)', () => {
  it('chaque division par deux monte la Disponibilité d’un cran (Exotique + 2 = Limitée)', () => {
    expect(disponibiliteDecalee('exotique', -(0))).toBe('exotique');
    expect(disponibiliteDecalee('exotique', -(1))).toBe('rare');
    expect(disponibiliteDecalee('exotique', -(2))).toBe('limitee'); // LDB 59 l.62
    expect(disponibiliteDecalee('exotique', -(5))).toBe('commune');
    expect(disponibiliteDecalee('commune', -(3))).toBe('commune');
  });
  it('priceAfterHalvings : base ÷ 2^n (100 CO → 25 CO après 2 baisses)', () => {
    expect(priceAfterHalvings(240 * 100, 0)).toBe(240 * 100); // 100 CO en sous
    expect(priceAfterHalvings(240 * 100, 2)).toBe(240 * 25); // 100 CO ÷ 4 = 25 CO
  });
});

describe('disponibilite — Troc (LDB 59 l.64-76)', () => {
  it('table RATIOS DE TROC recopiée verbatim', () => {
    expect(barterRatios(catalogue).commune.exotique).toEqual([8, 1]);
    expect(barterRatios(catalogue).exotique.commune).toEqual([1, 8]);
    expect(barterRatios(catalogue).limitee.rare).toEqual([2, 1]);
    expect(barterRatios(catalogue).rare.limitee).toEqual([1, 2]);
  });
  it('barterRatio : 8 unités communes contre 1 exotique ; réflexivité même Disponibilité = 1:1', () => {
    expect(barterRatio('commune', 'exotique', catalogue)).toEqual({ give: 8, get: 1 });
    expect(barterRatio('exotique', 'commune', catalogue)).toEqual({ give: 1, get: 8 });
    expect(barterRatio('rare', 'rare', catalogue)).toEqual({ give: 1, get: 1 });
  });
});

it('retrouve les seuils, le stock de cité, la colonne et le troc propres à chaque catalogue', () => {
  const autreCatalogue = catalogueDeTest({
    ...livreDe(catalogue),
    'disponibilite.json': {
      ...marche,
      dispoPct: marche.dispoPct.map((ligne) => ligne.availability === 'limitee'
        ? { ...ligne, pct: { ...ligne.pct, village: 65 } }
        : ligne),
      barterRatios: marche.barterRatios.map((ligne) => ligne.give === 'commune'
        ? { ...ligne, ratios: { ...ligne.ratios, exotique: ratio(13, 2) } }
        : ligne),
      colonneParTaille: { ...marche.colonneParTaille, 2: 'ville' },
    },
    regles: { 'marche-cite-stock': 3 },
  });
  const articles: CatalogItem[] = [{ id: 'epee', label: 'Épée', availability: 'commune' }];
  const lecture = (cat: typeof catalogue) => ({
    test: rollAvailability('limitee', 'village', auxDes(deFixe(45)), 0, cat),
    colonne: colonneDeLaTaille(2, cat),
    stock: fullStock(articles, 'cite', auxDes(deFixe(1)), [], cat)[0].qty,
    troc: barterRatio('commune', 'exotique', cat),
  });

  const premiere = {
    test: { inStock: false, qty: 0, test: { roll: 45, target: 30 } },
    colonne: 'village',
    stock: 198,
    troc: { give: 8, get: 1 },
  };
  expect(lecture(catalogue)).toEqual(premiere);
  expect(lecture(autreCatalogue)).toEqual({
    test: { inStock: true, qty: 1, test: { roll: 45, target: 65 } },
    colonne: 'ville',
    stock: 6,
    troc: { give: 13, get: 2 },
  });
  expect(lecture(catalogue)).toEqual(premiere);
});

// LDB 59 l.34 ; MyEdO/game#7616
it('une fourniture de route est en stock au moins au nombre du réglage, sans changer le dé ni les autres articles', () => {
  const reglage = (vivres: number) => catalogueDeTest({ ...livreDe(catalogue), regles: { 'marche-route-stock': vivres }, 'reglesOptionnelles.json': [
    ...livreDe(catalogue)['reglesOptionnelles.json']!,
    { id: 'marche-route-stock', type: 'reglesOptionnelles', label: 'Vivres', citation: 'LDB 59 l.34', maison: 'Quantité de la fixture.', group: 'Marché', kind: 'param', default: 200, min: 1, max: 999 },
  ] });
  const articles: CatalogItem[] = [{ id: 'biscuit', label: 'Biscuit', availability: 'commune', deRoute: true }, { id: 'corde', label: 'Corde', availability: 'commune' }];
  const quantites = (vivres: number) => [
    fullStock(articles, 'ville', auxDes(deFixe(4)), [], reglage(vivres)), rollStock(articles, 'ville', auxDes(deFixe(4)), [], 0, reglage(vivres)).stock, rollStock(articles, 'ville', auxDes(deFixe(4)), ['biscuit'], 0, reglage(vivres)).stock,
  ].map((stock) => stock.map((l) => l.qty));
  expect(quantites(50)).toEqual([[50, 8], [50, 8], [50, 8]]);
  expect(quantites(1)).toEqual([[8, 8], [8, 8], [8, 8]]);
});

it('applique le stock de cité par défaut si la quantité du catalogue est non numérique', () => {
  const catalogueBooleen = catalogueDeTest({ ...livreDe(catalogue), regles: { 'marche-cite-stock': true } });
  const articles: CatalogItem[] = [{ id: 'epee', label: 'Épée', availability: 'commune' }];
  expect(fullStock(articles, 'cite', auxDes(deFixe(1)), [], catalogueBooleen)[0].qty).toBe(198);
});

describe('fullStock — le stock garanti (`curated`) passe outre la Disponibilité', () => {
  const articles: CatalogItem[] = [
    { id: 'clavecin', label: 'Clavecin', availability: 'exotique' },
    { id: 'nd', label: 'Inconnu', availability: null },
  ];

  it('sans curated : Exotique et absence restent exclus', () => {
    expect(fullStock(articles, 'ville', auxDes(makeRNG(7)), [], catalogue).map((l) => l.id)).toEqual([]);
  });

  it('avec curated : les deux entrent en stock, quantité ≥ 1', () => {
    const s = fullStock(articles, 'ville', auxDes(makeRNG(7)), ['clavecin', 'nd'], catalogue);
    expect(s.map((l) => l.id)).toEqual(['clavecin', 'nd']);
    expect(s.every((l) => l.qty >= 1)).toBe(true);
  });
});

/** LDB 59 l.15 ; LDB 62 l.28, l.31 ; LDB 68 l.11 */
describe('hors commerce — `isTradable` et le chemin ACHAT', () => {
  it('les 4 classes RAW sont commerçables ; « ND », null et undefined ne le sont pas', () => {
    for (const av of AVAILABILITIES) expect(isTradable(av)).toBe(true);
    expect(isTradable('ND')).toBe(false);
    expect(isTradable(null)).toBe(false);
    expect(isTradable(undefined)).toBe(false);
  });

  it('le refus porte sa RAISON, nommant l’objet', () => {
    expect(outOfTradeReason('Licence de Guilde')).toEqual({ motif: 'outOfTrade', objet: 'Licence de Guilde' });
  });

  it('manqué au dé, l’article façonné est au rayon défectueux dans la part réglée du cran qu’un Défaut rapproche ; jamais un Exotique ni l’inerte (LDB 60 l.42-44)', () => {
    const articles: CatalogItem[] = [
      { id: 'epee', label: 'Épée', availability: 'limitee', faconne: true }, { id: 'herbe', label: 'Herbe', availability: 'limitee' },
      { id: 'heaume', label: 'Heaume', availability: 'rare', faconne: true }, { id: 'relique', label: 'Relique', availability: 'exotique', faconne: true },
    ];
    const auRayon = (de: number, part: number) => rollStock(articles, 'ville', auxDes(deFixe(de)), [], 0, catalogue, part).stock.map((l) => [l.id, l.defectueux === true]);
    expect(auRayon(60, 40)).toEqual([['epee', false], ['herbe', false]]);
    expect([auRayon(61, 40), auRayon(76, 40), auRayon(77, 40)]).toEqual([[['epee', true]], [['epee', true]], []]);
    expect([auRayon(42, 40)[2], auRayon(43, 40)[2]]).toEqual([['heaume', true], undefined]);
    expect(auRayon(76, 0)).toEqual([]);
  });

  it('ACHAT : ni « ND » ni l’absence n’entrent en stock (rollStock comme fullStock)', () => {
    const articles: CatalogItem[] = [
      { id: 'epee', label: 'Épée', availability: 'commune' },
      { id: 'licence', label: 'Licence de Guilde', availability: 'ND' as unknown as null },
      { id: 'mains', label: 'Mains nues', availability: null },
    ];
    expect(rollStock(articles, 'cite', auxDes(makeRNG(3)), [], 0, catalogue).stock.map((l) => l.id)).toEqual(['epee']);
    expect(fullStock(articles, 'cite', auxDes(makeRNG(3)), [], catalogue).map((l) => l.id)).toEqual(['epee']);
  });

  it('CONTRE-ÉPREUVE : nommément `curated`, le marchand les tient — sans modulation de classe', () => {
    const articles: CatalogItem[] = [{ id: 'licence', label: 'Licence de Guilde', availability: null }];
    const s = fullStock(articles, 'village', auxDes(makeRNG(3)), ['licence'], catalogue);
    expect(s.map((l) => l.id)).toEqual(['licence']);
    expect(s[0].qty).toBe(1); // LDB 59 l.34
    expect(rollStock(articles, 'village', auxDes(makeRNG(3)), ['licence'], 0, catalogue).stock.map((l) => l.id)).toEqual(['licence']);
  });
});

describe('la Disponibilité d’une herbe hors saison (MSRC 07 l.9)', () => {
  it('hors saison, chaque classe baisse d’un cran et l’Exotique devient introuvable ; en saison ou sans saisons, rien ne change', () => {
    expect(AVAILABILITIES.map((av) => disponibiliteEnSaison(av, ['printemps'], 'automne'))).toEqual([...AVAILABILITIES.slice(1), null]);
    expect(AVAILABILITIES.map((av) => disponibiliteEnSaison(av, ['printemps', 'automne'], 'automne'))).toEqual([...AVAILABILITIES]);
    expect(AVAILABILITIES.map((av) => disponibiliteEnSaison(av, undefined, 'automne'))).toEqual([...AVAILABILITIES]);
  });
});
