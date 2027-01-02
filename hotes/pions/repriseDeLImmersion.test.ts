// @vitest-environment jsdom
/** Un appareil qui reprend sa carte graphique : l'immersion se remonte seule, l'œil où il était, et renonce sur celui qui ne peut
 *  pas la porter. MyEdO/game#7374 */
import { expect, it, vi } from 'vitest';
import { preparerVilleDuCommun } from '../../src/hote/partieDuCommun';
import { documentDeVille, M, maison } from '../../src/scenes/fixtures/villeDEssai.testkit';
import { ouvrirLaScene } from './immersion';
import { poserLaPageDeLImmersion } from './immersion.testkit';

const page = poserLaPageDeLImmersion();

it('la ville se redessine d’elle-même où l’œil était, puis renonce si la carte manque encore aussitôt', async () => {
  const vie = new AbortController(), racine = document.createElement('main'), cible = maison('a', [18, 18, 26, 26]);
  document.body.append(racine);
  Object.defineProperties(racine, { clientWidth: { value: 600 }, clientHeight: { value: 600 } });
  page.servir({ 'ville/releve/climat.json': '{"jour":68,"minute":720,"cycleSecondes":360,"temps":"sec"}' });
  const { immersion } = await ouvrirLaScene(racine, { scenario: 'essai', ville: 'ville', releve: true, vue: '' }, 'aucune', false, vie.signal, true, {
    ville: preparerVilleDuCommun(documentDeVille([cible])), repere: { origineDuReleve: { x: 0, z: 0 }, metresPerTile: M }, cible, emprises: [cible], batiments: [],
  });
  const vu = () => [immersion.camera.position.x, immersion.camera.position.z, immersion.camera.rotation.x, immersion.camera.rotation.y].map((v) => +v.toFixed(6));
  const couper = () => { racine.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost')); };
  const dit = () => racine.querySelector('[role="status"], [role="alert"]');
  immersion.poserAdresse({ x: 34, z: 36, lacet: 40, tangage: 5 });
  const avant = vu(), ici = immersion.place(), toile = immersion.rendu.domElement;
  couper();
  expect(dit()?.textContent).toMatch(/se redessine/);
  await vi.waitFor(() => { expect(dit()).toBeNull(); }, { timeout: 30_000 });
  expect(immersion.place()).toEqual(ici);
  expect([immersion.rendu.domElement === toile, racine.querySelectorAll('canvas').length, vu()]).toEqual([false, 1, avant]);
  couper();
  await vi.waitFor(() => { expect(dit()?.getAttribute('role')).toBe('alert'); });
  expect(racine.querySelector('canvas')).toBeNull();
  vie.abort();
}, 60_000);
