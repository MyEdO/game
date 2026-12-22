/** Le DR de Commandement que le palier de Moral donne au capitaine du navire de campagne. MDG 14 l.187-202 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { skillDRBonus } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { condCtx } from './bourseFlow';
import { openSkillTest } from './combatEffects';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';

const COMMANDEMENT = { id: 'commandement' };
const marin = (id: string, shipRole?: string): Combatant => combattantDeTest({
  id, label: id, kind: 'heros', characteristics: { sociabilite: 40 } as never, conditions: [], talents: [], shipRole,
  skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 }],
});
const navire = (score: number) => ({ uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ score }) });

let banc: Banc;
const dr = (id: string): number => skillDRBonus([...(banc.getState().battle?.combatants ?? []), ...banc.getState().party].find((c) => c.id === id)!, COMMANDEMENT);
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ battle: null, party: [marin('cap', 'capitaine'), marin('vigie', 'vigie')], vessel: navire(75) });
});

describe('le palier de Moral et les Tests de Commandement du capitaine', () => {
  it('suit le score : +2 à 101, +1 à 76, rien à 75, −1 à 50 ; le seul titulaire du rôle', () => {
    const lus = [101, 100, 76, 75, 51, 50].map((score) => {
      banc.setState({ vessel: navire(score) });
      return [dr('cap'), dr('vigie')];
    });
    expect(lus).toEqual([[2, 0], [1, 0], [1, 0], [0, 0], [0, 0], [-1, 0]]);
  });

  it('suit le rôle qui change de titulaire, et tombe avec le navire', () => {
    banc.setState({ vessel: navire(101) });
    banc.getState().affecterAuRoleABord('cap', 'mousse');
    banc.getState().affecterAuRoleABord('vigie', 'capitaine');
    expect([dr('cap'), dr('vigie')]).toEqual([0, 2]);
    banc.setState({ vessel: null });
    expect([dr('cap'), dr('vigie')]).toEqual([0, 0]);
  });

  it('au combat, va au capitaine de la coque du navire de campagne', () => {
    const vessel = navire(101);
    const coque = combattantDeTest({ id: 'coque', label: 'Coque', kind: 'heros', bodyShape: 'vehicule', creatureId: 'cogue', crewIds: ['cap', 'vigie'], conditions: [] });
    lierLaCoqueDeCampagne(coque, vessel);
    banc.setState({ party: [], vessel, battle: { combatants: [coque, marin('cap', 'capitaine'), marin('vigie', 'vigie'), marin('ailleurs', 'capitaine')], order: ['cap'], turn: 0, round: 1, acted: false, log: [], over: null } as never });
    expect(['cap', 'vigie', 'ailleurs'].map(dr)).toEqual([2, 0, 0]);
  });

  it('joue au Test de Commandement réussi', () => {
    const jouer = (score: number): number => {
      banc.setState({ vessel: navire(score), pendingTest: null });
      poserBattleRng(deDeLaPartie(deFixe(21)));
      openSkillTest(banc.getState, banc.setState, { skill: COMMANDEMENT, difficulty: 'intermediaire', label: 'Haranguer' } as never, condCtx(banc.getState), EMPTY_FLOW, EMPTY_FLOW, { actorId: 'cap' });
      banc.getState().jetLancer('test');
      return banc.getState().pendingTest!.sl!;
    };
    expect(jouer(101) - jouer(75)).toBe(2);
    expect(jouer(76) - jouer(75)).toBe(1);
  });
});
