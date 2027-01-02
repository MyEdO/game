/** LE CORPS D'UN HABITANT : son modèle habillé, teint et posé, debout, en marche, assis ou couché ; et ce que sa fiche doit à ce modèle. */
import {
  AnimationClip, AnimationMixer, BufferAttribute, BufferGeometry, Color, ColorManagement, Euler, type Frustum, Mesh, type Object3D, Quaternion, QuaternionKeyframeTrack, type Skeleton, SkinnedMesh, Sphere, Texture, Vector3,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  entreeDe, estFormeDeTete, formesDeTeteSchema, lireCoiffureEtPieces, pieceRacine, porteesDeCoiffureEtPieces, type Assise, type Catalogue, type CoiffureEtPieces, type FormesDeTete, type Palette, type Portee,
} from '../../../src/noyau/index';
import { hash32 } from '../../../src/lib/hash';
import { estObjet } from '../../../src/lib/objet.mjs';
import { dansLeGroupe, estPostureDebout, incompatibiliteDuModele, POSTURE_PAR_DEFAUT, type PostureDebout } from '../../../src/lib/tenueDesHabitants';

/** Ce qu'un corps montre de qui le porte. */
export interface Figure extends CoiffureEtPieces {
  id: string;
  modele: string;
  hauteur?: number;
  palette?: Palette;
  formesDeTete?: FormesDeTete;
  posture?: PostureDebout;
  largeurRelative?: number;
  /** La taille de la tête, en part de celle d'un adulte de même hauteur : un enfant l'a plus grosse. */
  teteRelative?: number;
}
export interface Modele {
  id: string;
  fichier: string;
  sha256?: string;
  formesDeTete?: string[];
  groupesDePieces?: { pieces: string[]; obligatoire?: boolean }[];
  hauteur: number;
  distanceParCycle: number;
}
/** Les murs cachent à `regard` ce qui se tient autour de `point`. */
export type Cachent = (point: Vector3, regard: Frustum) => boolean;
/** Ce qui porte un corps qui n'est pas debout : son assise, ou la hauteur (m) du lit où il est `couche`. */
export interface Repos { assise?: Assise; couche?: number }

type Attribut = BufferGeometry['attributes'][string];

function figerLesFormes() {
  const calculs: { base: Attribut; cibles: Attribut[]; poids: number[]; resultat: BufferAttribute }[] = [];
  function deformer(base: Attribut, cibles: Attribut[], poids: number[]) {
    const connu = calculs.find((c) => c.base === base && c.cibles.length === cibles.length
      && cibles.every((a, i) => a === c.cibles[i] && poids[i] === c.poids[i]));
    if (connu) return connu.resultat;
    const resultat = new BufferAttribute(new Float32Array(base.count * 3), 3);
    const sommet = new Vector3(), delta = new Vector3();
    for (let i = 0; i < base.count; i++) {
      sommet.fromBufferAttribute(base, i);
      for (let j = 0; j < cibles.length; j++) {
        if (poids[j]) sommet.addScaledVector(delta.fromBufferAttribute(cibles[j], i), poids[j]);
      }
      resultat.setXYZ(i, sommet.x, sommet.y, sommet.z);
    }
    calculs.push({ base, cibles, poids, resultat });
    return resultat;
  }
  return (variante: BufferGeometry, influences: number[]) => {
    if (!variante.morphTargetsRelative || variante.morphAttributes.color) return;
    if (influences.some((p) => p !== 0)) {
      for (const nom of ['position', 'normal'] as const) {
        const cibles = variante.morphAttributes[nom], base = variante.attributes[nom];
        if (base && cibles) variante.setAttribute(nom, deformer(base, cibles, influences));
      }
    }
    variante.morphAttributes = {};
  };
}

const TEINTES = ['vet1', 'vet2', 'cuir', 'accent'] as const;
const REFLETS = ['cheveux', 'yeux'] as const;
const EMPLACEMENTS: readonly string[] = [...TEINTES, ...REFLETS];

