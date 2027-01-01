/**
 * La cadence d'horloge (`onHorloge`, période `tousLes`) : chaque avance de l'horloge joue les échéances qu'elle franchit,
 * dans l'ordre de leur date, l'une après l'autre. Chaque effet de fixture se reconnaît aux Blessures qu'il ôte.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { createHero } from '../engine/character';
import { attacherLaMutation } from '../engine/items/usure';
import { applyOps } from '../engine/ops';
import { makeRNG } from '../engine/dice';
import { campaignStart, dayIndex, echeancesFranchies, MINUTES_PER_DAY, minutesParSemaine, rangDuMois, semainesCompletes } from '../engine/clock';
import type { Combatant } from '../engine/types';
import type { TriggeredEffect } from '../engine/flowCore';
import type { EntreeDuJournal } from '../engine/journal';
import { faitsDe } from '../engine/faits';
import { opPoseeDe } from '../engine/journal.testkit';

import { seedBattleRng } from './battleRng';
import { draineCascade, tomberLesDes } from './cascade.testkit';
import { clore, tirerSansEffet } from './interlude.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { applyEffects } from './effets/effets';
import { finalizeBattle } from './combat/victoire';
import { testScene } from '../scenes/scene.testkit';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { WorldMap } from './worldMap';
import { enteteDEffetDeclenche } from './codex/triggerLabels';
import { ciblesAuxDes } from '../engine/mutationsDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

type Periode = Parameters<typeof echeancesFranchies>[2];

const perte = (amount: number) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }] } });
const cadence = (tousLes: Periode, flow: unknown): TriggeredEffect => ({ trigger: 'onHorloge', tousLes, on: 'soi', flow }) as TriggeredEffect;
const testPuis = (flow: unknown) => ({
  kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Ce que l’échéance met en jeu.' } }, reussite: flow, echec: flow,
});
const trait = (id: string, effects: TriggeredEffect[]) => ({ id, type: 'traits' as const, label: id, desc: id, source: sourceDuCoeur('4e'), effects });

const CAT = catalogueAvec({ 'traits.json': [
  trait('dix-minutes', [cadence({ minutes: 10 }, perte(1))]),
  trait('hebdomadaire', [cadence({ semaines: 1 }, perte(2))]),
  trait('quotidien', [cadence({ jours: 1 }, perte(3))]),
  trait('eprouvant', [cadence({ minutes: 10 }, testPuis(perte(4)))]),
] } as never);

const heros = (id: string, ...traits: string[]): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 1, id });
  h.traits = [...(h.traits ?? []), ...traits.map((t) => ({ id: t }))];
  poserLesBlessures(h, blessuresDeBase(100_000, 100_000, h));
  return h;
};
const ouvrir = (party: Combatant[], gameTime = campaignStart()): Banc =>
  ouvrirLeBanc({ catalogue: CAT, etat: { party, gameTime, lastUpkeepDay: dayIndex(gameTime), lastNightDay: dayIndex(gameTime) } });

/** Les pertes des effets de fixture au journal `entrees`, dans l'ordre : le porteur et les Blessures ôtées. */
const pertes = (entrees: readonly EntreeDuJournal[]): string[] =>
  entrees.flatMap((e) => faitsDe([e])).flatMap((f) => (f.genre === 'blessures' && f.valeur < 0 ? [`${f.cible}:${-f.valeur}`] : []));
const combien = (entrees: readonly EntreeDuJournal[], quoi: string): number => pertes(entrees).filter((p) => p === quoi).length;
const semaine = (minute: number): number => semainesCompletes(dayIndex(minute));

/** Pose sur `h` un effet actif d'une heure aux effets `effects`. */
const poserUneHeure = (h: Combatant, now: number, effects: TriggeredEffect[]): void => {
  applyOps(h, [{ op: 'effetsDeclenches', effects }], { auteurId: null, label: 'Une heure', idNeuf: idsDeTest, now, defaultUntilTime: now + 60 });
};

