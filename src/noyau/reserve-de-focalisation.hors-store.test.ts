/**
 * Câblage noyau de la réserve de Focalisation : VDM 02 l.131-135, l.178 ; LDB 46 l.130-132, l.144 ; LDB 47 l.21.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { buildAiInput, castSpell, checkFocusInterruption, franchirLeTour } from './combatFlow';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { TIME_COST } from '../engine/timeCost';
import type { BattleState } from './etat';
import { emptyScene } from './monde/scene';
import { spawnEnemy } from './monde/spawn';
import { niSansFocalisation, focalisationAboutie, focusDRExpectation } from '../engine/magic';
import type { CastableSpell } from './monde/ai';
import { canCastFromGrimoire } from '../engine/grimoire';
import { findSpellById } from '../data';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); banc.getState().ensemencerLeTirage(21); reglerLaPartie('magie-vdm-incantation', true); });
afterEach(() => retablirLaPartie('magie-vdm-incantation'));

function sorciere(): Combatant {
  const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 707, careerTalent: { id: 'magie-mineure' }, specChoices: { [adresseDeCreation.carriereCompetence(3)]: 'feu' }, talentsRolled: false });
  w.skills.push({ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 8 } as never);
  w.spells = ['cauteriser', 'coeurs-ardents', ...(w.spells ?? [])];
  return w;
}

describe('réserve de Focalisation — focaliser puis lancer un autre sort du même Vent (VDM 02 l.131)', () => {
  it('2 DR focalisés sur Cautériser : Cœurs ardents (NI 8) se lance au NI 6', () => {
    const w = sorciere();
    banc.setState({ party: [w] });
    banc.setState({ pendingFocus: { casterId: w.id, spellId: 'cauteriser', result: { dr: 2, success: true, isCritical: false, isFumble: false, roll: 33 } } });
    banc.getState().jetValider('focalisation');
    expect(banc.getState().party.find((h) => h.id === w.id)!.focus).toEqual({ spell: 'cauteriser', dr: 2 });

    banc.setState({ pendingCast: { casterId: w.id, targetId: w.id, spellId: 'coeurs-ardents', missile: false, result: null } });
    banc.getState().jetLancer('incantation');
    expect(banc.getState().pendingCast!.result!.niRequired).toBe(6);
  });
});

describe('IA : la Focalisation est prête au NI sans réserve (LDB 46 l.128, l.132)', () => {
  function pretPour(dr: number, option = false): CastableSpell['focusState'] | undefined {
    reglerLaPartie('magie-vdm-incantation', option);
    const w: Combatant = { ...sorciere(), kind: 'ennemi', pos: { x: 5, y: 5 }, focus: { spell: 'coeurs-ardents', dr } };
    const h: Combatant = { ...sorciere(), id: 'h', kind: 'heros', pos: { x: 1, y: 1 } };
    banc.setState({
      battle: { combatants: [w, h], order: [w.id, h.id], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [], partyPos: { x: 0, y: 0 }, facing: {}, scene: emptyScene('s') as never, gameTime: 0, lightLevel: 1,
    });
    return buildAiInput(w, banc.getState).spells.find((s) => s.id === 'coeurs-ardents')?.focusState;
  }

  it('DR égaux au NI imprimé → prêt ; un DR de moins → pas prêt', () => {
    const coeurs = findSpellById('coeurs-ardents')!;
    expect(niSansFocalisation(coeurs, sorciere())).toBe(coeurs.cn);
    expect(pretPour(coeurs.cn!)).toBe('ready');
    expect(pretPour(coeurs.cn! - 1)).not.toBe('ready');
  });

  it('option active : DR sous le NI imprimé → pas prêt, même au-dessus du NI réduit (VDM 02 l.131-133)', () => {
    expect(pretPour(5, true)).not.toBe('ready');
  });
});

describe('IA : Rounds de Focalisation espérés jusqu’au NI 0 (LDB 46 l.130, l.132 ; VDM 02 l.131, l.133)', () => {
  function plan(focus: { spellId: string; dr: number }, option: boolean) {
    reglerLaPartie('magie-vdm-incantation', option);
    const { lanceur } = auCombat(focus);
    const coeurs = buildAiInput(lanceur, banc.getState).spells.find((s) => s.id === 'coeurs-ardents')!;
    return { focusState: coeurs.focusState, parRound: focusDRExpectation(lanceur, coeurs.data)! };
  }

  it('option active : 2 DR sur Cautériser, Cœurs ardents (NI 8) reste à 6', () => {
    const { focusState, parRound } = plan({ spellId: 'cauteriser', dr: 2 }, true);
    expect(Math.ceil(6 / parRound)).not.toBe(Math.ceil(8 / parRound));
    expect(focusState).toMatchObject({ rounds: Math.ceil(6 / parRound) });
  });

  it('option désactivée : 3 DR sur Cœurs ardents (NI 8) restent acquis, 5 à focaliser', () => {
    const { focusState, parRound } = plan({ spellId: 'coeurs-ardents', dr: 3 }, false);
    expect(Math.ceil(5 / parRound)).not.toBe(Math.ceil(8 / parRound));
    expect(focusState).toMatchObject({ rounds: Math.ceil(5 / parRound) });
  });
});

/** Combat : la sorcière (focalisée par la couture `focalisation`) face à un ennemi qui sait dissiper. */
function auCombat(focus: { spellId: string; dr: number }, dissipateur = false) {
  const w = sorciere();
  w.characteristics.intelligence = 50;
  w.skills = [...w.skills.filter((s) => s.id !== 'langue'), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }];
  w.pos = { x: 5, y: 5 };
  banc.setState({ party: [w] });
  banc.setState({ pendingFocus: { casterId: w.id, spellId: focus.spellId, result: { dr: focus.dr, success: true, isCritical: false, isFumble: false, roll: 33 } } });
  banc.getState().jetValider('focalisation');
  const lanceur = banc.getState().party.find((h) => h.id === w.id)!;
  const e = spawnEnemy({ ref: 'humain' }, 'e', { x: 7, y: 5 });
  e.skills = dissipateur ? [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 100 }] : [];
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
  jeu().jetLancer('incantation');
  jeu().jetImposerLeResultat('incantation', de);
}

