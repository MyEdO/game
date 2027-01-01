/**
 * Câblage noyau de la réserve de Focalisation : VDM 10 l.131-135, l.178 ; LDB 46 l.133-135, l.147 ; LDB 47 l.21.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { activeCombatant } from './combat/arme';
import { buildAiInput } from './combat/vueIA';
import { castSpell } from './combat/incantation';
import { etapeDeFocalisation } from './combat/etapesDuMage';
import { checkFocusInterruption } from './combat/focalisation';
import { franchirLeTour } from './combat/passageDuTour';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { TIME_COST } from '../engine/timeCost';
import type { BattleState } from './etatDeBataille';
import { niSansFocalisation, focalisationAboutie } from '../engine/magic';
import { jetsEnVue } from './jetsEnVue';
import { roundsDeFocalisationAttendus } from './progresEtendu';
import type { CastableSpell } from './monde/ai/contrat';
import { canCastFromGrimoire } from '../engine/grimoire';
import { focaliserJusquA } from './sortDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { roulerDeEtape } from './jetDeLEtape';
import { deFixe } from '../engine/dice.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, MELEE } from './combatDeTest.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { gesteDIncantation } from './combat/gestes/magie';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { materialiserLaBarre } from './dispositionConsole';
import { nomDe } from '../engine/nom';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

/** Deux Sorts du même Vent, de NI 4 et 8, et un Projectile magique d'Arcane commun, de NI 4. */
const PETIT = { ...SORT_A, id: 'petit-sort-de-reserve', label: 'Petit sort de réserve', cn: 4 };
const GRAND = { ...SORT_A, id: 'grand-sort-de-reserve', label: 'Grand sort de réserve', cn: 8 };
const PROJECTILE = { ...SORT_COMMUN, id: 'projectile-de-reserve', label: 'Projectile de réserve', cn: 4, missile: true, damage: 4, effects: undefined };
/** Deux Sorts que la sorcière ne connaît pas : l'un sur soi, l'autre de zone, au Vent des deux premiers. */
const SUR_SOI = { ...SORT_COMMUN, id: 'sort-sur-soi-de-reserve', label: 'Sort sur soi de réserve', range: { kind: 'self' as const }, target: { kind: 'self' as const } };
const DE_ZONE = { ...SORT_A, id: 'sort-de-zone-de-reserve', label: 'Sort de zone de réserve', cn: 8, target: { kind: 'area' as const, span: 'diameter' as const, metres: 4 } };

let banc: Banc;
let fond: Catalogue;
/** Le catalogue `cat` étendu des fixtures, `magie-vdm-incantation` à `option`. */
const sousOption = (cat: Catalogue, option: boolean) => catalogueDesVents(cat, { 'magie-vdm-incantation': option }, PETIT, GRAND, PROJECTILE, SUR_SOI, DE_ZONE);
const regler = (option: boolean) => banc.recomposer(sousOption(fond, option));
beforeEach(() => {
  banc = ouvrirLeBanc();
  fond = banc.getState().catalogue;
  banc.getState().ensemencerLeTirage(21);
  regler(true);
});

const cat = () => banc.getState().catalogue;
const grand = () => garanti(entreeDe('spells', GRAND.id, cat()), GRAND.id, 'sort de fixture');
const deZone = () => garanti(entreeDe('spells', DE_ZONE.id, cat()), DE_ZONE.id, 'sort de fixture');
const langue = (advances: number) => ({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances }) as never;

function sorciere(): Combatant {
  return combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', characteristics: { 'force-mentale': 40, intelligence: 50 },
    skills: [langue(30), { id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 } as never],
    spells: [PETIT.id, GRAND.id, PROJECTILE.id], weapons: [MELEE],
  });
}

describe('réserve de Focalisation — focaliser puis lancer un autre sort du même Vent (VDM 10 l.131)', () => {
  it('2 DR focalisés sur petit sort : grand sort (NI 8) se lance au NI 6', () => {
    const w = sorciere();
    banc.setState({ party: [w] });
    focaliserJusquA(banc.getState, w.id, PETIT.id, 2);
    expect(banc.getState().party.find((h) => h.id === w.id)!.focus).toEqual({ spell: PETIT.id, domaine: DOMAINE_A.id, dr: 2, tenue: true });

    banc.setState({ ...incantationPosee({ casterId: w.id, targetId: w.id, spellId: GRAND.id, missile: false, result: null }) });
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.niRequired).toBe(6);
  });
});

