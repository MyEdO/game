/**
 * Encourager et Intimider au cœur `5e` (#6165), joués sous le jeu des tests 5e (`DUEL_5E`), depuis le CRB : un Test de
 * Commandement retire l'État Brisé d'un allié, plus un par DR après le premier (CRB 037 l.27, A51) ; un Test
 * d'Intimidation opposé fait Peur à la cible, d'Indice 1 plus 1 par DR après le premier (CRB 037 l.31-37). Le cœur
 * 4e : `commandement-en-combat-au-coeur-4e.hors-store.test.ts`.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { apprendre, avecLesConditions, catalogueDuDuel, combatDeLElan, herosDeLElan, DUEL_5E } from './elanDuDuel.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { poserLElan } from '../engine/elan';
import { openRoundEndCascade } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { combatAdvanceBlocked } from './combatGate';
import { tientLeTour } from './monde/combatants';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { bus, EVT } from './bus';
import { applyOps } from '../engine/ops';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { indiceDePeur, sousPeur } from '../engine/psychology';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { COND } from '../engine/etatsNommes';

afterEach(() => { vi.restoreAllMocks(); });

/** Un Talent de fixture porteur du Chef de guerre à son cœur 5e, apte tant qu'il n'est ni Brisé, ni Inconscient, ni
 *  sujet à la Peur. CRB 021 l.720 */
