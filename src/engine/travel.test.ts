import { SANS_ISSUE } from './journal.testkit';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { Characteristics, Combatant, ItemInstance } from './types';
import { makeRNG } from './dice';
import { stacks } from './conditions';
import {
  partyWalkSpeed, travelSpeed, travelPlanCalc, transportCost, billetImplicite, classeLaMoinsChere, prixParPassager, forcedMarchTest, applyTravelFatigue,
  vehicleTravel, travelModeLabels, TRAVEL_DEFAULTS, distanceDeRoute, libelleDeDistance,
} from './travel';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { optionsDuNoeud } from '../data/schemas/grammaire/meta';
import { modesDeVoyageReservesSchema } from '../data/schemas/grammaire/route';
import { toBrass } from './money';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';

const chars = (E = 30): Characteristics => ({
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});

function hero(opts: { id?: string; movement?: number; enc?: number; endurance?: number; dead?: boolean } = {}): Combatant {
  const enc = opts.enc ?? 0;
  const items: ItemInstance[] = enc > 0 ? [{ uid: 'x', label: 'charge', kind: 'misc', qualities: [], enc, equipped: false }] : [];
  return blessuresSurLeProfil({
    id: opts.id ?? 'c', label: opts.id ?? 'Test', kind: 'heros',
    characteristics: chars(opts.endurance),
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items, skills: [], talents: [], movement: opts.movement ?? 4, dead: opts.dead,
  });
}

const vehiculeDeTest = (id: string, label: string, mouvement: number, tarif: number) => ({
  id, type: 'vehicles' as const, label, source: { book: 'livre-de-base', page: 261 },
  travel: { movement: mouvement, classes: [{ id: 'ordinaire', label: 'Ordinaire', brassPerKm: tarif }] },
});

it('le véhicule, sa vitesse et son billet proviennent du même catalogue reçu', () => {
  const catalogueDeLaDiligence = (label: string, mouvement: number, tarif: number) => catalogueDeTest({
    'vehicles.json': [vehiculeDeTest('diligence', label, mouvement, tarif)],
  });
  const a = catalogueDeLaDiligence('Diligence A', 6, 8);
  const b = catalogueDeLaDiligence('Diligence B', 4, 3);
  for (const [cat, label, mouvement, tarif] of [[a, 'Diligence A', 6, 8], [b, 'Diligence B', 4, 3], [a, 'Diligence A', 6, 8]] as const) {
    expect(travelModeLabels(cat).diligence).toBe(label);
    expect(travelSpeed([], [], 'diligence', undefined, undefined, cat)).toBe(mouvement);
    expect(Object.values(billetImplicite(5, 'diligence', cat)!.prix)).toEqual(
      vehicleTravel('diligence', cat)!.classes.map(() => tarif * 5),
    );
  }
});

describe('libellés des modes de voyage', () => {
  it('place les modes réservés en tête et lit les libellés du catalogue reçu', () => {
    const barque = vehiculeDeTest('__proto__', 'Barque de passage', 5, 3);
    const collision = vehiculeDeTest('pied', 'Autre libellé', 4, 0);
    const cat = catalogueDeTest({ 'vehicles.json': [barque, collision] });
    const entrees = Object.entries(travelModeLabels(cat));
    expect(entrees.slice(0, 3)).toEqual(optionsDuNoeud(modesDeVoyageReservesSchema));
    expect(entrees).toContainEqual([barque.id, barque.label]);
  });
});

