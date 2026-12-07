/**
 * Bénédiction de Chance (LDB 41) : « Votre cible peut relancer le prochain Test auquel elle
 * échoue. Le second résultat doit être conservé. » — drapeau `freeReroll` (ActiveEffect),
 * consommé AU POINT DE RELANCE des flux de jet, sans dépenser de Point de Chance.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { hasActiveFlag } from '../engine/activeFlags';
import { EMPTY_FLOW } from '../engine/flowCore';
import { TESTE_DE_TEST } from './cascade.testkit';
import { applyOps } from '../engine/ops';
import type { TestDesigne } from '../engine/skills';
import { makeRNG } from '../engine/dice';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function reset() {
  banc.setState({
    screen: 'menu', party: [], scene: null, mode: 'exploration',
    partyPos: { x: 0, y: 0 }, flags: {}, journal: [], dialogue: null, battle: null,
    pendingTest: null, pendingAttack: null, pendingDefense: null, pendingCast: null,
  });
}

function blessedHero(fortune = 0) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Béni', seed: 5 });
  hero.fortune = fortune;
  hero.activeEffects = [{ label: 'Bénédiction de Chance', bonus: 0, duration: { scale: 'rounds', left: 6 }, freeReroll: true }];
  return hero;
}

function openFailedTest(heroId: string, sujet: TestDesigne = TESTE_DE_TEST) {
  banc.setState({
    pendingTest: {
      sujet, actorId: heroId, label: 'Test de Force', skillValue: 50,
      difficulty: 'intermediaire', requireSL: 0, target: 50, roll: null, success: verdictFixe(false), sl: drFixe(0),
      onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW,
    },
  });
  banc.getState().jetLancer('test');
  // Jet propre RATÉ forcé (gate de relance, LDB 12 l.13).
  banc.setState({ pendingTest: { ...banc.getState().pendingTest!, roll: 99, success: verdictFixe(false) } });
}

describe('Bénédiction de Chance — relance gratuite au point de relance (rollFlow)', () => {
  beforeEach(reset);

  it('fortune 0 + drapeau : la relance marche, consomme le drapeau, pas la Chance', () => {
    const hero = blessedHero(0);
    banc.setState({ party: [hero] });
    openFailedTest(hero.id);
    banc.getState().jetRelancer('test');
    const h = banc.getState().party[0];
    expect(banc.getState().pendingTest!.rerolled).toBe(true); // relance effectuée
    expect(hasActiveFlag(h, 'freeReroll')).toBe(false); // drapeau consommé
    expect(h.fortune ?? 0).toBe(0); // pas de Chance dépensée
  });

  it('fortune 0 SANS drapeau : la relance reste impossible', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Sec', seed: 6 });
    hero.fortune = 0;
    banc.setState({ party: [hero] });
    openFailedTest(hero.id);
    banc.getState().jetRelancer('test');
    expect(banc.getState().pendingTest!.rerolled).toBeFalsy();
  });

  it('drapeau ET fortune : le drapeau est consommé d’abord, la Chance est préservée', () => {
    const hero = blessedHero(2);
    banc.setState({ party: [hero] });
    openFailedTest(hero.id);
    banc.getState().jetRelancer('test');
    const h = banc.getState().party[0];
    expect(h.fortune).toBe(2); // Chance intacte
    expect(hasActiveFlag(h, 'freeReroll')).toBe(false);
    expect(banc.getState().pendingTest!.rerolled).toBe(true);
  });
});

describe('Combat Training : la relance d’un Test de Corps à corps ou de Projectiles, en aventure (CRB 048 l.76)', () => {
  beforeEach(reset);

  /** Un héros sans Chance qui a l'issue de Combat Training : l'op `freeReroll` de ses Compétences, en aventure. */
  function entraine() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Entraîné', seed: 7 });
    hero.fortune = 0;
    applyOps(hero, [{ op: 'freeReroll', competences: ['corps-a-corps', 'projectiles'], enAventure: true, pourLaProchaineAventure: true }], { auteurId: null, idNeuf: idsDeTest, rng: makeRNG(1), label: 'Combat Training' });
    return hero;
  }

  it('un Test de Corps à corps raté en aventure se relance, la relance consommée', () => {
    const hero = entraine();
    banc.setState({ party: [hero] });
    openFailedTest(hero.id, { skill: { id: 'corps-a-corps', spec: 'base' } });
    banc.getState().jetRelancer('test');
    expect([banc.getState().pendingTest!.rerolled, hasActiveFlag(banc.getState().party[0], 'freeReroll')]).toEqual([true, false]);
  });

  it('un Test d’une autre Compétence ne se relance pas, la relance gardée', () => {
    const hero = entraine();
    banc.setState({ party: [hero] });
    openFailedTest(hero.id, { skill: { id: 'charme' } });
    banc.getState().jetRelancer('test');
    expect([banc.getState().pendingTest!.rerolled ?? false, hasActiveFlag(banc.getState().party[0], 'freeReroll')]).toEqual([false, true]);
  });

  it('entre deux aventures, le Test de Corps à corps ne se relance pas', () => {
    const hero = entraine();
    banc.setState({ party: [hero], interlude: { weeks: 1, phase: 'activities', perHero: {} } as never });
    openFailedTest(hero.id, { skill: { id: 'corps-a-corps', spec: 'base' } });
    banc.getState().jetRelancer('test');
    expect(banc.getState().pendingTest!.rerolled ?? false).toBe(false);
  });
});
