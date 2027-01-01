/**
 * Vocabulaire GameOp ajouté pour authorer les MANŒUVRES en donnée (L1) :
 *  - Formula `{indiceOf}` : injecte l'Indice de l'attaque naturelle (`ctx.indice`) dans un `wounds` op
 *    → Dégâts « Indice » codables en GameOp (mitigés par les drapeaux ignoreTB/ignoreAP).
 *  - Condition `{slThreshold, op, value}` : la marge comparée à N DR (`ctx.issue`) → issues échelonnées d'une
 *    manœuvre (Regard pétrifiant : ≥6 → Pétrifié) authorées en Flow `si`.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { resolveFormula } from '../../engine/formule';
import { applyOps } from '../../engine/ops';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { runPureFlowLines } from './flowEval';
import type { Combatant } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { issueDeMarge } from '../../engine/issueDeTest';

const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', label: 'C', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 25, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 },
  wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  ...over,
}) as Combatant);

describe('Formula {indiceOf} — Dégâts « Indice » en GameOp', () => {
  it('resolveFormula lit ctx.indice', () => {
    expect(resolveFormula({ indiceOf: true }, mk(), undefined, 12)).toBe(12);
    expect(resolveFormula({ indiceOf: true }, mk())).toBe(0); // hors contexte
  });
  it('wounds {indiceOf} applique l’Indice, mitigé par les drapeaux', () => {
    const t = mk();
    applyOps(t, [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: true, ignoreAP: true }], { auteurId: null, idNeuf: idsDeTest, indice: 10 });
    expect(t.wounds.current).toBe(10); // 10 Dégâts ignorant BE+PA
  });
  it('wounds {indiceOf} déduit BE si ignoreTB:false', () => {
    const t = mk(); // BE = 3
    applyOps(t, [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }], { auteurId: null, idNeuf: idsDeTest, indice: 10 });
    expect(t.wounds.current).toBe(13); // 10 − BE 3 − PA 0
  });
});

describe('Condition {slThreshold} — issue échelonnée sur la marge', () => {
  it('vrai si ctx.issue.sl ≥ atLeast', () => {
    expect(evalCondition({ kind: 'slThreshold', op: '>=', value: 6 }, { flags: {}, gameTime: 0, issue: issueDeMarge(6) })).toBe(true);
    expect(evalCondition({ kind: 'slThreshold', op: '>=', value: 6 }, { flags: {}, gameTime: 0, issue: issueDeMarge(5) })).toBe(false);
    expect(evalCondition({ kind: 'slThreshold', op: '>=', value: 6 }, { flags: {}, gameTime: 0 })).toBe(false); // sl absent = 0
  });
  it('Flow if(slThreshold) branche sur la marge (Regard : ≥6 → Pétrifié)', () => {
    const flow: Flow = {
      kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 6 },
      alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'petrifie' } }] } },
      sinon: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } },
    };
    const hi = mk({ id: 'h' });
    runPureFlowLines(hi, mk({ id: 'a' }), flow, { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(6) });
    expect(hi.conditions.find((c) => c.id === 'petrifie')).toBeTruthy();
    const lo = mk({ id: 'l' });
    runPureFlowLines(lo, mk({ id: 'a' }), flow, { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(3) });
    expect(lo.conditions.find((c) => c.id === 'sonne')).toBeTruthy();
    expect(lo.conditions.find((c) => c.id === 'petrifie')).toBeUndefined();
  });
});
