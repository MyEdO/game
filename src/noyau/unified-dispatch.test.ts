import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { findTrappingById } from '../data';
import { describe, it, expect } from 'vitest';
import { fireTriggers, freeAttackSourcesOf, effectSourcesOf } from './triggeredEffects';
import { flowHasFreeAttack } from '../engine/flowCore';
import { hasCondition, stacks, COND, poserLEtat } from '../engine/conditions';
import { effectiveChar } from '../engine/characteristics';
import { creatureToCombatant } from './monde/spawn';
import type { CreatureData } from '../data/schemas/creatures.types';
import type { Combatant } from '../engine/types';
import type { EffectTrigger } from '../engine/flowCore';
import { ouvrirLeBanc } from './banc.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { draineEtapes } from './cascade.testkit';
import { reluDans } from './combatDeTest.testkit';
import { etatDeTourNeuf } from './combat/tour';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

/**
 * DISPATCHER UNIQUE des effets déclenchés (principe : « peu importe le KIND — Trait, Talent, Atout, État,
 * Mutation/Maladie par composition — un Trigger fonctionne sans code spécifique »). `fireTriggers` réunit
 * TOUTES les sources : ici un TRAIT (Bestial) et un ÉTAT (Empoisonné) réagissent au MÊME `onRoundEnd`,
 * via le MÊME appel — preuve d'un chemin unique (traits comme États).
 */
// Caractéristiques COMPLÈTES (un vrai Combatant en a 10) : sans FM, le Test de Calme de récupération du
// Brisé — joué au même `onRoundEnd` — calculait sur une carac absente (NaN) et corrompait l'État.
const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'x', name: 'X', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  skills: [], talents: [], traits: [],
  conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: { corps: 0 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0),
  ...over,
})) as unknown as Combatant;

const get = ((c: Combatant) => () => ({ battle: { combatants: [c] } })) as never;
const fire = (c: Combatant) => fireTriggers((get as (c: Combatant) => unknown)(c) as never, c, 'onRoundEnd', {});
/** Le déclencheur `trigger` joué par `c` au combat, tout d100 à 100, tout autre dé à `d10`. */
function declencher(c: Combatant, trigger: EffectTrigger, d10 = 1): Combatant {
  const banc = ouvrirLeBanc();
  banc.setState({ battle: { ...etatDeTourNeuf(), combatants: [c], order: [c.id], baseOrder: [c.id], turn: 0, round: 1, log: [], over: null } });
  deDeCombat(100);
  fireTriggers(banc.getState, reluDans(banc.getState, c), trigger, { set: banc.setState });
  draineEtapes(banc.getState, 10, () => d10);
  return reluDans(banc.getState, c);
}
/** La fin de Round de `c` au combat : le Brisé n'est pas récupéré, le dé d'En Flammes tombe à `d10`. */
const finirLeRound = (c: Combatant, d10 = 1): Combatant => declencher(c, 'onRoundEnd', d10);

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
  // Porteur unique de DEUX kinds : le Trait Désespoir (VDM 52-57 — Exténué `onWake`) et la Mutation
  // Haine sporadique (EDOC 048-054 — re-ciblage `onHorloge`). Aucun des deux n'a de code dédié.
  const doubleporteur = (): Combatant => mk({ traits: [{ id: 'desespoir' }], mutations: [{ id: 'haine-sporadique' }] } as never);

  it('effectSourcesOf énumère `trait:desespoir` et `mutation:haine-sporadique` côte à côte', () => {
    const keys = effectSourcesOf(doubleporteur(), findTrappingById).map((s) => s.key);
    expect(keys).toContain('trait:desespoir');
    expect(keys).toContain('mutation:haine-sporadique');
  });

  it('le MÊME appel `fireTriggers` sert les deux kinds — `onHorloge` la Mutation, `onWake` le Trait', () => {
    const auReveil = (c: Combatant) => hasCondition(c, COND.extenue);
    const haines = (c: Combatant) => (c.traits ?? []).filter((t) => t.id === 'haine').length;
    const horloge = declencher(doubleporteur(), 'onHorloge');
    expect([haines(horloge), auReveil(horloge)]).toEqual([1, false]); // effet de MUTATION (donnée) ; le Trait ne réagit pas
    const reveil = declencher(doubleporteur(), 'onWake');
    expect([haines(reveil), auReveil(reveil)]).toEqual([0, true]);    // effet de TRAIT (donnée), MÊME fonction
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
    const atk = mk({ traits: [{ id: 'infecte' }, { id: 'maladie', arg: 'fievre-de-test' }] as never });
    const vic = mk();
    onHit(atk, vic, 3);
    expect(vic.diseaseExposure?.map((e) => e.disease).sort()).toEqual(['blessure-purulente', 'fievre-de-test']);
  });

  it('trait Maladie (Type) : l’`arg` d’instance est injecté dans l’op (`$arg` → withArg)', () => {
    const atk = mk({ traits: [{ id: 'maladie', arg: 'grande-peste-de-test' }] as never });
    const vic = mk();
    onHit(atk, vic, 3);
    expect(vic.diseaseExposure).toEqual([{ disease: 'grande-peste-de-test' }]);
  });

  it('touche SANS Blessure (woundsDealt=0) → aucune exposition (gate woundsDealt>0)', () => {
    const atk = mk({ traits: [{ id: 'infecte' }] as never });
    const vic = mk();
    onHit(atk, vic, 0);
    expect(vic.diseaseExposure ?? []).toEqual([]);
  });
});

