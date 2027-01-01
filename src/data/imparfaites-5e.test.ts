/** Les Imparfaites du cœur 5e, jouées sur le banc. CRB 070 l.161-209 */
import { describe, expect, it } from 'vitest';
import { stacks } from '../engine/conditions';
import { isEngagedWith } from '../engine/engagement';
import { chebyshev } from '../engine/grid';
import { draineEtapes } from '../noyau/cascade.testkit';
import { applyMiscast } from '../noyau/combat/contrecoupDuSort';
import { loin, lu, mage, ouvrir } from '../noyau/sortsJoues.testkit';

/** Le mage tire `de` sur la table de gravité `gravite`, à son rang d'Initiative `initiative` quand il est au combat. */
function tirer(gravite: 'mineure' | 'majeure', de: number, initiative?: number) {
  const b = ouvrir('5e', [mage(initiative === undefined ? {} : { initiative }), loin()], initiative !== undefined);
  applyMiscast(b.getState, b.setState, lu(b, 'mage'), gravite);
  draineEtapes(b.getState, 50, (e) => (e.table && !e.table.result ? de : undefined));
  return b;
}

describe('Imparfaites jouées — cœur 5e', () => {
  it('Distraction : Surpris au combat, au dernier rang compris ; hors de lui, rien. CRB 070 l.167', () => {
    expect([12, -Infinity, undefined].map((rang) => stacks(lu(tirer('mineure', 13, rang), 'mage'), 'surpris'))).toEqual([1, 1, 0]);
  });

  it('Distraction : lui seul est Surpris. CRB 070 l.167', () => {
    expect(stacks(lu(tirer('mineure', 13, 12), 'loin'), 'surpris')).toBe(0);
  });

  it('Essaim : la nuée est au contact et l’Engage. CRB 070 l.202', () => {
    const b = tirer('majeure', 63, 12);
    const nuee = b.getState().battle!.combatants.find((c) => c.summon)!;
    expect([chebyshev(nuee.pos!, lu(b, 'mage').pos!), isEngagedWith(lu(b, 'mage'), nuee)]).toEqual([1, true]);
  });
});
