/**
 * Les distances de déplacement du livre sont en MÈTRES (LDB 15 l.12, l.18-31, l.37, l.41, l.76) : à l'échelle de la scène
 * (`metresPerTile`), jamais à 2 m par case en dur (#4127).
 */
import { deAuDR } from './cascade.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { attackPlan } from './combat/resolution';
import { budgetDeCharge, computeChargeReach, computeMoveReach, computeRunReach } from './combat/deplacement';
import { completeFlee } from './combat/finDeCombat';
import { mountMovement } from './mount';
import { createHero } from '../engine/character';
import { effectiveMovement } from '../engine/encumbrance';
import { porteesDuSaut } from '../engine/movement';
import { setEngaged } from '../engine/engagement';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

/** Le héros `H` (humain, M 4) seul à son tour en (10,10) sur la scène de test à `mpt` m par case, l'ennemi `E` loin. */
function auTour(mpt: number, vol?: number): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  hero.characteristics.agilite = 70;
  if (vol != null) hero.traits = [...(hero.traits ?? []), { id: 'vol', value: vol } as never];
  banc.setState({ party: [hero] });
  g().lancerLaScene({ ...testScene(), metresPerTile: mpt });
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  H.pos = { x: 10, y: 10 };
  H.engagedWith = [];
  const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
  for (const e of ennemis) e.pos = { x: 28, y: 1 };
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), acted: false, movementUsed: 0, action: null, preview: null }, pendingCascade: null });
  expect(effectiveMovement(H), 'témoin : M 4').toBe(4);
  return { H, E: ennemis[0] };
}

const portee = (zone: Map<string, number>) => Math.max(0, ...zone.values());
/** La Course vers (12,10) ouverte, son jet posé au d100 qui donne `dr` DR, puis validée. */
function courirAuDR(dr: number): void {
  g().ouvrirLaCourse({ x: 12, y: 10 });
  const st = g().pendingCascade!.participants.find((e) => e.kind === 'course')!;
  g().jetLancer('cascade', st.id);
  g().jetImposerLeResultat('cascade', deAuDR(st, dr), st.id);
  expect(g().pendingCascade!.participants.find((e) => e.id === st.id)!.result!.sl, `précondition : DR ${dr}`).toBe(dr);
  g().jetValider('cascade');
}

describe('à 10 m par case, chaque distance de déplacement se compte en mètres', () => {
  it('Marche : 8 m → une case (plancher maison), le Vol 25 m → deux', () => {
    const { H } = auTour(10);
    expect(mountMovement(g().battle!, H, 10)).toBe(1);
    expect(portee(computeMoveReach(g))).toBe(1);
    const volant = auTour(10, 25).H;
    expect(mountMovement(g().battle!, volant, 10)).toBe(2);
  });

  it('Course jouée : 8 m de Marche + 16 m de Course + DR, d’un seul arrondi', () => {
    auTour(10);
    expect(portee(computeRunReach(g)), 'zone nominale : 24 m').toBe(2);
    courirAuDR(6);
    expect(g().battle!.runBudget, '8 + 16 + 6 = 30 m').toBe(3);
  });

  it('Course jouée à DR 4 : 8 + 16 + 4 = 28 m, deux cases (deux arrondis en donneraient trois)', () => {
    auTour(10);
    courirAuDR(4);
    expect(g().battle!.runBudget).toBe(2);
  });

  it('Charge : portée 16 m (une case), Avantage dès 4 m (une case), au-delà hors de portée', () => {
    const { H, E } = auTour(10);
    expect(budgetDeCharge(g().battle!, H, null, 10)).toBe(1);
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
    expect(porteesDuSaut(4, 10, g().catalogue)).toEqual({ libre: 0, reussi: 0, max: 0 });
  });
});

describe('à 2 m par case, les budgets restent ceux de la grille du livre', () => {
  it('Marche M cases, Charge 2M, Fuite 2M, saut libre 0 et tenté 1', () => {
    const { H, E } = auTour(2);
    expect(mountMovement(g().battle!, H, 2)).toBe(4);
    expect(budgetDeCharge(g().battle!, H, null, 2)).toBe(8);
    expect(porteesDuSaut(4, 2, g().catalogue)).toEqual({ libre: 0, reussi: 0, max: 1 });
    E.pos = { x: 9, y: 10 };
    setEngaged(H, E);
    completeFlee(g, banc.setState, H.id, E.id, 0);
    expect(portee(g().battle!.reachable)).toBe(8);
  });
});
