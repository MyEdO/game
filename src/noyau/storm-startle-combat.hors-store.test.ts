import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { startleOnStormAtCombatStart } from './combat/meteo';
import { stacks } from '../engine/pionsDEtat';
import { hasCondition } from '../engine/conditions';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #341 — Éclairs de la pluie diluvienne (EDOC 052 l.33). À l'OUVERTURE d'un combat pendant un jour de
 * voyage sous pluie diluvienne (`weather.json` `lightningNervous`), chaque monture au Trait Nerveux est
 * effrayée UNE fois — +3 Brisé. La cause est un BRUIT FORT (tonnerre → `startleCause:'noise'`), donc une
 * monture Dressée (Guerre) est exemptée par la donnée du Trait Nerveux (aucune branche par-nom).
 */
const mkMount = (id: string, traits: { id: string }[]): Combatant => combattantDeTest({
  id, label: id, camp: 'ennemis', characteristics: { 'capacite-de-combat': 30, endurance: 40 }, skills: [], talents: [],
  traits, conditions: [], activeEffects: [], liveTraits: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), pos: { x: 0, y: 0 },
});

function setup(weatherId: string, combatants: Combatant[]) {
  const battle: BattleState = {
    combatants, order: combatants.map((c) => c.id), turn: -1, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as BattleState;
  banc.setState({
    // Halte de nuit : le jour clos est le dernier de `plan.log` (`ouvrirLeRepos`), sans `plan.recap`.
    battle, travelPlan: { interrupted: false, log: [{ weather: { id: weatherId } }] } as never,
  });
}

describe('#341 — startle des montures Nerveuses à l’ouverture de combat sous pluie diluvienne', () => {
  it('pluie diluvienne : une monture Nerveuse (non Dressée) gagne +3 Brisé', () => {
    const m = mkMount('m1', [{ id: 'nerveux' }]);
    setup('pluie-diluvienne', [m]);
    startleOnStormAtCombatStart(banc.getState, banc.setState);
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'm1')!;
    expect(stacks(after, COND.brise)).toBe(3);
  });

  it('pluie diluvienne : une monture Nerveuse Dressée (Guerre) est exemptée (bruit fort)', () => {
    const m = mkMount('m2', [{ id: 'nerveux' }, { id: 'dresse-guerre' }]);
    setup('pluie-diluvienne', [m]);
    startleOnStormAtCombatStart(banc.getState, banc.setState);
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'm2')!;
    expect(hasCondition(after, COND.brise)).toBe(false);
  });

  it('pluie SIMPLE : aucun effarouchement (météo sans lightningNervous)', () => {
    const m = mkMount('m3', [{ id: 'nerveux' }]);
    setup('pluie', [m]);
    startleOnStormAtCombatStart(banc.getState, banc.setState);
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'm3')!;
    expect(hasCondition(after, COND.brise)).toBe(false);
  });
});
