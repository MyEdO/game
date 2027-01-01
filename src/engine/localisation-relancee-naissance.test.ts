import { hitLocationByShape } from './localisationDuCoup';
import { elanFixe } from './elan.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resolveMelee } from './toucheResolue';
import { setRule, resetRule } from './policy';
import type { RNG } from './dice';
import type { Combatant, Weapon } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { desDe } from './dice.testkit';

/** Le verdict de relance naît avec la touche (`applyHit`), sans dé : la nouvelle Localisation reste à tirer. LDB 18 l.53, l.55 ; AA 45 l.5, l.11 ; #1595 c.6226467544. */

const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

const combattant = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [], traits: [], weapons: [], items: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], movement: 4,
    bodyShape: 'humanoide', size: 'moyenne', pos: { x: 0, y: 0 }, ...over,
  })) as unknown as Combatant;

/** Les d100 donnés dans l'ordre, puis le compte des dés tirés. */
function desScriptes(...d100: number[]): RNG & { tires: () => number } {
  let i = 0;
  return {
    int: (min, max) => {
      if (min !== 1 || max !== 100 || i >= d100.length) throw new Error(`dé inattendu ${min}-${max} au tirage ${i + 1}`);
      return d100[i++];
    },
    tires: () => i,
  };
}

const frappe = (rng: RNG, cible: Partial<Combatant> = {}) =>
  resolveMelee(combattant('a'), combattant('d', cible), epee, desDe(rng), { defense: 'aucune' });

describe('T2 — le verdict de relance est posé dès la sortie de `resolveMelee`, sans dé de plus', () => {
  beforeEach(() => setRule('combat-aa-blessures', 'aa'));
  afterEach(() => resetRule('combat-aa-blessures'));
  const aZero = { wounds: { current: 0, max: 12 } } as Partial<Combatant>;

  it('Coup Critique sur un double : la nouvelle Localisation est à tirer', () => {
    const des = desScriptes(22);
    const res = frappe(des);
    expect(res.critical, 'le double réussi fait le Coup Critique').toBe(true);
    expect(res.critLocation).toBe('aTirer');
    expect(res.location, 'la Localisation de touche reste l’inversion').toBe(hitLocationByShape(22, 'humanoide'));
    expect(des.tires()).toBe(1);
  });

  it('cible au-dessus de 0 sans double : aucune relance, aucun dé de plus', () => {
    const des = desScriptes(23);
    const res = frappe(des);
    expect(res.hit).toBe(true);
    expect(res.critLocation).toBeUndefined();
    expect(des.tires()).toBe(1);
  });

  it('`aa`, cible déjà à 0 sans double : la nouvelle Localisation est à tirer (AA 45 l.5, l.11)', () => {
    const des = desScriptes(23);
    const res = frappe(des, aZero);
    expect(res.critical).toBe(false);
    expect(res.critLocation).toBe('aTirer');
    expect(des.tires()).toBe(1);
  });

  it('`ldb`, cible déjà à 0 sans double : aucune relance, aucun dé de plus (LDB 18 l.17, l.19, l.53)', () => {
    setRule('combat-aa-blessures', 'ldb');
    const des = desScriptes(23);
    const res = frappe(des, aZero);
    expect(res.hit).toBe(true);
    expect(res.critLocation).toBeUndefined();
    expect(des.tires()).toBe(1);
  });

  it('Éthéré court-circuite `applyHit` avant le verdict : aucune relance, aucun dé de plus (LDB 85 l.134)', () => {
    const des = desScriptes(22);
    const res = frappe(des, { traits: [{ id: 'ethere' }] } as never);
    expect(res.sansPrise).toBe('ethere');
    expect(res.critLocation).toBeUndefined();
    expect(des.tires()).toBe(1);
  });
});
