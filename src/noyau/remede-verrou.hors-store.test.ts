/**
 * REMÈDE D'ÉTAT ET VERROU — l'offre et le dispatcher rendent le même verdict, lu au même endroit
 * (`isConditionLocked`). Un État verrouillé ne se retire par aucun moyen (`LDB 18 l.15`) : le geste
 * qui le viserait est refusé AVANT de coûter quoi que ce soit, et la raison est dite.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { ACTION_GATES, type ActionCtx } from './gestesOfferts';
import { actionGate } from './actionRegistry';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { carryOverState } from '../engine/persistence';
import type { ActionDef } from './gestesOfferts';
import type { ConditionInstance } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function setup() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  H.engagedWith = [];
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), movementUsed: 0, acted: false }, pendingCascade: null });
  return { H };
}

const ctxDe = (def?: ActionDef): ActionCtx => {
  const battle = banc.getState().battle!;
  return { scene: banc.getState().scene, active: battle.combatants.find((c) => c.camp === 'groupe')!, battle, def, gameTime: banc.getState().gameTime };
};

describe('remède d’État — un État VERROUILLÉ refuse le Test, et le dit', () => {
  it('En flammes verrouillé par un acte de soin : la case est fermée ET le dispatcher n’ouvre rien', () => {
    const { H } = setup();
    projeterLesEtats(H, [{ id: 'en-flammes', value: 1, unlockBy: 'medicalAid' }] as ConditionInstance[]);
    banc.setState({ battle: { ...banc.getState().battle! } });
    const verdict = actionGate('roulade', ctxDe());
    expect(verdict.ok, 'un remède offert sur un État que le Test ne peut pas ôter').toBe(false);
    expect(verdict.reason).toEqual({ motif: 'verrouParActe', acte: 'medicalAid' });
    banc.getState().seRemettre(H.id, 'en-flammes');
    expect(banc.getState().pendingCascade, 'le Test s’est ouvert sur un État verrouillé').toBeNull();
    expect(hasCondition(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, 'en-flammes')).toBe(true);
  });

  it('À Terre tenu par la Prière : se relever est refusé, le refus nomme la Prière, et le Mouvement reste (LDB 40 l.59 ; CRB 065 l.46)', () => {
    const { H } = setup();
    projeterLesEtats(H, [{ id: 'a-terre', value: 1, unlockBy: 'priere' }] as ConditionInstance[]);
    banc.setState({ battle: { ...banc.getState().battle! } });
    expect(actionGate('relevement', ctxDe())).toMatchObject({ ok: false, reason: { motif: 'verrouParActe', acte: 'priere' } });
    const avant = banc.getState().battle;
    banc.getState().seRelever();
    expect(banc.getState().battle, 'le geste refusé ne change rien').toBe(avant);
    const vivant = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(hasCondition(vivant, 'a-terre')).toBe(true);
    expect(carryOverState(vivant, [], banc.getState().catalogue).conditions, 'la fin de rencontre ne le lève pas').toMatchObject([{ id: 'a-terre', unlockBy: 'priere' }]);
    projeterLesEtats(H, [{ id: 'a-terre', value: 1 }] as ConditionInstance[]);
    banc.getState().seRelever();
    expect(hasCondition(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, 'a-terre'), 'témoin : sans verrou, il se relève').toBe(false);
  });

  it('TÉMOIN — sans verrou, la même case est offerte et le Test s’ouvre', () => {
    const { H } = setup();
    projeterLesEtats(H, [{ id: 'en-flammes', value: 1 }] as ConditionInstance[]);
    banc.setState({ battle: { ...banc.getState().battle! } });
    expect(actionGate('roulade', ctxDe()).ok).toBe(true);
    banc.getState().seRemettre(H.id, 'en-flammes');
    expect(banc.getState().pendingCascade?.participants.some((st) => st.kind === 'liberation'), 'le Test ne s’est pas ouvert').toBe(true);
  });

  // Le Test de récupération est un prérequis du DISPATCHER (`seRemettre`), pas une propriété
  // du remède : un remède-GESTE sur un État sans `recover` ni verrou reste OFFERT.
  it('un remède-GESTE sur un État sans Test ni verrou est OFFERT ; seul le gate de Test le refuse', () => {
    const { H } = setup();
    const etat = 'assourdi';
    expect(entreeDe('etats', etat, catalogueDuProcessus())!.recover, 'la fixture a gagné un Test : elle ne mesure plus rien').toBeUndefined();
    expect(entreeDe('etats', etat, catalogueDuProcessus())!.lockedUntil, 'la fixture a gagné un verrou').toBeUndefined();
    projeterLesEtats(H, [{ id: etat, value: 1 }] as ConditionInstance[]);
    banc.setState({ battle: { ...banc.getState().battle! } });
    const def = { id: idDeFixture('action', 'remede-fixture'), rule: { id: etat, type: 'etat' } } as ActionDef;
    expect(ACTION_GATES['etat-porte'](ctxDe(def)).ok, 'l’État est porté').toBe(true);
    expect(ACTION_GATES['remede-atteignable'](ctxDe(def)).ok, 'aucun verrou : le geste est atteignable').toBe(true);
    const parTest = ACTION_GATES['etat-recuperable-par-test'](ctxDe(def));
    expect(parTest.ok, 'cet État ne se retire pourtant par aucun Test').toBe(false);
    expect(parTest.reason).toEqual({ motif: 'stateNoRecoverTest' });
  });
});