const kindsDeLaCascade = () => (banc.getState().pendingCascade?.participants ?? []).map((p) => p.kind);

describe('Dissipation d’un lancement focalisé (VDM 02 l.133, l.135, l.178)', () => {
  it('Contre-sort gagné : Sort dissipé, réserve perdue, aucune Incantation Imparfaite', () => {
    const { lanceur, e } = auCombat({ spellId: 'cauteriser', dr: 2 }, true);
    castSpell(banc.getState, banc.setState, lanceur, e, 'carreau');
    incanterAvec(7);
    expect(banc.getState().pendingCast?.result).toMatchObject({ cast: true, niRequired: 2 });
    banc.getState().jetValider('incantation');
    const courante = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
    expect(courante(), 'l’incantation cède la main : l’ennemi du MJ déclare').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: e.id });
    banc.getState().jetRegler('cascade', 'choix', 'solo', courante().id);
    banc.getState().jetValider('cascade');
    banc.getState().jetLancer('cascadeEnBande', e.id);
    banc.getState().jetImposerLeResultat('cascadeEnBande', 7, e.id);
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCast?.result).toMatchObject({ cast: false, dispelled: true });
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCast).toBeNull();
    expect(kindsDeLaCascade()).not.toContain('tableDIncantationImparfaite');
    expect(banc.getState().battle!.combatants.find((c) => c.id === lanceur.id)!.focus).toBeUndefined();
  });
});

