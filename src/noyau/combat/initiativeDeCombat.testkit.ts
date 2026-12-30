/** Une phase d'Initiative ouverte à la main, ses dés posés dans l'ordre où elle les tire. */
import type { Banc } from '../banc.testkit';
import { poserBattleRng } from '../battleRng';
import type { BattleState } from '../etatDeBataille';
import { deDeLaPartie } from '../../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { elanFixe } from '../../engine/elan.testkit';
import type { Combatant } from '../../engine/types';
import { ouvrirLaPhaseDInitiative } from './initiativeDeCombat';
import { makeRNG } from '../../engine/dice';
import { accueillirLesRenforts } from './entreeEnLice';
import { prendrePart } from '../summonFlow';
import { dispatchCascadeDone } from './clotureDeLaCascade';
import { cascadeDeTest } from '../cascade.testkit';
import { emptyScene } from '../monde/sceneNeuve';

/** Un ennemi sans siège d'Initiative `initiative` (Agilité 30). */
export const pnj = (id: string, initiative: number, over: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, camp: 'ennemis', characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: [], engagedWith: [],
  pos: { x: 1, y: 1 }, size: 'moyenne', weapons: [], items: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  ...over,
}) as unknown as Combatant;

/** Le combat de `combatants`, ses héros au groupe, posé sans ordre, comme l'ouverture le pose, puis sa phase d'Initiative
 *  ouverte sous les dés `faces`, puis l'ouverture du combat si rien ne l'a prise ; rend si elle a pris la main, et le compte
 *  des d100 tirés. */
export function ouvrirLaPhaseDe({ getState, setState }: Banc, combatants: Combatant[], faces: readonly number[]): { prise: boolean; d100: () => number } {
  const battle = {
    combatants, order: [], baseOrder: [], turn: -1, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  setState({ battle, mode: 'battle', scene: emptyScene('scene-test', 20, 15, getState().catalogue), party: combatants.filter((c) => c.camp === 'groupe'), pendingCascade: null });
  const ensuite = makeRNG(1);
  let rang = 0;
  let d100 = 0;
  poserBattleRng(deDeLaPartie({ int: (min, max) => { if (max === 100) d100 += 1; return rang < faces.length ? faces[rang++]! : ensuite.int(min, max); } }));
  const tires = () => d100;
  const suite = { ouvertureDuCombat: {} };
  if (ouvrirLaPhaseDInitiative(getState, setState, combatants, suite)) return { prise: true, d100: tires };
  dispatchCascadeDone(getState, setState, { ...cascadeDeTest([]), ...suite });
  return { prise: false, d100: tires };
}

/** Les renforts `corps` entrent au combat que `ouvrirLaPhaseDe` a posé, ses dés en suite. */
export function faireEntrer({ getState, setState }: Banc, corps: Combatant[]): void {
  prendrePart(getState().battle!, corps);
  accueillirLesRenforts(getState, setState, corps.map((c) => c.id));
}
