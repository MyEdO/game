/**
 * Distract (CRB 021 l.199), Feint (CRB 021 l.262) et Drilled (CRB 021 l.228) sous le cœur `5e` (#6163), joués sous le jeu
 * des tests 5e (`JEU_DE_TEST_5E`) ; la forme du LDB de Distraire (LDB 10 l.362) reste au cœur 4e.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, JEU_DE_TEST_5E, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { MELEE, donnerUnTourNeuf, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { apprendre, combatDeLElan, herosDeLElan, DUEL_5E, catalogueDuDuel, FEINTE, INTUITION, RANG } from './elanDuDuel.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { finalizeBattle } from './combat/victoire';
import { jouerLaRuse } from './battement';
import { departLibre } from './combat/desengagement';
import { offresDeLActif } from './verbesDeLaBarre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { campGain } from './combat/advantagePool';
import { avantageDuTest } from '../engine/reverseToken';
import { applyOps } from '../engine/ops';
import { cibleDuTest } from '../engine/tests';
import { elanDe, poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { setEngaged } from '../engine/engagement';
import { effetActif } from '../engine/conditions';
import { EFFET_DISTRAIT } from '../engine/effetsActifs';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { etapeTenue } from './rompreLeContact.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';


/** Le Talent de Distraire de la fixture : sa forme du LDB, et sa variante du cœur 5e. LDB 10 l.362 ; CRB 021 l.199 */
const DISTRAIRE = 'distraire-de-la-fixture';
const TALENT_DISTRAIRE = {
  id: DISTRAIRE, type: 'talents', label: 'Distraire de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 1,
  combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'calme' } } },
  effects: [{ trigger: 'onRuse', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetDurable', effet: 'distrait', durationRounds: 2, finDeRencontre: true }] } } }],
  variants: [{
    when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 },
    combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }, { id: 'representation' }, { id: 'escamotage' }], contre: { id: 'perception' }, range: 2 } },
    effects: [{ trigger: 'onRuse', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetDurable', effet: 'distrait', jusquALaFinDuProchainTour: true }, { op: 'spendAdvantage' }] } } }],
  }],
};
/** Le catalogue du jeu des tests sous `composition`, le Talent de Distraire de la fixture et les Talents `ajouts` posés. */
const catalogueDuDistraire = (composition: Catalogue['composition'] = { regles: {} }, ...ajouts: object[]): Catalogue =>
  catalogueDuDuel(composition, { talents: [TALENT_DISTRAIRE, ...ajouts] });
const DISTRAIRE_5E = catalogueDuDistraire(JEU_DE_TEST_5E.composition);
const DISTRAIRE_4E = catalogueDuDistraire();

afterEach(() => { vi.restoreAllMocks(); });

