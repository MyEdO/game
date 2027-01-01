import { Bone, Euler, Matrix4, Mesh, type Object3D, SkinnedMesh } from 'three';

export interface Attache {
  readonly os: string;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
}

export function repereDePrise({ position, rotation }: Attache) {
  if (![position, rotation].every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) {
    throw new Error('Repère de prise invalide.');
  }
  return new Matrix4().makeRotationFromEuler(new Euler(...rotation, 'XYZ')).setPosition(...position);
}

/** Transporter le rigide entre les repères des deux prises, indépendamment de la pose des squelettes. */
export function monterObjetTenu(porteur: Object3D, objet: Object3D, source: Attache, cible: Attache): void {
  const origine = objet.getObjectByName(source.os), main = porteur.getObjectByName(cible.os);
  if (!(origine instanceof Bone) || !(main instanceof Bone)) throw new Error('Os de prise absent du modèle.');
  const versLaMain = repereDePrise(cible).multiply(repereDePrise(source).invert());
  const pieces = origine.children.filter((enfant) => !(enfant instanceof Bone) && enfant.userData.fourreau !== true && enfant.getObjectByProperty('isMesh', true));
  if (!pieces.length) throw new Error('Aucun objet rigide à la prise main.');
  for (const piece of pieces) {
    const copie = piece.clone();
    copie.traverse((noeud) => {
      if (noeud instanceof SkinnedMesh || noeud instanceof Bone) throw new Error('Objet tenu non rigide.');
      if (noeud instanceof Mesh) noeud.castShadow = noeud.receiveShadow = true;
    });
    copie.applyMatrix4(versLaMain);
    main.add(copie);
  }
}
