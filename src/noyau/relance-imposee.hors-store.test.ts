/**
 * La relance qu'un lanceur impose au Test du porteur de son Sort (op `relanceImposee`) : payée de sa Chance, à son siège, une fois
 * par jet, et jouée par l'IA à la porte des jets. LDB 48 l.197 ; LDB 17 l.23 ; LDB 12 l.40
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps, type GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { runCombatFlow } from './combat/triggeredTest';
import { runFlow } from './combatEffects';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { doAttack, maybeOpenDefense, startDisengage } from './combatFlow';
import { modalOwnerOf } from './modalArbiter';
import { testFlow } from './monde/flow';
import { intentAllowedFor } from './netOwnership';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { openBand } from './rollSeam';
import { fermeturesDuFlux } from './verbesOuverts';

let banc: Banc;
const s = () => banc.getState();
const lu = (id: string): Combatant => (s().battle?.combatants ?? s().party).find((c) => c.id === id)!;
const des = (...faces: number[]): void => poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
/** Pose `relanceImposee` sur `id`, comme un Sort de cinq Rounds de `lanceur`. */
const maudire = (id: string, lanceur: string): void => {
  applyOps(lu(id), [{ op: 'relanceImposee' } as GameOp], { idNeuf: idsDeTest, auteurId: lanceur, caster: lu(lanceur), catalogue: s().catalogue, label: 'sort de fixture', source: { kind: 'sort', id: 'alerte' }, sourceSpell: { spellId: 'alerte', casterId: lanceur }, defaultDurationRounds: 5 } as never);
};

const enCombat = (chance = 2): void => {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  const heros = (id: string, fortune: number) => ({ ...heroDuDuel(), id, label: id, fortune, wounds: { ...blessuresDeBase(200), current: 200 } }) as Combatant;
  const [e] = combatReduit(banc, testScene(), [heros('h1', chance), heros('h2', 0)], 1).E;
  Object.assign(lu(e.id), { id: 'e1', label: 'e1', fortune: 0, weapons: [MELEE], wounds: { ...blessuresDeBase(200), current: 200 } });
  Object.assign(lu('h2'), { pos: { x: 11, y: 10 } });
  const { battle } = s();
  banc.setState({ battle: { ...battle!, order: battle!.order.map((id) => (id === e.id ? 'e1' : id)), bandes: {} } } as never);
};
const defense = () => fermeturesDuFlux(s(), 'defense').imposerLaRelance;
const attaquer = (de: number): void => { des(de); maybeOpenDefense(banc.getState, banc.setState, lu('e1'), lu('h2'), MELEE); };
afterEach(() => { vi.restoreAllMocks(); });

