/**
 * #4106 : la Frénésie vise l'ennemi le plus proche dans la Ligne de Vue (LDB 21 l.33) ; un ennemi sous le pont, que le
 * plancher cache au frénétique posé dessus, n'y est pas. Scène chargée par le jeu, combattants posés par `placeCombatant`.
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from '../banc.testkit';
import { ouvrirLeDuel } from '../combatDeTest.testkit';
import { testScenarios } from '../../scenes/test-scenarios';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { voileDuLieu } from '../meteoDuLieu';
import { cibleImposee } from '../refusDuTour';
import { distanceDeCombat } from './lineOfSight';
import { placeCombatant } from './spawn';

describe('Frénésie sur le pont d’embuscade-fluviale (#4106)', () => {
  it('le frénétique sur le pont vise l’ennemi qu’il voit sur le pont, pas le plus proche caché sous le pont', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    const contenu = testScenarios.find((s) => s.id === 'embuscade-fluviale')!.construire(idsDeTest, banc.getState().catalogue);
    const { H, E, T, poser } = ouvrirLeDuel(banc, contenu, 'enc-fluvial', 'ennemis');
    const scene = banc.getState().scene!;
    poser(H, { x: 5, y: 11, z: 1 });
    placeCombatant(E, scene, { x: 4, y: 11, z: 0 });
    placeCombatant(T!, scene, { x: 5, y: 9, z: 1 });
    (H.psychState ??= []).push({ type: 'frenesie' });
    expect(distanceDeCombat(scene, H, E)).toBeLessThan(distanceDeCombat(scene, H, T!));
    expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), H), H, banc.getState().catalogue)?.id).toBe(T!.id);
  });
});
