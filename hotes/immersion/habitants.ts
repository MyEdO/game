import {
  AnimationClip, AnimationMixer, BufferAttribute, BufferGeometry, Color, ColorManagement, Euler, type Frustum, Group, Mesh, Quaternion, QuaternionKeyframeTrack, type Skeleton, SkinnedMesh, Sphere,
  Texture, Vector3, type Object3D, type PerspectiveCamera,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  carreDeLaDistanceAuSegment, entreeDe, estFormeDeTete, formesDeTeteSchema, horaireDeVilleActif, lireCoiffureEtPieces,
  pieceRacine, porteesDeCoiffureEtPieces, RAYON_DE_L_OEIL_M, type Assise, type Catalogue, type CoiffureEtPieces, type EmploiEnArmes, type FormesDeTete,
  type Palette, type Portee,
} from '../../src/noyau/index';
import { hash32 } from '../../src/lib/hash';
import { dansLeGroupe, estPostureDebout, incompatibiliteDuModele, POSTURE_PAR_DEFAUT, type PostureDebout } from '../../src/lib/tenueDesHabitants';
import { estObjet } from '../../src/lib/objet.mjs';
import { outilDeScene } from '../kit/piecesDeScene';
import type { AdresseDeVille } from './adresses';
import { entendreLesAppels } from './appels';
import type { Compiler } from './prechauffe';
import { journeeDe, lireLesEvenements, lireLesMoments, seTient, type EvenementDeVille, type Moment } from './evenements';
import { lireAuReleve, lireLeReleve } from './releve';

