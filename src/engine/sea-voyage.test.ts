import { describe, it, expect } from 'vitest';
import {
  manannBase, applyManannFactor, addManann, rollPortEvent, rollDaysToNextEvent,
  rollRandomCargo, rollCargoAvailability, rollMerchantSkill, buySellerDR,
  sellRelation, sellChance, offerPricePct, dumpingPricePct, opportunityTradePct,
  cargoOverload, overloadNominalMaxEnc, resolveFastVoyage, profilDuMarche, alterationsDuPort, type PortProfile, type AlterationDuMarche,
} from './seaVoyage';
import { cargoBasePrice, cargoTotalEnc, removeCargo } from './cargo';
import type { RNG } from './dice';
import { deMax, desDuTest, desEnSuite } from './dice.testkit';
import { lieuDeTest } from './lieuDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const seq = (...vals: number[]): RNG => desEnSuite(vals, { boucle: true, borne: true });

const source = { book: 'livre-du-commerce-du-temoin', page: 1 };
const rangee = (id: string, min: number | null, max: number | null) => ({ id, min, max, label: `Rangée ${id}`, desc: `Rangée ${id}.`, source });
const cargaison = (id: string, price: { printemps: number; ete: number; automne: number; hiver: number } | { dice: { n: number; sides: number } }) =>
  ({ id, type: 'cargoes', label: `Cargaison ${id}`, voie: 'mer', price, source }) as const;
const prixFixe = (prix: number) => ({ printemps: prix, ete: prix, automne: prix, hiver: prix });
const tableDeSaison = (saison: 'printemps' | 'ete', entries: { id: string; min: number; max: number }[]) =>
  ({ id: `cargaisons-${saison}`, type: 'cargaisons-aleatoires', label: `Cargaisons ${saison}`, voie: 'mer', saison, die: { n: 1, sides: 100 }, source, entries }) as const;

/** Le livre du commerce maritime : l'Humeur de Manann, les Événements de port, le Voyage rapide, le commerce et ses cargaisons
 *  (MDG 15 l.21-37, l.83-129, l.309-436), aux valeurs mécaniques du chapitre. */
const cat = catalogueDeTest({
  'sea-events.json': {
    id: 'sea-events', type: 'sea-events', label: 'Événements du témoin', source,
    manann: {
      base: 0, portEventMod: 1, source,
      factors: [
        { id: 'grand-sacrifice', label: 'Sacrifice du témoin', effect: { sign: 1, dice: { n: 2, sides: 10, plus: 5 } }, source },
        { id: 'invoquer-ruine-ou-stromfels', label: 'Invocation du témoin', effect: { sign: -1, dice: { n: 5, sides: 10 } }, source },
      ],
    },
    boardEvents: { die: { n: 1, sides: 100 }, entries: [rangee('bord', null, null)] },
    fastVoyage: {
      die: { n: 1, sides: 10 }, source,
      entries: [rangee('desastreux', null, 0), rangee('ereintant', 1, 2), rangee('difficile', 3, 5), rangee('sans-encombre', 6, 9), rangee('parfait', 10, null)],
    },
    portEvents: {
      die: { n: 2, sides: 10 },
      entries: [rangee('bas', null, 8), rangee('pas-d-evenement', 9, 12), rangee('haut', 13, 20), rangee('saturation-de-produits', 21, null)],
    },
  },
  'sea-cargo.json': {
    id: 'sea-cargo', type: 'sea-cargo', label: 'Commerce du témoin', source,
    prixDuLivre: { encParPrix: 1, source },
    achat: {
      multiplicateurDeDisponibilite: 10, competenceDuMarchand: { d10: 3, plus: 40 }, competenceGrandPort: { d10: 3, plus: 55 },
      drVendeurAchatPartiel: 1, drVendeurSurplus: 1, source,
    },
    vente: {
      prixDOffre: [{ min: 1, max: 1, pct: -50 }, { min: 2, max: 2, pct: -25 }, { min: 3, max: 3, pct: -10 }, { min: 4, max: null, pct: 0 }],
      cibleParTailleSansProduction: 10, bonusDeCommerce: 30,
      ragotSiProduction: { difficulty: 'complexe', cibleParTaille: 10, millesMin: 100 },
      ragotSiSurplus: { difficulty: 'tresDifficile', cibleParTaille: 5 },
      drDuVendeur: { sansProduction: 1, demande: 1, production: -2, surplus: -3 }, pctDeBradage: 25, source,
    },
    surcharge: { pctPlafond: 150, paliers: [], source },
    opportunite: {
      encInvestiMax: true, test: { skill: { id: 'marchandage' }, difficulty: 'complexe' }, drCible: 10, tentativesMax: 3,
      outcomes: [
        { on: 'echec', manquantMin: 6, pct: -100 }, { on: 'echec', pct: -50 },
        { on: 'reussite', pct: 10 }, { on: 'reussite', drSupplementaireMin: 6, pct: 20 },
      ],
      source,
    },
  },
  'cargoes.json': [
    cargaison('cereales-temoin', { printemps: 2, ete: 1, automne: 0.5, hiver: 1 }),
    cargaison('laine-temoin', prixFixe(1)),
    cargaison('vin-temoin', { dice: { n: 3, sides: 10 } }),
    cargaison('bois-temoin', prixFixe(1)),
    cargaison('luxe-temoin', prixFixe(1)),
    cargaison('armes-temoin', prixFixe(1)),
    cargaison('sel-temoin', prixFixe(1)),
    cargaison('poisson-temoin', prixFixe(1)),
    { id: 'commerce-temoin', type: 'cargoes', label: 'Commerce du témoin', voie: 'mer', echangeable: false, tradeHub: true, source },
  ],
  'cargaisons-aleatoires.json': [
    tableDeSaison('printemps', [{ id: 'cereales-temoin', min: 1, max: 5 }, { id: 'laine-temoin', min: 6, max: 100 }]),
    tableDeSaison('ete', [{ id: 'vin-temoin', min: 1, max: 100 }]),
  ],
});

