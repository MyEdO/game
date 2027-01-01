/**
 * La relance qu'un lanceur impose au Test du porteur de son Sort (op `relanceImposee`) : payée de sa Chance, à son siège, une fois
 * par jet, et jouée par l'IA à la porte des jets. LDB 48 l.195 ; LDB 17 l.23 ; LDB 12 l.40
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { reverseRoll } from '../engine/tests';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { jeterLeD100 } from './battleRng.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { frozenOpposedBatchStep, rollFrozenOpposedAttacker } from './combat/jetDuTestDeclenche';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { doAttack } from './combat/porterLeCoup';
import { resolveAttack } from './combat/resolution';
import { startDisengage } from './rompreLeContact';
import { etapeTenue, prendreLaVoie } from './rompreLeContact.testkit';
import { modalOwnerOf } from './modalArbiter';
import { testFlow } from './monde/flow';
import { intentAllowedFor } from './netOwnership';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { relanceDeLIA } from './fluxDeJet/depenses';
import { openBand, openSequence } from './rollSeam';
import { fermeturesDuFlux } from './verbesOuverts';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';

let banc: Banc;
const s = () => banc.getState();
const lu = (id: string): Combatant => (s().battle?.combatants ?? s().party).find((c) => c.id === id)!;
const des = (...faces: number[]): void => poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
/** Pose `relanceImposee` sur `id`, comme un Sort de cinq Rounds de `lanceur`. */
const maudire = (id: string, lanceur: string): void => {
  applyOps(lu(id), [{ op: 'relanceImposee' } as GameOp], { idNeuf: idsDeTest, auteurId: lanceur, caster: lu(lanceur), catalogue: s().catalogue, label: 'sort de fixture', source: { kind: 'sort', id: 'alerte' }, sourceSpell: { spellId: 'alerte', casterId: lanceur }, defaultDurationRounds: 5 } as never);
};

const enCombat = (chance = 2, ennemis = 1): void => {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  const heros = (id: string, fortune: number) => ({ ...heroDuDuel(), id, label: id, fortune, wounds: { ...blessuresDeBase(200), current: 200 } }) as Combatant;
  const ids = new Map(combatReduit(banc, testScene(), [heros('h1', chance), heros('h2', 0)], ennemis).E.map((e, i) => [e.id, `e${i + 1}`]));
  for (const [id, neuf] of ids) Object.assign(lu(id), { id: neuf, label: neuf, fortune: 0, weapons: [MELEE], wounds: { ...blessuresDeBase(200), current: 200 } });
  Object.assign(lu('h2'), { pos: { x: 11, y: 10 } });
  const { battle } = s();
  banc.setState({ battle: { ...battle!, order: battle!.order.map((id) => ids.get(id) ?? id), bandes: {} } } as never);
};
const defense = () => fermeturesDuFlux(s(), 'cascade', idDeLaDefense(s())).imposerLaRelance;
const attaquer = (de: number): void => { des(de); doAttack(banc.getState, banc.setState, PASSE, lu('e1'), lu('h2')); };
afterEach(() => { vi.restoreAllMocks(); });

