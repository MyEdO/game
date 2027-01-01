/**
 * Le lancement d'un scénario de test (#1692, `lancerLeScenario`) lit la fiche ET le contenu construit, dont
 * `interludeWeeks` (ADE II 28 l.9) ; le lancement d'une campagne livrée (#3009, `lancementDuProjet` de `campagneDuJeu`) passe par
 * la même séquence, le groupe composé gardé.
 */
import { campagneDuJeu } from './campagneLivree.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { seedBattleRng } from './battleRng';
import { lancementDuProjet, lancerLeScenario, poserLeLancement } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { testScenarios } from '../scenes/test-scenarios';
import { campagneDeTest } from '../scenes/fixtures/contenuDuCommun';
import { PRETIRE_DE_TEST, poserLesPretires } from './creation/pretireDeTest.testkit';
import { draineEtapes } from './cascade.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import {
  campaignStart,
  MINUTES_PER_DAY,
  dayIndex,
} from '../engine/clock';
import { positionDuGroupe } from './compagnies';
import { moralDe, semaineDuMoral } from '../engine/moralDeTest.testkit';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  seedBattleRng(1234);
});

/** Lance le scénario `id` par l'unique séquence que joue aussi le menu. */
function lancer(id: string): void {
  lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(testScenarios.find((s) => s.id === id)!, idsDeTest, banc.getState().catalogue));
}

describe('menu des scénarios de test → lancerScenario', () => {
  it('« Lancer » une bataille de masse dont la fiche porte `interludeWeeks` ouvre l’interlude AVANT la bataille', () => {
    const sc = testScenarios.find((s) => s.id === 'bataille-de-masse')!;
    expect(sc.interludeWeeks).toBe(3);
    lancer(sc.id);
    const s = banc.getState();
    expect(s.interlude?.semaines).toBe(3);
    expect(s.screen).toBe('interlude');
    expect(s.massBattle?.round).toBe(1);
    expect(s.party.map((h) => h.id)).toEqual(sc.construire(idsDeTest, CAT).party.map((h) => h.id));
    expect(s.scene?.id).toBe('test-bataille-de-masse');
  });

  it('règle `interlude-actif` coupée (LDB 21 l.108) : « Lancer » n’ouvre aucun interlude, la bataille démarre', () => {
    banc.recomposer(catalogueDuBanc({ 'interlude-actif': false }));
    lancer('bataille-de-masse');
    const s = banc.getState();
    expect(s.interlude).toBeNull();
    expect(s.massBattle?.round).toBe(1);
    expect(s.screen).toBe('massBattle');
  });
});

describe('le navire d’un scénario au lancement', () => {
  it('reçoit la semaine de sa pose (MDG 74 l.13), quelle que soit la semaine de la donnée', () => {
    lancer('voyage-maritime');
    const s = banc.getState();
    expect(moralDe(s.vessel).depuis).toBe(s.gameTime);
    expect(semaineDuMoral(s.vessel)).toBeGreaterThan(1);
  });

  it('est à quai au lieu portuaire où le lancement pose le groupe (MDG 79 l.50)', () => {
    lancer('voyage-maritime');
    const s = banc.getState();
    expect(positionDuGroupe(s)?.lieu).toBe('p-salzenmund');
    expect(s.vessel?.escale).toBe('p-salzenmund');
  });
});

describe('le lancement d’une campagne livrée par le groupe composé', () => {
  /** Le groupe d'un pré-tiré de fixture, recruté par le verbe du noyau. */
  const recruter = (): void => {
    poserLesPretires();
    banc.recomposerSurLaBase();
    banc.getState().recruterLeHeros({ pretire: PRETIRE_DE_TEST.id });
    draineEtapes(banc.getState, 20);
  };

  it('la séquence unique garde le groupe recruté et sa possession, pose le document de la campagne sous son identité, à l’écran de campagne', () => {
    recruter();
    const { party, net } = banc.getState();
    const lancee = campagneDuJeu(campagneDeTest);
    lancerLeScenario(banc.getState, banc.setState, lancementDuProjet(lancee, party, lancee.startSceneId, lancee.projet));
    const s = banc.getState();
    expect(s.party).toEqual(party);
    expect(s.net).toEqual(net);
    expect(s.scene?.id).toBe(lancee.startSceneId);
    expect(s.campaignDoc).toMatchObject({ startSceneId: lancee.startSceneId, projet: lancee.projet });
    expect(s.campaignDoc?.scenes.map((sc) => sc.id)).toEqual(lancee.scenes.map((sc) => sc.id));
    expect(s.screen).toBe('campaign');
  });

  it('`poserLeLancement` pose la même campagne sans la démarrer : le groupe gardé, le document posé, l’écran laissé', () => {
    recruter();
    const { party, net, screen } = banc.getState();
    const lancee = campagneDuJeu(campagneDeTest);
    poserLeLancement(banc.getState, lancementDuProjet(lancee, party, lancee.startSceneId, lancee.projet));
    const s = banc.getState();
    expect(s.party).toEqual(party);
    expect(s.net).toEqual(net);
    expect(s.scene?.id).toBe(lancee.startSceneId);
    expect(s.campaignDoc).toMatchObject({ startSceneId: lancee.startSceneId, projet: lancee.projet });
    expect(s.campaignDoc?.scenes.map((sc) => sc.id)).toEqual(lancee.scenes.map((sc) => sc.id));
    expect(s.screen).toBe(screen);
  });

  it('une scène d’entrée nommée ouvre la campagne sur elle ; absente du paquet, le lancement lève en la nommant', () => {
    recruter();
    const lancee = campagneDuJeu(campagneDeTest);
    const autre = lancee.scenes[1];
    lancerLeScenario(banc.getState, banc.setState, lancementDuProjet(lancee, banc.getState().party, autre.id, lancee.projet));
    expect(banc.getState().scene?.id).toBe(autre.id);
    expect(banc.getState().campaignDoc?.startSceneId).toBe(autre.id);
    expect(() => lancementDuProjet(lancee, [], 'zz-absente', null)).toThrow(/scène d’entrée « zz-absente » absente/);
  });

  it('un scénario de test chargé en projet reste sans identité de document', () => {
    lancer('voyage');
    expect(banc.getState().campaignDoc, 'le scénario du voyage porte ses scènes en projet').not.toBeNull();
    expect(banc.getState().campaignDoc?.projet).toBeNull();
  });
});

describe('l’heure du lancement', () => {
  it('un scénario qui porte `heure` s’ouvre à cette minute du jour du début de campagne', () => {
    const sc = testScenarios.find((s) => s.heure !== undefined)!;
    lancer(sc.id);
    const debut = campaignStart(banc.getState().catalogue);
    const { gameTime, enSceneDepuis } = banc.getState();
    expect(gameTime % MINUTES_PER_DAY).toBe(sc.heure);
    expect(dayIndex(gameTime)).toBe(dayIndex(debut));
    expect(enSceneDepuis).toBe(dayIndex(debut) * MINUTES_PER_DAY);
  });

  it('un scénario sans `heure` s’ouvre au début de campagne', () => {
    lancer(testScenarios.find((s) => s.heure === undefined && s.category === 'rendu')!.id);
    expect(banc.getState().gameTime).toBe(campaignStart(banc.getState().catalogue));
  });
});
