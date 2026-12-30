import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { seedBattleRng } from './battleRng';
import type { Combatant, Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// LDB 14 l.142-149 ; #4330

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'h1', name: 'Lanceur', camp: 'groupe', characteristics: CHARS,
    wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    engagedWith: [], pos: { x: 2, y: 2 }, size: 'moyenne', weapons: [], items: [], fate: 0,
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as unknown as Combatant);

const enemy = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'e1', name: 'Cible', camp: 'ennemis', characteristics: CHARS,
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    engagedWith: [], pos: { x: 8, y: 2 }, size: 'moyenne',
    weapons: [{ label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as Weapon], items: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as unknown as Combatant);

const arme = (id: string): Weapon => weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
const thrown = arme('hache-de-lancer');
const bow = arme('arc');

const missRes = (): AttackResult => ({
  hit: false, attackerRoll: 88, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST,
});

function setBattle(combatants: Combatant[]) {
  const battle: BattleState = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 12 * 60, pendingCascade: null, pendingFateSave: null });
}

describe('Dispersion — câblage d’un raté de Lancer (LDB 14 l.142-149)', () => {
  beforeEach(() => { seedBattleRng(20260627); });

  it('tir de LANCER raté → ses deux dés de Dispersion, direction puis distance', () => {
    setBattle([hero({ weapons: [thrown] }), enemy({})]);
    applyAttackResult(banc.getState, banc.setState, banc.getState().battle!.combatants[0], banc.getState().battle!.combatants[1], thrown, missRes(), { suite: { passe: PASSE } });
    expect(draineEtapes(banc.getState, 20, poseSurDeNonTombe(4)).map((e) => e.kind)).toEqual(['dispersionDe', 'dispersionDe']);
  });

  it('tir d’ARC raté → AUCUNE Dispersion (Groupe Arc, pas une arme lancée)', () => {
    setBattle([hero({ weapons: [bow] }), enemy({})]);
    applyAttackResult(banc.getState, banc.setState, banc.getState().battle!.combatants[0], banc.getState().battle!.combatants[1], bow, missRes(), { suite: { passe: PASSE } });
    expect(draineEtapes(banc.getState, 20, poseSurDeNonTombe(4)).map((e) => e.kind)).toEqual([]);
  });
});