describe('`echeancesFranchies`', () => {
  it('en jours à une heure dite : à cette heure de chaque jour, le départ exclu, l’arrivée comprise', () => {
    const [H, J] = [60, MINUTES_PER_DAY];
    expect(echeancesFranchies(8 * H, 2 * J + 8 * H, { jours: 1, heure: 8 })).toEqual([J + 8 * H, 2 * J + 8 * H]);
    expect(echeancesFranchies(20 * H, J + 7 * H, { jours: 1, heure: 8 })).toEqual([]);
  });

  it('en minutes : depuis le repère, borne d’arrivée comprise, borne de départ exclue', () => {
    expect(echeancesFranchies(100, 130, { minutes: 10 })).toEqual([110, 120, 130]);
    expect(echeancesFranchies(100, 130, { minutes: 10 }, 95)).toEqual([105, 115, 125]);
    expect(echeancesFranchies(105, 114, { minutes: 10 }, 95)).toEqual([]);
  });

  it('en jours, semaines et mois : au minuit qui ouvre la période', () => {
    const t0 = campaignStart();
    const an = t0 + 400 * MINUTES_PER_DAY;
    expect(echeancesFranchies(t0, t0 + 2 * MINUTES_PER_DAY, { jours: 1 })).toEqual([1, 2].map((n) => (dayIndex(t0) + n) * MINUTES_PER_DAY));
    expect(echeancesFranchies(t0, an, { semaines: 1 })).toHaveLength(semaine(an) - semaine(t0));
    expect(echeancesFranchies(t0, an, { mois: 1 })).toHaveLength(rangDuMois(an) - rangDuMois(t0));
    for (const m of echeancesFranchies(t0, an, { mois: 1 })) expect(rangDuMois(m)).toBe(rangDuMois(m - 1) + 1);
  });
});

describe('laisser passer le temps', () => {
  it('Haine sporadique : le re-ciblage du jour se lit au journal et au bilan', () => {
    const h = heros('h');
    attacherLaMutation(h, { ...entreeDe('mutations', 'haine-sporadique', catalogueDuProcessus())!, roll: 1 }, ciblesAuxDes({ ...entreeDe('mutations', 'haine-sporadique', catalogueDuProcessus())!, roll: 1 }, makeRNG(7)), []);
    const banc = ouvrir([h]);
    const entrees = capterLesEntrees(banc);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    tomberLesDes(banc.getState);
    expect(entrees.filter((e) => opPoseeDe(e)?.op === 'grantTrait')).toHaveLength(1);
    const lues = JSON.stringify([banc.getState().pendingCascade, banc.getState().suspendedCascades]);
    expect(lues, 'le bilan du jour ne dit pas le re-ciblage').toContain('grantTrait');
  });
});

describe('le nombre d’échéances sur les chemins du jeu', () => {
  const compte = (banc: Banc, entrees: readonly EntreeDuJournal[], t0: number) => {
    const t1 = banc.getState().gameTime;
    expect(t1).toBeGreaterThan(t0);
    const sources = entrees.flatMap((e) => (pertes([e]).includes('h:1') && e.sorte === 'fait' ? [JSON.stringify(e.source ?? null)] : []));
    expect(sources.filter((s) => s.includes('dix-minutes')), `autres pertes : ${sources.filter((s) => !s.includes('dix-minutes')).join(' ; ')}`).toHaveLength(Math.floor((t1 - t0) / 10));
    expect(combien(entrees, 'h:2')).toBe(semaine(t1) - semaine(t0));
    return semaine(t1) - semaine(t0);
  };
  /** La veille d'un début de semaine, 20 h. */
  const veille = (() => {
    let t = campaignStart();
    while (semaine(t + MINUTES_PER_DAY) === semaine(t)) t += MINUTES_PER_DAY;
    return dayIndex(t) * MINUTES_PER_DAY + 20 * 60;
  })();

  it('une nuit', () => {
    const banc = ouvrir([heros('h', 'dix-minutes', 'hebdomadaire')], veille);
    banc.setState({ scene: emptyScene('scene-test', 10, 10) });
    const entrees = capterLesEntrees(banc);
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreValider('repos');
    draineCascade(banc.getState);
    expect(compte(banc, entrees, veille)).toBe(1);
  });

  it('un voyage', () => {
    const lieu = (id: string) => ({ ...emptyScene('scene-test', 10, 10), id, label: id });
    const carte: WorldMap = {
      id: 'c', label: 'c',
      places: [
        { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' } },
        { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' } },
      ],
      routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 60, modes: ['pied'], perilDie: 0 }],
    };
    const banc = ouvrir([heros('h', 'dix-minutes', 'hebdomadaire')]);
    banc.getState().chargerLeProjet({ scenes: [lieu('lieu-a'), lieu('lieu-b')], entryId: 'lieu-a', worldMap: carte, projet: null });
    const t0 = veille - 12 * 60;
    banc.setState({ gameTime: t0, lastUpkeepDay: dayIndex(t0), lastNightDay: dayIndex(t0) });
    const entrees = capterLesEntrees(banc);
    banc.getState().partirEnVoyage('r1', 'pied');
    for (let i = 0; i < 20 && banc.getState().travelPlan; i++) {
      if (banc.getState().pendingRest) banc.getState().fenetreValider('repos');
      draineCascade(banc.getState);
    }
    expect(compte(banc, entrees, t0)).toBe(1);
  });

  it('un intermède', () => {
    const banc = ouvrir([heros('h', 'dix-minutes', 'hebdomadaire')]);
    const entrees = capterLesEntrees(banc);
    const t0 = banc.getState().gameTime;
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    clore(banc);
    expect(banc.getState().gameTime - t0).toBeGreaterThanOrEqual(minutesParSemaine() - MINUTES_PER_DAY);
    compte(banc, entrees, t0);
  });
});

