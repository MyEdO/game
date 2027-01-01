/** Le DR de Commandement que le palier de Moral donne au capitaine du navire de campagne. MDG 74 l.56-71 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { combatTestPenaltyParts, drPassifs } from '../engine/porteeDUnTest';
import type { Combatant } from '../engine/types';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { propulsionsDuNavire } from '../engine/shipBuild';
import type { IdDeLieu } from '../lib/idDeLieu';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { patchDeLaMiseEnReserve } from './compositionDuGroupe';
import { shipDefaultRoles } from './shipCrew';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { condCtx } from './bourseFlow';
import { openSkillTest } from './effets/testDuFlux';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { jeterLeRole } from './equipageEnCombat.testkit';

const COMMANDEMENT = { id: 'commandement' };
const LIEU = lieuDeTest('port-de-test');
const marin = (id: string, shipRole?: string, skills: Combatant['skills'] = [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 }]): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', characteristics: { sociabilite: 40, agilite: 40 } as never, conditions: [], talents: [], shipRole, skills,
});
const navire = (score: number, escale?: IdDeLieu) => ({ uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ score }), ...(escale ? { escale } : {}) });

let banc: Banc;
const drDe = (c: Combatant): number => drPassifs(c, { skill: COMMANDEMENT }, banc.getState().catalogue).reduce((n, l) => n + l.dr, 0);
const dr = (id: string): number => drDe([...(banc.getState().battle?.combatants ?? []), ...banc.getState().party].find((c) => c.id === id)!);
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
    const coque = combattantDeTest({ id: 'coque', label: 'Coque', camp: 'groupe', bodyShape: 'vehicule', creatureId: 'cogue', crewIds: ['cap', 'vigie'], conditions: [] });
    lierLaCoqueDeCampagne(coque, vessel);
    banc.setState({ party: [], vessel, battle: { combatants: [coque, marin('cap', 'capitaine'), marin('vigie', 'vigie'), marin('ailleurs', 'capitaine')], order: ['cap'], turn: 0, round: 1, acted: false, log: [], over: null } as never });
    expect(['cap', 'vigie', 'ailleurs'].map(dr)).toEqual([2, 0, 0]);
  });

  it('va au capitaine de Progression quand aucun rôle n’est épinglé, même s’il est aussi le meilleur Timonier', () => {
    const { competence } = propulsionsDuNavire('cogue', undefined, 'maritime')[0];
    const voile = (advances: number) => ({ ...competence, characteristic: 'agilite' as const, advances });
    const commandement = (advances: number) => ({ id: 'commandement', characteristic: 'sociabilite' as const, advances });
    banc.setState({ party: [marin('second', undefined, [commandement(5)]), marin('chef', undefined, [commandement(30), voile(30)]), marin('gabier', undefined, [voile(5)])], vessel: navire(101) });
    const roles = shipDefaultRoles(banc.getState().party, 'manoeuvre', competence, banc.getState().catalogue);
    expect([roles.get('chef'), roles.get('second')], 'prémisse : la manœuvre donne la barre au chef').toEqual(['timonier', 'capitaine']);
    expect(['second', 'chef', 'gabier'].map(dr)).toEqual([0, 2, 0]);
  });

  it('va à une seule personne quand deux marins épinglent le rôle', () => {
    banc.setState({ party: [marin('cap', 'capitaine'), marin('bis', 'capitaine')], vessel: navire(101) });
    expect([dr('cap'), dr('bis')].sort()).toEqual([0, 2]);
  });

  it('ne joue ni loin du navire à quai, ni en réserve ; revient avec le navire', () => {
    const { compagnies, compagnieDuGroupe } = banc.getState();
    const aLieu = (lieu: IdDeLieu) => banc.setState({ compagnies: compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, position: { lieu } as never } : c)) });
    banc.setState({ vessel: navire(101, LIEU) });
    expect(dr('cap')).toBe(0);
    aLieu(LIEU);
    expect(dr('cap')).toBe(2);
    aLieu(lieuDeTest('ailleurs'));
    expect(dr('cap')).toBe(0);
    aLieu(LIEU);
    banc.setState(patchDeLaMiseEnReserve(banc.getState(), ['cap']));
    const enReserve = banc.getState().compagnies.flatMap((c) => c.reserve).find((m) => m.heros.id === 'cap')!;
    expect(drDe(enReserve.heros)).toBe(0);
  });

  it('compte une fois au jet du capitaine dans un Test d’équipage, et ne pèse sur aucun autre Test', () => {
    const jouer = (score: number, role: string): number => {
      banc.setState({ vessel: navire(score) });
      return jeterLeRole(banc.getState, banc.getState().party.find((c) => c.id === 'cap')!, role, deFixe(82)).sl;
    };
    expect(jouer(101, 'capitaine') - jouer(75, 'capitaine')).toBe(2);
    expect(combatTestPenaltyParts(banc.getState().party.find((c) => c.id === 'cap')!, { skill: { id: 'charme' } }, banc.getState().catalogue)).toEqual([]);
  });

  it.each([['réussi', 21], ['raté', 82]])('joue au Test de Commandement %s', (_issue, de) => {
    const jouer = (score: number): number => {
      banc.setState({ vessel: navire(score), pendingCascade: null });
      poserBattleRng(deDeLaPartie(deFixe(de)));
      openSkillTest(banc.getState, banc.setState, { skill: COMMANDEMENT, difficulty: 'intermediaire', label: 'Haranguer' } as never, condCtx(banc.getState), EMPTY_FLOW, EMPTY_FLOW, { actorId: 'cap' });
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      return testOuvert(banc.getState())!.sl!;
    };
    expect(jouer(101) - jouer(75)).toBe(2);
    expect(jouer(76) - jouer(75)).toBe(1);
    expect(jouer(50) - jouer(75)).toBe(-1);
  });
});
