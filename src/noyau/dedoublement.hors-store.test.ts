/** Le démon qui se divise en deux horreurs bleues. EDO 82 l.67 ; NDS 07 l.28 */
import { beforeEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { draineCascade } from './cascade.testkit';
import { poser } from './combatDeTest.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { applyAttackResult } from './combat/toucheDuCoup';
import { PASSE } from './laissezPasser.testkit';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import type { AttackResult } from '../engine/modeDeCombat';

const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [] } as unknown as Weapon;
let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const bleues = () => g().battle!.combatants.filter((c) => c.id.startsWith('summon-'));

/** Un coup qui retire `blessures` à l'horreur rose, `critique` ou non, joué jusqu'à la main rendue. */
function frapper(blessures: number, critique: boolean): void {
  const res = {
    hit: true, attackerRoll: critique ? 44 : 41, netSL: 2, location: 'corps', damage: blessures, woundsLost: blessures,
    critical: critique, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
  } as AttackResult;
  applyAttackResult(g, banc.setState, lu('heros'), lu('rose'), hache, res, { suite: { passe: PASSE } });
  draineCascade(g);
  checkBattleOver(g, banc.setState);
}

describe('Dédoublement (EDO 82 l.67)', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueAvec({}, { regles: { ...SANS_DEROUTE, 'combat-mort-subite': 'off' } }), cadence: 'manuel', desFixes: true });
    const heros = combattantDeTest({ id: 'heros', label: 'heros', camp: 'groupe', pos: { x: 5, y: 5 }, fate: 0, wounds: blessuresDeBase(20) });
    poser(banc, [heros, { ...spawnEnemy({ ref: 'horreur-rose' }, 'rose', { x: 6, y: 5 }, sourceDeLaGraine), id: 'rose' }], 'heros');
  });

  it.each<[string, number, boolean, boolean]>([
    ['un coup sans Critique ni mise à zéro la laisse entière', 3, false, false],
    ['une Blessure Critique la divise', 3, true, true],
    ['la perte de toutes ses Blessures la divise', 99, false, true],
    ['un Critique qui prend toutes ses Blessures ne la divise qu’une fois', 99, true, true],
  ])('%s', (_cas, blessures, critique, divisee) => {
    frapper(blessures, critique);
    expect([!!lu('rose').dead, bleues().length]).toEqual([divisee, divisee ? 2 : 0]);
    expect(g().battle!.over).toBeNull();
    for (const b of bleues()) expect([b.camp, b.aiControlled, b.wounds.current, b.wounds.current > 0]).toEqual(['ennemis', true, b.wounds.max, true]);
  });
});