describe('un saut en une fois ou en dix', () => {
  const jouer = (sauts: number): { ordre: string[]; cibles: unknown[] } => {
    const a = heros('a', 'quotidien', 'hebdomadaire');
    attacherLaMutation(a, { ...entreeDe('mutations', 'haine-sporadique', catalogueDuProcessus())!, roll: 1 }, ciblesAuxDes({ ...entreeDe('mutations', 'haine-sporadique', catalogueDuProcessus())!, roll: 1 }, makeRNG(7)), []);
    const banc = ouvrir([a, heros('b', 'dix-minutes', 'quotidien')]);
    const entrees = capterLesEntrees(banc);
    seedBattleRng(11);
    for (let i = 0; i < sauts; i++) {
      banc.getState().avancerLHorloge((10 * MINUTES_PER_DAY) / sauts);
      tomberLesDes(banc.getState);
    }
    return { ordre: pertes(entrees), cibles: entrees.map(opPoseeDe).filter((o) => o?.op === 'grantTrait') };
  };

  it('dix jours : mêmes échéances, même ordre, mêmes dés', () => {
    const [enUne, enDix] = [jouer(1), jouer(10)];
    expect(enUne.ordre.length).toBeGreaterThan(1440);
    expect(enUne.cibles).toHaveLength(10);
    expect(enDix).toEqual(enUne);
  });

  it('un repère tient d’un pas à l’autre : 25 minutes en cinq pas font deux échéances', () => {
    const banc = ouvrir([heros('h', 'dix-minutes')]);
    const entrees = capterLesEntrees(banc);
    for (let i = 0; i < 5; i++) banc.getState().avancerLHorloge(5);
    expect(combien(entrees, 'h:1')).toBe(2);
  });
});