describe('la relance imposée à une attaque figée', () => {
  it('le lanceur paie 1 Chance, l’attaque se rejette, une seule fois', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    expect(defenseEnCours(s())!.atk.roll).toBe(5);
    expect(defense()).toBeNull();
    des(97, 3);
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
    expect([defenseEnCours(s())!.atk.roll, defenseEnCours(s())!.atk.success, lu('h1').fortune]).toEqual([97, false, 1]);
    expect(defense()).toBe('dejaRelance');
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
    expect([defenseEnCours(s())!.atk.roll, lu('h1').fortune]).toEqual([97, 1]);
  });

  it('après la défense jetée, l’issue du coup se relit, le dé du défenseur gardé', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    des(60);
    s().jetLancer('cascade', idDeLaDefense(s()));
    const def = defenseEnCours(s())!.def!.roll;
    expect(defenseEnCours(s())!.result!.hit).toBe(true);
    des(97);
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
    expect([defenseEnCours(s())!.def!.roll, defenseEnCours(s())!.result!.hit, defenseEnCours(s())!.result!.attackerDetail!.roll]).toEqual([def, false, 97]);
  });

  it('réserve vide : fermée ; sans le Sort : non offerte', () => {
    enCombat(0);
    maudire('e1', 'h1');
    attaquer(5);
    expect(defense()).toBe('sansChance');
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
    expect(defenseEnCours(s())!.atk.roll).toBe(5);
    enCombat();
    attaquer(5);
    expect(defense()).toBe('nonOffert');
  });

  it('la relance payée se sauve : relue, elle ne se rouvre pas', () => {
    enCombat();
    maudire('e1', 'h1');
    attaquer(5);
    des(97);
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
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
    const sieges = (verbe: string) => [0, 1].map((x) => intentAllowedFor(s(), x, verbe as never, ['cascade', idDeLaDefense(s())]));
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

  it('l’attaquant du Désengagement se relance, l’Esquive gardée', () => {
    enCombat();
    maudire('e1', 'h1');
    lu('h2').engagedWith = ['e1']; lu('e1').engagedWith = ['h2'];
    banc.setState({ battle: { ...s().battle!, turn: s().battle!.order.indexOf('h2') } });
    startDisengage(banc.getState, banc.setState, lu('h2'));
    des(5, 60);
    prendreLaVoie(s, 'esquive');
    const etape = () => etapeTenue(s(), 'esquiveDuDesengagement')!;
    s().jetLancer('cascade', etape().id);
    const { roll } = etape().result!;
    expect(etape().meta!.opposed!.aT.roll).toBe(5);
    des(97);
    s().jetImposerLaRelance('cascade', etape().id);
    expect([etape().meta!.opposed!.aT.roll, etape().result!.roll, lu('h1').fortune]).toEqual([97, roll, 1]);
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
    doAttack(banc.getState, banc.setState, PASSE, lu('e1'), lu('h2'));
    expect(defenseEnCours(s())!.result!.hit).toBe(true);
    expect(lu('h2').wounds.current).toBe(avant);
    expect(modalOwnerOf(s())).toBe('h1');
    des(96);
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
    expect(defenseEnCours(s())!.result!.hit).toBe(false);
    s().jetValider('cascade');
    expect([defenseEnCours(s()) ?? null, lu('h2').wounds.current]).toEqual([null, avant]);
  });
});

