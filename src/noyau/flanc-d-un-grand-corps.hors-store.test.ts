/** De quel côté un attaquant prend une créature de plusieurs cases. LDB 14 l.62 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { attackEnv } from './combat/environnement';
import { resolveAttack } from './combat/resolution';
import { battle as batailleDeTest } from './pionsEtages.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { engage } from '../engine/engagement';
import type { Weapon } from '../engine/types';
import type { Dir8 } from '../geometry/dir8';
import { PASSE } from './laissezPasser.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { poserLEtat } from '../engine/poseDesEtats';

const EPEE = { label: 'Épée', type: 'melee', subType: 'base', qualities: [], damage: { flat: 4 } } as unknown as Weapon;

/** L'ogre, deux cases de côté depuis (5, 5), au cap `cap`, Engagé avec un homme en `depuis`. */
function contact(cap: Dir8, depuis: { x: number; y: number }) {
  const banc = ouvrirLeBanc({ graine: 7 });
  const ogre = combattantDeTest({ id: 'ogre', camp: 'ennemis', size: 'grande', pos: { x: 5, y: 5 } });
  const homme = combattantDeTest({ id: 'homme', camp: 'groupe', pos: depuis });
  engage(homme, ogre);
  banc.setState({ scene: emptyScene('pre', 12, 12), party: [homme], battle: { ...batailleDeTest([homme, ogre]), order: ['homme', 'ogre'], turn: 0, round: 1, movementUsed: 0, acted: false, over: null, log: [] }, facing: { ogre: cap, homme: 'N' } });
  return { banc, ogre, homme };
}
const aRevers = (cap: Dir8, x: number, y: number) => {
  const { banc, ogre, homme } = contact(cap, { x, y });
  return attackEnv(banc.getState, homme, ogre, EPEE).flankRear;
};

describe('une créature de deux cases de côté', () => {
  it('prise de dos sur ses deux colonnes', () => {
    expect([5, 6].map((x) => aRevers('N', x, 7))).toEqual([true, true]);
  });

  it('prise de flanc sur sa seconde colonne comme sur la première', () => {
    expect([5, 6].map((x) => aRevers('E', x, 7))).toEqual([true, true]);
  });

  it('abordée de face sur sa seconde colonne comme sur la première', () => {
    expect([5, 6].map((x) => aRevers('NO', x, 4))).toEqual([false, false]);
  });

  it('le coup les tourne l’un vers l’autre', () => {
    const { banc, ogre, homme } = contact('S', { x: 6, y: 4 });
    const { res, weapon } = resolveAttack(banc.getState, homme, ogre, EPEE, jeterLeD100)!;
    applyAttackResult(banc.getState, banc.setState, homme, ogre, weapon, res, { suite: { passe: PASSE } });
    expect(banc.getState().facing).toMatchObject({ homme: 'S', ogre: 'N' });
  });

  /* LDB 14 l.62 ; LDB 16 l.29 ; MyEdO/game#1001 */
  it.each([['N', ['Assourdi', 'Flanc/dos']], ['S', []]] as const)('Assourdie, tournée vers %s : le jet porte chaque ligne qu’il applique, et rien d’autre', (cap, lignes) => {
    const { banc, ogre, homme } = contact(cap, { x: 5, y: 7 });
    poserLEtat(ogre, 'assourdi', 1, banc.getState().catalogue);
    const { res } = resolveAttack(banc.getState, homme, ogre, EPEE, jeterLeD100)!;
    const { base, target, mods = [], difficultyParts = [] } = res.attackerDetail!;
    const portees = [...mods, ...difficultyParts];
    expect(portees.map((l) => l.label)).toEqual([...lignes.slice(0, 1), 'Taille (plus petit)', ...lignes.slice(1)]);
    expect(portees.reduce((n, l) => n + l.value, base)).toBe(target);
  });
});
