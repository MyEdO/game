/**
 * Emprise sur les animaux en combat, au cœur `4e` et à son témoin `5e`, et l'interdit d'attaquer que pose l'op
 * `detourneDeLAuteur` à chaque point d'attaque : joueur, siège invité, IA. LDB 09 l.215-219 ; LDB 14 l.206 ;
 * LDB 21 l.33 ; RM 48 l.257-259
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testScene } from '../scenes/test-fixture';
import { findSpellById, spells, type SpellData } from '../data';
import { bonusDe, poserLesBlessures } from '../engine/characteristics';
import { toucheParLIncantation, type CastResult } from '../engine/magic';
import { hasCondition } from '../engine/conditions';
import { campOf } from '../engine/relations';
import { drFixe } from '../engine/tests.testkit';
import { detourneDe, markAttacked } from '../engine/engagement';
import { elanDe, poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { actionGate } from './actionRegistry';
import { offresDeLActif } from './verbesDeLaBarre';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, jeterLeD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { applyCast } from './combat/resolutionDuSort';
import { PASSE } from './laissezPasser.testkit';
import { buildAiInput } from './combat/vueIA';
import { castTargetBlock } from './combat/incantation';
import { cleaveTargets } from './combat/attaque';
import { firedAttackBlock } from './combat/environnement';
import { resolveAttack } from './combat/resolution';
import { jouerLInfluence } from './combat/coup';
import { ciblesDeManoeuvre, refusDeCibleDeManoeuvre } from './combatManeuvers';
import { freeAttackTargetOk } from './effetsDeManoeuvre';
import { voileDuLieu } from './meteoDuLieu';
import { combatAdvanceBlocked } from './combatGate';
import { DUEL_4E, DUEL_5E, MORSURE, combatDeLElan, herosDeLElan } from './elanDuDuel.testkit';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { adversairesDe } from './monde/ai/frappe';
import { tientLeTour } from './monde/combatants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { ciblesDeLaMonture } from './mount';
import { cibleImposee } from './refusDuTour';
import { deDeCombat, franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';

afterEach(() => { vi.restoreAllMocks(); });

const SORT_PROJECTILE = spells.find((s) => toucheParLIncantation(s) && s.target?.kind === 'count' && s.range?.kind === 'distance')!;
const SORT_REUSSI: CastResult = { cast: true, roll: 42, target: 80, sl: drFixe(2), isCritical: false, isFumble: false, niRequired: 0 };
const EMPRISE = 'emprise-sur-les-animaux' as const;

describe('Emprise sur les animaux en combat', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
  const bataille = () => banc.getState().battle!;
  /** Le combat, chaque héros puis chaque ennemi dans l'ordre, au tour du premier héros ; `betes` : les ennemis animaux. */
  function combat(party: Combatant[], n: number, betes = n, cat: Catalogue = DUEL_4E): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat, desFixes: false });
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = combatDeLElan(banc, testScene(), party, n);
    const order = [...H, ...E].map((c) => c.id);
    banc.setState({ battle: { ...bataille(), order, baseOrder: order, turn: 0 } });
    for (const e of E.slice(0, betes)) vif(e).traits = [...(vif(e).traits ?? []), { id: 'bestial' }];
    return { H, E };
  }
  const poser = (c: Combatant, op: GameOp, auteur: Combatant, rounds = 1): void => {
    applyOps(vif(c), [op], { auteurId: auteur.id, idNeuf: idsDeTest, defaultDurationRounds: rounds, catalogue: banc.getState().catalogue });
  };
  const detourner = (c: Combatant, de: Combatant): void => poser(c, { op: 'detourneDeLAuteur' }, de);
  const estDetourne = (c: Combatant, de: Combatant): boolean => detourneDe(vif(c), vif(de), bataille().combatants, banc.getState().catalogue);
  /** L'Emprise ouverte sur `foeId`, jetée et validée. */
  function influencer(foeId: string) {
    banc.getState().tenterDIntimider(EMPRISE, foeId);
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'intimider')!;
    banc.getState().jetLancer('cascade', etape.id);
    const jete = banc.getState().pendingCascade!.participants.find((s) => s.id === etape.id)!;
    banc.getState().jetValider('cascade');
    return { etape, opposant: etape.meta!.opposed!.attackerId, cibles: etape.meta!.cibles as string[], net: jete.result!.sl - etape.meta!.opposed!.aT.sl };
  }
  const offre = (c: Combatant, cible: Combatant) => {
    const s = banc.getState();
    const ctx = { scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, state: s };
    return offresDeLActif(ctx).some((o) => o.actionId === EMPRISE) ? actionGate(EMPRISE, { ...ctx, args: { targetId: cible.id } }).ok : undefined;
  };
  /** Ce que refuse l'Emprise offerte à `c`, aucune cible désignée. */
  const raison = (c: Combatant) => {
    const s = banc.getState();
    return actionGate(EMPRISE, { scene: s.scene, active: vif(c), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, catalogue: s.catalogue, state: s }).reason;
  };
  const auTourDe = (c: Combatant): void => {
    banc.setState({ battle: { ...bataille(), turn: bataille().order.indexOf(c.id), acted: false, action: null, movementUsed: 0 }, refus: null });
  };
  function unRound(H: Combatant): void {
    franchirLeRound(banc, bataille().order);
    lancerLeRoundDu(banc);
    auTourDe(H);
  }
  /** Le tour de `E`, que l'IA conduit, joué jusqu'à une fenêtre ou la main passée ; rend ceux qu'il a attaqués. */
  function tourDeLIA(E: Combatant): string[] {
    auTourDe(E);
    deDeCombat(50);
    runEnemyAI(banc.getState, banc.setState, E.id);
    banc.jusquA((s) => combatAdvanceBlocked(s) || !tientLeTour(s.battle, E.id));
    const vises = [defenseEnCours(banc.getState())?.defenderId, ...(vif(E).attackedThisRound ?? [])].flatMap((id) => (id ? [id] : []));
    banc.abandonner();
    return [...new Set(vises)];
  }

  describe('la bête en fuite (LRCC 23 l.195 ; LDB 09 l.219)', () => {
    it('4e : l’Emprise la dissuade d’attaquer ce Round, sans la ramener', () => {
      const { H: [H], E: [bete, temoin] } = combat([herosDeLElan()], 2, 2);
      vif(bete).groups = ['animaux-domestiques'];
      applyCast(banc.getState, banc.setState, PASSE, vif(H), [vif(bete)], spells.find((s) => s.id === 'bete-indomptee')!, SORT_REUSSI, false);
      draineCascade(banc.getState, 40);
      const enFuite = () => [(vif(bete).activeEffects ?? []).some((e) => e.effectId === 'bete-en-fuite'), hasCondition(vif(bete), 'brise'), campOf(vif(bete))];
      expect(enFuite()).toEqual([true, true, 'ennemis']);
      jouerLInfluence(banc.getState, bataille(), vif(H), EMPRISE, [vif(bete)], 'gagne');
      expect([enFuite(), estDetourne(bete, H), estDetourne(temoin, H)]).toEqual([[true, true, 'ennemis'], true, false]);
      unRound(H);
      expect([enFuite(), estDetourne(bete, H)]).toEqual([[true, true, 'ennemis'], false]);
    });
  });

  describe('l’action (LDB 09 l.215-219)', () => {
    it('4e : offerte contre un animal, fermée contre un autre adversaire et contre l’animal déjà détourné', () => {
      const { H: [H], E: [bete, homme] } = combat([herosDeLElan()], 2, 1);
      expect([bete, homme].map((e) => offre(H, e))).toEqual([true, false]);
      detourner(bete, H);
      expect(offre(H, bete) ?? false).toBe(false);
    });

    it('4e : sans animal en vue, elle n’est pas offerte ; 5e témoin : jamais', () => {
      const { H: [H], E: [homme] } = combat([herosDeLElan()], 1, 0);
      expect(offre(H, homme)).toBeUndefined();
      const { H: [I], E: [bete] } = combat([herosDeLElan()], 1, 1, DUEL_5E);
      expect(offre(I, bete)).toBeUndefined();
    });

    it('4e : un seul jet contre la meilleure Force Mentale, Bonus de Force Mentale + DR animaux, le choisi puis les plus proches, +1 Avantage', () => {
      const { H: [H], E } = combat([herosDeLElan()], 4, 3);
      vif(E[2]).characteristics['force-mentale'] = 45;
      vif(H).characteristics['force-mentale'] = 10;
      imposerLesD100(40, 1);
      const { etape, opposant, cibles, net } = influencer(E[1].id);
      expect(etape.stake, 'l’enjeu est la règle de l’action').toEqual({ from: { kind: 'regle', id: 'emprise-en-combat' } });
      expect([opposant, cibles[0], [...cibles].sort()]).toEqual([E[2].id, E[1].id, E.slice(0, 3).map((e) => e.id).sort()]);
      const touches = bonusDe(vif(H), 'force-mentale', undefined, DUEL_4E) + net;
      expect([touches > 0, touches < 3], 'prémisse : certains, pas tous').toEqual([true, true]);
      expect(cibles.map((id) => estDetourne(E.find((e) => e.id === id)!, H))).toEqual(cibles.map((_, i) => i < touches));
      expect([elanDe(vif(H)), bataille().acted]).toEqual([1, true]);
      expect(vif(E[1]).psychState ?? [], 'aucune Peur').toEqual([]);
    });

    it('4e : l’interdit tombe à la fin du Round', () => {
      const { H: [H], E: [bete] } = combat([herosDeLElan()], 1);
      imposerLesD100(96, 1);
      influencer(bete.id);
      vi.restoreAllMocks();
      expect(estDetourne(bete, H)).toBe(true);
      advanceTurn(banc.getState, banc.setState);
      expect([bataille().round, estDetourne(bete, H)], 'le tour de l’animal').toEqual([1, true]);
      advanceTurn(banc.getState, banc.setState);
      expect([bataille().round, estDetourne(bete, H)]).toEqual([2, false]);
    });

    it('4e : raté, aucune bête n’en est plus détournée, l’Avantage est perdu, et l’Emprise n’a plus d’incidence', () => {
      const { H: [H], E: [bete, autre] } = combat([herosDeLElan()], 2);
      jouerLInfluence(banc.getState, bataille(), vif(H), EMPRISE, [vif(autre)], 'gagne');
      poserLElan(vif(H), 2);
      expect(estDetourne(autre, H)).toBe(true);
      imposerLesD100(1, 96);
      influencer(bete.id);
      expect([estDetourne(bete, H), estDetourne(autre, H), elanDe(vif(H)), elanDe(vif(bete))]).toEqual([false, false, 0, 1]);
      auTourDe(H);
      expect(raison(H)).toEqual({ motif: 'influencePerdue' });
    });

    it('4e : arrêtée un Round entier, l’Emprise n’a plus d’incidence', () => {
      const { H: [H], E: [bete] } = combat([herosDeLElan()], 1);
      imposerLesD100(96, 1);
      influencer(bete.id);
      vi.restoreAllMocks();
      unRound(H);
      expect(raison(H), 'le Round suivant, elle se répète').toBeUndefined();
      unRound(H);
      expect(raison(H)).toEqual({ motif: 'influencePerdue' });
      banc.getState().tenterDIntimider(EMPRISE, bete.id);
      expect(banc.getState().pendingCascade).toBeNull();
    });

    it('4e : un siège invité la joue sur son héros', () => {
      const { H: [H], E: [bete] } = combat([herosDeLElan()], 1);
      banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [1, 0, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } as never });
      expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'tenterDIntimider', [EMPRISE, bete.id])).toBe('appliquee');
      expect(banc.getState().pendingCascade?.participants.find((s) => s.kind === 'intimider')?.actorId).toBe(H.id);
    });
  });

  describe('l’interdit : un prédicat, tous les points d’attaque (LDB 09 l.219)', () => {
    /** Le duel à deux héros au contact de l'animal, détourné du premier. */
    function detourne() {
      const { H: [H, A], E: [bete] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      Object.assign(vif(H), { pos: { x: 10, y: 10 } });
      Object.assign(vif(bete), { pos: { x: 11, y: 10 } });
      Object.assign(vif(A), { pos: { x: 12, y: 10 } });
      detourner(bete, H);
      return { H, A, bete };
    }
    const motif = () => (banc.getState().refus as unknown as { raison?: { motif?: string } } | null)?.raison?.motif;

    it('IA : l’animal attaque l’autre, jamais l’auteur ; seul avec lui, il n’attaque pas', () => {
      const { H, A, bete } = detourne();
      expect(adversairesDe(buildAiInput(vif(bete), banc.getState)).map((c) => c.id)).toEqual([A.id]);
      expect(tourDeLIA(bete)).toEqual([A.id]);
      const seul = combat([herosDeLElan()], 1);
      expect(tourDeLIA(seul.E[0]), 'prémisse : libre, il attaque').toEqual([seul.H[0].id]);
      const lie = combat([herosDeLElan()], 1);
      detourner(lie.E[0], lie.H[0]);
      expect(tourDeLIA(lie.E[0])).toEqual([]);
      void H;
    });

    it('joueur : l’animal du joueur adverse, tenu par le siège du MJ, voit son clic refusé sur l’auteur et admis sur l’autre', () => {
      const { H, A, bete } = detourne();
      banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: 1, ownership: { [H.id]: 0, [A.id]: 0 }, slots: [1, 0, 0, 0], seatNames: { 0: 'Hôte', 1: 'MJ' } } as never });
      auTourDe(bete);
      const clic = (c: Combatant) => appliquerLIntentionDUnSiege(banc.getState, 1, 'cliquerLaCase', [vif(c).pos!, c.id, { confirm: true }]);
      expect(clic(H)).toBe('appliquee');
      expect(attaqueEnCours(banc.getState())).toBeNull();
      clic(A);
      expect(attaqueEnCours(banc.getState())).toMatchObject({ attackerId: bete.id, targetId: A.id });
    });

    it('joueur : la charge et la frappe portent le motif, le tir et la mêlée la même cause', () => {
      const { H, A, bete } = detourne();
      expect(firedAttackBlock(banc.getState, vif(bete), vif(H))).toMatchObject({ motif: 'detourneDeLaCible' });
      expect(firedAttackBlock(banc.getState, vif(bete), vif(A))).toBeNull();
      vif(bete).camp = 'groupe';
      vif(H).camp = 'ennemis';
      vif(bete).pos = { x: 14, y: 10 };
      auTourDe(bete);
      banc.getState().cliquerLeCombattant(H.id, { confirm: true, intentionId: 'charge' });
      expect([motif(), attaqueEnCours(banc.getState()), vif(bete).pos]).toEqual(['detourneDeLaCible', null, { x: 14, y: 10 }]);
    });

    it('le jet d’attaque, l’attaque gratuite, la manœuvre, la zone, le balayage et la monture l’écartent tous', () => {
      const { H, A, bete } = detourne();
      const { battle, scene, catalogue: cat, campaignNarratif } = banc.getState();
      const b = battle!, arme = vif(bete).weapons[0];
      expect([H, A].map((c) => !!resolveAttack(banc.getState, vif(bete), vif(c), arme, jeterLeD100))).toEqual([false, true]);
      expect([H, A].map((c) => freeAttackTargetOk(scene, b, vif(bete), MORSURE, vif(c), cat))).toEqual([false, true]);
      const morsure = (cat['maneuvers.json'] as readonly { id: string }[]).find((m) => m.id === MORSURE)!;
      expect([H, A].map((c) => refusDeCibleDeManoeuvre(scene, b, voileDuLieu(banc.getState(), vif(bete)), banc.getState().possessions, vif(bete), morsure as never, vif(c), cat))).toEqual(['interdite', null]);
      const zone = { ...morsure, ciblage: 'zone', range: { plus: 20 }, blast: { plus: 1 } } as never;
      expect(ciblesDeManoeuvre(scene, b, voileDuLieu(banc.getState(), vif(bete)), banc.getState().possessions, vif(bete), zone, vif(H), cat).center?.id).toBe(A.id);
      expect(cleaveTargets(objetDuNarratif(campaignNarratif, cat), scene, b, vif(bete), [], cat).map((c) => c.id)).toEqual([A.id]);
      expect(ciblesDeLaMonture(scene, b, vif(bete), cat).map((c) => c.id)).toEqual([A.id]);
    });

    it('le Projectile magique est refusé sur l’auteur, admis sur l’autre ; un Sort qui ne touche pas reste ouvert', () => {
      const { H, A, bete } = detourne();
      const projectile = SORT_PROJECTILE, inoffensif = findSpellById('alerte')!;
      const refus = (sort: SpellData, c: Combatant) => castTargetBlock(banc.getState, vif(bete), sort, vif(c))?.refus.motif;
      expect([refus(projectile, H), refus(projectile, A), refus(inoffensif, H)]).toEqual(['detourneDeLaCible', undefined, undefined]);
    });

    it('la Frénésie prend le plus proche des autres ; sans autre adversaire, aucune cible (LDB 21 l.33)', () => {
      const { H, A, bete } = detourne();
      vif(A).pos = { x: 14, y: 10 };
      vif(bete).psychState = [{ type: 'frenesie' }] as never;
      expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), vif(bete)), vif(bete), banc.getState().catalogue)?.id).toBe(A.id);
      vif(A).dead = true;
      poserLesBlessures(vif(A), { ...vif(A).wounds, current: 0 });
      expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), vif(bete)), vif(bete), banc.getState().catalogue)).toBeNull();
      expect(tourDeLIA(bete)).toEqual([]);
      void H;
    });

    it('le report (Bannissement de Bol) : l’auteur redevient visable quand la nouvelle cible tombe, pas sans report (RM 48 l.259)', () => {
      const { H, A, bete } = detourne();
      const { H: [H2, A2], E: [demon] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      poser(demon, { op: 'detourneDeLAuteur', jusquALaChute: true }, H2, 5);
      markAttacked(vif(demon), vif(A2));
      expect(firedAttackBlock(banc.getState, vif(demon), vif(H2))).toMatchObject({ motif: 'detourneDeLaCible' });
      vif(A2).dead = true;
      poserLesBlessures(vif(A2), { ...vif(A2).wounds, current: 0 });
      expect(estDetourne(demon, H2)).toBe(false);
      void [H, A, bete];
      const { H: [H3, A3], E: [animal] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      detourner(animal, H3);
      markAttacked(vif(animal), vif(A3));
      vif(A3).dead = true;
      poserLesBlessures(vif(A3), { ...vif(A3).wounds, current: 0 });
      expect(estDetourne(animal, H3)).toBe(true);
    });
  });
});
