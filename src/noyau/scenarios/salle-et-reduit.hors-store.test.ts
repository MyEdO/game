import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, expect, it } from 'vitest';
import { sceneMetresPerTile } from '../../geometry/grid';
import { ouvrirLeBanc } from '../banc.testkit';
import { scenario } from '../../scenes/test-scenarios/salle-et-reduit';
import { mountMovement } from '../mount';
import { distanceDeCombat } from '../monde/lineOfSight';

describe('« La salle et le réduit » : le combat s’engage sans détour (anti-grind)', () => {
  it('à l’ouverture du combat, chaque héros atteint au contact un gobelin d’un seul Mouvement, en ligne droite dans la salle', () => {
    const banc = ouvrirLeBanc();
    const { party, scene } = scenario.construire(idsDeTest, banc.getState().catalogue);
    banc.setState({ party });
    banc.getState().lancerLaScene(scene);
    banc.getState().lancerLeCombat('enc-salle');
    banc.abandonner();
    const b = banc.getState().battle!;
    const heros = b.combatants.filter((c) => c.camp === 'groupe');
    const gobelins = b.combatants.filter((c) => c.camp === 'ennemis');
    expect([heros.length, gobelins.length]).toEqual([2, 2]);
    for (const h of heros) {
      const auPlusPres = Math.min(...gobelins.map((g) => distanceDeCombat(banc.getState().scene, h, g)));
      expect(auPlusPres - 1).toBeLessThanOrEqual(mountMovement(b, h, sceneMetresPerTile(banc.getState().scene)));
      expect(gobelins.some((g) => g.pos!.y === h.pos!.y)).toBe(true);
    }
  });
});
