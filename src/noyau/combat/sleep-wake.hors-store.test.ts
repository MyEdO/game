import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc } from '../banc.testkit';
import { hitModifiers } from './hitModifiers';
import { reveiller, type CauseDeReveil } from './reveil';
import { removeActiveEffects, tickDurations } from '../../engine/conditions';
import { clearGrapple, empoigner } from '../../engine/grapple';
import { jouerLesFinsDEffet } from './triggeredTest';
import { isMagicallyAsleep } from '../../engine/sommeil';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Combatant } from '../../engine/types';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../../engine/ops';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { AttackResult } from '../../engine/combat';
import { faitsDe, type Applique } from '../../engine/faits';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';

/** Le sommeil d'un Sort dont le dormeur sursaute, ou celui d'une drogue dont le livre ne le dit pas (LDB 72 l.18). */
const sommeil = (sursaute: boolean): GameOp[] => endormi(sursaute
  ? [{ trigger: 'onStartled', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: 'inconscient' }, value: 1 }] } } }] : []);
const endormi = (effects: unknown[]): GameOp[] => [
  { op: 'condition', id: { id: 'inconscient' }, carried: true },
  ...(effects.length ? [{ op: 'effetsDeclenches', effects }] : []),
] as GameOp[];
const SOURCE = { kind: 'sort', id: 'sommeil-de-fixture' } as const;

/**
 * Réveil d'un dormeur MAGIQUE à l'attaque (« bruits/bousculade la réveillent », sort Sommeil) — jadis un op
 * `narrative` « arbitrage MJ », MÉCANISÉ (le MJ, c'est le moteur). Une cible qui dort EST Inconsciente,
 * mais on la distingue d'un KO à 0 PB par l'effet qui porte son Inconscient + des PB > 0 : la première se RÉVEILLE
 * quand on l'attaque (pas de coup de grâce) si son sommeil le dit, la seconde reste un Inconscient achevable (LDB 16 l.113).
 */
const mk = (over: Partial<Combatant> = {}, ops: GameOp[] = sommeil(true)): Combatant => {
  const c = eveille(over);
  applyOps(c, ops, { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 3, source: SOURCE, label: 'Sommeil', catalogue: catalogueDuProcessus() });
  return c;
};
const eveille = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 's', name: 'Dormeur', camp: 'groupe', conditions: [],
  wounds: blessuresDeBase(12), traits: [], weapons: [], armour: { corps: 0 }, advantage: elanFixe(0),
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, skills: [], talents: [],
  ...over,
}) as unknown as Combatant);

const wakeMod = () => hitModifiers().find((m) => m.id === 'wake-sleeper')!;
let banc: ReturnType<typeof ouvrirLeBanc>;
const ecrit = (attacker: Combatant, target: Combatant, autoKill = true, attackKind?: string): { res: AttackResult; applique: Applique } => {
  const issue = wakeMod().toucher({
    attacker, target, weapon: { type: 'melee', label: 'Arme', attackKind } as never, attaque: 'melee', differe: false,
    res: { hit: true, autoKill } as unknown as AttackResult, etat: { battle: { combatants: [] } } as never,
  });
  return { res: issue.res, applique: issue.ecrire?.({ get: banc.getState, set: banc.setState }) ?? [] };
};
const run = (attacker: Combatant, target: Combatant, autoKill = true): AttackResult => ecrit(attacker, target, autoKill).res;

beforeEach(() => { banc = ouvrirLeBanc(); });

describe('isMagicallyAsleep — dormeur ≠ KO', () => {
  it('Inconscient PORTÉ par un effet qui dit son réveil + PB > 0 = endormi magiquement', () => {
    expect(isMagicallyAsleep(mk())).toBe(true);
  });
  it('Inconscient subi d’ailleurs, à durée ou non = PAS endormi', () => {
    for (const x of [{}, { roundsLeft: 3 }]) expect(isMagicallyAsleep(eveille({ conditions: [{ id: 'inconscient', value: 1, ...x }] as never }))).toBe(false);
  });
  it('Inconscient porté mais 0 PB (mourant) = PAS endormi', () => {
    expect(isMagicallyAsleep(mk({ wounds: blessuresDeBase(12, 0) }))).toBe(false);
  });
});

