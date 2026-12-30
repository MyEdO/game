/** MDG 16 l.19 ; #497 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant } from '../engine/types';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { suffocationTick } from '../engine/suffocation';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Doc', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], traits: [], groups: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

const outreAEau = () => objetDeTest('outre-a-eau', { uid: 'outre1' });

function marine(p: Partial<Combatant>): Combatant {
  return hero(blessuresSurLeProfil({
    camp: 'groupe', traits: [{ id: 'creature-marine' }], offTerrain: true, wounds: blessuresDeBase(12, 5), ...p,
  }) as unknown as Partial<Combatant>);
}

function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle',
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    } as any,
  });
}

const aspergerDEau = (targetId?: string): void => banc.getState().aspergerDEau(targetId);

describe('aspergerDEau — « Asperger d’eau » (MDG 16 l.19, #497)', () => {
  it('gate : sans contenant d’eau, aucun effet (Action non consommée)', () => {
    const aspergeur = hero({ id: 'a', pos: { x: 1, y: 1 } });
    const cible = marine({ id: 'm', pos: { x: 2, y: 1 } });
    setBattle([aspergeur, cible], 'a');
    aspergerDEau();
    expect(banc.getState().battle!.acted).toBe(false);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'm')!.wateredThisRound).toBeUndefined();
  });

  it('gate : aucune cible marine hors de l’eau adjacente → aucun effet', () => {
    const aspergeur = hero({ id: 'a', pos: { x: 1, y: 1 }, items: [outreAEau()] });
    const cible = marine({ id: 'm', pos: { x: 2, y: 1 }, offTerrain: false }); // déjà dans l'eau
    setBattle([aspergeur, cible], 'a');
    aspergerDEau();
    expect(banc.getState().battle!.acted).toBe(false);
  });

  it('commit : pose wateredThisRound sur la cible adjacente, consomme l’Action, aucun jet', () => {
    const aspergeur = hero({ id: 'a', pos: { x: 1, y: 1 }, items: [outreAEau()] });
    const cible = marine({ id: 'm', pos: { x: 2, y: 1 } });
    setBattle([aspergeur, cible], 'a');
    aspergerDEau('m');
    const battle = banc.getState().battle!;
    expect(battle.combatants.find((c) => c.id === 'm')!.wateredThisRound).toBe(true);
    expect(battle.acted).toBe(true);
    expect(battle.action).toBeNull();
  });

  it('suffocationTick : le Round aspergé n’inflige aucune Blessure, puis le flag est consommé (Round suivant → suffoque de nouveau)', () => {
    const aspergeur = hero({ id: 'a', pos: { x: 1, y: 1 }, items: [outreAEau()] });
    const cible = marine({ id: 'm', pos: { x: 2, y: 1 } });
    setBattle([aspergeur, cible], 'a');
    aspergerDEau('m');
    const m = banc.getState().battle!.combatants.find((c) => c.id === 'm')!;
    const before = m.wounds.current;
    suffocationTick(m);
    expect(m.wounds.current).toBe(before); // aspergée ce Round : aucune perte
    expect(m.wateredThisRound).toBeUndefined(); // consommée
    suffocationTick(m); // pas reposée → suffoque
    expect(m.wounds.current).toBe(before - 1);
  });

  it('déjà agi ce Round (battle.acted) : refuse', () => {
    const aspergeur = hero({ id: 'a', pos: { x: 1, y: 1 }, items: [outreAEau()] });
    const cible = marine({ id: 'm', pos: { x: 2, y: 1 } });
    setBattle([aspergeur, cible], 'a');
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    aspergerDEau('m');
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'm')!.wateredThisRound).toBeUndefined();
  });
});
