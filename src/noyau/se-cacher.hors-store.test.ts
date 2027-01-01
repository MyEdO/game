/** Se cacher en plein combat : le geste que la règle offre à tout combattant (`regles.geste`). LDB 13 l.53, l.57 ; CRB 027 l.31, l.33 */
import { humanizeRefus } from './codex/refus';
import { poserLInventaire } from '../engine/items/pose';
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
import { emplacementsRapides } from './emplacementsRapides';
import { materialiserLaBarre } from './dispositionConsole';
import { objetDuNarratif } from './monde/resolveursDuNarratif';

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
  it('s’offre derrière un mur, fermé sous les yeux d’un adversaire, Engagé ou déjà caché, chacun de sa raison', () => {
    const raison = () => humanizeRefus(offert()!.refus, s().catalogue);
    expect(raison()).toBeNull();
    lu('h1').pos = { x: 8, y: 6 };
    expect(raison()).toBe('Un adversaire vous voit.');
    lu('h1').engagedWith = [e1]; lu(e1).engagedWith = ['h1'];
    expect(raison()).toBe('Engagé, on ne se cache pas.');
    lu('h1').engagedWith = []; lu(e1).engagedWith = [];
    lu('h1').pos = { x: 1, y: 1 };
    seCacher(5, 95);
    donnerUnTourNeuf(banc, 'h1');
    expect(raison()).toBe('Déjà caché.');
  });
  it('prend d’avance une place dans la barre de qui a travaillé sa Discrétion, à son nom, son dessin et sa raison', () => {
    const place = () => emplacementsRapides(s(), materialiserLaBarre(lu('h1'), objetDuNarratif(undefined, s().catalogue), s().catalogue)).find((e) => e?.label === 'Se cacher');
    expect(place()).toBeUndefined();
    lu('h1').skills = [{ id: 'discretion', char: 'ag', advances: 5 }] as never;
    expect(place()).toMatchObject({ icon: 'drapeau/embusque', refus: null, economie: 'action', geste: { verbe: 'jouerLeGesteOffert', args: ['h1', GESTE] } });
    lu('h1').pos = { x: 8, y: 6 };
    expect(humanizeRefus(place()!.refus, s().catalogue)).toBe('Un adversaire vous voit.');
  });
  it('garde pour un geste la place qu’un repas prendrait dans la barre', () => {
    poserLInventaire(lu('h1'), ['dejeuner', 'potion-de-guerison'].map((trappingId) => ({ uid: trappingId, trappingId, label: trappingId, kind: 'misc', enc: 0 })) as never);
    const cles = Object.values(materialiserLaBarre({ ...lu('h1'), barre: undefined }, objetDuNarratif(undefined, s().catalogue), s().catalogue).barre!.rangs).map((e) => e?.cle);
    expect([cles.includes('q-objet-potion-de-guerison'), cles.includes('q-objet-dejeuner')]).toEqual([true, false]);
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
