/**
 * Détermination (LDB 17 l.59) dépensée sur un Test de scène grevé d'un malus psychologique SOCIAL
 * (Animosité/Préjugé envers l'interlocuteur, LDB 21) : la dépense pose l'IMMUNITÉ à la Psychologie
 * (source unique `spendResolveForPsychImmunity`) et, sur le Test EN COURS, le malus tombe.
 *
 * Elle passe par le verbe général `depenserLaDetermination(testeur, 'immuniserALaPsychologie')`, le même qu'à la
 * barre et sur la rangée d'une bande de Psychologie (#3612 L5) : son refus est `refusDImmunite`, sa répercussion sur
 * le Test `jetImmunise` (`determinationDuJet.ts`), sa possession le siège qui influence le testeur.
 */
import { modificateursSociauxPsy } from '../engine/skills';
import { socialPsychLabel } from '../engine/skills.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { isPsychImmune, sourceInterlocuteur } from '../engine/psychology';
import { ciblePsy } from '../engine/psych/ciblage';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { LIGNE_D_ANIMOSITE, cascadeDuTest, idDuTest, testOuvert, type TestEcrit } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const mk = (id: string, resolve: number): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 45 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], weapons: [], resolve,
  }) as unknown as Combatant);

/** Un Test social ouvert, une Animosité dans sa ligne, avec l'`issue` de son dé s'il est jeté. */
const ouvert = (issue: Partial<TestEcrit> = {}) => cascadeDuTest({ actorId: 'h1', sujet: { skill: { id: 'charme' } }, base: 45, mods: [LIGNE_D_ANIMOSITE], target: 25, ...issue });

/** Le même héros, porteur d'une Animosité CIBLÉE (LDB 21) — c'est ce trait qui produit le −20 des
 *  Tests sociaux envers ce groupe, calculé par `socialPsychMod` (siège unique). */
const avecAnimosite = (resolve: number): Combatant =>
  ({ ...mk('h1', resolve), psychTraits: [{ type: 'animosite', cible: ciblePsy.groupe('elfe') }] } as unknown as Combatant);

describe('Test de scène — Détermination contre un malus psy social (LDB 17 l.59)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null }); });

  it('dépense 1 Détermination et RETIRE le malus de la valeur ET de la cible', () => {
    banc.setState({ party: [mk('h1', 2)], pendingCascade: ouvert() });
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    const pt = testOuvert(banc.getState())!;
    expect(pt.skillValue).toBe(45);
    expect(pt.target).toBe(45);
    expect(pt.mods).toBeUndefined();
    expect(banc.getState().party[0].resolve).toBe(1);
  });

  /** RAW LDB 17 l.59 : « Demeurer immunisé à *Psychologie* jusqu'à la fin du prochain Round. » La
   *  durée est portée par un `ActiveEffect` de 2 Rounds (même mécanique que la Détermination de combat,
   *  `spendResolveForPsychImmunity`) ; l'immunité se lit par `isPsychImmune`, jamais par-nom. */
  it('pose l’IMMUNITÉ à la Psychologie (pas seulement la levée du malus du Test courant)', () => {
    banc.setState({ party: [mk('h1', 2)], pendingCascade: ouvert() });
    expect(isPsychImmune(banc.getState().party[0]), 'précondition : pas immunisé avant la dépense').toBe(false);
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    const hero = banc.getState().party[0];
    expect(isPsychImmune(hero), 'immunisé à la Psychologie après la dépense').toBe(true);
    const eff = (hero.activeEffects ?? []).find((e) => e.psychImmune);
    expect(eff?.duration, 'durée portée en Rounds (fin du prochain Round)').toEqual({ scale: 'rounds', left: 2 });
  });

  /**
   * RAW LDB 17 l.59 : l'immunité vaut « jusqu'à la fin du prochain Round » — donc pour TOUS les Tests
   * de sa fenêtre, pas seulement celui qu'on avait sous les yeux. Le malus social se calcule au SIÈGE
   * UNIQUE `socialPsychMod` (`engine/skills`, consommé par `openSkillTest` pour poser sa ligne) :
   * c'est LÀ que l'immunité se lit, sinon le Test SUIVANT re-facturerait un point de Détermination.
   */
  it('le Test social SUIVANT de la fenêtre n’a plus le malus — sans nouvelle dépense', () => {
    banc.setState({ party: [avecAnimosite(2)], pendingCascade: ouvert() });
    expect(modificateursSociauxPsy(banc.getState().party[0], sourceInterlocuteur(['elfe']), catalogueDuProcessus()).mods.reduce((n, l) => n + l.value, 0), 'précondition : Animosité −20 envers Elfe').toBe(-20);
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    const hero = banc.getState().party[0];
    expect(modificateursSociauxPsy(hero, sourceInterlocuteur(['elfe']), catalogueDuProcessus()).mods.reduce((n, l) => n + l.value, 0), 'Test SUIVANT ouvert dans la fenêtre : plus de malus').toBe(0);
    expect(socialPsychLabel(hero, sourceInterlocuteur(['elfe'])), 'et plus d’étiquette de malus à afficher').toBeUndefined();
    expect(hero.resolve, 'un seul point dépensé pour toute la fenêtre').toBe(1);
  });

  it('sans point de Détermination : aucun effet (ni sur le Test, ni sur la réserve)', () => {
    banc.setState({ party: [mk('h1', 0)], pendingCascade: ouvert() });
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    const pt = testOuvert(banc.getState())!;
    expect(pt.skillValue).toBe(25);
    expect(pt.mods).toEqual([LIGNE_D_ANIMOSITE]);
    expect(banc.getState().party[0].resolve).toBe(0);
    expect(isPsychImmune(banc.getState().party[0]), 'aucune immunité gratuite').toBe(false);
  });

  it('APRÈS le jet : refusé (le malus a déjà pesé sur le dé)', () => {
    banc.setState({ party: [mk('h1', 2)], pendingCascade: ouvert({ roll: 30, success: verdictFixe(false), sl: drFixe(-1) }) });
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    expect(testOuvert(banc.getState())!.skillValue).toBe(25);
    expect(banc.getState().party[0].resolve).toBe(2);
  });

  it('sans malus psy : rien à ignorer, la réserve n’est pas entamée', () => {
    banc.setState({ party: [mk('h1', 2)], pendingCascade: ouvert({ mods: undefined, target: 45 }) });
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    expect(banc.getState().party[0].resolve).toBe(2);
  });
  it('Test de groupe ouvert : la dépense ferme le réglage des participants, le Test garde sa ligne immunisée (#6561)', () => {
    const autre = { ...mk('h2', 0), characteristics: { ...mk('h2', 0).characteristics, sociabilite: 40 } } as Combatant;
    banc.setState({ party: [{ ...avecAnimosite(2), characteristics: { ...mk('h1', 2).characteristics, sociabilite: 70 } } as Combatant, autre] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'charme' }, vsGroups: ['elfe'], drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.actorId, 'h1 proposé : 70 − 20 l’emporte sur 40').toBe('h1');
    banc.getState().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    expect(candidatsDuTest(banc.getState())).toEqual([]);
    banc.getState().jetRegler('cascade', 'participants', ['h2'], idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'h1', skillValue: 70, target: 70, mods: undefined });
  });
});