const salzenmund: PortProfile = {
  taille: 4, richesse: 4,
  production: ['bois-temoin', 'commerce-temoin'],
  surplus: { 'luxe-temoin': 1 },
  demande: { 'armes-temoin': 1, 'cereales-temoin': 1 },
};

it('le voyage rapide, les événements d’escale et l’Humeur suivent le catalogue reçu', () => {
  const rang = { id: 'temoin', min: null, max: null, desc: 'Une étape du témoin.', source };
  const catalogueDesEvenements = (label: string, base: number, modPort: number, facesRapide: number, facesPort: number) => catalogueDeTest({
    'sea-events.json': {
      id: 'sea-events', type: 'sea-events', label: 'Événements de test', source,
      manann: { base, portEventMod: modPort, source, factors: [] },
      boardEvents: { die: { n: 1, sides: 10 }, entries: [{ ...rang, label: 'Événement de bord' }] },
      fastVoyage: { die: { n: 1, sides: facesRapide }, source, entries: [{ ...rang, label: 'Voyage rapide' }] },
      portEvents: { die: { n: 2, sides: facesPort }, entries: [{ ...rang, label: `Escale ${label}` }] },
    },
  });
  const a = catalogueDesEvenements('A', 0, 1, 10, 10);
  const b = catalogueDesEvenements('B', 7, 3, 8, 6);
  for (const [cat, label, base, rapide, port] of [[a, 'A', 0, 10, 21], [b, 'B', 7, 8, 15], [a, 'A', 0, 10, 21]] as const) {
    expect(manannBase(cat).score).toBe(base);
    expect(resolveFastVoyage(0, 0, 0, deMax, cat).roll).toBe(rapide);
    const escale = rollPortEvent(4, deMax, cat);
    expect(escale).toMatchObject({ roll: port, hours: 20 });
    expect(escale.event.label.endsWith(` ${label}`)).toBe(true);
  }
});

