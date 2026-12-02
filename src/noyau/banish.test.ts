import { describe, it, expect } from 'vitest';
import { fireTriggers, applyTriggeredEffects } from './triggeredEffects';
import { hasCondition, COND } from '../engine/conditions';
import { makeRNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import type { TriggeredEffect } from '../engine/flowCore';
import { desDuTest } from '../engine/dice.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { texteDe } from '../engine/journal.testkit';

/**
 * Démoniaque — bannissement à 0 Point de Blessure (LDB 85 l.98). L'effet est 100 % DONNÉE : op `banish` portée par
 * l'`effects` du trait, déclenchée par `onSlain` sous la condition `woundsCurrent <= 0` (#5347), sans branche en dur
 * dans applyAttackResult. Le porteur réagit à SA PROPRE chute (le dispatcher autorise `on:'self'` sur une cible
 * hors-combat) ; `onSlain` n'est tiré qu'UNE fois par bascule (garde `slainNotified`, posée par `notifySlain`).
 */

const mk = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'd', label: 'Démon', kind: 'ennemi', characteristics: { endurance: 40 },
  wounds: blessuresDeBase(12, 0),
  ...over,
});

const get = ((c: Combatant) => () => ({ battle: { combatants: [c] } })) as never;
const slain = (c: Combatant) => fireTriggers((get as (c: Combatant) => unknown)(c) as never, c, 'onSlain', {} as never);

describe('Démoniaque — banni à la mort (op `banish` en DONNÉE, déclenché par onSlain)', () => {
  it('mis hors de combat AVEC des PB restants (Critique LÉTAL — démembrement) : pas à 0 PB, pas banni', () => {
    const demon = mk({ traits: [{ id: 'demoniaque', value: 8 }] as never, wounds: blessuresDeBase(12, 6), dead: true as never });
    expect(slain(demon).map((e) => texteDe(e)).join(' ')).not.toMatch(/banni/i);
  });
  it('réduit à 0 PB → banni (dead)', () => {
    const demon = mk({ traits: [{ id: 'demoniaque', value: 8 }] as never });
    slain(demon);
    expect(demon.dead).toBe(true);
  });
  it('créature SANS Démoniaque mise hors de combat → inerte (pas de bannissement)', () => {
    const mortal = mk({ traits: [{ id: 'bestial' }] as never, dead: true as never });
    expect(slain(mortal).map((e) => texteDe(e)).join(' ')).not.toMatch(/banni/i);
  });
});

describe('onWoundLoss — TOUTE perte de PB (mêlée OU distance) ; le type voyage en attribut', () => {
  const alive = (over: Partial<Combatant> = {}) => mk({ wounds: blessuresDeBase(10), ...over });

  it('Sang corrosif éclabousse les Engagés même sur une perte à DISTANCE (RAW LDB 85 l.310 : « chaque fois »)', () => {
    const acid = alive({ id: 'ac', traits: [{ id: 'sang-corrosif' }] as never, engagedWith: ['fo'] as never });
    const foe = alive({ id: 'fo', engagedWith: ['ac'] as never });
    const g = (() => ({ battle: { combatants: [acid, foe] } })) as never;
    const before = foe.wounds.current;
    fireTriggers(g, acid, 'onWoundLoss', { attackType: 'distance', rng: makeRNG(1) } as never);
    expect(foe.wounds.current).toBeLessThan(before); // aucun gate « mêlée seulement »
  });

  it('un effet `attackType:\'melee\'` ne réagit qu’aux pertes de MÊLÉE', () => {
    const eff: TriggeredEffect = {
      trigger: 'onWoundLoss', on: 'soi', attackType: 'melee',
      flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' }, value: 1 }] } } as never,
    };
    const g = ((c: Combatant) => () => ({ battle: { combatants: [c] } })) as never;
    const ranged = alive({ id: 'r' });
    applyTriggeredEffects((g as (c: Combatant) => unknown)(ranged) as never, ranged, [eff], 'onWoundLoss', { rng: desDuTest, attackType: 'distance' });
    expect(hasCondition(ranged, COND.sonne)).toBe(false); // type ≠ → ignoré
    const melee = alive({ id: 'm' });
    applyTriggeredEffects((g as (c: Combatant) => unknown)(melee) as never, melee, [eff], 'onWoundLoss', { rng: desDuTest, attackType: 'melee' });
    expect(hasCondition(melee, COND.sonne)).toBe(true); // type = → réagit
  });
});
