/**
 * Le Charme en combat, en Action, au cœur `4e` et à son témoin `5e`. LDB 09 l.91-93, l.101-108 ; LDB 12 l.160 ;
 * LDB 14 l.206, l.217
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testScene } from '../scenes/scene.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { elanDe, poserLElan } from '../engine/elan';
import { detourneDe } from '../engine/engagement';
import type { Combatant } from '../engine/types';
import { actionGate } from './actionRegistry';
import { offresDeLActif } from './verbesDeLaBarre';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { firedAttackBlock } from './combat/environnement';
import { jouerLInfluence } from './combat/coup';
import { catalogueDuDuel, combatDeLElan, DUEL_4E, DUEL_5E, herosDeLElan } from './elanDuDuel.testkit';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { CAPRICIEUX_DE_TEST, TRAIT_CAPRICIEUX } from './capricieux.testkit';
import { battleRng } from './battleRng';
import { testOuvert } from './testDeScene.testkit';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';

afterEach(() => { vi.restoreAllMocks(); retablirLaPartie('combat-portee-voix-m'); });

const CHARMER = 'charmer' as const;

describe('le Charme en combat', () => {
  let banc: Banc;
  const bataille = () => banc.getState().battle!;
  const vif = (c: Combatant): Combatant => bataille().combatants.find((x) => x.id === c.id)!;
  const auTourDe = (c: Combatant): void => {
    banc.setState({ battle: { ...bataille(), turn: bataille().order.indexOf(c.id), acted: false, action: null, movementUsed: 0 }, refus: null });
  };
  /** Le combat au tour du premier héros, orateur à 30 en Charme, face à `n` adversaires de Force Mentale `fm`. */
  function combat(n: number, { cat = DUEL_4E, fm = [] as number[], sociabilite = 30 } = {}): { H: Combatant; A: Combatant; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat as Catalogue, desFixes: false });
    banc.getState().ensemencerLeTirage(3);
    const { H: [H, A], E } = combatDeLElan(banc, testScene(), [herosDeLElan(), herosDeLElan('A')], n);
    const order = [H, A, ...E].map((c) => c.id);
    banc.setState({ battle: { ...bataille(), order, baseOrder: order, turn: 0 } });
    vif(H).characteristics.sociabilite = sociabilite;
    fm.forEach((v, i) => { vif(E[i]).characteristics['force-mentale'] = v; });
    return { H, A, E };
  }
  const contexte = (c: Combatant) => {
    const s = banc.getState();
    return { scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, state: s };
  };
  const offerte = (c: Combatant): boolean => offresDeLActif(contexte(c)).some((o) => o.actionId === CHARMER);
  const raison = (c: Combatant) => actionGate(CHARMER, contexte(c)).reason;
  const detournes = (de: Combatant, E: Combatant[]): string[] => E.filter((e) => detourneDe(vif(e), vif(de), bataille().combatants, banc.getState().catalogue)).map((e) => e.id);
  const etapeOuverte = () => banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
  /** Le Charme joué, aux dés de l'opposant puis de l'orateur. */
  function charmer(opposant: number, orateur: number) {
    imposerLesD100(opposant, orateur);
    banc.getState().tenterDIntimider(CHARMER);
    const etape = etapeOuverte();
    banc.getState().jetLancer('cascade', etape.id);
    const { result } = etapeOuverte();
    banc.getState().jetValider('cascade');
    vi.restoreAllMocks();
    return { etape, opposant: etape.meta!.opposed!.attackerId, cibles: etape.meta!.cibles as string[], net: result!.sl - etape.meta!.opposed!.aT.sl };
  }
  function unRound(H: Combatant): void {
    franchirLeRound(banc, bataille().order);
    lancerLeRoundDu(banc);
    auTourDe(H);
  }

  describe('l’offre (LDB 09 l.103)', () => {
    it('4e : offerte face à un adversaire sensible ; absente la règle éteinte, et au 5e', () => {
      const { H } = combat(1);
      expect([offerte(H), raison(H)]).toEqual([true, undefined]);
      expect(offerte(combat(1, { cat: catalogueDuDuel({ regles: { 'combat-charme': false } }) }).H)).toBe(false);
      expect(offerte(combat(1, { cat: DUEL_5E }).H)).toBe(false);
    });

    it('4e : absente face aux seuls insensibles, ou trop loin pour la voix', () => {
      const { H, E: [gobelin, chien] } = combat(2);
      vif(gobelin).groups = ['peau-verte'];
      expect(offerte(H)).toBe(true);
      vif(chien).traits = [...(vif(chien).traits ?? []), { id: 'bestial' }];
      expect(offerte(H)).toBe(false);
      const loin = combat(1);
      vif(loin.H).pos = { x: 10, y: 10 };
      vif(loin.E[0]).pos = { x: 13, y: 10 };
      expect(offerte(loin.H)).toBe(true);
      reglerLaPartie('combat-portee-voix-m', 2);
      expect(offerte(loin.H)).toBe(false);
    });

    it('en Frénésie, aucune action de ce Test opposé ne se joue (LDB 21 l.33 ; CRB 041 l.33)', () => {
      for (const cat of [DUEL_4E, DUEL_5E]) {
        const { H } = combat(1, { cat });
        vif(H).psychState = [{ type: 'frenesie' }] as never;
        const actions = collectionDuCatalogue('actions', cat).filter((a) => a.run === 'tenterDIntimider').map((a) => a.id);
        expect(actions).toContain('intimider');
        for (const id of actions) expect(actionGate(id, contexte(H)).reason, id).toEqual({ motif: 'frenzyOnly' });
      }
    });

    it('4e : tous les sensibles déjà détournés, elle est refusée', () => {
      const { H, E } = combat(1);
      jouerLInfluence(banc.getState, bataille(), vif(H), CHARMER, E.map(vif), 'gagne');
      expect([offerte(H), raison(H)]).toEqual([true, { motif: 'noCharmerTarget' }]);
    });
  });

  describe('face à une cible Capricieuse (MSRC 52 l.19-29)', () => {
    const AVEC_LE_TRAIT = catalogueDuDuel({ regles: {} }, { traits: [TRAIT_CAPRICIEUX] });
    /** Le combat dont la cible, ou l'allié `A`, porte le Trait ; le d10 de l'humeur tombe à `d10`. */
    const capricieux = (qui: 'A' | 'E', d10: number) => {
      const c = combat(1, { cat: AVEC_LE_TRAIT });
      vif(qui === 'A' ? c.A : c.E[0]).traits = [{ id: CAPRICIEUX_DE_TEST }];
      vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => (max === 10 ? d10 : 50));
      return c;
    };

    it.each([[1, -2], [3, -1], [9, 1], [10, 2]])('4e : Charmer tire son d10 avant le Test, %i → DR %i', (d10, dr) => {
      capricieux('E', d10);
      banc.getState().tenterDIntimider(CHARMER);
      expect(etapeOuverte().modsDR).toMatchObject([{ dr }]);
      expect(etapeOuverte().annulable, 'le dé tombé, le Test ne s’annule plus').toBeUndefined();
    });

    it('4e : sans le Trait, aucun dé, et Intimider (Force) n’en tire pas', () => {
      const { E } = combat(1);
      banc.getState().tenterDIntimider(CHARMER);
      expect([etapeOuverte().modsDR, etapeOuverte().annulable]).toEqual([undefined, {}]);
      const c = capricieux('E', 1);
      banc.getState().tenterDIntimider('intimider', c.E[0].id);
      expect([E.length, etapeOuverte().modsDR]).toEqual([1, undefined]);
    });

    it('4e : Commander un allié Capricieux tire le dé, un autre non', () => {
      const transmettre = (qui: 'A' | 'E') => {
        const { H, A } = capricieux(qui, 1);
        poserLElan(vif(H), 2);
        banc.getState().transmettreLeMomentum(A.id);
        return testOuvert(banc.getState())!.modsDR;
      };
      expect(transmettre('A')).toMatchObject([{ dr: -2 }]);
      expect(transmettre('E')).toBeUndefined();
    });
  });

  describe('le Test (LDB 09 l.91-93, l.101-105)', () => {
    it('4e : sans choix, contre le Calme moyen, la plus faible Force Mentale d’abord puis le plus proche, à l’enjeu de sa règle', () => {
      const egaux = combat(3, { fm: [40, 20, 20] });
      vif(egaux.H).pos = { x: 10, y: 10 };
      vif(egaux.E[1]).pos = { x: 14, y: 10 };
      vif(egaux.E[2]).pos = { x: 11, y: 10 };
      expect(charmer(96, 1).cibles).toEqual([egaux.E[2], egaux.E[1], egaux.E[0]].map((e) => e.id));
      const { E } = combat(3, { fm: [40, 20, 50] });
      const { etape, opposant, cibles } = charmer(96, 1);
      expect(cibles).toEqual([E[1], E[0], E[2]].map((e) => e.id));
      expect(opposant, 'moyenne 37').toBe(E[0].id);
      expect(etape).toMatchObject({ difficulty: 'intermediaire', stake: { from: { kind: 'regle', id: 'charme-en-combat' } }, meta: { opposed: { test: { skill: { id: 'calme' } } } } });
    });

    it('4e : gagné, Bonus de Sociabilité + DR cibles détournées jusqu’à la fin du Round, +1 Avantage ; Orateur les multiplie', () => {
      const jouer = (orateur: boolean) => {
        const { H, E } = combat(3, { sociabilite: 11, fm: [20, 20, 20] });
        if (orateur) vif(H).talents = [{ talentId: 'orateur', times: 1 }];
        const { cibles, net } = charmer(25, 1);
        const touches = Math.min(3, (1 + net) * (orateur ? 5 : 1));
        expect(detournes(H, E).sort()).toEqual(cibles.slice(0, touches).sort());
        expect([elanDe(vif(H)), bataille().acted]).toEqual([1, true]);
        return { H, E, touches };
      };
      const seul = jouer(false);
      expect([seul.touches > 0, seul.touches < 3], 'prémisse : certains, pas tous').toEqual([true, true]);
      const { H, E } = jouer(true);
      expect(detournes(H, E)).toHaveLength(3);
      expect(firedAttackBlock(banc.getState, vif(E[0]), vif(H))).toMatchObject({ motif: 'detourneDeLaCible' });
      unRound(H);
      expect(detournes(H, E)).toEqual([]);
    });

    it('4e : perdu, ses propres détournés reviennent, ceux de son Emprise restent, il perd ses Avantages et le Charme n’a plus d’incidence', () => {
      const { H, A, E } = combat(3);
      const influence = (qui: Combatant, action: 'charmer' | 'emprise-sur-les-animaux', e: Combatant) => jouerLInfluence(banc.getState, bataille(), vif(qui), action, [vif(e)], 'gagne');
      influence(H, CHARMER, E[0]);
      influence(H, 'emprise-sur-les-animaux', E[1]);
      influence(A, CHARMER, E[2]);
      poserLElan(vif(H), 3);
      expect(detournes(H, E)).toEqual([E[0].id, E[1].id]);
      const { opposant } = charmer(1, 96);
      expect([detournes(H, E), detournes(A, E)]).toEqual([[E[1].id], [E[2].id]]);
      expect([elanDe(vif(H)), elanDe(bataille().combatants.find((c) => c.id === opposant)!)]).toEqual([0, 1]);
      auTourDe(H);
      expect([offerte(H), raison(H)]).toEqual([true, { motif: 'influencePerdue' }]);
      auTourDe(A);
      expect(raison(A), 'l’autre orateur garde la sienne').toBeUndefined();
    });

    it('4e : gagné, l’opposant perd ses Avantages ; sous l’Avantage de groupe, la réserve reste (LDB 14 l.217 ; AA 84 l.43)', () => {
      const { H, E: [E] } = combat(1);
      poserLElan(vif(E), 2);
      charmer(96, 1);
      expect([elanDe(vif(H)), elanDe(vif(E))]).toEqual([1, 0]);
      combat(1, { cat: catalogueDuDuel({ regles: { 'combat-aa-avantage-groupe': true } }) });
      banc.setState({ battle: { ...bataille(), advantagePools: { groupe: 0, ennemis: 2 } } });
      charmer(96, 1);
      expect(bataille().advantagePools).toMatchObject({ groupe: 1, ennemis: 2 });
    });

    it('4e : égalité parfaite, ni effet, ni levée, ni Avantage pris ou perdu (LDB 12 l.160)', () => {
      const { H, E } = combat(2);
      jouerLInfluence(banc.getState, bataille(), vif(H), CHARMER, [vif(E[0])], 'gagne');
      expect(charmer(20, 20).net).toBe(0);
      expect([detournes(H, E), elanDe(vif(H)), elanDe(vif(E[1])), bataille().acted]).toEqual([[E[0].id], 0, 0, true]);
      unRound(H);
      expect(vif(H).influencesDeRencontre?.charmer).toBe('roundPasse');
      expect(charmer(20, 20).net).toBe(0);
      expect([detournes(H, E), vif(H).influencesDeRencontre?.charmer], 'l’essai tient l’influence').toEqual([[], 'ceRound']);
    });
  });

  describe('la fin de l’influence (LDB 09 l.108)', () => {
    it('4e : répétée au Round suivant ; un Round entier sans essai, elle est refusée avec sa raison, et le geste reste sans effet', () => {
      const { H } = combat(1);
      charmer(96, 1);
      unRound(H);
      expect(raison(H)).toBeUndefined();
      charmer(96, 1);
      unRound(H);
      unRound(H);
      expect([offerte(H), raison(H)]).toEqual([true, { motif: 'influencePerdue' }]);
      banc.getState().tenterDIntimider(CHARMER);
      expect(banc.getState().pendingCascade).toBeNull();
    });
  });

  it('4e : un siège invité la joue sur son héros, une cible désignée hors des sensibles est refusée', () => {
    const { H, E: [E, gobelin] } = combat(2);
    vif(gobelin).groups = ['peau-verte'];
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [1, 0, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } as never });
    appliquerLIntentionDUnSiege(banc.getState, 1, 'tenterDIntimider', [CHARMER, gobelin.id]);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'tenterDIntimider', [CHARMER, E.id])).toBe('appliquee');
    expect(etapeOuverte().actorId).toBe(H.id);
  });
});
