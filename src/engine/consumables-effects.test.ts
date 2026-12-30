/**
 * Effets mécaniques des consommables — suite comportementale sur des consommables DÉCLARÉS (#50), au format FLOW :
 *  - flows purement `effet` → aplatis (`flattenFlow`) et appliqués par `applyOps` (moteur pur) ;
 *  - flows à nœud `test` → assertions de STRUCTURE (le runtime cadence-aware est couvert
 *    par `noyau/consumable-flow.hors-store.test.ts`).
 * LDB 71 ; LDB 72 ; MSRC 04 l.239-241
 */
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { Combatant } from './types';
import { itemFromTrappingById } from './items/gabarit';
import { flattenFlow, type Flow, type EffectOp } from './flowCore';
import { consumableOps, consommableDe } from './consumables';
import { MINUTES_PER_DAY } from './clock';
import { testValue } from './skills';
import type { Disease } from './disease';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';
import { desDuTest } from './dice.testkit';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type FlowDAuteur = Extract<Objet['consumable'], { kind: unknown }>;
type OpsDAuteur = Extract<FlowDAuteur, { kind: 'effet' }>['effet']['ops'];
const source = { book: 'livre-de-base', page: 307 } as const;
const visee = idDeFixtureSousCatalogue('maladie', 'maladie-visee', undefined, catalogueDeTest({}));
const effet = (ops: OpsDAuteur): FlowDAuteur => ({ kind: 'effet', effet: { type: 'ops', ops } });
const consommable = (id: string, consumable: FlowDAuteur, consumableDuration?: Objet['consumableDuration']): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [],
  availability: null, price: null, source, consumable, ...(consumableDuration ? { consumableDuration } : {}),
});

const cat: Catalogue = catalogueDeTest({
  'skills.json': [
    { id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'agilite', acces: 'base', specs: [], movement: true, source },
    { id: 'discretion', type: 'skills', label: 'Discrétion', characteristic: 'agilite', acces: 'base', specs: [], source },
    { id: 'calme', type: 'skills', label: 'Calme', characteristic: 'force-mentale', acces: 'base', specs: [], source },
    { id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', specs: [], source },
  ],
  'trappings.json': [
    consommable('drogue-aux-tests', effet([
      { op: 'testMod', amount: 10, characteristic: 'endurance' },
      { op: 'testMod', amount: 10, characteristic: 'force-mentale' },
      { op: 'testMod', amount: -10, characteristic: 'agilite' },
    ]), { minutes: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: 10 } } }),
    consommable('drogue-au-mouvement', effet([
      { op: 'moveScale', num: 1, den: 2 },
      { op: 'skillMod', skill: { id: 'calme' }, mod: 20 },
      { op: 'testDAgir', tests: [{ characteristic: 'force-mentale', difficulty: 'intermediaire' }] },
    ])),
    consommable('cataplasme', effet([{ op: 'preventInfection' }])),
    consommable('racine-aux-symptomes', effet([{ op: 'suppressSymptom', symptom: { id: 'bubons' } }])),
    consommable('remede-a-la-maladie', effet([
      { op: 'reduceDiseaseDays', dice: { n: 1, sides: 10 }, disease: { id: visee } },
      { op: 'diseaseTestMod', diseases: [visee], amount: 10 },
    ]), { jours: 1 }),
    consommable('poison-au-boire', {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'complexe' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: effet([{ op: 'condition', id: { id: 'empoisonne' }, value: 4 }]),
    }),
    consommable('enduit', effet([{ op: 'augmentWeapon', onHitEffects: [] }])),
  ],
});
const resoudre = (id: string) => entreeDe('trappings', id, cat);
const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
const flowDe = (id: string): Flow => consommableDe(objet(id), resoudre)!;

/** Combatant minimal suffisant pour applyOps (blessures, états, maladies). */
const makeTarget = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    name: 'X',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20, 10),
    conditions: [],
    activeEffects: [],
    diseases: [],
    skills: [],
    talents: [],
    traits: [],
    items: [],
    weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  })) as unknown as Combatant;

/** Maladie active synthétique (phase active, durée N jours). */
const activeDisease = (id: string, durationDays: number): Disease => ({
  id: id,
  symptoms: [],
  phase: 'active',
  minutesLeft: durationDays * MINUTES_PER_DAY,
  durationMinutes: durationDays * MINUTES_PER_DAY,
});

/** Applique le Flow d'un consommable SANS nœud test (effet/si seulement) au buveur — voie moteur pur. */
function drinkPure(c: Combatant, id: string): void {
  for (const leaf of flattenFlow(flowDe(id), { flags: {}, gameTime: 0, party: [c], target: view(c), caster: view(c) })) {
    opsAuxDes(c, (leaf as EffectOp).ops, { auteurId: c.id, idNeuf: idsDeTest, caster: c, now: 0, catalogue: cat }, desDuTest);
  }
}
/** ActorView minimal pour les Conditions `compare`/`has` des flows de consommable. */
function view(c: Combatant) {
  return {
    id: c.id ?? 'x', woundsCurrent: c.wounds.current, woundsMax: c.wounds.max, size: 3, cranDeTaille: 3, advantage: 0,
    camp: 'groupe' as const, groups: c.groups ?? [], talents: [], traits: [], conditions: {},
    chars: Object.fromEntries(Object.entries(c.characteristics)) as never,
  };
}

