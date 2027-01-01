import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { findTrappingById } from '../data';
import { describe, it, expect } from 'vitest';
import { firedWeapon } from './combat/arme';
import { resolveAttack } from './combat/resolution';
import { seedBattleRng } from './battleRng';
import { Scene } from './monde/scene';
import { Combatant } from '../engine/types';
import type { ModLine } from '../engine/combat';
import type { RollBreakdown } from '../engine/modeDeCombat';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { initialNet } from './etat'; // `resolveAttack` lit `net` (surfaçage de la défense, #989) — l'état forgé le porte
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { jeterLeD100 } from './battleRng.testkit';

const shooter = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'A',
    name: 'Tireur',
    camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 55, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(0),
    conditions: [],
    weapons: [{ name: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [],
    talents: [],
    movement: 4,
    pos: { x: 0, y: 0 },
    ...over,
  })) as unknown as Combatant;

const target = (over: Partial<Combatant> = {}): Combatant =>
  ({ ...shooter({ id: 'B', label: 'Cible', camp: 'ennemis', weapons: [], pos: { x: 5, y: 0 } }), ...over }) as Combatant;

function scene(w: number, tiles?: Record<string, string>): Scene {
  const grid = new Array(w).fill('herbe');
  if (tiles) for (const [k, v] of Object.entries(tiles)) grid[Number(k.split(',')[0])] = v;
  return { id: 's', name: 's', dimensions: { w, h: 1 }, ambiance: 'jour', layers: [{ z: 0, tiles: grid }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene;
}

const mkGet = (sc: Scene, combatants: Combatant[]): (() => JeuDuNoyau) =>
  (() => ({ scene: sc, battle: { combatants }, facing: {}, net: initialNet(), suspendedCascades: [], ecrireAuJournal: () => {}, catalogue: catalogueDuProcessus() })) as unknown as () => JeuDuNoyau;

/** TOUT ce que la ligne du jet NOMME : les chips (modificateurs du jeteur) ET la composition de sa
 *  Difficulté (les circonstances de la table, `LDB 14 l.89-94`, que porte le palier — #1153). Un test
 *  qui ne lirait que `mods` ne verrait pas une circonstance portée par la Difficulté. */
const nomme = (d: RollBreakdown): ModLine[] => [...(d.mods ?? []), ...(d.difficultyParts ?? [])];
const TIR_EN_BOUGEANT = refDeRegle('tir-en-mouvement');

describe('resolveAttack — gate Ligne de Vue + Couvert (LDB 13 l.114 / 14)', () => {
  it('mur intercalé à distance de la cible → pas de Ligne de Vue → null (pas de tir)', () => {
    seedBattleRng(1);
    const s = scene(7, { '3,0': 'mur' });
    const a = shooter();
    const b = target({ pos: { x: 6, y: 0 } });
    expect(resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100)).toBeNull();
  });

  it('ligne dégagée → tir résolu (résultat non nul)', () => {
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter();
    const b = target({ pos: { x: 6, y: 0 } });
    expect(resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100)).not.toBeNull();
  });

  it('sous-bois sur la ligne → ligne « Couvert » dans le détail du jet', () => {
    seedBattleRng(1);
    const s = scene(7, { '3,0': 'bois' });
    const a = shooter();
    const b = target({ pos: { x: 6, y: 0 } });
    const r = resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100);
    expect(ligneDe(nomme(r!.res.attackerDetail!), refDeRegle('cible-sous-couverture'))).toBeDefined();
  });

  it('tir en bougeant (Mouvement dépensé ce tour) → -10 (LDB 14 l.70)', () => {
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter();
    const b = target({ pos: { x: 6, y: 0 } });
    const get = (() => ({ scene: s, battle: { combatants: [a, b], movementUsed: 99 }, facing: {}, net: initialNet(), suspendedCascades: [], ecrireAuJournal: () => {}, catalogue: catalogueDuProcessus() })) as unknown as () => JeuDuNoyau;
    const r = resolveAttack(get, a, b, firedWeapon(findTrappingById, get().scene, a, b, undefined, get().battle?.combatants), jeterLeD100);
    expect(ligneDe(nomme(r!.res.attackerDetail!), TIR_EN_BOUGEANT)?.value).toBe(-10);
  });

  it('héros qui garde sa mobilité (n’a pas tiré « immobile ») → -10 même sans avoir encore bougé', () => {
    // Mouvement décomposable : on peut bouger APRÈS le tir → un tir mobile coûte -10 par défaut (LDB 14 l.70).
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter();
    const b = target({ pos: { x: 6, y: 0 } });
    const r = resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100); // pas d'immobilisation → tir mobile
    expect(ligneDe(nomme(r!.res.attackerDetail!), TIR_EN_BOUGEANT)?.value).toBe(-10);
  });

  it('héros qui tire IMMOBILE (tirImmobile) → pas de pénalité « Tir en bougeant »', () => {
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter();
    const b = target({ pos: { x: 6, y: 0 } });
    const r = resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100, undefined, undefined, undefined, true); // tirImmobile = true
    expect(ligneDe(nomme(r!.res.attackerDetail!), TIR_EN_BOUGEANT)).toBeUndefined();
  });

  it('héros qui NE PEUT PAS bouger (Empêtré, Mouvement 0) → pas de -10 même sans s’immobiliser', () => {
    // S'il ne peut pas se déplacer (effectiveMovement 0), il tire forcément immobile → pas de pénalité.
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter({ conditions: [{ id: 'empetre', value: 1 }] });
    const b = target({ pos: { x: 6, y: 0 } });
    const r = resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100); // pas de tirImmobile, mais Mouvement nul
    expect(ligneDe(nomme(r!.res.attackerDetail!), TIR_EN_BOUGEANT)).toBeUndefined();
  });
});

describe('resolveAttack — Allonge en mêlée (RAW-3, LDB 62 l.161/162)', () => {
  const lance = { name: 'Pique', type: 'melee', damage: { plusBF: true, flat: 2 }, reach: 'Très longue', qualities: [] };
  const dague = { name: 'Dague', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, reach: 'Très courte', qualities: [] };

  it('arme « Très longue » engage et touche à 2 cases', () => {
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter({ weapons: [lance] as never, pos: { x: 0, y: 0 } });
    const b = target({ pos: { x: 2, y: 0 } });
    expect(resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100)).not.toBeNull(); // 2 cases ≤ Allonge 2
  });

  it('arme de contact (Très courte) ne touche PAS à 2 cases', () => {
    seedBattleRng(1);
    const s = scene(7);
    const a = shooter({ weapons: [dague] as never, pos: { x: 0, y: 0 } });
    const b = target({ pos: { x: 2, y: 0 } });
    expect(resolveAttack(mkGet(s, [a, b]), a, b, firedWeapon(findTrappingById, s, a, b, undefined, [a, b]), jeterLeD100)).toBeNull(); // hors de portée de mêlée
  });
});