describe('Maladresse de Focalisation au journal du noyau (LDB 46 l.140 ; VDM 02 l.149)', () => {
  function maladresse(option: boolean): string[] {
    reglerLaPartie('magie-vdm-incantation', option);
    const w = sorciere();
    banc.setState({ party: [w] });
    banc.setState({ pendingFocus: { casterId: w.id, spellId: 'cauteriser', result: { dr: 0, success: false, isCritical: false, isFumble: true, roll: 88, target: 40, sl: -4 } } });
    banc.getState().jetValider('focalisation');
    return (banc.getState().pendingCascade?.participants ?? []).flatMap((p) => p.incantationImparfaite ? [p.incantationImparfaite.severity] : []);
  }

  it('option désactivée : Imparfaite Majeure', () => {
    expect(maladresse(false)).toEqual(['majeure']);
  });

  it('option VDM : Imparfaite Mineure', () => {
    expect(maladresse(true)).toEqual(['mineure']);
  });

  function deSaisi(option: boolean, de: number): boolean | undefined {
    const b = ouvrirLeBanc({ desFixes: true });
    reglerLaPartie('magie-vdm-incantation', option);
    const w = sorciere();
    b.setState({ battle: null, party: [w] });
    b.getState().focaliserLeSort(w.id, 'cauteriser');
    b.setState({ pendingFocus: { ...b.getState().pendingFocus!, result: { dr: 0, success: false, isCritical: false, isFumble: false, roll: 87, target: 40, sl: -4 } } });
    b.getState().jetImposerLeResultat('focalisation', de);
    return b.getState().pendingFocus?.result?.isFumble;
  }

  it('un dé saisi lit la même Maladresse que le jet tiré', () => {
    expect(deSaisi(false, 90)).toBe(true);
    expect(deSaisi(true, 90)).toBe(false);
    expect(deSaisi(true, 88)).toBe(true);
  });
});

describe('Projectile magique sur soi avec une réserve (LDB 46 l.132 ; VDM 02 l.133)', () => {
  it('la réserve est dépensée avant la touche : aucun Test de Focalisation interrompue', () => {
    const { lanceur } = auCombat({ spellId: 'cauteriser', dr: 2 });
    const avant = lanceur.wounds.current;
    castSpell(banc.getState, banc.setState, lanceur, lanceur, 'carreau');
    incanterAvec(7);
    expect(banc.getState().pendingCast?.result).toMatchObject({ cast: true, niRequired: 2 });
    banc.getState().jetValider('incantation');
    const apres = banc.getState().battle!.combatants.find((c) => c.id === lanceur.id)!;
    expect(apres.wounds.current).toBeLessThan(avant);
    expect(apres.focus).toBeUndefined();
    expect(kindsDeLaCascade()).not.toContain('testDeclenche');
  });
});

describe('Focalisation d’un Sort lu au grimoire (LDB 46 l.132 ; LDB 47 l.21)', () => {
  function lectrice(): Combatant {
    const w = sorciere();
    w.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 });
    w.spells = (w.spells ?? []).filter((s) => s !== 'coeurs-ardents');
    w.items = [...(w.items ?? []), { uid: 'g1', name: 'Grimoire', trappingId: 'grimoire', kind: 'misc', enc: 1, qualities: [] } as never];
    return w;
  }
  function focaliserPuisLire(w: Combatant, spellId: string, dr: number): Combatant {
    banc.setState({ party: [w] });
    banc.setState({ pendingFocus: { casterId: w.id, spellId, result: { dr, success: true, isCritical: false, isFumble: false, roll: 33 } } });
    banc.getState().jetValider('focalisation');
    return banc.getState().party.find((h) => h.id === w.id)!;
  }
  const coeurs = findSpellById('coeurs-ardents')!;

  it('option désactivée : aboutie au NI doublé, puis lancée au grimoire à NI 0', () => {
    reglerLaPartie('magie-vdm-incantation', false);
    expect(canCastFromGrimoire(lectrice(), coeurs)).toBe(true);
    expect(focalisationAboutie(focaliserPuisLire(lectrice(), coeurs.id, coeurs.cn!), coeurs)).toBe(false);
    const w = focaliserPuisLire(lectrice(), coeurs.id, 2 * coeurs.cn!);
    expect(focalisationAboutie(w, coeurs)).toBe(true);
    banc.getState().incanterLeSort(w.id, coeurs.id, w.id, true);
    expect(banc.getState().pendingCast?.grimoire).toBe(true);
    banc.getState().jetLancer('incantation');
    expect(banc.getState().pendingCast!.result!.niRequired).toBe(0);
  });

  it('option active : la réserve s’applique après le doublement (VDM 02 l.133)', () => {
    const w = focaliserPuisLire(lectrice(), 'cauteriser', 3);
    banc.getState().incanterLeSort(w.id, coeurs.id, w.id, true);
    banc.getState().jetLancer('incantation');
    expect(banc.getState().pendingCast!.result!.niRequired).toBe(2 * coeurs.cn! - 3);
  });
});

