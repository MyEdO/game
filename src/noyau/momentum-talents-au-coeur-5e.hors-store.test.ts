/**
 * Les Talents qui gagnent ou gardent le Momentum sous le cœur `5e` (#6163), joués sous le jeu des tests 5e
 * (`DUEL_5E`), depuis le CRB : Slayer (CRB 021 l.600), Reversal (CRB 021 l.522), Resolute (CRB 021 l.518) et
 * Furious Assault (CRB 021 l.294). Leurs formes du LDB restent au cœur 4e (#1816).
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { MELEE, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { apprendre, combatDeLElan, herosDeLElan, DUEL_5E, DUEL_4E, ASSAUT, TUEUR, RENVERSEMENT, DETERMINE, ENFLAMMEE } from './elanDuDuel.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { resolveFreeAttacks, subirLaCharge } from './combat/gratuites';
import { elanDe, poserLElan } from '../engine/elan';
import { poserLEtat } from '../engine/poseDesEtats';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { AttackResult, RollBreakdown } from '../engine/modeDeCombat';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { SizeCategory } from '../engine/size';
import { bus, EVT } from './bus';
import { PASSE } from './laissezPasser.testkit';
import { jouerLaDefense } from './defenseReactive.testkit';
import { COND } from '../engine/etatsNommes';
import { naitreLaTouche } from '../engine/modeDeCombat';

describe('Talents du Momentum', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
  /** Le combat de fixture ouvert sous `cat` (le cœur 4e sans lui), réduit au héros H face à l'ennemi E (`combatDeLElan`). */
  function duel(cat?: Catalogue): { H: Combatant; E: Combatant } {
    banc = ouvrirLeBanc({ catalogue: cat ?? DUEL_4E });
    banc.getState().ensemencerLeTirage(3);
    const { H: [H], E: [E] } = combatDeLElan(banc, testScene(), [herosDeLElan()], 1);
    return { H, E };
  }
  /** La fenêtre de Défense ouverte par la frappe, jouée, puis la cascade drainée. */
  function defendre(): void {
    const p = banc.getState().pendingCascade;
    if (p?.participants[p.cursor]?.kind === 'jetDeDefense') { jouerLaDefense(banc.getState); }
    draineCascade(banc.getState, 30);
  }
  /** Un jet du coup, réussi ou raté, sans double. */
  const jet = (success: boolean, roll: number): RollBreakdown => ({ roll, success: verdictFixe(success), sl: drFixe(success ? 1 : -1) }) as RollBreakdown;
  /** E frappe H en mêlée et gagne l'Opposé de Corps à corps contre la Parade de H, réussie ou ratée : 1 Blessure. */
  const coupPare = (paradeReussie: boolean): AttackResult => (naitreLaTouche({
    attackerRoll: 21, defenderRoll: paradeReussie ? 34 : 87, netSL: 1, location: 'corps', damage: 9, woundsLost: 1,
    critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    attackerDetail: jet(true, 21), defenderDetail: jet(paradeReussie, paradeReussie ? 34 : 87), parryWeapon: MELEE,
  }, 'gardee'));

  describe('Slayer (CRB 021 l.600)', () => {
    it.each<[SizeCategory, number]>([['grande', 1], ['moyenne', 0]])('chargé par une créature de Taille %s, le porteur moyen a le Momentum : %s', (taille, attendu) => {
      const { H, E } = duel(DUEL_5E);
      apprendre(vif(H), TUEUR);
      vif(H).size = 'moyenne';
      vif(E).size = taille;
      subirLaCharge(banc.getState, banc.setState, vif(H), vif(E));
      expect(elanDe(vif(H))).toBe(attendu);
    });

    it('témoin 4e : le Tueur du LDB ne donne aucun Avantage à la Charge subie', () => {
      const { H, E } = duel();
      apprendre(vif(H), TUEUR);
      vif(E).size = 'grande';
      subirLaCharge(banc.getState, banc.setState, vif(H), vif(E));
      expect(elanDe(vif(H))).toBe(0);
    });
  });

  describe('Reversal (CRB 021 l.522)', () => {
    /** Le Momentum de H après le coup `coupPare(paradeReussie)` de E, H à `elanAvant` avant lui. */
    function apresLeCoup(cat: Catalogue | undefined, talent: boolean, paradeReussie: boolean, etatDuCoup = false, elanAvant = 1): number {
      const { H, E } = duel(cat);
      if (talent) apprendre(vif(H), RENVERSEMENT);
      if (etatDuCoup) vif(E).traits = [...(vif(E).traits ?? []), { id: ENFLAMMEE }];
      poserLElan(vif(H), elanAvant);
      const avant = vif(H).wounds.current;
      applyAttackResult(banc.getState, banc.setState, vif(E), vif(H), MELEE, coupPare(paradeReussie), { suite: { passe: PASSE } });
      expect(vif(H).wounds.current, 'prémisse : H est touché et blessé').toBeLessThan(avant);
      if (etatDuCoup) expect(vif(H).conditions.map((c) => c.id), 'prémisse : le coup lui inflige un État').toContain(COND.enFlammes);
      return elanDe(vif(H));
    }

    it('touché, sa Parade réussie : le porteur garde le Momentum', () => {
      expect(apresLeCoup(DUEL_5E, true, true)).toBe(1);
    });

    it('touché, sa Parade réussie, un État infligé par le coup : le porteur garde le Momentum', () => {
      expect(apresLeCoup(DUEL_5E, true, true, true)).toBe(1);
    });

    it('touché, sa Parade réussie, sans Momentum avant le coup : il n’en gagne pas', () => {
      expect(apresLeCoup(DUEL_5E, true, true, false, 0)).toBe(0);
    });

    it('touché, sa Parade ratée : le porteur perd le Momentum', () => {
      expect(apresLeCoup(DUEL_5E, true, false)).toBe(0);
    });

    it('sans le Talent, la Parade réussie ne garde rien (CRB 037 l.17)', () => {
      expect(apresLeCoup(DUEL_5E, false, true)).toBe(0);
    });

    it('témoin 4e : le Renversement du LDB ne garde pas l’Avantage d’un coup subi', () => {
      expect(apresLeCoup(undefined, true, true)).toBe(0);
    });
  });

  describe('Resolute (CRB 021 l.518)', () => {
    /** H, `elan` avant, gagne l'État Empoisonné ; la cascade jouée, le Test de Calme posé à `de`, l'offre acceptée.
     *  Rend son Momentum et les sujets des Tests offerts. */
    function gagnerUnEtat(cat: Catalogue | undefined, elan: number, de: number): { elan: number; tests: string[] } {
      const { H } = duel(cat);
      apprendre(vif(H), DETERMINE);
      poserLElan(vif(H), elan);
      poserLEtat(vif(H), COND.empoisonne, 1, cat ?? banc.getState().catalogue, { auteur: null });
      const tests: string[] = [];
      draineCascade(banc.getState, 30, (etape) => {
        if (etape.target == null) return undefined;
        tests.push(etape.label ?? '');
        return de;
      }, () => 'oui');
      expect(banc.getState().pendingCascade, 'la cascade est close').toBeNull();
      return { elan: elanDe(vif(H)), tests };
    }

    it('avec le Momentum, Calme réussi : le porteur le garde', () => {
      const r = gagnerUnEtat(DUEL_5E, 1, 1);
      expect(r.tests, 'un Test de Calme').toHaveLength(1);
      expect(r.elan).toBe(1);
    });

    it('avec le Momentum, Calme raté : le porteur le perd', () => {
      expect(gagnerUnEtat(DUEL_5E, 1, 100).elan).toBe(0);
    });

    it('sans le Momentum : aucun Test', () => {
      const r = gagnerUnEtat(DUEL_5E, 0, 1);
      expect([r.tests, r.elan]).toEqual([[], 0]);
    });

    it('témoin 4e : le Déterminé du LDB n’offre aucun Test au gain d’un État', () => {
      const r = gagnerUnEtat(undefined, 1, 1);
      expect([r.tests, r.elan]).toEqual([[], 0]);
    });

    it('le héros refuse le Test : il perd le Momentum', () => {
      const { H } = duel(DUEL_5E);
      apprendre(vif(H), DETERMINE);
      poserLElan(vif(H), 1);
      poserLEtat(vif(H), COND.empoisonne, 1, DUEL_5E, { auteur: null });
      draineCascade(banc.getState, 30, undefined, () => 'non');
      expect(elanDe(vif(H))).toBe(0);
    });

    /** `qui`, avec le Momentum, gagne Empoisonné puis Sonné dans le même geste ; ses Tests de Calme réussissent tous
     *  (`reussir`) ou ratent tous, au dé posé pour le héros, par sa Force Mentale pour le PNJ qui les jette en ligne.
     *  Rend le nombre de ses Tests de Calme et son Momentum. */
    function deuxEtats(qui: 'H' | 'E', reussir: boolean): { tests: number; elan: number } {
      const { H, E } = duel(DUEL_5E);
      const c = qui === 'H' ? H : E;
      apprendre(vif(c), DETERMINE);
      poserLElan(vif(c), 1);
      vif(c).characteristics['force-mentale'] = reussir ? 99 : 1;
      let enLigne = 0;
      let poses = 0;
      const off = bus.on(EVT.TEST_JETE, (j) => { if (j.porteur === c.id) enLigne++; });
      poserLEtat(vif(c), COND.empoisonne, 1, DUEL_5E, { auteur: null });
      poserLEtat(vif(c), COND.sonne, 1, DUEL_5E);
      off();
      draineCascade(banc.getState, 30, (etape) => {
        if (etape.target == null) return undefined;
        poses++;
        return reussir ? 1 : 100;
      }, () => 'oui');
      return { tests: qui === 'H' ? poses : enLigne, elan: elanDe(vif(c)) };
    }

    it.each(['H', 'E'] as const)('deux États dans le même geste (%s) : un Test chacun, le Momentum gardé quand les deux réussissent', (qui) => {
      expect(deuxEtats(qui, true)).toEqual({ tests: 2, elan: 1 });
    });

    it.each(['H', 'E'] as const)('deux États dans le même geste (%s) : le Test raté perd le Momentum', (qui) => {
      expect(deuxEtats(qui, false).elan).toBe(0);
    });
  });

  describe('Furious Assault (CRB 021 l.294)', () => {
    it('après une touche de mêlée, l’IA perd le Momentum pour l’attaque, comptée comme l’attaque achetée du Turn ; plus aucune ce Turn (CRB 037 l.21)', () => {
      const { H, E } = duel(DUEL_5E);
      apprendre(vif(E), ASSAUT);
      poserLElan(vif(E), 1);
      resolveFreeAttacks(banc.getState, banc.setState, vif(E), 'onHit', vif(H), { weapon: MELEE, attackType: 'melee' });
      expect([vif(E).freeAttacksThisRound?.[ASSAUT], vif(E).freeAttacksThisTurn?.momentum], 'l’attaque d’Assaut féroce est l’attaque achetée').toEqual([1, 1]);
      expect(elanDe(vif(E)), 'le Momentum est perdu').toBe(0);
      const p = banc.getState().pendingCascade!;
      expect(p.participants[p.cursor]?.kind, 'la fenêtre de Défense de H').toBe('jetDeDefense');
      defendre();
      expect(banc.getState().pendingCascade, 'l’attaque est jouée').toBeNull();
      poserLElan(vif(E), 1);
      resolveFreeAttacks(banc.getState, banc.setState, vif(E), 'onHit', vif(H), { weapon: MELEE, attackType: 'melee' });
      expect([vif(E).freeAttacksThisRound?.[ASSAUT], elanDe(vif(E))], 'pas de seconde ce Turn').toEqual([1, 1]);
    });

    it('après une touche à distance : aucune attaque', () => {
      const { H, E } = duel(DUEL_5E);
      apprendre(vif(E), ASSAUT);
      poserLElan(vif(E), 1);
      resolveFreeAttacks(banc.getState, banc.setState, vif(E), 'onHit', vif(H), { weapon: { ...MELEE, type: 'distance' }, attackType: 'distance' });
      expect([vif(E).freeAttacksThisRound?.[ASSAUT], elanDe(vif(E))]).toEqual([undefined, 1]);
    });

    it('« you may » : le héros se voit offrir l’attaque et peut y renoncer ; sans Momentum, rien ne lui est offert', () => {
      const { H, E } = duel(DUEL_5E);
      apprendre(vif(H), ASSAUT);
      resolveFreeAttacks(banc.getState, banc.setState, vif(H), 'onHit', vif(E), { weapon: MELEE, attackType: 'melee' });
      expect(banc.getState().pendingCascade, 'sans Momentum').toBeNull();
      poserLElan(vif(H), 1);
      resolveFreeAttacks(banc.getState, banc.setState, vif(H), 'onHit', vif(E), { weapon: MELEE, attackType: 'melee' });
      const p = banc.getState().pendingCascade;
      expect(p?.participants[p.cursor]?.options?.map((o) => o.key), 'l’offre').toEqual(['oui', 'non']);
      draineCascade(banc.getState, 10, undefined, () => 'non');
      expect([vif(H).freeAttacksThisRound?.[ASSAUT], elanDe(vif(H))], 'renoncée').toEqual([undefined, 1]);
    });

    it('« Once per Round » : une seconde touche au Turn suivant du même Round n’offre rien, le Round suivant la rouvre', () => {
      const { H, E } = duel(DUEL_5E);
      apprendre(vif(E), ASSAUT);
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, order: [E.id, H.id], baseOrder: [E.id, H.id], turn: 0 } });
      const round = banc.getState().battle!.round;
      const frapper = (): void => {
        poserLElan(vif(E), 1);
        resolveFreeAttacks(banc.getState, banc.setState, vif(E), 'onHit', vif(H), { weapon: MELEE, attackType: 'melee' });
      };
      frapper();
      defendre();
      advanceTurn(banc.getState, banc.setState);
      frapper();
      expect([banc.getState().battle!.round, banc.getState().pendingCascade, vif(E).freeAttacksThisRound?.[ASSAUT], elanDe(vif(E))], 'même Round, Turn de H').toEqual([round, null, 1, 1]);
      advanceTurn(banc.getState, banc.setState);
      frapper();
      expect([banc.getState().battle!.round, vif(E).freeAttacksThisRound?.[ASSAUT], elanDe(vif(E))], 'Round suivant').toEqual([round + 1, 1, 0]);
    });

    it.each<[string, Partial<Pick<Combatant, 'freeAttacksThisTurn' | 'freeAttacksThisRound'>>]>([
      ['l’attaque achetée du Turn déjà prise', { freeAttacksThisTurn: { momentum: 1 } }],
      ['le plafond du Round atteint', { freeAttacksThisRound: { [ASSAUT]: 1 } }],
    ])('%s : aucune offre au héros, le Momentum reste', (_nom, deja) => {
      const { H, E } = duel(DUEL_5E);
      apprendre(vif(H), ASSAUT);
      poserLElan(vif(H), 1);
      Object.assign(vif(H), deja);
      resolveFreeAttacks(banc.getState, banc.setState, vif(H), 'onHit', vif(E), { weapon: MELEE, attackType: 'melee' });
      expect([banc.getState().pendingCascade, elanDe(vif(H))]).toEqual([null, 1]);
    });
  });
});
