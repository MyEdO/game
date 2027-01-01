/**
 * La touche sans Dégâts sous le cœur `5e` (#6163), jouée sous le jeu des tests 5e (`DUEL_5E`), depuis le CRB : le
 * mode de touche armé (`Combatant.modeDeTouche`), Beat Blade (CRB 021 l.63), Shieldsman (CRB 021 l.592) et Disarm
 * (CRB 021 l.195). Leurs formes
 * du LDB et d'Aux Armes restent au cœur 4e (#1816).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { MELEE, donnerUnTourNeuf, reluDans } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { apprendre, combatDeLElan, herosDeLElan, DUEL_5E, DUEL_4E, catalogueDuDuel, BATTEMENT, DESARMER } from './elanDuDuel.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { finalizeBattle } from './combat/victoire';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { bestDefenseMode } from './combat/choixDeDefense';
import { offresDeLActif } from './verbesDeLaBarre';
import { fenetreDeDefense } from './fenetreDeDefense';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { battleRng } from './battleRng';
import { armeDeMainPrincipale, rollMeleeAttacker } from '../engine/combat';
import { type AttackResult, type RollBreakdown } from '../engine/modeDeCombat';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { scatter } from '../engine/scatter';
import { sceneMetresPerTile } from '../geometry/grid';
import type { CascadeStep } from './pendings/cascade';
import { elanDe, poserLElan } from '../engine/elan';
import { effectiveArmourAt } from '../engine/characteristics';
import { LOCALISATIONS_DE_COUP } from '../engine/localisations';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { issueDuCoupDeTest, coupDeTest } from '../engine/journal.testkit';
import { isEngagedWith, setEngaged } from '../engine/engagement';
import { effetActif, loseWounds, reconcilierLesBlessures } from '../engine/conditions';
import { EFFET_BATTU, applyActiveEffect } from '../engine/effetsActifs';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, ItemInstance } from '../engine/types';
import { distraitDeTest } from '../engine/combattantDeTest.testkit';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { bouclierDeFixture, qualiteDeFixture, SHIELDSMAN_FX } from '../engine/bouclierDuCrb.testkit';
import { d100 } from '../engine/dice';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLInventaire } from '../engine/items/pose';

const BOUCLIER = bouclierDeFixture(2);

afterEach(() => { vi.restoreAllMocks(); });

describe('La touche sans Dégâts au cœur 5e', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => reluDans(banc.getState, c);
  /** Le combat de fixture ouvert sous `cat` (le cœur 4e sans lui), réduit au groupe `party` face à l'ennemi E, Engagés, au
   *  Turn du premier héros puis de E. */
  function duel(cat?: Catalogue, party: Combatant[] = [herosDeLElan()]): { H: Combatant[]; E: Combatant } {
    banc = ouvrirLeBanc({ catalogue: cat ?? DUEL_4E });
    banc.getState().ensemencerLeTirage(3);
    const { H, E: [E] } = combatDeLElan(banc, testScene(), party, 1);
    setEngaged(vif(H[0]), vif(E));
    const b = banc.getState().battle!;
    const order = [H[0].id, E.id, ...H.slice(1).map((h) => h.id)];
    banc.setState({ battle: { ...b, order, baseOrder: order, turn: 0 } });
    return { H, E };
  }
  const offres = (c: Combatant) => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s });
  };
  const offre = (c: Combatant, actionId: string) => offres(c).find((o) => o.actionId === actionId);
  const jet = (success: boolean, roll: number): RollBreakdown => ({ roll, success: verdictFixe(success), sl: drFixe(success ? 1 : -1) }) as RollBreakdown;
  /** Une Melee Attack qui touche (Test opposé gagné, ou sans opposition) ou qui manque : 1 Blessure si elle touche. */
  const coup = (touche: boolean, oppose = true): AttackResult => coupDeTest(touche, {
    attackerRoll: 21, ...(oppose ? { defenderRoll: 87, defenderDetail: jet(false, 87) } : {}), netSL: touche ? 1 : -1, location: 'corps',
    damage: touche ? 9 : 0, woundsLost: touche ? 1 : 0, critical: false, advantageTo: touche ? 'attaquant' : 'defenseur', defenderDefeated: false,
    issue: issueDuCoupDeTest(touche), attackerDetail: jet(touche, 21),
  });
  const frapper = (a: Combatant, d: Combatant, res: AttackResult): void => { applyAttackResult(banc.getState, banc.setState, vif(a), vif(d), MELEE, res, { suite: { passe: PASSE } }); };
  const battu = (c: Combatant): boolean => !!effetActif(vif(c), EFFET_BATTU);
  /** Un allié A, sans bouclier, adjacent au premier héros, ajouté au duel. */
  const allieAdjacent = (): Combatant => herosDeLElan('A');
  const placerLAllie = (H: Combatant, A: Combatant): void => {
    vif(A).pos = { x: vif(H).pos!.x, y: vif(H).pos!.y + 1 };
    vif(A).weapons = [MELEE];
  };

  describe('Beat Blade (CRB 021 l.63)', () => {
    it('le Talent arme le Battement contre un adversaire Engagé de même Taille ; la manœuvre du LDB ne s’offre pas', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), BATTEMENT);
      vif(E).size = vif(H).size;
      expect(offre(H, 'battement-de-lame')?.gate.ok, 'le Battement du CRB').toBe(true);
      expect(offre(H, 'battement'), 'la manœuvre du LDB').toBeUndefined();
    });

    it('« no use if your opponent has a larger Size » : contre un adversaire Engagé plus grand, l’offre se ferme', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), BATTEMENT);
      vif(E).size = 'grande';
      expect(offre(H, 'battement-de-lame')?.gate).toEqual({ ok: false, reason: { motif: 'adversairesPlusGrands' } });
    });

    it('témoin 4e : la manœuvre du LDB s’offre, le Battement du CRB non', () => {
      const { H: [H] } = duel();
      apprendre(vif(H), BATTEMENT);
      expect(offre(H, 'battement'), 'la manœuvre du LDB').toBeDefined();
      expect(offre(H, 'battement-de-lame'), 'le Battement du CRB').toBeUndefined();
    });

    it('touche : sans Dégâts, l’adversaire battu n’oppose plus que l’Esquive, et le mode est consommé', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), BATTEMENT);
      expect(bestDefenseMode(vif(E), DUEL_5E, {}), 'prémisse : E pare').toBe('parade');
      banc.getState().basculerLeModeDeTouche('battement');
      const blessures = vif(E).wounds.current;
      frapper(H, E, coup(true));
      expect(vif(E).wounds.current, 'pas de Dégâts').toBe(blessures);
      expect([battu(E), vif(H).modeDeTouche], 'battu, mode consommé').toEqual([true, undefined]);
      expect(bestDefenseMode(vif(E), DUEL_5E, {}), 'l’Esquive seule').toBe('esquive');
    });

    it('les Melee Attacks contre l’adversaire battu ont l’Advantage', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), BATTEMENT);
      const de = (): number => {
        poserLElan(vif(H), 0);
        imposerLesD100(91);
        const roll = rollMeleeAttacker(vif(H), vif(E), MELEE, d100(battleRng()), undefined, [], undefined, DUEL_5E).roll;
        vi.restoreAllMocks();
        return roll;
      };
      expect(de(), 'témoin : non battu').toBe(91);
      banc.getState().basculerLeModeDeTouche('battement');
      frapper(H, E, coup(true));
      expect(de(), 'battu : le dé s’inverse').toBe(19);
    });

    it('le héros battu n’a que l’Esquive à sa fenêtre de Défense', () => {
      const { H: [H], E } = duel(DUEL_5E);
      vif(E).size = vif(H).size;
      apprendre(vif(E), BATTEMENT);
      vif(E).modeDeTouche = 'battement';
      frapper(E, H, coup(true));
      expect(battu(H), 'prémisse : H battu').toBe(true);
      expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
      expect(defenseEnCours(banc.getState())?.modes).toEqual(['esquive']);
      banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
      expect(defenseEnCours(banc.getState())?.mode, 'la Parade est refusée').toBe('esquive');
    });

    it.each<[string, Catalogue['composition'] | undefined]>([['au cœur 4e', undefined], ['au cœur 5e', DUEL_5E.composition]])('le héros Bestial n’a que l’Esquive à sa fenêtre de Défense, %s (LDB 85 l.59 ; CRB 115 l.23)', (_nom, composition) => {
      const bestial = { id: 'bestial-de-test', type: 'traits', label: 'Bestial de test', source: { book: 'livre-de-base', page: 1 }, capabilities: { bestial: true } };
      const { H: [H], E } = duel(catalogueDuDuel(composition, { traits: [bestial] }));
      vif(H).traits = [...(vif(H).traits ?? []), { id: bestial.id }];
      expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
      expect(defenseEnCours(banc.getState())?.modes).toEqual(['esquive']);
    });

    it.each<[string, number, number]>([['pendant son Turn', 0, 2], ['hors de son Turn', 1, 1]])('posé %s, l’effet battu dure jusqu’à la fin du prochain Turn du porteur', (_nom, tour, fins) => {
      const { H: [H], E } = duel(DUEL_5E, [herosDeLElan(), herosDeLElan()]);
      apprendre(vif(H), BATTEMENT);
      banc.getState().basculerLeModeDeTouche('battement');
      banc.setState({ battle: { ...banc.getState().battle!, turn: tour } });
      frapper(H, E, coup(true));
      const effet = () => effetActif(vif(E), EFFET_BATTU);
      expect([effet()?.duration, effet()?.source], 'posé, nommé par le Talent').toEqual([{ scale: 'tours', par: H.id, left: fins }, { kind: 'talent', id: BATTEMENT }]);
      donnerUnTourNeuf(banc, E.id);
      advanceTurn(banc.getState, banc.setState);
      expect(effet()?.duration, 'la fin du Turn de E ne compte pas').toEqual({ scale: 'tours', par: H.id, left: fins });
      for (let n = fins - 1; n >= 0; n--) {
        donnerUnTourNeuf(banc, H.id);
        advanceTurn(banc.getState, banc.setState);
        expect(effet()?.duration, `après une fin de Turn de H, reste ${n}`).toEqual(n === 0 ? undefined : { scale: 'tours', par: H.id, left: n });
      }
    });

    it.each<[string, boolean]>([['au premier rang, à l’ouverture du Round', true], ['au milieu du Round', false]])('le Turn sauté de l’auteur mis hors de combat, %s, compte comme sa fin : l’effet battu échoit', (_nom, premier) => {
      const { H: [H, H2], E } = duel(DUEL_5E, [herosDeLElan(), herosDeLElan()]);
      if (!premier) {
        const order = [E.id, H.id, H2.id];
        banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order } });
      }
      apprendre(vif(H), BATTEMENT);
      donnerUnTourNeuf(banc, H.id);
      banc.getState().basculerLeModeDeTouche('battement');
      donnerUnTourNeuf(banc, E.id);
      frapper(H, E, coup(true));
      expect(battu(E), 'prémisse : E battu jusqu’à la fin du prochain Turn de H').toBe(true);
      vif(H).outOfRencontre = true;
      const round = banc.getState().battle!.round;
      for (let i = 0; i < 6 && battu(E) && !banc.getState().battle!.over; i++) {
        draineCascade(banc.getState, 30);
        if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
        else advanceTurn(banc.getState, banc.setState);
      }
      expect([battu(E), banc.getState().battle!.round - round], 'échu au premier Turn sauté de H').toEqual([false, premier ? 1 : 0]);
    });

    it('l’auteur sorti de l’ordre au terme de son invocation : l’effet battu échoit avec lui (CRB 021 l.63)', () => {
      const { H: [H, H2], E } = duel(DUEL_5E, [herosDeLElan(), herosDeLElan()]);
      apprendre(vif(H), BATTEMENT);
      banc.getState().basculerLeModeDeTouche('battement');
      frapper(H, E, coup(true));
      expect(battu(E), 'prémisse : E battu jusqu’à la fin du prochain Turn de H').toBe(true);
      const round = banc.getState().battle!.round;
      vif(H).summon = { byId: H2.id, expiresAtRound: round + 1 };
      for (let i = 0; i < 6 && banc.getState().battle!.round === round; i++) {
        draineCascade(banc.getState, 30);
        if (banc.getState().pendingRoundStart) banc.getState().fenetreValider('debutDuRound');
        else advanceTurn(banc.getState, banc.setState);
      }
      expect([banc.getState().battle!.order.includes(H.id), battu(E)], 'H renvoyé, l’effet échu').toEqual([false, false]);
    });

    it('la fin du combat retire l’effet battu', () => {
      const { H: [H], E } = duel(DUEL_5E);
      vif(E).size = vif(H).size;
      apprendre(vif(E), BATTEMENT);
      vif(E).modeDeTouche = 'battement';
      frapper(E, H, coup(true));
      expect(battu(H), 'prémisse : H battu').toBe(true);
      finalizeBattle(banc.getState, banc.setState);
      expect(banc.getState().party.find((h) => h.id === H.id)?.activeEffects ?? [], 'rendu au groupe sans l’effet').toEqual([]);
    });

    it('contre un adversaire plus grand, le mode armé ne joue pas : la touche inflige ses Dégâts', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), BATTEMENT);
      banc.getState().basculerLeModeDeTouche('battement');
      vif(E).size = 'grande';
      const manque = (): number => vif(E).wounds.max - vif(E).wounds.current;
      const avant = manque();
      frapper(H, E, coup(true));
      expect([manque() > avant, battu(E), vif(H).modeDeTouche]).toEqual([true, false, undefined]);
    });

    it('une attaque manquée consomme le mode sans battre', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), BATTEMENT);
      banc.getState().basculerLeModeDeTouche('battement');
      frapper(H, E, coup(false));
      expect([battu(E), vif(H).modeDeTouche]).toEqual([false, undefined]);
    });
  });

  describe('Shieldsman (CRB 021 l.592)', () => {
    /** H porte le Talent, un bouclier en main et `elan` de Momentum. */
    function porteBouclier(cat: Catalogue | undefined, elan = 1, party?: Combatant[]): { H: Combatant[]; E: Combatant } {
      const d = duel(cat, party);
      apprendre(vif(d.H[0]), SHIELDSMAN_FX);
      vif(d.H[0]).weapons = [MELEE, BOUCLIER];
      poserLElan(vif(d.H[0]), elan);
      return d;
    }

    it('en attaque, après un Test opposé gagné : sans Dégâts, l’adversaire repoussé de 2 yards, plus Engagé, le Momentum perdu', () => {
      const { H: [H], E } = porteBouclier(DUEL_5E);
      expect(offre(H, 'repousse')?.gate.ok, 'Repousser s’offre sans arme Perturbante').toBe(true);
      banc.getState().basculerLeModeDeTouche('repousse');
      const [blessures, avant] = [vif(E).wounds.current, { ...vif(E).pos! }];
      frapper(H, E, coup(true));
      expect(vif(E).wounds.current, 'pas de Dégâts').toBe(blessures);
      expect(vif(E).pos, 'repoussé').not.toEqual(avant);
      expect([isEngagedWith(vif(H), vif(E)), elanDe(vif(H)), vif(H).usedShieldReactionRound, vif(H).modeDeTouche]).toEqual([false, 0, true, undefined]);
    });

    it('une touche sans Test opposé garde ses Dégâts et le Momentum', () => {
      const { H: [H], E } = porteBouclier(DUEL_5E);
      banc.getState().basculerLeModeDeTouche('repousse');
      const blessures = vif(E).wounds.current;
      frapper(H, E, coup(true, false));
      expect([vif(E).wounds.current < blessures, elanDe(vif(H)) > 0, vif(H).modeDeTouche]).toEqual([true, true, undefined]);
    });

    it('en défense, la réaction ne s’offre qu’en poussée, au prix du Momentum', () => {
      const { H: [H], E } = porteBouclier(DUEL_5E);
      expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
      banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
      banc.getState().jetRegler('cascade', 'armeDeParade', BOUCLIER.uid!, idDeLaDefense(banc.getState()));
      banc.getState().jetRegler('cascade', 'porteBouclier', 'degats', idDeLaDefense(banc.getState()));
      expect(defenseEnCours(banc.getState())?.shieldReaction, 'les Dégâts ne sont pas une réaction du CRB').not.toBe('degats');
      banc.getState().jetRegler('cascade', 'porteBouclier', 'repousser', idDeLaDefense(banc.getState()));
      expect(defenseEnCours(banc.getState())?.shieldReaction).toBe('repousser');
      expect(fenetreDeDefense(banc.getState())?.porteBouclier?.libelle, 'le coût dit en Élan').toBe('Porte-bouclier (1 Élan)');
    });

    it('en défense sans Momentum, la poussée se refuse en nommant le Momentum', () => {
      const { H: [H], E } = porteBouclier(DUEL_5E, 0);
      expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
      const repousser = fenetreDeDefense(banc.getState())?.porteBouclier?.options.find((o) => o.valeur === 'repousser');
      expect(repousser?.refus).toEqual({ motif: 'elanInsuffisant', cout: 1, qui: vif(H).label, avantage: 0 });
    });

    it.each<[string, 'parade' | 'esquive', string | undefined]>([['la Parade à l’épée', 'parade', 'epee'], ['l’Esquive', 'esquive', undefined]])('en défense, bouclier tenu, %s offre la réaction', (_nom, reaction, arme) => {
      const { H: [H], E } = porteBouclier(DUEL_5E);
      vif(H).weapons = [{ ...MELEE, uid: 'epee' }, BOUCLIER];
      expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE }), 'la fenêtre s’ouvre').toBe(true);
      banc.getState().jetRegler('cascade', 'reaction', reaction, idDeLaDefense(banc.getState()));
      if (arme) banc.getState().jetRegler('cascade', 'armeDeParade', arme, idDeLaDefense(banc.getState()));
      expect(fenetreDeDefense(banc.getState())?.porteBouclier?.options.map((o) => o.valeur)).toContain('repousser');
    });

    it('le défenseur PNJ qui gagne sa défense, bouclier tenu, repousse l’attaquant au prix du Momentum', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(E), SHIELDSMAN_FX);
      vif(E).weapons = [MELEE, BOUCLIER];
      poserLElan(vif(E), 1);
      const avant = { ...vif(H).pos! };
      frapper(H, E, coup(false));
      expect([vif(E).usedShieldReactionRound, isEngagedWith(vif(H), vif(E)), elanDe(vif(E))], 'réaction payée, désengagés').toEqual([true, false, 0]);
      expect(vif(H).pos, 'l’attaquant repoussé').not.toEqual(avant);
    });

    it.each<[string, 'parade' | 'esquive', number, boolean]>([
      ['en Parade gagnée', 'parade', 5, true],
      ['en Parade perdue', 'parade', 99, false],
      ['en Esquive gagnée', 'esquive', 5, true],
      ['en Esquive perdue', 'esquive', 99, false],
    ])('en défense %s, la poussée part seulement sur la défense gagnée', (_nom, mode, de, part) => {
      const { H: [H], E } = porteBouclier(DUEL_5E);
      imposerLesD100(95);
      expect(ouvrirLaDefense(banc.getState, banc.setState, vif(E), vif(H), MELEE, { passe: PASSE })).toBe(true);
      banc.getState().jetRegler('cascade', 'reaction', mode, idDeLaDefense(banc.getState()));
      if (mode === 'parade') banc.getState().jetRegler('cascade', 'armeDeParade', BOUCLIER.uid!, idDeLaDefense(banc.getState()));
      banc.getState().jetRegler('cascade', 'porteBouclier', 'repousser', idDeLaDefense(banc.getState()));
      banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
      banc.getState().jetImposerLeResultat('cascade', de, idDeLaDefense(banc.getState()));
      banc.getState().jetValider('cascade');
      draineCascade(banc.getState, 30);
      expect([vif(H).usedShieldReactionRound ?? false, isEngagedWith(vif(H), vif(E))]).toEqual([part, !part]);
    });

    describe('Poussée et prêt des PA après une attaque', () => {
      it('sans Momentum, le Test opposé gagné paie la poussée (CRB 037 l.11)', () => {
        const { H: [H], E } = porteBouclier(DUEL_5E, 0);
        expect(offre(H, 'repousse')?.gate.ok).toBe(true);
        banc.getState().basculerLeModeDeTouche('repousse');
        const blessures = vif(E).wounds.current;
        frapper(H, E, coup(true));
        expect([vif(E).wounds.current, vif(H).usedShieldReactionRound, isEngagedWith(vif(H), vif(E))]).toEqual([blessures, true, false]);
      });

      it('sans Momentum, la touche au gain différé (Maniement de deux armes) ne paie pas la poussée : la touche garde ses Dégâts', () => {
        const { H: [H], E } = porteBouclier(DUEL_5E, 0);
        banc.getState().basculerLeModeDeTouche('repousse');
        const blessures = vif(E).wounds.current;
        applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), MELEE, coup(true), { suite: { passe: PASSE, deferAttackerAdvantage: true } });
        expect([vif(E).wounds.current < blessures, vif(H).usedShieldReactionRound ?? false, isEngagedWith(vif(H), vif(E))]).toEqual([true, false, true]);
      });

      it('Distrait sans Momentum : la poussée ne s’offre pas, et le mode armé laisse à la touche ses Dégâts (CRB 021 l.199)', () => {
        const { H: [H], E } = porteBouclier(DUEL_5E, 0);
        banc.getState().basculerLeModeDeTouche('repousse');
        applyActiveEffect(vif(H), distraitDeTest(), [], DUEL_5E);
        expect(offre(H, 'repousse'), 'aucune offre').toBeUndefined();
        const blessures = vif(E).wounds.current;
        frapper(H, E, coup(true));
        expect([vif(E).wounds.current < blessures, vif(H).usedShieldReactionRound ?? false, isEngagedWith(vif(H), vif(E))]).toEqual([true, false, true]);
      });

      it('frapper du bouclier le retire comme bouclier jusqu’à l’ouverture du prochain Tour du porteur (CRB 087 l.40)', () => {
        const { H: [H], E } = porteBouclier(DUEL_5E, 1);
        applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), BOUCLIER, coup(true), { suite: { passe: PASSE } });
        const apres: (string | undefined)[] = [vif(H).bouclierAFrappe];
        advanceTurn(banc.getState, banc.setState);
        apres.push(vif(H).bouclierAFrappe);
        advanceTurn(banc.getState, banc.setState);
        lancerLeRoundDu(banc);
        apres.push(vif(H).bouclierAFrappe);
        expect([...apres, banc.getState().battle!.order[banc.getState().battle!.turn]]).toEqual([BOUCLIER.uid, BOUCLIER.uid, undefined, H.id]);
      });

      it('le coup gagné porté du bouclier, mode Repousser armé : la poussée part sur ce coup-là, il porte toujours son bouclier (CRB 021 l.592 ; CRB 087 l.40)', () => {
        const { H: [H], E } = porteBouclier(DUEL_5E, 1);
        expect(offre(H, 'repousse')?.gate.ok).toBe(true);
        banc.getState().basculerLeModeDeTouche('repousse');
        const blessures = vif(E).wounds.current;
        applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), BOUCLIER, coup(true), { suite: { passe: PASSE } });
        expect([vif(H).bouclierAFrappe, vif(E).wounds.current, vif(H).usedShieldReactionRound, isEngagedWith(vif(H), vif(E))])
          .toEqual([BOUCLIER.uid, blessures, true, false]);
      });

      it('après une frappe du bouclier, la poussée s’offre et part au coup suivant du même Tour (CRB 021 l.592 ; CRB 087 l.40)', () => {
        const { H: [H], E } = porteBouclier(DUEL_5E, 1);
        applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), BOUCLIER, coup(true), { suite: { passe: PASSE } });
        expect([vif(H).bouclierAFrappe, offre(H, 'repousse')?.gate.ok]).toEqual([BOUCLIER.uid, true]);
        banc.getState().basculerLeModeDeTouche('repousse');
        const blessures = vif(E).wounds.current;
        frapper(H, E, coup(true));
        expect([vif(E).wounds.current, vif(H).usedShieldReactionRound, isEngagedWith(vif(H), vif(E))]).toEqual([blessures, true, false]);
      });

      it('après une frappe du bouclier, le prêt de ses PA ne s’offre plus, après une frappe à l’épée si (CRB 087 l.40)', () => {
        const A = allieAdjacent();
        const { H: [H], E } = porteBouclier(DUEL_5E, 1, [herosDeLElan(), A]);
        placerLAllie(H, A);
        const offerte = (): boolean => offre(H, 'protection-du-bouclier')?.gate.ok ?? false;
        applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), MELEE, coup(true), { suite: { passe: PASSE } });
        const apresLEpee = offerte();
        applyAttackResult(banc.getState, banc.setState, vif(H), vif(E), BOUCLIER, coup(true), { suite: { passe: PASSE } });
        expect([apresLEpee, elanDe(vif(H)) > 0, offerte()]).toEqual([true, true, false]);
      });
    });

    it.each(['tenu', 'sanglé'] as const)('prête les PA du bouclier %s aux seules localisations couvertes, une fois par Round', (port) => {
      const A = allieAdjacent();
      const { H: [H] } = porteBouclier(DUEL_5E, 1, [herosDeLElan(), A]);
      placerLAllie(H, A);
      if (port === 'sanglé') {
        const porteur = vif(H);
        poserLInventaire(porteur, [...(porteur.items ?? []), {
          uid: 'bouclier-sangle', kind: 'melee', label: BOUCLIER.label, shield: true, equipped: true, enc: 2,
          qualities: BOUCLIER.qualities, damage: BOUCLIER.damage,
        }]);
        recomputeLoadout(porteur, DUEL_5E);
      }
      const pa = () => LOCALISATIONS_DE_COUP.map((loc) => effectiveArmourAt(vif(A), loc, DUEL_5E));
      const avant = pa();
      const o = offre(H, 'protection-du-bouclier');
      expect(o?.porteurId, 'l’allié adjacent sans bouclier').toBe(A.id);
      const { verbe, args } = o!.geste!;
      (banc.getState()[verbe] as (...a: unknown[]) => void)(...args);
      const couverture = port === 'tenu' ? { apAll: 2 } : { apAt: { tete: 2, corps: 2, brasG: 2 } };
      expect(vif(A).activeEffects).toMatchObject([{ ...couverture, source: { kind: 'talent', id: SHIELDSMAN_FX } }]);
      expect(pa().map((n, i) => n - avant[i])).toEqual(LOCALISATIONS_DE_COUP.map((loc) =>
        port === 'tenu' || ['tete', 'corps', 'brasG'].includes(loc) ? 2 : 0));
      expect([elanDe(vif(H)), vif(H).usedShieldReactionRound]).toEqual([0, true]);
      poserLElan(vif(H), 1);
      expect(offre(H, 'protection-du-bouclier')?.gate).toEqual({ ok: false, reason: { motif: 'bouclierUtilise' } });
      expect(offre(H, 'repousse'), 'ni la poussée en attaque').toBeUndefined();
      const round = banc.getState().battle!.round;
      while (banc.getState().battle!.round === round) advanceTurn(banc.getState, banc.setState);
      expect([vif(A).activeEffects ?? [], vif(H).usedShieldReactionRound]).toEqual([[], false]);
      expect(pa()).toEqual(avant);
    });

    it('l’allié adjacent qui tient un bouclier ne reçoit pas la protection', () => {
      const A = allieAdjacent();
      const { H: [H] } = porteBouclier(DUEL_5E, 1, [herosDeLElan(), A]);
      placerLAllie(H, A);
      expect(offre(H, 'protection-du-bouclier')?.porteurId, 'témoin : sans bouclier, il la reçoit').toBe(A.id);
      vif(A).weapons = [MELEE, { ...BOUCLIER, uid: 'bouclier-a' }];
      expect(offre(H, 'protection-du-bouclier')).toBeUndefined();
    });

    it('sans bouclier, rien ne s’offre, même un allié adjacent sans bouclier', () => {
      const A = allieAdjacent();
      const { H: [H] } = porteBouclier(DUEL_5E, 1, [herosDeLElan(), A]);
      placerLAllie(H, A);
      vif(H).weapons = [MELEE];
      expect([offre(H, 'repousse'), offre(H, 'protection-du-bouclier')]).toEqual([undefined, undefined]);
    });

    it('témoin 4e : le Porte-Bouclier du LDB n’ouvre ni la poussée en attaque ni le prêt du bouclier, même un allié adjacent sans bouclier', () => {
      const A = allieAdjacent();
      const { H: [H] } = porteBouclier(undefined, 1, [herosDeLElan(), A]);
      placerLAllie(H, A);
      expect([offre(H, 'repousse'), offre(H, 'protection-du-bouclier')]).toEqual([undefined, undefined]);
    });
  });

  describe('Disarm (CRB 021 l.195)', () => {
    /** Les dés de la Dispersion que le banc pose : la direction, puis la distance en pieds. */
    const DIRECTION = 5;
    const PIEDS = 10;
    const dispersion = (e: CascadeStep): number | undefined => (e.kind !== 'dispersionDe' ? undefined : e.meta?.dispersion?.direction === undefined ? DIRECTION : PIEDS);
    /** Une Melee Attack qui touche au DR final `sl` du Test opposé (CRB 036 l.40). */
    const coupA = (sl: number): AttackResult => ({ ...coup(true), netSL: sl });
    /** Les objets au sol, à la case de leur décor. */
    const auSol = (): { pos: { x: number; y: number }; uids: string[] }[] => {
      const s = banc.getState();
      return Object.entries(s.objetsAuSol).map(([id, lot]) => ({ pos: { ...s.scene!.entities.find((e) => e.id === id)!.pos! }, uids: lot.map((i) => i.uid) }));
    };
    const tient = (c: Combatant, uid: string): boolean => vif(c).weapons.some((w) => w.uid === uid);
    /** E tient en main une lame, objet de son inventaire (copie de celle de H), `fixee` à sa main ou non. */
    function armerE(H: Combatant, E: Combatant, fixee = false): string {
      const lame: ItemInstance = { ...structuredClone(vif(H).items!.find((i) => i.uid === armeDeMainPrincipale(vif(H), DUEL_5E).uid)!), uid: 'lame-e', ...(fixee ? { capabilities: { disarmImmune: true } } : {}) };
      Object.assign(vif(E), { items: [lame], loadouts: [{ id: 'set-e', main: lame.uid }], activeLoadoutId: 'set-e' });
      recomputeLoadout(vif(E), DUEL_5E);
      return lame.uid;
    }

    it('le Talent arme le Désarmement contre un adversaire Engagé armé de même Taille ; témoin 4e : il ne s’offre pas', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      armerE(H, E);
      vif(E).size = vif(H).size;
      expect(offre(H, 'desarmement')?.gate.ok).toBe(true);
      const { H: [H4], E: E4 } = duel();
      apprendre(vif(H4), DESARMER);
      armerE(H4, E4);
      expect(offre(H4, 'desarmement')).toBeUndefined();
    });

    it.each<[string, (H: Combatant, E: Combatant) => void]>([
      ['plus grand', (H, E) => { armerE(H, E); vif(E).size = 'grande'; }],
      ['sans arme', (_H, E) => { vif(E).weapons = []; }],
      ['dont l’arme est fixée à la main', (H, E) => { armerE(H, E, true); }],
      ['dont la seule arme est montée', (H, E) => { armerE(H, E); vif(E).weapons[0].mountSide = 'proue'; }],
      ['armé en secondaire seulement', (H, E) => { armerE(H, E); vif(E).weapons[0].hand = 'secondaire'; }],
    ])('contre un adversaire %s, l’offre se ferme', (_nom, poser) => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      poser(H, E);
      expect(offre(H, 'desarmement')?.gate).toEqual({ ok: false, reason: { motif: 'aucuneArmeADesarmer' } });
    });

    it('à +4 DR : sans Dégâts, l’arme tenue de la cible vole à 1d10 pieds dans la direction de la Dispersion, dés posés à la porte ; la saisie refusée garde le Momentum', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      const lame = armerE(H, E);
      vif(E).size = vif(H).size;
      banc.getState().basculerLeModeDeTouche('desarmement');
      const blessures = vif(E).wounds.current;
      frapper(H, E, coupA(4));
      const kinds = draineCascade(banc.getState, 30, dispersion, (e) => (e.kind === 'saisieEnLAir' ? 'laisser' : undefined));
      const s = banc.getState();
      const arrivee = scatter(vif(H).pos!, vif(E).pos!, DIRECTION, PIEDS * 0.3048, sceneMetresPerTile(s.scene), s.scene?.dimensions, DUEL_5E);
      expect(kinds, 'la saisie offerte, puis direction et distance à la porte').toEqual(['saisieEnLAir', 'dispersionDe', 'dispersionDe']);
      expect([vif(E).wounds.current, tient(E, lame), vif(H).modeDeTouche, elanDe(vif(H))], 'pas de Dégâts, désarmé, mode consommé, Momentum gardé').toEqual([blessures, false, undefined, 1]);
      expect(auSol()).toEqual([{ pos: arrivee, uids: [lame] }]);
    });

    it.each(['melee', 'distance'] as const)('sans parade, la cible perd aussi sa principale Défensive ou à distance (%s)', (kind) => {
      const defensive = 'defensive-du-duel';
      const cat = catalogueDuDuel(DUEL_5E.composition, { qualities: [qualiteDeFixture(defensive, { bonusDOpposition: 1 })] });
      const { H: [H], E } = duel(cat);
      apprendre(vif(H), DESARMER);
      const uid = armerE(H, E);
      const objet = vif(E).items![0];
      objet.kind = kind;
      if (kind === 'melee') objet.qualities = [{ id: defensive }];
      recomputeLoadout(vif(E), cat);
      vif(E).size = vif(H).size;
      expect(armeDeMainPrincipale(vif(E), cat).uid).not.toBe(uid);
      expect(offre(H, 'desarmement')?.gate.ok).toBe(true);
      banc.getState().basculerLeModeDeTouche('desarmement');
      frapper(H, E, coupA(4));
      draineCascade(banc.getState, 30, dispersion, (e) => (e.kind === 'saisieEnLAir' ? 'laisser' : undefined));
      expect([tient(E, uid), auSol().map((o) => o.uids)]).toEqual([false, [[uid]]]);
    });

    it('la cible perd l’arme qui a paré, pas celle de sa main principale', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      const lame = armerE(H, E);
      const dague: ItemInstance = { ...structuredClone(vif(E).items![0]), uid: 'dague-e' };
      Object.assign(vif(E), { items: [...vif(E).items!, dague], loadouts: [{ id: 'set-e', main: lame, secondaire: dague.uid }] });
      recomputeLoadout(vif(E), DUEL_5E);
      vif(E).size = vif(H).size;
      banc.getState().basculerLeModeDeTouche('desarmement');
      frapper(H, E, { ...coupA(4), parryWeapon: vif(E).weapons.find((w) => w.uid === dague.uid) });
      draineCascade(banc.getState, 30, dispersion, (e) => (e.kind === 'saisieEnLAir' ? 'laisser' : undefined));
      expect([tient(E, lame), tient(E, dague.uid)]).toEqual([true, false]);
    });

    it.each([[false, 'sans le mode'], [true, 'au Désarmement, l’après-coup suspendu par la saisie puis repris']])(
      'une touche malgré la Parade réussie déclenche une fois `onToucheMalgreLaDefense` (%s : %s) (CRB 021 l.522)', (desarme) => {
        const compteur = { id: 'compteur-de-test', type: 'talents', label: 'Compteur de test', source: { book: 'livre-de-base', page: 1 }, max: 1, rendu: null,
          effects: [{ trigger: 'onToucheMalgreLaDefense', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'corruption', amount: 1 }] } } }] };
        const { H: [H], E } = duel(catalogueDuDuel(DUEL_5E.composition, { talents: [compteur] }));
        apprendre(vif(H), DESARMER);
        vif(E).followsCharacterRules = true; // Le compteur de Corruption requiert un PNJ soumis aux règles de personnage (#4096).
        apprendre(vif(E), compteur.id);
        const lame = armerE(H, E);
        vif(E).size = vif(H).size;
        if (desarme) banc.getState().basculerLeModeDeTouche('desarmement');
        const avant = vif(E).corruption ?? 0;
        frapper(H, E, { ...coupA(4), defenderRoll: 34, defenderDetail: jet(true, 34), parryWeapon: vif(E).weapons.find((w) => w.uid === lame) });
        draineCascade(banc.getState, 30, dispersion, (e) => (e.kind === 'saisieEnLAir' ? 'laisser' : undefined));
        expect([(vif(E).corruption ?? 0) - avant, tient(E, lame)]).toEqual([1, !desarme]);
      });

    it('l’arme partie tombe à l’arrivée de sa Dispersion, même quand le désarmeur a quitté le combat entre-temps', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      const lame = armerE(H, E);
      vif(E).size = vif(H).size;
      banc.getState().basculerLeModeDeTouche('desarmement');
      frapper(H, E, coupA(4));
      const s0 = banc.getState();
      const arrivee = scatter(vif(H).pos!, vif(E).pos!, DIRECTION, PIEDS * 0.3048, sceneMetresPerTile(s0.scene), s0.scene?.dimensions, DUEL_5E);
      draineCascade(banc.getState, 30, (e) => {
        if (e.kind === 'dispersionDe' && banc.getState().battle!.combatants.some((c) => c.id === H.id)) {
          const b = banc.getState().battle!;
          banc.setState({ battle: { ...b, combatants: b.combatants.filter((c) => c.id !== H.id) }, party: banc.getState().party.filter((c) => c.id !== H.id) });
        }
        return dispersion(e);
      }, (e) => (e.kind === 'saisieEnLAir' ? 'laisser' : undefined));
      expect([tient(E, lame), auSol()]).toEqual([false, [{ pos: arrivee, uids: [lame] }]]);
    });

    it('à +3 DR : Dégâts normaux, l’arme gardée', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      const lame = armerE(H, E);
      vif(E).size = vif(H).size;
      banc.getState().basculerLeModeDeTouche('desarmement');
      const blessures = vif(E).wounds.current;
      frapper(H, E, coupA(3));
      expect(draineCascade(banc.getState, 30, dispersion)).toEqual([]);
      expect([vif(E).wounds.current < blessures, tient(E, lame), vif(H).modeDeTouche, auSol()]).toEqual([true, true, undefined, []]);
    });

    it('la saisie au vol, offerte au joueur qui a le Momentum (gagné par la touche, CRB 037 l.11) : l’arme lui revient, le Momentum perdu', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(H), DESARMER);
      const lame = armerE(H, E);
      vif(E).size = vif(H).size;
      banc.getState().basculerLeModeDeTouche('desarmement');
      frapper(H, E, coupA(4));
      const kinds = draineCascade(banc.getState, 30, dispersion, (e) => (e.kind === 'saisieEnLAir' ? 'saisir' : undefined));
      expect(kinds).toEqual(['saisieEnLAir']);
      expect([tient(E, lame), vif(H).items?.some((i) => i.uid === lame), elanDe(vif(H)), auSol()]).toEqual([false, true, 0, []]);
    });

    it('l’attaquant PNJ qui a le Momentum saisit l’arme au vol', () => {
      const { H: [H], E } = duel(DUEL_5E);
      apprendre(vif(E), DESARMER);
      vif(E).size = vif(H).size;
      vif(E).modeDeTouche = 'desarmement';
      const arme = armeDeMainPrincipale(vif(H), DUEL_5E).uid!;
      frapper(E, H, coupA(5));
      expect(draineCascade(banc.getState, 30, dispersion), 'aucune étape : ni offre, ni Dispersion').toEqual([]);
      expect([tient(H, arme), vif(E).items?.some((i) => i.uid === arme), elanDe(vif(E))]).toEqual([false, true, 0]);
    });

    it('contre un adversaire devenu plus grand à la frappe, le mode ne joue pas : la touche inflige ses Dégâts', () => {
      const { H: [H], E } = duel(DUEL_5E);
      vif(E).modeDeTouche = 'desarmement';
      vif(E).size = 'tresPetite';
      const arme = armeDeMainPrincipale(vif(H), DUEL_5E).uid!;
      const blessures = vif(H).wounds.current;
      frapper(E, H, coupA(6));
      draineCascade(banc.getState, 30, dispersion);
      expect([vif(H).wounds.current < blessures, tient(H, arme), vif(E).modeDeTouche]).toEqual([true, true, undefined]);
    });
  });
  describe('Politique de l’IA : le mode de touche qu’elle arme par le geste du joueur, puis frappe', () => {
    /** La fixture d'un cas : H, la cible, E, l'IA, et les autres héros du duel. */
    type Prep = (H: Combatant, E: Combatant, autres: Combatant[]) => void;
    /** Les modes que l'IA E, aux Talents `talents`, arme au geste du joueur contre H à son Turn, et le mode qu'elle porte
     *  à sa frappe. */
    function armesDeLIA(talents: string[], prep: Prep = () => {}, party: Combatant[] = [herosDeLElan()]): [string[], string | null] {
      const { H: [H, ...autres], E } = duel(DUEL_5E, party);
      for (const id of talents) apprendre(vif(E), id);
      vif(E).size = vif(H).size;
      prep(vif(H), vif(E), autres.map(vif));
      const verbe = banc.getState().basculerLeModeDeTouche;
      const appels: string[] = [];
      banc.setState({ basculerLeModeDeTouche: (m) => { appels.push(m); verbe(m); } });
      jouerLeTourDeLIA(banc, H.id, E.id);
      expect([defenseEnCours(banc.getState())?.attackerId, defenseEnCours(banc.getState())?.defenderId], 'E frappe H').toEqual([E.id, H.id]);
      return [appels, vif(E).modeDeTouche ?? null];
    }
    /** Les actions de mode de touche que la barre ouvre à E à son Turn. */
    const modesOfferts = (E: Combatant): string[] => {
      donnerUnTourNeuf(banc, E.id);
      return offres(E).flatMap((o) => (o.gate.ok && o.def.modeDeTouche ? [o.def.modeDeTouche] : [])).sort();
    };

    it.each<[string, string[], Prep | undefined, string[]]>([
      ['le Désarmement contre un héros armé', [DESARMER], undefined, ['desarmement']],
      ['rien contre un héros désarmé', [DESARMER], (H) => { H.weapons = []; }, []],
      ['rien au Battement en duel, même contre un héros qui pare : la Blessure vaut mieux', [BATTEMENT], (H) => { expect(bestDefenseMode(H, DUEL_5E, {}), 'prémisse : H pare').toBe('parade'); }, []],
      ['rien au Battement contre un héros qui ne pare pas', [BATTEMENT], (H) => { H.skills = [...H.skills.filter((sk) => sk.id !== 'esquive'), { id: 'esquive', advances: 60, characteristic: 'agilite' }]; expect(bestDefenseMode(H, DUEL_5E, {}), 'prémisse : H esquive').toBe('esquive'); }, []],
      ['jamais la Repousse', [SHIELDSMAN_FX], (_H, E) => { E.weapons = [MELEE, BOUCLIER]; poserLElan(E, 1); expect(modesOfferts(E), 'prémisse : offerte').toEqual(['repousse']); }, []],
      ['le Désarmement avant le Battement quand les deux s’offrent', [DESARMER, BATTEMENT], (_H, E) => { expect(modesOfferts(E), 'prémisse : les deux offerts').toEqual(['battement', 'desarmement']); }, ['desarmement']],
    ])('%s', (_nom, talents, prep, armes) => {
      expect(armesDeLIA(talents, prep)).toEqual([armes, armes[0] ?? null]);
    });

    it('le Battement contre un héros qui pare, quand les coups d’un des siens en profitent', () => {
      const prep: Prep = (H, E, [A]) => {
        A.camp = 'ennemis';
        A.pos = { x: H.pos!.x, y: H.pos!.y + 1 };
        A.weapons = [{ ...MELEE, damage: { plusBF: true, flat: 9 } }];
        E.weapons = [{ ...MELEE, damage: { plusBF: false, flat: 1 } }];
        setEngaged(A, H);
        expect(bestDefenseMode(H, DUEL_5E, {}), 'prémisse : H pare').toBe('parade');
      };
      expect(armesDeLIA([BATTEMENT], prep, [herosDeLElan(), allieAdjacent()])).toEqual([['battement'], 'battement']);
    });

    it('rien contre un héros que la frappe achève', () => {
      expect(armesDeLIA([DESARMER, BATTEMENT], (H) => loseWounds(H, H.wounds.current - 1, null, [], null, DUEL_5E))).toEqual([[], null]);
    });

    it('rien contre le héros plus grand qu’elle frappe, même quand un autre héros Engagé ouvre les modes', () => {
      const prep: Prep = (H, E, [A]) => {
        H.size = 'grande';
        reconcilierLesBlessures(H, [], DUEL_5E);
        H.weapons = H.weapons.map((w) => ({ ...w, damage: { plusBF: true, flat: 9 } }));
        E.weapons = [{ ...MELEE, damage: { plusBF: false, flat: 0 } }];
        A.pos = { x: E.pos!.x, y: E.pos!.y + 1 };
        A.weapons = [{ ...MELEE, damage: { plusBF: true, flat: 0 } }];
        setEngaged(A, E);
        expect(modesOfferts(E), 'prémisse : les modes s’ouvrent par A').toEqual(['battement', 'desarmement']);
      };
      expect(armesDeLIA([DESARMER, BATTEMENT], prep, [herosDeLElan(), allieAdjacent()])).toEqual([[], null]);
    });
  });
});
