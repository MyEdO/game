/** La relance que garde un porteur, jouée d'office pour qui n'a pas de fenêtre. TT 11 l.96, l.100, l.104 ; #7695 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { resolveMelee } from './toucheResolue';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { jeterDOffice, relanceTenueDe } from './relanceTenue';
import { cibleDuTest, deTombe } from './tests';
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
/** Les jets d'un coup : les dés de l'attaquant, puis ceux du défenseur, chacun son premier et celui de sa relance. */
const jets = (attaquant: Combatant, defenseur: Combatant, [attaque, relanceDAttaque]: number[], [defense, relanceDeDefense]: number[]) => {
  const r = resolveMelee(attaquant, defenseur, EPEE, {
    attaque, defense, ...(relanceDAttaque ? { relanceDAttaque: () => relanceDAttaque } : {}), ...(relanceDeDefense ? { relanceDeDefense: () => relanceDeDefense } : {}),
  }, { defense: 'parade' }, CAT);
  return [r.attackerRoll, r.defenderDetail?.roll];
};

describe('la relance gardée', () => {
  it('sert son genre de jet, à ses seules Compétences', () => {
    const c = porteur('c', { jets: ['defense'], skills: ['esquive'] });
    expect(relanceTenueDe(c, 'defense', 'esquive', CAT)?.offerte).toEqual({ tenue: true });
    expect([relanceTenueDe(c, 'defense', 'corps-a-corps', CAT), relanceTenueDe(c, 'attaque', 'esquive', CAT), relanceTenueDe(porteur('nu'), 'defense', 'esquive', CAT)]).toEqual([undefined, undefined, undefined]);
  });

  it('d’office, un échec se relance une fois ; une réussite, ou une relance de réussite, non', () => {
    const c = porteur('c', { jets: ['attaque'] }), auSucces = porteur('s', { jets: ['attaque'], surReussiteSeulement: true });
    const lus = (qui: Combatant, success: boolean, relance: (() => number) | undefined) => { const des: number[] = []; jeterDOffice(qui, 'attaque', undefined, CAT, 1, relance, (de) => { des.push(deTombe(de, { porteur: qui.id, teste: { skill: { id: 'corps-a-corps' } } }, cibleDuTest(50)).roll); return { success } as never; }); return des; };
    const relance = () => 2;
    expect([lus(c, false, relance), lus(c, true, relance), lus(auSucces, false, relance), lus(porteur('nu'), false, relance)]).toEqual([[1, 2], [1], [1], [1]]);
    expect(lus(c, false, undefined), 'la fenêtre qui tient le jet offre la relance').toEqual([1]);
  });

  it('au corps à corps : l’attaque que nulle fenêtre ne tient, et la défense que le moteur jette', () => {
    const gork = porteur('gork', { jets: ['attaque'], skills: ['corps-a-corps'] }), mork = porteur('mork', { jets: ['defense'], skills: ['corps-a-corps'] });
    expect(jets(gork, porteur('d'), [95, 5], [30])).toEqual([5, 30]);
    expect(jets(gork, porteur('d'), [95], [30])[0]).toBe(95);
    expect(jets(porteur('a'), mork, [30], [95, 5])).toEqual([30, 5]);
  });
});
