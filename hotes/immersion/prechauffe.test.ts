import { DirectionalLight, Group, Mesh, MeshBasicMaterial, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import { renduDePapier } from './carte.testkit';
import { prechauffer } from './prechauffe';

it('préchauffe les envois avec une seule passe d’ombres puis les redemande pour la première image', async () => {
  const { rendu } = renduDePapier(), scene = new Scene(), monde = new Group(), soleil = new DirectionalLight();
  scene.add(monde, soleil);
  const matiere = new MeshBasicMaterial();
  for (let i = 0; i < 50; i++) monde.add(new Mesh(undefined, matiere));
  const passes: boolean[] = [], avancer = vi.fn(), compileAsync = vi.fn();
  Object.assign(rendu, {
    shadowMap: { needsUpdate: false }, setRenderTarget: vi.fn(), compileAsync,
    render() {
      passes.push(rendu.shadowMap.needsUpdate && soleil.shadow.needsUpdate);
      rendu.shadowMap.needsUpdate = soleil.shadow.needsUpdate = false;
    },
  });
  await prechauffer(rendu, scene, monde, async () => {}, avancer, new AbortController().signal, undefined);
  expect(compileAsync).toHaveBeenCalledOnce();
  expect(passes.length).toBeGreaterThan(1);
  expect(passes.filter(Boolean)).toHaveLength(1);
  expect(avancer).toHaveBeenLastCalledWith(1);
  expect(rendu.shadowMap.needsUpdate && soleil.shadow.needsUpdate).toBe(true);
});

it.each(['monde', 'optique'])('abandonne pendant la compilation de %s, sans rien envoyer ensuite', async (attendue) => {
  const { rendu } = renduDePapier(), scene = new Scene(), monde = new Group(), vie = new AbortController();
  scene.add(monde);
  monde.add(new Mesh());
  let achever!: () => void;
  const compilation = new Promise<void>((suite) => { achever = suite; });
  const render = vi.fn(), avancer = vi.fn();
  Object.assign(rendu, {
    shadowMap: { needsUpdate: false }, setRenderTarget: vi.fn(), render,
    compileAsync: () => attendue === 'monde' ? compilation : Promise.resolve(),
  });
  const envoi = prechauffer(rendu, scene, monde, async () => {}, avancer, vie.signal, attendue === 'optique' ? compilation : undefined);
  await Promise.resolve();
  vie.abort();
  await expect(envoi).rejects.toBe(vie.signal.reason);
  achever();
  await compilation;
  expect(render).not.toHaveBeenCalled();
  expect(avancer).not.toHaveBeenCalled();
});
