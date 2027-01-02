/**
 * Le Coup Critique qui n'inflige rien : celui d'un coup retenu, déclaré ou imposé par la rixe (LDB 18 l.30), et celui d'une cible à
 * Mort subite, que le journal dit écarté (LDB 18 l.44).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../../engine/journal.testkit';
import { nomDe } from '../../engine/nom';
import { issue } from '../../engine/tests.testkit';
import type { Combatant } from '../../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { MELEE } from '../combatDeTest.testkit';
import { PASSE } from '../laissezPasser.testkit';
import type { DefenseDue } from '../pendings/defense';
import { coupNonOppose, coupSansOpposition } from './oppositionDuCoup';
import { applyAttackResult } from './toucheDuCoup';
import type { AttackResult } from '../../engine/modeDeCombat';
import { emptyScene } from '../monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const g = () => banc.getState();

/** L'attaquant `a` et sa cible `c`, au contact, dans une rixe ou non. */
function duel(rixe: boolean, plus: Partial<Combatant> = {}): { a: Combatant; c: Combatant } {
  const de = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({ id, label: id, camp, pos: { x, y: 2 }, weapons: [MELEE], wounds: blessuresDeBase(40), ...over });
  const a = de('a', 'groupe', 2), c = de('c', 'ennemis', 3, plus);
  const order = ['a', 'c'];
  banc.setState({
    mode: 'battle', party: [a], scene: emptyScene('coup-retenu'), pendingCascade: null,
    battle: { combatants: [a, c], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...(rixe ? { coupsRetenus: true } : {}) } as never,
  });
  return { a, c };
}

describe('un coup que rien n’oppose', () => {
  it.each([['qu’aucune défense n’oppose', coupNonOppose], ['auquel la cible renonce à s’opposer', coupSansOpposition]] as const)('%s : son double n’est un Critique que hors de la rixe', (_nom, porter) => {
    const critique = (rixe: boolean): Partial<AttackResult> => {
      const { a, c } = duel(rixe);
      const due = { attackerId: 'a', defenderId: 'c', weapon: MELEE, location: null, atk: { roll: 11, target: 60, ...issue(5, true), isDouble: true }, mode: 'parade', defenseEnv: {}, suite: { mode: 'machine', coup: { passe: PASSE } } } as unknown as DefenseDue;
      const { hit, critical, retenu } = porter(g(), a, c, due);
      return { hit, critical, retenu };
    };
    expect([critique(false), critique(true)]).toEqual([{ hit: true, critical: true, retenu: undefined }, { hit: true, critical: false, retenu: true }]);
  });
});

describe('le Coup Critique d’une cible à Mort subite', () => {
  const ecartes = (important: boolean, critical: boolean): unknown[] => {
    const { a, c } = duel(false, { important });
    const res = { hit: true, attackerRoll: 11, netSL: 2, location: 'corps', damage: 3, woundsLost: 3, critical, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST } as unknown as AttackResult;
    applyAttackResult(banc.getState, banc.setState, a, c, MELEE, res, { suite: { passe: PASSE } });
    return g().battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'sansObjet');
  };
  it('se dit écarté, une fois', () => {
    expect(ecartes(false, true)).toEqual([{ sorte: 'sansObjet', nom: nomDe(g().battle!.combatants[1]), raison: { motif: 'critiqueEcartee', cause: 'mortSubite' } }]);
  });
  it('ne se dit ni d’un coup ordinaire, ni d’une cible qui le subit', () => {
    expect([ecartes(false, false), ecartes(true, true)]).toEqual([[], []]);
  });
});