describe('vitesse de voyage (LDB 51 l.193 : Déplacement = km/h, le plus lent du groupe)', () => {
  it('à pied : Mouvement effectif le plus lent du groupe', () => {
    expect(partyWalkSpeed([hero({ id: 'a', movement: 4 }), hero({ id: 'b', movement: 3 })])).toBe(3);
  });
  it('le Mouvement effectif tient compte de l’Encombrement (palier 1 : M4 → 3)', () => {
    expect(partyWalkSpeed([hero({ movement: 4, enc: 8 })])).toBe(3);
  });
  it('un mort ne ralentit pas le groupe', () => {
    expect(partyWalkSpeed([hero({ id: 'a', movement: 4 }), hero({ id: 'b', movement: 1, dead: true })])).toBe(4);
  });
  it('diligence M6 / barge M8 (l.210-215), override modèle rapide (M+1, l.208)', () => {
    expect(travelSpeed([hero()], [], 'diligence')).toBe(6);
    expect(travelSpeed([hero()], [], 'barge-fluviale')).toBe(8);
    expect(travelSpeed([hero()], [], 'diligence', 7)).toBe(7);
  });
});

describe('travelPlanCalc (LDB 51 l.195 : 6 h/jour sans Test)', () => {
  it('24 km à 4 km/h, 6 h/j → 1 journée pleine', () => {
    const p = travelPlanCalc(24, 4, 6)!;
    expect(p.days).toBe(1);
    expect(p.hoursLastDay).toBe(6);
    expect(p.travelMinutes).toBe(360);
  });
  it('30 km à 4 km/h, 6 h/j → 2 jours, dernier jour 1 h 30', () => {
    const p = travelPlanCalc(30, 4, 6)!;
    expect(p.days).toBe(2);
    expect(p.hoursLastDay).toBeCloseTo(1.5);
  });
  it('marche forcée (10 h/j) : 30 km à 4 km/h → 1 jour de 7 h 30', () => {
    const p = travelPlanCalc(30, 4, 10)!;
    expect(p.days).toBe(1);
    expect(p.hoursLastDay).toBeCloseTo(7.5);
  });
  it('entrées invalides → null', () => {
    expect(travelPlanCalc(0, 4, 6)).toBeNull();
    expect(travelPlanCalc(10, 0, 6)).toBeNull();
  });
});

describe('transportCost — billet implicite (LDB 51 l.178 : prix par km par passager)', () => {
  const implicite = (km: number, mode: string) => billetImplicite(km, mode)!;
  it('diligence Intérieur 2 sous/km : 10 km × 4 passagers = 80 sous', () => {
    expect(toBrass(transportCost(implicite(10, 'diligence'), 'interieur', [100, 100, 100, 100]))).toBe(80);
  });
  it('diligence Extérieur 1 sou/km ; barge Cabine 5 / Pont 2', () => {
    expect(toBrass(transportCost(implicite(10, 'diligence'), 'exterieur', [100]))).toBe(10);
    expect(toBrass(transportCost(implicite(10, 'barge-fluviale'), 'cabine', [100]))).toBe(50);
    expect(toBrass(transportCost(implicite(10, 'barge-fluviale'), 'pont', [100]))).toBe(20);
  });
  it('km fractionnaires arrondis au sou supérieur', () => {
    expect(toBrass(transportCost(implicite(2.5, 'diligence'), 'exterieur', [100]))).toBe(3);
  });
  it('classe absente du tarif → la moins chère (Extérieur)', () => {
    expect(classeLaMoinsChere(implicite(10, 'diligence'))).toBe('exterieur');
    expect(toBrass(transportCost(implicite(10, 'diligence'), '', [100]))).toBe(10);
  });
  it('mode « mer » (navire de campagne, pas un passage payant à la classe) → aucun billet, jamais de throw', () => {
    expect(billetImplicite(100, 'mer')).toBeNull();
  });
  it('sans paliers, le Marchandage gagné applique la remise RAW (LDB 59 l.43)', () => {
    expect(prixParPassager(implicite(100, 'diligence'), 'exterieur', { won: true, drNet: 1, negotiator: false })).toBe(90);
    expect(prixParPassager(implicite(100, 'diligence'), 'exterieur', { won: false, drNet: 3, negotiator: true })).toBe(100);
    expect(prixParPassager(implicite(100, 'diligence'), 'exterieur', { won: true, drNet: 6, negotiator: true })).toBe(70);
  });
});