describe('DR de réussite borné à un Domaine, à l’étape de Focalisation (LDB 10 l.19)', () => {
  it('compte quand le Sort se lance sous ce Domaine, et pas sous un autre', () => {
    const dr = (domaine?: string): number => {
      const w = sorciere();
      if (domaine) w.activeEffects = [{ label: 'Affinité', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'focalisation' }, domaine, bonus: 2 }] }] as never;
      banc.setState({ party: [w] });
      return roulerDeEtape(garanti(etapeDeFocalisation(banc.getState, w, grand()), w.id, 'étape de Focalisation') as Parameters<typeof roulerDeEtape>[0], deFixe(5)).sl;
    };
    expect([dr(DOMAINE_A.id) - dr(), dr('autre-domaine') - dr()]).toEqual([2, 0]);
  });
});

describe('IA : la Focalisation est prête au NI sans réserve (LDB 46 l.131, l.135)', () => {
  function pretPour(dr: number, option = false): CastableSpell['focusState'] | undefined {
    regler(option);
    const w: Combatant = { ...sorciere(), camp: 'ennemis', pos: { x: 5, y: 5 }, focus: { spell: GRAND.id, dr } };
    const h: Combatant = { ...sorciere(), id: 'h', camp: 'groupe', pos: { x: 1, y: 1 } };
    banc.setState({
      battle: { combatants: [w, h], order: [w.id, h.id], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [], partyPos: { x: 0, y: 0 }, facing: {}, scene: emptyScene('s') as never, gameTime: 0, lightLevel: 1,
    });
    return buildAiInput(w, banc.getState).spells.find((s) => s.id === GRAND.id)?.focusState;
  }

  it('DR égaux au NI imprimé → prêt ; un DR de moins → pas prêt', () => {
    expect(niSansFocalisation(grand(), sorciere(), {}, cat())).toBe(GRAND.cn);
    expect(pretPour(GRAND.cn)).toBe('ready');
    expect(pretPour(GRAND.cn - 1)).not.toBe('ready');
  });

  it('option active : DR sous le NI imprimé → pas prêt, même au-dessus du NI réduit (VDM 10 l.131-133)', () => {
    expect(pretPour(5, true)).not.toBe('ready');
  });
});

describe('IA : Rounds de Focalisation espérés jusqu’au NI 0 (LDB 46 l.133, l.135 ; VDM 10 l.131, l.133)', () => {
  /** Le plan de l'IA pour grand sort depuis la réserve focalisée `focus`, et les Rounds attendus depuis `dr` sur grand sort. */
  function plan(focus: { spellId: string; dr: number }, option: boolean) {
    regler(option);
    const { lanceur } = auCombat(focus);
    const vise = buildAiInput(lanceur, banc.getState).spells.find((s) => s.id === GRAND.id)!;
    return { focusState: vise.focusState, depuis: (dr: number) => roundsDeFocalisationAttendus({ ...lanceur, focus: { spell: GRAND.id, dr } }, vise.data, { env: {} }, cat())! };
  }

  it('option active : 2 DR sur petit sort servent grand sort', () => {
    const { focusState, depuis } = plan({ spellId: PETIT.id, dr: 2 }, true);
    expect(depuis(2)).toBeLessThan(depuis(0));
    expect(focusState).toMatchObject({ rounds: expect.closeTo(depuis(2), 9) });
  });

  it('option désactivée : 3 DR sur grand sort restent acquis', () => {
    const { focusState, depuis } = plan({ spellId: GRAND.id, dr: 3 }, false);
    expect(depuis(3)).toBeLessThan(depuis(0));
    expect(focusState).toMatchObject({ rounds: expect.closeTo(depuis(3), 9) });
  });
});

/** Combat : la sorcière `w` (focalisée par l'étape de la cascade, `focaliserJusquA`) face à un ennemi qui sait dissiper. */
function auCombat(focus: { spellId: string; dr: number } | undefined, dissipateur = false, w = sorciere()) {
  w.pos = { x: 5, y: 5 };
  banc.setState({ party: [w] });
  if (focus) focaliserJusquA(banc.getState, w.id, focus.spellId, focus.dr);
  const lanceur = banc.getState().party.find((h) => h.id === w.id)!;
  const e = combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, pos: { x: 7, y: 5 }, weapons: [MELEE], wounds: blessuresDeBase(30), skills: dissipateur ? [langue(100)] : [] });
  const order = [lanceur.id, e.id];
  const battle: BattleState = {
    combatants: [lanceur, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  };
  banc.setState({ mode: 'battle', scene: emptyScene('s', 20, 20) as never, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  return { lanceur, e };
}

function incanterAvec(de: number): void {
  const jeu = banc.getState;
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', de, idDeLIncantation(jeu()));
}

const kindsDeLaCascade = () => (banc.getState().pendingCascade?.participants ?? []).map((p) => p.kind);

describe('Dissipation d’un lancement focalisé (VDM 10 l.133, l.135, l.178)', () => {
  it('Contre-sort gagné : Sort dissipé, réserve perdue, aucune Incantation Imparfaite', () => {
    const { lanceur, e } = auCombat({ spellId: PETIT.id, dr: 2 }, true);
    castSpell(banc.getState, banc.setState, lanceur, e, PROJECTILE.id, null);
    incanterAvec(7);
    expect(incantationEnCours(banc.getState())?.result).toMatchObject({ cast: true, niRequired: 2 });
    banc.getState().jetValider('cascade');
    const courante = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
    expect(courante(), 'l’incantation cède la main : l’ennemi du MJ déclare').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: e.id });
    banc.getState().jetRegler('cascade', 'choix', 'solo', courante().id);
    banc.getState().jetValider('cascade');
    banc.getState().jetLancer('cascadeEnBande', e.id);
    banc.getState().jetImposerLeResultat('cascadeEnBande', 7, e.id);
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState())?.result).toMatchObject({ cast: false, dispelled: true });
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(kindsDeLaCascade()).not.toContain('tableDIncantationImparfaite');
    expect(banc.getState().battle!.combatants.find((c) => c.id === lanceur.id)!.focus).toBeUndefined();
  });
});