describe('les autres coups et l’opposition d’une bande', () => {
  const ARC = { type: 'distance', uid: 'arc', label: 'Arc', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [], loaded: true } as never;
  /** Le tirage de la victime parmi les engagés : le premier rang. */
  const SEUL_ENGAGE = 0;
  /** L’archer maudit e1 tire sur h2, que son allié e2 tient au contact : `de` ne manque que par le tir dans la mêlée. LDB 14 l.114 */
  const tirer = (de: number): void => {
    enCombat(2, 2);
    Object.assign(lu('e1'), { pos: { x: 17, y: 10 }, weapons: [ARC], characteristics: { ...lu('e1').characteristics, 'capacite-de-tir': 60 }, skills: [] });
    Object.assign(lu('e2'), { pos: { x: 12, y: 10 }, engagedWith: ['h2'] });
    Object.assign(lu('h2'), { engagedWith: ['e2'], weapons: [] });
    maudire('e1', 'h1');
    des(de, SEUL_ENGAGE);
    doAttack(banc.getState, banc.setState, PASSE, lu('e1'), lu('h2'));
  };
  const cible = () => attaqueDuTir().target;
  const attaqueDuTir = () => defenseEnCours(s())!.result!.attackerDetail!;

  it('un tir dévié se montre avant le dé de sa victime ; relancé, il manque, touche celle qu’il visait, ou dévie de nouveau', () => {
    tirer(1);
    const seuil = cible();
    const issue = (de: number) => {
      tirer(seuil + 5);
      expect([defenseEnCours(s())!.defenderId, defenseEnCours(s())!.result!.hit], 'dévié').toEqual(['h2', false]);
      des(de, SEUL_ENGAGE);
      s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
      const pd = defenseEnCours(s())!;
      return [pd.defenderId, pd.result!.hit, lu('h1').fortune, defense()];
    };
    expect([issue(97), issue(2), issue(seuil + 6)]).toEqual([['h2', false, 1, 'dejaRelance'], ['h2', true, 1, 'dejaRelance'], ['h2', false, 1, 'dejaRelance']]);
    const avant = lu('e2').wounds.current;
    des(SEUL_ENGAGE);
    s().jetValider('cascade');
    draineCascade(banc.getState, 5);
    expect(defenseEnCours(s()) ?? null).toBeNull();
    expect(lu('e2').wounds.current).toBeLessThan(avant);
  });

  it('le jet figé d’une bande se relance d’une rangée, et toutes ses rangées se relisent (LDB 13 l.67)', () => {
    enCombat();
    maudire('e1', 'h1');
    des(5);
    const epreuve = { skill: { id: 'calme' as never }, difficulty: 'intermediaire', opposed: { attacker: 'force-mentale' }, stake: { key: { dataset: 'regles', id: 'adversaire-invisible' } } } as never;
    const aT = rollFrozenOpposedAttacker(lu('e1'), { characteristic: 'force-mentale' }, 'intermediaire', () => false, s().catalogue);
    const bande = frozenOpposedBatchStep([lu('h1'), lu('h2')], epreuve, { onSuccess: EMPTY_FLOW, onFail: EMPTY_FLOW }, EMPTY_FLOW, lu('e1'), aT, () => false, s().catalogue)!;
    openSequence(banc.getState, banc.setState, { title: fixtureText('Bande'), purpose: 'combat', steps: [bande] });
    const etape = () => s().pendingCascade!.participants[0];
    const rangees = () => etape().participants!.map((r) => [r.result?.roll, r.result?.success]);
    des(60, 60);
    s().jetLancer('cascadeEnBande', 'h1');
    s().jetLancer('cascadeEnBande', 'h2');
    expect(rangees()).toEqual([[60, false], [60, false]]);
    expect([modalOwnerOf(s()), fermeturesDuFlux(s(), 'cascadeEnBande', 'h2').imposerLaRelance]).toEqual(['*', null]);
    des(99);
    s().jetImposerLaRelance('cascadeEnBande', 'h2');
    expect([etape().meta!.opposed!.aT.roll, rangees(), lu('h1').fortune]).toEqual([99, [[60, true], [60, true]], 1]);
    expect(['h1', 'h2'].map((id) => fermeturesDuFlux(s(), 'cascadeEnBande', id).imposerLaRelance)).toEqual(['dejaRelance', 'dejaRelance']);
    s().jetValider('cascade');
    expect(s().pendingCascade ?? null).toBeNull();
  });

  it('la seconde frappe de deux armes se montre et se relance (LDB 10 l.769)', () => {
    enCombat();
    maudire('e1', 'h1');
    lu('h2').aiControlled = true;
    Object.assign(lu('e1'), { weapons: [{ ...MELEE, uid: 'm', hand: 'main' }, { ...MELEE, uid: 'o', hand: 'secondaire' }] });
    des(5, 97);
    const attaque = resolveAttack(banc.getState, lu('e1'), lu('h2'), lu('e1').weapons[0], jeterLeD100)!;
    applyAttackResult(banc.getState, banc.setState, lu('e1'), lu('h2'), attaque.weapon, attaque.res, { suite: { dualMain: { offWeaponUid: 'o', par: 'machine' } } } as never);
    while (s().pendingCascade && !defenseEnCours(s())) avanceEtapeCascade(banc.getState);
    const pd = defenseEnCours(s())!;
    expect(pd.suite).toMatchObject({ mode: 'machine', coup: { secondeFrappe: true } });
    expect(pd.atk.roll).toBe(reverseRoll(attaque.res.attackerRoll));
    des(98);
    s().jetImposerLaRelance('cascade', idDeLaDefense(s()));
    expect([defenseEnCours(s())!.atk.roll, defenseEnCours(s())!.atk.success, lu('h1').fortune]).toEqual([98, false, 1]);
  });
});

describe('le lanceur que joue l’IA', () => {
  it('ne dépense rien contre la réussite d’un des siens', () => {
    const chance = (porteur: string) => {
      enCombat(0, 2);
      lu('e1').fortune = 2;
      maudire(porteur, 'e1');
      des(5, 95);
      relanceDeLIA(banc.getState, banc.setState, { porteur, teste: { characteristic: 'force' } } as never);
      return lu('e1').fortune;
    };
    expect([chance('h2'), chance('e2')]).toEqual([1, 2]);
  });

  const tester = (chance: number, ...faces: number[]) => {
    enCombat(0);
    lu('e1').fortune = chance;
    maudire('h2', 'e1');
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' as never }, difficulty: 'intermediaire', drRequis: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW), 'h2' as never);
    banc.setState({ pendingCascade: testAvec(s(), null, { champs: { actorId: 'h2' } }) });
    des(...faces);
    s().jetLancer('cascade', idDuTest(s()));
    return [testOuvert(s())!.roll, lu('e1').fortune];
  };

  it('réussi : relancé à la porte des jets, 1 Chance payée ; la relance n’est plus offerte au jeteur', () => {
    expect(tester(2, 5, 95, 4)).toEqual([95, 1]);
    lu('h2').fortune = 3;
    expect(fermeturesDuFlux(s(), 'cascade', idDuTest(s())).relancer).toBe('dejaRelance');
  });

  it('raté, ou réserve vide : le dé reste', () => {
    expect(tester(2, 95, 5)).toEqual([95, 2]);
    expect(tester(0, 5, 95)).toEqual([5, 0]);
  });
});
