import {
  type Camera,
  DirectionalLight,
  Group,
  HalfFloatType,
  InstancedMesh,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  Points,
  Scene,
  Sprite,
  UnsignedByteType,
  UnsignedIntType,
  type Vector2,
  WebGLRenderTarget,
} from 'three';
import { expect, it, vi } from 'vitest';
import { atmosphere } from './atmosphere';
import { reglerLImage } from './immersion/image';
import type { Immersion } from './immersion/vivante';
import { renduDePapier } from './carte.testkit';
import { prechauffer } from './prechauffe';

it('préchauffe les envois avec une seule passe d’ombres puis les redemande pour la première image', async () => {
  const { rendu } = renduDePapier(), scene = new Scene(), monde = new Group(), soleil = new DirectionalLight();
  scene.add(monde, soleil);
  const matiere = new MeshBasicMaterial();
  for (let i = 0; i < 50; i++) monde.add(new Mesh(undefined, matiere));
  const passes: boolean[] = [], avancer = vi.fn(), compileAsync = vi.fn();
  Object.assign(rendu, {
    getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, extensions: { has: () => false },
    shadowMap: { needsUpdate: false }, getRenderTarget: () => null, setRenderTarget: vi.fn(), compileAsync,
    render() {
      passes.push(rendu.shadowMap.needsUpdate && soleil.shadow.needsUpdate);
      rendu.shadowMap.needsUpdate = soleil.shadow.needsUpdate = false;
    },
  });
  await prechauffer(rendu, scene, monde, async () => {}, avancer, new AbortController().signal, undefined);
  expect(compileAsync).toHaveBeenCalledOnce();
  expect(passes).toHaveLength(9);
  expect(passes.filter(Boolean)).toHaveLength(1);
  expect(avancer).toHaveBeenLastCalledWith(1);
  expect(rendu.shadowMap.needsUpdate && soleil.shadow.needsUpdate).toBe(true);
});

function suspendre() {
  let finir!: () => void, echouer!: (raison: unknown) => void;
  const attente = new Promise<void>((oui, non) => { finir = oui; echouer = non; });
  return { attente, finir, echouer };
}

function sceneDeTest(flottant = true) {
  const { rendu } = renduDePapier(), scene = new Scene(), monde = new Group(), soleil = new DirectionalLight();
  const precedente = new WebGLRenderTarget(), vie = new AbortController(), avancer = vi.fn(), render = vi.fn();
  let active: WebGLRenderTarget | null = precedente, face = 3, niveau = 2;
  const setRenderTarget = vi.fn((cible: WebGLRenderTarget | null, nouvelleFace = 0, nouveauNiveau = 0) => {
    active = cible;
    face = nouvelleFace;
    niveau = nouveauNiveau;
  });
  scene.add(monde, soleil);
  const objets = Array.from({ length: 11 }, () => new Mesh());
  monde.add(...objets);
  const cache = new Mesh(undefined, [new MeshBasicMaterial(), new MeshBasicMaterial()]);
  cache.visible = false;
  objets[0].add(cache);
  const variantes = [new InstancedMesh(objets[0].geometry, objets[0].material, 1), new LineSegments(), new Points(), new Sprite()];
  cache.add(...variantes);
  const lots: Object3D[][] = [], envois: Mesh[][] = [];
  render.mockImplementation((contexte: Scene, oeil: Camera) => {
    expect(contexte).toBe(scene);
    expect(oeil.layers.mask).toBe(2 ** 31);
    expect(soleil.layers.test(oeil.layers)).toBe(true);
    const membres: Mesh[] = [];
    scene.traverse((o) => { if (o instanceof Mesh && o.layers.test(oeil.layers)) membres.push(o); });
    envois.push(membres);
  });
  const compileAsync = vi.fn(async (lot: Object3D, oeil: Camera, contexte: Scene) => {
    expect(active).not.toBe(precedente);
    expect(active?.width).toBe(1);
    expect(contexte).toBe(scene);
    expect(soleil.layers.test(oeil.layers)).toBe(true);
    expect(soleil.layers.mask).toBe(1);
    expect(oeil.layers.mask).toBe(1);
    expect(cache.parent).toBe(objets[0]);
    expect(cache.children).toEqual(variantes);
    expect(lot.children).toHaveLength(0);
    lot.traverseVisible((o) => expect(o).not.toBe(soleil));
    const membres: Object3D[] = [];
    lot.traverse((o) => membres.push(o));
    lots.push(membres);
  });
  Object.assign(rendu, {
    shadowMap: { needsUpdate: false }, getRenderTarget: () => active,
    extensions: { has: (nom: string) => nom === 'EXT_color_buffer_float' && flottant },
    getActiveCubeFace: () => face, getActiveMipmapLevel: () => niveau, setRenderTarget, render, compileAsync,
  });
  const lancer = (optique?: Promise<void>, respirer = async () => {}) => prechauffer(rendu, scene, monde, respirer, avancer, vie.signal, optique);
  return { lancer, scene, monde, setRenderTarget, lots, envois, objets, cache, variantes, soleil, compileAsync, avancer, render, vie, rendu, precedente };
}

