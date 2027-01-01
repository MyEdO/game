/** La pénalité d'amputation suit la main que l'arme tient (`weaponUsesHand`). LDB 18 l.249, l.261 ; LDB 73 l.19, l.25 ; #101 */
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { amputationCombatPenalty, weaponUsesHand, fingersLost, maxFingersLostForWeapon, permanentAmputations } from './evolutionDesTraumas';
import { avecSequelles } from './trauma';
import { attackModifiers, defenseModifiers } from './modificateursDAttaque';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { ligneDe } from './modLine.testkit';
import { RULE_REF } from './ruleRefs';
import type { Combatant, ItemInstance, Weapon, Trauma } from './types';

const w1main = { name: 'Épée', type: 'melee', hands: 1, hand: 'main', qualities: [] } as unknown as Weapon; // 1 main, DROITE (principale)
const w1off = { name: 'Dague', type: 'melee', hands: 1, hand: 'secondaire', qualities: [] } as unknown as Weapon;   // 1 main, GAUCHE (secondaire)
const w2 = { name: 'Espadon', type: 'melee', hands: 2, qualities: [] } as unknown as Weapon;                 // 2 mains

const withTraumas = (traumas: Trauma[]): Combatant => ({ traumas } as unknown as Combatant);
const fingers = (loc: 'brasG' | 'brasD', count: number): Trauma => ({ uid: 't1', label: '', traumaId: 'doigt-ampute', location: loc, count });
const handLost = (loc: 'brasG' | 'brasD'): Trauma => ({ uid: 't2', label: '', traumaId: 'main-bras-ampute', location: loc });

describe('weaponUsesHand (LDB 18)', () => {
  it('arme à 2 mains implique les DEUX mains', () => {
    expect(weaponUsesHand(w2, 'secondaire')).toBe(true);
    expect(weaponUsesHand(w2, 'main')).toBe(true);
  });
  it('arme à 1 main : SEULEMENT la main de tenue (`hand`, la main directrice par défaut)', () => {
    expect(weaponUsesHand(w1main, 'main')).toBe(true);
    expect(weaponUsesHand(w1main, 'secondaire')).toBe(false);
    expect(weaponUsesHand(w1off, 'secondaire')).toBe(true);
    expect(weaponUsesHand(w1off, 'main')).toBe(false);
    expect(weaponUsesHand({ ...w1main, hand: undefined }, 'main')).toBe(true);
  });
});

describe('amputationCombatPenalty (LDB 18 l.249/261) — contextuel à l\'arme', () => {
  it('doigts GAUCHES perdus : pénalisent une arme à 2 mains (−5/doigt)', () => {
    expect(amputationCombatPenalty(withTraumas([fingers('brasG', 2)]), w2)).toBe(-10);
  });
  it('doigts GAUCHES : N\'affectent PAS une arme à 1 main DROITE (elle n\'implique pas la main gauche)', () => {
    expect(amputationCombatPenalty(withTraumas([fingers('brasG', 2)]), w1main)).toBe(0);
  });
  it('doigts GAUCHES : affectent une arme à 1 main GAUCHE', () => {
    expect(amputationCombatPenalty(withTraumas([fingers('brasG', 2)]), w1off)).toBe(-10);
  });
  it('doigts DROITS : pénalisent l\'arme à 1 main droite (−5/doigt — le cas déjà couvert avant #101)', () => {
    expect(amputationCombatPenalty(withTraumas([fingers('brasD', 1)]), w1main)).toBe(-5);
  });
  it('MAIN gauche perdue : −20 sur une arme à 2 mains (elle utilise la main gauche)', () => {
    expect(amputationCombatPenalty(withTraumas([handLost('brasG')]), w2)).toBe(-20);
  });
  it('aucune amputation → 0', () => {
    expect(amputationCombatPenalty(withTraumas([]), w1main)).toBe(0);
  });
});

describe('fingersLost / maxFingersLostForWeapon (#144 — source unique, réutilisée par l\'escalade de Maladresse)', () => {
  it('fingersLost compte les doigts perdus À la Localisation demandée', () => {
    expect(fingersLost(withTraumas([fingers('brasD', 3)]), 'brasD')).toBe(3);
    expect(fingersLost(withTraumas([fingers('brasD', 3)]), 'brasG')).toBe(0);
    expect(fingersLost(withTraumas([]), 'brasD')).toBe(0);
  });
  it('maxFingersLostForWeapon : main GAUCHE non impliquée par une arme à 1 main DROITE → 0', () => {
    expect(maxFingersLostForWeapon(withTraumas([fingers('brasG', 2)]), w1main)).toBe(0);
  });
  it('maxFingersLostForWeapon : main DROITE impliquée par w1main → le compte de cette main', () => {
    expect(maxFingersLostForWeapon(withTraumas([fingers('brasD', 2)]), w1main)).toBe(2);
  });
  it('maxFingersLostForWeapon : arme à 2 mains → le MAX entre les deux mains impliquées', () => {
    expect(maxFingersLostForWeapon(withTraumas([fingers('brasG', 1), fingers('brasD', 3)]), w2)).toBe(3);
  });
});