describe('un effet d’une heure à cadence de dix minutes, dans un saut de dix heures', () => {
  it('joue six fois, puis part', () => {
    const h = heros('h');
    const banc = ouvrir([h]);
    poserUneHeure(h, banc.getState().gameTime, [cadence({ minutes: 10 }, perte(1))]);
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(600);
    expect(combien(entrees, 'h:1')).toBe(6);
    expect(banc.getState().party[0].activeEffects ?? []).toHaveLength(0);
    expect(banc.getState().party[0].cadences).toBeUndefined();
  });

  it('deux poses décalées gardent chacune leur repère', () => {
    const h = heros('h');
    const banc = ouvrir([h]);
    const entrees = capterLesEntrees(banc);
    poserUneHeure(h, banc.getState().gameTime, [cadence({ minutes: 50 }, perte(1))]);
    banc.getState().avancerLHorloge(25);
    poserUneHeure(banc.getState().party[0], banc.getState().gameTime, [cadence({ minutes: 50 }, perte(2))]);
    banc.getState().avancerLHorloge(40);
    expect(pertes(entrees)).toEqual(['h:1']);
    banc.getState().avancerLHorloge(10);
    expect(pertes(entrees)).toEqual(['h:1', 'h:2']);
  });

  it('le retrait d’un effet ne change pas le compte d’un autre de même fin', () => {
    const banc = ouvrir([heros('h')]);
    const entrees = capterLesEntrees(banc);
    const t0 = banc.getState().gameTime;
    const poser = () => applyOps(banc.getState().party[0], [{ op: 'effetsDeclenches', effects: [cadence({ minutes: 20 }, perte(1))] }],
      { auteurId: null, label: 'Une heure', idNeuf: idsDeTest, now: banc.getState().gameTime, defaultUntilTime: t0 + 60 });
    poser();
    banc.getState().avancerLHorloge(15);
    poser();
    banc.getState().avancerLHorloge(1);
    banc.getState().party[0].activeEffects!.shift();
    const minutes: number[] = [];
    for (let m = 17; m <= 60; m++) {
      const avant = combien(entrees, 'h:1');
      banc.getState().avancerLHorloge(1);
      if (combien(entrees, 'h:1') > avant) minutes.push(m);
    }
    expect(minutes).toEqual([35, 55]);
  });

  it('deux effets de même libellé et de même fin, d’ids différents : le retrait de l’un pendant le Test laisse à l’autre ses échéances', () => {
    const banc = ouvrir([heros('h')]);
    const t0 = banc.getState().gameTime;
    for (const [effet, blessures] of [['battue', 1], ['distrait', 2]] as const) {
      applyOps(banc.getState().party[0], [{ op: 'effetsDeclenches', effet, effects: [cadence({ minutes: 20 }, testPuis(perte(blessures)))] }],
        { auteurId: null, label: 'Même libellé', idNeuf: idsDeTest, now: t0, defaultUntilTime: t0 + 60 });
    }
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLHorloge(60);
    const h = banc.getState().party[0];
    h.activeEffects = h.activeEffects!.filter((e) => e.effectId !== 'battue');
    draineCascade(banc.getState);
    expect(pertes(entrees)).toEqual(['h:1', 'h:2', 'h:2', 'h:2']);
  });

  it('à Test : six Tests l’un après l’autre, puis l’effet part', () => {
    const h = heros('h');
    const banc = ouvrir([h]);
    poserUneHeure(banc.getState().party[0], banc.getState().gameTime, [cadence({ minutes: 10 }, testPuis(perte(4)))]);
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(600);
    expect(combien(entrees, 'h:4'), 'une échéance a joué sans son Test').toBe(0);
    const tests = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'testDeclenche');
    expect(tests(), 'un seul Test à la fois').toHaveLength(1);
    expect(banc.getState().party[0].activeEffects, 'l’effet part avant son dernier Test').toHaveLength(1);
    const kinds = draineCascade(banc.getState);
    expect(kinds.filter((k) => k === 'testDeclenche')).toHaveLength(6);
    expect(h.wounds.max - banc.getState().party[0].wounds.current).toBe(24);
    expect(banc.getState().party[0].activeEffects ?? []).toHaveLength(0);
  });
});

describe('une échéance à Test', () => {
  it('sauvée puis rechargée fenêtre ouverte, la partie joue les suivantes', () => {
    const banc = ouvrirLeBanc();
    const h = heros('h');
    banc.setState({ party: [h], scene: emptyScene('scene-test', 10, 10) });
    poserUneHeure(banc.getState().party[0], banc.getState().gameTime, [cadence({ minutes: 10 }, testPuis(perte(4)))]);
    const t0 = banc.getState().gameTime;
    banc.getState().avancerLeTemps(600);
    const texte = sauverLeBanc(banc);
    banc.setState({ party: [], pendingCascade: null, gameTime: 0 });
    chargerSurLeBanc(banc, texte);
    expect(banc.getState().gameTime).toBe(t0 + 600);
    expect(draineCascade(banc.getState).filter((k) => k === 'testDeclenche')).toHaveLength(6);
    expect(100_000 - banc.getState().party[0].wounds.current).toBe(24);
    expect(banc.getState().party[0].activeEffects ?? []).toHaveLength(0);
  });
});

describe('les échéances franchies pendant un combat', () => {
  /** Le héros `h`, de Trait `idDuTrait`, en combat après `avant` minutes d'horloge ; à 0, l'horloge n'a fait aucun pas. */
  const enCombat = (idDuTrait: string, avant: number) => {
    const banc = ouvrir([heros('h', idDuTrait)]);
    banc.getState().lancerLaScene(testScene());
    if (avant) banc.getState().avancerLHorloge(avant);
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const perdues = (h: Combatant) => h.wounds.max - h.wounds.current;
    return {
      banc,
      enJeu: () => perdues(banc.getState().battle!.combatants.find((c) => c.id === 'h')!),
      auGroupe: () => perdues(banc.getState().party[0]),
      rentrer: () => {
        finalizeBattle(banc.getState, banc.setState);
        banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [] });
      },
    };
  };

  it.each([
    ['dix-minutes', 1, 5, 20, 2], ['eprouvant', 4, 5, 20, 2], ['dix-minutes', 1, 0, 15, 1],
  ])('%s (perte de %i), %i min avant le combat, %i pendant : %i jouées sur la copie en jeu, la suivante à son heure après le retour', (idDuTrait, blessures, avant, pendant, jouees) => {
    const { banc, enJeu, auGroupe, rentrer } = enCombat(idDuTrait, avant);
    banc.getState().avancerLHorloge(pendant);
    draineCascade(banc.getState);
    expect([enJeu(), auGroupe()]).toEqual([jouees * blessures, 0]);
    rentrer();
    expect(auGroupe()).toBe(jouees * blessures);
    banc.getState().avancerLHorloge(4);
    draineCascade(banc.getState);
    expect(auGroupe(), 'avant son heure').toBe(jouees * blessures);
    banc.getState().avancerLHorloge(1);
    draineCascade(banc.getState);
    expect(auGroupe(), 'à son heure').toBe((jouees + 1) * blessures);
  });
});

