/**
 * La défense dans une Compétence sociale au cœur `4e` : le Charme et l'Intimidation offerts à la place de Corps à corps,
 * chacun à son effet, et le tour de l'attaquant quand il se trouve détourné en route ; témoin `5e` sans offre.
 * LDB 09 l.25, l.101-108, l.287 ; LDB 12 l.160 ; LDB 13 l.123 ; LDB 85 l.59 ; #7822
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testScene } from '../scenes/scene.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { elanDe, poserLElan } from '../engine/elan';
import { detourneDe } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { indiceDePeur, sousPeur } from '../engine/psychology';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { jouerPourLIA } from './piloteDeCascade';
import { ciblesDeLaDoubleFrappe } from './combat/resolution';
import { jouerLInfluence } from './combat/coup';
import { openAttackCascade } from './combat/attaque';
import { runEnemyAI } from './combat/tourDeLIA';
import { combatAdvanceBlocked } from './combatGate';
import { DUEL_4E, DUEL_5E, MORSURE, combatDeLElan, herosDeLElan } from './elanDuDuel.testkit';
import { initialNet } from './etat';
import { fenetreDeDefense } from './fenetreDeDefense';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreDuCombat } from '../hote/fenetreDeCombat';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { t } from '../i18n';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { tientLeTour } from './monde/combatants';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { nomEnVue } from './visionDuGroupe';
import { PASSE } from './laissezPasser.testkit';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

afterEach(() => { vi.restoreAllMocks(); });

const CHARME = 'substituee:charme';
const INTIMIDATION = 'substituee:intimidation';

describe('la défense dans une Compétence sociale', () => {
  let banc: Banc;
  const g = () => banc.getState();
  const bataille = () => g().battle!;
  const vif = (c: Combatant): Combatant => bataille().combatants.find((x) => x.id === c.id)!;
  function combat(party: Combatant[], n: number, cat: Catalogue = DUEL_4E): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: cat, desFixes: false });
    g().ensemencerLeTirage(3);
    const { H, E } = combatDeLElan(banc, testScene(), party, n);
    const order = [...H, ...E].map((c) => c.id);
    banc.setState({ battle: { ...bataille(), order, baseOrder: order, turn: 0 } });
    H.forEach((h, i) => { vif(h).pos = { x: 10, y: 10 + 2 * i }; });
    E.forEach((e, i) => { vif(e).pos = { x: 11, y: 10 + i }; });
    return { H, E };
  }
  const poser = (c: Combatant, op: GameOp, auteur: Combatant): void => {
    applyOps(vif(c), [op], { auteurId: auteur.id, idNeuf: idsDeTest, catalogue: g().catalogue });
  };
  const effrayer = (c: Combatant, source: Combatant): void => poser(c, { op: 'beginPsych', psychType: { id: 'peur' }, sourceId: source.id, cause: { id: 'intimider' }, indice: 1 } as GameOp, source);
  const peurs = (c: Combatant) => (vif(c).psychState ?? []).filter(sousPeur).map((p) => [p.sourceId, indiceDePeur(p)]);
  const estDetourne = (c: Combatant, de: Combatant): boolean => detourneDe(vif(c), vif(de), bataille().combatants, g().catalogue);
  const donnerLaMain = (E: Combatant, de: number): void => {
    banc.setState({ battle: { ...bataille(), turn: bataille().order.indexOf(E.id), acted: false, action: null, movementUsed: 0 }, refus: null });
    deDeCombat(de);
  };
  /** Le tour de `E`, que l'IA conduit, son attaque au d100 `de`, joué jusqu'à une fenêtre de défense ou la main passée. */
  function tourDeLIA(E: Combatant, de: number): void {
    donnerLaMain(E, de);
    runEnemyAI(g, banc.setState, E.id);
    poursuivre(E);
  }
  /** La frappe de `E` sur `H` à son tour, au d100 `de`, par le clic du joueur, jusqu'à la fenêtre de défense. */
  function frappeDe(E: Combatant, H: Combatant, de = 40): void {
    donnerLaMain(E, de);
    jouerPourLIA(g, E.id, (a) => a.cliquerLaCase({ ...vif(H).pos! }, H.id, { confirm: true }));
    poursuivre(E);
  }
  const poursuivre = (E: Combatant): void => { banc.jusquA((s) => !!defenseEnCours(s) || combatAdvanceBlocked(s) || !tientLeTour(s.battle, E.id)); };
  const offertes = () => fenetreDeDefense(g())!.reaction!.options.map((o) => o.valeur);
  /** Jette la défense `reaction`, au d100 `de`. */
  function jeter(reaction: 'esquive' | typeof CHARME | typeof INTIMIDATION, de: number): void {
    g().jetRegler('cascade', 'reaction', reaction, idDeLaDefense(g()));
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', de, idDeLaDefense(g()));
  }
  /** Défend par `reaction`, au d100 `de`, et valide. */
  function defendre(reaction: 'esquive' | typeof CHARME | typeof INTIMIDATION, de: number): void {
    jeter(reaction, de);
    g().jetValider('cascade');
  }

  it('Charme et Intimidation s’offrent ensemble contre qui a peur et y est sensible, une option par Compétence', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    effrayer(E, H);
    frappeDe(E, H);
    expect(offertes()).toEqual(['parade', 'esquive', CHARME, INTIMIDATION]);
    for (const reaction of [CHARME, INTIMIDATION] as const) {
      g().jetRegler('cascade', 'reaction', reaction, idDeLaDefense(g()));
      expect(fenetreDeDefense(g())).toMatchObject({ reaction: { choisie: reaction }, test: reaction === CHARME ? 'Charme' : 'Intimidation' });
      expect(defenseEnCours(g())).toMatchObject({ mode: 'substituee', competenceSubstituee: { id: reaction.slice('substituee:'.length) } });
    }
  });

  it('gagnée au Charme : l’attaquant seul est détourné jusqu’à la fin du Round, +1 Avantage, aucun Critique ni Blessure', () => {
    const { H: [H], E: [E, F] } = combat([herosDeLElan()], 2);
    effrayer(E, H);
    frappeDe(E, H, 60);
    defendre(CHARME, 11);
    expect([E, F].map((e) => estDetourne(e, H))).toEqual([true, false]);
    expect([elanDe(vif(H)), vif(E).wounds.current, vif(E).criticalWounds ?? []]).toEqual([1, vif(E).wounds.max, []]);
    expect(peurs(E), 'la Peur reste').toEqual([[H.id, 1]]);
    expect(vif(H).influencesDeRencontre).toEqual({ charmer: 'ceRound' });
  });

  it('perdue au Charme : plus offerte, ses détournements levés chez tous, la Peur de l’Intimidation gardée, ses Avantages perdus une fois (LDB 14 l.217)', () => {
    const { H: [H], E: [E, F] } = combat([herosDeLElan()], 2);
    effrayer(E, H);
    jouerLInfluence(g, bataille(), vif(H), 'charmer', [vif(F)], 'gagne');
    expect(estDetourne(F, H), 'prémisse').toBe(true);
    poserLElan(vif(H), 2);
    frappeDe(E, H, 1);
    jeter(CHARME, 99);
    const { faits } = fenetreDeDefense(g())!.issue!;
    expect(defenseEnCours(g())!.result!.woundsLost, 'prémisse : blessé').toBeGreaterThan(0);
    expect(faits.filter((f) => f.genre === 'avantage' && f.cible === H.id)).toEqual([expect.objectContaining({ valeur: -2, total: 0 })]);
    g().jetValider('cascade');
    expect(elanDe(vif(H))).toBe(0);
    expect(estDetourne(F, H)).toBe(false);
    expect([vif(H).influencesDeRencontre, peurs(E)]).toEqual([{ charmer: 'sansIncidence' }, [[H.id, 1]]]);
    banc.jusquA((s) => !combatAdvanceBlocked(s) && !tientLeTour(s.battle, E.id));
    frappeDe(F, H);
    expect(defenseEnCours(g()), 'prémisse : F attaque').toBeTruthy();
    expect(offertes()).toEqual(['parade', 'esquive']);
    g().jetRegler('cascade', 'reaction', CHARME, idDeLaDefense(g()));
    expect(defenseEnCours(g())!.mode, 'le réglage la refuse').not.toBe('substituee');
  });

  it('perdue à l’Intimidation : la Peur qu’elle a causée tombe, le Charme reste ouvert (LDB 09 l.287)', () => {
    const { H: [H], E: [E, F] } = combat([herosDeLElan()], 2);
    effrayer(E, H);
    jouerLInfluence(g, bataille(), vif(H), 'charmer', [vif(F)], 'gagne');
    frappeDe(E, H, 1);
    defendre(INTIMIDATION, 99);
    expect([peurs(E), estDetourne(F, H), vif(H).influencesDeRencontre, [E, F].map((c) => vif(c).neCraintPlus)]).toEqual([[], true, { charmer: 'ceRound' }, [[{ de: H.id, action: 'intimider', ceRound: true }], undefined]]);
  });

  it('égalité parfaite : ni détourné, ni levé, ni Avantage (LDB 12 l.160)', () => {
    const { H: [H], E: [E, F] } = combat([herosDeLElan()], 2);
    jouerLInfluence(g, bataille(), vif(H), 'charmer', [vif(F)], 'gagne');
    frappeDe(E, H, 40);
    const cible = defenseEnCours(g())!.atk.target;
    g().jetRegler('cascade', 'reaction', CHARME, idDeLaDefense(g()));
    vif(H).characteristics.sociabilite += cible - fenetreDeDefense(g())!.jet!.target;
    expect(fenetreDeDefense(g())!.jet!.target, 'prémisse : même cible').toBe(cible);
    defendre(CHARME, defenseEnCours(g())!.atk.roll);
    expect([E, F].map((e) => estDetourne(e, H))).toEqual([false, true]);
    expect([elanDe(vif(H)), vif(H).influencesDeRencontre]).toEqual([0, { charmer: 'ceRound' }]);
  });

  it('un défenseur qui ne se défend que par l’Esquive n’a aucune défense sociale (LDB 85 l.59)', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    vif(H).traits = [...(vif(H).traits ?? []), { id: 'bestial' }];
    effrayer(E, H);
    frappeDe(E, H);
    expect(offertes()).toEqual(['esquive']);
    for (const reaction of [CHARME, INTIMIDATION] as const) g().jetRegler('cascade', 'reaction', reaction, idDeLaDefense(g()));
    expect(defenseEnCours(g())!.mode).toBe('esquive');
  });

  it('une peau-verte y est insensible (LDB 09 l.103)', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    vif(E).groups = [...(vif(E).groups ?? []), 'peau-verte'];
    frappeDe(E, H);
    expect(offertes()).toEqual(['parade', 'esquive']);
  });

  it('témoin 5e : aucune défense sociale (CRB 020 l.87-89, l.143-145)', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1, DUEL_5E);
    effrayer(E, H);
    frappeDe(E, H);
    expect(offertes()).toEqual(['parade', 'esquive', 'renoncement']);
  });

  it('un siège invité règle la réaction de son héros', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [1, 0, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } as never });
    frappeDe(E, H);
    expect(appliquerLIntentionDUnSiege(g, 1, 'jetRegler', ['cascade', 'reaction', CHARME, idDeLaDefense(g())])).toBe('appliquee');
    expect(defenseEnCours(g())).toMatchObject({ mode: 'substituee', competenceSubstituee: { id: 'charme' } });
    appliquerLIntentionDUnSiege(g, 1, 'jetRegler', ['cascade', 'reaction', INTIMIDATION, idDeLaDefense(g())]);
    expect(defenseEnCours(g()), 'sans Peur, l’Intimidation est refusée').toMatchObject({ competenceSubstituee: { id: 'charme' } });
  });

  it('un tireur engagé : son tir n’ouvre aucune défense sociale (LDB 09 l.287, LDB 62 l.70)', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    effrayer(E, H);
    vif(E).engagedWith = [H.id];
    const arc = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] } as unknown as Weapon;
    expect(ouvrirLaDefense(g, banc.setState, vif(E), vif(H), arc, { passe: PASSE })).toBe(true);
    expect(offertes(), 'la Parade s’offre, pas la Compétence qui la remplace').toEqual(['parade', 'esquive']);
  });

  it('la fenêtre dit ce qui ouvre la Compétence retenue', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    effrayer(E, H);
    frappeDe(E, H);
    const sociale = (reaction: 'parade' | typeof CHARME | typeof INTIMIDATION) => {
      g().jetRegler('cascade', 'reaction', reaction, idDeLaDefense(g()));
      const s = g(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
      return (fenetreDuCombat(s, p, fenetre, zonesDeLEcran(s, p, fenetre, null, null, []))['fenetre.corps']).flatMap((e) => (e.type === 'puce' && e.id === 'sociale' ? [e.valeur] : []));
    };
    const noms = { attaquant: nomEnVue(g(), E.id) ?? '', defenseur: nomEnVue(g(), H.id) ?? '' };
    expect([sociale('parade'), sociale(CHARME), sociale(INTIMIDATION)]).toEqual([[], [t('ecran.defense.sensible', noms)], [t('ecran.defense.peur', noms)]]);
  });

  it('chaque réaction offerte dit ses chances, les mêmes que celles du jet une fois retenue (MyEdO/game#7875)', () => {
    const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
    effrayer(E, H);
    frappeDe(E, H);
    const lire = () => {
      const s = g(), p = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(s)!;
      return fenetreDuCombat(s, p, fenetre, zonesDeLEcran(s, p, fenetre, null, null, []));
    };
    const { libelle, options } = fenetreDeDefense(g())!.reaction!;
    const annoncees = lire()['fenetre.reglages'].flatMap((e) => (e.type === 'choix' && e.libelle === libelle ? e.valeurs.map((b) => b.detail) : []));
    const jetees = options.map(({ valeur }) => {
      g().jetRegler('cascade', 'reaction', valeur!, idDeLaDefense(g()));
      return lire()['fenetre.corps'].flatMap((e) => (e.type === 'jet' && e.combattant === H.id && e.chances ? [t('ecran.enScene.chances', { chances: e.chances.pourcent })] : []))[0];
    });
    expect(jetees.every(Boolean), 'prémisse : chaque ligne dit ses chances').toBe(true);
    expect(annoncees).toEqual(jetees);
  });

  describe('l’attaquant détourné en plein tour finit toujours le sien', () => {
    /** Le tour de `E` joué entier : chaque frappe reçue se défend par `reaction` au d100 `de`, sinon par l’Esquive perdue ;
     *  rend leur nombre et ce qui reste en vol. */
    function tourEntier(E: Combatant, reaction: 'esquive' | typeof CHARME, de: number) {
      let frappes = 0;
      tourDeLIA(E, 60);
      for (; defenseEnCours(g()) && frappes < 6; frappes += 1) {
        if (offertes().includes(reaction)) defendre(reaction, de); else defendre('esquive', 98);
        poursuivre(E);
      }
      return { frappes, enVol: [defenseEnCours(g()), attaqueEnCours(g()), g().pendingCascade].filter(Boolean), tientEncore: tientLeTour(bataille(), E.id) };
    }

    it('à plusieurs attaques, l’attaque gratuite encore à prendre comprise', () => {
      const tour = (reaction: 'esquive' | typeof CHARME, de: number) => {
        const { E: [E] } = combat([herosDeLElan()], 1);
        poserLElan(vif(E), 3);
        vif(E).traits = [...(vif(E).traits ?? []), { id: MORSURE }];
        return tourEntier(E, reaction, de);
      };
      expect(tour('esquive', 98).frappes, 'prémisse : l’attaque et la gratuite').toBeGreaterThan(1);
      expect(tour(CHARME, 11), 'détourné à la première, il finit son tour sans rien laisser en vol').toEqual({ frappes: 1, enVol: [], tientEncore: false });
    });

    it('de deux armes : la 2ᵉ frappe se prend sur un autre, l’auteur écarté', () => {
      const { H: [H, A], E: [E] } = combat([herosDeLElan(), herosDeLElan('A')], 1);
      Object.assign(vif(A), { pos: { x: 12, y: 10 } });
      jouerLInfluence(g, bataille(), vif(H), 'charmer', [vif(E)], 'gagne');
      vif(E).weapons = [vif(E).weapons[0], { ...vif(E).weapons[0], uid: 'seconde', hand: 'secondaire' }];
      banc.setState({ pendingDualStrike: { attackerId: E.id, offWeaponUid: 'seconde', jet: 3 } });
      expect(ciblesDeLaDoubleFrappe(g()).map((c) => c.id)).toEqual([A.id]);
    });

    it('la frappe pilotée en attente est refusée au jet et s’annule', () => {
      const { H: [H], E: [E] } = combat([herosDeLElan()], 1);
      banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: 0, ownership: { [H.id]: 0 }, slots: [2, 0, 0, 0] } as never });
      banc.setState({ battle: { ...bataille(), turn: bataille().order.indexOf(E.id), acted: false, action: null, movementUsed: 0 } });
      openAttackCascade(g, banc.setState, { attackerId: E.id, targetId: H.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
      jouerLInfluence(g, bataille(), vif(H), 'charmer', [vif(E)], 'gagne');
      lancerLAttaque(g());
      expect([attaqueEnCours(g())?.result ?? null, g().refus?.raison]).toEqual([null, expect.objectContaining({ motif: 'detourneDeLaCible' })]);
      g().jetAnnuler('cascade');
      expect([attaqueEnCours(g()), g().pendingCascade]).toEqual([null, null]);
      g().terminerLeTour();
      g().terminerLeTour();
      banc.jusquA((s) => !tientLeTour(s.battle, E.id));
      expect(tientLeTour(bataille(), E.id)).toBe(false);
    });
  });
});
