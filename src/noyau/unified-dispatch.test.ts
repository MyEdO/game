import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { findTrappingById } from '../data';
import { describe, it, expect } from 'vitest';
import { fireTriggers, freeAttackSourcesOf, effectSourcesOf } from './triggeredEffects';
import { flowHasFreeAttack } from '../engine/flowCore';
import { hasCondition, stacks, COND, poserLEtat } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { draineEtapes } from './cascade.testkit';
import { reluDans } from './combatDeTest.testkit';
import { etatDeTourNeuf } from './combatFlow';
import { desDuTest } from '../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

/**
 * DISPATCHER UNIQUE des effets déclenchés (principe : « peu importe le KIND — Trait, Talent, Atout, État,
 * Mutation/Maladie par composition — un Trigger fonctionne sans code spécifique »). `fireTriggers` réunit
 * TOUTES les sources : ici un TRAIT (Bestial) et un ÉTAT (Empoisonné) réagissent au MÊME `onRoundEnd`,
 * via le MÊME appel — preuve d'un chemin unique (traits comme États).
 */
// Caractéristiques COMPLÈTES (un vrai Combatant en a 10) : sans FM, le Test de Calme de récupération du
// Brisé — joué au même `onRoundEnd` — calculait sur une carac absente (NaN) et corrompait l'État.
const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'x', name: 'X', kind: 'ennemi',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  skills: [], talents: [], traits: [],
  conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: { corps: 0 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0),
  ...over,
})) as unknown as Combatant;

const get = ((c: Combatant) => () => ({ battle: { combatants: [c] } })) as never;
const fire = (c: Combatant) => fireTriggers((get as (c: Combatant) => unknown)(c) as never, c, 'onRoundEnd', { rng: desDuTest });
/** La fin de Round de `c` au combat, tout d100 à 100 (le Brisé n'est pas récupéré), le dé d'En Flammes à `d10`. */
function finirLeRound(c: Combatant, d10 = 1): Combatant {
  const banc = ouvrirLeBanc();
  banc.setState({ battle: { ...etatDeTourNeuf(), combatants: [c], order: [c.id], baseOrder: [c.id], turn: 0, round: 1, log: [], over: null } });
  deDeCombat(100);
  fireTriggers(banc.getState, reluDans(banc.getState, c), 'onRoundEnd', { rng: battleRng(), set: banc.setState });
  draineEtapes(banc.getState, 10, () => d10);
  return reluDans(banc.getState, c);
}