function couleursDuCorps(palette: Palette, formesAnimees: boolean) {
  const poids = ColorManagement.getLuminanceCoefficients(new Vector3());
  const teintes = TEINTES.flatMap((nom) => {
    const couleur = palette[nom];
    if (!couleur) return [];
    const { r, g, b } = new Color(couleur);
    const ton = new Vector3(r, g, b);
    const luminance = ton.dot(poids);
    if (luminance) ton.divideScalar(luminance);
    else ton.setScalar(1);
    const contraste = Math.max(ton.x, ton.y, ton.z) - 1;
    const gain = nom === 'vet1' ? 0 : Math.sqrt(luminance) - 0.5;
    return [{ attribut: nom === 'vet1' ? '_teinture' : '_' + nom, ton, contraste, gain }];
  });
  const tons = REFLETS.flatMap((nom) => {
    const couleur = palette[nom];
    return couleur ? [{ attribut: '_' + nom, couleur: new Color(couleur) }] : [];
  });
  const couleurs: { source: Attribut; masques: Attribut[]; resultat: BufferAttribute }[] = [];
  const variantes = new Map<BufferGeometry, BufferGeometry>();
  const figer = formesAnimees ? undefined : figerLesFormes();
  const canaux = [...teintes, ...tons];
  function teindre(source: Attribut, masques: Attribut[]) {
    const connue = couleurs.find((c) => c.source === source && masques.every((m, j) => m === c.masques[j]));
    if (connue) return connue.resultat;
    const resultat = new BufferAttribute(new Float32Array(source.count * source.itemSize), source.itemSize);
    const origine = new Vector3(), cible = new Vector3();
    for (let i = 0; i < source.count; i++) {
      origine.set(source.getX(i), source.getY(i), source.getZ(i));
      for (let j = 0; j < teintes.length; j++) {
        const part = masques[j]?.getX(i) ?? 0;
        if (part <= 0) continue;
        const { ton, contraste, gain } = teintes[j];
        const lumiere = origine.dot(poids);
        const y = lumiere + gain * lumiere * (1 - lumiere);
        // Désaturer les hautes lumières sans écrêter un canal et perdre leur relief.
        const amplitude = contraste > 0 ? Math.min(y, (1 - y) / contraste) : y;
        cible.copy(ton).subScalar(1).multiplyScalar(amplitude).addScalar(y);
        origine.lerp(cible, part);
      }
      for (let j = 0; j < tons.length; j++) {
        const reflet = masques[teintes.length + j]?.getX(i) ?? 0;
        if (reflet <= 0) continue;
        const { r, g, b } = tons[j].couleur;
        origine.set(r, g, b).multiplyScalar(reflet).clampScalar(0, 1);
      }
      resultat.setXYZ(i, origine.x, origine.y, origine.z);
      if (source.itemSize === 4) resultat.setW(i, source.getW(i));
    }
    couleurs.push({ source, masques, resultat });
    return resultat;
  }
  return {
    appliquer(source: BufferGeometry, influences?: number[]) {
      const { color } = source.attributes;
      const masques = canaux.map(({ attribut }) => source.attributes[attribut]);
      if (!color || !masques.some(Boolean)) return source;
      const existante = variantes.get(source);
      if (existante) return existante;
      const nuance = teindre(color, masques);
      const variante = new BufferGeometry();
      variante.attributes = { ...source.attributes, color: nuance };
      variante.setIndex(source.index);
      variante.morphAttributes = source.morphAttributes;
      variante.morphTargetsRelative = source.morphTargetsRelative;
      if (influences) figer?.(variante, influences);
      variante.groups = source.groups;
      variante.setDrawRange(source.drawRange.start, source.drawRange.count);
      variante.boundingBox = source.boundingBox?.clone() ?? null;
      variante.boundingSphere = source.boundingSphere?.clone() ?? null;
      variantes.set(source, variante);
      return variante;
    },
    demonter() {
      for (const [source, variante] of variantes) {
        variante.setIndex(null);
        for (const nom of Object.keys(source.attributes)) {
          if (variante.attributes[nom] === source.attributes[nom]) variante.deleteAttribute(nom);
        }
        variante.dispose();
      }
      variantes.clear();
      couleurs.length = 0;
    },
  };
}

function listeDePieces(valeur: unknown, cat: Catalogue): valeur is string[] {
  return Array.isArray(valeur) && valeur.every((id) => typeof id === 'string' && !!pieceRacine(id, cat));
}