describe('la relance imposée à une attaque figée', () => {
  it('le lanceur paie 1 Chance, l’attaque se rejette, une seule fois', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    expect(s().pendingDefense!.atk.roll).toBe(5);
    expect(defense()).toBeNull();
    des(97, 3);
    s().jetImposerLaRelance('defense');
    expect([s().pendingDefense!.atk.roll, s().pendingDefense!.atk.success, lu('h1').fortune]).toEqual([97, false, 1]);
    expect(defense()).toBe('dejaRelance');
    s().jetImposerLaRelance('defense');
    expect([s().pendingDefense!.atk.roll, lu('h1').fortune]).toEqual([97, 1]);
  });

  it('après la défense jetée, l’issue du coup se relit, le dé du défenseur gardé', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    des(60);
    s().jetLancer('defense');
    const def = s().pendingDefense!.def!.roll;
    expect(s().pendingDefense!.result!.hit).toBe(true);
    des(97);
    s().jetImposerLaRelance('defense');
    expect([s().pendingDefense!.def!.roll, s().pendingDefense!.result!.hit, s().pendingDefense!.result!.attackerDetail!.roll]).toEqual([def, false, 97]);
  });

  it('réserve vide : fermée ; sans le Sort : non offerte', () => {
    enCombat(0);
    maudire('e1', 'h1');
    attaquer(5);
    expect(defense()).toBe('sansChance');
    s().jetImposerLaRelance('defense');
    expect(s().pendingDefense!.atk.roll).toBe(5);
    enCombat();
    attaquer(5);
    expect(defense()).toBe('nonOffert');
  });

  it('la relance payée se sauve : relue, elle ne se rouvre pas', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    des(97);
    s().jetImposerLaRelance('defense');
    poserBattleRng(makeRNG(1));
    const cat = s().catalogue, lue = lireSave(exporterLaSauvegarde(snapshotSave(s(), '2026-12-25T00:00:00Z')), null, cat);
    if (typeof lue === 'string') throw new Error(lue);
    banc.setState({ ...chargerLaSave(lue, cat).etat });
    expect(defense()).toBe('dejaRelance');
  });

  it('en coop, le geste est au siège du lanceur, la défense au siège du défenseur', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    banc.setState({ net: { ...s().net, mode: 'hote', mySeat: 0, seatNames: { 0: 'a', 1: 'b' }, ownership: { h1: 1, h2: 0 } } } as never);
    const sieges = (verbe: string) => [0, 1].map((x) => intentAllowedFor(s(), x, verbe as never, ['defense']));
    expect({ relance: sieges('jetImposerLaRelance'), lancer: sieges('jetLancer'), relancer: sieges('jetRelancer'), valider: sieges('jetValider'), fenetre: modalOwnerOf(s()) })
      .toEqual({ relance: [false, true], lancer: [true, false], relancer: [true, false], valider: [true, false], fenetre: '*' });
  });
});

