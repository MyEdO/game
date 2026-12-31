import { idsDeTest } from '../../../src/noyau/moteur.testkit';
import { expect, it } from 'vitest';
import { roleAmbiantSchema } from '../../../src/data/schemas/grammaire/valeurs/enums';
import { sceneEntitySchema } from '../../../src/data/schemas/defs-scenes/scene';
import { listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { testScenarios } from '../../../src/scenes/test-scenarios';
import type { Scene } from '../../../src/noyau/monde/scene';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuBanc } from '../../../src/noyau/banc.testkit';

const CAT = catalogueDuBanc();

it('les ambiances de toutes les scènes livrées appartiennent aux rôles ambiants', () => {
  const cles = new Set<string>(roleAmbiantSchema.options);
  const scenes = [
    ...listerProjetsLivres().flatMap((rel) => (lireProjetLivre(rel) as { scenes: Scene[] }).scenes),
    ...testScenarios.flatMap((scenario) => {
      const construit = scenario.construire(idsDeTest, CAT);
      return [construit.scene, ...(construit.extraScenes ?? [])];
    }),
  ];
  const inconnues = scenes.flatMap((s) => s.entities.flatMap((e) =>
    e.anim !== undefined && !cles.has(e.anim) ? [`${s.id}.${e.id}: ${e.anim}`] : []));
  expect(inconnues).toEqual([]);
});

it('le schéma admet chaque rôle ambiant et refuse une animation étrangère', () => {
  const entite = { id: 'fixture', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 } };
  for (const anim of roleAmbiantSchema.options) expect(parserSousCatalogue(sceneEntitySchema, { ...entite, anim }, CAT).success).toBe(true);
  expect(parserSousCatalogue(sceneEntitySchema, { ...entite, anim: 'animation-etrangere' }, CAT).success).toBe(false);
});
