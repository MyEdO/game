// @vitest-environment jsdom
import { BoxGeometry, Group, Mesh, PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { EYE_H, type PlanDuBatiment, type Scene } from '../../src/noyau/index';
import { armerLesAscenseurs, armerLesBarques, suivreLesNavettes } from './passeurs';

const EAU_M = -2.5;
const scene = { pontons: [
  { id: 'nord', passerelle: [{ x: 10, z: 0 }, { x: 10, z: 4 }], largeurM: 2, traversee: { vers: 'pilier', vehicule: { id: 'barque-fluviale' } } },
  { id: 'pilier', passerelle: [{ x: 10, z: 40 }, { x: 10, z: 30 }], largeurM: 2 },
] } as unknown as Scene;

async function auBordDeLEau() {
  const racine = document.createElement('div'), camera = new PerspectiveCamera();
  const { navettes } = await armerLesBarques(scene, { x: 10, z: 0 }, EAU_M, async () => new Group().add(new Mesh(new BoxGeometry(2, 1, 5))));
  const passeurs = suivreLesNavettes(racine, camera, navettes, ({ y }) => y + EYE_H, EYE_H), bouton = racine.querySelector('button')!;
  const aide = () => { passeurs.indiquer(); return bouton.hidden ? null : bouton.textContent; };
  const jusquAuQuai = () => { for (let i = 0; i < 1000; i++) if (passeurs.avancer(0.1)) return i / 10; return undefined; };
  return { camera, passeurs, corps: navettes[0].corps, aide, jusquAuQuai };
}

it('la barque du ponton porte le visiteur jusqu’à l’autre, debout sur ses planches, et l’en ramène', async () => {
  const { camera, passeurs, corps, aide, jusquAuQuai } = await auBordDeLEau();
  camera.position.set(0, EYE_H, 1);
  expect(aide(), 'loin du bout').toBeNull();
  camera.position.set(0, EYE_H, 3);
  expect(aide()).toBe('E · Traverser en barque');
  expect(corps.position.toArray()).toEqual([0, EAU_M, 6.85]);
  for (const [arrivee, quai] of [[31, 27.15], [3, 6.85]]) {
    expect(passeurs.actionner()).toBe(true);
    expect(passeurs.aBord()).toBe(true);
    expect(jusquAuQuai()).toBeGreaterThan(10);
    expect(passeurs.aBord()).toBe(false);
    expect(camera.position.toArray()).toEqual([0, EYE_H, arrivee]);
    expect(corps.position.z).toBeCloseTo(quai);
  }
});

it('de l’autre rive, le visiteur la hèle sans quitter sa place', async () => {
  const { camera, passeurs, corps, aide, jusquAuQuai } = await auBordDeLEau();
  camera.position.set(0, EYE_H, 32);
  expect(aide()).toBe('E · Héler la barque');
  passeurs.actionner();
  expect(passeurs.aBord()).toBe(false);
  jusquAuQuai();
  expect([camera.position.z, corps.position.z]).toEqual([32, 27.15]);
  expect(aide()).toBe('E · Traverser en barque');
});

it('elle laisse là qui la quitte en route, et revient d’où elle partait', async () => {
  const { camera, passeurs, corps } = await auBordDeLEau();
  camera.position.set(0, EYE_H, 3);
  passeurs.actionner();
  passeurs.avancer(6);
  expect(corps.position.z).toBeGreaterThan(10);
  passeurs.debarquer();
  expect([passeurs.aBord(), corps.position.z]).toEqual([false, 6.85]);
});

it('l’ascenseur mène le visiteur de la rue à l’étage, son contrepoids à l’inverse, et redescend', async () => {
  const racine = document.createElement('div'), camera = new PerspectiveCamera(), HAUT_M = 15;
  const plan = { planchers: [{ emprise: 'tour' }], ascenseurs: [{ passage: 'tour|entree', seuil: { x: 10, y: 8 }, dehors: { x: 0, y: 1 }, haut: HAUT_M, largeur: 1.9 }] } as unknown as PlanDuBatiment;
  const { equipages, navettes } = await armerLesAscenseurs([plan], { x: 10, z: 0 }, () => 4, async (lots) => {
    expect(lots.length).toBeGreaterThan(0);
    return new Group();
  });
  const [{ corps, contrepoids, rives: [rue, etage] }] = navettes, ascenseur = suivreLesNavettes(racine, camera, navettes, ({ y }) => y + EYE_H, EYE_H), bouton = racine.querySelector('button')!;
  const aide = () => { ascenseur.indiquer(); return bouton.hidden ? null : bouton.textContent; };
  expect(equipages.children[0].position.y, 'levé avec sa maison').toBe(4);
  expect([rue.bout.z > 8, etage.bout.z < 8]).toEqual([true, true]);
  camera.position.set(0, EYE_H, rue.bout.z);
  expect(aide()).toBe('E · Monter par l’ascenseur');
  ascenseur.actionner();
  ascenseur.avancer(8);
  expect(corps.position.y).toBeGreaterThan(2);
  expect(corps.position.y + contrepoids!.position.y).toBeCloseTo(rue.quai.y + etage.quai.y);
  expect(camera.position.y - corps.position.y, 'debout sur le plancher').toBeCloseTo(EYE_H);
  while (!ascenseur.avancer(0.1));
  expect(camera.position.toArray()).toEqual([0, HAUT_M + EYE_H, etage.bout.z]);
  expect(aide()).toBe('E · Descendre par l’ascenseur');
  camera.position.set(0, EYE_H, rue.bout.z);
  expect(aide(), 'la cabine est en haut').toBe('E · Appeler l’ascenseur');
});
