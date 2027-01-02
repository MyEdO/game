/**
 * #491 — Option « Vents Tourbillonnants » (LDB 46 l.182-192), câblage STATE : tirage à l'ouverture du
 * combat (`tirerLesVents`), re-tirage au Round (grain `round`, `combat/roundHooks.ts`),
 * mod injecté aux Tests d'Incantation (`jetLancer('incantation')`) et à l'étape de Focalisation (`focaliserLeSort`), détection Seconde vue.
 * Le moteur PUR (table, `hasSecondeVue`) est couvert par `engine/windsOfMagic.test.ts`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { incantationPosee, jeterLIncantation } from './incantation.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function wizardWithSecondeVue(): Combatant {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  w.skills = (w.skills as Combatant['skills']).filter((s) => s.id !== 'langue');
  w.skills.push({ id: 'langue', spec: 'magick', advances: 30 } as never);
  w.skills.push({ id: 'focalisation', spec: 'cieux', advances: 30 } as never); // domaine du sort de test (arc-de-t-essla)
  w.skills.push({ id: 'perception', advances: 60 } as never); // très haut : Facile (+40) quasi certaine
  w.characteristics = { ...w.characteristics, intelligence: 80, 'force-mentale': 80 };
  w.talents = [...w.talents, { talentId: 'seconde-vue', times: 1 }];
  return w;
}

function setupCombat(): void {
  banc.setState({ party: [wizardWithSecondeVue()] });
  banc.getState().lancerLaScene(testScene());
}

/** Cible de Test MODÉRÉE (loin du plafond `targetMax` 99 de `testPolicy`, LDB 12 l.75, option
 *  `test-plus-de-100` désactivée) — un lanceur trop puissant écrêterait le delta du mod des Vents sous
 *  le plafond et fausserait la comparaison (`clamp`, `engine/tests.ts`). */
function moderateCaster(): Combatant {
  const w = wizardWithSecondeVue();
  w.skills = (w.skills as Combatant['skills']).filter((s) => s.id !== 'langue' && s.id !== 'focalisation');
  w.skills.push({ id: 'langue', spec: 'magick', advances: 5 } as never);
  w.skills.push({ id: 'focalisation', spec: 'cieux', advances: 5 } as never);
  w.characteristics = { ...w.characteristics, intelligence: 45, 'force-mentale': 45 };
  return w;
}

/** Lance la rencontre et joue les étapes de son ouverture, leurs dés posés par `poser`. */
function ouvrirLeCombat(poser?: PoseDe): void {
  banc.getState().lancerLeCombat('enc-mutants');
  draineEtapes(banc.getState, 40, poser);
}

function setupModerateCombat(): void {
  banc.setState({ party: [moderateCaster()] });
  banc.getState().lancerLaScene(testScene());
}

