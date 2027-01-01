/**
 * Interruption volontaire de la Focalisation et évacuation de l'énergie, sous `magie-vdm-incantation` : VDM 10 l.131,
 * VDM 10 l.139, l.141, l.153 ; hors option, LDB 46 l.131-149.
 */
import { projeterLesEtats } from '../engine/conditions';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { buildAiInput } from './combat/vueIA';
import { castSpell } from './combat/incantation';
import { actionGate } from './actionRegistry';
import { offresDeLActif } from './verbesDeLaBarre';
import { combatAdvanceBlocked } from './combatGate';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { ouvrirLeTourSuivant, deDeCombat, jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { draineCascade } from './cascade.testkit';
import { focaliserJusquA } from './sortDeTest.testkit';
import { applierDe } from './cascade';
import { choiceStep } from './rollSeam';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import type { BattleState } from './etatDeBataille';
import { MELEE } from './combatDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, DOMAINE_B, SORT_A, SORT_A_BIS, SORT_B, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { setGrapple } from '../engine/grapple';
import { mountMovement } from './mount';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { lancerLAttaque } from './attaque.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { emptyScene } from './monde/sceneNeuve';

const RULE = 'magie-vdm-incantation';
let banc: Banc;
let fond: Catalogue;
const g = () => banc.getState();
/** Le catalogue de la partie : celui du banc, étendu des deux Vents de fixture, `magie-vdm-incantation` à `option`. */
const regler = (option: boolean) => banc.recomposer(catalogueDesVents(fond, { [RULE]: option }));
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: false });
  fond = g().catalogue;
  regler(true);
});

const focalisation = (spec: string) => ({ id: 'focalisation', spec, characteristic: 'force-mentale', advances: 8 }) as never;

/** Lanceur des deux Vents de fixture (Focalisation de chaque Domaine, Langue (Magick)). */
function sorciere(): Combatant {
  return combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', characteristics: { 'force-mentale': 60, intelligence: 50 },
    skills: [focalisation(DOMAINE_A.id), focalisation(DOMAINE_B.id), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 } as never],
    spells: [SORT_A.id, SORT_COMMUN.id, SORT_B.id], weapons: [MELEE],
  });
}

const ennemi = (id: string, pos: { x: number; y: number }): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos, weapons: [MELEE], wounds: blessuresDeBase(300) });

/** La sorcière à son tour, au contact de l'ennemi E, l'ennemi F à l'écart. */
function auCombat(): { H: Combatant; E: Combatant; F: Combatant } {
  const H = { ...sorciere(), pos: { x: 10, y: 10 } };
  const E = ennemi('e', { x: 11, y: 10 });
  const F = ennemi('f', { x: 15, y: 15 });
  const order = [H.id, E.id, F.id];
  const battle: BattleState = {
    combatants: [H, E, F], order, baseOrder: order, turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
    acted: false, log: [], over: null,
  };
  banc.setState({ mode: 'battle', scene: emptyScene('interruption', 20, 20), battle, party: [H], pendingCascade: null });
  return { H, E, F };
}

const vivant = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
/** Les offres de la barre de `id`, actif. */
const offresDe = (id: string) => offresDeLActif({ state: g(), battle: g().battle!, active: vivant(id), scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, catalogue: g().catalogue } as never);
const offreDEvacuer = (id: string) => offresDe(id).find((o) => o.actionId === 'evacuation-de-l-energie');

/** Le Test de Focalisation de ce tour, joué à l'étape de la cascade (`focaliserJusquA`), à `dr` DR. */
const focaliser = (id: string, dr: number, spellId = SORT_A.id): void => focaliserJusquA(g, id, spellId, dr);
/** Le Sort de l'étape de Focalisation ouverte. */
const sortFocalise = () => g().pendingCascade?.participants.find((e) => e.kind === 'focalisation')?.meta?.sort;

/** La main repasse à `heroId` : le tour de `avantId` s'achève, celui du héros s'ouvre (`ouvrirLeTour`). */
const auTourSuivant = (avantId: string, heroId: string) => ouvrirLeTourSuivant(banc, avantId, heroId);

const finDuTour = () => advanceTurn(g, banc.setState);

/** Les étapes du Test d'Interruption ouvertes pour `id`. */
const testsDInterruption = (id: string) => (g().pendingCascade?.participants ?? []).filter((p) => p.kind === 'testDeclenche' && p.actorId === id);

