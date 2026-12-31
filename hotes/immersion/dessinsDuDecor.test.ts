import { BoxGeometry, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { expect, it } from 'vitest';
import { atmosphere } from './atmosphere';
import { DESSINS, dessinsDuDecor } from './dessinsDuDecor';

const portees = async (geometrie: BoxGeometry | ReturnType<typeof mergeVertices>) => (await dessinsDuDecor(new InstancedMesh(geometrie, new MeshBasicMaterial(), 2), atmosphere())).map(({ deM, aM }) => [Math.round(deM), Math.round(aM)]);

it('dessine un décor en entier, puis allégé, puis par son ébauche, sans trou ni recouvrement ; un décor déjà léger, par lui seul', async () => {
  const { finesse, allege, rayons } = DESSINS;
  expect(await portees(mergeVertices(new IcosahedronGeometry(1, 12)))).toEqual([[0, finesse], [finesse, allege], [allege, rayons]]);
  expect(await portees(new BoxGeometry(2, 0, 0))).toEqual([[0, rayons]]);
});
