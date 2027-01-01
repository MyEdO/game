import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { stacks } from '../engine/pionsDEtat';
import { seedBattleRng } from './battleRng';
import { armeDePosteDeTest, armeDeTest } from '../engine/objetsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); seedBattleRng(20261116); });

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARMURE = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

const combattant = (id: string, camp: 'groupe' | 'ennemis', x: number, traits: { id: string }[] = []): Combatant => (blessuresSurLeProfil({
  id, name: id, camp, characteristics: CHARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], traits,
  movement: 4, skills: [], talents: [], engagedWith: [], pos: { x, y: 7 }, size: 'moyenne', weapons: [], items: [], armour: ARMURE,
}) as unknown as Combatant);

const RATE: AttackResult = { hit: false, attackerRoll: 72, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST };

/** Un tir raté de l’arme sur la cible, une créature Nerveuse présente au combat : ses États Brisé. */
function brisesApresLeTir(arme: Weapon): number {
  const cs = [combattant('h1', 'groupe', 2), combattant('e1', 'ennemis', 20), combattant('n1', 'ennemis', 12, [{ id: 'nerveux' }])];
  const battle = {
    combatants: cs, order: cs.map((c) => c.id), baseOrder: cs.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: { ...emptyScene('scene-test'), metresPerTile: 1 }, gameTime: 12 * 60, pendingCascade: null, pendingFateSave: null });
  const [a, e] = banc.getState().battle!.combatants;
  applyAttackResult(banc.getState, banc.setState, a, e, arme, RATE, { suite: { passe: PASSE } });
  draineCascade(banc.getState, 20, () => 4);
  return stacks(banc.getState().battle!.combatants.find((c) => c.id === 'n1')!, COND.brise);
}

/** Nerveux, bruits forts (LDB 85 l.249) : le tir d'une arme à poudre (`armeAPoudre`, LDB 14 l.34 ; #4345). */
describe('Nerveux effrayé par le tir d’une arme à poudre (LDB 85 l.249 ; #4345)', () => {
  it.each([
    ['canon-petit', armeDePosteDeTest],
    ['pistolet', armeDeTest],
    ['batterie-tonnerre-de-feu-ade2', armeDePosteDeTest],
  ] as const)('%s : +3 Brisé', (id, arme) => {
    expect(brisesApresLeTir(arme(id))).toBe(3);
  });
  it.each([
    ['mangonneau-ade2', armeDePosteDeTest],
    ['arc-long', armeDeTest],
    ['canon-a-flammes-nain-ade2', armeDePosteDeTest],
  ] as const)('%s : aucun Brisé', (id, arme) => {
    expect(brisesApresLeTir(arme(id))).toBe(0);
  });
});
