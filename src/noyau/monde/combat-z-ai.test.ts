import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput } from './ai/contrat';
import type { Combatant } from '../../engine/types';
import { chebyshev } from '../../engine/grid';
import { heightAt, type Scene } from './scene';
import type { Terrain } from '../../data/schemas/defs-scenes/scene';
import { aiApproachPlan } from '../combat/deplacement';
import { tileKey, type Pt } from './path';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { emptyScene } from './sceneNeuve';

/**
 * IA de mêlée z-aware (relief unifié) : un ennemi au SOL (h = 0 m) ne « frappe » PAS un héros perché
 * en hauteur (h = 4 m) même 2D-adjacent — la séparation VERTICALE (`verticalTiles` = Δhauteur ÷ mpt)
 * plie la distance de combat au-delà de l'Allonge. Il s'approche (cherche un chemin) au lieu de
 * mouliner dans le vide. Coplanaire (même hauteur) → il frappe normalement.
 */
const scene = () =>
  ({ id: 's', label: '', dimensions: { w: 30, h: 21 }, layers: [{ z: 0, tiles: Array(630).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], flags: {} } as never);

const C = (camp: 'groupe' | 'ennemis', id: string, pos: { x: number; y: number; z?: number; h?: number }): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, camp, pos, movement: 4,
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] }],
    conditions: [], skills: [], talents: [], wounds: blessuresDeBase(10), advantage: elanFixe(0), engagedWith: [], psychState: [],
  })) as unknown as Combatant;

function actionFor(heroH?: number) {
  const enemy = C('ennemis', 'e', { x: 2, y: 10 }); // sol (h = 0)
  const hero = C('groupe', 'h', { x: 3, y: 10, ...(heroH ? { h: heroH } : {}) }); // 2D-adjacent
  const input: EnemyTurnInput = { enemy, heroes: [hero], scene: scene(), env: { blocked: new Set(['3,10']) }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] };
  return chooseEnemyAction(input);
}

describe('chooseEnemyAction — mêlée bornée par la séparation verticale MÉTRIQUE', () => {
  it('héros perché à 4 m, 2D-adjacent : l’ennemi au sol NE frappe PAS (approche)', () => {
    const action = actionFor(4); // verticalTiles(0,4,2)=2 → distance de combat 2 > Allonge 1
    expect(action.kind).not.toBe('melee');
  });

  it('contrôle : MÊME héros coplanaire (0 m) 2D-adjacent → l’ennemi frappe (melee)', () => {
    const action = actionFor(); // même hauteur : distance 1 ≤ Allonge 1
    expect(action.kind).toBe('melee');
  });
});

/** Rez herbe à 0 m sous un plancher d'étage (z1) à 4 m couvrant toute la carte : aucun lien de relief
 *  entre les deux (falaise), chaque étage est un plan de mêlée à part. */
function etage(): Scene {
  const s = emptyScene('scene-test', 10, 4);
  s.layers.push({ z: 1, tiles: new Array(40).fill('plancher') as Terrain[], height: new Array(40).fill(4) as number[] });
  return s;
}

function approche(z: 0 | 1) {
  const h = z ? { z, h: 4 } : {};
  const enemy = C('ennemis', 'e', { x: 1, y: 1, ...h });
  const hero = C('groupe', 'h', { x: 5, y: 1, ...h });
  const input: EnemyTurnInput = { enemy, heroes: [hero], scene: etage(), env: { blocked: new Set([tileKey(5, 1, z)]) }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] };
  return { hero, action: chooseEnemyAction(input) };
}

describe('chooseEnemyAction — l’approche garde l’étage de la case atteinte (#2139)', () => {
  it('à l’étage : l’ennemi s’approche au contact du héros SUR le plancher z1', () => {
    const { hero, action } = approche(1);
    expect(action.kind).toBe('deplacement');
    const to = (action as { to: Pt }).to;
    expect(to.z).toBe(1);
    expect(chebyshev(to, hero.pos!)).toBe(1);
  });

  it('opposé, au rez : la même approche rend une case au sol, sans z', () => {
    const { hero, action } = approche(0);
    expect(action.kind).toBe('deplacement');
    const to = (action as { to: Pt }).to;
    expect('z' in to).toBe(false);
    expect(chebyshev(to, hero.pos!)).toBe(1);
  });
});

