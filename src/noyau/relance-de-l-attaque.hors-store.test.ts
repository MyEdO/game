/**
 * La relance de son attaque ne rejette que son dé : la défense posée reste celle de l'échange, et le tir relancé dévie
 * comme un tir neuf. LDB 17 l.23 ; LDB 12 l.40 ; LDB 14 l.116 ; #4883
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { bus, EVT, type TestJete } from './bus';
import { MELEE, poser } from './combatDeTest.testkit';
import { openAttackCascade } from './combatFlow';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, uid: 'arme', qualities: [] };
const EPEE: Weapon = { ...MELEE, uid: 'arme' };

/** L'attaque de `A`, armé de `arme`, contre `B` à `cases` cases, qui se bat au contact de l'allié `C` ; jetée au dé
 *  `de`, la défense de `B` au dé `defense`. */
function attaqueJetee(arme: Weapon, cases: number, defense = 50, de = 97) {
  const banc = ouvrirLeBanc();
  const mk = (id: string, kind: Combatant['kind'], x: number, over: Partial<Combatant>) =>
    combattantDeTest({ id, kind, ...(kind === 'ennemi' ? { porteurDeFiche: FICHE_DE_TEST } : {}), pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }], ...over });
  const A = mk('A', 'heros', 0, { weapons: [arme], fortune: 3, skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 5 }] });
  const B = mk('B', 'ennemi', cases, { engagedWith: ['C'] });
  const C = mk('C', 'heros', cases + 1, { engagedWith: ['B'] });
  poser(banc, [A, B, C], A.id);
  imposerLesD100(de, defense);
  openAttackCascade(banc.getState, banc.setState, { attackerId: A.id, targetId: B.id, location: null, result: null, weaponUid: arme.uid, tirImmobile: true }, 'Attaque', 'action/attaquer');
  banc.getState().jetLancer('attaque');
  const pose = banc.getState().pendingAttack!.result!;
  return { banc, pose, relancer: (de: number) => {
    imposerLesD100(de, 1);
    banc.getState().jetRelancer('attaque');
    const pa = banc.getState().pendingAttack!;
    expect(pa.rerolled, 'prémisse : relancée').toBe(true);
    return pa;
  } };
}

/** Le tir de `A` que `B` esquive, tombé dans la seule pénalité du tir dans la mêlée : il a dévié sur `C`. `manque`, le
 *  même tir sans touche possible. */
function tirDevie() {
  const { pose: manque } = attaqueJetee(ARC, 2, 2);
  expect(manque.defenderDetail?.success, 'prémisse : la cible s’est défendue').toBe(true);
  const devie = manque.attackerDetail!.target + 5;
  const { banc } = attaqueJetee(ARC, 2, 2, devie);
  const pa = () => banc.getState().pendingAttack!;
  expect(pa(), 'prémisse : le tir a dévié').toMatchObject({ victimId: 'C', result: { hit: true } });
  expect(pa().result!.defenderDetail, 'l’engagé touché ne s’est pas défendu').toBeUndefined();
  return { banc, manque, devie, pa };
}

describe('relancer son attaque', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([['en mêlée', EPEE, 1], ['d’un tir à bout portant', ARC, 2]] as const)('%s : le dé de l’attaquant, contre la défense posée', (_nom, arme, cases) => {
    const { pose, relancer } = attaqueJetee(arme, cases);
    expect(pose.defenderDetail?.roll, 'prémisse : la cible s’est défendue').toBe(50);
    const { result } = relancer(4);
    expect(result!.attackerRoll).toBe(4);
    expect(result!.attackerDetail!.target).toBe(pose.attackerDetail!.target);
    expect(result!.defenderDetail).toEqual(pose.defenderDetail);
  });

  it('un tir défendu que la seule ligne du tir dans la mêlée fait manquer dévie sur l’engagé de la cible', () => {
    const { pose, relancer } = attaqueJetee(ARC, 2, 2);
    expect(pose.defenderDetail?.success, 'prémisse : la cible s’est défendue').toBe(true);
    const { result, victimId } = relancer(pose.attackerDetail!.target + 5);
    expect(result!.hit).toBe(true);
    expect(victimId).toBe('C');
  });

  it('un tir que la cible n’oppose pas se relance', () => {
    const { pose, relancer } = attaqueJetee(ARC, 6);
    expect(pose.defenderDetail, 'prémisse : aucune défense').toBeUndefined();
    const { result, victimId } = relancer(4);
    expect(result).toMatchObject({ hit: true, attackerRoll: 4 });
    expect(victimId).toBeUndefined();
  });

  it('un tir défendu puis dévié, relancé par le Pacte : le seul dé de l’attaquant, contre la défense posée de la cible visée', () => {
    const { banc, manque, devie, pa } = tirDevie();
    const jets: TestJete[] = [];
    imposerLesD100(97, 60);
    const taire = bus.on(EVT.TEST_JETE, (jet) => { jets.push(jet); });
    try { banc.getState().jetPactiser('attaque'); } finally { taire(); }
    expect(jets.map(({ porteur, relance }) => ({ porteur, relance }))).toEqual([{ porteur: 'A', relance: true }]);
    expect(pa().victimId).toBeUndefined();
    expect(pa().result).toMatchObject({ hit: false, attackerRoll: 97 });
    expect(pa().result!.attackerDetail!.target, 'la cible du tir visé').toBe(manque.attackerDetail!.target);
    expect(pa().result!.defenderDetail).toEqual(manque.defenderDetail);

    imposerLesD100(devie, 1);
    banc.getState().jetPactiser('attaque');
    expect(pa(), 'la déviation se rejoue').toMatchObject({ victimId: 'C', result: { hit: true, attackerRoll: devie } });
  });

  it('un dé imposé sur un tir dévié rejoue l’échange contre la cible visée', () => {
    const { banc, manque, pa } = tirDevie();
    banc.getState().jetImposerLeResultat('attaque', 4);
    expect(pa().victimId).toBeUndefined();
    expect(pa().result!.attackerDetail!.target).toBe(manque.attackerDetail!.target);
    expect(pa().result!.defenderDetail).toEqual(manque.defenderDetail);
  });

  it('+1 DR à un tir dévié s’ajoute au Test du tir visé, contre la défense posée', () => {
    const { banc, manque, devie, pa } = tirDevie();
    banc.getState().jetImposerLeResultat('attaque', devie);
    const { sl } = pa().result!.echangeVise!.attackerDetail!;
    expect(pa().victimId, 'prémisse : toujours dévié').toBe('C');
    banc.getState().jetAjouterUnDR('attaque');
    expect(pa().victimId).toBe('C');
    expect(pa().result!.echangeVise!.attackerDetail!.sl).toBe(sl + 1);
    expect(pa().result!.echangeVise!.defenderDetail).toEqual(manque.defenderDetail);
  });
});
