/**
 * Intimider, Encourager, Seigneur de guerre et le transfert d'Avantage au cœur `4e` (#6165), joués sous le jeu des tests
 * 4e (`DUEL_4E`), depuis le LDB, chacun avec son témoin `5e` (`DUEL_5E`) : LDB 09 l.124-128, l.204-207, l.273, l.287 ;
 * LDB 10 l.1075-1081 ; LDB 14 l.206 ; LDB 21 l.9 ; LDB 85 l.179 ; M1, M3 de #6901.
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { bus, EVT } from './bus';
import { apprendre, catalogueDuDuel, combatDeLElan, herosDeLElan, DUEL_4E, DUEL_5E } from './elanDuDuel.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { advanceTurn, openRoundEndCascade } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { actionGate } from './actionRegistry';
import { offresDeLActif } from './verbesDeLaBarre';
import { combatAdvanceBlocked } from './combatGate';
import { tientLeTour } from './monde/combatants';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { runCascadeImmediate } from './piloteDeCascade';
import { cleDeFixture } from './noyau.testkit';
import type { CascadeStep } from './pendings/cascade';
import { cibleDuTest, contexteTenu, evaluateTest } from '../engine/tests';
import { fixtureText } from '../i18n/fixtureText';
import { applyOps } from '../engine/ops';
import { estUneVraieArme } from '../engine/items/armesDuPorteur';
import { indiceDePeur, sousPeur } from '../engine/psychology';
import { bonusDeForce } from '../engine/characteristics';
import { passerLeRoundDesInfluences } from '../engine/influence';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { openSkillTest } from './effets/testDuFlux';
import { combatConditionCtx } from './combat/flowEval';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { IdDIntimidation } from './designations';
import { startIntimider } from './influenceAuCombat';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, monterLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { PASSE } from './laissezPasser.testkit';
import { COND } from '../engine/etatsNommes';
import { stacks } from '../engine/pionsDEtat';

afterEach(() => { vi.restoreAllMocks(); });

/** Un Talent de fixture porteur du Seigneur de guerre : son Niveau au DR du Test de Force Mentale à son cœur 4e, la Peur
 *  résistée par le Commandement du chef à son cœur 5e. LDB 10 l.1081 ; CRB 021 l.720 */
const SEIGNEUR = idDeFixture('talent', 'seigneur-de-la-fixture');
const TALENT_SEIGNEUR = {
  id: SEIGNEUR, type: 'talents', label: 'Seigneur de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 3,
  chefDeGuerre: { kind: 'niveauAuDR', niveauAuDR: 'force-mentale' },
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, chefDeGuerre: { kind: 'resiste', resiste: { id: 'peur' }, valideSi: { kind: 'not', of: { kind: 'any', of: [] } } } }],
};
const SEIGNEUR_4E = catalogueDuDuel({ regles: {} }, { talents: [TALENT_SEIGNEUR] });
const SEIGNEUR_5E = catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [TALENT_SEIGNEUR] });

/** Un Talent de fixture qui décide une fois par séance l'issue d'un Test contre un Trait Psychologique. HEPG 17 l.21 */
const IMPERTURBABLE = idDeFixture('talent', 'imperturbable');
const TALENT_IMPERTURBABLE = {
  id: IMPERTURBABLE, type: 'talents', label: 'Imperturbable de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 1,
  passive: [{ op: 'issueDeSeance', issues: ['reussite', 'echec'], moment: 'toutMoment', contexte: 'psych' }],
};
const SENSIBLE = idDeFixture('talent', 'sensible');
const TALENT_SENSIBLE = {
  id: SENSIBLE, type: 'talents', label: 'Sensible de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, max: 1,
  passive: [{ op: 'testMod', amount: -2, unite: 'dr', contexte: 'psych' }],
};
const IMPERTURBABLE_4E = catalogueDuDuel({ regles: {} }, { talents: [TALENT_IMPERTURBABLE, TALENT_SENSIBLE] });
const IMPERTURBABLE_5E = catalogueDuDuel({ regles: {}, coeur: '5e' }, { talents: [TALENT_IMPERTURBABLE] });