describe('Focalisation et Incantation à Altdorf (EDO 21 l.25)', () => {
  /** Ce que cumule un Round de Focalisation au dé `de`, à Altdorf ou non, après le DR que sa fenêtre en lisait ; le d10 du
   *  lieu, que le 9 fait lancer, tombe à 7. */
  function cumul(de: number, phenomena: { id: string }[]): number | undefined {
    const b = ouvrirLeBanc();
    b.recomposer(sousOption(b.getState().catalogue, false));
    const w = sorciere();
    b.setState({ battle: null, party: [w], enSceneDepuis: 0, scene: { ...emptyScene('s'), magie: { phenomena } } as never });
    b.getState().focaliserLeSort(w.id, GRAND.id);
    imposerLesD100(de, 65);
    b.getState().jetLancer('cascade');
    const enFenetre = jetsEnVue(b.getState())[0]?.lignes[0].jet;
    avanceEtapeCascade(b.getState);
    const { focus } = b.getState().party[0];
    // Au 9, l'Incantation Imparfaite a pris la fenêtre.
    if (de !== 9) expect(enFenetre, 'la fenêtre montre le DR que la réserve reçoit').toMatchObject({ dr: focus?.dr });
    return focus?.dr;
  }
  const ALTDORF = [{ id: 'influence-d-altdorf' }];

  it('un DR de plus, et 1d10 à la place quand le dé montre un 9', () => {
    expect(cumul(18, ALTDORF)).toBe(cumul(18, [])! + 1);
    expect(cumul(9, ALTDORF)).toBe(cumul(9, [])! + 7);
  });

  it('l’Incantation de même : au 9, son d10 tombe devant elle, et une relance à un autre dé le rend', () => {
    const { lanceur, e } = auCombat(undefined);
    banc.setState({ enSceneDepuis: 0, scene: { ...banc.getState().scene!, magie: { phenomena: ALTDORF } } as never });
    const dr = () => incantationEnCours(banc.getState())?.result?.sl;
    const courante = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
    castSpell(banc.getState, banc.setState, lanceur, e, PROJECTILE.id, null);
    incanterAvec(18);
    expect(dr(), 'Langue (Magick) 80 : 7 DR, et un de plus').toBe(8);
    banc.getState().jetImposerLeResultat('cascade', 19, idDeLIncantation(banc.getState()));
    expect(dr()).toBe(8);
    banc.getState().jetValider('cascade');
    expect(courante()).toMatchObject({ kind: 'desDuTest', actorId: lanceur.id });
    banc.getState().jetImposerLeResultat('cascadeTirage', 7, courante().id);
    banc.getState().jetValider('cascade');
    expect(dr(), '1d10 à la place').toBe(14);
    banc.getState().jetImposerLeResultat('cascade', 18, idDeLIncantation(banc.getState()));
    expect(dr(), 'un autre dé ne garde pas le d10').toBe(8);
  });
});