function habiller(corps: Object3D, modele: string, portees: readonly Portee[], cat: Catalogue) {
  const coiffures = new Map<string, Mesh[]>(), pieces = new Map<string, Mesh[]>();
  let defaut: string | undefined;
  corps.traverse((objet) => {
    if (!(objet instanceof Mesh)) return;
    if (Array.isArray(objet.material)) {
      if (objet.material.some((m) => m.userData.portee !== undefined))
        throw new Error('Pièce sur une primitive à plusieurs matériaux dans ' + modele);
      return;
    }
    const cle: unknown = objet.material.userData.portee;
    if (cle === undefined) return;
    if (!cle || typeof cle !== 'object' || Object.keys(cle).some((k) => !['champ', 'id', 'defaut', 'masqueePar'].includes(k))) {
      throw new Error('Clé de garde-robe invalide dans ' + modele);
    }
    let masquee = false;
    if ('masqueePar' in cle) {
      const piecesMasquantes = cle.masqueePar;
      if (!listeDePieces(piecesMasquantes, cat)) throw new Error('Liste de pièces masquantes invalide dans ' + modele);
      masquee = portees.some((p) => dansLeGroupe(p, piecesMasquantes));
      if (Object.keys(cle).length === 1) {
        objet.visible = !masquee;
        return;
      }
    }
    if (!('champ' in cle) || (cle.champ !== 'coiffure' && cle.champ !== 'piece')
      || !('id' in cle) || typeof cle.id !== 'string' || !cle.id.trim()
      || ('defaut' in cle && (typeof cle.defaut !== 'boolean' || (cle.defaut && cle.champ !== 'coiffure')))) {
      throw new Error('Clé de garde-robe invalide dans ' + modele);
    }
    const { champ, id } = cle;
    if (champ === 'coiffure' ? entreeDe('gardeRobe', id, cat)?.kind !== 'coiffure' : !pieceRacine(id, cat))
      throw new Error('Clé de garde-robe inconnue dans ' + modele + ' : ' + champ + ' = ' + id);
    if ('defaut' in cle && cle.defaut) {
      if (defaut !== undefined && defaut !== id) throw new Error('Coiffures par défaut concurrentes dans ' + modele);
      defaut = id;
    }
    const groupe = champ === 'coiffure' ? coiffures : pieces;
    if (!groupe.has(id)) groupe.set(id, []);
    if (!masquee) groupe.get(id)!.push(objet);
    objet.visible = false;
  });
  const coiffure = portees.find(({ cle }) => cle.champ === 'coiffure')?.cle.id ?? defaut;
  function montrer(primitives: Mesh[] | undefined, id: string) {
    if (!primitives) throw new Error('Élément de garde-robe absent du GLB de ' + modele + ' : ' + id);
    for (const primitive of primitives) primitive.visible = true;
  }
  if (coiffure) montrer(coiffures.get(coiffure), coiffure);
  for (const { cle } of portees) {
    if (cle.champ === 'piece') montrer(pieces.get(cle.id) ?? (cle.racine ? pieces.get(cle.racine) : undefined), cle.id);
  }
  return { coiffures: [...coiffures.keys()], pieces: [...pieces.keys()] };
}

/** Le demi-angle (rad) de chaque articulation d'un corps assis, autour de x puis de z. */
const ASSIS: Readonly<Record<Assise['sur'], Readonly<Record<string, { x: number; z: number }>>>> = {
  selle: {
    thigh_L: { x: -0.52, z: -0.3 }, thigh_R: { x: -0.52, z: 0.3 },
    knee_L: { x: 0.62, z: 0 }, knee_R: { x: 0.62, z: 0 },
    shoulder_L: { x: -0.2, z: 0 }, shoulder_R: { x: -0.2, z: 0 },
  },
  siege: {
    thigh_L: { x: -0.76, z: -0.07 }, thigh_R: { x: -0.76, z: 0.07 },
    knee_L: { x: 0.74, z: 0 }, knee_R: { x: 0.74, z: 0 },
    shoulder_L: { x: -0.26, z: 0 }, shoulder_R: { x: -0.26, z: 0 },
  },
};
/** Ce que le bassin (m) garde d'épaisseur entre le siège et la hanche. */
const ASSIETTE_M = 0.1;
/** Ce qu'un corps couché (m) garde entre le lit et l'axe de son dos. */
const EPAISSEUR_DU_DOS_M = 0.11;