describe('consommable bu au flow `test` — la branche d’échec porte ses ops (LDB 71 l.22)', () => {
  it('le flow de la fiche se résout tel que déclaré, sans effet à la réussite', () => {
    const f = flowDe('poison-au-boire') as Extract<Flow, { kind: 'test' }>;
    expect(f.kind).toBe('test');
    expect(consumableOps(f.echec)).toEqual([{ op: 'condition', id: { id: 'empoisonne' }, value: 4 }]);
    expect(consumableOps(f.reussite)).toEqual([]);
  });
});

describe('enduit d’arme (LDB 71 l.31)', () => {
  it('ses ops exposent l’altération d’arme qu’il porte', () => {
    expect(consumableOps(flowDe('enduit')).some((o) => o.op === 'augmentWeapon')).toBe(true);
  });
});

describe('testMod qualifié par Caractéristique, appliqué et LU par testValue (LDB 71 l.33)', () => {
  it('chaque Caractéristique visée porte son modificateur, les autres ne bougent pas', () => {
    const c = makeTarget();
    drinkPure(c, 'drogue-aux-tests');
    expect(testValue(c, { characteristic: 'endurance' }, undefined, cat)).toBe(35 + 10);
    expect(testValue(c, { characteristic: 'force-mentale' }, undefined, cat)).toBe(30 + 10);
    expect(testValue(c, { characteristic: 'agilite' }, undefined, cat)).toBe(30 - 10);
    expect(testValue(c, { characteristic: 'force' }, undefined, cat)).toBe(30);
  });
  it('l’objet né porte la durée déclarée par sa fiche', () => {
    expect(objet('drogue-aux-tests').consumableDuration).toEqual({ minutes: { times: { of: { dice: { n: 1, sides: 10 } }, facteur: 10 } } });
  });
});

// #193 — Genou démis (LDB/AA) : le testMod de récupération scopé `movementOnly` ne pénalise QUE les
// Tests classés « déplacement » (SkillData.movement), pas les autres Tests d'Agilité.
describe("testMod.movementOnly — portée « Tests impliquant cette jambe » (#193)", () => {
  it('pénalise un Test de déplacement (movement:true) mais pas un autre Test d’Agilité', () => {
    const c = makeTarget();
    c.activeEffects = [{ label: 'Genou démis (récupération)', bonus: 0, duration: { scale: 'permanent' }, testMod: -10, testModChar: 'agilite', testModMovementOnly: true }];
    expect(testValue(c, { skill: { id: 'athletisme' }, characteristic: 'agilite' }, undefined, cat)).toBe(30 - 10);
    expect(testValue(c, { skill: { id: 'discretion' }, characteristic: 'agilite' }, undefined, cat)).toBe(30);
  });
});

describe('Mouvement, Compétence et Test pour agir posés en effet actif (LDB 71 l.35)', () => {
  it('moveScale, skillMod et testDAgir passent sur les effets actifs du buveur', () => {
    const c = makeTarget();
    drinkPure(c, 'drogue-au-mouvement');
    expect(c.activeEffects!.some((e) => e.passive?.some((op) => op.op === 'moveScale' && op.num === 1 && op.den === 2))).toBe(true);
    expect(c.activeEffects!.some((e) => e.passive?.some((op) => op.op === 'skillMod' && op.skill.id === 'calme' && op.mod === 20))).toBe(true);
    expect(c.activeEffects!.some((e) => e.testDAgir?.tests[0]?.characteristic === 'force-mentale')).toBe(true);
  });
});

describe('prévention d’infection (LDB 72 l.20)', () => {
  it('panse la Blessure Critique de la rencontre', () => {
    const c = makeTarget();
    c.tookCriticalThisFight = true;
    drinkPure(c, 'cataplasme');
    expect(c.woundDressed).toBe(true);
  });
});

describe('suppression d’un symptôme (LDB 72 l.28)', () => {
  it('le symptôme visé est suspendu par un effet actif qui le nomme', () => {
    const c = makeTarget();
    drinkPure(c, 'racine-aux-symptomes');
    expect(c.activeEffects!.some((e) => e.suppressedSource?.category === 'symptoms' && e.suppressedSource.id === 'bubons')).toBe(true);
  });
});

describe('remède à une maladie (MSRC 04 l.239-241) — réduction tirée et bonus scopé (#458)', () => {
  it('réduit la maladie visée de 1 à 10 jours (dé tiré à l’application), jamais une autre', () => {
    const autre = activeDisease('autre-maladie', 15);
    const visee = activeDisease('maladie-visee', 15);
    const c = makeTarget({ diseases: [autre, visee] as Combatant['diseases'] });
    drinkPure(c, 'remede-a-la-maladie');
    expect(autre.minutesLeft).toBe(15 * MINUTES_PER_DAY);
    const reducedDays = 15 - visee.minutesLeft / MINUTES_PER_DAY;
    expect(reducedDays).toBeGreaterThanOrEqual(1);
    expect(reducedDays).toBeLessThanOrEqual(10);
  });
  it('le bonus aux Tests de la maladie passe sur un effet actif, scopé à elle', () => {
    const c = makeTarget();
    drinkPure(c, 'remede-a-la-maladie');
    expect(c.activeEffects!.find((e) => e.diseaseTestMod)?.diseaseTestMod).toEqual({ diseases: ['maladie-visee'], amount: 10 });
  });
});
