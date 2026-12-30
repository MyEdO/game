import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { runCombatHooks, type CombatHookCtx } from './combatHooks';
import { avecLesTables } from './noyau.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/** Contexte minimal : les hooks de test n'utilisent que `sink`/des effets de bord locaux. */
const ctx = (catalogue = catalogueDeTest({})): CombatHookCtx => ({ get: (() => ({ catalogue })) as never, set: (() => {}) as never, battle: {} as never, sink: () => {} });

beforeEach(() => { ouvrirLeBanc(); });

describe('combatHooks — hooks de cycle de vie posés (`TablesDuJeu.crochetsDeCombat`)', () => {
  it('exécute les hooks d’une phase dans l’ordre `order` croissant', () => {
    const seen: string[] = [];
    avecLesTables({ crochetsDeCombat: [
      { id: 't-b', phase: 'onTurnStart', order: 20, run: () => seen.push('b') },
      { id: 't-a', phase: 'onTurnStart', order: 10, run: () => seen.push('a') },
      { id: 't-c', phase: 'onTurnStart', order: 15, run: () => seen.push('c') },
    ] });
    runCombatHooks('onTurnStart', ctx());
    expect(seen).toEqual(['a', 'c', 'b']);
  });

  it('enabledIf : un hook gardé par une règle optionnelle INACTIVE est sauté', () => {
    let appels = 0;
    const livre: LivreDeTest = {
      'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: 'combat-frappe-mortelle',
        label: 'Frappe Mortelle', citation: 'LDB 14 l.9', group: 'Combat', kind: 'flag', default: false }],
    };
    const actif = catalogueDeTest({ ...livre, regles: { 'combat-frappe-mortelle': true } });
    const inactif = catalogueDeTest(livre);
    avecLesTables({ crochetsDeCombat: [{ id: 't-gated', phase: 'onCombatEnd', enabledIf: 'combat-frappe-mortelle', run: () => { appels++; } }] });
    runCombatHooks('onCombatEnd', ctx(inactif));
    expect(appels).toBe(0);
    runCombatHooks('onCombatEnd', ctx(actif));
    runCombatHooks('onCombatEnd', ctx(inactif));
    expect(appels).toBe(1);
  });

  it('un hook sans enabledIf est toujours actif', () => {
    let ran = false;
    avecLesTables({ crochetsDeCombat: [{ id: 't-always', phase: 'onCastResolved', run: () => { ran = true; } }] });
    runCombatHooks('onCastResolved', ctx());
    expect(ran).toBe(true);
  });
});