it('la disponibilité, le Marchandage, le seuil de surcharge et le plafond de la cale suivent le catalogue reçu', () => {
  const catalogueDuCommerce = (multiplicateur: number, penalite: number, plafond: number, seuil: number) => catalogueDeTest({
    'sea-cargo.json': {
      id: 'sea-cargo', type: 'sea-cargo', label: 'Commerce de test', source,
      prixDuLivre: { encParPrix: 1, source },
      achat: {
        multiplicateurDeDisponibilite: multiplicateur,
        competenceDuMarchand: { d10: 1, plus: 0 }, competenceGrandPort: { d10: 1, plus: 0 },
        drVendeurAchatPartiel: 0, drVendeurSurplus: penalite, source,
      },
      vente: {
        prixDOffre: [{ min: 1, max: null, pct: 0 }], cibleParTailleSansProduction: 10, bonusDeCommerce: 0,
        ragotSiProduction: { difficulty: 'intermediaire', cibleParTaille: 10, millesMin: 0 },
        ragotSiSurplus: { difficulty: 'intermediaire', cibleParTaille: 10 },
        drDuVendeur: { sansProduction: 0, demande: 0, production: 0, surplus: 0 }, pctDeBradage: 0, source,
      },
      surcharge: { pctPlafond: plafond, paliers: [{ id: 'surcharge-de-test', pctDepuis: seuil, label: 'Surcharge de test', mMod: -1, drDeManoeuvre: -1 }], source },
      opportunite: {
        encInvestiMax: false, test: { skill: { id: 'marchandage' }, difficulty: 'intermediaire' },
        drCible: 10, tentativesMax: 1, outcomes: [], source,
      },
    },
  });
  const a = catalogueDuCommerce(10, -1, 150, 100);
  const b = catalogueDuCommerce(5, -3, 130, 110);
  for (const [cat, disponible, dr, appareil, nominal] of [[a, 320, -1, true, 100], [b, 160, -3, false, 110], [a, 320, -1, true, 100]] as const) {
    expect(overloadNominalMaxEnc(100, 'mer', cat)).toBe(nominal);
    expect(cargoOverload(nominal, 100, 'mer', cat).palierId).toBeNull();
    expect(cargoOverload(nominal + 1, 100, 'mer', cat).palierId).toBe('surcharge-de-test');
    expect(rollCargoAvailability(salzenmund, 'bois-temoin', seq(4), cat)).toEqual({ d: 4, enc: disponible });
    expect(buySellerDR(false, true, cat)).toBe(dr);
    expect(cargoOverload(140, 100, 'mer', cat).canSail).toBe(appareil);
  }
});

describe('Humeur de Manann (MDG 15 l.83-125)', () => {
  it('chaque facteur ne s’applique qu’UNE fois par navire (l.85)', () => {
    // Grand sacrifice : +5+2d10 → dés 3 et 4 → +12.
    const a = applyManannFactor(manannBase(cat), 'grand-sacrifice', seq(3, 4), cat);
    expect(a.delta).toBe(12);
    expect(a.mood.score).toBe(12);
    const b = applyManannFactor(a.mood, 'grand-sacrifice', seq(10, 10), cat);
    expect(b.delta).toBe(0); // déjà appliqué — « les sacrifices ne sont pas cumulatifs »
    expect(b.mood.score).toBe(12);
  });

  it('facteurs négatifs : Invoquer les Puissances de la Ruine ou Stromfels = −5d10', () => {
    const a = applyManannFactor(manannBase(cat), 'invoquer-ruine-ou-stromfels', seq(2, 2, 2, 2, 2), cat);
    expect(a.delta).toBe(-10);
    expect(addManann(a.mood, 7).score).toBe(-3); // delta libre d'événement
  });
});

describe('événements de bord & de port (MDG 15 l.89 + l.127-129)', () => {
  it('le délai du prochain événement de bord est un d10 (l.89)', () => {
    expect(rollDaysToNextEvent(seq(7))).toBe(7);
  });

  it('port : 2d10 ±1 selon le signe de l’Humeur ; l’événement survient dans les 2d10 heures', () => {
    const e = rollPortEvent(-10, seq(5, 5, 3, 4), cat); // 5+5−1 = 9 → « Pas d'événement » (9-12)
    expect(e.roll).toBe(9);
    expect(e.event.id).toBe('pas-d-evenement');
    expect(e.hours).toBe(7);
    const f = rollPortEvent(15, seq(10, 10, 1, 1), cat); // 10+10+1 = 21 → Saturation
    expect(f.roll).toBe(21);
    expect(f.event.id).toBe('saturation-de-produits');
  });
});

describe('longs voyages très rapides (MDG 15 l.21-37)', () => {
  it('d10 seul → le palier suit la table (6-9 = sans encombre, ≥10 = parfait)', () => {
    expect(resolveFastVoyage(0, 0, 0, seq(7), cat).palier.id).toBe('sans-encombre'); // 7 ∈ [6,9]
    expect(resolveFastVoyage(0, 0, 0, seq(10), cat).palier.id).toBe('parfait'); // 10 ∈ [10,+]
    expect(resolveFastVoyage(0, 0, 0, seq(4), cat).palier.id).toBe('difficile'); // 4 ∈ [3,5]
  });

  it('−1 par semaine en mer (l.28) : deux semaines abaissent un d10 de 1 à −1 → désastreux', () => {
    const r = resolveFastVoyage(0, 0, 2, seq(1), cat); // 1 − 2 semaines = −1
    expect(r.result).toBe(-1);
    expect(r.palier.id).toBe('desastreux'); // ≤ 0
  });

  it('dizaine SIGNÉE de l’Humeur de Manann (l.26) : +30 → +3, −23 → −2', () => {
    expect(resolveFastVoyage(0, 30, 0, seq(7), cat).manannTens).toBe(3);
    expect(resolveFastVoyage(0, 30, 0, seq(7), cat).result).toBe(10); // 7 + 3 → parfait
    expect(resolveFastVoyage(0, 30, 0, seq(7), cat).palier.id).toBe('parfait');
    expect(resolveFastVoyage(0, -23, 0, seq(5), cat).manannTens).toBe(-2);
    expect(resolveFastVoyage(0, -23, 0, seq(5), cat).result).toBe(3); // 5 − 2 → difficile
  });

  it('les DR du Test de Rude épreuve s’ajoutent (l.28) : +5 DR remonte un d10 raté', () => {
    expect(resolveFastVoyage(5, 0, 0, seq(1), cat).result).toBe(6); // 1 + 5 DR → sans encombre
    expect(resolveFastVoyage(5, 0, 0, seq(1), cat).palier.id).toBe('sans-encombre');
    expect(resolveFastVoyage(-4, 0, 0, seq(5), cat).result).toBe(1); // 5 − 4 DR → éreintant [1,2]
    expect(resolveFastVoyage(-4, 0, 0, seq(5), cat).palier.id).toBe('ereintant');
  });
});

