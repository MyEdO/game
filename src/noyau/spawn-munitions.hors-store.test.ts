import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { testScenarios } from '../scenes/test-scenarios';
import { ficheDEntite } from './monde/sceneNpc';
import { memoByRef } from './monde/sceneMemo';
import { consumeAmmo } from '../engine/items/inventaire';
import type { Scene, SceneEntity } from './monde/scene';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { sourceDeLaGraine } from './rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));

// #2097 — `consumeAmmo` écrit le stock `poste.ammo` hydraté au spawn (`hydratePoste`).
const geler = memoByRef((s: Scene) => s);
/** Hors campagne : aucun narratif chargé. */
const presetPnjById = presetDuNarratif(null);

function coqueArmee(): { scene: Scene; ent: SceneEntity } {
  const scene = testScenarios.find((s) => s.id === 'combat-naval')!.construire(idsDeTest, cat).scene;
  const ent = scene.entities.find((e) => e.kind === 'personnage' && e.postes?.some((p) => p.munitions))!;
  expect(ent, 'combat-naval : une entité porte un poste armé de munitions').toBeDefined();
  return { scene, ent };
}

describe('munition tirée d’un poste né de la scène (#2097)', () => {
  it('la scène garde son stock', () => {
    const { ent } = coqueArmee();
    const [munition, avant] = Object.entries(ent.postes![0].munitions!)[0];
    const c = ficheDEntite(ent, presetPnjById, sourceDeLaGraine);
    c.mannedPoste = c.postes![0];
    consumeAmmo(c, c.postes![0].ammo![0], [], { libelle: fixtureText('Pièce') }, cat);
    expect(c.postes![0].ammo![0].qty).toBe(avant! - 1);
    expect(Object.entries(ent.postes![0].munitions!)).toContainEqual([munition, avant]);
  });

  it('une scène mémorisée (gelée) ne fait pas lever le tir', () => {
    const { scene, ent } = coqueArmee();
    geler(scene);
    expect(Object.isFrozen(ent.postes![0].munitions)).toBe(true);
    const c = ficheDEntite(ent, presetPnjById, sourceDeLaGraine);
    c.mannedPoste = c.postes![0];
    expect(() => consumeAmmo(c, c.postes![0].ammo![0], [], { libelle: fixtureText('Pièce') }, cat)).not.toThrow();
  });
});