it('attend l’optique puis dessine les maillages visibles de chaque lot avant de compiler le suivant', async () => {
  const { lancer, lots, envois, objets, cache, variantes, soleil, compileAsync, render, avancer, rendu, precedente } = sceneDeTest();
  const optique = suspendre();
  const respirer = vi.fn(async () => {
    expect(rendu.getRenderTarget()).toBe(precedente);
    expect(soleil.layers.mask).toBe(1);
    expect(objets.every((o) => o.layers.mask === 1)).toBe(true);
  });
  const travail = lancer(optique.attente, respirer);
  await new Promise((suite) => setTimeout(suite));
  expect(compileAsync).not.toHaveBeenCalled();
  expect(respirer).not.toHaveBeenCalled();
  expect(render).not.toHaveBeenCalled();
  expect(avancer).not.toHaveBeenCalled();
  optique.finir();
  await travail;
  expect(lots).toEqual([[objets[0], cache, ...variantes, ...objets.slice(1, 7)], objets.slice(7)]);
  expect(envois).toEqual([objets.slice(0, 6), objets.slice(6, 7), objets.slice(7)]);
  expect(render.mock.invocationCallOrder[1]).toBeLessThan(compileAsync.mock.invocationCallOrder[1]);
  expect(render.mock.invocationCallOrder[2]).toBeGreaterThan(compileAsync.mock.invocationCallOrder[1]);
  expect(respirer).toHaveBeenCalledTimes(5);
  expect(respirer.mock.invocationCallOrder[0]).toBeLessThan(compileAsync.mock.invocationCallOrder[0]);
  expect(avancer.mock.calls.map(([part]) => part)).toEqual([0.2, 0.4, 0.6, 0.8, 1]);
});

it('abandonne entre le dernier envoi du premier lot et la compilation du suivant', async () => {
  const { lancer, envois, vie, compileAsync, avancer } = sceneDeTest();
  const raison = new Error('Visite interrompue entre deux lots');
  const travail = lancer(Promise.resolve(), async () => {
    if (envois.length === 2) vie.abort(raison);
  });
  await expect(travail).rejects.toBe(raison);
  expect(compileAsync).toHaveBeenCalledOnce();
  expect(avancer).toHaveBeenLastCalledWith(0.6);
});

it('restaure les couches et la cible si un envoi échoue', async () => {
  const { lancer, render, objets, soleil, compileAsync, setRenderTarget, precedente } = sceneDeTest();
  const erreur = new Error('envoi');
  render.mockImplementationOnce(() => { throw erreur; });
  await expect(lancer()).rejects.toBe(erreur);
  expect(compileAsync).toHaveBeenCalledOnce();
  expect(compileAsync.mock.calls[0][1].layers.mask).toBe(1);
  expect(soleil.layers.mask).toBe(1);
  expect(objets.every((o) => o.layers.mask === 1)).toBe(true);
  expect(setRenderTarget).toHaveBeenLastCalledWith(precedente, 3, 2);
});

it.each([true, false])('prépare la cible du monde avec EXT_color_buffer_float = %s', async (flottant) => {
  const { lancer, setRenderTarget, precedente } = sceneDeTest(flottant);
  await lancer(Promise.resolve());
  const cible = setRenderTarget.mock.calls[0][0];
  expect(cible).toMatchObject({ width: 1, height: 1, samples: 4 });
  expect(cible?.texture.type).toBe(flottant ? HalfFloatType : UnsignedByteType);
  expect(cible?.depthTexture?.type).toBe(UnsignedIntType);
  for (const [i, appel] of setRenderTarget.mock.calls.entries()) {
    if (i % 2) expect(appel).toEqual([precedente, 3, 2]);
    else expect(appel[0]).toBe(cible);
  }
});

it('conserve la cible simple sans optique', async () => {
  const { lancer, setRenderTarget, compileAsync } = sceneDeTest();
  const respirer = vi.fn(async () => {});
  const travail = lancer(undefined, respirer);
  expect(compileAsync).toHaveBeenCalledOnce();
  await travail;
  expect(respirer).toHaveBeenCalledTimes(4);
  const cible = setRenderTarget.mock.calls[0][0];
  expect(cible?.texture.type).toBe(HalfFloatType);
  expect(cible?.samples).toBe(0);
  expect(cible?.depthTexture).toBeNull();
});

