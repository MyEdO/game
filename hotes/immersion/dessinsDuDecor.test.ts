import { BoxGeometry, IcosahedronGeometry, Mesh, MeshBasicMaterial } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { expect, it } from 'vitest';
import { atmosphere } from './atmosphere';
import { DESSINS, dessinsDuDecor } from './dessinsDuDecor';
import type { Visee } from './reserves';

const portees = async (geometrie: BoxGeometry | ReturnType<typeof mergeVertices>, visee: keyof Visee) => (await dessinsDuDecor(new Mesh(geometrie, new MeshBasicMaterial()), atmosphere()))
  .filter((d) => d[visee]).map(({ geometrie: { index }, deM, aM }) => [Math.round(deM), Math.round(aM), index!.count / geometrie.index!.count]);

it('dessine un décor en entier, puis allégé, puis par son ébauche, sans trou ni recouvrement, et l’allégé porte l’ombre dès le début ; un décor déjà léger, par lui seul', async () => {
  const { finesse, allege, rayons } = DESSINS;
  const boule = mergeVertices(new IcosahedronGeometry(1, 12)), [entier, allegee, ebauche] = await portees(boule, 'peint');
  expect([entier, allegee, ebauche]).toEqual([[0, finesse, 1], [finesse, allege, expect.any(Number)], [allege, rayons, expect.any(Number)]]);
  expect(await portees(boule, 'ombre')).toEqual([[0, finesse, allegee[2]], allegee, ebauche]);
  for (const visee of ['peint', 'ombre'] as const) expect(await portees(new BoxGeometry(2, 0, 0), visee)).toEqual([[0, rayons, 1]]);
});
