// @vitest-environment jsdom
/** Les appels de la rue. MyEdO/game#7262 */
import { PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { entendreLesAppels } from './appels';

it('fait entendre une voix à la fois, chacune son tour, de loin et devant soi', () => {
  const racine = document.createElement('div'), camera = new PerspectiveCamera(75, 1), rue = entendreLesAppels(racine, camera);
  camera.updateMatrixWorld();
  const crieur = (id: string, z: number, x = 0) => ({ id, appel: `« ${id} ! »`, tete: new Vector3(x, 0, z), distance: Math.hypot(x, z) });
  const lis = crieur('Lis', -6), rubans = crieur('Rubans', -10);
  const bulle = racine.querySelector('p')!, entendu = () => (bulle.hidden ? null : bulle.textContent);
  const passer = (secondes: number, ...crieurs: Parameters<typeof rue.avancer>[1]) => { for (let s = 0; s < secondes; s += 0.5) rue.avancer(0.5, crieurs); };
  passer(1, crieur('Près', -2), crieur('Loin', -30), crieur('Derrière', 6));
  expect(entendu()).toBeNull();
  passer(1, rubans, lis);
  expect([entendu(), bulle.style.left], 'le plus proche').toEqual(['« Lis ! »', '50%']);
  passer(5, rubans, lis);
  expect(entendu(), 'le silence').toBeNull();
  passer(6, rubans, lis);
  expect(entendu(), 'à l’autre').toBe('« Rubans ! »');
  rue.avancer(0.1, [lis]);
  expect(entendu(), 'il s’est tourné').toBeNull();
  passer(7, lis);
  expect(entendu()).toBe('« Lis ! »');
  rue.demonter();
  expect(racine.childElementCount).toBe(0);
});
