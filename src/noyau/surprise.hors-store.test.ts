import { elanFixe } from '../engine/elan.testkit';
import { afterEach, describe, it, beforeEach, expect, vi } from 'vitest';
import { applySurprise } from './combat/protection';
import { computeMoveReach } from './combat/deplacement';
import { chooseEnemyAction } from './monde/ai';
import { effectiveMovement } from '../engine/encumbrance';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { stepOpposedFreeze } from './jetDeLEtape';
import { hasCondition } from '../engine/conditions';

import { ouvrirLeBanc, type Banc, catalogueDuJeu5e } from './banc.testkit';
import type { Combatant } from '../engine/types';
import { setCadence } from '../engine/cadence';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

const scene = () => emptyScene('s', 10, 10);
const C = (over: Partial<Combatant>): Combatant =>
  combattantDeTest({ id: 'x', camp: 'groupe', label: 'X', conditions: [], skills: [], characteristics: {}, wounds: blessuresDeBase(10), items: [], movement: 4, advantage: elanFixe(0), ...over });

describe('Surprise — établissement & comportement (LDB 13 l.52-81 / LDB 16 l.130-136)', () => {
  it('applySurprise : le camp embusqué qui perd le Test opposé Perception vs Discrétion → Surpris', () => {
    setCadence('rapide'); // héros auto-résolu inline (pas de cascade différée à piloter)
    seedBattleRng(1);
    const LOW = { 'capacite-de-combat': 5, 'capacite-de-tir': 5, force: 5, endurance: 5, initiative: 5, agilite: 5, dexterite: 5, intelligence: 5, 'force-mentale': 5, sociabilite: 5 } as never;
    const HIGH = { 'capacite-de-combat': 90, 'capacite-de-tir': 90, force: 90, endurance: 90, initiative: 90, agilite: 90, dexterite: 90, intelligence: 90, 'force-mentale': 90, sociabilite: 90 } as never;
    const hero = C({ id: 'h', camp: 'groupe', characteristics: LOW }); // Perception faible
    const enemy = C({ id: 'e', camp: 'ennemis', characteristics: HIGH }); // Discrétion forte (embusqueur)
    banc.setState({ battle: { combatants: [hero, enemy], order: ['h', 'e'], turn: -1, round: 1, log: [], over: null } as never, pendingLogQueue: [] });
    applySurprise(banc.getState, banc.setState, 'groupe'); // les héros sont pris en embuscade
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    const e = banc.getState().battle!.combatants.find((c) => c.id === 'e')!;
    expect(hasCondition(h, 'surpris')).toBe(true);
    expect(hasCondition(e, 'surpris')).toBe(false);
  });

  it('effectiveMovement = 0 quand Surpris (LDB 16 l.135)', () => {
    const c = C({ characteristics: { force: 30, endurance: 30 } as never, conditions: [{ id: 'surpris', value: 1 }] });
    expect(effectiveMovement(c)).toBe(0);
  });

  it('IA : un ennemi Surpris passe la main (ni Mouvement ni Action)', () => {
    const e = C({ id: 'e', camp: 'ennemis', conditions: [{ id: 'surpris', value: 1 }], pos: { x: 5, y: 5 }, weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] }] as never });
    const h = C({ id: 'h', camp: 'groupe', pos: { x: 6, y: 5 } });
    expect(chooseEnemyAction({ enemy: e, heroes: [h], scene: scene(), env: { blocked: new Set() }, movement: 4 } as never).kind).toBe('fin');
  });

  // Surpris (LDB 16 l.135) : ni Mouvement ni Action ce tour. La Détermination reste ouverte, et le
  // RAW le dit pour CET État en propre (LDB 13 l.71). Elle se mesure sur son chemin RÉEL — le
  // dispatcher DIRECT ; elle n'arme aucun mode (`battle.action`, #1411 P0-B lot 3), c'est
  // la pastille de l'État qui porte le retrait.
  it('un héros Surpris ne peut QUE puiser dans sa Détermination — et elle retire l’État (LDB 13 l.71)', () => {
    const hero = C({ id: 'h', camp: 'groupe', conditions: [{ id: 'surpris', value: 1 }], pos: { x: 5, y: 5 }, weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] }] as never, resolve: 1 });
    banc.setState({ battle: { combatants: [hero], order: ['h'], turn: 0, action: null, movementUsed: 0, acted: false, reachable: new Map(), over: false, round: 1, log: [] } as never, scene: scene() });
    expect(computeMoveReach(banc.getState).size).toBe(0); // Mouvement bloqué (effectiveMovement = 0)
    banc.getState().armerLeMode('incantation');
    expect(banc.getState().battle!.action).toBeNull(); // Action bloquée
    banc.getState().depenserLaDetermination(hero.id, 'retirerUnEtat', 'surpris'); // dépense DIRECTE, jamais un mode armé
    expect(hasCondition(banc.getState().battle!.combatants[0], 'surpris')).toBe(false);
    expect(banc.getState().battle!.combatants[0].resolve).toBe(0);
  });

  it('trois guetteurs tenus : une seule Discrétion, figée pour toute la bande, et une issue par guetteur (LDB 13 l.67)', () => {
    const PERCEPTION = { initiative: 40, agilite: 40 } as never;
    const guetteurs = ['h1', 'h2', 'h3'].map((id) => C({ id, characteristics: PERCEPTION }));
    const embusqueurs = [C({ id: 'e1', camp: 'ennemis', characteristics: PERCEPTION }), C({ id: 'e2', camp: 'ennemis', characteristics: PERCEPTION })];
    banc.setState({
      battle: { combatants: [...guetteurs, ...embusqueurs], order: ['h1', 'h2', 'h3', 'e1', 'e2'], turn: -1, round: 1, log: [], over: null } as never,
      pendingLogQueue: [], pendingCascade: null,
    });
    imposerLesD100(35, 99, 99, 99);
    applySurprise(banc.getState, banc.setState, 'groupe');
    const etapes = banc.getState().pendingCascade!.participants;
    expect(etapes.map((e) => e.kind)).toEqual(['testDeclencheEnBande']);
    expect(etapes[0].participants!.map((r) => [r.id, r.result])).toEqual([['h1', null], ['h2', null], ['h3', null]]);
    expect(stepOpposedFreeze(etapes[0])?.aT.roll).toBe(35);
    vi.restoreAllMocks();
    const des: Record<string, number> = { h1: 5, h2: 95, h3: 96 };
    draineCascade(banc.getState, 10, (_, rangee) => (rangee ? des[rangee.id] : undefined));
    expect(banc.getState().battle!.combatants.filter((c) => hasCondition(c, 'surpris')).map((c) => c.id)).toEqual(['h2', 'h3']);
  });

  /** Le guetteur au Talent `talentId`, dont la Perception échoue : ses d100 suivants, puis est-il Surpris ? */
  const prisEnEmbuscade = (talentId: string, ...des: number[]): boolean => {
    setCadence('rapide');
    const MOYEN = { initiative: 40, agilite: 40 } as never;
    const guetteur = C({ id: 'h', characteristics: MOYEN, talents: [{ id: talentId, times: 1 }] });
    const embusqueur = C({ id: 'e', camp: 'ennemis', characteristics: MOYEN });
    banc.setState({ battle: { combatants: [guetteur, embusqueur], order: ['h', 'e'], turn: -1, round: 1, log: [], over: null } as never, pendingLogQueue: [], pendingCascade: null });
    imposerLesD100(35, 99, ...des, 99, 99, 99);
    applySurprise(banc.getState, banc.setState, 'groupe');
    vi.restoreAllMocks();
    return hasCondition(banc.getState().battle!.combatants.find((c) => c.id === 'h')!, 'surpris');
  };

  // LDB 10 l.471 ; LDB 11 l.17, l.168
  it.each([
    ['vigilance', [1], [99]],
    ['sixieme-sens', [1], [99]],
    ['flairer-les-ennuis', [99, 1], [1, 99]], // opposé : l'embusqueur jette d'abord
  ])('%s : un Test de plus épargne la Surprise, et son échec la laisse', (talentId, reussi, manque) => {
    expect([prisEnEmbuscade(talentId, ...reussi), prisEnEmbuscade(talentId, ...manque)]).toEqual([false, true]);
  });

  it('un Talent sans recours contre la Surprise n’ouvre aucun Test de plus', () => {
    expect(prisEnEmbuscade('robuste', 1)).toBe(true);
  });

  // CRB 021 l.133, l.444
  it('en 5e, Vigilance réussit d’office le Test accordé, et Flairer les ennuis n’en donne plus', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    expect([prisEnEmbuscade('vigilance', 99), prisEnEmbuscade('flairer-les-ennuis', 99, 1)]).toEqual([false, true]);
  });
});