describe('Maladresse de Focalisation au journal du noyau (LDB 46 l.143 ; VDM 10 l.149)', () => {
  /** Les sévérités d'Incantation Imparfaite qu'un Round de Focalisation de petit sort au dé `de` raté fait naître, le dé
   *  tiré (`imposerLesD100`) ou saisi (option « Dés fixés », `jetImposerLeResultat('cascade')`). */
  function maladresse(option: boolean, de: number, voie: 'tire' | 'saisi' = 'tire'): string[] {
    const b = ouvrirLeBanc({ desFixes: voie === 'saisi' });
    b.recomposer(sousOption(b.getState().catalogue, option));
    const w = sorciere();
    b.setState({ battle: null, party: [w] });
    b.getState().focaliserLeSort(w.id, PETIT.id);
    if (voie === 'saisi') avanceEtapeCascade(b.getState, () => de);
    else {
      imposerLesD100(de);
      avanceEtapeCascade(b.getState);
    }
    return (b.getState().pendingCascade?.participants ?? []).flatMap((p) => p.incantationImparfaite ? [p.incantationImparfaite.severity] : []);
  }

  it('option désactivée : Imparfaite Majeure', () => {
    expect(maladresse(false, 88)).toEqual(['majeure']);
  });

  it('option VDM : Imparfaite Mineure', () => {
    expect(maladresse(true, 88)).toEqual(['mineure']);
  });

  it('un dé saisi lit la même Maladresse que le jet tiré', () => {
    for (const [option, de] of [[false, 90], [true, 90], [true, 88]] as const) {
      expect(maladresse(option, de, 'saisi'), `option ${option}, dé ${de}`).toEqual(maladresse(option, de));
    }
    expect(maladresse(false, 90, 'saisi')).toEqual(['majeure']);
    expect(maladresse(true, 90, 'saisi')).toEqual([]);
    expect(maladresse(true, 88, 'saisi')).toEqual(['mineure']);
  });
});

describe('Projectile magique sur soi avec une réserve (LDB 46 l.135 ; VDM 10 l.133)', () => {
  it('la réserve est dépensée avant la touche : aucun Test de Focalisation interrompue', () => {
    const { lanceur } = auCombat({ spellId: PETIT.id, dr: 2 });
    const avant = lanceur.wounds.current;
    castSpell(banc.getState, banc.setState, lanceur, lanceur, PROJECTILE.id, null);
    incanterAvec(7);
    expect(incantationEnCours(banc.getState())?.result).toMatchObject({ cast: true, niRequired: 2 });
    banc.getState().jetValider('cascade');
    const apres = banc.getState().battle!.combatants.find((c) => c.id === lanceur.id)!;
    expect(apres.wounds.current).toBeLessThan(avant);
    expect(apres.focus).toBeUndefined();
    expect(kindsDeLaCascade()).not.toContain('testDeclenche');
  });
});