describe('Dispatcher unique — Traits ET États réagissent au même Trigger, sans chemin par-kind', () => {
  it('TRAIT Bestial (LDB 85) : En Flammes en fin de Round → gagne Brisé (effet de DONNÉE, plus de hook)', () => {
    const c = mk({ traits: [{ id: 'bestial' }] as never });
    poserLEtat(c, COND.enFlammes, 1, catalogueDuProcessus(), { auteur: null });
    expect(hasCondition(finirLeRound(c), COND.brise)).toBe(true);
  });

  it('Bestial sans En Flammes → aucun Brisé (la Condition Flow `if` filtre)', () => {
    const c = mk({ traits: [{ id: 'bestial' }] as never });
    fire(c);
    expect(hasCondition(c, COND.brise)).toBe(false);
  });

  it('Bestial déjà Brisé → ne re-stacke pas (LDB 85 : un seul Brisé de peur du feu)', () => {
    const c = mk({ traits: [{ id: 'bestial' }] as never });
    poserLEtat(c, COND.enFlammes, 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(c, COND.brise, 1, catalogueDuProcessus()); // déjà Brisé d'une autre source
    expect(stacks(finirLeRound(c), COND.brise)).toBe(1); // la Condition `brise == 0` empêche le re-stack
  });

  it('UN SEUL appel `fireTriggers(onRoundEnd)` joue à la fois l’effet de TRAIT et l’effet d’ÉTAT', () => {
    const c = mk({ traits: [{ id: 'bestial' }] as never }); // BE=4, PAmin=0
    poserLEtat(c, COND.enFlammes, 1, catalogueDuProcessus(), { auteur: null }); // déclenche le TRAIT Bestial (→ Brisé) ET l'ÉTAT En Flammes (→ dégâts)
    const before = c.wounds.current;
    const apres = finirLeRound(c, 8);
    expect(hasCondition(apres, COND.brise)).toBe(true); // effet de TRAIT (donnée)
    expect(before - apres.wounds.current).toBe(4);  // effet d'ÉTAT (donnée), MÊME appel : max(1, 8 − 4 − 0)
  });
});

describe('Horloge — un TRAIT et une MUTATION passent par le MÊME dispatcher, sans chemin par kind', () => {
  // Porteur unique de DEUX kinds : le Trait Désespoir (VDM 09 — Exténué `onWake`) et la Mutation
  // Haine sporadique (EDOC 8 — re-ciblage `onDayStart`). Aucun des deux n'a de code dédié.
  const doubleporteur = (): Combatant => mk({ traits: [{ id: 'desespoir' }], mutations: [{ id: 'haine-sporadique' }] } as never);

  it('effectSourcesOf énumère `trait:desespoir` et `mutation:haine-sporadique` côte à côte', () => {
    const keys = effectSourcesOf(doubleporteur(), findTrappingById).map((s) => s.key);
    expect(keys).toContain('trait:desespoir');
    expect(keys).toContain('mutation:haine-sporadique');
  });

  it('le MÊME appel `fireTriggers` sert les deux kinds — `onDayStart` la Mutation, `onWake` le Trait', () => {
    const c = doubleporteur();
    fireTriggers((get as (c: Combatant) => unknown)(c) as never, c, 'onDayStart', { rng: desDuTest });
    expect((c.traits ?? []).filter((t) => t.id === 'haine')).toHaveLength(1); // effet de MUTATION (donnée)
    expect(hasCondition(c, COND.extenue)).toBe(false);                       // le Trait ne réagit pas à ce trigger

    fireTriggers((get as (c: Combatant) => unknown)(c) as never, c, 'onWake', { rng: desDuTest });
    expect(hasCondition(c, COND.extenue)).toBe(true);                        // effet de TRAIT (donnée), MÊME fonction
  });
});

describe('Attaques gratuites — résolveur kind-agnostique (plus de chemin talent-only)', () => {
  it('freeAttackSourcesOf énumère TOUTES les sources (Trait, Talent, État), chacune taguée `key`', () => {
    const c = mk({
      traits: [{ id: 'bestial' }] as never, // a des effects
      talents: [{ talentId: 'assaut-feroce', times: 2 }] as never, // free-attack onHit
      conditions: [{ id: 'empoisonne', value: 1 }] as never, // a des effects
    });
    const keys = freeAttackSourcesOf(c, findTrappingById).map((s) => s.key);
    expect(keys).toContain('trait:bestial');
    expect(keys).toContain('assaut-feroce'); // talent : clé brute = imputation /Round inchangée
    expect(keys).toContain('cond:empoisonne');
    // Le plafond du talent suit ses niveaux (times) ; le défaut des autres = 1.
    expect(freeAttackSourcesOf(c, findTrappingById).find((s) => s.key === 'assaut-feroce')!.cap).toBe(2);
    expect(freeAttackSourcesOf(c, findTrappingById).find((s) => s.key === 'trait:bestial')!.cap).toBe(1);
  });

  it('flowHasFreeAttack ne retient QUE les Flows à grantFreeAttack (Assaut féroce oui ; Bestial non)', () => {
    const af = freeAttackSourcesOf(mk({ talents: [{ talentId: 'assaut-feroce', times: 1 }] as never }), findTrappingById)[0];
    expect(af.effects.some((e) => flowHasFreeAttack(e.flow))).toBe(true);
    const bestial = freeAttackSourcesOf(mk({ traits: [{ id: 'bestial' }] as never }), findTrappingById)[0];
    expect(bestial.effects.some((e) => flowHasFreeAttack(e.flow))).toBe(false); // Bestial = onRoundEnd → Brisé, pas une frappe
  });
});

describe('Exposition aux Maladies — op générique exposeDisease (onHit, plus de flags ad hoc)', () => {
  const get = (() => ({ battle: { combatants: [] } })) as never;
  const onHit = (attacker: Combatant, victim: Combatant, woundsDealt: number) =>
    fireTriggers(get, attacker, 'onHit', { victim, woundsDealt } as never);

  it('attaquant Infecté blesse la victime → exposition à blessure-purulente', () => {
    const atk = mk({ traits: [{ id: 'infecte' }] as never });
    const vic = mk();
    onHit(atk, vic, 3);
    expect(vic.diseaseExposure).toEqual([{ disease: 'blessure-purulente' }]);
  });

  it('Infecté + Maladie (Fièvre du rongeur) → blessure-purulente ET fievre-du-rongeur (deux sources, un dispatch)', () => {
    // Modélisation canon d'un rat/skaven (LDB 78) : trait Infecté + trait Maladie(arg) — deux sources
    // de maladie résolues par le MÊME dispatcher (fireTriggers), cumulées sans doublon.
    const atk = mk({ traits: [{ id: 'infecte' }, { id: 'maladie', arg: 'fievre-du-rongeur' }] as never });
    const vic = mk();
    onHit(atk, vic, 3);
    expect(vic.diseaseExposure?.map((e) => e.disease).sort()).toEqual(['blessure-purulente', 'fievre-du-rongeur']);
  });

  it('trait Maladie (Type) : l’`arg` d’instance est injecté dans l’op (`$arg` → withArg)', () => {
    const atk = mk({ traits: [{ id: 'maladie', arg: 'peste-noire' }] as never });
    const vic = mk();
    onHit(atk, vic, 3);
    expect(vic.diseaseExposure).toEqual([{ disease: 'peste-noire' }]);
  });

  it('touche SANS Blessure (woundsDealt=0) → aucune exposition (gate woundsDealt>0)', () => {
    const atk = mk({ traits: [{ id: 'infecte' }] as never });
    const vic = mk();
    onHit(atk, vic, 0);
    expect(vic.diseaseExposure ?? []).toEqual([]);
  });
});