/** Sol herbe 12×5 à 0 m ; ESTRADE à 4 m sur x 5..7, gagnée par une rampe de marches de 1 m en y=2
 *  (x 2..4 : 1, 2, 3 m). `plat` : la même carte sans relief. */
function estrade(plat: boolean): Scene {
  const s = emptyScene('scene-test', 12, 5);
  const hauteurs = new Array(60).fill(0) as number[];
  if (!plat) {
    for (let y = 0; y < 5; y++) for (const x of [5, 6, 7]) hauteurs[y * 12 + x] = 4;
    [1, 2, 3].forEach((m, i) => { hauteurs[2 * 12 + 2 + i] = m; });
  }
  s.layers[0].height = hauteurs;
  return s;
}

/** Les zones du joueur à M 4 et 2 m par case (`budgetDeCharge`, `budgetDeCourse`) : Charge 16 m, Course nominale 8 + 16 m. */
const BUDGETS_M4 = { charge: 8, course: 12 };

function cibleChoisie(plat: boolean) {
  const sur = plat ? {} : { h: 4 };
  const enemy = C('ennemis', 'e', { x: 1, y: 2 });
  const haut = C('groupe', 'haut', { x: 6, y: 2, ...sur });
  poserLesBlessures(haut, { ...haut.wounds, current: 1 });
  const bas = C('groupe', 'bas', { x: 1, y: 4 });
  const input: EnemyTurnInput = { enemy, heroes: [haut, bas], scene: estrade(plat), env: { blocked: new Set(['6,2', '1,4']) }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] };
  const action = chooseEnemyAction(input);
  return { input, haut, action, ...aiApproachPlan(input, action, BUDGETS_M4, () => BUDGETS_M4.charge, () => 0) };
}

describe('chooseEnemyAction — une case candidate se juge à SA hauteur (#2139)', () => {
  it('ennemi au sol : le héros sur l’estrade, joignable par la rampe, est frappable ce tour depuis le haut de la rampe', () => {
    const { input, haut, action, plan, allure } = cibleChoisie(false);
    expect(action).toMatchObject({ kind: 'deplacement', thenTargetId: 'haut' });
    const to = (action as { to: Pt }).to;
    expect(heightAt(input.scene, to.x, to.y, 0)).toBe(4);
    expect(chebyshev(to, haut.pos!)).toBe(1);
    // La Marche l'amène au contact sur l'estrade : ni Charge ni Course (LDB 15 l.35-41).
    expect(plan).toBe(action);
    expect(allure).toBe('marche');
  });

  it('opposé, sans relief : même choix sur la carte plate', () => {
    const { haut, action, plan, allure } = cibleChoisie(true);
    expect(action).toMatchObject({ kind: 'deplacement', thenTargetId: 'haut' });
    expect(chebyshev((action as { to: Pt }).to, haut.pos!)).toBe(1);
    expect(plan).toBe(action);
    expect(allure).toBe('marche');
  });
});

function chargeVersEstrade(plat: boolean) {
  const enemy = C('ennemis', 'e', { x: 0, y: 0 });
  const haut = C('groupe', 'haut', { x: 6, y: 2, ...(plat ? {} : { h: 4 }) });
  const input: EnemyTurnInput = { enemy, heroes: [haut], scene: estrade(plat), env: { blocked: new Set(['6,2']) }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] };
  return { input, haut, ...aiApproachPlan(input, chooseEnemyAction(input), BUDGETS_M4, () => BUDGETS_M4.charge, () => 0) };
}

describe('aiApproachPlan — l’arrivée d’une Charge se mesure à la hauteur de SA case (#2139)', () => {
  it('héros sur l’estrade hors de portée de Marche : CHARGE au contact sur l’estrade, sans Course', () => {
    const { input, haut, plan, allure } = chargeVersEstrade(false);
    expect(allure).toBe('charge');
    const to = (plan as { to: Pt }).to;
    expect(plan.kind).toBe('deplacement');
    expect(heightAt(input.scene, to.x, to.y, 0)).toBe(4);
    expect(chebyshev(to, haut.pos!)).toBe(1);
  });

  it('opposé, sans relief : la même Charge, au contact', () => {
    const { haut, plan, allure } = chargeVersEstrade(true);
    expect(allure).toBe('charge');
    expect(plan.kind).toBe('deplacement');
    expect(chebyshev((plan as { to: Pt }).to, haut.pos!)).toBe(1);
  });
});