describe('Sort lu au grimoire (LDB 46 l.135 ; LDB 47 l.21 ; VDM 76 l.26)', () => {
  function lectrice(): Combatant {
    const w = sorciere();
    w.talents = [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id as never, times: 1 }];
    w.spells = (w.spells ?? []).filter((s) => s !== GRAND.id);
    poserLInventaire(w, [...(w.items ?? []), { uid: 'g1', label: 'Grimoire de test', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: [GRAND.id, DE_ZONE.id, SUR_SOI.id], qualities: [], enc: 1, equipped: false } as ItemInstance]);
    poserLInventaire(w, [...w.items ?? [], { uid: 'epee', label: 'Épée de test', kind: 'melee', hands: 1, qualities: [], enc: 1, equipped: true } as ItemInstance]);
    Object.assign(w, { loadouts: [{ id: 'arme', main: 'epee' }, { id: 'vide' }], activeLoadoutId: 'arme' });
    return w;
  }
  function focaliserPuisLire(w: Combatant, spellId: string, dr: number): Combatant {
    banc.setState({ party: [w] });
    focaliserJusquA(banc.getState, w.id, spellId, dr);
    return banc.getState().party.find((h) => h.id === w.id)!;
  }

  it('option désactivée : aboutie au NI doublé, puis lancée au grimoire à NI 0', () => {
    regler(false);
    expect(canCastFromGrimoire(lectrice(), grand(), cat())).toBe(true);
    expect(focalisationAboutie(focaliserPuisLire(lectrice(), GRAND.id, GRAND.cn), grand(), {}, cat())).toBe(false);
    const w = focaliserPuisLire(lectrice(), GRAND.id, 2 * GRAND.cn);
    expect(focalisationAboutie(w, grand(), {}, cat())).toBe(true);
    banc.getState().incanterLeSort(w.id, GRAND.id, w.id);
    expect(incantationEnCours(banc.getState())?.support).toEqual({ uid: 'g1', grimoire: true });
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.niRequired).toBe(0);
  });

  it('option active : la réserve s’applique après le doublement (VDM 10 l.133)', () => {
    const w = focaliserPuisLire(lectrice(), PETIT.id, 3);
    banc.getState().incanterLeSort(w.id, GRAND.id, w.id);
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.niRequired).toBe(2 * GRAND.cn - 3);
  });

  /** L'offre de l'action `actionId` sur `spellId` que la barre fait à l'actif. */
  const offre = (actionId: string, spellId: string) => {
    const s = banc.getState();
    const battle = s.battle!;
    return offresDeLActif({ active: activeCombatant(battle)!, battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s })
      .find((o) => o.actionId === actionId && o.args.spellId === spellId);
  };
  const enJeu = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  /** Range les armes de l'actif `id` par le geste du joueur : son set vide. LDB 13 l.106 */
  function viderLesMains(id: string): void {
    const vide = enJeu(id).loadouts!.find((l) => !l.main && !l.secondaire)!;
    banc.getState().prendreLaPanoplie(id, vide.id);
    expect(enJeu(id).activeLoadoutId).toBe(vide.id);
  }
  const mainsPrises = (c: Combatant, sort: string) => ({ motif: 'grimoireMainsPrises', qui: nomDe(c), sort: { id: sort } });

  it('en combat, armée : l’Incantation et la Focalisation sont offertes fermées, et leurs verbes disent la même raison', () => {
    const { lanceur } = auCombat(undefined, false, lectrice());
    expect(lanceur.loadouts!.find((l) => l.id === lanceur.activeLoadoutId)?.main, 'prémisse : une arme en main').toBeTruthy();
    const jeu = banc.getState;
    for (const [action, verbe] of [['incantation', jeu().incanterLeSort], ['focalisation', jeu().focaliserLeSort]] as const) {
      expect(offre(action, GRAND.id)?.gate, action).toEqual({ ok: false, reason: mainsPrises(lanceur, GRAND.id) });
      expect(offre(action, PETIT.id)?.gate, `${action} d’un Sort connu`).toEqual({ ok: true });
      banc.setState({ refus: null });
      verbe(lanceur.id, GRAND.id);
      expect(jeu().refus?.raison, action).toEqual(mainsPrises(lanceur, GRAND.id));
    }
    expect([incantationEnCours(jeu()), jeu().pendingCascade, jeu().battle!.action]).toEqual([null, null, null]);
    castSpell(banc.getState, banc.setState, lanceur, lanceur, SUR_SOI.id, null);
    expect(incantationEnCours(jeu()), 'le clic-cible refuse aussi').toBeNull();
  });

  it('en combat, mains vides : le Sort de zone se lance au NI doublé', () => {
    regler(false);
    const { lanceur } = auCombat(undefined, false, lectrice());
    viderLesMains(lanceur.id);
    expect(offre('incantation', DE_ZONE.id)?.gate).toEqual({ ok: true });
    banc.getState().incanterLeSort(lanceur.id, DE_ZONE.id);
    expect(incantationEnCours(banc.getState())).toMatchObject({ spellId: DE_ZONE.id, support: { uid: 'g1', grimoire: true }, zone: { center: null } });
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.niRequired).toBe(2 * DE_ZONE.cn);
  });

  it('en combat, mains vides : le Sort lancé au clic se lit au NI doublé, le Sort connu à son NI', () => {
    regler(false);
    for (const [sort, facteur] of [[SUR_SOI, 2], [PETIT, 1]] as const) {
      const { lanceur } = auCombat(undefined, false, lectrice());
      viderLesMains(lanceur.id);
      banc.getState().incanterLeSort(lanceur.id, sort.id);
      banc.getState().cliquerLeCombattant(lanceur.id);
      expect(incantationEnCours(banc.getState()), sort.id).toMatchObject({ spellId: sort.id });
      jeterLIncantation(banc.getState());
      expect(incantationEnCours(banc.getState())!.result!.niRequired, sort.id).toBe(facteur * sort.cn!);
      banc.setState({ pendingCascade: null });
    }
  });

  it('en combat, la Focalisation au grimoire va au NI doublé, puis l’Incantation au NI 0', () => {
    regler(false);
    const { lanceur } = auCombat(undefined, false, lectrice());
    viderLesMains(lanceur.id);
    const dr = () => enJeu(lanceur.id).focus?.dr ?? 0;
    while (dr() < 2 * DE_ZONE.cn) {
      expect(focalisationAboutie(enJeu(lanceur.id), deZone(), {}, cat())).toBe(false);
      donnerUnTourNeuf(banc, lanceur.id);
      focaliserJusquA(banc.getState, lanceur.id, DE_ZONE.id, Math.min(dr() + 2, 2 * DE_ZONE.cn));
    }
    expect(focalisationAboutie(enJeu(lanceur.id), deZone(), {}, cat())).toBe(true);
    donnerUnTourNeuf(banc, lanceur.id);
    banc.getState().incanterLeSort(lanceur.id, DE_ZONE.id);
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())).toMatchObject({ support: { uid: 'g1', grimoire: true }, result: { niRequired: 0 } });
  });

  it('une main perdue ferme la lecture hors combat aussi, armes rangées ou non (LDB 18 l.261)', () => {
    const w = lectrice();
    banc.setState({ battle: null, party: [w] });
    expect(gesteDIncantation(banc.getState(), w.id, GRAND.id)!.refus, 'prémisse : une arme en main ne ferme rien hors combat').toBeNull();
    w.traumas = [{ uid: 't1', label: 'Main perdue', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }] } as never];
    expect(gesteDIncantation(banc.getState(), w.id, GRAND.id)!.refus).toEqual(mainsPrises(w, GRAND.id));
    for (const verbe of [banc.getState().incanterLeSort, banc.getState().focaliserLeSort]) {
      banc.setState({ refus: null });
      verbe(w.id, GRAND.id);
      expect(banc.getState().refus?.raison).toEqual(mainsPrises(w, GRAND.id));
    }
    expect(gesteDIncantation(banc.getState(), w.id, PETIT.id)!.refus, 'un Sort connu se lance d’une main').toBeNull();
  });

  it('les emplacements rapides ne se garnissent pas d’un Sort lu au grimoire', () => {
    const w = materialiserLaBarre({ ...lectrice(), barre: undefined }, () => undefined, catalogueDuProcessus());
    const cles = Object.values(w.barre?.rangs ?? {}).map((e) => e?.cle);
    expect(cles).toContain(`sort-${PETIT.id}`);
    expect(cles).not.toContain(`sort-${GRAND.id}`);
  });
});