it('attend l’optique même sans lot puis annonce la fin sans pause', async () => {
  const { lancer, monde, avancer, compileAsync, render } = sceneDeTest();
  monde.clear();
  const optique = suspendre(), respirer = vi.fn(async () => {});
  const travail = lancer(optique.attente, respirer);
  await new Promise((suite) => setTimeout(suite));
  expect(avancer).not.toHaveBeenCalled();
  optique.finir();
  await travail;
  expect(avancer.mock.calls).toEqual([[1]]);
  expect(respirer).not.toHaveBeenCalled();
  expect(compileAsync).not.toHaveBeenCalled();
  expect(render).not.toHaveBeenCalled();
});

it.each(['refus', 'abandon', 'pause'])('ne compile aucun lot en cas de %s pendant la préparation de l’optique ou la pause qui suit', async (cause) => {
  const { lancer, compileAsync, vie, avancer, render, setRenderTarget } = sceneDeTest();
  const optique = suspendre(), debutPause = suspendre(), pause = suspendre(), erreur = new Error(cause);
  const respirer = vi.fn(() => {
    debutPause.finir();
    return pause.attente;
  });
  const travail = lancer(optique.attente, respirer);
  if (cause === 'pause') {
    optique.finir();
    await debutPause.attente;
  }
  if (cause === 'refus') optique.echouer(erreur);
  else vie.abort(erreur);
  await expect(travail).rejects.toBe(erreur);
  optique.finir();
  pause.finir();
  await new Promise((suite) => setTimeout(suite));
  expect(respirer).toHaveBeenCalledTimes(cause === 'pause' ? 1 : 0);
  expect(compileAsync).not.toHaveBeenCalled();
  expect(setRenderTarget).not.toHaveBeenCalled();
  expect(avancer).not.toHaveBeenCalled();
  expect(render).not.toHaveBeenCalled();
});

it.each(['abandon', 'abandon sans optique', 'programme', 'dépôt'])('interrompt les lots dès l’échec de %s et restaure aussitôt la cible', async (cause) => {
  const { lancer, compileAsync, rendu, precedente, vie, avancer, render, setRenderTarget } = sceneDeTest();
  const debut = suspendre(), programme = suspendre(), erreur = new Error(cause);
  const liberer = vi.fn();
  compileAsync.mockImplementationOnce(() => {
    rendu.getRenderTarget()?.addEventListener('dispose', liberer);
    debut.finir();
    if (cause === 'dépôt') throw erreur;
    return programme.attente;
  });
  const travail = lancer(cause === 'abandon sans optique' ? undefined : Promise.resolve());
  await debut.attente;
  expect(rendu.getRenderTarget()).toBe(precedente);
  expect(setRenderTarget).toHaveBeenLastCalledWith(precedente, 3, 2);
  if (cause === 'abandon' || cause === 'abandon sans optique') vie.abort(erreur);
  if (cause === 'programme') programme.echouer(erreur);
  await expect(travail).rejects.toBe(erreur);
  expect(liberer).toHaveBeenCalledOnce();
  programme.finir();
  await new Promise((suite) => setTimeout(suite));
  expect(compileAsync).toHaveBeenCalledOnce();
  expect(avancer).not.toHaveBeenCalled();
  expect(render).not.toHaveBeenCalled();
});

it.each([true, false])('compile un objet tardif dans la cible de l’image et la restitue avant la fin, contrôle = %s', async (controle) => {
  const { rendu, scene, vie, compileAsync, render, precedente, setRenderTarget } = sceneDeTest();
  const camera = new PerspectiveCamera(), objet = new Group().add(new Mesh());
  const im = {
    rendu, scene, camera, vie, reglages: { controle, courbe: 'aucune' }, milieu: { atmosphere: atmosphere() }, origine: { x: 0, z: 0 },
  } as unknown as Immersion;
  Object.assign(rendu, { getDrawingBufferSize: (taille: Vector2) => taille.set(4, 4) });
  compileAsync.mockResolvedValue(undefined);
  await reglerLImage(im);
  let monde: WebGLRenderTarget | null | undefined;
  render.mockImplementation((passe: Scene) => { if (passe === scene) monde = rendu.getRenderTarget(); });
  rendu.setRenderTarget(null);
  im.peindre!();
  expect(monde).toBeDefined();
  if (controle) expect(monde).toBeNull();
  else expect(monde).toBeInstanceOf(WebGLRenderTarget);
  rendu.setRenderTarget(precedente, 3, 2);
  const programme = suspendre(), erreur = new Error('programme');
  compileAsync.mockImplementationOnce((recu, oeil, contexte) => {
    expect(recu).toBe(objet);
    expect(oeil).toBe(camera);
    expect(contexte).toBe(scene);
    expect(rendu.getRenderTarget()).toBe(monde);
    return programme.attente;
  });
  const travail = im.compiler!(objet);
  expect(setRenderTarget).toHaveBeenLastCalledWith(precedente, 3, 2);
  if (controle) vie.abort(erreur);
  else programme.echouer(erreur);
  await expect(travail).rejects.toBe(erreur);
  programme.finir();
});