describe('Commandement et Intimidation en combat au cœur 4e', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
  function combat(party: Combatant[], n: number, cat: Catalogue = DUEL_4E, desFixes = false): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat, desFixes });
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = combatDeLElan(banc, testScene(), party, n);
    const order = [...H, ...E].map((c) => c.id);
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
    return { H, E };
  }
  const poser = (c: Combatant, ops: object[]): void => {
    applyOps(vif(c), ops as never, { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
  };
  const effrayer = (c: Combatant, source: Combatant): void => poser(c, [{ op: 'beginPsych', psychType: { id: 'peur' }, sourceId: source.id, indice: 2 }]);
  /** La Peur que l'action `cause` de `source` a posée sur `c`, d'Indice `indice` quand il est nommé. */
  const effrayerPar = (c: Combatant, source: Combatant, cause: string, indice?: number): void =>
    poser(c, [{ op: 'beginPsych', psychType: { id: 'peur' }, sourceId: source.id, cause: { id: cause }, ...(indice !== undefined ? { indice } : {}) }]);
  /** Chaque Peur de `c` : sa source, sa cause, son Indice. */
  const causes = (c: Combatant) => (vif(c).psychState ?? []).filter(sousPeur).map((p) => [p.sourceId, p.cause, p.indice]);
  /** Le Test de scène ouvert, jeté au résultat `d100` et validé ; rend son DR. */
  function jeterLeTest(d100: number): number {
    imposerLesD100(d100);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    const sl = testOuvert(banc.getState())!.sl;
    banc.getState().jetValider('cascade');
    return sl;
  }
  const peurs = (c: Combatant) => (vif(c).psychState ?? []).filter(sousPeur).map((p) => [p.sourceId, indiceDePeur(p)]);
  const encouragements = (c: Combatant) => (vif(c).activeEffects ?? []).filter((e) => e.testModContexte === 'psych').map((e) => e.testMod);
  /** L'étape de l'action d'intimidation `action` ouverte contre `foeId`, jetée et validée ; rend l'étape et le DR net de
   *  l'opposition. */
  function intimider(foeId: string, action: IdDIntimidation = 'intimider'): { opposant: string | undefined; cibles: string[]; difficulty: string | undefined; net: number } {
    banc.getState().tenterDIntimider(action, foeId);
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

  describe('Intimider (LDB 09 l.273, l.287 ; LDB 14 l.206)', () => {
    it('4e : opposé au meilleur Calme en vue, la Peur d’Indice 1 sur Bonus de Force + DR cibles, l’adversaire choisi d’abord, +1 Avantage au gagnant', () => {
      const { H: [H], E } = combat([herosDeLElan()], 3);
      vif(E[2]).skills = [...vif(E[2]).skills, { id: 'calme', characteristic: 'force-mentale', advances: 20 }];
      vif(H).characteristics.force = 10;
      imposerLesD100(50, 1);
      const { opposant, cibles, difficulty, net } = intimider(E[1].id);
      expect(banc.getState().battle!.log.some((e) => e.actorId === H.id && e.targetId === opposant && e.entite?.id === 'intimider')).toBe(true);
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

    /** L'attaque de `E` sur `H`, que `H` défend par sa Compétence sociale `competence` au résultat `d100`. */
    function defendre(E: Combatant, H: Combatant, d100: number, competence: string): void {
      monterLaDefense(banc.getState, banc.setState, {
        attackerId: E.id, defenderId: H.id, weapon: vif(E).weapons[0], location: null,
        atk: { roll: 35, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(0), isDouble: false },
        mode: 'parade', suite: { mode: 'machine', coup: { passe: PASSE } },
      });
      banc.getState().jetRegler('cascade', 'reaction', `substituee:${competence}`, idDeLaDefense(banc.getState()));
      imposerLesD100(d100);
      jouerLaDefense(banc.getState);
      banc.jusquA((s) => !defenseEnCours(s));
    }

    it('4e : la défense en Intimidation perdue ôte la Peur de ses Intimidations à tous, pas celle de son Trait', () => {
      const { H: [H], E: [E1, E2, E3] } = combat([herosDeLElan()], 3);
      vif(H).skills = [...vif(H).skills, { id: 'intimidation', characteristic: 'force', advances: 6 }];
      effrayerPar(E1, H, 'intimider', 1);
      effrayerPar(E2, H, 'intimider', 1);
      effrayer(E3, H);
      defendre(E1, H, 1, 'intimidation');
      expect([E1, E2, E3].map(peurs), 'la défense gagnée : tout reste').toEqual([[[H.id, 1]], [[H.id, 1]], [[H.id, 2]]]);
      defendre(E1, H, 99, 'intimidation');
      expect([E1, E2, E3].map(peurs)).toEqual([[], [], [[H.id, 2]]]);
    });

    it('4e : la défense en Dressage perdue n’ôte rien', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      vif(H).skills = [...vif(H).skills, { id: 'dressage', spec: 'chien', characteristic: 'intelligence', advances: 6 }];
      effrayerPar(E, H, 'dresser');
      defendre(E, H, 99, 'dressage');
      expect(causes(E)).toEqual([[H.id, 'dresser', undefined]]);
    });

    it('4e : l’ennemi dont l’Intimidation passe sa frappe intimide sa cible', () => {
      // Le héros au Calme fragile, un autre ennemi pour profiter de sa Peur.
      const { H: [H], E: [C] } = combat([herosDeLElan()], 2);
      Object.assign(vif(C).characteristics, { force: 70, 'capacite-de-combat': 5 });
      vif(H).characteristics['force-mentale'] = 5;
      vif(C).skills = [{ id: 'intimidation', advances: 30 }] as never;
      vif(C).influencesDeRencontre = { charmer: 'sansIncidence' };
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

    /** Le héros tenu par un siège que l'ennemi intimide : sa rangée de Calme, avant l'opposition, que `jouer` joue ; puis les
     *  dés `suite` de l'intimidateur. Rend ceux dont il a Peur. */
    const heroIntimide = (cat: Catalogue, suite: number, jouer: (id: string) => void) => {
      const { H: [H], E: [C] } = combat([herosDeLElan()], 1, cat);
      Object.assign(vif(H), { fortune: 1, talents: [{ talentId: IMPERTURBABLE, times: 1 }] });
      Object.assign(vif(C).characteristics, { force: 70, 'capacite-de-combat': 10 });
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, turn: b.order.indexOf(C.id), acted: false, movementUsed: 0 } });
      startIntimider(banc.getState, banc.setState, vif(C), 'intimider', H.id);
      const etapes = banc.getState().pendingCascade?.participants ?? [];
      const [defense] = etapes;
      expect([defense.kind, defense.actorId, contexteTenu('psych', defense, cat), 'teste' in defense && defense.teste, defense.result, etapes.length], 'sa rangée, seule, non jetée')
        .toEqual(['defenseDIntimidation', H.id, true, { skill: { id: 'calme' } }, null, 1]);
      jouer(defense.id);
      imposerLesD100(suite);
      banc.getState().jetValider('cascade');
      expect(banc.getState().pendingCascade, 'l’opposition s’est jouée').toBeNull();
      return { H, peur: peurs(H).map(([source]) => source === C.id) };
    };

    it('4e : le Calme de l’adversaire que l’IA tient se jette contre un Trait Psychologique', () => {
      const calme = (talents: Combatant['talents']): number => {
        const { E: [E] } = combat([herosDeLElan()], 1, IMPERTURBABLE_4E);
        vif(E).talents = talents;
        imposerLesD100(11, 50);
        banc.getState().tenterDIntimider('intimider', E.id);
        const [etape] = banc.getState().pendingCascade!.participants;
        expect([etape.kind, etape.meta?.opposed?.aT.roll], 'prémisse : son dé figé').toEqual(['intimider', 11]);
        return etape.meta!.opposed!.aT.sl;
      };
      expect(calme([{ talentId: SENSIBLE, times: 1 }]) - calme([])).toBe(-2);
    });

    it('4e : le Calme opposé à Intimider résiste aussi à une Compétence d’influence, aux deux voies (VDM 27 l.177)', () => {
      const INFLUENCE = { op: 'testMod', amount: 2, unite: 'dr', contexte: 'influence' };
      const deLIA = (ops: object[]): number => {
        const { E: [E] } = combat([herosDeLElan()], 1, IMPERTURBABLE_4E);
        poser(E, ops);
        imposerLesD100(11, 50);
        banc.getState().tenterDIntimider('intimider', E.id);
        return banc.getState().pendingCascade!.participants[0].meta!.opposed!.aT.sl;
      };
      expect(deLIA([INFLUENCE]) - deLIA([])).toBe(2);
      const duHeros = (ops: object[]): number => {
        const { H: [H], E: [C] } = combat([herosDeLElan()], 1, IMPERTURBABLE_4E);
        poser(H, ops);
        startIntimider(banc.getState, banc.setState, vif(C), 'intimider', H.id);
        imposerLesD100(11);
        const { id } = banc.getState().pendingCascade!.participants[0];
        banc.getState().jetLancer('cascade', id);
        return banc.getState().pendingCascade!.participants[0].result!.sl;
      };
      expect(duHeros([INFLUENCE]) - duHeros([])).toBe(2);
    });

    it('4e : un jeton contre un Trait Psychologique inverse le Calme du héros intimidé (ADE II 34 l.11)', () => {
      const { H: [H], E: [C] } = combat([herosDeLElan()], 1, IMPERTURBABLE_4E, true);
      poser(H, [{ op: 'grantReverseToken', skill: { id: 'calme' }, contexte: 'psych' }]);
      startIntimider(banc.getState, banc.setState, vif(C), 'intimider', H.id);
      const { id } = banc.getState().pendingCascade!.participants[0];
      banc.getState().jetLancer('cascade', id);
      banc.getState().jetImposerLeResultat('cascade', 91, id);
      banc.getState().jetInverser('cascade', id);
      expect(banc.getState().pendingCascade!.participants[0].result).toMatchObject({ roll: 19, success: true });
    });

    it.each([['4e', () => IMPERTURBABLE_4E], ['5e', () => IMPERTURBABLE_5E]] as const)('%s : le héros intimidé jette son Calme et l’influence avant l’opposition (HEPG 17 l.38)', (_coeur, cat) => {
      const rate = (id: string): void => { imposerLesD100(97, 1); banc.getState().jetLancer('cascade', id); };
      expect(heroIntimide(cat(), 60, rate).peur, 'le Calme raté').toEqual([true]);
      const { H, peur } = heroIntimide(cat(), 60, (id) => { rate(id); banc.getState().jetRelancer('cascade', id); });
      expect([vif(H).fortune, peur], 'le Calme relancé').toEqual([0, []]);
    });

    it.each([['reussite', 1, []], ['echec', 96, [true]]] as const)('4e : l’issue que le héros décide tranche l’opposition, quel que soit le dé de l’intimidateur (%s ; HEPG 17 l.21)', (issue, de, attendu) => {
      const { H, peur } = heroIntimide(IMPERTURBABLE_4E, de, (id) => banc.getState().jetDeciderLIssue('cascade', issue, id));
      expect(vif(H).usagesDeSeance).toEqual({ [IMPERTURBABLE]: 1 });
      expect(peur).toEqual(attendu);
    });

    it('4e : la cible immunisée à la Psychologie ne prend aucune Peur, et l’IA ne l’intimide pas (#6929)', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      vif(H).psychImmune = true;
      vif(E).influencesDeRencontre = { charmer: 'sansIncidence' };
      Object.assign(vif(E).characteristics, { force: 70, 'capacite-de-combat': 10 });
      clearAiTurnLog();
      tourDeLIA(E, 1);
      banc.abandonner();
      expect([aiTurnLog().map((t) => t.action), peurs(H)]).toEqual([[`melee ${H.id}`], []]);
      const { H: [I], E: [F] } = combat([herosDeLElan()], 1);
      vif(F).psychImmune = true;
      imposerLesD100(96, 1);
      intimider(F.id);
      expect([peurs(F), elanDe(vif(I))]).toEqual([[], 1]);
    });
  });

  describe('Dresser (LDB 09 l.204-207 ; M1 de #6901)', () => {
    const CHIEN = 'chien';
    /** `c` possède Dressage (`spec`). */
    const dresseur = (c: Combatant, spec = CHIEN): void => { vif(c).skills = [...vif(c).skills, { id: 'dressage', spec, characteristic: 'intelligence', advances: 20 }]; };
    /** `E` devient un animal de statbloc de la Spécialisation de Dressage `spec`. */
    const animal = (E: Combatant, spec = CHIEN): void => {
      const { statblock } = vif(E).porteurDeFiche!;
      vif(E).porteurDeFiche = { statblock: { ...statblock!, specialisationDeDressage: spec } };
    };
    /** L'offre de Dresser de l'actif `c`, et son verdict contre `cible` ; rien quand elle n'est pas offerte. */
    const offre = (c: Combatant, cible: Combatant) => {
      const s = banc.getState();
      const ctx = { scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, state: s };
      return offresDeLActif({ ...ctx, state: s }).some((o) => o.actionId === 'dresser') ? { gate: actionGate('dresser', { ...ctx, args: { targetId: cible.id } }) } : undefined;
    };
    /** Le Turn courant finit ; la pause de début de Round, s'il en ouvre une, se valide. */
    const finDuTour = (): void => {
      advanceTurn(banc.getState, banc.setState);
      if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
    };

    it('4e : offert contre un animal de sa Spécialisation, de statbloc comme du Bestiaire ; fermé contre un autre', () => {
      const { H: [H], E: [E1, E2, E3] } = combat([herosDeLElan()], 3);
      expect(offre(H, E1), 'sans Dressage').toBeUndefined();
      dresseur(H);
      animal(E1);
      vif(E2).porteurDeFiche = { ref: 'chien-de-garde' };
      animal(E3, 'cheval');
      expect([E1, E2, E3].map((e) => offre(H, e)?.gate.ok)).toEqual([true, true, false]);
    });

    it('5e témoin : jamais offert', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
      dresseur(H);
      animal(E);
      expect(offre(H, E)).toBeUndefined();
    });

    it('4e : réussi, la Peur de cause Dresser sans Indice, +1 Avantage, levée à la fin du prochain tour du dresseur sans Test en fin de Round', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      dresseur(H);
      animal(E);
      imposerLesD100(96, 1);
      const { opposant, cibles } = intimider(E.id, 'dresser');
      vi.restoreAllMocks();
      expect([opposant, cibles], 'opposé par l’animal seul').toEqual([E.id, [E.id]]);
      expect([causes(E), elanDe(vif(H))]).toEqual([[[H.id, 'dresser', undefined]], 1]);
      expect(offre(H, E)?.gate.ok, 'l’animal déjà tenu').toBe(false);
      finDuTour();
      expect(causes(E), 'la fin du tour du dresseur').toEqual([[H.id, 'dresser', undefined]]);
      finDuTour();
      expect([banc.getState().battle!.round, causes(E)], 'la fin du Round, sans Test étendu').toEqual([2, [[H.id, 'dresser', undefined]]]);
      expect(banc.getState().battle!.order[banc.getState().battle!.turn], 'prémisse : le tour du dresseur').toBe(H.id);
      finDuTour();
      expect(causes(E)).toEqual([]);
    });

    it('4e : raté, rien', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      dresseur(H);
      animal(E);
      imposerLesD100(1, 96);
      intimider(E.id, 'dresser');
      expect([causes(E), elanDe(vif(H))]).toEqual([[], 0]);
    });

    it('4e : l’animal immunisé à la Psychologie ne prend aucune Peur (#6929)', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      dresseur(H);
      animal(E);
      vif(E).psychImmune = true;
      imposerLesD100(96, 1);
      intimider(E.id, 'dresser');
      expect(causes(E)).toEqual([]);
    });
  });

  describe('Ordonner à qui a peur (LDB 09 l.204-209, l.287-289 ; LDB 16 l.50)', () => {
    const contexte = (c: Combatant) => {
      const s = banc.getState();
      return { scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, campaignNarratif: s.campaignNarratif, state: s };
    };
    const ouverte = (c: Combatant, action: IdDIntimidation, cible: Combatant): boolean =>
      offresDeLActif(contexte(c)).some((o) => o.actionId === action) && actionGate(action, { ...contexte(c), args: { targetId: cible.id } }).ok;
    const brise = (c: Combatant): number => stacks(vif(c), COND.brise, banc.getState().catalogue);
    /** Les armes tenues de `c`, et les objets posés au sol. */
    const armement = (c: Combatant) => [vif(c).weapons.filter(estUneVraieArme).length, Object.values(banc.getState().objetsAuSol).flat().length];

    it('4e : offert contre les seuls effrayés ; fermé la règle optionnelle éteinte', () => {
      for (const cat of [DUEL_4E, catalogueDuDuel({ regles: { 'combat-ordres-aux-effrayes': false } })]) {
        const { H: [H], E: [E1, E2] } = combat([herosDeLElan()], 2, cat);
        effrayerPar(E1, H, 'intimider', 1);
        for (const ordre of ['ordre-de-lacher', 'ordre-de-fuir'] as const) expect([E1, E2].map((e) => ouverte(H, ordre, e)), ordre).toEqual([cat === DUEL_4E, false]);
      }
    });

    it('5e témoin : jamais offert', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
      effrayerPar(E, H, 'intimider', 1);
      expect(ouverte(H, 'ordre-de-lacher', E) || ouverte(H, 'ordre-de-fuir', E)).toBe(false);
    });

    it('4e : « lâche ton arme », gagné contre le meilleur Calme des effrayés : chacun la laisse à ses pieds et garde sa peur', () => {
      const { H: [H], E: [E1, E2, E3] } = combat([herosDeLElan()], 3);
      for (const e of [E1, E2]) effrayerPar(e, H, 'intimider', 1);
      vif(E2).skills = [...vif(E2).skills, { id: 'calme', characteristic: 'force-mentale', advances: 20 }];
      const avant = [E1, E2, E3].map((e) => armement(e)[0]);
      expect(avant.every((n) => n > 0), 'prémisse : tous armés').toBe(true);
      imposerLesD100(96, 1);
      const { opposant, cibles } = intimider(E1.id, 'ordre-de-lacher');
      expect([opposant, cibles]).toEqual([E2.id, [E1.id, E2.id]]);
      expect([E1, E2, E3].map((e) => armement(e)[0])).toEqual([avant[0] - 1, avant[1] - 1, avant[2]]);
      expect(armement(E1)[1]).toBe(2);
      expect([E1, E2].map(peurs)).toEqual([[[H.id, 1]], [[H.id, 1]]]);
      expect(elanDe(vif(H))).toBe(1);
    });

    it('4e : « dégage de là », gagné : Brisé ; déjà Brisé, l’ordre ne le vise plus', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      effrayerPar(E, H, 'intimider', 1);
      imposerLesD100(96, 1);
      intimider(E.id, 'ordre-de-fuir');
      expect(brise(E)).toBe(1);
      banc.setState({ battle: { ...banc.getState().battle!, acted: false } });
      expect(ouverte(H, 'ordre-de-fuir', E)).toBe(false);
    });

    it('4e : raté, qui la craignait ne craint plus son Intimidation ; elle se reprend contre eux à un prochain Round, à un Test Complexe', () => {
      const { H: [H], E: [E1, E2, E3] } = combat([herosDeLElan()], 3);
      for (const e of [E1, E2]) effrayerPar(e, H, 'intimider', 1);
      effrayer(E3, H);
      imposerLesD100(1, 96);
      intimider(E1.id, 'ordre-de-fuir');
      expect([[E1, E2, E3].map(peurs), brise(E1)]).toEqual([[[], [], [[H.id, 2]]], 0]);
      banc.setState({ battle: { ...banc.getState().battle!, acted: false } });
      const gate = (cible: Combatant) => actionGate('intimider', { ...contexte(H), args: { targetId: cible.id } });
      expect([E1, E2, E3].map((e) => gate(e).ok), 'le même Round, seul qui ne la craignait pas').toEqual([false, false, true]);
      expect(gate(E1)).toEqual({ ok: false, reason: { motif: 'neCraintPlusCeRound' } });
      for (const e of [E1, E2]) passerLeRoundDesInfluences(vif(e));
      expect(gate(E1).ok).toBe(true);
      imposerLesD100(96, 1);
      expect(intimider(E1.id).difficulty).toBe('complexe');
      expect(peurs(E1)).toEqual([[H.id, 1]]);
    });

    it.each([['gagné, il fuit', [96, 1], 1], ['raté, il garde sa peur', [1, 96], 0]] as const)('4e : à l’animal que son Dressage effraie : %s', (_issue, des, attendu) => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      vif(H).skills = [...vif(H).skills, { id: 'dressage', spec: 'chien', characteristic: 'intelligence', advances: 20 }];
      vif(E).porteurDeFiche = { statblock: { ...vif(E).porteurDeFiche!.statblock!, specialisationDeDressage: 'chien' } };
      expect(ouverte(H, 'ordre-a-l-animal', E), 'sans peur').toBe(false);
      effrayerPar(E, H, 'dresser');
      expect(ouverte(H, 'ordre-a-l-animal', E)).toBe(true);
      imposerLesD100(...des);
      intimider(E.id, 'ordre-a-l-animal');
      expect([brise(E), causes(E)]).toEqual([attendu, [[H.id, 'dresser', undefined]]]);
    });
  });

  describe('Encourager (LDB 09 l.124-126 ; LDB 13 l.106, l.118 ; LDB 21 l.9)', () => {
    it('4e : l’Action, +10 aux Tests de Psychologie de l’allié choisi puis des plus proches, Bonus de Sociabilité + DR en tout', () => {
      const { H: [M, A, B, C] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B'), herosDeLElan('C')], 1);
      vif(M).characteristics.sociabilite = 10;
      banc.getState().encourager(B.id, 'brise');
      expect([testOuvert(banc.getState())?.sujet.skill?.id, banc.getState().battle!.acted], 'le Test de Commandement est l’Action').toEqual(['commandement', true]);
      const sl = jeterLeTest(10);
      const n = Math.min(3, 1 + Math.max(0, sl));
      expect(n, 'prémisse : un allié au moins hors du compte').toBeLessThan(3);
      const ordre = [B, A, C];
      expect(ordre.map(encouragements)).toEqual(ordre.map((_, i) => (i < n ? [10] : [])));
    });

    it('le Test manqué se dit sur qui encourage, le Test réussi non', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1), rates: (string | undefined)[] = [];
      const off = bus.on(EVT.ANIM_FLOAT, ({ to, kind }) => { if (kind === 'rate') rates.push(to); });
      banc.getState().encourager(A.id, 'brise');
      jeterLeTest(1);
      expect(rates).toEqual([]);
      banc.setState({ battle: { ...banc.getState().battle!, acted: false } });
      banc.getState().encourager(A.id, 'brise');
      jeterLeTest(100);
      off();
      expect(rates).toEqual([M.id]);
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
      banc.setState({ pendingCascade: null });
      openSkillTest(banc.getState, banc.setState, { skill: { id: 'calme' }, difficulty: 'intermediaire', label: 'Calme' } as never,
        combatConditionCtx(vif(A), {}), EMPTY_FLOW, EMPTY_FLOW, { actorId: A.id });
      expect((testOuvert(banc.getState())?.mods ?? []).map((m) => m.value), 'un Test de Calme hors Psychologie').not.toContain(10);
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
      vif(C).influencesDeRencontre = { intimider: 'sansIncidence' };
      Object.assign(vif(C), { movement: 0, skills: [{ id: 'commandement', advances: 60 }] });
      Object.assign(vif(R).characteristics, { 'capacite-de-combat': 80, force: 90 });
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

  describe('Seigneur de guerre (LDB 10 l.1075-1081)', () => {
    /** Ouvre le Test de Force Mentale de `A`. */
    function ouvrirLaForceMentale(A: Combatant): void {
      banc.setState({ pendingCascade: null });
      openSkillTest(banc.getState, banc.setState, { characteristic: 'force-mentale', difficulty: 'intermediaire', label: 'Force Mentale' } as never,
        combatConditionCtx(vif(A), {}), EMPTY_FLOW, EMPTY_FLOW, { actorId: A.id });
    }
    /** Le DR du Test de Force Mentale de `A`, jeté au résultat `d100`. */
    function testDeForceMentale(A: Combatant, d100: number): number {
      ouvrirLaForceMentale(A);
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

    it('4e : en étape comme en rangée de bande, une fois par Round, sur la réussite du jet propre', () => {
      const { H: [M, A, B] } = combat([herosDeLElan(), herosDeLElan('A'), herosDeLElan('B')], 1, SEIGNEUR_4E);
      apprendre(vif(M), SEIGNEUR);
      const pris = () => [A, B].map((c) => vif(c).chefDeGuerreRound);
      const teste = { characteristic: 'force-mentale' as const };
      const ligne = { teste, difficulty: 'intermediaire' as const, base: 50, target: 50, result: null };
      const fm = { id: 'fm', kind: cleDeFixture('force-mentale'), label: fixtureText('Force Mentale') };
      /** Joue `etape` au d100 `de` sans l'appliquer ailleurs qu'au socle ; rend le DR de chaque jet. */
      const jouer = (etape: CascadeStep, de: number): number[] => {
        banc.setState({ pendingCascade: null });
        imposerLesD100(de, de);
        const [jouee] = runCascadeImmediate(banc.getState, banc.setState, [etape])!;
        return (jouee.participants ?? [jouee]).map((j) => j.result!.sl);
      };
      const oppose = { opposed: { aT: { ...evaluateTest(1, cibleDuTest(90), 90), base: 90 }, attackerName: fixtureText('Adversaire'), attackerLabel: fixtureText('Adversaire') } };
      expect([jouer({ ...fm, rollLabel: fm.label, actorId: A.id, ...ligne }, 70), pris()], 'l’échec ne prend rien').toEqual([[-2], [undefined, undefined]]);
      expect([jouer({ ...fm, rollLabel: fm.label, actorId: A.id, ...ligne, meta: oppose }, 30), pris()], 'opposition perdue, jet propre réussi').toEqual([[3], [1, undefined]]);
      expect([jouer({ ...fm, participants: [A, B].map((c) => ({ id: c.id, interactive: true, ...ligne })), aggregate: 'none' }, 30), pris()], 'A l’a déjà pris').toEqual([[2, 3], [1, 1]]);
    });

    it('4e : l’inversion qui fait réussir le Test le prend', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, SEIGNEUR_4E);
      apprendre(vif(M), SEIGNEUR);
      vif(A).activeEffects = [{ label: fixtureText('Pratiquer'), bonus: 0, duration: { scale: 'adventure' }, reverseToken: {} }] as never;
      ouvrirLaForceMentale(A);
      imposerLesD100(91);
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      expect(vif(A).chefDeGuerreRound, 'le raté ne prend rien').toBeUndefined();
      banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
      expect([testOuvert(banc.getState())!.success, vif(A).chefDeGuerreRound]).toEqual([true, 1]);
    });

    it('4e : le dé qui en remplace un le rend, puis le reprend s’il réussit', () => {
      const { H: [M, A] } = combat([herosDeLElan(), herosDeLElan('A')], 1, SEIGNEUR_4E, true);
      const jeu = () => banc.getState();
      const jetPose = () => [testOuvert(jeu())!.sl, vif(A).chefDeGuerreRound];
      const nu = testDeForceMentale(A, 10);
      apprendre(vif(M), SEIGNEUR);
      vif(A).resilience = 1;
      vif(A).resolve = 1;
      ouvrirLaForceMentale(A);
      imposerLesD100(91);
      jeu().jetLancer('cascade', idDuTest(jeu()));
      jeu().jetForcerLaReussite('cascade', idDuTest(jeu()));
      expect(vif(A).chefDeGuerreRound, 'la réussite achetée le prend').toBe(1);
      jeu().jetImposerLeResultat('cascade', 10, idDuTest(jeu()));
      expect(jetPose(), 'le dé choisi').toEqual([nu + 1, 1]);
      jeu().jetValider('cascade');
      expect(testDeForceMentale(A, 10), 'pris par un Test d’avant').toBe(nu);

      vif(A).chefDeGuerreRound = undefined;
      ouvrirLaForceMentale(A);
      imposerLesD100(10);
      jeu().jetLancer('cascade', idDuTest(jeu()));
      jeu().jetImposerLeResultat('cascade', 91, idDuTest(jeu()));
      expect(vif(A).chefDeGuerreRound, 'le dé fixé raté le rend').toBeUndefined();
      jeu().jetImposerLeResultat('cascade', 10, idDuTest(jeu()));
      expect(jetPose(), 'le dé fixé réussi le reprend').toEqual([nu + 1, 1]);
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
      expect([banc.getState().battle!.acted, testOuvert(banc.getState())?.sujet.skill?.id]).toEqual([false, 'commandement']);
      jeterLeTest(100);
      void M;
    });
  });
});