const auJournal = (pred: (e: EntreeDuJournal) => boolean) => g().battle!.log.some((e) => pred(e.entree));
const perdue = (e: EntreeDuJournal) => e.sorte === 'focalisation' && e.issue.genre === 'perdue';

describe('autre chose de son Action avec une réserve : Interruption (VDM 10 l.139, l.153)', () => {
  function defensiveAuTourSuivant(): Combatant {
    const { H, E } = auCombat();
    focaliser(H.id, 2);
    finDuTour();
    expect(testsDInterruption(H.id), 'Focaliser ce tour : aucun Test').toEqual([]);
    auTourSuivant(E.id, H.id);
    g().prendreLaDefensive();
    finDuTour();
    return H;
  }

  it('échec : réserve perdue, Incantation Imparfaite Mineure', () => {
    const H = defensiveAuTourSuivant();
    expect(testsDInterruption(H.id)).toHaveLength(1);
    const kinds = draineCascade(g, 200, () => 100);
    expect(kinds).toContain('tableDIncantationImparfaite');
    expect(vivant(H.id).focus).toBeUndefined();
  });

  it('réussite : réserve gardée', () => {
    const H = defensiveAuTourSuivant();
    expect(testsDInterruption(H.id)).toHaveLength(1);
    expect(draineCascade(g, 200, () => 1)).not.toContain('tableDIncantationImparfaite');
    expect(vivant(H.id).focus).toEqual({ spell: SORT_A.id, domaine: DOMAINE_A.id, dr: 2 });
  });

  it('attaque de mêlée : un seul Test, lu à la fin du tour', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    g().armerLAttaque('arme');
    cliquerSurLeCombattant(g, E.id, { confirm: true });
    lancerLAttaque(g());
    g().jetValider('cascade');
    draineCascade(g, 200, () => 50);
    expect(g().battle!.acted).toBe(true);
    expect(testsDInterruption(H.id), 'aucun Test avant la fin du tour').toEqual([]);
    finDuTour();
    expect(testsDInterruption(H.id)).toHaveLength(1);
  });

  it('Sort servi par la réserve : aucun Test ; Sort d’un autre Vent : Test', () => {
    const lancer = (sort: string) => {
      const { H, E } = auCombat();
      vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
      castSpell(g, banc.setState, vivant(H.id), vivant(E.id), sort, null);
      jeterLIncantation(g());
      g().jetImposerLeResultat('cascade', 7, idDeLIncantation(g()));
      g().jetValider('cascade');
      draineCascade(g, 200, () => 50);
      expect(g().battle!.acted).toBe(true);
      finDuTour();
      return testsDInterruption(H.id).length;
    };
    expect(lancer(SORT_COMMUN.id)).toBe(0);
    expect(lancer(SORT_B.id)).toBe(1);
  });

  it('Action perdue (`loseNextAction`) ou tour sans Action : aucun Test', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    finDuTour();
    expect(testsDInterruption(H.id), 'tour sans Action').toEqual([]);
    vivant(H.id).loseNextAction = { kind: 'regle', id: 'maladresse-tableau-des-oups', cause: 'perdue' };
    auTourSuivant(E.id, H.id);
    expect(g().battle!.acted).toBe(true);
    finDuTour();
    expect(testsDInterruption(H.id), 'Action perdue').toEqual([]);
    expect(vivant(H.id).focus?.dr).toBe(2);
  });

  it('Action prise d’avance par un autre geste (Tir rapide : `loseNextAction` en `prise`) : Test', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    finDuTour();
    vivant(H.id).loseNextAction = { kind: 'talent', id: 'tir-rapide', cause: 'prise' };
    auTourSuivant(E.id, H.id);
    expect(g().battle!.acted).toBe(true);
    finDuTour();
    expect(testsDInterruption(H.id), 'Action prise').toHaveLength(1);
  });

  it('Action cédée au gate d’action (`choixDAgir` « mouvement ») : aucun Test', () => {
    const { H } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    const choix = choiceStep({
      id: `choixDAgir-${H.id}`, kind: 'choixDAgir', actorId: H.id, label: t('turn.choixDAgir'),
      options: [{ key: 'action', label: t('turn.testDAgirOptionAction') }, { key: 'mouvement', label: t('turn.testDAgirOptionMouvement') }],
    });
    const step = { ...garanti(choix, H.id, 'choix d’agir'), chosen: 'mouvement' };
    applierDe('choixDAgir')!(g, banc.setState, step, vivant(H.id), { steps: [step], index: 0 });
    expect(g().battle!.acted).toBe(true);
    finDuTour();
    expect(testsDInterruption(H.id)).toEqual([]);
  });

  it('IA, jet inline : l’ennemi à réserve qui attaque perd sa réserve, ligne au journal avant le tour suivant', () => {
    const { H, E } = auCombat();
    vivant(H.id).aiControlled = true;
    vivant(E.id).focus = { spell: SORT_A.id, dr: 2 };
    deDeCombat(100);
    jouerLeTourDeLIA(banc, H.id, E.id);
    expect(g().battle!.order[g().battle!.turn]).not.toBe(E.id);
    expect(vivant(E.id).focus).toBeUndefined();
    expect(auJournal(perdue)).toBe(true);
  });
});