describe('forcedMarchTest (LDB 51 l.195 : Test de Résistance ou Exténué, +1 si Encombré)', () => {
  /** Les faits que la marche forcée applique à `c` : exactement son fait d'Exténué de `n`, sinon rien. */
  const extenueDe = (c: Combatant, n: number) => (n ? [{ sorte: 'fait', fait: { genre: 'etat', cible: c.id, id: 'extenue', valeur: n } }] : []);
  it('échec non surchargé : son jet, puis le fait de +1 Exténué', () => {
    const c = hero({ endurance: 1 }); // Résistance ≈ 1 ; jet 53 (seed 6) → échec hors bande auto 01-05
    const r = forcedMarchTest(c, makeRNG(6), SANS_ISSUE)!;
    expect(r.entree).toEqual(expect.objectContaining({ sorte: 'jet', reussi: false, contexte: { id: 'marcheForcee' } }));
    expect(r.applique).toMatchObject(extenueDe(c, 1));
    expect(stacks(c, 'extenue')).toBe(1);
    expect(r.d.success).toBe(false); // le jet est exposé pour la ligne de jet du recap
  });
  it('échec surchargé : le fait de +2 Exténué', () => {
    const c = hero({ endurance: 1, enc: 8 });
    const r = forcedMarchTest(c, makeRNG(6), SANS_ISSUE)!; // jet 53 → échec
    expect(r.applique).toMatchObject(extenueDe(c, 2));
    expect(stacks(c, 'extenue')).toBe(2);
  });
  it('réussite : aucun fait', () => {
    const c = hero({ endurance: 100 });
    const r = forcedMarchTest(c, makeRNG(7), SANS_ISSUE)!;
    expect(r.applique).toEqual([]);
    expect(stacks(c, 'extenue')).toBe(0);
  });
});

describe('applyTravelFatigue (LDB 61 l.35-48 : Exténué par journée de voyage selon la surcharge)', () => {
  it('non surchargé : rien', () => {
    const c = hero();
    expect(applyTravelFatigue(c)).toEqual([]);
    expect(stacks(c, 'extenue')).toBe(0);
  });
  it('palier 1 → +1 Exténué ; palier 2 → +2', () => {
    const c1 = hero({ enc: 8 });
    applyTravelFatigue(c1);
    expect(stacks(c1, 'extenue')).toBe(1);
    const c2 = hero({ enc: 14 });
    applyTravelFatigue(c2);
    expect(stacks(c2, 'extenue')).toBe(2);
  });
});

describe('défauts RAW', () => {
  it('6 h/jour, seuil de péripétie 8, diligence M6 2/1 sous, barge M8 5/2 sous', () => {
    expect(TRAVEL_DEFAULTS.hoursPerDay).toBe(6);
    expect(TRAVEL_DEFAULTS.perilDie).toBe(8);
    expect(vehicleTravel('diligence')!.movement).toBe(6);
    expect(vehicleTravel('barge-fluviale')!.movement).toBe(8);
  });
});

describe('unité de distance (#231 : MapRoute.km porte des MILLES en route sea)', () => {
  it('distanceDeRoute garde la valeur exacte : terrestre en km, maritime en milles', () => {
    expect(distanceDeRoute(18.6, false)).toEqual({ valeur: 18.6, unite: 'km' });
    expect(distanceDeRoute(18, undefined)).toEqual({ valeur: 18, unite: 'km' });
    expect(distanceDeRoute(480.4, true)).toEqual({ valeur: 480.4, unite: 'milles' });
  });
  it('libelleDeDistance arrondit et traduit l’unité', () => {
    expect(libelleDeDistance({ valeur: 18, unite: 'km' })).toBe('18 km');
    expect(libelleDeDistance({ valeur: 5.5, unite: 'km' })).toBe('6 km');
    expect(libelleDeDistance({ valeur: 0.32, unite: 'km' })).toBe('300 m');
    expect(libelleDeDistance({ valeur: 0.98, unite: 'km' })).toBe('1 km');
    expect(libelleDeDistance({ valeur: 480.4, unite: 'milles' })).toBe('480 milles');
  });
});
