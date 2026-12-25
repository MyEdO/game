/**
 * L'attaque re-dérivée (relance, forçage, inversion) part de l'échange visé, et la lire ne tire aucun dé.
 * LDB 17 l.23, l.68 ; LDB 12 l.40 ; LDB 14 l.116 ; LDB 23 l.209 ; #4883
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { bus, EVT, type TestJete } from './bus';
import { MELEE, poser } from './combatDeTest.testkit';
import { openAttackCascade } from './combatFlow';
import { FLOWS } from './rollFlowSpecs';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, uid: 'arme', qualities: [] };
const EPEE: Weapon = { ...MELEE, uid: 'arme' };

/** L'attaque de `A`, armé de `arme`, contre `B` (`defenseur` en plus de sa fiche) à `cases` cases, qui se bat au contact
 *  de l'allié `C` ; sa fenêtre ouverte, sans jet. */
function attaqueOuverte(arme: Weapon, cases: number, defenseur: Partial<Combatant> = {}) {
  const banc = ouvrirLeBanc();
  const mk = (id: string, kind: Combatant['kind'], x: number, over: Partial<Combatant>) =>
    combattantDeTest({ id, kind, ...(kind === 'ennemi' ? { porteurDeFiche: FICHE_DE_TEST } : {}), pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }], ...over });
  const A = mk('A', 'heros', 0, { weapons: [arme], fortune: 3, resilience: 1, skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 25 }] });
  const B = mk('B', 'ennemi', cases, { engagedWith: ['C'], ...defenseur });
  const C = mk('C', 'heros', cases + 1, { engagedWith: ['B'] });
  poser(banc, [A, B, C], A.id);
  openAttackCascade(banc.getState, banc.setState, { attackerId: A.id, targetId: B.id, location: null, result: null, weaponUid: arme.uid, tirImmobile: true }, 'Attaque', 'action/attaquer');
  return banc;
}

/** `attaqueOuverte`, jetée au dé `de`, la défense de `B` au dé `defense`. */
function attaqueJetee(arme: Weapon, cases: number, defense = 50, de = 97) {
  const banc = attaqueOuverte(arme, cases);
  imposerLesD100(de, defense);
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

  const DEFENSE_FORTE: Partial<Combatant> = { skills: [{ id: 'esquive', characteristic: 'agilite', advances: 80 }] };
  it.each([
    ['opposé', 2, DEFENSE_FORTE, true],
    ['non opposé', 6, {}, false],
  ] as const)('un tir %s que le dé caché dévierait, forcé avant le jet : l’issue du tir visé', (_nom, cases, defenseur, defendu) => {
    const force = (cache: number) => {
      const banc = attaqueOuverte(ARC, cases, defenseur);
      imposerLesD100(cache, 1);
      banc.getState().jetForcerLaReussite('attaque');
      return banc.getState().pendingAttack!;
    };
    const temoin = force(97);
    expect(!!temoin.result!.defenderDetail, 'prémisse : la défense').toBe(defendu);
    const { result, victimId } = force(attaqueJetee(ARC, cases).pose.attackerDetail!.target + 5);
    expect(victimId).toBeUndefined();
    expect(result).toMatchObject({ hit: true, attackerDetail: temoin.result!.attackerDetail });
    expect(result).toEqual(temoin.result);
  });

  it('lire la fenêtre d’un tir que son inversion dévierait ne tire aucun dé ; l’inversion jouée dévie', () => {
    const banc = attaqueOuverte(ARC, 6);
    applyOps(banc.getState().battle!.combatants.find((c) => c.id === 'A')!, [{ op: 'grantReverseToken', skill: { id: 'projectiles' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Entraînement' });
    imposerLesD100(76);
    banc.getState().jetLancer('attaque');
    const { attackerDetail } = banc.getState().pendingAttack!.result!;
    expect(attackerDetail!.target, 'prémisse : 67, l’inverse de 76, manque de la seule pénalité').toBe(55);
    vi.restoreAllMocks();
    const [graine, des] = [battleRng().graine(), vi.spyOn(battleRng(), 'int')];
    expect(FLOWS.attaque.fermetures(banc.getState).inverser, 'prémisse : l’inversion s’offre').toBeNull();
    expect(FLOWS.attaque.reversePreview(banc.getState)).toMatchObject({ roll: 67, success: false });
    expect(des).not.toHaveBeenCalled();
    expect(battleRng().graine()).toBe(graine);

    banc.getState().jetInverser('attaque');
    expect(banc.getState().pendingAttack).toMatchObject({ victimId: 'C', result: { hit: true, attackerRoll: 67 } });
    expect(des, 'le seul tirage de la victime').toHaveBeenCalledTimes(1);
  });
});
