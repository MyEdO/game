/**
 * La bière de brassin bue : sa force donne la Difficulté du Test, ses Qualités jouent à la réussite, à l'échec et sur
 * l'ivresse. Sur la donnée réelle. LSS 42 l.50-73
 */
import { drunkCharPenalties } from '../engine/passifsDIvresse';
import { beforeEach, describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { porteurDIvresse } from '../engine/drunkenness';
import type { AttackResult } from '../engine/modeDeCombat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import type { BattleState } from './etatDeBataille';
import { PASSE } from './laissezPasser.testkit';
import { testAvec, testOuvert } from './testDeScene.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const BUE_A = 8 * 60;
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const buveur = (): Combatant => banc.getState().party[0];

/** Un héros au Bonus d'Endurance de 4, blessé, qui boit la bière de force `spec` aux Qualités `qualites`, son Test
 *  au DR `dr` : la Difficulté du Test, et les Blessures rendues ou perdues. */
function boire(spec: string, qualites: string[], dr: number): { difficulte: string | undefined; blessures: number } {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', fate: 0, pos: { x: 1, y: 0 }, wounds: { ...blessuresDeBase(30), current: 10 } });
  h.characteristics = { ...h.characteristics, endurance: 40 };
  const it = itemFromTrappingById('biere-de-brassin', idsDeTest)!;
  poserLInventaire(h, [{ ...it, uid: 'chope', spec, qualities: qualites.map((id) => ({ id })) as ItemInstance['qualities'] }]);
  banc.setState({ party: [h], gameTime: BUE_A, lastUpkeepDay: 0, journal: [] });
  const avant = buveur().wounds.current;
  banc.getState().utiliserLObjet('chope');
  const pt = testOuvert(banc.getState())!;
  banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: dr < 0 ? 99 : 10, success: verdictFixe(dr >= 0), sl: drFixe(dr) }) });
  banc.getState().jetValider('cascade');
  return { difficulte: pt.difficulty, blessures: buveur().wounds.current - avant };
}

describe('la bière de brassin (LSS 42 l.50-73)', () => {
  it.each(['intermediaire', 'difficile'])('sa force %s est la Difficulté du Test', (force) => {
    expect(boire(force, [], 0).difficulte).toBe(force);
  });

  it('Réparatrice : au Test réussi, le double du Bonus d’Endurance en Blessures ; raté, rien', () => {
    expect(boire('intermediaire', ['brassee-reparatrice'], 1).blessures).toBe(8);
    expect(boire('intermediaire', ['brassee-reparatrice'], -1).blessures).toBe(0);
  });

  it('Exaltante : les Tests de Calme s’inversent 1 + DR heures', () => {
    boire('intermediaire', ['brassee-exaltante'], 2);
    expect(buveur().activeEffects).toMatchObject([{ reverseToken: { skill: { id: 'calme' }, illimite: true }, duration: { scale: 'clock', until: BUE_A + 180 } }]);
  });

  it('Indigeste : au Test raté, 4 Blessures sans Endurance ni armure', () => {
    expect(boire('intermediaire', ['brassee-indigeste'], -1).blessures).toBe(-4);
  });

  it('Punitive et Vivifiante : le malus doublé, sauf à la CC et à l’Agilité', () => {
    boire('intermediaire', ['brassee-punitive', 'brassee-vivifiante'], -1);
    expect((['capacite-de-combat', 'agilite', 'intelligence'] as const).map((k) => drunkCharPenalties(buveur(), k, banc.getState().catalogue))).toEqual([[], [], [-20]]);
    expect(porteurDIvresse(buveur())?.ivre?.boissons).toEqual(['brassee-punitive', 'brassee-vivifiante']);
  });
});

describe('Fortifiante : le premier coup compte deux fois le Bonus d’Endurance (LSS 42 l.65)', () => {
  const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;
  const touche = (woundsLost: number): AttackResult => (naitreLaTouche({
    attackerRoll: 30, netSL: 3, location: 'corps', damage: 12, woundsLost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'));
  /** Après `chopes` bières Fortifiantes bues au DR `dr`, les Blessures perdues à chacun des coups `coups`. */
  function perdues(chopes: number, coups: readonly number[]): number[] {
    boire('intermediaire', ['brassee-fortifiante'], 1);
    const h = structuredClone(buveur());
    h.activeEffects = Array.from({ length: chopes }, () => structuredClone(h.activeEffects![0]));
    poserLesBlessures(h, { ...h.wounds, current: 30 });
    const ennemi = combattantDeTest({ id: 'e', label: 'Orque', camp: 'ennemis', fate: 0, pos: { x: 0, y: 0 } });
    const order = ['h', 'e'];
    const battle = {
      combatants: [h, ennemi], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), party: [h], pendingCascade: null });
    const porteur = () => banc.getState().battle!.combatants[0];
    return coups.map((blessures) => {
      const avant = porteur().wounds.current;
      applyAttackResult(banc.getState, banc.setState, ennemi, porteur(), epee, touche(blessures), { suite: { passe: PASSE } });
      return avant - porteur().wounds.current;
    });
  }

  it('une bière amortit un coup, le suivant frappe plein', () => {
    expect(perdues(1, [7, 7])).toEqual([3, 7]);
  });

  it('deux bières amortissent deux coups ; un coup amorti garde une Blessure', () => {
    expect(perdues(2, [2, 7, 7])).toEqual([1, 3, 7]);
  });

  it('un coup sans Blessure n’use pas l’amorti', () => {
    expect(perdues(1, [0, 7])).toEqual([0, 3]);
  });
});