const CHEF = idDeFixture('talent', 'chef-de-guerre');
const APTE = { kind: 'not', of: { kind: 'any', of: [
  { kind: 'compare', subject: { who: 'target', etat: 'brise' }, op: '>=', value: 1 },
  { kind: 'compare', subject: { who: 'target', etat: 'inconscient' }, op: '>=', value: 1 },
  { kind: 'has', who: 'target', what: 'psych', ref: { id: 'peur' } },
] } };
const TALENT_CHEF = {
  id: CHEF, type: 'talents', label: 'Chef de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 1,
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, chefDeGuerre: { kind: 'resiste', resiste: { id: 'peur' }, valideSi: APTE } }],
};
const CHEF_5E = avecLesConditions(catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [TALENT_CHEF] }), ['empoisonne', 'sonne']);
const CHEF_4E = catalogueDuDuel({ regles: {} }, { talents: [TALENT_CHEF] });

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
    applyOps(vif(c), [{ op: 'condition', id: { id: COND.brise }, value: n }], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
  };
  const offres = (c: Combatant, actionId: string) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.actionId === actionId);
  };
  /** Le Test de Commandement ouvert, jeté au résultat `d100` et validé ; rend son DR. */
  function jeterLeTest(d100: number): number {
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', d100, idDuTest(banc.getState()));
    const sl = testOuvert(banc.getState())!.sl;
    banc.getState().jetValider('cascade');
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
      expect(testOuvert(banc.getState())?.sujet.skill?.id, 'prémisse : le Test de Commandement').toBe('commandement');
      const sl = jeterLeTest(1);
      const total = 1 + Math.max(0, sl - 1);
      expect(total, 'prémisse : un excédent au-delà de l’allié choisi').toBeGreaterThan(1);
      expect([stacks(vif(A), COND.brise), stacks(vif(B), COND.brise)]).toEqual([0, Math.max(0, 5 - (total - 1))]);
    });

    it('un allié seulement Paniqué se choisit, et prend un retrait comme un Brisé (EER 084 l.77-85)', () => {
      const { H: [M, A, B] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B')], 1);
      vif(M).characteristics.sociabilite = 70;
      poserLEtat(vif(A), 'panique', 1, banc.getState().catalogue);
      briser(B, 1);
      banc.getState().encourager(A.id, COND.brise);
      expect(jeterLeTest(60), 'prémisse : un seul retrait').toBe(1);
      expect([stacks(vif(A), 'panique'), stacks(vif(B), COND.brise)]).toEqual([0, 1]);
    });

    it('la voix qui ne crie plus : dans le bruit, qui rate sa Perception n’entend pas (VDM 43 l.23)', () => {
      const encourage = (dansLeBruit: object | undefined, d100: number) => {
        const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
        applyOps(vif(M), [{ op: 'porteeDeVoix', facteur: 0.9, ...(dansLeBruit ? { dansLeBruit } : {}), durationRounds: 5 } as never], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
        briser(A, 1);
        imposerLesD100(d100);
        banc.getState().encourager(A.id, COND.brise);
        vi.restoreAllMocks();
        jeterLeTest(1);
        return stacks(vif(A), COND.brise);
      };
      const accessible = { skill: { id: 'perception' }, sense: 'ouie', difficulty: 'accessible' };
      expect([encourage(accessible, 100), encourage(accessible, 1), encourage(undefined, 100)]).toEqual([1, 0, 0]);
      // Une rangée fictive, d'autres valeurs : aucun code.
      expect([encourage({ skill: { id: 'calme' }, difficulty: 'impossible' }, 60), encourage({ skill: { id: 'calme' }, difficulty: 'tresFacile' }, 60)]).toEqual([1, 0]);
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
      expect(testOuvert(banc.getState())).toBeNull();
    });
  });

  describe('Intimider (CRB 037 l.31-37)', () => {
    it('réussi contre un adversaire : il a Peur de l’intimidateur, d’Indice 1 plus 1 par DR après le premier', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      imposerLesD100(96, 1);
      banc.getState().tenterDIntimider('intimider', E.id);
      const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
      expect([etape.difficulty, etape.meta?.opposed?.attackerId], 'contre le Calme de la cible').toEqual(['intermediaire', E.id]);
      banc.getState().jetLancer('cascade', etape.id);
      const jete = banc.getState().pendingCascade!.participants.find((s) => s.id === etape.id)!;
      banc.getState().jetValider('cascade');
      const ecart = jete.result!.sl - etape.meta!.opposed!.aT.sl;
      expect(peurs(E)).toEqual([[H.id, 1 + Math.max(0, ecart - 1)]]);
    });

    it('raté : aucune Peur, et c’est la cible qui tient bon, au-dessus d’elle', () => {
      const { E: [E] } = combat([herosDeLElan()], 1), dits: unknown[] = [], fin = bus.on(EVT.ANIM_FLOAT, ({ to, kind }) => { dits.push([to, kind]); });
      imposerLesD100(1, 96);
      banc.getState().tenterDIntimider('intimider', E.id);
      const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
      banc.getState().jetLancer('cascade', etape.id);
      banc.getState().jetValider('cascade');
      fin();
      expect(peurs(E)).toEqual([]);
      expect(dits).toEqual([[E.id, 'defense']]);
    });

    /** MUTATION : `ouvrirLEtape` sur le choix de `startIntimider` (`noyau/influenceAuCombat.ts`) — rouge. */
    it('en cadence Rapide, le choix de la cible attend le joueur (#7103)', () => {
      combat([herosDeLElan()], 2);
      try {
        setCadence('rapide');
        banc.getState().tenterDIntimider('intimider');
        banc.reprendreLesEnAttente();
        const choix = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'cibleDIntimidation');
        expect([choix?.kind, choix?.chosen, willAutoResolve(banc.getState())]).toEqual(['cibleDIntimidation', undefined, false]);
      } finally { resetCadence(); }
    });

    it('le groupe : Difficile, opposé au plus faible Calme sans chef qui le mène, la Peur sur chacun', () => {
      const { H: [H], E } = combat([herosDeLElan()], 2);
      vif(E[1]).skills = [...vif(E[1]).skills, { id: 'calme', characteristic: 'force-mentale', advances: -20 }];
      banc.getState().tenterDIntimider('intimider');
      const choix = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'cibleDIntimidation')!;
      expect(choix.options!.map((o) => o.key), 'chaque adversaire, puis la bande').toEqual([E[0].id, E[1].id, 'bande:ennemis']);
      imposerLesD100(96, 1);
      banc.getState().jetRegler('cascade', 'choix', 'bande:ennemis', choix.id);
      banc.getState().jetValider('cascade');
      const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
      expect([etape.difficulty, etape.meta?.opposed?.attackerId]).toEqual(['difficile', E[1].id]);
      banc.getState().jetLancer('cascade', etape.id);
      banc.getState().jetValider('cascade');
      expect(E.map((e) => peurs(e).length)).toEqual([1, 1]);
      void H;
    });
  });

  describe('Chef de guerre (CRB 021 l.720 ; A52, A53, A55)', () => {
    /** Le meneur `M` porteur du Talent fixture, au Commandement nu de 70, face au Calme nu de 40 de ses alliés. */
    function chef(M: Combatant): void {
      apprendre(vif(M), CHEF);
      vif(M).characteristics.sociabilite = 70;
    }
    /** Les lignes du Chef de guerre fondues au Test de Peur de `c` (Peur posée par `E`, passe de fin de Round). */
    function ligneDuChef(c: Combatant, E: Combatant): number[] {
      applyOps(vif(c), [{ op: 'beginPsych', psychType: { id: 'peur' }, sourceId: E.id, indice: 2 }], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
      banc.setState({ battle: { ...banc.getState().battle!, round: 2 }, pendingCascade: null });
      openRoundEndCascade(banc.getState, banc.setState);
      const rangee = (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'psychologieDeCombat')
        .flatMap((s) => s.participants ?? []).find((p) => p.id === c.id);
      expect(rangee, 'prémisse : le Test de Peur de l’allié').toBeDefined();
      return (rangee!.mods ?? []).filter((m) => m.label === 'Chef de la fixture').map((m) => m.value);
    }
    const lier = (c: Combatant, M: Combatant): void => {
      applyOps(vif(c), [{ op: 'teamCommander', commanderId: M.id }], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
    };

    it('5e : l’allié encouragé résiste à la Peur par le Commandement nu du chef, l’écart nommé au Talent', () => {
      const { H: [M, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1, CHEF_5E);
      chef(M);
      briser(A, 1);
      banc.getState().encourager(A.id, COND.brise);
      jeterLeTest(1);
      expect(vif(A).commandePar).toEqual([M.id]);
      expect(ligneDuChef(A, E)).toEqual([30]);
    });

    it('5e : le chef Brisé, ou sujet à la Peur, ne prête plus son Commandement', () => {
      const { H: [M, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1, CHEF_5E);
      chef(M);
      lier(A, M);
      briser(M, 1);
      expect(ligneDuChef(A, E), 'Brisé').toEqual([]);
      const autre = combat([herosDeLElan(), herosDeLElan('A')], 1, CHEF_5E);
      const [M2, A2] = autre.H;
      chef(M2);
      lier(A2, M2);
      applyOps(vif(M2), [{ op: 'beginPsych', psychType: { id: 'peur' }, sourceId: autre.E[0].id, indice: 1 }], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
      expect(ligneDuChef(A2, autre.E[0]), 'sujet à la Peur').toEqual([]);
    });

    it('5e : Encourager ne lie un autre allié que s’il lui retire un Brisé (A53)', () => {
      const { H: [M, A, B] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B')], 1, CHEF_5E);
      chef(M);
      briser(A, 1);
      briser(B, 1);
      banc.getState().encourager(A.id, COND.brise);
      expect(jeterLeTest(60), 'prémisse : un seul Brisé retiré').toBe(1);
      expect([vif(A).commandePar, vif(B).commandePar, stacks(vif(B), COND.brise)]).toEqual([[M.id], undefined, 1]);
    });

    it('5e : Transmettre le Momentum lie l’allié qui le reçoit (A53)', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, CHEF_5E);
      chef(M);
      poserLElan(vif(M), 1);
      banc.getState().transmettreLeMomentum(A.id);
      jeterLeTest(1);
      expect(vif(A).commandePar).toEqual([M.id]);
    });

    it('5e : le Calme que l’allié oppose à Intimider prend le Commandement du chef (A55)', () => {
      /** La cible du Test figé que la recrue `R` oppose à l'Intimidation du héros, liée ou non à son chef `C`. */
      const cible = (lie: boolean): number => {
        const { H: [H], E: [C, R] } = combat([herosDeLElan()], 2, CHEF_5E);
        chef(C);
        if (lie) lier(R, C);
        banc.getState().tenterDIntimider('intimider', R.id);
        const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
        void H;
        return (etape.meta!.opposed as { aT: { target: number } }).aT.target;
      };
      expect(cible(true) - cible(false)).toBe(40);
    });

    it('témoin 4e : le Talent ne prête rien, le lien posé', () => {
      const { H: [M, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1, CHEF_4E);
      chef(M);
      lier(A, M);
      expect(ligneDuChef(A, E)).toEqual([]);
    });
  });

  describe('l’IA (CRB 037 l.27-33)', () => {
    /** Le tour de l'ennemi `E`, que l'IA conduit, aux dés de combat posés sur `d`, joué jusqu'à une fenêtre ou la main passée. */
    function tourDeLIA(E: Combatant, d: number): void {
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: false, movementUsed: 0 } });
      deDeCombat(d);
      runEnemyAI(banc.getState, banc.setState, E.id);
      banc.jusquA((s) => combatAdvanceBlocked(s) || !tientLeTour(s.battle, E.id));
    }

    it('l’ennemi encourage l’allié Brisé à portée de voix avant son Action', () => {
      const { E: [C, R] } = combat([herosDeLElan()], 2);
      briser(R, 1);
      tourDeLIA(C, 1);
      banc.abandonner();
      expect(stacks(vif(R), COND.brise)).toBe(0);
    });

    it('l’ennemi encourage l’allié seulement Paniqué (EER 084 l.77-85)', () => {
      const { E: [C, R] } = combat([herosDeLElan()], 2);
      poserLEtat(vif(R), 'panique', 1, banc.getState().catalogue);
      tourDeLIA(C, 1);
      banc.abandonner();
      expect(stacks(vif(R), 'panique')).toBe(0);
    });

    it('l’ennemi dont l’Intimidation passe sa frappe intimide sa cible', () => {
      // Le héros au Calme fragile, un autre ennemi pour profiter de sa Peur.
      const { H: [H], E: [C] } = combat([herosDeLElan()], 2);
      Object.assign(vif(C).characteristics, { force: 70, 'capacite-de-combat': 5 });
      vif(H).characteristics['force-mentale'] = 5;
      vif(C).skills = [{ id: 'intimidation', advances: 30 }] as never;
      tourDeLIA(C, 1);
      const [defense] = banc.getState().pendingCascade!.participants;
      expect([defense.kind, defense.actorId, defense.result, peurs(H)], 'le tour attend le Calme du héros').toEqual(['defenseDIntimidation', H.id, null, []]);
      banc.getState().jetLancer('cascade', defense.id);
      banc.getState().jetValider('cascade');
      banc.jusquA((s) => !tientLeTour(s.battle, C.id));
      expect(tientLeTour(banc.getState().battle, C.id), 'puis la main passe').toBe(false);
      banc.abandonner();
      expect(peurs(H).map(([source]) => source)).toEqual([C.id]);
    });

    it('Intimider se ferme sans adversaire en vue debout', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      expect(offres(H, 'intimider').map((o) => o.gate.ok), 'prémisse : ouvert').toEqual([true]);
      vif(E).dead = true;
      expect(offres(H, 'intimider').map((o) => o.gate)).toEqual([{ ok: false, reason: { motif: 'noIntimiderTarget' } }]);
    });
  });
});
