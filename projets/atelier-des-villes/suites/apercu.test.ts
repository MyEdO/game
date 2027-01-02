// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import type { Habitant } from '../../../hotes/immersion/immersion';
import { ouvrirLaScene, proposerLesVues } from '../../../hotes/pions/immersion';
import { poserLaPageDeLImmersion } from '../../../hotes/pions/immersion.testkit';
import { preparerVilleDuCommun } from '../../../src/hote/partieDuCommun';
import { documentDeVille, M, maison } from '../../../src/scenes/fixtures/villeDEssai.testkit';

const page = poserLaPageDeLImmersion();

it('l’aperçu montre à sa place l’habitant du dépôt malgré le relevé statique vide, sans ouvrir la visite', async () => {
  const vie = new AbortController();
  const racine = document.createElement('main');
  document.body.append(racine);
  Object.defineProperties(racine, { clientWidth: { value: 600 }, clientHeight: { value: 600 } });
  const cible = maison('a', [18, 18, 26, 26]);
  const ville = preparerVilleDuCommun(documentDeVille([cible]));
  const repere = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: M };
  const place = { id: 'forge', x: 30, z: 32, lacet: 0 };
  const habitants = [{ id: 'odo', nom: 'Odo', metier: 'Charron', modele: 'homme', repliques: ['Bonjour.'], vie: 'charron', quartier: 'bourg',
    logis: { place: 'forge' }, emploi: { ou: [{ place: 'forge' }] } }] as Habitant[];
  page.servir({
    'ville/adresses.json': '[]', 'ville/panoramas.json': '[]', 'ville/releve/habitants.json': '[]',
    'ville/releve/climat.json': '{"jour":68,"minute":720,"cycleSecondes":360,"temps":"sec"}',
    'ville/releve/habitants/index.json': '{"modeles":[{"id":"homme","fichier":"homme.glb","hauteur":1.8,"distanceParCycle":1}]}',
    'ville/releve/habitants/homme.glb': JSON.stringify({
      asset: { version: '2.0' }, scene: 0, scenes: [{ name: 'habitant', nodes: [0, 1] }], nodes: [{ name: 'thigh_L' }, { name: 'head' }],
      animations: ['marche', 'repos'].map((name) => ({ name, channels: [], samplers: [] })),
    }),
  });
  try {
    const scene = await ouvrirLaScene(racine, { scenario: 'essai', ville: 'ville', releve: true, vue: '' },
      'aucune', false, vie.signal, true, { ville, repere, cible, emprises: [cible], batiments: [], population: { habitants, places: [place] } });
    const { immersion, vues, ciel } = scene;
    expect(vues[0].nom).toBe('Survol');
    const liens = document.createElement('nav');
    proposerLesVues(liens, scene, vie.signal);
    expect(liens.querySelector('[data-horloge]')?.textContent).toContain('12:00');
    const temps = liens.querySelector('select')!;
    expect(ciel!.climat().fx.temps?.precip).toBeUndefined();
    temps.value = 'pluie';
    temps.dispatchEvent(new Event('change'));
    expect(ciel!.climat().fx.temps?.precip).toBeDefined();
    expect(racine.querySelector('.rue-de-la-ville, select')).toBeNull();
    let instant = 0;
    await vi.waitFor(() => {
      page.image(instant += 100);
      expect(immersion.scene.getObjectByName('habitant')?.position).toMatchObject({ x: place.x, z: place.z });
    });
  } finally { vie.abort(); }
  expect(racine.querySelector('canvas')).toBeNull();
});