describe('Distract, Feint et Drilled au cœur 5e', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
  /** Le combat de fixture ouvert sous `cat`, réduit au groupe `party` et à `n` ennemis
   *  (`combatDeLElan`), joué dans l'ordre des héros puis des ennemis à chaque Round. */
  function combat(party: Combatant[], n: number, cat: Catalogue): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat });
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = combatDeLElan(banc, testScene(), party, n);
    const order = [...H, ...E].map((c) => c.id);
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
    return { H, E };
  }
  /** Le Turn courant finit ; la pause de début de Round, s'il en ouvre une, se valide. */
  const finDuTour = (): void => {
    advanceTurn(banc.getState, banc.setState);
    if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
  };
  const offre = (c: Combatant, actionId: string) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === actionId);
  };
  const distrait = (c: Combatant) => effetActif(vif(c), EFFET_DISTRAIT);
  /** L'étape du Test de Distraire de la cascade ouverte (`tenterUneRuse`). */
  const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'ruse');

  describe('Distract (CRB 021 l.199)', () => {
    /** L'actif, porteur du Talent, distrait E par un Test opposé que `gagne` décide : la Perception de E se jette à l'ouverture,
     *  puis le Test de l'actif. */
    function distraire(E: Combatant, gagne: boolean): void {
      imposerLesD100(gagne ? 96 : 2, gagne ? 2 : 96);
      banc.getState().tenterUneRuse('distraire', E.id);
      banc.getState().jetLancer('cascade', etape()!.id);
      banc.getState().jetValider('cascade');
      vi.restoreAllMocks();
    }

    it('gagné : la cible perd le Momentum, ne le regagne pas et ne fait aucun Test avec l’Advantage', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_5E);
      apprendre(vif(H), DISTRAIRE);
      poserLElan(vif(E), 1);
      const RAGOT = { skill: { id: 'ragot' } } as const;
      applyOps(vif(E), [{ op: 'grantReverseToken', skill: { id: 'ragot' }, sens: 'avantage', illimite: true }], { auteurId: null, idNeuf: idsDeTest, catalogue: DISTRAIRE_5E, label: 'Source' });
      expect(avantageDuTest(vif(E), RAGOT, 71, cibleDuTest(50), DISTRAIRE_5E), 'témoin : le Test de E a l’Advantage').not.toBeNull();
      distraire(E, true);
      expect(distrait(E)?.duration, 'jusqu’à la fin du prochain Turn de H').toEqual({ scale: 'tours', par: H.id, left: 2 });
      expect(elanDe(vif(E)), 'le Momentum perdu').toBe(0);
      expect(campGain(banc.getState, vif(E), 1, 'commandementDuCRB'), 'aucun regain').toBeNull();
      expect(elanDe(vif(E))).toBe(0);
      expect(avantageDuTest(vif(E), RAGOT, 71, cibleDuTest(50), DISTRAIRE_5E), 'aucun Test avec l’Advantage').toBeNull();
    });

    it('le meilleur des Tests du Talent est mené par défaut, une Spécialisation possédée par Test (CRB 021 l.199)', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_5E);
      apprendre(vif(H), DISTRAIRE);
      vif(H).skills = [...vif(H).skills.filter((s) => !['athletisme', 'representation', 'escamotage'].includes(s.id)),
        { id: 'athletisme', advances: 0 }, { id: 'representation', spec: 'jonglage', advances: 40 }, { id: 'escamotage', advances: 1 }] as Combatant['skills'];
      banc.getState().tenterUneRuse('distraire', E.id);
      expect(etape()?.teste).toEqual({ skill: { id: 'representation', spec: 'jonglage' } });
    });

    it('perdu : rien', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_5E);
      apprendre(vif(H), DISTRAIRE);
      poserLElan(vif(E), 1);
      distraire(E, false);
      expect([distrait(E), elanDe(vif(E))]).toEqual([undefined, 1]);
    });

    it('l’effet dure jusqu’à la fin du prochain Turn du porteur : la fin du Turn de la cible ne compte pas', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_5E);
      apprendre(vif(H), DISTRAIRE);
      distraire(E, true);
      finDuTour();
      expect(distrait(E)?.duration, 'la fin du Turn de H').toEqual({ scale: 'tours', par: H.id, left: 1 });
      expect(banc.getState().battle!.order[banc.getState().battle!.turn], 'prémisse : le Turn de E').toBe(E.id);
      finDuTour();
      expect(distrait(E)?.duration, 'la fin du Turn de E ne compte pas').toEqual({ scale: 'tours', par: H.id, left: 1 });
      expect(banc.getState().battle!.order[banc.getState().battle!.turn], 'prémisse : le Turn de H au Round suivant').toBe(H.id);
      finDuTour();
      expect(distrait(E), 'échu à la fin du prochain Turn de H').toBeUndefined();
    });

    it('le Turn sauté du porteur mis hors de combat compte comme sa fin', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1, DISTRAIRE_5E);
      apprendre(vif(H), DISTRAIRE);
      distraire(E, true);
      finDuTour();
      expect(distrait(E)?.duration, 'prémisse').toEqual({ scale: 'tours', par: H.id, left: 1 });
      vif(H).outOfRencontre = true;
      const round = banc.getState().battle!.round;
      for (let i = 0; i < 6 && distrait(E) && !banc.getState().battle!.over; i++) {
        draineCascade(banc.getState, 30);
        if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
        else advanceTurn(banc.getState, banc.setState);
      }
      expect([distrait(E), banc.getState().battle!.round - round], 'échu au Turn sauté de H, au Round suivant').toEqual([undefined, 1]);
    });

    it('à plus de 2 yards, aucun adversaire à distraire', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_5E);
      apprendre(vif(H), DISTRAIRE);
      expect(offre(H, 'distraire')?.gate.ok, 'au contact').toBe(true);
      vif(E).pos = { x: vif(H).pos!.x + 3, y: vif(H).pos!.y };
      expect(offre(H, 'distraire')?.gate.ok, 'à 3 cases').toBe(false);
    });

    it('au cœur 4e, la forme du LDB : Athlétisme contre Calme, l’effet jusqu’à la fin du prochain Round, l’Avantage au vainqueur (LDB 10 l.362 ; LDB 14 l.206, l.217)', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_4E);
      apprendre(vif(H), DISTRAIRE);
      poserLElan(vif(E), 1);
      vif(E).pos = { x: vif(H).pos!.x + 3, y: vif(H).pos!.y };
      imposerLesD100(96, 2);
      banc.getState().tenterUneRuse('distraire', E.id);
      expect([etape()?.teste, etape()?.meta?.opposed?.test], 'Athlétisme contre Calme').toEqual([{ skill: { id: 'athletisme' } }, { skill: { id: 'calme' } }]);
      banc.getState().jetLancer('cascade', etape()!.id);
      banc.getState().jetValider('cascade');
      expect([distrait(E)?.duration, distrait(E)?.source, elanDe(vif(E))]).toEqual([{ scale: 'rounds', left: 2 }, { kind: 'talent', id: DISTRAIRE }, 0]);
    });

    it('au cœur 4e sous l’Avantage de groupe, l’op `spendAdvantage` d’un Talent déclenché par le Distraire vide la réserve du camp de la cible (AA 84 l.24, l.29)', () => {
      const depense = { id: 'depense-de-test', type: 'talents', label: 'Dépense de test', source: { book: 'livre-de-base', page: 1 }, max: 1,
        effects: [{ trigger: 'onRuse', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'spendAdvantage' }] } } }] };
      const cat = catalogueDuDistraire({ regles: { 'combat-aa-avantage-groupe': true } }, depense);
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, cat);
      apprendre(vif(H), DISTRAIRE);
      apprendre(vif(H), depense.id);
      banc.setState({ battle: { ...banc.getState().battle!, advantagePools: { groupe: 1, ennemis: 2 } } });
      distraire(E, true);
      expect([!!distrait(E), banc.getState().battle!.advantagePools]).toEqual([true, { groupe: 2, ennemis: 0 }]);
    });

    it('au cœur 4e, le héros distrait sort du combat sans l’effet (LDB 10 l.362)', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DISTRAIRE_4E);
      apprendre(vif(E), DISTRAIRE);
      jouerLaRuse(banc.getState, banc.setState, vif(E), vif(H), 'distraire', { gagne: true, marge: 1 });
      expect(distrait(H)?.duration, 'prémisse : H distrait').toEqual({ scale: 'rounds', left: 2 });
      finalizeBattle(banc.getState, banc.setState);
      expect(banc.getState().party.find((h) => h.id === H.id)?.activeEffects ?? [], 'rendu au groupe sans l’effet').toEqual([]);
    });
  });

  describe('Feint (CRB 021 l.262)', () => {
    /** H, porteur du Talent, Engagé avec E, attaque E au contact. */
    function attaquer(H: Combatant, E: Combatant): void {
      setEngaged(vif(H), vif(E));
      vif(H).weapons = [MELEE];
      cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
      expect(attaqueEnCours(banc.getState())?.targetId, 'prémisse : l’attaque de E').toBe(E.id);
    }

    it('feintée, la cible ne se défend qu’en Intuition, au jet comme à sa relance', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
      apprendre(vif(H), FEINTE);
      poserLElan(vif(H), 1);
      attaquer(H, E);
      banc.getState().jetRegler('cascade', 'feinte', true, idDeLAttaque(banc.getState()));
      imposerLesD100(96);
      lancerLAttaque(banc.getState());
      vi.restoreAllMocks();
      expect(attaqueEnCours(banc.getState())?.result?.defenderDetail?.label, 'au jet').toBe(INTUITION.label);
      const jet = attaqueEnCours(banc.getState())?.result;
      vif(H).fortune = 1;
      banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState()));
      expect(attaqueEnCours(banc.getState())?.result, 'prémisse : relancé').not.toBe(jet);
      expect(attaqueEnCours(banc.getState())?.result?.defenderDetail?.label, 'à la relance').toBe(INTUITION.label);
    });

    it('feintée et battue en Intuition, la cible garde la Peur que son Intimidation a causée (LDB 09 l.287)', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
      apprendre(vif(H), FEINTE);
      poserLElan(vif(H), 1);
      applyOps(vif(H), [{ op: 'beginPsych', psychType: { id: 'peur' }, sourceId: E.id, cause: { id: 'intimider' }, indice: 1 }], { auteurId: null, idNeuf: idsDeTest, catalogue: DUEL_5E });
      attaquer(H, E);
      banc.getState().jetRegler('cascade', 'feinte', true, idDeLAttaque(banc.getState()));
      imposerLesD100(1, 99);
      lancerLAttaque(banc.getState());
      vi.restoreAllMocks();
      const res = attaqueEnCours(banc.getState())?.result;
      expect([res?.hit, res?.defenderDetail?.competenceSubstituee?.id], 'prémisse : la défense en Intuition battue').toEqual([true, INTUITION.id]);
      banc.getState().jetValider('cascade');
      banc.jusquA((s) => !attaqueEnCours(s));
      expect((vif(H).psychState ?? []).map((p) => [p.sourceId, p.cause])).toEqual([[E.id, 'intimider']]);
    });

    it.each<[string, number, number]>([['sans Momentum', 0, 0], ['quand la cible a le Momentum', 1, 1]])('pas de feinte %s', (_nom, porteur, cible) => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
      apprendre(vif(H), FEINTE);
      poserLElan(vif(H), porteur);
      poserLElan(vif(E), cible);
      attaquer(H, E);
      banc.getState().jetRegler('cascade', 'feinte', true, idDeLAttaque(banc.getState()));
      expect(attaqueEnCours(banc.getState())?.feinte).toBeUndefined();
    });

    it.each<[string, number, boolean]>([['moindre', 5, true], ['supérieure', 95, false]])('l’IA feinte quand l’Intuition de la cible est %s à sa meilleure défense', (_nom, initiative, feinte) => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
      apprendre(vif(E), FEINTE);
      poserLElan(vif(E), 1);
      vif(H).characteristics.initiative = initiative;
      vif(E).weapons = [MELEE];
      setEngaged(vif(H), vif(E));
      donnerUnTourNeuf(banc, E.id);
      runEnemyAI(banc.getState, banc.setState, E.id);
      for (let i = 0; i < 6 && banc.enAttente() && !defenseEnCours(banc.getState()); i++) banc.reprendreLesEnAttente();
      const pd = defenseEnCours(banc.getState());
      expect(pd, 'prémisse : la fenêtre de Défense de H').not.toBeNull();
      expect([pd?.feinte, pd?.feinte ? pd.competenceSubstituee?.id : undefined]).toEqual(feinte ? [true, INTUITION.id] : [undefined, undefined]);
    });
  });

  describe('Drilled (CRB 021 l.228)', () => {
    it('l’allié se désengage librement de l’adversaire avec qui le porteur est aussi Engagé', () => {
      const { H: [A, D], E: [E1] } = combat([herosDeLElan(), herosDeLElan('D')], 2, DUEL_5E);
      apprendre(vif(D), RANG);
      setEngaged(vif(A), vif(E1));
      setEngaged(vif(D), vif(E1));
      expect(departLibre({ active: vif(A), battle: banc.getState().battle!, scene: banc.getState().scene }, DUEL_5E), 'son départ est libre').toBe(true);
      banc.getState().rompreLEngagement();
      expect([banc.getState().pendingCascade, vif(A).engagedWith ?? []], 'couvert, il part sans Test').toEqual([null, []]);
    });

    it.each([[90, 10], [10, 90]])('Engagé avec E1 couvert (CC %i) et E2 (CC %i), il quitte E1 librement et ne se Désengage que de E2 (CRB 035 l.47)', (cc1, cc2) => {
      const { H: [A, D], E: [E1, E2] } = combat([herosDeLElan(), herosDeLElan('D')], 2, DUEL_5E);
      apprendre(vif(D), RANG);
      vif(E1).characteristics['capacite-de-combat'] = cc1;
      vif(E2).characteristics['capacite-de-combat'] = cc2;
      setEngaged(vif(A), vif(E1));
      setEngaged(vif(A), vif(E2));
      setEngaged(vif(D), vif(E1));
      banc.getState().rompreLEngagement();
      expect([etapeTenue(banc.getState(), 'desengagement')?.meta?.choiceTargetId, vif(A).engagedWith]).toEqual([E2.id, [E2.id]]);
    });

    it('le porteur perd le Momentum et le donne à ses seuls alliés au contact qui ont le Talent', () => {
      const { H: [D, A, B, C] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B'), herosDeLElan('C')], 1, DUEL_5E);
      for (const c of [D, A, C]) apprendre(vif(c), RANG);
      vif(A).pos = { x: vif(D).pos!.x, y: vif(D).pos!.y + 1 };
      vif(B).pos = { x: vif(D).pos!.x - 1, y: vif(D).pos!.y };
      vif(C).pos = { x: vif(D).pos!.x - 4, y: vif(D).pos!.y + 4 };
      poserLElan(vif(D), 1);
      expect(offre(D, 'momentum-au-rang')?.gate.ok, 'offerte').toBe(true);
      banc.getState().transmettreLeMomentumAuRang();
      expect([D, A, B, C].map((c) => elanDe(vif(c)))).toEqual([0, 1, 0, 0]);
    });

    it.each<[string, number, boolean]>([['sans Momentum', 0, true], ['sans allié du rang', 1, false]])('pas d’offre %s', (_nom, momentum, rang) => {
      const { H: [D, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, DUEL_5E);
      apprendre(vif(D), RANG);
      if (rang) apprendre(vif(A), RANG);
      vif(A).pos = { x: vif(D).pos!.x, y: vif(D).pos!.y + 1 };
      poserLElan(vif(D), momentum);
      expect(offre(D, 'momentum-au-rang')).toBeUndefined();
    });
  });
});
