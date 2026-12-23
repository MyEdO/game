import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { actorIn } from './monde/combatants';
import { combatTestPenalty } from '../engine/conditions';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

/**
 * Perturbant (LDB 85 l.260-262) — MIGRÉ en DONNÉES : l'aura (−20 aux Tests à BE mètres, « Toute personne »,
 * NON cumulable) vit dans `TraitData.aura` ; la transition du jeu la projette (`aurasDuCombat`, par géométrie) à chaque
 * écriture du combat dans `Combatant.passifsProjetes`, lu par `passiveMods` (kind `etat`) → `combatTestPenalty`. Aucun trait nommé.
 */
const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', name: 'C', kind: 'ennemi',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], skills: [], talents: [], traits: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4,
  pos: { x: 5, y: 5 },
  ...over,
})) as unknown as Combatant;

let banc: Banc;
/** Écrit le combat : la transition du jeu y projette les auras. */
const recompute = (combatants: Combatant[]) => {
  banc.setState({ scene: null, battle: { combatants: [...combatants], order: combatants.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as never });
};
/** Le combattant tel que l'état le porte après l'écriture. */
const lu = (c: Combatant): Combatant => actorIn(banc.getState(), c.id)!;

beforeEach(() => { banc = ouvrirLeBanc(); });

describe('Perturbant — aura de DONNÉE projetée par la transition du jeu', () => {
  it('un ennemi à BE mètres d’une créature Perturbante subit −20 aux Tests', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5 } as never }); // BE 3 → 3 m
    const hero = mk({ id: 'h', kind: 'heros', pos: { x: 6, y: 5 } as never }); // 1 case = 2 m ≤ 3 m
    recompute([p, hero]);
    expect(lu(hero).passifsProjetes).toEqual([{ op: { op: 'testMod', amount: -20 }, src: { category: 'traits', id: 'perturbant' }, de: 'p' }]);
    expect(combatTestPenalty(lu(hero))).toBe(-20);
  });
  it('hors de portée → aucune aura', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5 } as never });
    const hero = mk({ id: 'h', kind: 'heros', pos: { x: 15, y: 5 } as never });
    recompute([p, hero]);
    expect(lu(hero).passifsProjetes ?? []).toEqual([]);
    expect(combatTestPenalty(lu(hero))).toBe(0);
  });
  it('un ALLIÉ dans l’aura subit le −20 comme un ennemi (LDB 85 l.262 : « Toute personne »)', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5 } as never });
    const ally = mk({ id: 'a', kind: 'ennemi', pos: { x: 6, y: 5 } as never });
    recompute([p, ally]);
    expect(lu(ally).passifsProjetes).toEqual([{ op: { op: 'testMod', amount: -20 }, src: { category: 'traits', id: 'perturbant' }, de: 'p' }]);
    expect(combatTestPenalty(lu(ally))).toBe(-20);
  });
  it('la créature Perturbante elle-même n’est JAMAIS touchée par son aura', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5 } as never });
    const ally = mk({ id: 'a', kind: 'ennemi', pos: { x: 6, y: 5 } as never });
    recompute([p, ally]);
    expect(lu(p).passifsProjetes ?? []).toEqual([]);
    expect(combatTestPenalty(lu(p))).toBe(0);
  });
  it('NON-CUMUL : deux créatures Perturbantes adjacentes → −20 (pas −40)', () => {
    const p1 = mk({ id: 'p1', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5 } as never });
    const p2 = mk({ id: 'p2', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 6 } as never });
    const hero = mk({ id: 'h', kind: 'heros', pos: { x: 6, y: 5 } as never });
    recompute([p1, p2, hero]);
    expect(lu(hero).passifsProjetes?.length).toBe(2); // deux sources accumulées
    expect(combatTestPenalty(lu(hero))).toBe(-20); // mais non-cumul (pool min), pas −40
  });
  it('une aura à portée fixe se mesure en mètres, sans Bonus (ADE3 71 l.15)', () => {
    const p = mk({ id: 'p', kind: 'ennemi', pos: { x: 5, y: 5 } as never }); // BE 3, FM 3
    applyOps(p, [{ op: 'aura', rangeMeters: 4, affects: 'tous', passive: [{ op: 'testMod', amount: -20 }] }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, label: 'Aura' });
    const pres = mk({ id: 'a', kind: 'heros', pos: { x: 7, y: 5 } as never }); // 2 cases = 4 m
    const loin = mk({ id: 'b', kind: 'heros', pos: { x: 8, y: 5 } as never }); // 6 m
    recompute([p, pres, loin]);
    expect([pres, loin].map((c) => combatTestPenalty(lu(c)))).toEqual([-20, 0]);
  });
  it('l’aura du maître ne touche aucun voisin (ADE3 71 l.15)', () => {
    const bete = mk({ id: 'p', kind: 'heros', traits: [{ id: 'compagnon-duperie' }] as never, pos: { x: 5, y: 5 } as never });
    const voisins = [mk({ id: 'a', kind: 'heros', pos: { x: 6, y: 5 } as never }), mk({ id: 'e', kind: 'ennemi', pos: { x: 5, y: 6 } as never })];
    recompute([bete, ...voisins]);
    expect(voisins.map((c) => lu(c).passifsProjetes ?? [])).toEqual([[], []]);
  });
  it('HEIGHT/Z-AWARE (#805) : un étage au-dessus (même x,y, `pos.h` élevé) échappe à l’aura', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5, h: 0 } as never }); // BE 3 → 3 m
    const above = mk({ id: 'h', kind: 'heros', pos: { x: 5, y: 5, h: 10 } as never }); // même case au plan, 10 m plus haut
    recompute([p, above]);
    expect(lu(above).passifsProjetes ?? []).toEqual([]); // horizontalement adjacent (0) MAIS verticalement hors de portée
  });
  it('HEIGHT/Z-AWARE (#805) : même étage (`pos.h` identique) — l’aura porte comme avant', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5, h: 3 } as never });
    const hero = mk({ id: 'h', kind: 'heros', pos: { x: 6, y: 5, h: 3 } as never });
    recompute([p, hero]);
    expect(lu(hero).passifsProjetes).toEqual([{ op: { op: 'testMod', amount: -20 }, src: { category: 'traits', id: 'perturbant' }, de: 'p' }]);
  });
  it('recalcul intégral : sorti de portée au Round suivant → aura effacée', () => {
    const p = mk({ id: 'p', kind: 'ennemi', traits: [{ id: 'perturbant' }] as never, pos: { x: 5, y: 5 } as never });
    const hero = mk({ id: 'h', kind: 'heros', pos: { x: 6, y: 5 } as never });
    recompute([p, hero]);
    expect(lu(hero).passifsProjetes?.length).toBe(1);
    lu(hero).pos = { x: 20, y: 20 } as never; // s'éloigne
    recompute([lu(p), lu(hero)]);
    expect(lu(hero).passifsProjetes ?? []).toEqual([]); // reset + hors portée
  });
});
