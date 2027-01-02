import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { Combatant, ItemInstance } from './types';
import { isConsumable, usageDe, dureeDeLUsage, bakeConsumableFlow, consumableOps } from './consumables';
import { type Flow } from './flowCore';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { itemFromTrappingById } from './items/gabarit';
import { valeurAuxDes } from './formule';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const user = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    name: 'X',
    skills: [], characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20, 5), conditions: [], activeEffects: [], ...over,
  })) as unknown as Combatant;

const doFlow = (ops: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });

const source = { book: 'livre-de-base', page: 307 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const fiche = (id: string, consumable?: Objet['consumable']): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source,
  ...(consumable ? { consumable } : {}),
});
const POTION = idDeFixtureSousCatalogue('trapping', 'potion', undefined, catalogueDeTest({}));
const cat = catalogueDeTest({
  'trappings.json': [
    fiche(POTION, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } }),
    fiche('herbe-au-test', {
      kind: 'test', test: { skill: { id: 'resistance' } }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: 1 }] } },
    }),
    fiche('herbe-sans-effet', { kind: 'sequence', etapes: [] }),
    fiche('potion-jumelle', { id: POTION }),
    fiche('corde'),
  ],
});
const resoudre = (id: string) => entreeDe('trappings', id, cat);
const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;

const item = (over: Partial<ItemInstance> = {}): ItemInstance =>
  ({ uid: 'i', label: 'X', kind: 'misc', qualities: [], enc: 0, equipped: false, ...over }) as ItemInstance;

describe('consommables — effet en FLOW (#50 : migration GameOp[] → Flow)', () => {
  it('isConsumable = Flow de la fiche résolue présent et non vide', () => {
    expect(isConsumable(objet(POTION), resoudre)).toBe(true);
    expect(isConsumable(objet('herbe-au-test'), resoudre)).toBe(true); // Flow à nœud `test`
    expect(isConsumable(objet('herbe-sans-effet'), resoudre)).toBe(false); // Flow vide
    expect(isConsumable(objet('corde'), resoudre)).toBe(false);
    expect(isConsumable(item(), resoudre)).toBe(false); // objet hors catalogue
  });

  it('un objet qui en désigne un autre a ses effets (CRB 031 l.72-83)', () => {
    expect(isConsumable(objet('potion-jumelle'), resoudre)).toBe(true);
    expect(usageDe(resoudre('potion-jumelle'), resoudre)).toEqual({ consumable: doFlow([{ op: 'heal', amount: 1 }]) });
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

  it('dureeDeLUsage : la durée en minutes, ses dés demandés à qui la lie (LDB 71 l.20-35 ; #7587)', () => {
    const duree = (consumableDuration: Parameters<typeof dureeDeLUsage>[0]['consumableDuration'], naturel = 0) => {
      const formule = dureeDeLUsage({ consumableDuration });
      return formule === undefined ? undefined : valeurAuxDes(formule, user(), () => naturel, cat);
    };
    expect(duree({ minutes: { dice: { n: 2, sides: 10 } } }, 13)).toBe(13);
    expect(duree({ minutes: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: 10 } } }, 7)).toBe(70);
    expect(duree({ heures: 3 })).toBe(180);
    expect(duree({ jours: 1 })).toBe(24 * 60);
    expect(duree(undefined)).toBeUndefined();
    expect(duree({ minutes: -5 }), 'tirée sous zéro, elle échoit aussitôt, jamais absente (#6723)').toBe(0);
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