describe('marché d’un port altéré (MDG 15 l.253, l.259, l.263)', () => {
  const alteration = (a: Partial<AlterationDuMarche>): AlterationDuMarche => ({ placeId: 'P', jusqua: 'escale', ...a } as AlterationDuMarche);

  it('Pénuries : la Production n’est plus disponible, le Surplus passe en Production, les marqueurs restent (l.253)', () => {
    const p = profilDuMarche(salzenmund, [alteration({ colonnes: 'penurie' })], cat);
    expect(p.production).toEqual(['commerce-temoin', 'luxe-temoin']);
    expect(p.surplus).toEqual({});
    expect(p.demande).toEqual(salzenmund.demande);
  });

  it('Saturation : la Production passe en Surplus à +1, le Surplus double (l.263)', () => {
    const p = profilDuMarche({ ...salzenmund, surplus: { 'luxe-temoin': 2 } }, [alteration({ colonnes: 'saturation' })], cat);
    expect(p.production).toEqual(['commerce-temoin']);
    expect(p.surplus).toEqual({ 'bois-temoin': 1, 'luxe-temoin': 4 });
  });

  it('Rumeurs commerciales : la Demande de la cargaison croît, absente elle naît (l.259)', () => {
    const p = profilDuMarche(salzenmund, [alteration({ demande: { cargoId: 'armes-temoin', delta: 2 } }), alteration({ demande: { cargoId: 'sel-temoin', delta: 2 } })], cat);
    expect(p.demande).toEqual({ 'armes-temoin': 3, 'cereales-temoin': 1, 'sel-temoin': 2 });
    expect(sellChance(p, 'sel-temoin', 0, cat).cible).toBeGreaterThan(sellChance(salzenmund, 'sel-temoin', 0, cat).cible);
  });

  it('seules les altérations du port et encore actives comptent', () => {
    const liste = [alteration({ colonnes: 'penurie' }), alteration({ placeId: lieuDeTest('Q'), colonnes: 'saturation' }), alteration({ jusqua: 100, demande: { cargoId: 'sel-temoin', delta: 2 } })];
    expect(alterationsDuPort(liste, lieuDeTest('P'), 99)).toHaveLength(2);
    expect(alterationsDuPort(liste, lieuDeTest('P'), 100)).toEqual([liste[0]]);
  });
});

