import { type Mesh, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { renduDePapier } from './carte.testkit';
import { tracerLesCellules } from './cellules';
import { OCCULTATION, suivreLesOccultations } from './occultation';

/** Une cellule à cinquante mètres devant l'œil, dont `parait` dit ce que voit la carte ; `image` en joue une. */
function rue() {
  const etat = { parait: true, prete: true }, { rendu } = renduDePapier({ getQueryParameter: (_: unknown, quoi: string) => (quoi === 'QUERY_RESULT' ? etat.parait : etat.prete) });
  let questions = 0;
  (rendu as { renderBufferDirect: unknown }).renderBufferDirect = () => { questions++; };
  const scene = new Scene(), camera = new PerspectiveCamera(60, 1, 0.1, 1000), cellules = tracerLesCellules(), cellule = cellules.de(0, -50, 2);
  cellule.boite.setFromCenterAndSize(new Vector3(0, 0, -50), new Vector3(4, 4, 4));
  cellules.occuper(cellule);
  const suivi = suivreLesOccultations(rendu, scene, camera, cellules), [sonde] = scene.children as Mesh[];
  const image = () => {
    questions = 0;
    camera.updateMatrixWorld();
    (scene.onBeforeRender as (...a: unknown[]) => void)(rendu as WebGLRenderer, scene, camera);
    (sonde.onAfterRender as (...a: unknown[]) => void)(rendu, scene, camera);
    return [cellule.cachee, questions];
  };
  return { etat, camera, cellule, suivi, scene, image };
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

it('remontre tout à l’œil qui saute ailleurs', () => {
  const { etat, camera, image } = rue();
  etat.parait = false;
  image();
  camera.position.x = OCCULTATION.sautM - 1;
  expect(image()).toEqual([true, 0]);
  camera.position.x = 2 * OCCULTATION.sautM;
  expect(image()).toEqual([false, 1]);
});

it('démontée, ne cache plus rien', () => {
  const { etat, cellule, suivi, scene, image } = rue();
  etat.parait = false;
  image();
  image();
  suivi.demonter();
  expect([cellule.cachee, scene.children.length]).toEqual([false, 0]);
});