describe('un objet de campagne à cadence quotidienne', () => {
  it.each([
    ['testDeclenche', testPuis(perte(4))],
    ['choixDeclenche', { kind: 'choix', invite: 'Boire ?', options: [{ id: 'oui', label: 'Oui', flow: perte(4) }, { id: 'non', label: 'Non' }] }],
  ])('%s : ses fenêtres l’une après l’autre, puis l’entretien', (fenetre, flow) => {
    const banc = ouvrirLeBanc();
    const objet = objetDeCampagne({
      id: 'manteau-du-projet', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' }, effects: [cadence({ jours: 1 }, flow)],
    } as Parameters<typeof objetDeCampagne>[0], catalogueDuBanc());
    const scene = { ...emptyScene('scene-test', 6, 6), id: 'camp' };
    banc.setState({ party: [heros('h')] });
    banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'camp', narratif: { ...emptyNarratif(), objets: [objet] }, projet: null });
    applyEffects(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: objet.id }, heroId: 'h' }]);
    banc.getState().equiperLObjet(banc.getState().party[0].items!.find((i) => i.trappingId === objet.id)!.uid, true);
    const jour = banc.getState().lastUpkeepDay;
    const entrees = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(3 * MINUTES_PER_DAY);
    expect(banc.getState().pendingCascade?.participants.map((s) => s.kind), 'une seule fenêtre à la fois').toEqual([fenetre]);
    expect(banc.getState().lastUpkeepDay, 'l’entretien attend les fenêtres').toBe(jour);
    const kinds = draineCascade(banc.getState, 200, undefined, (e) => (e.kind === 'choixDeclenche' ? 'oui' : undefined));
    expect(kinds.slice(0, 3)).toEqual([fenetre, fenetre, fenetre]);
    expect(kinds.slice(3)).not.toContain(fenetre);
    expect(combien(entrees, 'h:4')).toBe(3);
    expect(banc.getState().lastUpkeepDay).toBe(jour! + 3);
  });
});

describe('un porteur mort', () => {
  it('entre deux échéances, il n’en joue plus ; les autres jouent les leurs', () => {
    const banc = ouvrir([heros('h', 'dix-minutes'), heros('autre', 'dix-minutes')]);
    const entrees = capterLesEntrees(banc);
    let vues = 0;
    const puits = banc.getState().ecrireAuJournal;
    banc.setState({ ecrireAuJournal: (msg) => {
      const ecrites = puits(msg);
      vues += combien([msg].flat() as EntreeDuJournal[], 'h:1');
      if (vues === 2) banc.getState().party[0].dead = true;
      return ecrites;
    } });
    banc.getState().avancerLHorloge(60);
    expect(combien(entrees, 'h:1')).toBe(2);
    expect(combien(entrees, 'autre:1')).toBe(6);
  });
});

describe('le Codex dit la période en français', () => {
  it.each([
    [{ minutes: 1 }, 'Toutes les minutes'], [{ minutes: 10 }, 'Toutes les 10 minutes'], [{ minutes: 11520 }, 'Tous les 8 jours'],
    [{ jours: 1 }, 'Au début de chaque jour'], [{ jours: 3 }, 'Tous les 3 jours'],
    [{ semaines: 1 }, 'Au début de chaque semaine'], [{ semaines: 2 }, 'Toutes les 2 semaines'],
    [{ mois: 1 }, 'Au début de chaque mois'], [{ mois: 2 }, 'Tous les 2 mois'],
  ] as const)('%j', (periode, attendu) => {
    expect(enteteDEffetDeclenche(cadence(periode, perte(1)), catalogueDuBanc())).toBe(`${attendu} — soi-même`);
  });
});
