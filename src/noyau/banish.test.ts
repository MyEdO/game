import { describe, it, expect } from 'vitest';
import { appliquerLesOps } from '../engine/ops';
import { fireTriggers } from './triggeredEffects';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { BANNI_A_ZERO, poserLesTraitsDuBannissement } from './bannissement.testkit';

/**
 * Le retrait du jeu à 0 Point de Blessure (LDB 85 l.98) : l'op `banish` portée en DONNÉE par l'`effects` d'un Trait,
 * déclenchée par `onSlain` sous la condition `woundsCurrent <= 0` (#5347). Le porteur réagit à SA PROPRE chute ; sa
 * mort se constate par `constaterDeces`, cause `bannissement` (#4574).
 */

poserLesTraitsDuBannissement();

const mk = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'd', label: 'Démon', kind: 'ennemi', characteristics: { endurance: 40 },
  wounds: blessuresDeBase(12, 0),
  ...over,
});

const get = ((c: Combatant) => () => ({ battle: { combatants: [c] } })) as never;
const slain = (c: Combatant) => fireTriggers((get as (c: Combatant) => unknown)(c) as never, c, 'onSlain', {} as never);

describe('banni à 0 PB (op `banish` en DONNÉE, déclenchée par onSlain) : LDB 85 l.98', () => {
  it('à 0 PB : exactement le fait de mort `bannissement`, et le décès constaté', () => {
    const demon = mk({ traits: [{ id: BANNI_A_ZERO }] });
    expect(slain(demon)).toEqual([{ sorte: 'fait', nom: 'Démon', fait: { genre: 'mort', cible: 'd', camp: 'hostile', cause: 'bannissement', valeur: -1 } }]);
    expect(demon).toMatchObject({ dead: true, deces: { genre: 'bannissement' } });
  });
  it('hors de combat avec des PB restants : rien, et vivant', () => {
    const demon = mk({ traits: [{ id: BANNI_A_ZERO }], wounds: blessuresDeBase(12, 6) });
    expect(slain(demon)).toEqual([]);
    expect(demon.dead).toBeFalsy();
  });
  it('déjà mort à 0 PB : rien, et la cause du décès reste la sienne', () => {
    const demon = mk({ traits: [{ id: BANNI_A_ZERO }], dead: true, deces: { genre: 'coup', assaillantId: 'h' } });
    expect(slain(demon)).toEqual([]);
    expect(demon.deces).toEqual({ genre: 'coup', assaillantId: 'h' });
  });
});

describe('onWoundLoss — toute perte de PB, par quelque voie que ce soit', () => {
  const alive = (over: Partial<Combatant> = {}) => mk({ wounds: blessuresDeBase(10), ...over });

  it('Sang corrosif éclabousse les Engagés sur une perte hors de tout coup (LDB 85 l.310 : « chaque fois »)', () => {
    const acid = alive({ id: 'ac', traits: [{ id: 'sang-corrosif' }] as never, engagedWith: ['fo'] as never });
    const foe = alive({ id: 'fo', engagedWith: ['ac'] as never });
    const banc = ouvrirLeBanc();
    banc.setState({ battle: { combatants: [acid, foe], order: ['ac', 'fo'], turn: 0, round: 1, log: [], over: null } as never });
    appliquerLesOps(banc.getState().battle!.combatants[0], [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: banc.getState().catalogue });
    expect(draineCascade(banc.getState, 200, () => 9)).toEqual(['operationsDe']);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'fo')!.wounds.current).toBe(5); // 10 − (9 − BE 4) ; aucun gate « mêlée seulement »
  });
});
