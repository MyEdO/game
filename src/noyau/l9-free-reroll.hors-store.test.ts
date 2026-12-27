/**
 * Relance gratuite (op `freeReroll`) consommée AU POINT DE RELANCE des flux de jet, sans dépenser de Point de Chance ;
 * après un échec seulement si sa source le dit (`surEchecSeulement`). LDB 41 l.64 ; CRB 048 l.76, l.96 ; CRB 066 l.101
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { fermeturesDuFlux } from './verbesOuverts';
import { createHero } from '../engine/character';
import { nomDe } from '../engine/nom';
import { hasActiveFlag } from '../engine/activeFlags';
import { EMPTY_FLOW } from '../engine/flowCore';
import { TESTE_DE_TEST } from './cascade.testkit';
import { applyOps } from '../engine/ops';
import type { TestDesigne } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { cascadeDuTest, idDuTest, testAvec, testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function reset() {
  banc.setState({
    screen: 'menu', party: [], scene: null, mode: 'exploration',
    partyPos: { x: 0, y: 0 }, flags: {}, journal: [], dialogue: null, battle: null,
    pendingCascade: null, pendingAttack: null, pendingDefense: null, pendingCast: null,
  });
}

/** La relance de la Bénédiction de Chance, restreinte à l'échec, posée par son op sur `hero`. LDB 41 l.64 */
function benir(hero: Combatant) {
  applyOps(hero, [{ op: 'freeReroll', surEchecSeulement: true }], { auteurId: null, idNeuf: idsDeTest, label: 'Bénédiction de Chance' });
  return hero;
}

function blessedHero(fortune = 0) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Béni', seed: 5 });
  hero.fortune = fortune;
  return benir(hero);
}

/** Le Test `sujet` de `heroId`, jeté, son jet propre réussi si `reussi`, raté sinon. */
function openRolledTest(heroId: string, sujet: TestDesigne = TESTE_DE_TEST, reussi = false) {
  banc.setState({
    pendingCascade: cascadeDuTest({
      sujet, actorId: heroId, label: 'Test de Force', skillValue: 50,
      difficulty: 'intermediaire', requireSL: 0, target: 50, roll: null, success: verdictFixe(false), sl: drFixe(0),
      onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW,
    }),
  });
  banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
  // Jet propre forcé (gate de relance, LDB 12 l.13).
  banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: reussi ? 10 : 99, success: verdictFixe(reussi) }) });
}

describe('Bénédiction de Chance — relance gratuite au point de relance (rollFlow)', () => {
  beforeEach(reset);

  it('fortune 0 + drapeau : la relance marche, consomme le drapeau, pas la Chance', () => {
    const hero = blessedHero(0);
    banc.setState({ party: [hero] });
    openRolledTest(hero.id);
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    const h = banc.getState().party[0];
    expect(testOuvert(banc.getState())!.rerolled).toBe(true); // relance effectuée
    expect(hasActiveFlag(h, 'freeReroll')).toBe(false); // drapeau consommé
    expect(h.fortune ?? 0).toBe(0); // pas de Chance dépensée
    expect(banc.getState().journal, 'la relance consommée se dit par la fin de son effet').toEqual([
      { sorte: 'fait', fait: { genre: 'effet', cible: hero.id, camp: 'groupe', effetActif: { libelle: 'Bénédiction de Chance' }, valeur: -1 }, nom: nomDe(hero) },
    ]);
  });

  it('fortune 0 SANS drapeau : la relance reste impossible', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Sec', seed: 6 });
    hero.fortune = 0;
    banc.setState({ party: [hero] });
    openRolledTest(hero.id);
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.rerolled).toBeFalsy();
  });

  it('drapeau ET fortune : le drapeau est consommé d’abord, la Chance est préservée', () => {
    const hero = blessedHero(2);
    banc.setState({ party: [hero] });
    openRolledTest(hero.id);
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    const h = banc.getState().party[0];
    expect(h.fortune).toBe(2); // Chance intacte
    expect(hasActiveFlag(h, 'freeReroll')).toBe(false);
    expect(testOuvert(banc.getState())!.rerolled).toBe(true);
  });
});