describe('commerce maritime (MDG 15 l.309-436)', () => {
  it('cargaison aléatoire par SAISON (l.402-418) : d100 50 → Laine au printemps, Vin en été', () => {
    expect(rollRandomCargo('printemps', seq(50), cat).id).toBe('laine-temoin');
    expect(rollRandomCargo('ete', seq(50), cat).id).toBe('vin-temoin');
  });

  it('prix de base par saison ; le Vin roule 3d10 CO (l.429/436)', () => {
    const ble = rollRandomCargo('printemps', seq(3), cat);
    expect(ble.id).toBe('cereales-temoin');
    expect(cargoBasePrice(ble, 'printemps', desDuTest, cat)).toBe(2);
    expect(cargoBasePrice(ble, 'automne', desDuTest, cat)).toBe(0.5);
    const vin = rollRandomCargo('ete', seq(50), cat);
    expect(cargoBasePrice(vin, 'ete', seq(4, 5, 6), cat)).toBe(15);
  });

  it('disponibilité (l.323-331) : (Taille + Richesse + Surplus) × 1d10 × 10 ; d10 = 1 → rien — exemple Salzenmund l.329-331', () => {
    expect(rollCargoAvailability(salzenmund, 'bois-temoin', seq(4), cat).enc).toBe(320); // (4+4) × 40
    expect(rollCargoAvailability(salzenmund, 'luxe-temoin', seq(4), cat).enc).toBe(360); // (4+4+1) × 40
    expect(rollCargoAvailability(salzenmund, 'bois-temoin', seq(1), cat).enc).toBe(0);
  });

  it('marchand : 3d10+40, Négociateur sur deux 10 ; Marienburg/Lothern 3d10+55, un seul 10 suffit (l.337/349)', () => {
    expect(rollMerchantSkill(false, seq(10, 10, 2), cat)).toEqual({ value: 62, negotiator: true });
    expect(rollMerchantSkill(false, seq(10, 3, 2), cat)).toEqual({ value: 55, negotiator: false });
    expect(rollMerchantSkill(true, seq(10, 3, 2), cat)).toEqual({ value: 70, negotiator: true });
  });

  it('+DR du vendeur à l’achat : lot partiel +1, Surplus +1 (l.339-341)', () => {
    expect(buySellerDR(true, true, cat)).toBe(2);
    expect(buySellerDR(false, false, cat)).toBe(0);
  });

  it('vente (l.355-397) : relation du port au bien → nombre visé + DR du vendeur', () => {
    // Salzenmund a « commerce » en Production → toujours 'sansProduction' ; armes en Demande +1.
    expect(sellRelation(salzenmund, 'bois-temoin', cat)).toBe('sansProduction');
    const armes = sellChance(salzenmund, 'armes-temoin', 500, cat);
    expect(armes.ragot).toBeNull();
    expect(armes.cible).toBe(80); // (4 + 1) × 10 + 30 (commerce)
    expect(armes.drDuVendeur).toBe(2); // +1 sansProduction/commerce, +1 Demande
    // Port producteur SANS commerce : Ragot Complexe, Taille × 10 ; à moins de 100 milles → traité en Surplus.
    const producer: PortProfile = { taille: 3, richesse: 3, production: ['poisson-temoin'] };
    const far = sellChance(producer, 'poisson-temoin', 500, cat);
    expect(far.ragot?.difficulty).toBe('complexe');
    expect(far.cible).toBe(30);
    expect(far.drDuVendeur).toBe(-2);
    const near = sellChance(producer, 'poisson-temoin', 50, cat);
    expect(near.ragot?.difficulty).toBe('tresDifficile'); // l.368 : « comme … un Surplus »
    expect(near.cible).toBe(15);
    expect(near.drDuVendeur).toBe(-3);
  });

  it('prix d’offre (l.374-383) : Richesse+Taille+Demande ≥ 4 → 100 % ; 2 → 75 % ; brader = 25 % (l.399)', () => {
    expect(offerPricePct(salzenmund, 'armes-temoin', cat)).toBe(100);
    const hamlet: PortProfile = { taille: 1, richesse: 1, production: [] };
    expect(offerPricePct(hamlet, 'bois-temoin', cat)).toBe(75);
    expect(dumpingPricePct(salzenmund, 'laine-temoin', cat)).toBe(25); // « commerce » en Production
    expect(dumpingPricePct(hamlet, 'laine-temoin', cat)).toBeNull();
  });

  it('commerce d’opportunité (l.276-286) : échec de 6 DR → 0 % ; échec → 50 % ; succès → 110 % ; +6 DR → 120 %', () => {
    expect(opportunityTradePct(4, cat)).toBe(0);
    expect(opportunityTradePct(7, cat)).toBe(50);
    expect(opportunityTradePct(12, cat)).toBe(110);
    expect(opportunityTradePct(16, cat)).toBe(120);
  });

  it('cargaison embarquée : total d’Enc, retrait par lots (avaries d’événement)', () => {
    const lots = [{ uid: 'lot-1', cargoId: 'bois-temoin', enc: 100, basePriceGold: 1.5 }, { uid: 'lot-2', cargoId: 'bois-temoin', enc: 40, basePriceGold: 1 }, { uid: 'lot-3', cargoId: 'sel-temoin', enc: 20, basePriceGold: 2 }];
    expect(cargoTotalEnc(lots)).toBe(160);
    expect(cargoTotalEnc(lots, 'bois-temoin')).toBe(140);
    const r = removeCargo(lots, 'bois-temoin', 120);
    expect(r.removed).toBe(120);
    expect(cargoTotalEnc(r.lots)).toBe(40);
    expect(r.lots).toHaveLength(2); // bois 20 + sel 20
  });
});
