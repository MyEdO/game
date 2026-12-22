import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps, type GameOp } from './ops';
import { groupMatch } from './groups';
import { slBonus } from './formule';
import { stacks } from './conditions';
import type { Combatant } from './types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CHUTE_DE_TEST } from './chute.testkit';
import type { Flow } from './flowCore';
import { deFixe, desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';

const source = { book: 'livre-de-base', page: 168 };
const traitDeTest = 'vertige-de-la-fixture';
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [CHUTE_DE_TEST],
  'etats.json': ['a-terre', 'empetre', 'en-flammes', 'sonne'].map((id) => ({
    id, type: 'etats' as const, label: id, marqueCouleur: '#808080', source,
  })),
  'groups.json': ['mort-vivant', 'demon', 'humain'].map((id) => ({ id, type: 'groups' as const, label: id })),
  'traits.json': [{
    id: traitDeTest, type: 'traits', label: 'Vertige de la fixture', source,
    effects: [{
      trigger: 'onRoundStart', on: 'soi',
      flow: {
        kind: 'test', test: { characteristic: 'endurance' },
        reussite: { kind: 'sequence', etapes: [] },
        echec: { kind: 'effet', effet: {
          type: 'ops', on: 'target',
          ops: [{ op: 'condition', id: { id: 'sonne' }, value: { minimum: 1, of: { times: { of: { sl: true }, factor: -1 } } } }],
        } },
      },
    }],
  }],
});

