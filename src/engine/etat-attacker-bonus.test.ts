import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { incomingAdvantage } from './porteeDUnTest';
import { poserLEtat } from './poseDesEtats';
import { incomingAttackLines } from './ops/passifs';
import { montantDe } from './types';
import type { Combatant } from './types';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { COND } from './etatsNommes';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const meleeAttackerBonus = (c: Combatant, opts: { flankRear?: boolean } | undefined, catalogue = cat): number =>
  incomingAttackLines(c, 'melee', opts, catalogue).reduce((s, l) => s + montantDe(l), 0);

function ajouter(c: Combatant, id: string, valeur = 1): void {
  poserLEtat(c, id, valeur, cat, { auteur: null });
}

/** Combattant nu (le bonus dépend UNIQUEMENT des États portés, lus en données via passiveMods). */
const mk = (): Combatant => combattantDeTest({
  id: 'x', label: 'X', camp: 'ennemis', characteristics: {}, skills: [], talents: [], traits: [],
  conditions: [], activeEffects: [], liveTraits: [], weapons: [], 
  wounds: blessuresDeBase(10), advantage: elanFixe(0),
});

describe('incomingAttackLines — bonus à l’attaquant lu en DONNÉES (etats.json, plus de branche par-nom)', () => {
  it('À Terre → +20', () => {
    const c = mk(); ajouter(c, COND.aTerre);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(20);
  });
  it('Surpris → +20', () => {
    const c = mk(); ajouter(c, COND.surpris);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(20);
  });
  it('Aveuglé → +10', () => {
    const c = mk(); ajouter(c, COND.aveugle);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(10);
  });
  it('deux Aveuglé → +20 : les pénalités du même État s’accumulent (LDB 16 l.11)', () => {
    const c = mk(); ajouter(c, COND.aveugle, 2);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(20);
  });
  it('non-cumul (LDB 16) : Aveuglé + À Terre → le MEILLEUR seul (+20)', () => {
    const c = mk(); ajouter(c, COND.aveugle); ajouter(c, COND.aTerre);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(20);
  });
  it('aucun État pertinent (Empoisonné n’octroie pas de bonus) → 0', () => {
    const c = mk(); poserLEtat(c, COND.empoisonne, 1, cat, { auteur: null });
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(0);
  });
});

describe('Assourdi — +10 flanc/derrière (LDB 16 l.29) : conditionnel à l’angle, ADDITIF', () => {
  it('Assourdi de FACE → aucun bonus', () => {
    const c = mk(); ajouter(c, COND.assourdi);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(0);
    expect(meleeAttackerBonus(c, { flankRear: false }, cat)).toBe(0);
  });
  it('Assourdi par le flanc/derrière → +10', () => {
    const c = mk(); ajouter(c, COND.assourdi);
    expect(meleeAttackerBonus(c, { flankRear: true }, cat)).toBe(10);
  });
  it('plusieurs Assourdi n’augmentent pas le +10 (« pas augmenté avec de multiples Assourdi »)', () => {
    const c = mk(); ajouter(c, COND.assourdi, 3);
    expect(meleeAttackerBonus(c, { flankRear: true }, cat)).toBe(10);
  });
  it('SUPPLÉMENTAIRE : Assourdi (+10 flanc) s’ajoute à À Terre (+20 inconditionnel) → +30', () => {
    const c = mk(); ajouter(c, COND.assourdi); ajouter(c, COND.aTerre);
    expect(meleeAttackerBonus(c, { flankRear: true }, cat)).toBe(30); // 20 (À Terre) + 10 (Assourdi flanc)
    expect(meleeAttackerBonus(c, { flankRear: false }, cat)).toBe(20); // de face : seul À Terre
  });
});

describe('incomingAdvantage — Avantage donné à l’assaillant lu en DONNÉES (Sonné, plus de branche par-nom)', () => {
  it('Sonné → +1 Avantage à l’attaquant en mêlée (LDB 16 l.125)', () => {
    const c = mk(); ajouter(c, COND.sonne);
    expect(incomingAdvantage(c, 'melee', cat)).toBe(1);
  });
  it('trois Sonné → +3 Avantages à l’attaquant (LDB 16 l.11)', () => {
    const c = mk(); ajouter(c, COND.sonne, 3);
    expect(incomingAdvantage(c, 'melee', cat)).toBe(3);
  });
  it('le bonus de TOUCHE (incomingAttackMod) et l’AVANTAGE (incomingAdvantage) sont distincts : Sonné ne donne PAS de +toucher', () => {
    const c = mk(); ajouter(c, COND.sonne);
    expect(meleeAttackerBonus(c, undefined, cat)).toBe(0);      // Sonné n'a pas d'incomingAttackMod
    expect(incomingAdvantage(c, 'melee', cat)).toBe(1);  // … mais un incomingAdvantage
  });
  it('Surpris → +1 Avantage à toute portée (LDB 14 l.202) ; Sonné, en mêlée seule', () => {
    const [surpris, sonne] = [mk(), mk()]; ajouter(surpris, COND.surpris); ajouter(sonne, COND.sonne);
    expect([surpris, sonne].map((c) => [incomingAdvantage(c, 'melee', cat), incomingAdvantage(c, 'distance', cat)])).toEqual([[1, 1], [1, 0]]);
  });
  it('À Terre donne +toucher mais PAS d’Avantage (≠ Sonné)', () => {
    const c = mk(); ajouter(c, COND.aTerre);
    expect(incomingAdvantage(c, 'melee', cat)).toBe(0);
  });
});