describe('Combat Training : la relance d’un Test de Corps à corps ou de Projectiles, en aventure (CRB 048 l.76)', () => {
  beforeEach(reset);

  /** Un héros sans Chance qui a l'issue de Combat Training : l'op `freeReroll` de ses Compétences, en aventure. */
  function entraine() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Entraîné', seed: 7 });
    hero.fortune = 0;
    applyOps(hero, [{ op: 'freeReroll', competences: ['corps-a-corps', 'projectiles'], pourLaProchaineAventure: 'pendant' }], { auteurId: null, idNeuf: idsDeTest, label: 'Combat Training' });
    return hero;
  }

  it('un Test de Corps à corps raté en aventure se relance, la relance consommée', () => {
    const hero = entraine();
    banc.setState({ party: [hero] });
    openRolledTest(hero.id, { skill: { id: 'corps-a-corps', spec: 'base' } });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect([testOuvert(banc.getState())!.rerolled, hasActiveFlag(banc.getState().party[0], 'freeReroll')]).toEqual([true, false]);
  });

  it('un Test d’une autre Compétence ne se relance pas, la relance gardée', () => {
    const hero = entraine();
    banc.setState({ party: [hero] });
    openRolledTest(hero.id, { skill: { id: 'charme' } });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect([testOuvert(banc.getState())!.rerolled ?? false, hasActiveFlag(banc.getState().party[0], 'freeReroll')]).toEqual([false, true]);
  });
});

/** LDB 41 l.64 ; CRB 066 l.101 : la Bénédiction, « prochain Test auquel elle échoue » ; CRB 048 l.76 : la relance de
 *  Combat Training, sans condition d'échec. */
describe('la relance gratuite exige un échec selon sa source (#6903)', () => {
  beforeEach(reset);

  /** Un héros sans Chance qui a l'issue de Combat Training. */
  function entraine() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Entraîné', seed: 7 });
    hero.fortune = 0;
    applyOps(hero, [{ op: 'freeReroll', competences: ['corps-a-corps', 'projectiles'], pourLaProchaineAventure: 'pendant' }], { auteurId: null, idNeuf: idsDeTest, label: 'Combat Training' });
    return hero;
  }
  const relances = () => (banc.getState().party[0].activeEffects ?? []).filter((e) => e.freeReroll).map((e) => e.label);

  it('un Test de Corps à corps RÉUSSI se relance par Combat Training, la relance consommée', () => {
    const hero = entraine();
    banc.setState({ party: [hero] });
    openRolledTest(hero.id, { skill: { id: 'corps-a-corps', spec: 'base' } }, true);
    const offerte = fermeturesDuFlux(banc.getState(), 'cascade', idDuTest(banc.getState())).relancer;
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect([offerte, testOuvert(banc.getState())!.rerolled, relances()]).toEqual([null, true, []]);
  });

  it('un Test RÉUSSI ne se relance pas par la Bénédiction, qui reste armée', () => {
    const hero = blessedHero(0);
    banc.setState({ party: [hero] });
    openRolledTest(hero.id, TESTE_DE_TEST, true);
    const offerte = fermeturesDuFlux(banc.getState(), 'cascade', idDuTest(banc.getState())).relancer;
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect([offerte, testOuvert(banc.getState())!.rerolled ?? false, relances()]).toEqual(['jetReussi', false, ['Bénédiction de Chance']]);
  });

  it('un Test RATÉ se relance par la Bénédiction', () => {
    const hero = blessedHero(0);
    banc.setState({ party: [hero] });
    openRolledTest(hero.id);
    expect(fermeturesDuFlux(banc.getState(), 'cascade', idDuTest(banc.getState())).relancer).toBeNull();
  });

  it('les deux armées sur un Test de Corps à corps raté : la Bénédiction part d’abord, Combat Training reste', () => {
    const hero = benir(entraine());
    banc.setState({ party: [hero] });
    openRolledTest(hero.id, { skill: { id: 'corps-a-corps', spec: 'base' } });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect([testOuvert(banc.getState())!.rerolled, relances()]).toEqual([true, ['Combat Training']]);
  });
});
