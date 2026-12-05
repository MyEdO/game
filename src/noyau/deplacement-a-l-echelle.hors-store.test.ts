/**
 * Les distances de déplacement du livre sont en MÈTRES (LDB 15 l.12, l.18-31, l.37, l.41, l.76) : à l'échelle de la scène
 * (`metresPerTile`), jamais à 2 m par case en dur (#4127).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { attackPlan, budgetDeCharge, completeFlee, computeChargeReach, computeMoveReach, computeRunReach } from './combatFlow';
import { mountMovement } from './mount';
import { createHero } from '../engine/character';
import { effectiveMovement } from '../engine/encumbrance';
import { maxJumpTiles, freeJumpTiles } from '../engine/movement';
import { setEngaged } from '../engine/engagement';
import { testScene } from '../scenes/test-fixture';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

/** Le héros `H` (humain, M 4) seul à son tour en (10,10) sur la scène de test à `mpt` m par case, l'ennemi `E` loin. */
function auTour(mpt: number, vol?: number): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  if (vol != null) hero.traits = [...(hero.traits ?? []), { id: 'vol', value: vol } as never];
  banc.setState({ party: [hero] });
  g().lancerLaScene({ ...testScene(), metresPerTile: mpt });
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  H.pos = { x: 10, y: 10 };
  H.engagedWith = [];
  const ennemis = b.combatants.filter((c) => c.kind === 'ennemi');
  for (const e of ennemis) e.pos = { x: 28, y: 1 };
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), acted: false, movementUsed: 0, action: null, preview: null }, pendingRun: null });
  expect(effectiveMovement(H), 'témoin : M 4').toBe(4);
  return { H, E: ennemis[0] };
}

const portee = (zone: Map<string, number>) => Math.max(0, ...zone.values());

describe('à 10 m par case, chaque distance de déplacement se compte en mètres', () => {
  it('Marche : 8 m → une case (plancher maison), le Vol 25 m → deux', () => {
    const { H } = auTour(10);
    expect(mountMovement(g().battle!, H, 10)).toBe(1);
    expect(portee(computeMoveReach(g))).toBe(1);
    const volant = auTour(10, 25).H;
    expect(mountMovement(g().battle!, volant, 10)).toBe(2);
  });

  it('Course jouée : 8 m de Marche + 16 m de Course + DR, d’un seul arrondi', () => {
    const { H } = auTour(10);
    expect(portee(computeRunReach(g)), 'zone nominale : 24 m').toBe(2);
    banc.setState({ pendingRun: { combatantId: H.id, test: testDeRegle('course', 'courir'), dest: { x: 12, y: 10 }, result: { success: true, roll: 10, target: 60, dr: 6 } } });
    g().jetValider('course');
    expect(g().battle!.runBudget, '8 + 16 + 6 = 30 m').toBe(3);
  });

  it('Course jouée à DR 4 : 8 + 16 + 4 = 28 m, deux cases (deux arrondis en donneraient trois)', () => {
    const { H } = auTour(10);
    banc.setState({ pendingRun: { combatantId: H.id, test: testDeRegle('course', 'courir'), dest: { x: 12, y: 10 }, result: { success: true, roll: 10, target: 60, dr: 4 } } });
    g().jetValider('course');
    expect(g().battle!.runBudget).toBe(2);
  });

  it('Charge : portée 16 m (une case), Avantage dès 4 m (une case), au-delà hors de portée', () => {
    const { H, E } = auTour(10);
    expect(budgetDeCharge(g().battle!, H, 10)).toBe(1);
    expect(portee(computeChargeReach(g))).toBe(1);
    E.pos = { x: 12, y: 10 };
    expect(attackPlan(g, H, E)).toMatchObject({ kind: 'charge', adv: 1 });
    E.pos = { x: 13, y: 10 };
    expect(attackPlan(g, H, E).kind).toBe('bloque');
  });

  it('Fuite : la Course de 16 m, une case', () => {
    const { H, E } = auTour(10);
    E.pos = { x: 9, y: 10 };
    setEngaged(H, E);
    completeFlee(g, banc.setState, H.id, E.id, 0);
    expect(portee(g().battle!.reachable)).toBe(1);
  });

  it('Saut : aucun gouffre d’une case de 10 m n’est franchissable', () => {
    expect([freeJumpTiles(4, 10), maxJumpTiles(4, 10)]).toEqual([0, 0]);
  });
});

describe('à 2 m par case, les budgets restent ceux de la grille du livre', () => {
  it('Marche M cases, Charge 2M, Fuite 2M, saut libre 0 et tenté 1', () => {
    const { H, E } = auTour(2);
    expect(mountMovement(g().battle!, H, 2)).toBe(4);
    expect(budgetDeCharge(g().battle!, H, 2)).toBe(8);
    expect([freeJumpTiles(4, 2), maxJumpTiles(4, 2)]).toEqual([0, 1]);
    E.pos = { x: 9, y: 10 };
    setEngaged(H, E);
    completeFlee(g, banc.setState, H.id, E.id, 0);
    expect(portee(g().battle!.reachable)).toBe(8);
  });
});
