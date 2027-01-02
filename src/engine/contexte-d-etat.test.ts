/**
 * Le contexte `etat` d'un Test se déduit de ce que son verdict fait : un État posé au testeur à l'échec, ou retiré à la
 * réussite. Un `testMod` qui s'y borne pèse là, nulle part ailleurs. DPG 19 l.103
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { combatTestPenalty } from './porteeDUnTest';
import { avecLeContexteDEtat } from './flowCore';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { ContexteDeTest } from './types';

const cat = catalogueAvec({ 'traits.json': [{
  id: 'garde-d-etat', type: 'traits', label: 'Garde', desc: 'Trait de test.', source: { book: 'livre-du-banc', page: 1 }, passive: [{ op: 'testMod', amount: 10, contexte: 'etat' }],
}] });
const ETAT = { id: 'extenue' };
const rien = { kind: 'sequence', etapes: [] };
const ops = (op: object, on = 'target') => ({ kind: 'effet', effet: { type: 'ops', on, ops: [op] } });
const pose = { op: 'condition', id: ETAT };
const retire = { op: 'removeCondition', id: ETAT };
const contexte = (reussite: unknown, echec: unknown, declare?: ContexteDeTest) => avecLeContexteDEtat({ test: declare ? { contexte: declare } : {}, reussite, echec }).test.contexte;

describe('le contexte `etat` (DPG 19 l.103)', () => {
  it('un échec qui pose un État au testeur, une réussite qui en retire un', () => {
    expect(contexte(rien, ops(pose))).toBe('etat');
    expect(contexte(ops(retire), rien)).toBe('etat');
    expect(contexte(rien, { kind: 'sequence', etapes: [ops({ op: 'wounds', amount: 1 }), { kind: 'si', condition: {}, alors: ops(pose) }] })).toBe('etat');
  });

  it('rien ailleurs : autre effet, État posé à la réussite, au lanceur, ou par un Test imbriqué', () => {
    expect(contexte(rien, ops({ op: 'wounds', amount: 1 }))).toBeUndefined();
    expect(contexte(ops(pose), rien)).toBeUndefined();
    expect(contexte(rien, ops(pose, 'caster'))).toBeUndefined();
    expect(contexte(rien, { kind: 'test', test: {}, reussite: rien, echec: ops(pose) })).toBeUndefined();
  });

  it('un échec qui pose Empêtré est un Test pour éviter Empêtré (VDM 69 l.237)', () => {
    const empetre = { op: 'condition', id: { id: 'empetre' } };
    expect([contexte(rien, ops(empetre)), contexte(ops(empetre), rien), contexte(rien, ops(empetre, 'caster')), contexte(ops({ ...empetre, op: 'removeCondition' }), rien)]).toEqual(['empetre', undefined, undefined, 'etat']);
  });

  it('un contexte déclaré reste', () => {
    expect(contexte(rien, ops(pose), 'poison')).toBe('poison');
  });

  it('le +10 pèse sous ce contexte, et sous celui de l’État Brisé ou d’un poison à éliminer, rien ailleurs', () => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe' });
    applyOps(c, [{ op: 'grantTrait', trait: { id: 'garde-d-etat' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    expect([{ contexte: 'etat' as const }, {}, { contexte: 'poison' as const }, { contexte: 'etatBrise' as const }, { contexte: 'tenirSaPlace' as const }].map((q) => combatTestPenalty(c, { skill: { id: 'resistance' }, ...q }, cat))).toEqual([10, 0, 10, 10, 0]);
  });
});