describe.each(['4e', '5e'] as const)('Une infection à la touche, au cœur %s (LDB 85 l.187 ; CRB 115 l.146)', (coeur) => {
  const INFECTION = 'infection-de-test';
  const MORT = 'mort-de-test';
  const catalogue = catalogueAvec({ 'traits.json': [
    { id: MORT, type: 'traits', label: MORT, source: sourceDuCoeur('4e') },
    { id: INFECTION, type: 'traits', label: INFECTION, source: sourceDuCoeur('4e'), variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e') }],
      effects: [{ trigger: 'onHit', on: 'victime', flow: {
        kind: 'si', condition: { kind: 'all', of: [{ kind: 'woundsDealt', op: '>', value: 0 }, { kind: 'not', of: { kind: 'has', who: 'target', what: 'trait', ref: { id: MORT } } }] },
        alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'exposeDisease', disease: { id: 'purulence-de-test' } }] } },
      } }] },
  ] as never }, { regles: {}, coeur });
  const contracte = (victime: Partial<Combatant>, woundsDealt: number) => {
    const vic = mk(victime);
    fireTriggers((() => ({ catalogue, battle: { combatants: [] } })) as never, mk({ traits: [{ id: INFECTION }] as never }), 'onHit', { victim: vic, woundsDealt } as never);
    return (vic.diseaseExposure ?? []).map((e) => e.disease);
  };

  it('le vivant blessé contracte une Blessure purulente ; le Mort-vivant blessé et le vivant indemne, rien', () => {
    expect({ vivant: contracte({}, 3), mortVivant: contracte({ traits: [{ id: MORT }] as never }, 3), indemne: contracte({}, 0) })
      .toEqual({ vivant: ['purulence-de-test'], mortVivant: [], indemne: [] });
  });
});

describe('Un Trait vidé au 5e par sa variante : sans effet au 5e, le sien en 4e (CRB 116 l.11)', () => {
  const VIDE = 'vide-de-test';
  const effet = [{ trigger: 'onStartled', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } }];
  const ajouts = {
    'traits.json': [{ id: VIDE, type: 'traits', label: VIDE, source: sourceDuCoeur('4e'), effects: effet, passive: [{ op: 'charMod', characteristic: 'force', mod: 10 }],
      variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), effects: [], passive: [] }] }],
  } as never;
  const FICHE: CreatureData = {
    id: 'profil-vide-de-test', type: 'creatures', label: 'Profil de test', source: sourceDuCoeur('4e'), optionals: [], skills: [], talents: [], trappings: [], spells: [], traits: [],
    char: { M: 4, B: 12, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  } as never;
  const joue = (coeur: '4e' | '5e', porte: 'profil' | 'auteur') => {
    const cat = catalogueAvec(ajouts, { regles: {}, coeur });
    const trait = [{ id: VIDE }];
    const c = porte === 'profil'
      ? creatureToCombatant({ ...FICHE, traits: trait } as never, 'e1', sourceDeLaGraine, undefined, undefined, cat)
      : creatureToCombatant(FICHE, 'e1', sourceDeLaGraine, undefined, { optionals: trait } as never, cat);
    fireTriggers((() => ({ catalogue: cat, battle: { combatants: [c] } })) as never, c, 'onStartled', {});
    return { porte: (c.traits ?? []).some((t) => t.id === VIDE), sonne: stacks(c, 'sonne'), force: effectiveChar(c, 'force', cat) };
  };

  /** La Force jouée en 4e, selon qui pose le Trait. EDO 79 l.11 */
  it.each([['profil', 30], ['auteur', 40]] as const)('posé par : %s', (porte, force) => {
    expect({ '4e': joue('4e', porte), '5e': joue('5e', porte) }).toEqual({
      '4e': { porte: true, sonne: 1, force }, '5e': { porte: true, sonne: 0, force: 30 },
    });
  });
});