describe('héros surfacé : le Test s’ouvre en fin de tour, sans borne (VDM 10 l.139)', () => {
  it('suivi d’un ennemi : l’IA attend la résolution ; l’échec ne vide que la réserve du focaliseur', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    vivant(E.id).focus = { spell: SORT_A.id, dr: 1 };
    banc.setState({ battle: { ...g().battle!, acted: true } });
    finDuTour();
    expect(testsDInterruption(H.id)).toHaveLength(1);
    expect(g().battle!.order[g().battle!.turn]).toBe(E.id);
    expect(combatAdvanceBlocked(g())).toBe(true);
    banc.reprendreTout();
    expect(g().battle!.order[g().battle!.turn]).toBe(E.id);
    expect(g().battle!.acted).toBe(false);
    draineCascade(g, 200, () => 100);
    expect(vivant(H.id).focus).toBeUndefined();
    expect(vivant(E.id).focus).toEqual({ spell: SORT_A.id, dr: 1 });
  });

  it('dernier de l’ordre : la séquence porte la borne de Round', () => {
    const { H, E, F } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    const order = [E.id, F.id, H.id];
    banc.setState({ battle: { ...g().battle!, order, baseOrder: order, turn: 2, acted: true } });
    finDuTour();
    expect(testsDInterruption(H.id)).toHaveLength(1);
    expect(g().pendingCascade!.roundBoundary).toBe(true);
  });
});

describe('Évacuer l’énergie (VDM 10 l.141)', () => {
  it('réserve vidée sans Test ni Imparfaite, Action dépensée, aucun Test en fin de tour', () => {
    const { H } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    banc.jouerLaCase('evacuation-de-l-energie');
    expect(vivant(H.id).focus).toBeUndefined();
    expect(g().battle!.acted).toBe(true);
    expect(auJournal((e) => e.sorte === 'focalisation' && e.issue.genre === 'evacuee' && e.issue.dr === 2)).toBe(true);
    expect(g().pendingCascade).toBeNull();
    finDuTour();
    expect(testsDInterruption(H.id)).toEqual([]);
  });

  it('refusée après un Mouvement entamé', () => {
    const { H, E } = auCombat();
    vivant(E.id).pos = { x: 18, y: 18 };
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    g().cliquerLaCaseDuCombat({ x: 11, y: 10 }, { confirm: true });
    expect(vivant(H.id).pos).toEqual({ x: 11, y: 10 });
    expect(offreDEvacuer(H.id)?.gate.ok).toBe(false);
    g().quitterLaFocalisation(H.id);
    expect(vivant(H.id).focus?.dr).toBe(2);
    expect(g().battle!.acted).toBe(false);
  });

  it('offerte et jouable après un Mouvement perdu (`loseNextMovement`), rien n’étant parcouru', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    vivant(H.id).loseNextMovement = { kind: 'regle', id: 'maladresse-tableau-des-oups' };
    auTourSuivant(E.id, H.id);
    expect(offreDEvacuer(H.id)?.gate.ok).toBe(true);
    g().quitterLaFocalisation(H.id);
    expect(vivant(H.id).focus).toBeUndefined();
  });

  it('offerte à un lanceur Empoigné (Empêtré), sans Mouvement', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    setGrapple(vivant(H.id), vivant(E.id));
    projeterLesEtats(vivant(H.id), [...vivant(H.id).conditions, { id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: E.id } }] }]);
    expect(mountMovement(g().battle!, vivant(H.id), 2)).toBe(0);
    expect(offreDEvacuer(H.id)?.gate.ok).toBe(true);
  });
});

