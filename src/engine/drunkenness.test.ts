import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import { makeRNG } from './dice';
import {
  applyAlcoholTest,
  drunkPenalty,
  drunkCharPenalties,
  isDrunk,
  soberUpDissipate,
  soberUpHangover,
  drunkStaggers,
  DRUNK_CARACS,
} from './drunkenness';
import { effectiveChar } from './characteristics';
import { hasCondition } from './conditions';
import { applyOps } from './ops';
import { deFixe, desDuTest } from './dice.testkit';
import { ciblePsy } from './psych/ciblage';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe, type Applique } from './faits';

/** Un Test de Résistance à l'alcool raté, sa sortie jetée. */
const rate = (c: Combatant, be: number, rng: import('./dice').RNG): import('./ops').GameOp[] => applyAlcoholTest(c, be, rng, []);

/** Joue la MÉCANIQUE d'un résultat d'Ivresse (`drunkOps`) — reproduit `case 'intoxicate'` d'`applyOps`
 *  (`effectId:'ivresse'` marque les ActiveEffect posés, retirés en bloc par `soberUpDissipate`). */
const applyDrunkOps = (c: Combatant, ops: import('./ops').GameOp[] | undefined) => applyOps(c, ops ?? [], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, effectId: 'ivresse' });

function hero(E = 30): Combatant {
  return blessuresSurLeProfil({
    id: 'h', name: 'Gunnar', kind: 'heros',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: E, initiative: 30, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], activeEffects: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], skills: [], talents: [], traits: [], psychTraits: [], movement: 4,
  }) as unknown as Combatant;
}

/** d10 forcé (int(1,10) → roll). */
const d10fixed = deFixe;