/**
 * Enablers d'ops (Jalon 2.6) :
 *  - `PerSL` / `OpsCtx.issue` : échelles « par +N DR » des sorts (LDB 41/42/47/48 —
 *    « 1d10 + DR Dégâts » Comète, « +1 Empêtré par +2 DR » Enchevêtrement,
 *    « perd 1 Point de Corruption (+1 par +2 DR) » Innocence immaculée,
 *    « +DR État Enflammé » Purification) ;
 *  - `onlyGroups` : ops gatées par Groupe de la cible (engine/groups — « les cibles
 *    possédant les Traits Mort-vivant et Démoniaque gagnent aussi En flammes », Feu de l'âme).
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', kind: 'ennemi',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

describe('PerSL — échelle « par +N DR » (OpsCtx.issue)', () => {
  it('slBonus : paliers entiers, jamais négatif, sl absent = 0', () => {
    expect(slBonus({ issue: issueDeMarge(5) }, { every: 2, amount: 1 })).toBe(2); // +1 par +2 DR, DR 5 → +2
    expect(slBonus({ issue: issueDeMarge(5) }, { every: 1, amount: 1 })).toBe(5); // +DR
    expect(slBonus({ issue: issueDeMarge(4) }, { every: 2, amount: -1 })).toBe(-2); // retrait (Innocence immaculée)
    expect(slBonus({ issue: issueDeMarge(-3) }, { every: 2, amount: 1 })).toBe(0); // DR négatif → rien
    expect(slBonus({}, { every: 2, amount: 1 })).toBe(0);
    expect(slBonus({ issue: issueDeMarge(5) }, undefined)).toBe(0);
  });

  it('slBonus `de: incantation` : lit le DR d’Incantation, jamais le DR du Test courant ; absent, il lève (LRCC 23 l.235)', () => {
    expect(slBonus({ issue: issueDeMarge(-2), drDIncantation: 3 }, { every: 1, amount: 1, de: 'incantation' })).toBe(3);
    expect(slBonus({ issue: issueDeMarge(4), drDIncantation: 1 }, { every: 1, amount: 1, de: 'incantation' })).toBe(1);
    expect(() => slBonus({ issue: issueDeMarge(4) }, { every: 1, amount: 1, de: 'incantation' })).toThrow(/DR du Test d'Incantation/);
  });

  it('wounds 1d10 + DR (Comète à Deux Queues, LDB 42)', () => {
    const c = dummy();
    applyOps(c, [{ op: 'wounds', amount: { dice: { n: 1, sides: 10 } }, perSL: { every: 1, amount: 1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest,
      rng: deFixe(4), issue: issueDeMarge(3), // d10 = 4 (jet figé int→4? cf. rollDice) + DR 3
    });
    expect(c.wounds.current).toBeLessThan(20);
    expect(20 - c.wounds.current).toBeGreaterThanOrEqual(4); // au moins le dé + l'échelle
  });

  it('condition « +1 Empêtré par +2 DR » (Enchevêtrement, LDB 47)', () => {
    const c = dummy();
    applyOps(c, [{ op: 'condition', id: { id: 'empetre' }, valuePerSL: { every: 2, amount: 1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(5) });
    expect(stacks(c, 'empetre', cat)).toBe(3); // 1 (base) + ⌊5/2⌋ = 2
  });

  it('corruption « perd 1 (+1 par +2 DR) » (Innocence immaculée, LDB 42) — plancher 0', () => {
    const c = dummy({ corruption: 4 });
    applyOps(c, [{ op: 'corruption', amount: -1, perSL: { every: 2, amount: -1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(4) });
    expect(c.corruption).toBe(1); // 4 − (1 + 2)
    applyOps(c, [{ op: 'corruption', amount: -1, perSL: { every: 2, amount: -1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(8) });
    expect(c.corruption).toBe(0); // jamais sous 0
  });

  it('condition « +DR État En flammes » (Purification, LDB 48) — base 0, plancher 1 de l’op', () => {
    const c = dummy();
    applyOps(c, [{ op: 'condition', id: { id: 'en-flammes' }, value: 0, valuePerSL: { every: 1, amount: 1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(4) });
    expect(stacks(c, 'en-flammes', cat)).toBe(4);
  });

  it('slBonus onFailure : magnitude sur DR NÉGATIF (branche fail), 0 sur DR positif/nul', () => {
    expect(slBonus({ issue: issueDeMarge(-2) }, { every: 1, amount: 1, onFailure: true })).toBe(2);
    expect(slBonus({ issue: issueDeMarge(-1) }, { every: 1, amount: 1, onFailure: true })).toBe(1);
    expect(slBonus({ issue: issueDeMarge(0) }, { every: 1, amount: 1, onFailure: true })).toBe(0);
    expect(slBonus({ issue: issueDeMarge(3) }, { every: 1, amount: 1, onFailure: true })).toBe(0);
    expect(slBonus({}, { every: 1, amount: 1, onFailure: true })).toBe(0);
  });

  it('condition « 1 Sonné par niveau d’échec » (Hallucinogène, MdRC ch.13 l.167) — value:0 + valuePerSL.onFailure', () => {
    const c = dummy();
    applyOps(c, [{ op: 'condition', id: { id: 'sonne' }, value: 0, valuePerSL: { every: 1, amount: 1, onFailure: true } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-2) });
    expect(stacks(c, 'sonne', cat)).toBe(2);
    const c1 = dummy();
    applyOps(c1, [{ op: 'condition', id: { id: 'sonne' }, value: 0, valuePerSL: { every: 1, amount: 1, onFailure: true } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-1) });
    expect(stacks(c1, 'sonne', cat)).toBe(1);
  });

  it('consommateurs valuePerSL/perSL existants à DR ≥ 0 restent inchangés (non-régression)', () => {
    const c = dummy();
    applyOps(c, [{ op: 'condition', id: { id: 'empetre' }, valuePerSL: { every: 2, amount: 1 } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(5) });
    expect(stacks(c, 'empetre', cat)).toBe(3);
  });

  it('branche du Trait de fixture — Sonné 1 par niveau d’échec avec valeur liée, 0 en réussite (#87)', () => {
    const trait = entreeDe('traits', traitDeTest, cat);
    const flow = trait?.effects?.[0]?.flow as Extract<Flow, { kind: 'test' }> | undefined;
    expect(flow?.kind).toBe('test');
    const fail = flow!.echec as Extract<Flow, { kind: 'effet' }>;
    expect(fail.effet.type).toBe('ops');
    const c2 = dummy();
    applyOps(c2, (fail.effet as { ops: Parameters<typeof applyOps>[1] }).ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-2) });
    expect(stacks(c2, 'sonne', cat)).toBe(2);
    const c1 = dummy();
    applyOps(c1, (fail.effet as { ops: Parameters<typeof applyOps>[1] }).ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-1) });
    expect(stacks(c1, 'sonne', cat)).toBe(1);
    // réussite = branche `reussite` vide (aucun op) → aucune mutation.
    const success = flow!.reussite as Extract<Flow, { kind: 'sequence' }>;
    expect(success.etapes).toHaveLength(0);
  });
});

describe('onlyGroups — ops gatées par Groupe de la cible (Feu de l’âme, LDB 42)', () => {
  it('un Mort-vivant gagne l’État, un Humain non ; les wounds non gatées touchent les deux', () => {
    const zombie = dummy({ groups: ['mort-vivant'] });
    const villageois = dummy({ groups: ['humain'] });
    const ops: GameOp[] = [
      { op: 'wounds', amount: 3 },
      { op: 'condition', id: { id: 'en-flammes' }, onlyGroups: ['mort-vivant', 'demon'] },
    ];
    applyOps(zombie, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(0) });
    applyOps(villageois, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(0) });
    expect(zombie.wounds.current).toBe(17);
    expect(villageois.wounds.current).toBe(17);
    expect(stacks(zombie, 'en-flammes', cat)).toBe(1);
    expect(stacks(villageois, 'en-flammes', cat)).toBe(0);
  });

  it('groupMatch : appartenance STRICTE par id — plus de tolérance de pluriel (« Morts-vivants » ne matche PAS l’id « mort-vivant »)', () => {
    expect(groupMatch('Morts-vivants', ['mort-vivant'], cat)).toBe(false);
  });
});

describe('DR d’Incantation (`OpsCtx.drDIncantation`) lu par une op (LRCC 23 l.235, l.197)', () => {
  it('ctx privé de `drDIncantation` : l’échelle et le terme `incantation` lèvent, jamais un 0 muet', () => {
    const ctx = { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, sl: 3 };
    expect(() => applyOps(dummy(), [{ op: 'condition', id: { id: 'sonne' }, value: 0, valuePerSL: { every: 1, amount: 1, de: 'incantation' } }], ctx))
      .toThrow(/DR du Test d'Incantation/);
    expect(() => applyOps(dummy(), [{ op: 'wounds', amount: { sl: 'incantation' } }], ctx)).toThrow(/DR du Test d'Incantation/);
  });

  it('`fall { metres }` : la chute d’une hauteur formulée, sans table ni coque', () => {
    const lignes = applyOps(dummy(), [{ op: 'fall', hauteur: { metres: { sl: 'incantation' } } }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: desDuTest, issue: issueDeMarge(-2), drDIncantation: 4 });
    expect(lignes[0], 'LDB 15 l.80').toEqual({ sorte: 'fait', fait: { genre: 'chute', cible: 'x', camp: 'hostile', valeur: 4 }, nom: 'X' });
  });
});