describe('une seule réserve, d’un seul Vent (VDM 10 l.131)', () => {
  const ctxDe = (H: Combatant, spellId: string) => ({ active: vivant(H.id), battle: g().battle!, scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, catalogue: g().catalogue, args: { spellId } });

  it('option VDM : un autre Vent refusé à la gate, au verbe et à l’offre de l’IA', () => {
    const { H, E } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    expect(actionGate('focalisation', ctxDe(H, SORT_B.id))).toMatchObject({ ok: false });
    expect(actionGate('focalisation', ctxDe(H, SORT_A_BIS.id)).ok).toBe(true);
    g().focaliserLeSort(H.id, SORT_B.id);
    expect(g().pendingCascade).toBeNull();
    vivant(E.id).focus = { spell: SORT_A.id, dr: 2 };
    vivant(E.id).skills = [...vivant(E.id).skills, focalisation(DOMAINE_B.id)];
    vivant(E.id).spells = [SORT_B.id];
    banc.setState({ battle: { ...g().battle!, turn: 1 } });
    expect(buildAiInput(vivant(E.id), g).spells.find((s) => s.id === SORT_B.id)?.focusState).toBe('none');
  });

  it('hors combat : autre Vent refusé, réserve évacuée sans Imparfaite', () => {
    const w = { ...sorciere(), focus: { spell: SORT_A.id, dr: 2 } };
    banc.setState({ mode: 'exploration', battle: null, party: [w], pendingCascade: null });
    g().focaliserLeSort(w.id, SORT_B.id);
    expect(g().pendingCascade).toBeNull();
    g().quitterLaFocalisation(w.id);
    expect(g().party[0].focus).toBeUndefined();
    expect(g().pendingCascade).toBeNull();
    regler(false);
    banc.setState({ party: [{ ...g().party[0], focus: { spell: SORT_A.id, dr: 2 } }] });
    g().quitterLaFocalisation(w.id);
    expect(g().party[0].focus, 'option désactivée : rien à évacuer').toEqual({ spell: SORT_A.id, dr: 2 });
  });

  it('option désactivée : un autre Vent accepté', () => {
    regler(false);
    const { H } = auCombat();
    vivant(H.id).focus = { spell: SORT_A.id, dr: 2 };
    expect(actionGate('focalisation', ctxDe(H, SORT_B.id)).ok).toBe(true);
    g().focaliserLeSort(H.id, SORT_B.id);
    expect(sortFocalise()).toBe(SORT_B.id);
  });
});

describe('option désactivée : LDB 46 l.131-149 inchangé', () => {
  beforeEach(() => regler(false));

  it('autre Action au tour suivant : aucun Test ; Évacuer l’énergie n’est pas offerte', () => {
    const { H, E } = auCombat();
    focaliser(H.id, 2);
    finDuTour();
    auTourSuivant(E.id, H.id);
    expect(offresDe(H.id).map((o) => o.actionId)).not.toContain('evacuation-de-l-energie');
    g().prendreLaDefensive();
    finDuTour();
    expect(testsDInterruption(H.id)).toEqual([]);
    expect(vivant(H.id).focus?.dr).toBe(2);
  });
});

describe('Chance « +1 DR » sur un Round de Focalisation raté (LDB 17 l.24 ; LDB 12 l.11, l.174 ; #5617)', () => {
  /** Le Round de la sorcière, à 1 DR de réserve et 1 Point de Chance, jeté pour −1 DR. */
  function focalisationRatee(): string {
    regler(false);
    const { H } = auCombat();
    Object.assign(vivant(H.id), { focus: { spell: SORT_A.id, dr: 1 }, fortune: 1 });
    g().focaliserLeSort(H.id, SORT_A.id);
    g().jetLancer('cascade', etape().id);
    g().jetImposerLeResultat('cascade', 75, etape().id);
    return H.id;
  }
  const etape = () => garanti(g().pendingCascade?.participants.find((e) => e.kind === 'focalisation'), 'focalisation', 'étape');

  it('sans Chance : l’échec retire son DR à la réserve', () => {
    const id = focalisationRatee();
    expect(etape().result).toMatchObject({ success: false, sl: -1 });
    g().jetValider('cascade');
    expect(vivant(id).focus?.dr).toBe(0);
  });

  it('avec Chance : la réserve garde ce DR, le Test reste un échec', () => {
    const id = focalisationRatee();
    g().jetAjouterUnDR('cascade', etape().id);
    expect(etape().result).toMatchObject({ success: false, sl: 0 });
    g().jetValider('cascade');
    expect(vivant(id).focus?.dr).toBe(1);
  });
});
