import { type Mesh, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { expect, it, vi } from 'vitest';
import { renduDePapier } from './carte.testkit';
import { tracerLesCellules } from './cellules';
import { survoler } from './immersion/regard';
import type { Immersion } from './immersion/vivante';
import { OCCULTATION, suivreLesOccultations } from './occultation';

/** Une cellule à cinquante mètres devant l'œil, dont `parait` dit ce que voit la carte ; `image` en joue une. */
function rue() {
  const etat = { parait: true, prete: true };
  const lire = vi.fn((_: unknown, quoi: string) => (quoi === 'QUERY_RESULT' ? etat.parait : etat.prete));
  const { rendu } = renduDePapier({ getQueryParameter: lire });
  let questions = 0;
  (rendu as { renderBufferDirect: unknown }).renderBufferDirect = () => { questions++; };
  const scene = new Scene(), camera = new PerspectiveCamera(60, 1, 0.1, 1000), cellules = tracerLesCellules(), cellule = cellules.de(0, -50, 2);
  cellule.boite.setFromCenterAndSize(new Vector3(0, 0, -50), new Vector3(4, 4, 4));
  cellules.occuper(cellule);
  const suivi = suivreLesOccultations(rendu, scene, camera, cellules), [sonde] = scene.children as Mesh[];
  const imageDe = (vue: PerspectiveCamera) => {
    questions = 0;
    vue.updateMatrixWorld();
    (scene.onBeforeRender as (...a: unknown[]) => void)(rendu as WebGLRenderer, scene, vue);
    (sonde.onAfterRender as (...a: unknown[]) => void)(rendu, scene, vue);
    return [cellule.cachee, questions];
  };
  return { etat, camera, cellule, suivi, scene, lire, imageDe, image: () => imageDe(camera) };
}

it('cache la cellule dont rien ne paraît, la redemande au bout de quelques images, et la remontre dès qu’elle reparaît', () => {
  const { etat, image } = rue();
  etat.parait = false;
  expect(Array.from({ length: 7 }, image)).toEqual([[false, 1], [true, 0], [true, 0], [true, 0], [true, 0], [true, 1], [true, 0]]);
  etat.parait = true;
  expect(Array.from({ length: 5 }, () => image()[0])).toEqual([true, true, true, true, false]);
});

it('garde ce qu’elle sait tant que la carte n’a pas répondu', () => {
  const { etat, image } = rue();
  Object.assign(etat, { parait: false, prete: false });
  expect([image(), image()]).toEqual([[false, 1], [false, 0]]);
});

it('montre une cellule où l’œil est, ou qu’il n’a plus devant lui', () => {
  const { etat, camera, image } = rue();
  etat.parait = false;
  image();
  expect(image()).toEqual([true, 0]);
  camera.rotation.y = Math.PI;
  expect(image()).toEqual([false, 0]);
  camera.rotation.y = 0;
  camera.position.z = -50;
  expect(image()).toEqual([false, 0]);
});

it('mesure les petits pas depuis la question qui a masqué la cellule', () => {
  const { etat, camera, image } = rue();
  etat.parait = false;
  camera.position.x = 1;
  image();
  const pas = OCCULTATION.marge.m * 0.4;
  camera.position.x += pas;
  expect(image()).toEqual([true, 0]);
  camera.position.x += pas;
  expect(image()).toEqual([true, 0]);
  camera.position.x += pas;
  expect(image()).toEqual([false, 1]);
});

it('écarte la réponse négative retardée avant de la lire si l’œil a quitté la marge', () => {
  const { etat, camera, image, lire } = rue();
  Object.assign(etat, { parait: false, prete: false });
  image();
  camera.position.y = OCCULTATION.marge.m / 2;
  expect(image()).toEqual([false, 0]);
  lire.mockClear();
  etat.prete = true;
  camera.position.y = OCCULTATION.marge.m * 1.2;
  expect(image()).toEqual([false, 1]);
  expect(lire).not.toHaveBeenCalled();
});

it('garde l’origine du masque pendant son renouvellement', () => {
  const { etat, camera, image } = rue();
  etat.parait = false;
  image();
  camera.position.z = OCCULTATION.marge.m * 0.7;
  expect(Array.from({ length: 5 }, image)[4]).toEqual([true, 1]);
  etat.prete = false;
  camera.position.z = OCCULTATION.marge.m * 1.2;
  expect(image()).toEqual([false, 1]);
});

it('conserve une réponse positive en marche et la redemande après un saut', () => {
  const { camera, image } = rue();
  image();
  expect(image()).toEqual([false, 0]);
  camera.position.x = OCCULTATION.sautM - 1;
  expect(image()).toEqual([false, 0]);
  camera.position.x = 2 * OCCULTATION.sautM;
  expect(image()).toEqual([false, 1]);
});

it('en quittant le survol, remontre la cellule même sous la marge de marche', () => {
  const { etat, camera, suivi, image } = rue();
  etat.parait = false;
  image();
  expect(image()).toEqual([true, 0]);
  const { rotation, fov, near } = camera;
  const position = new Vector3(OCCULTATION.marge.m / 2, 0, 0);
  survoler({
    camera, occultations: suivi, indications: {}, rendu: { shadowMap: {} },
    survol: { pilote: { demonter() {} }, position, rotation: rotation.clone(), fov, near },
  } as unknown as Immersion, null);
  expect(image()).toEqual([false, 1]);
});

it('à la relève du dehors, seul l’œil suivi oublie le masque et sa question en attente avant toute lecture', () => {
  const { etat, suivi, lire, imageDe, image } = rue();
  etat.parait = false;
  expect(Array.from({ length: 6 }, image)[5]).toEqual([true, 1]);
  lire.mockClear();
  suivi.perimer();
  expect(imageDe(new PerspectiveCamera())).toEqual([true, 0]);
  expect(image()).toEqual([false, 1]);
  expect(lire).not.toHaveBeenCalled();
  expect(image()).toEqual([true, 0]);
});

it('démontée, ne cache plus rien', () => {
  const { etat, cellule, suivi, scene, image } = rue();
  etat.parait = false;
  image();
  image();
  suivi.demonter();
  expect([cellule.cachee, scene.children.length]).toEqual([false, 0]);
});
