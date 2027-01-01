/** Se cacher en plein combat : le geste que la règle offre à tout combattant (`regles.geste`). LDB 13 l.53, l.57 ; CRB 027 l.31, l.33 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setCadence } from '../engine/cadence';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { apercoit, reperagesOuverts } from '../engine/perception';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { combatReduit, donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { surprendreParLInvisible } from './combat/arme';
import { formeInapercue } from './visionDuGroupe';
import { emptyScene } from './monde/sceneNeuve';
import { testScene } from '../scenes/scene.testkit';
import { fireTriggers } from './declenchement';
import { poserLesBlessures } from '../engine/characteristics';

const GESTE = 'regles/se-cacher';
let banc: Banc;
let e1: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => s().battle!.combatants.find((c) => c.id === id)!;
const offert = () => offresDesGestesOfferts(s(), 'h1').find((o) => o.id === GESTE);
const cache = () => !apercoit(lu(e1), lu('h1'), s().catalogue);
/** `h1` se cache : le Test tombe à `roll`, celui de son adversaire à `contre` ; rend les étapes jouées. */
function seCacher(roll: number, contre: number) {
  banc.actions.jouerLeGesteOffert('h1', GESTE);
  return draineEtapes(banc.getState, 20, (cur) => (cur?.actorId === e1 ? contre : roll));
}

beforeEach(() => {
  banc = ouvrirLeBanc({ desFixes: true });
  setCadence('manuel');
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  [e1] = combatReduit(banc, testScene(), party, 1).E.map((c) => c.id);
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
  const tiles = Array(80).fill('sol');
  for (let y = 0; y < 6; y++) tiles[y * 10 + 4] = 'mur';
  lu('h1').pos = { x: 1, y: 1 }; lu('h2').pos = { x: 1, y: 7 }; lu(e1).pos = { x: 8, y: 1 };
  banc.setState({ lightLevel: 1, scene: { ...emptyScene('scene-test', 10, 8), layers: [{ z: 0, tiles }] } as never });
  donnerUnTourNeuf(banc, 'h1');
});
afterEach(() => setCadence('manuel'));

describe('se cacher', () => {
  it('s’offre derrière un mur, ni sous les yeux d’un adversaire, ni Engagé', () => {
    expect(offert()?.refus).toBeNull();
    lu('h1').pos = { x: 8, y: 6 };
    expect(offert()).toBeUndefined();
  });
  it('réussi, il cache son homme et prend l’Action', () => {
    seCacher(5, 95);
    expect([cache(), formeInapercue(s(), lu('h1')), s().battle!.acted, offert()?.refus]).toEqual([true, 'tapi', true, { motif: 'actionSpent' }]);
  });
  it('raté, il ne cache personne', () => {
    seCacher(95, 5);
    expect([cache(), s().battle!.acted]).toEqual([false, true]);
  });
  it('l’adversaire qui a la cachette sous les yeux la perce par un Test de Perception, que `percer` les invisibles n’épargne pas', () => {
    seCacher(5, 95);
    lu(e1).activeEffects = [{ label: 'voit l’invisible', source: { kind: 'sort', id: 'alerte' }, bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'percer', quoi: ['invisible'] }] }];
    expect(cache()).toBe(true);
    expect(reperagesOuverts(lu(e1), lu('h1'), s().catalogue).flatMap((r) => r.tests)).toEqual([{ skill: { id: 'perception' }, difficulty: 'accessible' }]);
  });
  it('sa cible est Surprise par son premier coup, qui le trahit ; un bruit fort aussi', () => {
    seCacher(5, 95);
    surprendreParLInvisible(banc.getState, lu('h1'), lu(e1));
    expect([hasCondition(lu(e1), 'surpris', s().catalogue), lu(e1).activeEffects?.length ?? 0]).toEqual([true, 0]);
    fireTriggers(banc.getState, lu('h1'), 'onAttackResolved', { set: banc.setState } as never);
    expect(cache()).toBe(false);
    donnerUnTourNeuf(banc, 'h1');
    seCacher(5, 95);
    expect(cache()).toBe(true);
    fireTriggers(banc.getState, lu('h1'), 'onBruit', { set: banc.setState } as never);
    expect(cache()).toBe(false);
  });
});
