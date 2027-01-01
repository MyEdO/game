/**
 * LE COMBAT DES CIBLES OFFERTES (`validTargets`) : deux héros déclarés (`combattantDeTest`) et un ennemi adjacent au premier, sur une arène au sol de départ.
 */
import type { Get } from './flowTypes';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { spawnEnemy } from './monde/spawn';
import type { EtatDeJeu } from './etat';
import { inBattleId } from './monde/combatants';
import type { OptionsDuClic } from './targetingModes';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';

/** Arène minimale au sol de départ (les cibles offertes dérivent de l'affordance d'attaque → besoin d'une scène). */
const arena = () => emptyScene('s', 16, 12);

/** Pose le combat par `set`, le tour au premier héros, `over` fusionné au `battle`. */
export function poserLeCombat(set: (patch: Partial<EtatDeJeu>) => void, over: Record<string, unknown> = {}) {
  const hero = combattantDeTest({ id: 'h1', label: 'Héros', camp: 'groupe', pos: { x: 6, y: 6 }, weapons: [unarmedWeapon()], skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 5 }] });
  const ally = combattantDeTest({ id: 'h2', label: 'Allié', camp: 'groupe', pos: { x: 5, y: 6 } });
  const enemy = spawnEnemy({ ref: 'humain' }, 'e1', { x: 7, y: 6 }, sourceDeLaGraine); // adjacent au héros
  const battle = {
    combatants: [hero, ally, enemy], order: ['h1', 'h2', 'e1'], baseOrder: ['h1', 'h2', 'e1'],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...over,
  } as never;
  set({ battle, scene: arena(), party: [hero, ally] });
  return { hero, ally, enemy };
}

/** Le clic du champ sur le combattant `id` : `cliquerLaCase` sur sa case, le combattant désigné, et `true` ; rien sans
 *  case au combat, `false`. Le verbe se lit dans l'état AU MOMENT du clic (chez l'invité coop, il porte l'enrobage
 *  d'intention, `reseau.ts`). */
export function cliquerSurLeCombattant(get: Get, id: string, opts?: OptionsDuClic): boolean {
  const pos = inBattleId(get().battle, id)?.pos;
  if (!pos) return false;
  get().cliquerLaCase({ ...pos }, id, opts);
  return true;
}
