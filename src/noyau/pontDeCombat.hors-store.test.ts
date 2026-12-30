/**
 * LE PONT DE COMBAT AU NOYAU (#3059) : le combattant que porte la console à l'ouverture se lit sans écran. Le combat
 * se pose au banc ; les sièges par `net`.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type EntreesDuBanc } from './banc.testkit';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { pontDOuverture } from './pontDeCombat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';

const heros = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, camp: 'groupe', pos: { x: 5, y: 5 }, ...over });
const ennemi = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x: 6, y: 5 }, ...over });
const ko = { wounds: { current: 0, max: 10 }, dead: true } as Partial<Combatant>;

/** Un combat en pause de Round (`turn: -1`) sur `combattants`, dans l'ordre d'initiative donné, avec les sièges `net`. */
function combat(combattants: Combatant[], net: Record<string, unknown> = {}, entrees: EntreesDuBanc = {}) {
  const banc = ouvrirLeBanc(entrees);
  const battle = {
    combatants: combattants, order: combattants.map((c) => c.id), baseOrder: combattants.map((c) => c.id),
    turn: -1, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', party: combattants.filter((c) => c.camp === 'groupe'), net: { ...initialNet(), ...net } } as never);
  return banc;
}

describe('pontDOuverture — le combattant que la console porte à l’ouverture', () => {
  it('héros piloté vivant : le premier piloté de l’ordre, même derrière un ennemi', () => {
    const b = combat([ennemi('E'), heros('H1'), heros('H2')]);
    expect(pontDOuverture(b.getState())?.id).toBe('H1');
  });

  it('héros KO : le pont passe au héros piloté debout', () => {
    const b = combat([heros('H1', ko), heros('H2')]);
    expect(pontDOuverture(b.getState())?.id).toBe('H2');
  });

  it('embuscade, tous les héros hors d’action : le héros piloté de l’ordre, jamais l’ennemi de tête', () => {
    const b = combat([ennemi('E'), heros('H1', ko)]);
    expect(pontDOuverture(b.getState())?.id).toBe('H1');
  });

  it('partie toute IA (Auto-combat) : le premier héros debout, l’ennemi de tête écarté', () => {
    const b = combat([ennemi('E'), heros('H1', ko), heros('H2')], {}, { cadence: 'auto' });
    expect(pontDOuverture(b.getState())?.id).toBe('H2');
  });

  it('coop, siège invité : le héros de CE siège, pas celui de l’hôte qui le précède', () => {
    const b = combat([heros('H0'), heros('H1')], { mode: 'invite', mySeat: 1, ownership: { H0: 0, H1: 1 }, slots: [0, 1, 0, 0] });
    expect(pontDOuverture(b.getState())?.id).toBe('H1');
  });
});
