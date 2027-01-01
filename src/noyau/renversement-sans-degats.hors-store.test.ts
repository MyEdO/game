/**
 * Le Renversement au jeu réel, cœur 4e : à l'attaque il s'arme et prend l'Avantage au lieu des Dégâts ; en défense il laisse la
 * place à la Riposte déclarée. LDB 10 l.1008, l.1033 ; #4801
 */
import type { AttackResult, RollBreakdown } from '../engine/modeDeCombat';
import { faitsAuJet } from './combat/deroulementDesCritiques';
import { offresDeLActif } from './verbesDeLaBarre';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { apprendre, combatDeLElan, herosDeLElan, DUEL_4E } from './elanDuDuel.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { elanDe, poserLElan } from '../engine/elan';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { coupDeTest, issueDuCoupDeTest } from '../engine/journal.testkit';
import { setEngaged } from '../engine/engagement';
import type { Combatant } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';

afterEach(() => { vi.restoreAllMocks(); });

describe('Renversement (LDB 10 l.1008)', () => {
  function duel(): { banc: Banc; vif: (c: Combatant) => Combatant; H: Combatant; E: Combatant } {
    const banc = ouvrirLeBanc({ catalogue: DUEL_4E });
    banc.getState().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatDeLElan(banc, testScene(), [herosDeLElan()], 1);
    const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
    setEngaged(vif(H), vif(E));
    const order = [H.id, E.id];
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
    apprendre(vif(H), 'renversement');
    return { banc, vif, H, E };
  }
  const jet = (success: boolean, roll: number): RollBreakdown => ({ roll, success: verdictFixe(success), sl: drFixe(success ? 1 : -1) }) as RollBreakdown;
  const coup = (touche: boolean): AttackResult => coupDeTest(touche, {
    attackerRoll: 21, defenderRoll: 87, defenderDetail: jet(!touche, 87), netSL: touche ? 1 : -1, location: 'corps',
    damage: touche ? 9 : 0, woundsLost: touche ? 1 : 0, critical: false, advantageTo: touche ? 'attaquant' : 'defenseur', defenderDefeated: false,
    issue: issueDuCoupDeTest(touche), attackerDetail: jet(touche, 21), ...(touche ? {} : { parryWeapon: MELEE }),
  });
  const offre = (banc: Banc, c: Combatant) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: c, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'renverser-l-avantage');
  };

  it.each([
    ['armé, prend les 3 Avantages et n’inflige aucun Dégât', true, 4, 0],
    ['non armé, blesse et gagne son seul +1', false, 2, 1],
  ] as const)('l’attaquant %s', (_nom, arme, avantage, perdues) => {
    const { banc, vif, H, E } = duel();
    poserLElan(vif(H), 1);
    poserLElan(vif(E), 3);
    const avant = vif(E).wounds.current;
    expect(offre(banc, vif(H))?.gate.ok).toBe(true);
    if (arme) banc.getState().basculerLeModeDeTouche('renversement');
    applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), MELEE, coup(true), { suite: { passe: PASSE } });
    expect([elanDe(vif(H)), elanDe(vif(E)), avant - vif(E).wounds.current, vif(H).modeDeTouche]).toEqual([avantage, 0, perdues, undefined]);
  });

  it('s’arme avant le premier coup échangé, nul n’étant encore Engagé', () => {
    const { banc, vif, H, E } = duel();
    for (const c of [H, E]) vif(c).engagedWith = [];
    poserLElan(vif(E), 3);
    expect(offre(banc, vif(H))?.gate.ok).toBe(true);
  });

  it('prévu au jet comme il s’applique, une sauvegarde de la cible restant à tirer', () => {
    const { banc, vif, H, E } = duel();
    poserLElan(vif(H), 1);
    poserLElan(vif(E), 3);
    vif(E).traits = [{ id: 'demoniaque', value: 8 }];
    banc.getState().basculerLeModeDeTouche('renversement');
    const prevus = faitsAuJet(banc.getState(), coup(true), MELEE, vif(H), vif(E), false, false).filter((f) => f.genre === 'avantage');
    expect(prevus.map((f) => [f.cible, f.valeur])).toEqual([[H.id, 3], [E.id, -3]]);
  });

  it('rien à prendre : le geste se ferme', () => {
    const { banc, vif, H, E } = duel();
    poserLElan(vif(E), 1);
    expect(offre(banc, vif(H))?.gate).toEqual({ ok: false, reason: { motif: 'aucunAvantageAPrendre' } });
  });
});