describe('Réserve aboutie bornée au prochain Round (LDB 46 l.133, l.139, l.147)', () => {
  const aboutie = () => { regler(false); return auCombat({ spellId: GRAND.id, dr: GRAND.cn }); };
  const reserveDe = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.focus;
  const perteAuJournal = (entrees: readonly EntreeDuJournal[]) => entrees.some((e) => e.sorte === 'focalisation' && e.issue.genre === 'perdue' && e.issue.dr === GRAND.cn);
  /** Fin de Round par le franchissement réel (crochets `onRoundEnd`, puis `resolveRoundBoundary`). */
  const finDeRound = () => {
    const battle = banc.getState().battle!;
    banc.setState({ battle: { ...battle, turn: battle.order.length - 1 } });
    franchirLeTour(banc.getState, banc.setState);
  };

  it('rien lancé au Round suivant : perdue au second franchissement, au journal', () => {
    const { lanceur } = aboutie();
    finDeRound();
    expect(reserveDe(lanceur.id)?.dr).toBe(GRAND.cn);
    const avant = banc.getState().battle!.log.length;
    finDeRound();
    expect(reserveDe(lanceur.id)).toBeUndefined();
    expect(perteAuJournal(banc.getState().battle!.log.slice(avant).map((e) => e.entree))).toBe(true);
  });

  it('lancée au Round suivant : NI 0 servi', () => {
    const { lanceur } = aboutie();
    finDeRound();
    banc.setState({ ...incantationPosee({ casterId: lanceur.id, targetId: lanceur.id, spellId: GRAND.id, missile: false, result: null }) });
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.niRequired).toBe(0);
  });

  it('frappé avec une réserve aboutie : aucun Test d’interruption, réserve intacte', () => {
    const { lanceur } = aboutie();
    checkFocusInterruption(banc.getState, banc.setState, banc.getState().battle!.combatants.find((c) => c.id === lanceur.id)!);
    expect(kindsDeLaCascade()).toEqual([]);
    expect(reserveDe(lanceur.id)?.dr).toBe(GRAND.cn);
  });

  describe('hors combat, à l’entretien des Rounds écoulés', () => {
    const aboutieHorsCombat = (option = false) => {
      regler(option);
      const w = sorciere();
      banc.setState({ mode: 'exploration', battle: null, party: [w], pendingCascade: null, journal: [] });
      focaliserJusquA(banc.getState, w.id, GRAND.id, GRAND.cn);
      return w.id;
    };
    const reserveHorsCombat = (id: string) => banc.getState().party.find((h) => h.id === id)!.focus;

    it('sous l’option, la réserve vit le Round où elle se focalise, puis chaque Round passé à autre chose joue l’Interruption (VDM 10 l.139, l.153)', () => {
      const id = aboutieHorsCombat(true);
      const passer = (rounds: number) => jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, rounds * TIME_COST.combatRound, banc.getState().gameTime + rounds * TIME_COST.combatRound);
      passer(1);
      expect(reserveHorsCombat(id)?.dr).toBe(GRAND.cn);
      focaliserJusquA(banc.getState, id, GRAND.id, GRAND.cn + 1);
      passer(1);
      expect(reserveHorsCombat(id)?.dr, 'refocalisée à temps').toBe(GRAND.cn + 1);
      passer(8 * 60);
      expect(kindsDeLaCascade()).toEqual(['testDeclenche']);
      const des = [1, 1, 100];
      const joues = draineCascade(banc.getState, 40, () => des.shift());
      expect([joues.filter((k) => k === 'testDeclenche').length, joues.includes('tableDIncantationImparfaite'), reserveHorsCombat(id)]).toEqual([3, true, undefined]);
    });

    it('1 Round écoulé : réserve intacte', () => {
      const id = aboutieHorsCombat();
      jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, TIME_COST.combatRound, banc.getState().gameTime + TIME_COST.combatRound);
      expect(reserveHorsCombat(id)?.dr).toBe(GRAND.cn);
    });

    it('2 Rounds écoulés : réserve perdue, au journal', () => {
      const id = aboutieHorsCombat();
      const avant = banc.getState().journal.length;
      jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 2 * TIME_COST.combatRound, banc.getState().gameTime + 2 * TIME_COST.combatRound);
      expect(reserveHorsCombat(id)).toBeUndefined();
      expect(perteAuJournal(banc.getState().journal.slice(avant))).toBe(true);
    });
  });
});