describe('Réserve aboutie bornée au prochain Round (LDB 46 l.130, l.136, l.144)', () => {
  const coeurs = () => findSpellById('coeurs-ardents')!;
  const aboutie = () => { reglerLaPartie('magie-vdm-incantation', false); return auCombat({ spellId: coeurs().id, dr: coeurs().cn! }); };
  const reserveDe = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.focus;
  const perteAuJournal = (entrees: readonly EntreeDuJournal[]) => entrees.some((e) => e.sorte === 'focalisation' && e.issue.id === 'perdue' && e.issue.dr === coeurs().cn);
  /** Fin de Round par le franchissement réel (crochets `onRoundEnd`, puis `resolveRoundBoundary`). */
  const finDeRound = () => {
    const battle = banc.getState().battle!;
    banc.setState({ battle: { ...battle, turn: battle.order.length - 1 } });
    franchirLeTour(banc.getState, banc.setState);
  };

  it('rien lancé au Round suivant : perdue au second franchissement, au journal', () => {
    const { lanceur } = aboutie();
    finDeRound();
    expect(reserveDe(lanceur.id)?.dr).toBe(coeurs().cn);
    const avant = banc.getState().battle!.log.length;
    finDeRound();
    expect(reserveDe(lanceur.id)).toBeUndefined();
    expect(perteAuJournal(banc.getState().battle!.log.slice(avant).map((e) => e.entree))).toBe(true);
  });

  it('lancée au Round suivant : NI 0 servi', () => {
    const { lanceur } = aboutie();
    finDeRound();
    banc.setState({ pendingCast: { casterId: lanceur.id, targetId: lanceur.id, spellId: coeurs().id, missile: false, result: null } });
    banc.getState().jetLancer('incantation');
    expect(banc.getState().pendingCast!.result!.niRequired).toBe(0);
  });

  it('frappé avec une réserve aboutie : aucun Test d’interruption, réserve intacte', () => {
    const { lanceur } = aboutie();
    checkFocusInterruption(banc.getState, banc.setState, banc.getState().battle!.combatants.find((c) => c.id === lanceur.id)!);
    expect(kindsDeLaCascade()).toEqual([]);
    expect(reserveDe(lanceur.id)?.dr).toBe(coeurs().cn);
  });

  describe('hors combat, à l’entretien des Rounds écoulés', () => {
    const aboutieHorsCombat = () => {
      reglerLaPartie('magie-vdm-incantation', false);
      const w = sorciere();
      banc.setState({ mode: 'exploration', battle: null, party: [w], pendingCascade: null, journal: [] });
      banc.setState({ pendingFocus: { casterId: w.id, spellId: coeurs().id, result: { dr: coeurs().cn!, success: true, isCritical: false, isFumble: false, roll: 33 } } });
      banc.getState().jetValider('focalisation');
      return w.id;
    };
    const reserveHorsCombat = (id: string) => banc.getState().party.find((h) => h.id === id)!.focus;

    it('1 Round écoulé : réserve intacte', () => {
      const id = aboutieHorsCombat();
      jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, TIME_COST.combatRound, banc.getState().gameTime + TIME_COST.combatRound);
      expect(reserveHorsCombat(id)?.dr).toBe(coeurs().cn);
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