function asseoir(repos: AnimationClip, sur: Assise['sur']) {
  return new AnimationClip('assis-' + sur, repos.duration, repos.tracks.map((piste) => {
    const articulation = piste.name.endsWith('.quaternion') ? ASSIS[sur][piste.name.split('.')[0]] : undefined;
    return articulation ? new QuaternionKeyframeTrack(piste.name, [0], new Quaternion()
      .setFromEuler(new Euler(2 * articulation.x, 0, 2 * articulation.z, 'ZXY')).toArray()) : piste;
  }));
}

const postures = new WeakMap<AnimationClip, Partial<Record<PostureDebout | 'detendue-droite', AnimationClip>>>();

function debout(repos: AnimationClip, { id, posture = POSTURE_PAR_DEFAUT }: Figure) {
  const variantes = postures.get(repos) ?? {};
  postures.set(repos, variantes);
  const attentive = posture === 'attentive';
  const droite = !attentive && hash32(id, 'cote') >= 2 ** 31;
  const miroir = droite ? -1 : 1;
  const variante = droite ? 'detendue-droite' : posture;
  return variantes[variante] ??= new AnimationClip(variante, repos.duration, repos.tracks.map((piste) => {
    const os = piste.name.split('.')[0];
    if (!piste.name.endsWith('.quaternion') || !/^(chest|(shoulder|elbow|wrist)_[LR])$/.test(os)) return piste;
    const copie = piste.clone(), rotation = new Quaternion(), correction = new Quaternion(), angles = new Euler(0, 0, 0, 'YXZ');
    const flechi = os.endsWith(droite ? '_R' : '_L'), signe = os.endsWith('_L') ? 1 : -1;
    const coude = attentive ? -1.96 : -0.97;
    for (const [i, temps] of piste.times.entries()) {
      const cycle = temps * 2 * Math.PI / repos.duration + (flechi ? 0 : 1.2);
      const souffle = Math.sin(cycle), flexion = Math.sin(cycle - 0.5);
      if (os === 'chest') {
        if (attentive) angles.set(0, 0.05, 0);
        else angles.set(0.035, -0.035 * miroir, 0.025 * miroir);
      } else if (os.startsWith('shoulder')) {
        if (flechi) angles.set((attentive ? 0.26 : 0.23) + 0.025 * souffle, attentive ? 0.96 : signe * 0.28, attentive ? 0.05 : signe * 0.095);
        else angles.set(0.055 + 0.025 * souffle, signe * 0.09, signe * 0.061);
      } else if (os.startsWith('elbow')) {
        angles.set((flechi ? coude : -0.17) + 0.045 * flexion, 0, 0);
      } else angles.set(0.06 * flexion, attentive && flechi ? 0.65 : signe * 0.09, signe * (0.045 + 0.025 * souffle));
      rotation.fromArray(piste.values, 4 * i).premultiply(correction.setFromEuler(angles)).toArray(copie.values, 4 * i);
    }
    return copie;
  }));
}

/** Réduit `corps` à ce qu'il porte, d'un seul squelette par peau, caché d'un bloc quand il est hors du regard ou derrière les murs. */
function alleger(corps: Object3D, hauteurM: number, cachent: Cachent) {
  const enTrop: Object3D[] = [], squelettes = new Map<Skeleton['boneInverses'], Skeleton>(), sphere = new Sphere(undefined, hauteurM);
  corps.traverse((objet) => {
    if (!(objet instanceof Mesh)) return;
    if (!objet.visible) { enTrop.push(objet); return; }
    if (objet instanceof SkinnedMesh) {
      const { skeleton } = objet, commun = squelettes.get(skeleton.boneInverses);
      if (commun) objet.skeleton = commun;
      else squelettes.set(skeleton.boneInverses, skeleton);
    }
    objet.intersectsFrustum = (regard: Frustum) => {
      sphere.center.copy(corps.position).y += hauteurM / 2;
      return regard.intersectsSphere(sphere) && !cachent(sphere.center, regard);
    };
  });
  for (const objet of enTrop) objet.removeFromParent();
}