describe('câblage : attackModifiers surface la ligne « Amputation » (effet de combat visible)', () => {
  const attacker = (traumas: Trauma[]): Combatant => ({ advantage: elanFixe(0), conditions: [], skills: [], traumas } as unknown as Combatant);
  it('doigts gauches + arme à 2 mains → ligne Amputation −10', () => {
    const mods = attackModifiers(attacker([fingers('brasG', 2)]), null, w2, { kind: 'melee' }).mods;
    expect(ligneDe(mods, RULE_REF.amputation)?.value).toBe(-10);
  });
  it('doigts gauches + arme à 1 main DROITE → AUCUNE ligne Amputation (l’arme n’implique pas la main gauche)', () => {
    const mods = attackModifiers(attacker([fingers('brasG', 2)]), null, w1main, { kind: 'melee' }).mods;
    expect(ligneDe(mods, RULE_REF.amputation)).toBeUndefined();
  });
});

describe('la main principale perdue, au total du jet (LDB 18 l.261 ; LDB 73 l.19, l.25)', () => {
  const total = (lignes: readonly { value: number }[]) => lignes.reduce((n, l) => n + l.value, 0);
  const manchot = (...items: ItemInstance[]) => combattantDeTest({ items, traumas: avecSequelles([], permanentAmputations(['main-bras-ampute'], 'brasD')) });
  const prothese = (id: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, equipped: true, ...over });
  const jets = (c: Combatant, w: Weapon) => [
    total(attackModifiers(c, null, w, { kind: 'melee' }).mods),
    total(attackModifiers(c, null, { ...w, type: 'distance' }, { kind: 'distance' }).mods),
    total(defenseModifiers(c, 'parade', undefined, w).mods),
  ];

  it('l’arme de la main secondaire subit −20 une seule fois, en mêlée, au tir et à la parade', () => {
    expect(jets(manchot(), w1off)).toEqual([-20, -20, -20]);
  });

  it('le Crochet rachète la main perdue, jamais la main secondaire', () => {
    const c = manchot(prothese('crochet', { prosthesisReduced: 20 }));
    expect([jets(c, w1main), jets(c, w1off)]).toEqual([[0, 0, 0], [-20, -20, -20]]);
  });

  it('la Merveille d’ingénierie lève la pénalité de la main perdue', () => {
    expect([jets(manchot(), w1main), jets(manchot(prothese('merveille-d-ingenierie')), w1main)]).toEqual([[-20, -20, -20], [0, 0, 0]]);
  });
});

describe('la partie perdue se lit sur la fiche du catalogue passé (LDB 18 l.249, l.261 ; CRB 038 l.272, l.280)', () => {
  const source = { book: 'livre-de-base', page: 180 };
  const CAT = catalogueAvec({ 'traumas.json': [
    { id: 'main-de-fixture', type: 'traumas', label: 'Main', amputation: true, effetCrb: { atteinte: 'main' }, desc: '', source },
    { id: 'doigts-de-fixture', type: 'traumas', label: 'Doigts', amputation: true, cumul: { portee: 'localisation' }, effetCrb: { atteinte: 'doigts' }, desc: '', source },
  ] });
  const porteur = (id: string, crb: boolean) => combattantDeTest({ traumas: avecSequelles([], permanentAmputations([id], 'brasD', 2, CAT, crb)) });
  const amputation = (c: Combatant) => [
    attackModifiers(c, null, w1main, { kind: 'melee' }, CAT), defenseModifiers(c, 'parade', undefined, w1main, CAT),
  ].map((m) => ligneDe(m.mods, RULE_REF.amputation)?.value);

  it.each([['main-de-fixture', -20, 0], ['doigts-de-fixture', -10, 2]] as const)('%s : %i à l’attaque et à la parade sous le LDB, rien sous le CRB', (id, malus, doigts) => {
    const [ldb, crb] = [porteur(id, false), porteur(id, true)];
    expect(amputation(ldb)).toEqual([malus, malus]);
    expect(amputation(crb)).toEqual([undefined, undefined]);
    expect([ldb, crb].map((c) => maxFingersLostForWeapon(c, w1main, CAT))).toEqual([doigts, 0]);
    expect([ldb, crb].map((c) => fingersLost(c, 'brasD', CAT))).toEqual([doigts, doigts]);
  });
});
