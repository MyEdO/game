import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runFlow } from './combatEffects';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Test de SCÈNE (dialogue/exploration) : au lieu de désigner AUTOMATIQUEMENT le meilleur du groupe,
 *  on porte la liste des candidats et le JOUEUR choisit qui lance (réglage `test.testeur`) avant le jet. */
describe('Test de scène — choix du lanceur dans le groupe', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingTest: null }); });

  const mk = (id: string, name: string, dex: number) => (blessuresSurLeProfil({
    id, name, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: dex, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  }) as unknown as Combatant);

  it('candidats = tout le groupe ; défaut = le meilleur ; réglage test.testeur re-cible le Test', () => {
    banc.setState({ party: [mk('h1', 'Alric', 55), mk('h2', 'Bri', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    expect(pt.candidates?.map((c) => c.id)).toEqual(['h1', 'h2']); // tout le groupe vivant
    expect(pt.actorId).toBe('h1'); // défaut = le meilleur (Dex 55)
    // SOUTIEN (LDB 12) : l'AUTRE membre assiste (+10, plafond Bonus de Carac 5) → 55 + 10.
    expect(pt.skillValue).toBe(65);
    // Le joueur DÉSIGNE Bri (Dex 35) → valeur + cible re-ciblées (Soutien d'Alric : +10) sans recalcul.
    banc.getState().jetRegler('test', 'testeur', 'h2');
    const pt2 = banc.getState().pendingTest!;
    expect(pt2.actorId).toBe('h2');
    expect(pt2.skillValue).toBe(45); // 35 + 10 (Soutien)
    expect(pt2.target).toBe(45); // Intermédiaire (+0)
  });

  it('un seul héros vivant → pas de choix (candidates absent)', () => {
    banc.setState({ party: [mk('h1', 'Solo', 40)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(banc.getState().pendingTest!.candidates).toBeUndefined();
    expect(banc.getState().pendingTest!.actorId).toBe('h1');
  });

  it('réglage test.testeur refusé APRÈS le jet (le lanceur est figé)', () => {
    banc.setState({ party: [mk('h1', 'Alric', 55), mk('h2', 'Bri', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    banc.getState().jetLancer('test');
    banc.getState().jetRegler('test', 'testeur', 'h2'); // après le jet → no-op
    expect(banc.getState().pendingTest!.actorId).toBe('h1');
  });
});
