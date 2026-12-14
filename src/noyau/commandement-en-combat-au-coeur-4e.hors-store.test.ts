/**
 * Intimider, Encourager, Seigneur de guerre et le transfert d'Avantage au cœur `4e` (#6165), joués sous le jeu des tests
 * 4e (`DUEL_4E`), depuis le LDB, chacun avec son témoin `5e` (`DUEL_5E`) : LDB 09 l.124-128, l.273, l.287 ;
 * LDB 10 l.1079-1085 ; LDB 14 l.208 ; LDB 21 l.9.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/test-fixture';
import { apprendre, catalogueDuDuel, combatDeLElan, herosDeLElan, DUEL_4E, DUEL_5E } from './elanDuDuel.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { aiTurnLog, clearAiTurnLog, openRoundEndCascade, runEnemyAI } from './combatFlow';
import { combatAdvanceBlocked } from './combatGate';
import { tientLeTour } from './monde/combatants';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyOps } from '../engine/ops';
import { indiceDePeur, sousPeur } from '../engine/psychology';
import { bonusDeForce } from '../engine/characteristics';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { openSkillTest } from './combatEffects';
import { combatConditionCtx } from './combat/flowEval';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';

afterEach(() => { vi.restoreAllMocks(); });

/** Un Talent de fixture porteur du Seigneur de guerre : son Niveau au DR du Test de Force Mentale à son cœur 4e, la Peur
 *  résistée par le Commandement du chef à son cœur 5e. LDB 10 l.1085 ; CRB 021 l.720 */
const SEIGNEUR = idDeFixture('talent', 'seigneur-de-la-fixture');
const TALENT_SEIGNEUR = {
  id: SEIGNEUR, type: 'talents', label: 'Seigneur de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 3, test: null,
  chefDeGuerre: { kind: 'niveauAuDR', niveauAuDR: 'force-mentale' },
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, chefDeGuerre: { kind: 'resiste', resiste: { id: 'peur' }, valideSi: { kind: 'not', of: { kind: 'any', of: [] } } } }],
};
const SEIGNEUR_4E = catalogueDuDuel({ regles: {} }, { talents: [TALENT_SEIGNEUR] });
const SEIGNEUR_5E = catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [TALENT_SEIGNEUR] });