describe('wake-sleeper (modifier de touche)', () => {
  const foe = (traits: { id: string }[] = []): Combatant => ({ id: 'a', name: 'Brute', camp: 'ennemis', traits } as unknown as Combatant);

  it('une attaque NORMALE réveille le dormeur et ANNULE le coup de grâce (il encaisse, ne meurt pas)', () => {
    const target = mk();
    const res = run(foe(), target);
    expect(target.conditions.find((c) => c.id === 'inconscient')).toBeUndefined(); // réveillé
    expect(res.autoKill).toBe(false); // pas achevé — il se relève
  });

  it('une attaque ne tire pas de son Inconscient celui que rien ne dit réveillable : le coup de grâce tient', () => {
    const target = mk({}, sommeil(false));
    const res = run(foe(), target);
    expect([target.conditions.some((c) => c.id === 'inconscient'), res.autoKill, res.incidents]).toEqual([true, true, undefined]);
  });

  it('le réveil dit l’Inconscient retiré, puis À Terre et Exténué qu’il cause (LDB 47 l.275 ; LDB 16 l.119)', () => {
    const { applique } = ecrit(foe(), mk());
    expect(faitsDe(applique).flatMap((f) => (f.genre === 'etat' ? [[f.id, f.valeur]] : []))).toEqual([['inconscient', -1], ['a-terre', 1], ['extenue', 1]]);
  });

  it.each([
    ['la morsure d’une créature à Salive analgésique', true, 'morsure', true],
    ['son autre attaque', true, 'attaque-caudale', false],
    ['son arme', true, undefined, false],
    ['la morsure d’une autre créature', false, 'morsure', false],
  ] as const)('%s laisse dormir : %s, %s → %s (MSRC 52 l.45)', (_nom, salive, attackKind, dort) => {
    const target = mk();
    const { res } = ecrit(foe(salive ? [{ id: 'salive-analgesique' }] : []), target, true, attackKind);
    expect([target.conditions.some((c) => c.id === 'inconscient'), res.autoKill]).toEqual([dort, dort]);
  });

  it.each([[30, 7], [90, 1], [120, 1]])('Endurance %i : la créature détachée, sa morsure laisse dormir %i Rounds (MSRC 52 l.45)', (endurance, rounds) => {
    const target = eveille(); target.characteristics.endurance = endurance;
    applyOps(target, sommeil(true), { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 60, source: SOURCE, label: 'Sommeil', catalogue: catalogueDuProcessus() });
    const sangsue = foe([{ id: 'salive-analgesique' }]);
    const dort = () => target.conditions.some((c) => c.id === 'inconscient');
    const round = () => jouerLesFinsDEffet(banc.getState, banc.setState, target, tickDurations(target, banc.getState().catalogue).echus);
    empoigner(sangsue, target, 'morsure');
    for (let i = 0; i < 2; i++) ecrit(sangsue, target, true, 'morsure');
    for (let i = 0; i < 12; i++) round();
    expect(dort(), 'accrochée, elle ne réveille pas').toBe(true);
    clearGrapple(sangsue, target);
    for (let i = 1; i < rounds; i++) round();
    expect(dort(), 'un Round plus tôt').toBe(true);
    round();
    expect(dort()).toBe(false);
  });

  it('le retrait de l’Inconscient de sommeil laisse le réveillé À Terre et Exténué (LDB 16 l.119)', () => {
    const target = mk();
    removeActiveEffects(target, (e) => !!e.passive, [], catalogueDuProcessus());
    expect(target.conditions.map((c) => c.id).sort()).toEqual(['a-terre', 'extenue']);
  });
});

describe('`reveiller` : un bruit, un contact, un coup (LDB 47 l.275)', () => {
  const dort = (c: Combatant): boolean => c.conditions.some((x) => x.id === 'inconscient');
  const apres = (ops: GameOp[], cause: CauseDeReveil, over: Partial<Combatant> = {}): boolean => {
    const c = mk(over, ops);
    banc.setState({ battle: { combatants: [c], order: [c.id], turn: 0, round: 1, log: [], over: null } as never });
    reveiller(banc.getState, banc.setState, c, cause);
    return dort(c);
  };
  const attaque: CauseDeReveil = { par: 'attaque', auteur: eveille({ id: 'a', camp: 'ennemis' }) };

  it('le dormeur qui sursaute s’éveille au bruit, au contact et au coup', () => {
    expect([{ par: 'bruit' } as const, { par: 'contact' } as const, attaque].map((c) => apres(sommeil(true), c))).toEqual([false, false, false]);
  });
  it('une drogue sans réveil au livre tient au bruit, au contact et au coup', () => {
    expect([{ par: 'bruit' } as const, { par: 'contact' } as const, attaque].map((c) => apres(sommeil(false), c))).toEqual([true, true, true]);
  });
  it('celle dont le livre dit ce que coûte le réveil forcé cède au coup (MSRC 10 l.157)', () => {
    const coute = endormi([{ trigger: 'onReveilDuDormeur', on: 'soi', flow: { kind: 'sequence', etapes: [] } }]);
    expect([{ par: 'bruit' } as const, attaque].map((c) => apres(coute, c))).toEqual([true, false]);
  });
  it('l’Inconscient à 0 Blessure ne se réveille pas : LDB 16 l.113', () => {
    const mourant = { wounds: blessuresDeBase(12, 0) };
    expect([{ par: 'bruit' } as const, { par: 'contact' } as const, attaque].map((c) => apres(sommeil(true), c, mourant))).toEqual([true, true, true]);
  });
});