describe('#491 — Vents Tourbillonnants, câblage state', () => {
  it("option OFF (défaut) : aucun tirage, `battle.windsOfMagic` absent", () => {
    setupCombat();
    seedBattleRng(1);
    ouvrirLeCombat();
    expect(banc.getState().battle!.windsOfMagic).toBeUndefined();
  });

  it('le Test de Perception des Vents joue son issue : réussi, il reconnaît la Motivation du héros, à l’ouverture comme au Round (LDB 46 l.182-192 ; LDB 17 l.81)', () => {
    const reperes: PoseDe = (e) => (e.kind === 'ventsReperes' ? 1 : undefined);
    const determination = (): number | undefined => banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!.resolve;
    reglerLaPartie('vents-tourbillonnants', 'round');
    banc.setState({ party: [Object.assign(wizardWithSecondeVue(), { motivation: 'curieux', resilience: 3, resolve: 0 })] });
    banc.getState().lancerLaScene(testScene());
    seedBattleRng(1);
    ouvrirLeCombat(reperes);
    expect(determination()).toBe(1);
    banc.getState().fenetreValider('debutDuRound');
    banc.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1, combatants: s.battle!.combatants.map((c) => ({ ...c, actesReconnus: undefined })) } }));
    advanceTurn(banc.getState, banc.setState);
    draineEtapes(banc.getState, 40, reperes);
    expect(determination()).toBe(2);
  });

  it('option `scene` : tirage 1d10 SEEDÉ à l’ouverture — même seed → même force', () => {
    reglerLaPartie('vents-tourbillonnants', 'scene');
    setupCombat();
    seedBattleRng(99);
    ouvrirLeCombat();
    const first = banc.getState().battle!.windsOfMagic;
    expect(first).toBeDefined();
    expect(first!.mod).toEqual(expect.any(Number));

    banc.setState({ battle: null });
    setupCombat();
    seedBattleRng(99);
    ouvrirLeCombat();
    const again = banc.getState().battle!.windsOfMagic;
    expect(again).toEqual(first); // déterminisme
  });

  it('Seconde vue : au moins un tirage RÉVÈLE la force (probabiliste, Perception massive → quasi-certain)', () => {
    reglerLaPartie('vents-tourbillonnants', 'scene');
    let revealed = false;
    for (let seed = 1; seed <= 40 && !revealed; seed++) {
      banc.setState({ battle: null });
      setupCombat();
      seedBattleRng(seed);
      ouvrirLeCombat();
      revealed = !!banc.getState().battle!.windsOfMagic?.connusDe.includes('groupe');
    }
    expect(revealed).toBe(true);
  });

  it('SANS le Talent Seconde vue : jamais révélé (aucun Test tenté)', () => {
    reglerLaPartie('vents-tourbillonnants', 'scene');
    const w = wizardWithSecondeVue();
    w.talents = w.talents.filter((t) => t.talentId !== 'seconde-vue');
    banc.setState({ party: [w] });
    banc.getState().lancerLaScene(testScene());
    for (let seed = 1; seed <= 10; seed++) {
      banc.setState({ battle: null });
      banc.setState({ party: [w] });
      banc.getState().lancerLaScene(testScene());
      seedBattleRng(seed);
      ouvrirLeCombat();
      expect(banc.getState().battle!.windsOfMagic?.connusDe).toEqual([]);
    }
  });

  /** Un cast RÉEL (RNG) peut déclencher une Incantation Imparfaite → contrecoup persistant sur le
   *  lanceur (`castPenaltyMod`) : deux jets sur le MÊME lanceur contamineraient la comparaison. Une
   *  configuration FRAÎCHE par branche isole strictement le seul delta testé (le mod des Vents). */
  function castTargetWith(mod: number): number {
    banc.setState({ battle: null });
    setupModerateCombat();
    seedBattleRng(1);
    ouvrirLeCombat();
    const battle = banc.getState().battle!;
    banc.setState({ battle: { ...battle, windsOfMagic: { roll: 5, mod, connusDe: [] } } });
    const w = battle.combatants.find((c) => c.camp === 'groupe')!;
    banc.setState({ ...incantationPosee({ casterId: w.id, targetId: w.id, spellId: 'arc-de-t-essla', missile: false, result: null }) });
    jeterLIncantation(banc.getState());
    return incantationEnCours(banc.getState())!.result!.target;
  }

  it("le mod reste appliqué au Test d'Incantation MÊME non révélé (on subit les Vents sans les avoir repérés)", () => {
    reglerLaPartie('vents-tourbillonnants', 'scene');
    expect(castTargetWith(-30)).toBe(castTargetWith(0) - 30);
  });

  /** Idem pour l'étape de Focalisation que `focaliserLeSort` ouvre au tour du lanceur. */
  function focusTargetWith(mod: number): number | undefined {
    banc.setState({ battle: null });
    setupModerateCombat();
    seedBattleRng(1);
    ouvrirLeCombat();
    banc.getState().fenetreValider('debutDuRound');
    const battle = banc.getState().battle!;
    const w = battle.combatants.find((c) => c.camp === 'groupe')!;
    w.spells = ['arc-de-t-essla'];
    banc.setState({ battle: { ...battle, turn: battle.order.indexOf(w.id), acted: false, windsOfMagic: { roll: 5, mod, connusDe: [] } } });
    banc.getState().focaliserLeSort(w.id, 'arc-de-t-essla');
    return banc.getState().pendingCascade?.participants.find((st) => st.kind === 'focalisation')?.target;
  }

  it("le mod s'applique aussi au Test de Focalisation (LDB 46 l.182-192)", () => {
    reglerLaPartie('vents-tourbillonnants', 'scene');
    expect(focusTargetWith(30)).toBe(focusTargetWith(0)! + 30);
  });

  it('grain `round` : re-tirage à la frontière de Round (le grain `scene` NE re-tire PAS)', () => {
    reglerLaPartie('vents-tourbillonnants', 'round');
    setupCombat();
    seedBattleRng(777);
    ouvrirLeCombat();
    banc.getState().fenetreValider('debutDuRound');
    // Sentinelle hors-table (1-10) : si le hook de Round tourne, elle disparaît forcément.
    banc.setState({ battle: { ...banc.getState().battle!, windsOfMagic: { roll: 999, mod: 0, connusDe: [] } } });
    seedBattleRng(4242);
    banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.length - 1 } });
    advanceTurn(banc.getState, banc.setState);
    draineEtapes(banc.getState, 40);
    expect(banc.getState().battle!.windsOfMagic!.roll).not.toBe(999);
  });

  it('grain `scene` (défaut du mode actif) : PAS de re-tirage à la frontière de Round', () => {
    reglerLaPartie('vents-tourbillonnants', 'scene');
    setupCombat();
    seedBattleRng(777);
    ouvrirLeCombat();
    banc.getState().fenetreValider('debutDuRound');
    banc.setState({ battle: { ...banc.getState().battle!, windsOfMagic: { roll: 999, mod: 0, connusDe: [] } } });
    seedBattleRng(4242);
    banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.length - 1 } });
    advanceTurn(banc.getState, banc.setState);
    expect(banc.getState().battle!.windsOfMagic!.roll).toBe(999);
  });
});
