/**
 * Le Shield du CRB dans le flux de la défense (`maybeOpenDefense` → jet → résultat), sur fixtures : l'Esquive perdue du
 * porteur au bouclier de 2 PA gagne +1 DR et 2 PA ; plus rien après une frappe de ce bouclier, jusqu'à l'ouverture de son
 * Tour. CRB 087 l.32-40 ; #6163
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, JEU_DE_TEST_5E } from './banc.testkit';
import { combatReduit, heroDuDuel, MELEE, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { setEngaged } from '../engine/engagement';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { bouclierDeFixture, QUALITE_SHIELD_FX } from '../engine/bouclierDuCrb.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Combatant, Weapon } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';

const CAT_FX_5E = catalogueAvec({ 'qualities.json': [QUALITE_SHIELD_FX] } as never, JEU_DE_TEST_5E.composition);
const EPEE: Weapon = { ...MELEE, uid: 'epee', hand: 'main' };
const BOUCLIER = bouclierDeFixture(2);
const MANQUE: AttackResult = { hit: false, attackerRoll: 99, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST };

type Moment = 'avant' | 'apresFrappe' | 'tourRouvert';

/** E attaque H, qui tient l'épée et, `avecBouclier`, le bouclier de 2 PA ; H esquive et perd (dé 80). `moment` : la
 *  défense se joue d'emblée, après que H a frappé de son bouclier, ou à l'ouverture du Tour suivant de H. */
function esquivePerdue(avecBouclier: boolean, moment: Moment): { netSL: number; woundsLost: number } {
  const banc = ouvrirLeBanc({ catalogue: CAT_FX_5E });
  banc.getState().ensemencerLeTirage(3);
  const { H: [H], E: [E] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
  const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
  setEngaged(vif(H), vif(E));
  const order = [H.id, E.id];
  banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
  vif(H).weapons = avecBouclier ? [EPEE, BOUCLIER] : [EPEE];
  if (moment !== 'avant') applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), avecBouclier ? BOUCLIER : EPEE, MANQUE, { suite: { passe: PASSE } });
  if (moment === 'tourRouvert') {
    advanceTurn(banc.getState, banc.setState);
    advanceTurn(banc.getState, banc.setState);
    lancerLeRoundDu(banc);
  }
  imposerLesD100(21);
  expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE }), 'la fenêtre de défense s’ouvre').toBe(true);
  banc.getState().jetRegler('cascade', 'reaction', 'esquive', idDeLaDefense(banc.getState()));
  banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', 80, idDeLaDefense(banc.getState()));
  const r = defenseEnCours(banc.getState())!.result!;
  return { netSL: r.netSL, woundsLost: r.woundsLost! };
}

/** Ce que le bouclier retire à l'attaque, au même moment : DR de l'attaquant et Blessures. */
function gain(moment: Moment) {
  const [sans, avec] = [esquivePerdue(false, moment), esquivePerdue(true, moment)];
  return { dr: sans.netSL - avec.netSL, blessures: sans.woundsLost - avec.woundsLost };
}

describe('Shield au cœur 5e, dans le flux de la défense (CRB 087 l.32-40)', () => {
  it('Esquive perdue : +1 DR à l’opposition et 2 PA au coup ; rien après une frappe du bouclier ; tout revient à l’ouverture du Tour', () => {
    expect({ avant: gain('avant'), apresFrappe: gain('apresFrappe'), tourRouvert: gain('tourRouvert') })
      .toEqual({ avant: { dr: 1, blessures: 3 }, apresFrappe: { dr: 0, blessures: 0 }, tourRouvert: { dr: 1, blessures: 3 } });
  });
});
