/** La relance que garde un porteur, jouée d'office pour qui n'a pas de fenêtre. TT 11 l.96, l.100, l.104 ; #7695 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { resolveMelee } from './combat';
import type { RNG } from './dice';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps, type GameOp } from './ops';
import { jeterDOffice, relanceTenueDe } from './relanceTenue';
import type { Combatant, Weapon } from './types';

type Relance = Extract<GameOp, { op: 'relanceTenue' }>;
const CAT = catalogueDuProcessus();
const EPEE: Weapon = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hand: 'main' };
/** Un combattant (Corps à corps 40, Agilité 40) qui garde `op`, posée par `applyOps`. */
const porteur = (id: string, op?: Omit<Relance, 'op'>): Combatant => {
  const c = combattantDeTest({ id, characteristics: { 'capacite-de-combat': 40, agilite: 40 }, weapons: [EPEE] });
  if (op) applyOps(c, [{ op: 'relanceTenue', ...op }], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT });
  return c;
};
const des = (...suite: number[]): RNG => ({ int: () => suite.shift()! });
const jets = (attaquant: Combatant, defenseur: Combatant, attaqueDOffice: true | undefined, ...suite: number[]) => {
  const r = resolveMelee(attaquant, defenseur, EPEE, des(...suite, 50, 50, 50), { defense: 'parade', attaqueDOffice }, CAT);
  return [r.attackerRoll, r.defenderDetail?.roll];
};

describe('la relance gardée', () => {
  it('sert son genre de jet, à ses seules Compétences', () => {
    const c = porteur('c', { jets: ['defense'], competences: ['esquive'] });
    expect(relanceTenueDe(c, 'defense', 'esquive', CAT)?.offerte).toEqual({ tenue: true });
    expect([relanceTenueDe(c, 'defense', 'corps-a-corps', CAT), relanceTenueDe(c, 'attaque', 'esquive', CAT), relanceTenueDe(porteur('nu'), 'defense', 'esquive', CAT)]).toEqual([undefined, undefined, undefined]);
  });

  it('d’office, un échec se relance une fois ; une réussite, ou une relance de réussite, non', () => {
    const c = porteur('c', { jets: ['attaque'] }), auSucces = porteur('s', { jets: ['attaque'], surReussiteSeulement: true });
    const compte = (qui: Combatant, success: boolean) => { let n = 0; jeterDOffice(qui, 'attaque', undefined, CAT, () => { n++; return { success } as never; }); return n; };
    expect([compte(c, false), compte(c, true), compte(auSucces, false), compte(porteur('nu'), false)]).toEqual([2, 1, 1, 1]);
  });

  it('au corps à corps : l’attaque que nulle fenêtre ne tient, et la défense que le moteur jette', () => {
    const gork = porteur('gork', { jets: ['attaque'], competences: ['corps-a-corps'] }), mork = porteur('mork', { jets: ['defense'], competences: ['corps-a-corps'] });
    expect(jets(gork, porteur('d'), true, 95, 5, 30)).toEqual([5, 30]);
    expect(jets(gork, porteur('d'), undefined, 95, 30)[0]).toBe(95);
    expect(jets(porteur('a'), mork, undefined, 30, 95, 5)).toEqual([30, 5]);
  });
});