export function incarner(modele: Modele, glb: GLTF, fiche: Figure, portees: readonly Portee[], cat: Catalogue, cachent: Cachent) {
  const { hauteur = modele.hauteur, largeurRelative = 1, teteRelative = 1, palette, formesDeTete } = fiche;
  const clipMarche = AnimationClip.findByName(glb.animations, 'marche');
  const clipRepos = AnimationClip.findByName(glb.animations, 'repos');
  if (!clipMarche || !clipRepos) throw new Error('Animations absentes pour ' + modele.id);
  const corps = clone(glb.scene);
  habiller(corps, modele.id + ' pour ' + fiche.id, portees, cat);
  alleger(corps, hauteur, cachent);
  const tete = corps.getObjectByName('head');
  if (!tete) throw new Error('Tête absente du GLB de ' + modele.id);
  tete.updateWorldMatrix(true, false);
  const echelle = hauteur / (modele.hauteur + (teteRelative - 1) * (modele.hauteur - tete.matrixWorld.elements[13]));
  tete.scale.setScalar(teteRelative);
  corps.scale.set(echelle * largeurRelative, echelle, echelle * largeurRelative);
  const absentes = new Set(Object.keys(formesDeTete ?? {}));
  const couleurs = palette ? couleursDuCorps(palette, [clipMarche, clipRepos].some((clip) =>
    clip.tracks.some((piste) => piste.name.includes('.morphTargetInfluences')))) : undefined;
  corps.traverseVisible((objet) => {
    if (!(objet instanceof Mesh)) return;
    objet.receiveShadow = true;
    const { morphTargetDictionary: noms, morphTargetInfluences: influences } = objet;
    if (formesDeTete && noms && influences) {
      for (const [nom, i] of Object.entries(noms)) {
        if (!estFormeDeTete(nom) || i >= influences.length) continue;
        influences[i] = formesDeTete[nom] ?? 0;
        absentes.delete(nom);
      }
    }
    if (couleurs) objet.geometry = couleurs.appliquer(objet.geometry, influences);
  });
  if (absentes.size) {
    couleurs?.demonter();
    throw new Error('Formes de tête absentes du GLB de ' + modele.id + ' : ' + [...absentes].join(', '));
  }
  const mouvement = new AnimationMixer(corps);
  const marche = mouvement.clipAction(clipMarche);
  const repos = mouvement.clipAction(debout(clipRepos, fiche));
  const phase = hash32(fiche.id, 'repos') / 2 ** 32 * clipRepos.duration;
  repos.timeScale = 0.94 + 0.12 * hash32(fiche.id, 'cadence') / 2 ** 32;
  repos.play();
  repos.time = phase;
  const assis = { selle: mouvement.clipAction(asseoir(clipRepos, 'selle')), siege: mouvement.clipAction(asseoir(clipRepos, 'siege')) };
  const hanche = corps.getObjectByName('thigh_L');
  if (!hanche) throw new Error('Hanche absente du GLB de ' + modele.id);
  let action = repos;
  return {
    corps,
    /** Pose le corps en `x`, `y`, `z`, tourné vers `cap`, sur ce qui le porte. */
    poser(x: number, y: number, z: number, cap: number, { assise, couche }: Repos) {
      corps.rotation.set(couche === undefined ? 0 : -Math.PI / 2, cap, 0, 'YXZ');
      if (couche === undefined) corps.position.set(x, y + (assise ? assise.hautM + (ASSIETTE_M - hanche.position.y) * echelle : 0), z);
      else corps.position.set(x + Math.sin(cap) * hauteur / 2, y + couche + EPAISSEUR_DU_DOS_M, z + Math.cos(cap) * hauteur / 2);
    },
    jouer(dt: number, pas: number, assise?: Assise) {
      const suivante = assise ? assis[assise.sur] : pas > 0 ? marche : repos;
      if (suivante !== action) {
        action.fadeOut(0.18);
        action = suivante.reset().fadeIn(0.18).play();
        if (action === repos) repos.time = (phase + mouvement.time * repos.timeScale) % clipRepos.duration;
      }
      if (pas > 0 && dt > 0) marche.timeScale = pas * marche.getClip().duration / (modele.distanceParCycle * echelle * dt);
      mouvement.update(dt);
    },
    demonter() {
      mouvement.stopAllAction();
      mouvement.uncacheRoot(corps);
      couleurs?.demonter();
      corps.traverse((objet) => { if (objet instanceof SkinnedMesh) objet.skeleton.dispose(); });
      corps.removeFromParent();
    },
  };
}

