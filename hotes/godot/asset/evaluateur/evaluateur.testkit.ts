/** Les corps, les gabarits et les clips d’essai de l’évaluateur. */
import {
  AnimationClip,
  Bone,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  Matrix4,
  Uint16BufferAttribute,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { type TableDeGabarit } from '../manifesteDeBase.ts';

/** La scène three du jouet `c` (`gabarit.testkit.ts`), ses formes `formes` en shape keys relatives, et les appuis de son pied. */
export function sceneDuJouet(c: { readonly table: TableDeGabarit; readonly squelette: Skeleton; readonly positions: readonly Vector3[]; readonly poids: readonly (readonly (readonly [number, number])[])[] }, formes: readonly { readonly nom: string; readonly deltas: readonly Vector3[] }[]) {
  const geometrie = new BufferGeometry();
  geometrie.setAttribute('position', new Float32BufferAttribute(c.positions.flatMap((p) => p.toArray()), 3));
  geometrie.setAttribute('skinIndex', new Uint16BufferAttribute(c.poids.flatMap((ws) => [0, 1, 2, 3].map((k) => ws[k]?.[0] ?? 0)), 4));
  geometrie.setAttribute('skinWeight', new Float32BufferAttribute(c.poids.flatMap((ws) => [0, 1, 2, 3].map((k) => ws[k]?.[1] ?? 0)), 4));
  geometrie.morphAttributes.position = formes.map((f) => Object.assign(new Float32BufferAttribute(f.deltas.flatMap((d) => d.toArray()), 3), { name: f.nom }));
  geometrie.morphTargetsRelative = true;
  const mesh = new SkinnedMesh(geometrie, new MeshBasicMaterial()), scene = new Group();
  scene.add(c.squelette.bones[0], mesh); mesh.bind(c.squelette, new Matrix4());
  const manifeste = { gabarit: c.table, appuis: { pieds: ['foot'], plusBas: [{ position: [0, 0, 0] as const, os: [{ nom: 'foot', poids: 1 }], deltas: {} }], vitesseAuSol: 1 } };
  return { scene, mesh, manifeste };
}

/** Le gabarit et les appuis d'un manifeste de base, pieds `pieds`. */
export const gabaritEtAppuis = (gabarit: TableDeGabarit, pieds: readonly string[] = ['racine']) => ({ gabarit, appuis: { pieds, plusBas: pieds.map((nom) => ({ position: [0, nom === 'piedG' ? 0.1 : nom === 'piedD' ? 0.2 : 0, 0] as const, os: [{ nom, poids: 1 }], deltas: {} })), vitesseAuSol: 1 } });

/** Un cylindre ouvert de 1 m posé au sol, skinné sur `racine` (pied) et `haut` (à 0,5 m), poids linéaires en hauteur. */
export function cylindre() {
  const geometrie = new CylinderGeometry(0.1, 0.1, 1, 6, 2, true);
  geometrie.translate(0, 0.5, 0);
  const p = geometrie.attributes.position;
  const indices = new Uint16Array(p.count * 4);
  const poids = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    indices[i * 4 + 1] = 1;
    poids[i * 4] = 1 - p.getY(i);
    poids[i * 4 + 1] = p.getY(i);
  }
  geometrie.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
  geometrie.setAttribute('skinWeight', new Float32BufferAttribute(poids, 4));
  const racine = Object.assign(new Bone(), { name: 'racine' });
  const haut = Object.assign(new Bone(), { name: 'haut' });
  haut.position.y = 0.5;
  racine.add(haut);
  const mesh = Object.assign(new SkinnedMesh(geometrie, new MeshBasicMaterial()), { name: 'Corps' });
  const scene = new Group();
  scene.add(mesh);
  mesh.add(racine);
  scene.updateMatrixWorld(true);
  mesh.bind(new Skeleton([racine, haut]));
  return { scene, mesh, racine, haut };
}

/** Le clip `nom` d'une seconde qui mène `piste` (`<os>.<propriété>`) de `de` à `a`. */
export const clip = (nom: string, piste: string, de: number[], a: number[]) => new AnimationClip(nom, 1, [new VectorKeyframeTrack(piste, [0, 1], [...de, ...a])]);