describe('Commandement et Intimidation en combat au cœur 4e', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
  function combat(party: Combatant[], n: number, cat: Catalogue = DUEL_4E): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = combatDeLElan(banc, testScene(), party, n);
    const order = [...H, ...E].map((c) => c.id);
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
    return { H, E };
  }
  const poser = (c: Combatant, ops: object[]): void => {
    applyOps(vif(c), ops as never, { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: banc.getState().catalogue });
  };
  const effrayer = (c: Combatant, source: Combatant): void => poser(c, [{ op: 'beginPsych', type: { id: 'peur' }, sourceId: source.id, indice: 2 }]);
  /** Le Test de scène ouvert, jeté au résultat `d100` et validé ; rend son DR. */
  function jeterLeTest(d100: number): number {
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', d100);
    const sl = banc.getState().pendingTest!.sl;
    banc.getState().jetValider('test');
    return sl;
  }
  const peurs = (c: Combatant) => (vif(c).psychState ?? []).filter(sousPeur).map((p) => [p.sourceId, indiceDePeur(p)]);
  const encouragements = (c: Combatant) => (vif(c).activeEffects ?? []).filter((e) => e.testModContexte === 'psych').map((e) => e.testMod);
  /** L'étape d'Intimider ouverte contre `foeId`, jetée et validée ; rend l'étape et le DR net de l'opposition. */
  function intimider(foeId: string): { opposant: string | undefined; cibles: string[]; difficulty: string | undefined; net: number } {
    banc.getState().tenterDIntimider(foeId);
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
    banc.getState().jetLancer('cascade', etape.id);
    const jete = banc.getState().pendingCascade!.participants.find((s) => s.id === etape.id)!;
    banc.getState().jetValider('cascade');
    return { opposant: etape.meta!.opposed!.attackerId, cibles: etape.meta!.cibles as string[], difficulty: etape.difficulty, net: jete.result!.sl - etape.meta!.opposed!.aT.sl };
  }
  /** Le tour de l'ennemi `E`, que l'IA conduit, aux dés de combat posés sur `d`, joué jusqu'à une fenêtre ou la main passée. */
  function tourDeLIA(E: Combatant, d: number): void {
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: false, movementUsed: 0 } });
    deDeCombat(d);
    runEnemyAI(banc.getState, banc.setState, E.id);
    banc.jusquA((s) => combatAdvanceBlocked(s) || !tientLeTour(s.battle, E.id));
  }

  describe('Intimider (LDB 09 l.273, l.287 ; LDB 14 l.208)', () => {
    it('4e : opposé au meilleur Calme en vue, la Peur d’Indice 1 sur Bonus de Force + DR cibles, l’adversaire choisi d’abord, +1 Avantage au gagnant', () => {
      const { H: [H], E } = combat([herosDeLElan()], 3);
      vif(E[2]).skills = [...vif(E[2]).skills, { id: 'calme', characteristic: 'force-mentale', advances: 20 }];
      vif(H).characteristics.force = 10;
      imposerLesD100(50, 1);
      const { opposant, cibles, difficulty, net } = intimider(E[1].id);
      expect([opposant, cibles[0], difficulty], 'le meilleur Calme, l’adversaire choisi d’abord').toEqual([E[2].id, E[1].id, 'intermediaire']);
      const touchees = Math.max(0, bonusDeForce(vif(H), DUEL_4E) + net);
      expect([touchees > 0, touchees < 3], 'prémisse : la Peur touche certains adversaires, pas tous').toEqual([true, true]);
      expect(cibles.map((id) => peurs(E.find((e) => e.id === id)!))).toEqual(cibles.map((_, i) => (i < touchees ? [[H.id, 1]] : [])));
      expect(elanDe(vif(H))).toBe(1);
    });

    it('5e témoin : l’adversaire seul, contre son Calme, la Peur de 1 plus 1 par DR après le premier, sans Momentum', () => {
      const { H: [H], E } = combat([herosDeLElan()], 2, DUEL_5E);
      imposerLesD100(96, 1);
      const { cibles, net } = intimider(E[0].id);
      expect(cibles).toEqual([E[0].id]);
      expect([peurs(E[0]), peurs(E[1]), elanDe(vif(H))]).toEqual([[[H.id, 1 + Math.max(0, net - 1)]], [], 0]);
    });

    it('4e : la défense sociale perdue ôte la Peur que le défenseur cause à l’attaquant, pas celle d’une autre source', () => {
      const { H: [H, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      vif(H).skills = [...vif(H).skills, { id: 'intimidation', characteristic: 'force', advances: 6 }];
      effrayer(E, H);
      effrayer(E, A);
      /** L'attaque de `E` sur `H`, que `H` défend par son Intimidation au résultat `d100`. */
      const defendre = (d100: number): void => {
        banc.setState({ pendingDefense: {
          attackerId: E.id, defenderId: H.id, weapon: vif(E).weapons[0], location: null, defenseEnv: { parade: [], esquive: [] },
          atk: { roll: 35, target: 40, success: verdictFixe(true), sl: drFixe(0), isDouble: false },
          mode: 'parade', def: null, result: null, suite: { mode: 'machine', coup: {} },
        } as never });
        banc.getState().jetRegler('defense', 'reaction', 'social');
        imposerLesD100(d100);
        banc.getState().jetLancer('defense');
        banc.getState().jetValider('defense');
        banc.jusquA((s) => !s.pendingDefense);
      };
      defendre(1);
      expect(peurs(E).map(([s]) => s), 'la défense sociale gagnée : la Peur reste').toEqual([H.id, A.id]);
      defendre(99);
      expect(peurs(E).map(([s]) => s)).toEqual([A.id]);
    });

    it('4e : l’ennemi dont l’Intimidation passe sa frappe intimide sa cible', () => {
      const { H: [H], E: [C] } = combat([herosDeLElan()], 1);
      Object.assign(vif(C).characteristics, { force: 70, 'capacite-de-combat': 10 });
      tourDeLIA(C, 1);
      banc.abandonner();
      expect(peurs(H).map(([source]) => source)).toEqual([C.id]);
    });
  });

  describe('Encourager (LDB 09 l.124-126 ; LDB 13 l.106, l.118 ; LDB 21 l.9)', () => {
    it('4e : l’Action, +10 aux Tests de Psychologie de l’allié choisi puis des plus proches, Bonus de Sociabilité + DR en tout', () => {
      const { H: [M, A, B, C] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B'), herosDeLElan('C')], 1);
      vif(M).characteristics.sociabilite = 10;
      banc.getState().encourager(B.id, 'brise');
      expect([banc.getState().pendingTest?.sujet.skill?.id, banc.getState().battle!.acted], 'le Test de Commandement est l’Action').toEqual(['commandement', true]);
      const sl = jeterLeTest(10);
      const n = Math.min(3, 1 + Math.max(0, sl));
      expect(n, 'prémisse : un allié au moins hors du compte').toBeLessThan(3);
      const ordre = [B, A, C];
      expect(ordre.map(encouragements)).toEqual(ordre.map((_, i) => (i < n ? [10] : [])));
    });

    it('4e : le bonus vaut au Test de Peur de la fin de Round, pas à un autre Test', () => {
      const { H: [M, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      banc.getState().encourager(A.id, 'brise');
      jeterLeTest(1);
      expect(encouragements(A), 'prémisse : encouragé').toEqual([10]);
      effrayer(A, E);
      banc.setState({ battle: { ...banc.getState().battle!, round: 2 }, pendingCascade: null });
      openRoundEndCascade(banc.getState, banc.setState);
      const rangee = (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'psychologieDeCombat')
        .flatMap((s) => s.participants ?? []).find((p) => p.id === A.id);
      expect((rangee?.mods ?? []).map((m) => m.value), 'le Test de Peur').toContain(10);
      banc.setState({ pendingCascade: null, pendingTest: null });
      openSkillTest(banc.getState, banc.setState, { skill: { id: 'calme' }, difficulty: 'intermediaire', label: 'Calme' } as never,
        combatConditionCtx(vif(A), {}), EMPTY_FLOW, EMPTY_FLOW, { actorId: A.id });
      expect((banc.getState().pendingTest?.mods ?? []).map((m) => m.value), 'un Test de Calme hors Psychologie').not.toContain(10);
      void M;
    });

    it('5e témoin : l’allié Brisé perd son État, sans bonus de Psychologie', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, DUEL_5E);
      poser(A, [{ op: 'condition', id: { id: 'brise' }, value: 1 }]);
      banc.getState().encourager(A.id, 'brise');
      jeterLeTest(1);
      expect([encouragements(A), banc.getState().battle!.acted]).toEqual([[], false]);
      void M;
    });

    it('4e : l’ennemi sans frappe à porter ce tour encourage de son Action l’allié à portée de voix qui a Peur', () => {
      const { H: [H], E: [C, R] } = combat([herosDeLElan()], 2);
      effrayer(R, H);
      vif(H).pos = { x: 0, y: 0 };
      tourDeLIA(C, 1);
      banc.abandonner();
      expect(encouragements(R)).toEqual([10]);
    });

    it('4e : l’ennemi au contact frappe de son Action, l’allié qui a Peur reste sans encouragement', () => {
      const { H: [H], E: [C, R] } = combat([herosDeLElan()], 2);
      effrayer(R, H);
      clearAiTurnLog();
      tourDeLIA(C, 1);
      banc.abandonner();
      expect([aiTurnLog().map((t) => t.action), encouragements(R)]).toEqual([[`melee ${H.id}`], []]);
    });
  });

  describe('Seigneur de guerre (LDB 10 l.1079-1085)', () => {
    /** Le DR du Test de Force Mentale de `A`, jeté au résultat `d100`. */
    function testDeForceMentale(A: Combatant, d100: number): number {
      banc.setState({ pendingTest: null });
      openSkillTest(banc.getState, banc.setState, { characteristic: 'force-mentale', difficulty: 'intermediaire', label: 'Force Mentale' } as never,
        combatConditionCtx(vif(A), {}), EMPTY_FLOW, EMPTY_FLOW, { actorId: A.id });
      return jeterLeTest(d100);
    }

    it('4e : l’allié qui voit le plus haut Seigneur ajoute son Niveau au DR de son premier Test de Force Mentale du Round', () => {
      const nu = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B')], 1, SEIGNEUR_4E);
      const sansSeigneur = testDeForceMentale(nu.H[1], 10);
      const { H: [M, A, B] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B')], 1, SEIGNEUR_4E);
      apprendre(vif(M), SEIGNEUR);
      apprendre(vif(B), SEIGNEUR);
      vif(B).talents![vif(B).talents!.length - 1].times = 2;
      expect([testDeForceMentale(A, 10), testDeForceMentale(A, 10)], 'le plus haut Niveau, une fois par Round').toEqual([sansSeigneur + 2, sansSeigneur]);
      banc.setState({ battle: { ...banc.getState().battle!, round: banc.getState().battle!.round + 1 } });
      expect(testDeForceMentale(A, 10), 'le Round suivant').toBe(sansSeigneur + 2);
    });

    it('5e témoin : rien au DR', () => {
      const nu = combat([herosDeLElan(), herosDeLElan('A')], 1, SEIGNEUR_5E);
      const sansSeigneur = testDeForceMentale(nu.H[1], 10);
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, SEIGNEUR_5E);
      apprendre(vif(M), SEIGNEUR);
      expect(testDeForceMentale(A, 10)).toBe(sansSeigneur);
    });
  });

  describe('Transférer l’Avantage (LDB 09 l.128)', () => {
    it('4e : l’Action, rien de perdu avant le Test, 1 Avantage plus 1 par DR à l’allié à la réussite', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      poserLElan(vif(M), 6);
      banc.getState().transmettreLeMomentum(A.id);
      expect([elanDe(vif(M)), banc.getState().battle!.acted], 'avant le Test').toEqual([6, true]);
      const sl = jeterLeTest(10);
      const n = 1 + Math.max(0, sl);
      expect(n, 'prémisse : un Avantage gardé').toBeLessThan(6);
      expect([elanDe(vif(M)), elanDe(vif(A))]).toEqual([6 - n, n]);
    });

    it('4e : raté, rien', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      poserLElan(vif(M), 2);
      banc.getState().transmettreLeMomentum(A.id);
      jeterLeTest(100);
      expect([elanDe(vif(M)), elanDe(vif(A))]).toEqual([2, 0]);
    });

    it('5e témoin : le Momentum perdu avant le Test, sans l’Action', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, DUEL_5E);
      poserLElan(vif(M), 1);
      banc.getState().transmettreLeMomentum(A.id);
      expect([banc.getState().battle!.acted, banc.getState().pendingTest?.sujet.skill?.id]).toEqual([false, 'commandement']);
      jeterLeTest(100);
      void M;
    });
  });
});