describe('le Test adverse sans fenêtre', () => {
  const resister = () => runCombatFlow({ get: banc.getState, set: banc.setState, target: lu('e1'), caster: lu('h1'), label: 'épreuve' } as never,
    testFlow({ skill: { id: 'resistance' as never }, difficulty: 'intermediaire', stake: { key: { dataset: 'regles', id: 'adversaire-invisible' } } as never }, EMPTY_FLOW, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } as never));

  it('s’ouvre au lanceur par une étape de cascade ; relancé et raté, sa conséquence tombe', () => {
    enCombat();
    maudire('e1', 'h1');
    des(5);
    resister();
    const etape = () => s().pendingCascade!.participants[s().pendingCascade!.cursor];
    expect([etape().actorId, modalOwnerOf(s())]).toEqual(['e1', 'h1']);
    s().jetLancer('cascade', etape().id);
    expect(etape().result!.success).toBe(true);
    expect(fermeturesDuFlux(s(), 'cascade', etape().id)).toMatchObject({ imposerLaRelance: null, relancer: 'rangeeTemoin', forcerLaReussite: 'rangeeTemoin' });
    des(97);
    s().jetImposerLaRelance('cascade', etape().id);
    expect([etape().result!.success, lu('h1').fortune, modalOwnerOf(s())]).toEqual([false, 1, 'h1']);
    s().jetValider('cascade');
    expect(lu('e1').conditions.map((c) => c.id)).toContain('sonne');
  });

  it('le jet figé qui fait face à une étape opposée se relance, et l’opposition se relit', () => {
    enCombat();
    maudire('e1', 'h1');
    des(5);
    runCombatFlow({ get: banc.getState, set: banc.setState, target: lu('h2'), caster: lu('e1'), label: 'épreuve' } as never,
      testFlow({ skill: { id: 'calme' as never }, difficulty: 'intermediaire', opposed: { attacker: 'force-mentale' }, stake: { key: { dataset: 'regles', id: 'adversaire-invisible' } } } as never, EMPTY_FLOW, EMPTY_FLOW));
    const etape = () => s().pendingCascade!.participants[s().pendingCascade!.cursor];
    expect(etape().meta!.opposed!.aT.roll).toBe(5);
    des(40);
    s().jetLancer('cascade', etape().id);
    const avant = etape().result!;
    des(98);
    s().jetImposerLaRelance('cascade', etape().id);
    expect([etape().meta!.opposed!.aT.roll, etape().result!.roll, lu('h1').fortune]).toEqual([98, 40, 1]);
    expect(etape().result!.success).toBe(true);
    expect(etape().result!.success && avant.success).toBe(false);
  });

  it('l’attaquant du Désengagement se relance avant l’Esquive', () => {
    enCombat();
    maudire('e1', 'h1');
    lu('h2').engagedWith = ['e1']; lu('e1').engagedWith = ['h2'];
    banc.setState({ battle: { ...s().battle!, turn: s().battle!.order.indexOf('h2') } });
    des(5);
    startDisengage(banc.getState, banc.setState, lu('h2'));
    const { atk } = s().pendingDisengage!;
    des(97);
    s().jetImposerLaRelance('desengagement');
    expect([atk!.roll, s().pendingDisengage!.atk!.roll, lu('h1').fortune]).toEqual([5, 97, 1]);
  });

  it('dans une bande, la rangée de l’adversaire se lance et se relance au siège du lanceur', () => {
    enCombat();
    maudire('e1', 'h1');
    des(5);
    openBand(banc.getState, banc.setState, {
      id: 'bande', kind: 'testDeclenche', title: fixtureText('Bande'), label: fixtureText('Bande'), purpose: 'combat', difficulty: 'intermediaire', stake: { key: { dataset: 'regles', id: 'adversaire-invisible' } },
      porteurs: ['h1', 'e1'].map((id) => ({ actor: lu(id), ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance' } } })),
    } as never);
    const rangee = (id: string) => s().pendingCascade!.participants[0].participants!.find((r) => r.id === id)!;
    expect([rangee('e1').interactive, rangee('e1').result]).toEqual([true, null]);
    s().jetLancer('cascadeEnBande', 'e1');
    expect(rangee('e1').result!.roll).toBe(5);
    des(97);
    s().jetImposerLaRelance('cascadeEnBande', 'e1');
    expect([rangee('e1').result!.roll, lu('h1').fortune, fermeturesDuFlux(s(), 'cascadeEnBande', 'e1').imposerLaRelance]).toEqual([97, 1, 'dejaRelance']);
  });

  it('réserve vide : aucune fenêtre, le Test se joue d’office', () => {
    enCombat(0);
    maudire('e1', 'h1');
    des(5);
    resister();
    expect(s().pendingCascade ?? null).toBeNull();
  });

  it('un coup sans Défense réactive se montre avant de s’appliquer, et se relance', () => {
    enCombat();
    maudire('e1', 'h1');
    lu('h2').aiControlled = true;
    des(5, 97);
    const avant = lu('h2').wounds.current;
    doAttack(banc.getState, banc.setState, lu('e1'), lu('h2'));
    expect(s().pendingDefense!.result!.hit).toBe(true);
    expect(lu('h2').wounds.current).toBe(avant);
    expect(modalOwnerOf(s())).toBe('h1');
    des(96);
    s().jetImposerLaRelance('defense');
    expect(s().pendingDefense!.result!.hit).toBe(false);
    s().jetValider('defense');
    expect([s().pendingDefense ?? null, lu('h2').wounds.current]).toEqual([null, avant]);
  });
});

describe('le lanceur que joue l’IA', () => {
  const tester = (chance: number, ...faces: number[]) => {
    enCombat(0);
    lu('e1').fortune = chance;
    maudire('h2', 'e1');
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' as never }, difficulty: 'intermediaire', requireSL: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW), 'h2' as never);
    const pt = s().pendingTest!;
    banc.setState({ pendingTest: { ...pt, actorId: 'h2' } } as never);
    des(...faces);
    s().jetLancer('test');
    return [s().pendingTest!.roll, lu('e1').fortune];
  };

  it('réussi : relancé à la porte des jets, 1 Chance payée ; la relance n’est plus offerte au jeteur', () => {
    expect(tester(2, 5, 95, 4)).toEqual([95, 1]);
    lu('h2').fortune = 3;
    expect(fermeturesDuFlux(s(), 'test').relancer).toBe('dejaRelance');
  });

  it('raté, ou réserve vide : le dé reste', () => {
    expect(tester(2, 95, 5)).toEqual([95, 2]);
    expect(tester(0, 5, 95)).toEqual([5, 0]);
  });
});