type Point = { x: number; z: number };
type Pose = Point & { lacet?: number };
export interface Habitant extends CoiffureEtPieces {
  id: string;
  nom: string;
  metier: string;
  modele: string;
  hauteur?: number;
  palette?: Palette;
  formesDeTete?: FormesDeTete;
  posture?: PostureDebout;
  largeurRelative?: number;
  /** La taille de la tête, en part de celle d'un adulte de même hauteur : un enfant l'a plus grosse. */
  teteRelative?: number;
  horaires: unknown;
  service?: string;
  emploi?: EmploiEnArmes;
  repliques: string[];
  /** Ce qu'il crie à qui passe. */
  appel?: string;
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
/** Ce que le visiteur écoute : l'habitant `avec` qui lui parle, ou un récit que nul ne dit. */
export interface Parole { avec?: string }

/** Un habitant de la ville montée : ses heures, et où il se tient, `null` hors d'elles. */
export interface Presence { fiche: Habitant; horaires: readonly Moment[]; ici: Point | null }

/** Le `rang`-ième habitant en armes d'un poste y est-il encore (`tientSonPoste`). MyEdO/game#7672 */
export type PresenceAuPoste = (emploi: EmploiEnArmes, rang: number) => boolean;

interface Options {
  compiler: Compiler;
  cat: Catalogue;
  habitants?: Habitant[];
  adresses: readonly AdresseDeVille[];
  seuils: ReadonlySet<string>;
  stationnement: (x: number, z: number) => boolean;
  origine: Point;
  minute: () => number;
  libre: (x: number, z: number) => boolean;
  passe: (de: Point, vers: Point) => boolean;
  /** Les points du chemin de `de` à `vers`, `de` exclu, cherché par à-coups ; aucun s'il n'en est pas. */
  chemin: (de: Point, vers: Point) => Generator<void, Point[]>;
  vueDegagee: (de: Lieu, vers: Lieu, hauteurM: number) => boolean;
  arriveeLibre?: (x: number, z: number) => Point;
  /** La cote du sol, ou du plancher qu'on foule depuis `depuis`. */
  sol: (x: number, z: number, depuis?: number) => number;
  /** L'altitude (m) où ce sol se dessine. */
  altitude: (x: number, z: number) => number;
  /** Les murs cachent à `regard` ce qui se tient autour de `point`. */
  cachent: (point: Vector3, regard: Frustum) => boolean;
  auPoste?: PresenceAuPoste;
  /** Le visiteur aborde cet habitant, à l'adresse où il se tient, ou l'adresse que nul ne tient. */
  aborder: (habitant: Habitant | undefined, adresse: AdresseDeVille | undefined) => void;
  /** Ce que l'on peut faire à cette adresse sans y trouver personne : vrai s'il y a quoi que ce soit. */
  sOffre?: (adresse: AdresseDeVille) => boolean;
}

/** À quelle distance (m) de son arrivée une adresse que nul ne tient s'aborde. */
const DEVANT_L_ADRESSE_M = 4;
const ECART_PIETONS_M = 2 * RAYON_DE_L_OEIL_M;
/** L'écart (m) au-delà duquel la cote d'un poste n'est pas celle du sol où l'on marche : les planches d'un échafaudage. */
const ECART_DU_PLANCHER_M = 0.6;
/** L'allure (m/s) d'un habitant qui marche. */
const VITESSE_M_S = 1.28;
/** L'écart (m) d'une file, d'un marcheur au suivant, et celui au-delà duquel il cherche son chemin pour la rejoindre. */
const ECART_DE_LA_FILE_M = 1.2, RATTRAPAGE_M = 2;
const RECHERCHE_PAR_IMAGE_MS = 2;
/** Un point, la cote du plancher où l'on s'y tient s'il n'est pas de plain-pied avec la rue, et l'assise si l'on s'y assied. */
type Lieu = Point & { solM?: number; assise?: Assise };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function preparerLesArrets({ libre, passe, arriveeLibre, seuils, stationnement }: Options) {
  const reserves: Point[] = [];
  function ancrer(pose: Pose, angleLibre: number, fixe: boolean, auSeuil: boolean) {
    const admissible = auSeuil ? stationnement : libre;
    const rayonMax = auSeuil ? 12 : fixe ? 3.5 : 10;
    const oriente = pose.lacet !== undefined;
    const angle = pose.lacet === undefined ? angleLibre : pose.lacet * Math.PI / 180;
    const origine = (fixe || oriente) && arriveeLibre ? arriveeLibre(pose.x, pose.z) : pose;
    for (let r = fixe ? 1.9 : 3; r <= rayonMax; r += 0.7) {
      const n = Math.ceil(2 * Math.PI * r / 0.72);
      for (let k = 0; k < n; k++) {
        const ecart = oriente ? (k % 2 ? -1 : 1) * (0.24 + Math.floor(k / 2) * 2 * Math.PI / n) : k * 2 * Math.PI / n;
        const a = angle + ecart;
        const point = { x: origine.x + Math.sin(a) * r, z: origine.z - Math.cos(a) * r };
        if (admissible(point.x, point.z) && reserves.every((p) => distance(p, point) > 1.1) && (!(fixe || oriente) || passe(origine, point))) {
          reserves.push(point);
          return { ...point, cap: Math.atan2(origine.x - point.x, origine.z - point.z) };
        }
      }
    }
    return undefined;
  }
  return (i: number, horaires: readonly Moment[]) => {
    for (const { tournee } of horaires) for (const pose of tournee) {
      if (pose.poste) reserves.push(pose);
    }
    const parcours = new Map<string, Point & { cap: number }>();
    return ({ tournee }: Moment, disponible: (p: Lieu) => boolean) => {
      const etapes: (Lieu & { cap: number })[] = [];
      const fixe = tournee.length === 1;
      for (const [j, pose] of tournee.entries()) {
        if (pose.poste) {
          if (!disponible(pose)) return undefined;
          const angle = pose.lacet * Math.PI / 180;
          etapes.push({ x: pose.x, z: pose.z, solM: pose.solM, assise: pose.assise, cap: Math.atan2(Math.sin(angle), -Math.cos(angle)) });
          continue;
        }
        const auSeuil = pose.adresse !== undefined && seuils.has(pose.adresse);
        const cle = pose.x + ',' + pose.z + (auSeuil ? '/seuil' : '');
        let point = parcours.get(cle);
        if (!point) {
          point = ancrer(pose, fixe ? 0.43 : i + j * 2, fixe, auSeuil);
          if (!point) return undefined;
          parcours.set(cle, point);
        }
        etapes.push(point);
      }
      return etapes;
    };
  };
}

/** L'écart (m) de deux pas retenus. */
const PAS_M = 0.2;

/** Les pas de qui mène une file, du plus ancien au dernier ; vides tant qu'il n'en a pas fait. */
function suivreLaTrace({ libre, passe }: Pick<Options, 'libre' | 'passe'>) {
  let pas: Point[] = [];
  return {
    /** Il se tient en `ici` ; `longueurM` : ce que la file couvre derrière lui, d'abord rangée en ligne droite où la rue le permet. */
    noter(ici: Point & { cap: number }, longueurM: number) {
      const dernier = pas[pas.length - 1];
      if (!dernier) {
        for (let k = 0; k < 16 && !pas.length; k++) {
          const a = ici.cap + Math.PI + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8;
          const queue = { x: ici.x + Math.sin(a) * longueurM, z: ici.z + Math.cos(a) * longueurM };
          if (libre(queue.x, queue.z) && passe(queue, ici)) pas = [queue];
        }
      }
      if (dernier && distance(dernier, ici) < PAS_M) return;
      pas.push({ x: ici.x, z: ici.z });
      if (pas.length > 2 + 2 * longueurM / PAS_M) pas.shift();
    },
    /** Le point de ses pas à `d` mètres derrière `ici`. */
    derriere(ici: Point, d: number): Point | undefined {
      let avant = ici, reste = d;
      for (let i = pas.length - 1; i >= 0; i--) {
        const l = distance(avant, pas[i]);
        if (l >= reste) return { x: avant.x + (pas[i].x - avant.x) * reste / (l || 1), z: avant.z + (pas[i].z - avant.z) * reste / (l || 1) };
        reste -= l;
        avant = pas[i];
      }
      return undefined;
    },
    oublier() { pas = []; },
  };
}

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

function asseoir(repos: AnimationClip, sur: Assise['sur']) {
  return new AnimationClip('assis-' + sur, repos.duration, repos.tracks.map((piste) => {
    const articulation = piste.name.endsWith('.quaternion') ? ASSIS[sur][piste.name.split('.')[0]] : undefined;
    return articulation ? new QuaternionKeyframeTrack(piste.name, [0], new Quaternion()
      .setFromEuler(new Euler(2 * articulation.x, 0, 2 * articulation.z, 'ZXY')).toArray()) : piste;
  }));
}

const postures = new WeakMap<AnimationClip, Partial<Record<PostureDebout | 'detendue-droite', AnimationClip>>>();

function debout(repos: AnimationClip, { id, posture = POSTURE_PAR_DEFAUT }: Habitant) {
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
function alleger(corps: Object3D, hauteurM: number, cachent: Options['cachent']) {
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

function incarner(modele: Modele, glb: GLTF, fiche: Habitant, portees: readonly Portee[], { cat, cachent }: Pick<Options, 'cat' | 'cachent'>) {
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
    /** Ce que le corps monte (m) pour s'asseoir à `hautM`. */
    monteeM: (hautM: number) => hautM + (ASSIETTE_M - hanche.position.y) * echelle,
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

function liberer(glb: GLTF) {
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

export function modelesDesHabitants(population: Habitant[], catalogue: { modeles: Modele[] }, cat: Catalogue) {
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

export function verifierHabitant(fiche: Habitant, modeles: ReadonlyMap<string, Modele>, cat: Catalogue) {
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

function cheminDuModele(base: string, modele: Modele) {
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

export async function installerLesHabitants(racine: HTMLElement, camera: PerspectiveCamera, monde: Group, base: string, signal: AbortSignal, options: Options) {
  const population = options.habitants ?? await lireLeReleve<Habitant[]>(base + '/habitants.json', signal);
  const catalogue = population.length
    ? await lireLeReleve<{ modeles: Modele[] }>(base + '/habitants/index.json', signal) : { modeles: [] };
  signal.throwIfAborted();
  const adresses = new Map(options.adresses.map((a) => [a.id, a]));
  const evenements = lireLesEvenements(await lireAuReleve<EvenementDeVille[]>(base + '/evenements.json', signal) ?? [], adresses);
  signal.throwIfAborted();
  const modeles = modelesDesHabitants(population, catalogue, options.cat);
  const { libre, passe, sol, altitude, origine, cat } = options;
  const preparer = preparerLesArrets(options);
  /** La cote du sol sous un habitant, ou celle de son poste quand elle s'en écarte. */
  const solSous = ({ x, z, solM }: Lieu) => {
    const cote = sol(x, z, solM);
    return solM !== undefined && Math.abs(cote - solM) > ECART_DU_PLANCHER_M ? solM : cote;
  };
  const comptes = new Map<string, number>();
  const rangAuPoste = ({ emploi }: Habitant) => {
    if (!emploi || emploi.chef) return 0;
    const cle = `${emploi.lieu}/${emploi.poste}`, rang = comptes.get(cle) ?? 0;
    comptes.set(cle, rang + 1);
    return rang;
  };
  const voisins = population.map((fiche, i) => {
    const { modele, portees } = verifierHabitant(fiche, modeles, cat);
    const horaires = journeeDe(fiche.id, lireLesMoments(fiche.id, fiche.horaires, adresses, evenements));
    return {
      fiche, modele, portees, horaires, i, rang: rangAuPoste(fiche), arrets: preparer(i, horaires),
      horaire: undefined as Moment | undefined,
      adresse: undefined as AdresseDeVille | undefined,
      etapes: [] as (Lieu & { cap: number })[],
      place: false, orientation: 0, recherche: undefined as ReturnType<Options['chemin']> | undefined,
      position: { x: 0, z: 0, cap: 0 } as Lieu & { cap: number }, arret: -1, but: 0, reprise: 0,
      chemin: [] as Point[], trace: suivreLaTrace(options), attente: i % 7, bloque: 0,
      charge: 'aCharger' as 'aCharger' | 'enCours' | 'pret' | 'echec',
      acteur: undefined as ReturnType<typeof incarner> | undefined,
    };
  });
  type Voisin = typeof voisins[number];
  function occupeParUnAutre(v: Voisin, p: Point) {
    return voisins.some((autre) => autre !== v && autre.place && distance(autre.position, p) < 0.74
      && !(v.horaire?.enFile && autre.horaire?.enFile && autre.horaire.evenement === v.horaire.evenement));
  }
  /** Ceux qui vont la même tournée que `v` en ce moment, dans l'ordre du relevé : le premier mène. */
  const file = (v: Voisin): Voisin[] => !v.horaire?.enFile ? [v]
    : voisins.filter((autre) => autre.horaire?.enFile && autre.horaire.evenement === v.horaire!.evenement);
  function posteLibre(v: Voisin, p: Lieu, oeil: Point) {
    return (p.solM !== undefined || p.assise !== undefined || libre(p.x, p.z)) && distance(p, oeil) >= ECART_PIETONS_M && !occupeParUnAutre(v, p);
  }
  function rejoindreEtape(v: Voisin, arret: number) {
    v.arret = arret;
    const { x, z, cap, assise, solM } = v.etapes[arret];
    Object.assign(v.position, { x, z, cap, assise, solM });
  }
  function placer(v: Voisin, arret: number) {
    rejoindreEtape(v, arret);
    v.place = true;
    v.orientation = v.position.cap;
    v.chemin = [];
    v.bloque = 0;
  }
  const vie = new AbortController();
  const chargeur = new GLTFLoader();
  type Chargement = { promesse?: Promise<GLTF>; delaiMs: number; repriseMs: number };
  const charges = new Map<string, Chargement>();
  const scene = new Group();
  monde.add(scene);
  let interactionsSuspendues = false;
  function charger(v: Voisin) {
    const { modele } = v;
    const charge: Chargement = charges.get(modele.id) ?? { delaiMs: 0, repriseMs: 0 };
    if (!charge.promesse) {
      if (performance.now() < charge.repriseMs) return;
      charge.promesse = chargeur.loadAsync(cheminDuModele(base, modele));
      charges.set(modele.id, charge);
      void charge.promesse.catch((erreur: unknown) => {
        if (vie.signal.aborted) return;
        delete charge.promesse;
        charge.delaiMs = Math.min(30_000, charge.delaiMs ? charge.delaiMs * 2 : 1_000);
        charge.repriseMs = performance.now() + charge.delaiMs;
        console.error('Chargement du modèle ' + modele.id, erreur);
      });
    }
    v.charge = 'enCours';
    void charge.promesse.then(async (glb) => {
      if (vie.signal.aborted) return;
      const acteur = incarner(modele, glb, v.fiche, v.portees, options);
      try {
        await options.compiler(acteur.corps);
        if (vie.signal.aborted) return;
        acteur.corps.visible = false;
        acteur.corps.rotation.y = v.orientation;
        scene.add(acteur.corps);
        v.acteur = acteur;
        v.charge = 'pret';
      } finally {
        if (!v.acteur) acteur.demonter();
      }
    }, () => {
      if (!vie.signal.aborted) v.charge = 'aCharger';
    }).catch((erreur: unknown) => {
      if (vie.signal.aborted) return;
      v.charge = 'echec';
      console.error('Création de ' + v.fiche.id, erreur);
    });
  }

  const invitation = document.createElement('div');
  Object.assign(invitation.style, { position: 'absolute', bottom: '10%', left: '50%', transform: 'translateX(-50%)', zIndex: '2', whiteSpace: 'nowrap' });
  invitation.className = 'en-scene gs-commandes';
  racine.append(invitation);
  const tenues = new Set(population.map((h) => h.service));
  const sansTenancier = options.sOffre ? options.adresses.filter((a) => a.service !== undefined && !tenues.has(a.service)) : [];
  let proche: Voisin | undefined, devant: AdresseDeVille | undefined, interlocuteur: Voisin | undefined, enParole = false;
  /** L'adresse que nul ne tient et devant laquelle se tient le visiteur, la plus proche de `oeil`. */
  const adresseDevant = (oeil: Point) => sansTenancier.filter(({ arrivee: a }) => distance(a, oeil) < DEVANT_L_ADRESSE_M && Math.abs(camera.position.y - sol(a.x, a.z) - 1.55) < 1.3)
    .sort((a, b) => distance(a.arrivee, oeil) - distance(b.arrivee, oeil))[0];
  /** Propose de parler à `v`, sinon de s'arrêter à l'adresse `a` si elle s'offre. */
  function proposer(v?: Voisin, a?: AdresseDeVille) {
    if (proche === v && devant === a) return;
    const offerte = !v && !!a && options.sOffre!(a);
    proche = v;
    devant = a;
    invitation.innerHTML = v ? outilDeScene({ nom: 'Parler à ' + v.fiche.nom, touche: 'T', attrs: 'data-parler' }) : offerte ? outilDeScene({ nom: a.nom, touche: 'T', attrs: 'data-approcher' }) : '';
  }
  /** Garde devant le visiteur l'habitant à qui il parle, et n'en propose pas d'autre. */
  function tenir(parole: Parole | null) {
    enParole = !!parole;
    interlocuteur = parole?.avec === undefined ? undefined : voisins.find((v) => v.fiche.id === parole.avec);
    if (enParole) proposer();
  }
  function parler() {
    if (interactionsSuspendues || enParole || !invitation.firstElementChild || !invitation.getClientRects().length) return;
    if (document.pointerLockElement) document.exitPointerLock();
    options.aborder(proche && { ...proche.fiche, repliques: proche.horaire?.repliques ?? proche.fiche.repliques }, proche ? proche.adresse : devant);
  }
  invitation.onclick = parler;
  invitation.onpointerdown = invitation.onpointerup = (e) => e.stopPropagation();
  window.addEventListener('keydown', (event) => {
    if (interactionsSuspendues || !racine.isConnected || !racine.getClientRects().length) return;
    if (event.code !== 'KeyT' || !invitation.firstElementChild || event.repeat || event.ctrlKey || event.metaKey || event.altKey
        || (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable]'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    parler();
  }, { capture: true, signal: vie.signal });

  let curseur = 0;
  function avancerUneRecherche() {
    for (let i = 0; i < voisins.length; i++) {
      const v = voisins[curseur];
      curseur = (curseur + 1) % voisins.length;
      if (!v.recherche) continue;
      const debut = performance.now();
      let suite = v.recherche.next();
      while (!suite.done && performance.now() - debut < RECHERCHE_PAR_IMAGE_MS) suite = v.recherche.next();
      if (suite.done) {
        v.chemin = suite.value;
        if (!v.chemin.length) v.attente = 5;
        v.recherche = undefined;
      }
      break;
    }
  }
  function actualiserLesHoraires(minute: number, dt: number, oeil: Point, portee: number) {
    let prochain: Voisin | undefined, prioritaire = false;
    for (const v of voisins) {
      if (v === interlocuteur) continue;
      const { emploi } = v.fiche;
      const horaire = emploi && options.auPoste?.(emploi, v.rang) === false ? undefined : horaireDeVilleActif(v.horaires, minute);
      if (v.horaire !== horaire) {
        if (v.horaire) v.attente = 0;
        v.horaire = horaire;
        v.recherche = undefined;
        v.adresse = undefined;
        v.etapes = [];
        v.chemin = [];
        v.bloque = v.reprise = 0;
        v.trace.oublier();
        if (!horaire) v.place = false;
      }
      if (!horaire || v.etapes.length) continue;
      v.reprise = Math.max(0, v.reprise - dt);
      if (v.reprise || prioritaire) continue;
      const ici = v.place ? distance(v.position, oeil) <= portee : horaire.tournee.some((p) => distance(p, oeil) <= portee);
      if (!prochain || ici) {
        prochain = v;
        prioritaire = ici;
      }
    }
    if (!prochain?.horaire) return;
    const v = prochain, horaire = prochain.horaire, [chef] = file(v);
    if (chef !== v) {
      v.etapes = chef.etapes;
      v.reprise = v.etapes.length ? 0 : 1;
      return;
    }
    const etapes = v.arrets(horaire, (p) => posteLibre(v, p, oeil));
    if (!etapes || (!v.place && occupeParUnAutre(v, etapes[v.i % etapes.length]))) {
      v.reprise = 5;
      return;
    }
    v.etapes = etapes;
    v.adresse = horaire.tournee.map((p) => p.adresse && adresses.get(p.adresse))
      .find((a): a is AdresseDeVille => !!a && !!v.fiche.service && a.service === v.fiche.service);
    if (!v.place) placer(v, v.i % etapes.length);
    else {
      v.arret = etapes.findIndex((p) => distance(v.position, p) < 0.001);
      if (v.arret >= 0) rejoindreEtape(v, v.arret);
    }
  }
  /** Met `v` dans les pas de qui mène sa file : à sa place dès qu'il y en a une, sinon en marche vers elle ; rend ce qu'il avance. */
  function suivreLaFile(v: Voisin, chef: Voisin, rang: number, dt: number, oeil: Point): number {
    const but = chef.place ? chef.trace.derriere(chef.position, rang * ECART_DE_LA_FILE_M) : undefined, { position } = v;
    if (!but) return 0;
    if (!v.place) {
      if (!posteLibre(v, but, oeil)) return 0;
      Object.assign(position, but, { cap: Math.atan2(chef.position.x - but.x, chef.position.z - but.z), assise: undefined, solM: undefined });
      v.place = true;
      v.orientation = position.cap;
      return 0;
    }
    const d = distance(position, but);
    if (d > RATTRAPAGE_M || (d && !passe(position, but))) {
      if (!v.recherche && !v.chemin.length && !v.attente) v.recherche = options.chemin(position, but);
      return 0;
    }
    v.recherche = undefined;
    v.chemin = [];
    const montant = Math.min(d, dt * 1.6 * VITESSE_M_S);
    const suivant = { x: position.x + (but.x - position.x) * montant / (d || 1), z: position.z + (but.z - position.z) * montant / (d || 1) };
    if (montant < 0.002 || distance(oeil, suivant) < Math.min(distance(oeil, position), ECART_PIETONS_M)) return 0;
    Object.assign(position, suivant, { cap: Math.atan2(but.x - position.x, but.z - position.z) });
    return montant;
  }
  const buste = new Vector3(), rue = entendreLesAppels(racine, camera);
  function masquer(v: Voisin) {
    if (v.charge === 'echec') v.charge = 'aCharger';
    if (!v.acteur?.corps.visible) return false;
    v.acteur.corps.visible = false;
    return true;
  }
  function avancer(delta: number) {
    if (vie.signal.aborted) return false;
    const dt = Math.min(0.1, delta);
    const oeil = { x: camera.position.x + origine.x, z: camera.position.z + origine.z };
    const portee = Math.min(300, Math.max(75, 6 * camera.position.y));
    actualiserLesHoraires(options.minute(), dt, oeil, portee);
    let candidat: Voisin | undefined, rayon = 3.5, modifier = false;
    const crieurs: Parameters<typeof rue.avancer>[1][number][] = [];
    if (!interactionsSuspendues) camera.updateMatrixWorld();
    for (const v of voisins) {
      const { fiche, position, etapes } = v;
      const [chef, ...suite] = v.horaire && etapes.length ? file(v) : [v], enSuite = chef !== v;
      let pas = enSuite && v !== interlocuteur ? suivreLaFile(v, chef, 1 + suite.indexOf(v), dt, oeil) : 0;
      if (!v.place || !v.horaire) {
        if (masquer(v)) modifier = true;
        continue;
      }
      v.attente = Math.max(0, v.attente - dt);
      const enParole = v === interlocuteur;
      if (!enParole && !enSuite && etapes.length && !v.recherche && !v.chemin.length && !v.attente && (etapes.length > 1 || v.arret === -1)) {
        v.but = (v.arret + 1) % etapes.length;
        v.recherche = options.chemin(position, etapes[v.but]);
      }
      const d = distance(position, oeil);
      const aPortee = !interactionsSuspendues && d < 3.5 && Math.abs(camera.position.y - solSous(position) - 1.55) < 1.3;
      const cible = enParole ? undefined : v.chemin[0];
      if (cible) {
        const dx = cible.x - position.x, dz = cible.z - position.z;
        const longueur = Math.hypot(dx, dz);
        position.cap = Math.atan2(dx, dz);
        const montant = Math.min(longueur, dt * VITESSE_M_S * Math.max(0, Math.cos(position.cap - v.orientation)));
        const suivant = { x: position.x + dx * montant / (longueur || 1), z: position.z + dz * montant / (longueur || 1) };
        const occupe = (p: Point) => (aPortee && distance(oeil, p) < Math.min(d, ECART_PIETONS_M)) ||
          occupeParUnAutre(v, p);
        if (!passe(position, suivant) || occupe(suivant)) {
          v.bloque += dt;
          if (v.bloque > 0.55) {
            for (const cote of [1, -1]) {
              const ecart = { x: position.x + Math.cos(position.cap) * cote, z: position.z - Math.sin(position.cap) * cote };
              if (!occupe(ecart) && passe(position, ecart) && passe(ecart, cible)) {
                v.chemin.unshift(ecart);
                v.bloque = 0;
                break;
              }
            }
            if (v.bloque > 2) { v.chemin = []; v.attente = 1; v.bloque = 0; }
          }
        } else {
          v.bloque = 0;
          pas = montant;
          if (pas > 0) {
            position.assise = undefined;
            if (position.solM !== undefined) position.solM = sol(suivant.x, suivant.z, position.solM);
          }
          Object.assign(position, suivant);
          if (longueur - montant < 0.001) {
            v.chemin.shift();
            if (!v.chemin.length && !enSuite) {
              rejoindreEtape(v, v.but);
              v.attente = 8;
            }
          }
        }
      }
      if (suite.length && !enSuite) v.trace.noter(position, suite.length * ECART_DE_LA_FILE_M);
      const cap = aPortee && etapes.length && !cible && !pas && !v.horaire.tournee[v.arret]?.poste
        ? Math.atan2(oeil.x - position.x, oeil.z - position.z) : position.cap;
      const angle = cap - v.orientation;
      v.orientation += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * 8));
      const actuel = distance(position, oeil);
      if (actuel > portee) {
        if (masquer(v)) modifier = true;
        continue;
      }
      if (v.charge === 'aCharger') charger(v);
      if (!v.acteur) continue;
      const { corps } = v.acteur;
      corps.visible = true;
      modifier = true;
      corps.rotation.y = v.orientation;
      corps.position.set(position.x - origine.x, solSous(position) + altitude(position.x, position.z)
        + (position.assise ? v.acteur.monteeM(position.assise.hautM) : 0), position.z - origine.z);
      if (aPortee && etapes.length) {
        const hauteurBusteM = (fiche.hauteur ?? v.modele.hauteur) * 0.77;
        buste.copy(corps.position);
        buste.y += hauteurBusteM;
        buste.project(camera);
        if (actuel < rayon && buste.z >= -1 && buste.z <= 1 && Math.abs(buste.x) <= 0.96 && Math.abs(buste.y) <= 0.96
          && options.vueDegagee({ ...oeil, solM: position.solM }, position, Math.min(hauteurBusteM, camera.position.y - sol(oeil.x, oeil.z, position.solM)))) {
          candidat = v;
          rayon = actuel;
        }
      }
      if (fiche.appel && !interactionsSuspendues) crieurs.push({ id: fiche.id, appel: fiche.appel, tete: corps.position.clone().setY(corps.position.y + (fiche.hauteur ?? v.modele.hauteur) + 0.2), distance: actuel });
      v.acteur.jouer(dt, pas, position.assise);
    }
    avancerUneRecherche();
    rue.avancer(dt, crieurs);
    if (!enParole) proposer(candidat, interactionsSuspendues || candidat ? undefined : adresseDevant(oeil));
    return modifier;
  }
  function suspendre(suspendu: boolean) {
    interactionsSuspendues = suspendu;
    if (interactionsSuspendues) proposer();
  }
  function demonter() {
    if (vie.signal.aborted) return;
    vie.abort();
    signal.removeEventListener('abort', demonter);
    invitation.remove();
    rue.demonter();
    scene.removeFromParent();
    for (const v of voisins) {
      v.acteur?.demonter();
      v.acteur = undefined;
    }
    for (const { promesse } of charges.values()) void promesse?.then(liberer, () => undefined);
    charges.clear();
  }
  signal.addEventListener('abort', demonter, { once: true });
  const occupe = (zone: (position: Point) => boolean) => voisins.some((v) => v.place && zone(v.position));
  function passageLibre(de: { x: number; y: number }, vers: { x: number; y: number }, solM: number) {
    const r2 = ECART_PIETONS_M ** 2;
    for (const v of voisins) {
      if (!v.place || !v.horaire || !v.acteur?.corps.visible || Math.abs(solSous(v.position) - solM) >= 1.3) continue;
      const { x, z } = v.position;
      const depart2 = (de.x - x) ** 2 + (de.y - z) ** 2;
      if (carreDeLaDistanceAuSegment({ x, y: z }, de, vers) < Math.min(r2, depart2)) return false;
      if (depart2 < r2 && (vers.x - x) ** 2 + (vers.y - z) ** 2 <= depart2) return false;
    }
    return true;
  }
  const presences = (): Presence[] => voisins.map(({ fiche, horaires, horaire, place, position: { x, z } }) => ({ fiche, horaires, ici: horaire && place ? { x, z } : null }));
  const aLHeure = () => [...evenements.values()].map((e) => ({ ...e, enCours: seTient(e, options.minute()) }));
  return { avancer, suspendre, tenir, demonter, occupe, passageLibre, presences, evenements: aLHeure };
}
