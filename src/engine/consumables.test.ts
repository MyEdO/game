import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { Combatant, ItemInstance } from './types';
import { isConsumable, consumableUntilTime, bakeConsumableFlow, consumableOps } from './consumables';
import { type Flow } from './flowCore';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { itemFromTrappingById } from './items';
import { makeRNG } from './dice';
import { desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const user = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    name: 'X',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20, 5), conditions: [], activeEffects: [], ...over,
  })) as unknown as Combatant;

const doFlow = (ops: import('./ops').GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });

const source = { book: 'livre-de-base', page: 307 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const fiche = (id: string, consumable?: Objet['consumable']): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source,
  ...(consumable ? { consumable } : {}),
});
const cat = catalogueDeTest({
  'trappings.json': [
    fiche('potion', { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } }),
    fiche('herbe-au-test', {
      kind: 'test', test: { skill: { id: 'resistance' } }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } },
    }),
    fiche('herbe-sans-effet', { kind: 'sequence', etapes: [] }),
    fiche('corde'),
  ],
});
const resoudre = (id: string) => entreeDe('trappings', id, cat);
const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;

const item = (over: Partial<ItemInstance> = {}): ItemInstance =>
  ({ uid: 'i', label: 'X', kind: 'misc', qualities: [], enc: 0, equipped: false, ...over }) as ItemInstance;

describe('consommables — effet en FLOW (#50 : migration GameOp[] → Flow)', () => {
  it('isConsumable = Flow de la fiche résolue présent et non vide', () => {
    expect(isConsumable(objet('potion'), resoudre)).toBe(true);
    expect(isConsumable(objet('herbe-au-test'), resoudre)).toBe(true); // Flow à nœud `test`
    expect(isConsumable(objet('herbe-sans-effet'), resoudre)).toBe(false); // Flow vide
    expect(isConsumable(objet('corde'), resoudre)).toBe(false);
    expect(isConsumable(item(), resoudre)).toBe(false); // objet hors catalogue
  });

  it('consumableOps : les ops de toutes les feuilles, branches de `test` et de `si` comprises', () => {
    const f: Flow = {
      kind: 'test', test: { skill: { id: 'resistance' } },
      reussite: doFlow([{ op: 'heal', amount: 1 }]),
      echec: { kind: 'si', condition: { kind: 'always' }, alors: doFlow([{ op: 'condition', id: { id: 'sonne' } }]) },
    };
    expect(consumableOps(f)).toEqual([{ op: 'heal', amount: 1 }, { op: 'condition', id: { id: 'sonne' } }]);
    expect(consumableOps(undefined)).toEqual([]);
  });

  it('consumableUntilTime : « Durée : 2d10 minutes » résolue AU BOIRE depuis now (dés tirés une fois)', () => {
    const it2 = item({ consumableDuration: { minutes: { dice: { n: 2, sides: 10 } } } });
    const until = consumableUntilTime(it2, 1000, user(), makeRNG(7), cat);
    expect(until).toBeGreaterThanOrEqual(1002);
    expect(until).toBeLessThanOrEqual(1020);
  });
  it('consumableUntilTime : « 1d10 × 10 minutes » (Formula `times`, LDB 71 l.33) → multiples de 10 min', () => {
    const it2 = item({ consumableDuration: { minutes: { times: { of: { dice: { n: 1, sides: 10 } }, factor: 10 } } } });
    const until = consumableUntilTime(it2, 0, user(), makeRNG(3), cat)!;
    expect(until % 10).toBe(0);
    expect(until).toBeGreaterThanOrEqual(10);
    expect(until).toBeLessThanOrEqual(100);
  });
  it('consumableUntilTime : heures/jours convertis en minutes ; sans durée → undefined', () => {
    expect(consumableUntilTime(item({ consumableDuration: { hours: 3 } }), 100, user(), desDuTest, cat)).toBe(100 + 180);
    expect(consumableUntilTime(item({ consumableDuration: { days: 1 } }), 0, user(), desDuTest, cat)).toBe(24 * 60);
    expect(consumableUntilTime(item(), 0, user(), desDuTest, cat)).toBeUndefined();
  });
  it('consumableUntilTime : une durée tirée sous zéro échoit aussitôt, jamais absente (#6723)', () => {
    expect(consumableUntilTime(item({ consumableDuration: { minutes: -5 } }), 100, user(), desDuTest, cat)).toBe(100);
  });

  it('bakeConsumableFlow : chaque feuille (branches de test comprises) est ciblée sur le buveur et porte untilTime/label', () => {
    const flow: Flow = {
      kind: 'test',
      test: { skill: { id: 'resistance' } },
      reussite: doFlow([{ op: 'heal', amount: 1 }]),
      echec: { kind: 'si', condition: { kind: 'always' }, alors: doFlow([{ op: 'condition', id: { id: 'sonne' } }]) },
    };
    const baked = bakeConsumableFlow(flow, 'h1', 4242, 'Belladone');
    const leaves: import('./flowCore').EffectOp[] = [];
    (function walk(f: Flow) {
      if (f.kind === 'effet') leaves.push(f.effet);
      else if (f.kind === 'sequence') f.etapes.forEach(walk);
      else if (f.kind === 'si') { walk(f.alors); if (f.sinon) walk(f.sinon); }
      else if (f.kind === 'test') { walk(f.reussite); walk(f.echec); }
    })(baked);
    expect(leaves).toHaveLength(2);
    for (const e of leaves) {
      expect(e.on).toBe('heros');
      expect(e.heroId).toBe('h1');
      expect(e.untilTime).toBe(4242);
      expect(e.label).toBe('Belladone');
    }
    // PUR : la donnée d'origine n'est pas mutée.
    expect((flow as Extract<Flow, { kind: 'test' }>).reussite.kind === 'effet' && (flow as never as { reussite: { effet: { untilTime?: number } } }).reussite.effet.untilTime).toBeFalsy();
  });
});
