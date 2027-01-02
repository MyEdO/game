import { AnimationClip, AnimationMixer, type Bone, Euler, Matrix4, type Mesh, type Object3D, PropertyBinding, type SkinnedMesh } from 'three';

const estOs = (o?: Object3D): o is Bone => !!o && 'isBone' in o && o.isBone === true;
const estMesh = (o: Object3D): o is Mesh => 'isMesh' in o && o.isMesh === true;
const estPeau = (o: Object3D): o is SkinnedMesh => 'isSkinnedMesh' in o && o.isSkinnedMesh === true;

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
export function monterObjetTenu(porteur: Object3D, objet: Object3D, source: Attache, cible: Attache): Object3D[] {
  const origine = objet.getObjectByName(source.os), main = porteur.getObjectByName(cible.os);
  if (!estOs(origine) || !estOs(main)) throw new Error('Os de prise absent du modèle.');
  const versLaMain = repereDePrise(cible).multiply(repereDePrise(source).invert());
  const pieces = origine.children.filter((enfant) => !estOs(enfant) && enfant.userData.fourreau !== true && enfant.getObjectByProperty('isMesh', true));
  if (!pieces.length) throw new Error('Aucun objet rigide à la prise main.');
  return pieces.map((piece) => {
    const copie = piece.clone();
    function preparer(noeud: Object3D, original: Object3D) {
      if (estPeau(noeud) || estOs(noeud)) throw new Error('Objet tenu non rigide.');
      if (estMesh(noeud)) {
        noeud.castShadow = noeud.receiveShadow = true;
        if (noeud.morphTargetInfluences && !noeud.name) noeud.name = original.uuid;
      }
      noeud.children.forEach((enfant, i) => preparer(enfant, original.children[i]));
    }
    preparer(copie, piece);
    copie.applyMatrix4(versLaMain);
    main.add(copie);
    return copie;
  });
}

export function animerPrise(pieces: readonly Object3D[], clips: readonly AnimationClip[], nom: string): ((phase: number) => void) | undefined {
  const clip = clips.find((c) => c.name === nom);
  if (!clip) return;
  const mouvements = pieces.flatMap((piece) => {
    const pistes = clip.tracks.filter((piste) => {
      const { propertyName, nodeName } = PropertyBinding.parseTrackName(piste.name);
      if (propertyName !== 'morphTargetInfluences') return false;
      const cible = piece.getObjectByName(nodeName);
      return cible && estMesh(cible) && cible.morphTargetInfluences?.length;
    });
    if (!pistes.length) return [];
    const mouvement = new AnimationMixer(piece);
    const action = mouvement.clipAction(new AnimationClip(nom, clip.duration, pistes)).play();
    action.paused = true;
    return [{ mouvement, action }];
  });
  if (!mouvements.length) return;
  return (phase) => {
    for (const { mouvement, action } of mouvements) {
      action.time = phase * clip.duration;
      mouvement.update(0);
    }
  };
}

export function reglerVisibiliteDePrise(pieces: readonly Object3D[], phase: number, fin?: number) {
  for (const piece of pieces) piece.visible = fin === undefined || phase < fin;
}
