/** Le courage en bataille : le Test de qui se bat seul contre plusieurs, sans allié près de lui, et le chant du barde (`reglesOptionnelles`, MyEdO/game#5215). */
import { beforeEach, expect, it } from 'vitest';
import { relanceGratuite } from '../../../src/engine/activeFlags';
import { hasCondition } from '../../../src/engine/conditions';
import { blessuresDeBase } from '../../../src/engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../../../src/engine/items/armesDuPorteur';
import { testValue } from '../../../src/engine/skills';
import type { Combatant } from '../../../src/engine/types';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { draineEtapes } from '../../../src/noyau/cascade.testkit';
import { fireTurnStartTriggers } from '../../../src/noyau/combat/turnHooks';
import { combatReduit, heroDuDuel, MELEE } from '../../../src/noyau/combatDeTest.testkit';
import { JEU } from '../partie';
import { testScene } from '../../../src/scenes/scene.testkit';
import { poserLesBlessures } from '../../../src/engine/characteristics';

const CATALOGUE = composerLeJeu(JEU.composition);
let banc: Banc;
let ennemis: string[];
const lu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** `id` ouvre son Tour, son Test tombe à 99 ; rend combien de Tests il a faits, et s'il est Brisé. */
const ouvrirSonTour = (id: string): [number, boolean] => {
  fireTurnStartTriggers(banc.getState, banc.setState, lu(id));
  const tests = draineEtapes(banc.getState, 20, () => 99).filter((e) => e.actorId === id).length;
  return [tests, hasCondition(lu(id), 'brise', CATALOGUE)];
};

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'manuel', desFixes: true });
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  ennemis = combatReduit(banc, testScene(), party, 2).E.map((c) => c.id);
  for (const c of banc.getState().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
  lu('h1').pos = { x: 5, y: 5 }; lu('h2').pos = { x: 15, y: 5 };
  lu(ennemis[0]).pos = { x: 6, y: 5 }; lu(ennemis[1]).pos = { x: 4, y: 5 };
  lu('h1').engagedWith = [...ennemis];
  for (const e of ennemis) lu(e).engagedWith = ['h1'];
});

it('Engagé par deux, loin des siens, il fait un Test de Calme ; raté, il est Brisé', () => {
  expect(ouvrirSonTour('h1')).toEqual([1, true]);
});
it('sous la Foi absolue, seule contre plusieurs, elle n’éprouve pas son courage, et relance ses Tests ratés contre la Peur et la Terreur, eux seuls', () => {
  lu('h1').talents = [{ talentId: 'foi-absolue', times: 1 }];
  recomputeLoadout(lu('h1'), CATALOGUE);
  expect(ouvrirSonTour('h1')).toEqual([0, false]);
  expect(['peur', 'terreur', 'frenesie', undefined].map((psych) => relanceGratuite(lu('h1'), 'calme', true, { psych }, CATALOGUE) !== undefined)).toEqual([true, true, false, false]);
  expect(relanceGratuite(lu('h1'), 'calme', false, { psych: 'peur' }, CATALOGUE), 'un Test réussi ne se relance pas').toBeUndefined();
});
it.each(['determination-absolue', 'plan-malin'])('« %s » relance un Test de Commandement raté, lui seul', (talentId) => {
  lu('h1').talents = [{ talentId, times: 1 }];
  expect([['commandement', true], ['commandement', false], ['calme', true]].map(([c, rate]) => relanceGratuite(lu('h1'), c as string, rate as boolean, {}, CATALOGUE) !== undefined)).toEqual([true, false, false]);
});
it('un allié près de lui, ou un seul adversaire, et nul Test ne se fait', () => {
  lu('h2').pos = { x: 8, y: 5 };
  expect(ouvrirSonTour('h1')).toEqual([0, false]);
  lu('h2').pos = { x: 15, y: 5 };
  lu('h1').engagedWith = [ennemis[0]]; lu(ennemis[1]).engagedWith = [];
  expect(ouvrirSonTour('h1')).toEqual([0, false]);
});
it('la règle vaut pour l’adversaire autant que pour le héros', () => {
  lu('h2').pos = { x: 7, y: 5 }; lu(ennemis[1]).pos = { x: 15, y: 9 };
  lu('h1').engagedWith = [ennemis[0]]; lu('h2').engagedWith = [ennemis[0]];
  lu(ennemis[0]).engagedWith = ['h1', 'h2']; lu(ennemis[1]).engagedWith = [];
  expect(ouvrirSonTour(ennemis[0])[1]).toBe(true);
});
it('le Chant de guerre du barde donne +10 en Calme aux siens à douze mètres, une fois quel que soit le nombre de bardes, et rien à l’adversaire', () => {
  const calme = (id: string) => testValue(lu(id), { skill: { id: 'calme' } }, undefined, CATALOGUE);
  const nus = [calme('h1'), calme(ennemis[0])];
  const chanter = (...bardes: string[]) => { for (const id of bardes) lu(id).talents = [{ talentId: 'chant-de-guerre', times: 1 }]; banc.setState({ battle: { ...banc.getState().battle! } }); };
  lu('h2').pos = { x: 8, y: 5 };
  chanter('h2');
  expect([calme('h1'), calme(ennemis[0])]).toEqual([nus[0] + 10, nus[1]]);
  chanter('h1');
  expect(calme('h1')).toBe(nus[0] + 10);
  lu('h1').talents = []; lu('h2').pos = { x: 15, y: 5 };
  chanter('h2');
  expect(calme('h1'), 'trop loin').toBe(nus[0]);
});
