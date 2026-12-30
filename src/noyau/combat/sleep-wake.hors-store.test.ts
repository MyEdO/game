import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc } from '../banc.testkit';
import { hitModifiers } from './hitModifiers';
import { reveiller, type CauseDeReveil } from './reveil';
import { isMagicallyAsleep } from '../../engine/conditions';
import { retirerLEtat } from '../../engine/poseDesEtats';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Combatant } from '../../engine/types';
import type { AttackResult } from '../../engine/modeDeCombat';
import { faitsDe, type Applique } from '../../engine/faits';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { COND } from '../../engine/etatsNommes';

/** Le sommeil d'un Sort dont le dormeur sursaute, ou celui d'une drogue dont le livre ne le dit pas (LDB 72 l.18). */
const sommeil = (sursaute: boolean): Partial<Combatant> => ({
  activeEffects: [{ label: 'Sommeil', bonus: 0, duration: { scale: 'rounds', left: 3 }, effects: sursaute
    ? [{ trigger: 'onStartled', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: 'inconscient' }, value: 1 }] } } }] : [] }] as never,
});

/**
 * Réveil d'un dormeur MAGIQUE à l'attaque (« bruits/bousculade la réveillent », sort Sommeil) — jadis un op
 * `narrative` « arbitrage MJ », MÉCANISÉ (le MJ, c'est le moteur). Une cible qui dort EST Inconsciente,
 * mais on la distingue d'un KO à 0 PB par la DURÉE de son Inconscient + des PB > 0 : la première se RÉVEILLE
 * quand on l'attaque (pas de coup de grâce) si son sommeil le dit, la seconde reste un Inconscient achevable (LDB 16 l.113).
 */
const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 's', name: 'Dormeur', camp: 'groupe', conditions: [{ id: 'inconscient', value: 1, roundsLeft: 3 }],
  wounds: blessuresDeBase(12), traits: [], weapons: [], armour: { corps: 0 }, advantage: elanFixe(0),
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, skills: [], talents: [], ...sommeil(true),
  ...over,
}) as unknown as Combatant);

const wakeMod = () => hitModifiers().find((m) => m.id === 'wake-sleeper')!;
let banc: ReturnType<typeof ouvrirLeBanc>;
const ecrit = (attacker: Combatant, target: Combatant, autoKill = true): { res: AttackResult; applique: Applique } => {
  const issue = wakeMod().toucher({
    attacker, target, weapon: { type: 'melee', name: 'Épée' } as never, attaque: 'melee', differe: false,
    res: { hit: true, autoKill } as unknown as AttackResult, etat: { battle: { combatants: [] } } as never,
  });
  return { res: issue.res, applique: issue.ecrire?.({ get: banc.getState, set: banc.setState }) ?? [] };
};
const run = (attacker: Combatant, target: Combatant, autoKill = true): AttackResult => ecrit(attacker, target, autoKill).res;

beforeEach(() => { banc = ouvrirLeBanc(); });

describe('isMagicallyAsleep — dormeur ≠ KO', () => {
  it('Inconscient À DURÉE + PB > 0 = endormi magiquement', () => {
    expect(isMagicallyAsleep(mk())).toBe(true);
    expect(isMagicallyAsleep(mk({ conditions: [{ id: 'inconscient', value: 1, minutesADater: 180 }] })), 'durée posée sans l’heure').toBe(true);
  });
  it('Inconscient SANS durée (KO au combat) = PAS endormi', () => {
    expect(isMagicallyAsleep(mk({ conditions: [{ id: 'inconscient', value: 1 }] as never }))).toBe(false);
  });
  it('Inconscient à durée mais 0 PB (mourant) = PAS endormi', () => {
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
    const target = mk(sommeil(false));
    const res = run(foe(), target);
    expect([target.conditions.some((c) => c.id === 'inconscient'), res.autoKill, res.incidents]).toEqual([true, true, undefined]);
  });

  it('le réveil dit l’Inconscient retiré, puis À Terre et Exténué qu’il cause (LDB 47 l.275 ; LDB 16 l.119)', () => {
    const { applique } = ecrit(foe(), mk());
    expect(faitsDe(applique).flatMap((f) => (f.genre === 'etat' ? [[f.id, f.valeur]] : []))).toEqual([['inconscient', -1], ['a-terre', 1], ['extenue', 1]]);
  });

  it('une créature à Salive analgésique NE réveille PAS sa proie (morsure indolore → s’accroche et draine)', () => {
    const target = mk();
    const res = run(foe([{ id: 'salive-analgesique' }]), target);
    expect(target.conditions.find((c) => c.id === 'inconscient')).toBeDefined(); // reste endormi
    expect(res.autoKill).toBe(true); // inchangé (le modifier n'est pas intervenu)
  });

  it('le retrait de l’Inconscient de sommeil laisse le réveillé À Terre et Exténué (LDB 16 l.119)', () => {
    const target = mk();
    retirerLEtat(target, COND.inconscient, 1, catalogueDuProcessus());
    expect(target.conditions.map((c) => c.id).sort()).toEqual(['a-terre', 'extenue']);
  });
});

describe('`reveiller` : un bruit, un contact, un coup (LDB 47 l.275)', () => {
  const dort = (c: Combatant): boolean => c.conditions.some((x) => x.id === 'inconscient');
  const apres = (over: Partial<Combatant>, cause: CauseDeReveil): boolean => {
    const c = mk(over);
    banc.setState({ battle: { combatants: [c], order: [c.id], turn: 0, round: 1, log: [], over: null } as never });
    reveiller(banc.getState, banc.setState, c, cause);
    return dort(c);
  };
  const attaque: CauseDeReveil = { par: 'attaque', auteur: mk({ id: 'a', camp: 'ennemis', conditions: [] }) };

  it('le dormeur qui sursaute s’éveille au bruit, au contact et au coup', () => {
    expect([{ par: 'bruit' } as const, { par: 'contact' } as const, attaque].map((c) => apres(sommeil(true), c))).toEqual([false, false, false]);
  });
  it('une drogue sans réveil au livre tient au bruit, au contact et au coup', () => {
    expect([{ par: 'bruit' } as const, { par: 'contact' } as const, attaque].map((c) => apres(sommeil(false), c))).toEqual([true, true, true]);
  });
  it('celle dont le livre dit ce que coûte le réveil forcé cède au coup (MSRC 10 l.157)', () => {
    const coute: Partial<Combatant> = { activeEffects: [{ label: 'Drogue', bonus: 0, duration: { scale: 'rounds', left: 3 }, effects: [{ trigger: 'onReveilDuDormeur', on: 'soi', flow: { kind: 'sequence', etapes: [] } }] }] as never };
    expect([{ par: 'bruit' } as const, attaque].map((c) => apres(coute, c))).toEqual([true, false]);
  });
  it('l’Inconscient à 0 Blessure ne se réveille pas : LDB 16 l.113', () => {
    const mourant = { ...sommeil(true), wounds: blessuresDeBase(12, 0) };
    expect([{ par: 'bruit' } as const, { par: 'contact' } as const, attaque].map((c) => apres(mourant, c))).toEqual([true, true, true]);
  });
});