describe('Ivresse — Résistance à l’alcool (LDB 09 l.471-487)', () => {
  it('un Test raté dit son total d’échecs ; au seuil, la rangée tirée (BE 2 : d10=1 → Bravoure)', () => {
    const c = hero(20);
    const faitDe = (rng: ReturnType<typeof d10fixed>) => { const a: Applique = []; const ops = applyAlcoholTest(c, 2, rng, a); return [faitsDe(a), ops] as const; };
    expect(faitDe(d10fixed(1))).toEqual([[{ genre: 'ivresse', cible: 'h', camp: 'groupe', valeur: 1, total: 1 }], []]);
    expect(faitDe(d10fixed(1))).toEqual([[{ genre: 'ivresse', cible: 'h', camp: 'groupe', valeur: 1, total: 2, ivre: 'bravoure-marienburgher' }], [{ op: 'skillMod', skill: { id: 'calme' }, mod: 20 }]]);
  });

  it('l’op `intoxicate` : le fait de l’échec, puis ceux des ops de la rangée tirée', () => {
    const c = hero(10);
    const a = applyOps(c, [{ op: 'intoxicate' }], { auteurId: null, idNeuf: idsDeTest, rng: d10fixed(1) });
    expect(faitsDe(a).map((f) => (f.genre === 'effet' ? f.op.op : f.genre))).toEqual(['ivresse', 'skillMod']);
  });

  it('−10 aux CC/CT/Ag/Dex/Int par Test raté, plafond −30', () => {
    const c = hero();
    rate(c, 5, makeRNG(1)); // 1 échec → −10 (BE 3, toujours sobre à ce stade car BE=3? E30→BE3)
    expect(drunkPenalty(c)).toBe(-10);
    for (const k of DRUNK_CARACS) expect(drunkCharPenalties(c, k)).toEqual([-10]);
    expect(drunkCharPenalties(c, 'force')).toEqual([]); // F non touchée
    rate(c, 5, makeRNG(1)); // 2
    rate(c, 5, makeRNG(1)); // 3
    rate(c, 5, makeRNG(1)); // 4 → plafond
    expect(drunkPenalty(c)).toBe(-30); // plafonné à −30
  });

  it('la pénalité entre dans effectiveChar (pool non-cumul)', () => {
    const c = hero();
    rate(c, 5, makeRNG(1));
    expect(effectiveChar(c, 'capacite-de-combat')).toBe(30); // 40 − 10
    expect(effectiveChar(c, 'force')).toBe(30); // inchangée
  });

  it('Détermination (flag drunkIgnore) : ignore les malus d’ivresse 1 Round', () => {
    const c = hero();
    rate(c, 5, makeRNG(1)); // −10 CC
    expect(effectiveChar(c, 'capacite-de-combat')).toBe(30);
    c.activeEffects = [...(c.activeEffects ?? []), { label: 'Détermination', bonus: 0, duration: { scale: 'rounds', left: 1 }, drunkIgnore: true }];
    expect(effectiveChar(c, 'capacite-de-combat')).toBe(40); // malus ignoré
  });

  it('seuil d’Ivresse : échecs ≥ Bonus d’Endurance → 1d10 sur le Tableau', () => {
    const c = hero(30); // BE 3
    rate(c, 3, makeRNG(1));
    rate(c, 3, makeRNG(1));
    expect(isDrunk(c)).toBe(false); // 2 échecs < BE 3
    rate(c, 3, d10fixed(5)); // 3ᵉ échec = BE → Ivre, d10=5 → « pièce tourne »
    expect(isDrunk(c)).toBe(true);
    expect(c.drunk?.result).toBe('piece-tourne');
    expect(drunkStaggers(c)).toBe(true); // Mouvement OU Action
  });

  it('Ivresse 1-2 : Bravoure du Marienburgher → +20 Calme (ActiveEffect skillMod, rendu en GameOp[])', () => {
    const c = hero(20); // BE 2
    rate(c, 2, d10fixed(1));
    const ops = rate(c, 2, d10fixed(1)); // BE 2 atteint → Ivre, d10=1 → Bravoure
    expect(c.drunk?.result).toBe('bravoure-marienburgher');
    expect(ops).toEqual([{ op: 'skillMod', skill: { id: 'calme' }, mod: 20 }]);
    applyDrunkOps(c, ops);
    expect(c.activeEffects?.some((e) => e.effectId === 'ivresse' && e.passive?.some((op) => op.op === 'skillMod' && op.skill.id === 'calme' && op.mod === 20))).toBe(true);
  });

  it('Ivresse 7-8 : Animosité (Tout le monde !), rendue en GameOp[] `grantPsychTrait`', () => {
    const c = hero(20);
    rate(c, 2, d10fixed(7));
    applyDrunkOps(c, rate(c, 2, d10fixed(7)));
    // Cible = id de Groupe `tout` (wildcard « n'importe qui », `groupMatch`, `engine/groups.ts`).
    expect(c.psychTraits?.some((p) => p.type === 'animosite' && p.cible === ciblePsy.groupe('tout'))).toBe(true);
  });

  it('soberUpDissipate puis soberUpHangover : lève l’ivresse, retire les ActiveEffect d’ivresse (par `effectId`), pose la gueule de bois (Exténué horloge, LDB 09 l.485)', () => {
    const c = hero(20);
    rate(c, 2, d10fixed(1)); // Bravoure (+20 Calme)
    applyDrunkOps(c, rate(c, 2, d10fixed(1)));
    expect(isDrunk(c)).toBe(true);
    const now = 1000;
    soberUpDissipate(c, 2);
    soberUpHangover(c, now, 1);
    expect(isDrunk(c)).toBe(false);
    expect(drunkPenalty(c)).toBe(0);
    expect(c.activeEffects?.some((e) => e.effectId === 'ivresse')).toBe(false); // Bravoure retirée
    expect(hasCondition(c, 'extenue')).toBe(true);
    expect(c.conditions.find((x) => x.id === 'extenue')).toMatchObject({ value: 1, untilTime: now + (5 - 1) * 60 }); // 4 h
  });
});