export function liberer(glb: GLTF) {
  const textures = new Set<Texture>();
  glb.scene.traverse((objet) => {
    if (!(objet instanceof Mesh)) return;
    if (objet instanceof SkinnedMesh) objet.skeleton.dispose();
    objet.geometry.dispose();
    for (const matiere of [objet.material].flat()) {
      for (const valeur of Object.values(matiere)) if (valeur instanceof Texture) textures.add(valeur);
      matiere.dispose();
    }
  });
  for (const texture of textures) texture.dispose();
}

export function modelesDesHabitants(population: readonly Figure[], catalogue: { modeles: Modele[] }, cat: Catalogue) {
  for (const modele of catalogue.modeles) {
    const groupes = modele.groupesDePieces;
    if (groupes !== undefined && (!Array.isArray(groupes) || !groupes.length || groupes.some((g) =>
      !g || !listeDePieces(g.pieces, cat) || !g.pieces.length || new Set(g.pieces).size !== g.pieces.length
      || (g.obligatoire !== undefined && typeof g.obligatoire !== 'boolean')))) {
      const habitants = population.filter((f) => f.modele === modele.id).map((f) => f.id);
      throw new Error('Groupes de pièces invalides pour ' + [modele.id, ...habitants].join(' · '));
    }
    const formes = modele.formesDeTete;
    if (formes !== undefined && (!Array.isArray(formes) || !formes.every(estFormeDeTete) || new Set(formes).size !== formes.length)) {
      throw new Error('Catalogue des formes de tête invalide pour ' + modele.id);
    }
  }
  return new Map(catalogue.modeles.map((m) => [m.id, m]));
}

export function verifierHabitant(fiche: Figure, modeles: ReadonlyMap<string, Modele>, cat: Catalogue) {
  const { palette, coiffure, pieces, variantesPieces } = fiche;
  const choix = lireCoiffureEtPieces({ coiffure, pieces, variantesPieces }, cat);
  if (!choix.ok) {
    const raisons = choix.fautes.map((f) => f.chemin.join('.') + ' : ' + f.message);
    throw new Error('Garde-robe invalide pour ' + fiche.id + ' : ' + raisons.join(' · '));
  }
  const portees = porteesDeCoiffureEtPieces(choix.valeur, cat);
  if (palette !== undefined && (!estObjet(palette)
    || Object.entries(palette).some(([nom, couleur]) => !EMPLACEMENTS.includes(nom)
      || typeof couleur !== 'string' || !/^#[0-9a-f]{6}$/i.test(couleur)))) {
    throw new Error('Palette invalide pour ' + fiche.id);
  }
  for (const part of ['largeurRelative', 'teteRelative'] as const) {
    const valeur = fiche[part];
    if (valeur !== undefined && (!Number.isFinite(valeur) || valeur <= 0)) throw new Error(part + ' invalide pour ' + fiche.id);
  }
  if (fiche.posture !== undefined && !estPostureDebout(fiche.posture)) throw new Error('Posture invalide pour ' + fiche.id);
  const modele = modeles.get(fiche.modele);
  if (!modele) throw new Error('Modèle inconnu pour ' + fiche.id);
  if (fiche.formesDeTete !== undefined) {
    const formes = formesDeTeteSchema.safeParse(fiche.formesDeTete);
    if (!formes.success) throw new Error('Formes de tête invalides pour ' + fiche.id + ' : ' + formes.error.message);
  }
  const refus = incompatibiliteDuModele(fiche.id, modele, portees, fiche.formesDeTete);
  if (refus) throw new Error(refus);
  return { modele, portees };
}

export function cheminDuModele(base: string, modele: Modele) {
  return base + '/habitants/' + modele.fichier + (modele.sha256 ? '?v=' + modele.sha256 : '');
}

export async function gardeRobeDuModele(base: string, modele: Modele, cat: Catalogue) {
  const glb = await new GLTFLoader().loadAsync(cheminDuModele(base, modele));
  try {
    return habiller(glb.scene, modele.id, [], cat);
  } finally {
    liberer(glb);
  }
}
