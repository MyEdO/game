/**
 * Encourager et Intimider au cœur `5e` (#6165), joués sous le jeu des tests 5e (`DUEL_5E`), depuis le CRB : un Test de
 * Commandement retire l'État Brisé d'un allié, plus un par DR après le premier (CRB 037 l.27, A51) ; un Test
 * d'Intimidation opposé fait Peur à la cible, d'Indice 1 plus 1 par DR après le premier (CRB 037 l.31-37). Témoin 4e :
 * ni l'un ni l'autre ne s'offre.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/test-fixture';
import { combatDeLElan, herosDeLElan, DUEL_4E, DUEL_5E } from './elanDuDuel.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyOps } from '../engine/ops';
import { stacks, COND } from '../engine/conditions';
import { indiceDePeur, sousPeur } from '../engine/psychology';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { offresDeLActif } from './actionRegistry';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';

afterEach(() => { vi.restoreAllMocks(); });

describe('Commandement et Intimidation en combat au cœur 5e', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
  function combat(party: Combatant[], n: number, cat: Catalogue = DUEL_5E): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = combatDeLElan(banc, testScene(), party, n);
    const order = [...H, ...E].map((c) => c.id);
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
    return { H, E };
  }
  const briser = (c: Combatant, n: number): void => {
    applyOps(vif(c), [{ op: 'condition', id: { id: COND.brise }, value: n }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: banc.getState().catalogue });
  };
  const offres = (c: Combatant, actionId: string) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.actionId === actionId);
  };
  /** Le Test de Commandement ouvert, jeté au résultat `d100` et validé ; rend son DR. */
  function jeterLeTest(d100: number): number {
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', d100);
    const sl = banc.getState().pendingTest!.sl;
    banc.getState().jetValider('test');
    return sl;
  }
  const peurs = (c: Combatant) => (vif(c).psychState ?? []).filter(sousPeur).map((p) => [p.sourceId, indiceDePeur(p)]);

  describe('Encourager (CRB 037 l.27)', () => {
    it('réussi : l’allié choisi perd un Brisé plus un par DR après le premier, l’excédent va aux alliés Brisés les plus proches (A51)', () => {
      const { H: [M, A, B] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B')], 1);
      briser(A, 1);
      briser(B, 5);
      expect(offres(M, 'encourager').map((o) => o.porteurId).sort(), 'un candidat par allié à portée de voix').toEqual([A.id, B.id].sort());
      banc.getState().encourager(A.id, COND.brise);
      expect(banc.getState().pendingTest?.sujet.skill?.id, 'prémisse : le Test de Commandement').toBe('commandement');
      const sl = jeterLeTest(1);
      const total = 1 + Math.max(0, sl - 1);
      expect(total, 'prémisse : un excédent au-delà de l’allié choisi').toBeGreaterThan(1);
      expect([stacks(vif(A), COND.brise), stacks(vif(B), COND.brise)]).toEqual([0, Math.max(0, 5 - (total - 1))]);
    });

    it('raté : rien', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      briser(A, 2);
      banc.getState().encourager(A.id, COND.brise);
      jeterLeTest(100);
      expect(stacks(vif(A), COND.brise)).toBe(2);
      void M;
    });

    it('le meneur Brisé ne peut encourager', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      briser(M, 1);
      briser(A, 1);
      expect(offres(M, 'encourager').every((o) => !o.gate.ok), 'l’offre fermée').toBe(true);
      banc.getState().encourager(A.id, COND.brise);
      expect(banc.getState().pendingTest).toBeNull();
    });
  });

  describe('Intimider (CRB 037 l.31-37)', () => {
    it('réussi contre un adversaire : il a Peur de l’intimidateur, d’Indice 1 plus 1 par DR après le premier', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      imposerLesD100(96, 1);
      banc.getState().intimider(E.id);
      const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
      expect([etape.difficulty, etape.meta?.opposed?.attackerId], 'contre le Calme de la cible').toEqual(['intermediaire', E.id]);
      banc.getState().jetLancer('cascade', etape.id);
      const jete = banc.getState().pendingCascade!.participants.find((s) => s.id === etape.id)!;
      banc.getState().jetValider('cascade');
      const ecart = jete.result!.sl - etape.meta!.opposed!.aT.sl;
      expect(peurs(E)).toEqual([[H.id, 1 + Math.max(0, ecart - 1)]]);
    });

    it('raté : aucune Peur', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      imposerLesD100(1, 96);
      banc.getState().intimider(E.id);
      const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
      banc.getState().jetLancer('cascade', etape.id);
      banc.getState().jetValider('cascade');
      expect(peurs(E)).toEqual([]);
      void H;
    });

    it('le groupe : Difficile, opposé au plus faible Calme sans chef qui le mène, la Peur sur chacun', () => {
      const { H: [H], E } = combat([herosDeLElan()], 2);
      vif(E[1]).skills = [...vif(E[1]).skills, { id: 'calme', characteristic: 'force-mentale', advances: -20 }];
      banc.getState().intimider();
      const choix = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'cibleDIntimidation')!;
      expect(choix.options!.map((o) => o.key), 'chaque adversaire, puis la bande').toEqual([E[0].id, E[1].id, 'bande:hostile']);
      imposerLesD100(96, 1);
      banc.getState().jetRegler('cascade', 'choix', 'bande:hostile', choix.id);
      banc.getState().jetValider('cascade');
      const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
      expect([etape.difficulty, etape.meta?.opposed?.attackerId]).toEqual(['difficile', E[1].id]);
      banc.getState().jetLancer('cascade', etape.id);
      banc.getState().jetValider('cascade');
      expect(E.map((e) => peurs(e).length)).toEqual([1, 1]);
      void H;
    });
  });

  it('témoin 4e : ni Encourager ni Intimider ne s’offrent, et leurs verbes ne font rien', () => {
    const { H: [M, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1, DUEL_4E);
    briser(A, 1);
    expect([...offres(M, 'encourager'), ...offres(M, 'intimider')]).toEqual([]);
    banc.getState().encourager(A.id, COND.brise);
    banc.getState().intimider(E.id);
    expect([banc.getState().pendingTest, banc.getState().pendingCascade]).toEqual([null, null]);
  });
});
