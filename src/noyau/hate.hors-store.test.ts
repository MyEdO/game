/**
 * Hâte (`poudre-d-escampette`), LRCC 23 l.467 : le Mouvement monte du Bonus de Force Mentale, plus un
 * point par +2 DR alloués à l'option du Sort (LDB 47 l.17). Lancé du catalogue par `applyCast`, l'appel de la confirmation d'incantation.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyCast } from './combat/resolutionDuSort';
import { seedBattleRng } from './battleRng';
import type { CastResult } from '../engine/magic';
import { findSpellById } from '../data';
import { effectiveMovement } from '../engine/encumbrance';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

/** Force Mentale 35 : BFM 3. Mouvement 4. */
const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 };

const lanceur = (): Combatant =>
  (blessuresSurLeProfil({
    id: 'mage', label: 'mage', camp: 'ennemis', characteristics: { ...CHARS },
    wounds: blessuresDeBase(40), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, resolve: 3, engagedWith: [], size: 'moyenne', activeEffects: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  }) as unknown as Combatant);

let banc: Banc;

beforeEach(() => {
  banc = ouvrirLeBanc();
  seedBattleRng(1);
  const mage = lanceur();
  const battle = {
    combatants: [mage], order: [mage.id], baseOrder: [mage.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
});

function mouvementApresHate(sl: number, drDOption: number): number {
  const mage = banc.getState().battle!.combatants[0];
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(sl), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, mage, [mage], findSpellById('poudre-d-escampette')!, res, false, undefined, { drDOption });
  return effectiveMovement(banc.getState().battle!.combatants[0]);
}

describe('Hâte — Mouvement + BFM, +1 par +2 DR (LRCC 23 l.467)', () => {
  it.each([[4, 0, 7], [8, 0, 7], [8, 2, 8], [8, 4, 9]])('DR %i contre NI 4, %i DR alloués : Mouvement %i', (sl, drDOption, attendu) => {
    expect(mouvementApresHate(sl, drDOption)).toBe(attendu);
  });
});
