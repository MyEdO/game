/**
 * LES OBJETS RANGÉS D'UNE TENUE (#3319, #3844, #4351) : où se range, sur le corps d'une base, chaque objet que sa
 * composition porte à un emplacement ou tient à une prise que le clip occupe. Un objet se range le +Y de sa prise vers le
 * bas du personnage, son +Z sur la normale sortante de l'emplacement, sa poignée sur l'emplacement ou, au fourreau, le
 * haut de son fourreau ; à plat ; appuyé sur ce qui est porté dessous (`appuyer`) ; en bandoulière s'il pendait jusqu'au
 * sol. Les objets d'un même point s'y posent côte à côte autour de l'axe de l'os, le premier sur le point. Rangé à une
 * case qu'offre une pièce, il suit comme elle le mélange des os de ses `poids`.
 */
import {
  AnimationMixer,
  Box3,
  Euler,
  LoopOnce,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector2,
  Vector3,
  type Bone,
  type Mesh,
  type Object3D,
  type SkinnedMesh,
} from 'three';
import type { Attache, EmplacementOffert, Repere } from '../attache.ts';
import type { ManifesteDeBase } from '../manifesteDeBase.ts';
import type { BaseMontee, Monte, CorpsDeRangement, InstantDeRangement } from '../tenue.ts';
import { chargerScene, type SceneChargee } from './chargement.ts';
import { meshesDuCorps, zoneDe, zoneDeLOs } from './corps.ts';
import { poserFormes, poserLaPose, reposerGabarit, type GabaritPose } from './gabarit.ts';
import { ZONES_DES_MEMBRES } from './gardes/membres.ts';

/** Le côté, en mètres, des cases où un objet rangé se confronte à ce qui est porté dessous. */
const CASE_DE_CONTACT = 0.02;
/** La cote, en mètres, sur la normale sortante, d'où part et où finit la visée de ce qui est porté sous une case. */
const PORTEE_DE_CONTACT = 1;
/** La hauteur, en mètres, sous l'attache d'un objet jusqu'où il s'appuie sur ce qui est porté ; plus bas, il pivote. */
const APPUI_DE_RANGEMENT = 0.05;
/** Le jeu, en mètres, entre un objet rangé et ce qui est porté dessous. */
const JEU_DE_RANGEMENT = 0.005;
/** Le jeu, en mètres, entre deux objets rangés côte à côte au même point. */
const JEU_ENTRE_RANGES = 0.02;
/** Le tour, autour de l'axe de son os, au-delà duquel un objet rangé à côté des précédents passerait de l'autre côté du
 *  corps : il s'empile alors sur eux (#4254). */
const PLACE_DU_POINT = Math.PI / 2;
/** La longueur sous laquelle la position d'un emplacement est sur l'axe de son os. */
const TOLERANCE_DE_NORMALE = 0.001;
/** Sous cette composante avant, l'axe X d'un repère de rangement est latéral. */
const TOLERANCE_LATERALE = 0.1;
/** L'inclinaison d'un objet en bandoulière, son haut vers la droite du personnage. */
const INCLINAISON_EN_BANDOULIERE = Math.PI / 6;
/** Les corrections du tour d'un objet posé à côté du précédent. */
const PASSES_DE_TOUR = 2;
const DROITE_DU_PERSONNAGE = new Vector3(-1, 0, 0);
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

/** Un nœud à mesh d'un objet rangé : la ligne de `montes` qui le monte, son nom glTF, l'élément qui offre son
 *  emplacement (vide si la base l'offre) et l'os de cet emplacement. */
export interface PieceRangee {
  readonly ligne: string;
  readonly mesh: string;
  readonly offrant: string;
  readonly os: string;
}

const matriceDe = ({ position, rotation }: Repere): Matrix4 =>
  new Matrix4().makeRotationFromEuler(new Euler(...rotation, 'XYZ')).setPosition(...position);
const produit = (...matrices: readonly Matrix4[]): Matrix4 => matrices.reduce((p, m) => p.multiply(m), new Matrix4());
const inverse = (m: Matrix4): Matrix4 => m.clone().invert();
const colonne = (m: Matrix4, k: number): Vector3 => new Vector3().setFromMatrixColumn(m, k);
/** La direction `v` tournée par la partie linéaire de `m`. */
const tournee = (m: Matrix4, v: Vector3): Vector3 => v.clone().applyMatrix4(m.clone().setPosition(0, 0, 0));
const tourAutour = (axe: Vector3, angle: number): Matrix4 => new Matrix4().makeRotationAxis(axe, angle);
const decale = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);

/** L'os qui porte `noeud`, `undefined` à la racine. */
function osDe(noeud: Object3D): Bone | undefined {
  let n = noeud.parent;
  while (n && !(n as Bone).isBone) n = n.parent;
  return (n as Bone | null) ?? undefined;
}

/** Les sommets de `mesh`, ses formes posées, par `vers`. */
function sommetsDe(mesh: Mesh, vers: Matrix4): Vector3[] {
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => {
    const v = new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i);
    mesh.geometry.morphAttributes.position?.forEach((forme, k) => {
      const poids = mesh.morphTargetInfluences?.[k] ?? 0;
      if (poids !== 0) v.addScaledVector(new Vector3().fromBufferAttribute(forme, i), poids);
    });
    return v.applyMatrix4(vers);
  });
}

const indicesDe = (mesh: Mesh): readonly number[] =>
  Array.from(mesh.geometry.index?.array ?? mesh.geometry.attributes.position.array.keys(), Number).slice(0, mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count);

/** Ce qui est porté sous un objet : les sommets d'un mesh dans le repère de la base au repos, ses triangles, l'élément qui
 *  le porte (vide pour la base) et, par triangle, le membre qui le porte (`membresDesOs`), `undefined` hors membre. */
interface Porte {
  readonly sommets: readonly Vector3[];
  readonly indices: readonly number[];
  readonly element: string;
  readonly membres: readonly (string | undefined)[];
}

/** Par triangle de `mesh`, l'os qui porte le plus de poids sur ses trois sommets. */
function osDominants(mesh: SkinnedMesh, indices: readonly number[]): string[] {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  return Array.from({ length: indices.length / 3 }, (_, face) => {
    const parts = new Map<number, number>();
    for (let coin = 0; coin < 3; coin++) {
      const i = indices[face * 3 + coin];
      for (let k = 0; k < 4; k++) parts.set(skinIndex.getComponent(i, k), (parts.get(skinIndex.getComponent(i, k)) ?? 0) + skinWeight.getComponent(i, k));
    }
    return mesh.skeleton.bones[[...parts].reduce((fort, part) => (part[1] > fort[1] ? part : fort))[0]].name;
  });
}

/** Les meshes skinnés de `scene` tels que l'élément `element` les porte au repos `repos` des os de la base. */
const portesDe = (scene: SceneChargee, element: string, repos: ReadonlyMap<string, Matrix4>, membres: ReadonlyMap<string, string>): Porte[] =>
  scene.skinnes.map((mesh) => {
    const indices = indicesDe(mesh);
    const vers = produit(repos.get(mesh.skeleton.bones[0].name)!, mesh.skeleton.boneInverses[0], mesh.bindMatrix);
    return { sommets: sommetsDe(mesh, vers), indices, element, membres: osDominants(mesh, indices).map((os) => membres.get(os)) };
  });

/** Par os de la base, le plus haut de ses ancêtres, lui compris, dont la zone est l'une de `ZONES_DES_MEMBRES`. */
function membresDesOs(base: SceneChargee): Map<string, string> {
  const corps = meshesDuCorps(base);
  const zone = (m: Mesh) => { const z = zoneDe(m); return typeof z === 'string' ? z : undefined; };
  const membres = new Map<string, string>();
  base.scene.traverse((n) => {
    if (!(n as Bone).isBone) return;
    const duParent = n.parent ? membres.get(n.parent.name) : undefined;
    const propre = ZONES_DES_MEMBRES.some((z) => z === zoneDeLOs(corps, zone, n.name)) ? n.name : undefined;
    const membre = duParent ?? propre;
    if (membre !== undefined) membres.set(n.name, membre);
  });
  return membres;
}

/** L'axe Z, X ou Y du repère de rangement d'un emplacement `e` posé dans son os : Z, sa normale sortante, hors de l'axe
 *  de l'os, à défaut son avant ; Y, son bas, ôté de sa part sur Z ; X, leur produit. */
function axesDe(e: Matrix4): readonly [Vector3, Vector3, Vector3] {
  const point = colonne(e, 3);
  const sortante = new Vector3(point.x, 0, point.z);
  const z = (sortante.length() > TOLERANCE_DE_NORMALE ? sortante : colonne(e, 2)).normalize();
  const bas = colonne(e, 1).negate();
  const y = bas.addScaledVector(z, -bas.dot(z)).normalize();
  return [y.clone().cross(z), y, z];
}
const rayonDe = (e: Matrix4): number => { const p = colonne(e, 3); return Math.hypot(p.x, p.z); };
const horsDeLAxe = (e: Matrix4): boolean => rayonDe(e) > TOLERANCE_DE_NORMALE;

/** Le repère de rangement de l'emplacement `e`, tourné de `tour` autour de l'axe de l'os ou, sur cet axe, décalé. */
function repereDeRangement(e: Matrix4, tour: number, decalage: number): Matrix4 {
  const tourne = produit(tourAutour(Y, tour), e);
  const [x, y, z] = axesDe(tourne);
  const point = colonne(tourne, 3);
  if (!horsDeLAxe(tourne)) point.addScaledVector(x, decalage);
  return new Matrix4().makeBasis(x, y, z).setPosition(point);
}

/** Le tour d'un objet `decalage` mètres plus loin sur l'axe X de rangement que celui de tour `tour`. */
function tourDeRangement(e: Matrix4, tour: number, decalage: number): number {
  if (!horsDeLAxe(e)) return tour;
  const point = colonne(e, 3);
  return tour + Math.sign(axesDe(e)[0].dot(new Vector3(point.z, 0, -point.x))) * decalage / rayonDe(e);
}

/** L'étendue des azimuts, autour de l'axe de l'os et comptés depuis `depuis`, de `sommets` posés par `pose`. */
function azimuts(sommets: readonly Vector3[], pose: Matrix4, depuis: number): Vector2 {
  const etendue = new Vector2(Infinity, -Infinity);
  for (const sommet of sommets) {
    const p = sommet.clone().applyMatrix4(pose);
    const a = MathUtils.euclideanModulo(Math.atan2(p.x, p.z) - depuis + Math.PI, 2 * Math.PI) - Math.PI;
    etendue.set(Math.min(etendue.x, a), Math.max(etendue.y, a));
  }
  return etendue;
}

/** Un objet au rangement : ses `sommets` à plat, suspendus et tournés dans son repère de rangement, `e` son emplacement
 *  dans l'os au repos `os`, l'élément `offrant` qui l'offre, le `membre` qui le porte, et ce qui est porté dessous. */
interface AuRangement {
  readonly e: Matrix4;
  readonly os: Matrix4;
  readonly sommets: readonly Vector3[];
  readonly portes: readonly Porte[];
  readonly offrant: string;
  readonly membre: string | undefined;
}

/** La plus haute cote de `portes`, par case de `cases` du repère de rangement `repere`, sous `PORTEE_DE_CONTACT` et, pour
 *  la pièce qui offre l'emplacement, sous lui ; un triangle d'un autre membre que celui de l'emplacement ne porte rien. */
function dessusDesCases({ portes, offrant, membre, os }: AuRangement, repere: Matrix4, cases: ReadonlyMap<string, readonly [number, number]>): Map<string, number> {
  const vers = inverse(produit(os, repere));
  const dessus = new Map<string, number>();
  for (const porte of portes) {
    const plafond = offrant !== '' && porte.element === offrant ? 0 : PORTEE_DE_CONTACT;
    const locaux = porte.sommets.map((v) => v.clone().applyMatrix4(vers));
    for (let face = 0; face < porte.indices.length / 3; face++) {
      const duMembre = porte.membres[face];
      if (duMembre !== undefined && duMembre !== membre) continue;
      const [a, b, c] = [0, 1, 2].map((k) => locaux[porte.indices[face * 3 + k]]);
      const aire = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
      if (aire === 0) continue;
      const borne = (k: 'x' | 'y', extreme: (...v: number[]) => number) => extreme(a[k], b[k], c[k]) / CASE_DE_CONTACT - 0.5;
      for (let i = Math.ceil(borne('x', Math.min)); i <= Math.floor(borne('x', Math.max)); i++) {
        for (let j = Math.ceil(borne('y', Math.min)); j <= Math.floor(borne('y', Math.max)); j++) {
          const cle = `${i},${j}`;
          if (!cases.has(cle)) continue;
          const x = (i + 0.5) * CASE_DE_CONTACT, y = (j + 0.5) * CASE_DE_CONTACT;
          const u = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / aire;
          const v = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / aire;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const cote = a.z + u * (b.z - a.z) + v * (c.z - a.z);
          if (cote <= plafond && cote >= -PORTEE_DE_CONTACT) dessus.set(cle, Math.max(dessus.get(cle) ?? -Infinity, cote));
        }
      }
    }
  }
  return dessus;
}

/** Le recul de l'objet sur la normale sortante, sa face arrière à `JEU_DE_RANGEMENT` de ce qui est porté du haut de
 *  l'objet à `APPUI_DE_RANGEMENT` sous son attache, et son pivot autour de l'axe X, le bas vers l'extérieur, pour passer
 *  de même plus bas ; sans rien dessous, ou sous une case qu'une pièce offre, au moins à ce jeu de l'emplacement. */
function appuyer(objet: AuRangement, repere: Matrix4): { recul: number; pivot: number } {
  const cases = new Map<string, readonly [number, number]>();
  const arriere = new Map<string, number>();
  for (const { x, y, z } of objet.sommets) {
    const [i, j] = [Math.floor(x / CASE_DE_CONTACT), Math.floor(y / CASE_DE_CONTACT)];
    const cle = `${i},${j}`;
    cases.set(cle, [i, j]);
    arriere.set(cle, Math.min(arriere.get(cle) ?? Infinity, z));
  }
  const boite = new Box3().setFromPoints([...objet.sommets]);
  const attache = Math.max(boite.min.y, 0);
  const touches = [...dessusDesCases(objet, repere, cases)].map(([cle, cote]) => ({ j: cases.get(cle)![1], manque: cote - arriere.get(cle)! }));
  const sousLeHaut = touches.filter(({ j }) => j * CASE_DE_CONTACT <= attache + APPUI_DE_RANGEMENT).map(({ manque }) => manque);
  const aLEmplacement = JEU_DE_RANGEMENT - boite.min.z;
  const releve = sousLeHaut.length ? Math.max(...sousLeHaut) + JEU_DE_RANGEMENT : aLEmplacement;
  const recul = objet.offrant === '' ? releve : Math.max(releve, aLEmplacement);
  const pivot = Math.max(0, ...touches.flatMap(({ j, manque }) => {
    const y = (j + 0.5) * CASE_DE_CONTACT, reste = manque + JEU_DE_RANGEMENT - recul;
    return y > attache + APPUI_DE_RANGEMENT && y > 0 && reste > 0 ? [Math.atan2(reste, y)] : [];
  }));
  return { recul, pivot };
}

/** Un nœud rigide à ranger : son nom glTF, son repère et celui de chacun de ses meshes dans sa prise d'origine, et s'il
 *  est un fourreau (`extras.fourreau`). */
interface NoeudARanger {
  readonly nom: string;
  readonly dansLaPrise: Matrix4;
  readonly meshes: readonly (readonly [Mesh, Matrix4])[];
  readonly fourreau: boolean;
}

/** Les poses, dans l'os au repos `os`, du repère de prise de chaque objet d'`objets` rangé à l'emplacement `attache`, dans
 *  leur ordre, sur ce qui est porté `portes`. */
function rangerAuPoint(objets: readonly (readonly NoeudARanger[])[], attache: Attache, os: Matrix4, ou: Pick<AuRangement, 'portes' | 'offrant' | 'membre'>): Matrix4[] {
  const e = matriceDe(attache);
  const point = colonne(e, 3);
  const [axeX] = axesDe(e);
  const sens = tournee(os, axeX).z < -TOLERANCE_LATERALE ? -1 : 1;
  const depuis = Math.atan2(point.x, point.z);
  const hauteur = point.clone().applyMatrix4(os).y;
  const droite = tournee(inverse(produit(os, repereDeRangement(e, 0, 0))), DROITE_DU_PERSONNAGE);
  const empiles: Porte[] = [...ou.portes];
  let precedent: { readonly boite: Box3; readonly azimuts: Vector2; readonly tour: number; readonly decalage: number } | null = null;
  return objets.map((noeuds) => {
    const bruts = noeuds.flatMap((n) => n.meshes.flatMap(([m, dansLaPrise]) => sommetsDe(m, dansLaPrise)));
    const poses = (m: Matrix4) => bruts.map((v) => v.clone().applyMatrix4(m));
    const boiteDe = (sommets: readonly Vector3[]) => new Box3().setFromPoints([...sommets]);
    const taille = boiteDe(bruts).getSize(new Vector3());
    const lacet = tourAutour(Y, taille.x >= taille.z ? 0 : Math.PI / 2);
    const fourreaux = noeuds.filter((n) => n.fourreau).flatMap((n) => n.meshes.flatMap(([m, dansLaPrise]) => sommetsDe(m, dansLaPrise)));
    const suspendu = decale(0, fourreaux.length ? -boiteDe(fourreaux).min.y : 0, 0).multiply(lacet);
    const pend = boiteDe(poses(suspendu)).max.y > hauteur;
    const milieu = boiteDe(poses(lacet)).getCenter(new Vector3());
    const aPlat = pend ? produit(tourAutour(Z, Math.PI + Math.sign(droite.x) * INCLINAISON_EN_BANDOULIERE), decale(-milieu.x, -milieu.y, 0), lacet) : suspendu;
    const sommets = poses(aPlat);
    const boite = boiteDe(sommets);
    const poser = (tour: number, decalage: number, portes: readonly Porte[]): Matrix4 => {
      const repere = repereDeRangement(e, tour, decalage);
      const { recul, pivot } = appuyer({ e, os, sommets, ...ou, portes }, repere);
      return produit(repere, tourAutour(X, pivot), decale(0, 0, recul), aPlat);
    };
    let tour = 0, decalage = 0, portes: readonly Porte[] = ou.portes;
    if (precedent) {
      const pas = sens > 0 ? precedent.boite.max.x - boite.min.x + JEU_ENTRE_RANGES : precedent.boite.min.x - boite.max.x - JEU_ENTRE_RANGES;
      decalage = precedent.decalage + pas;
      tour = tourDeRangement(e, precedent.tour, pas);
      for (let passe = 0; passe < PASSES_DE_TOUR && horsDeLAxe(e); passe++) {
        const etendue = azimuts(bruts, poser(tour, decalage, portes), depuis);
        const jeu = JEU_ENTRE_RANGES / rayonDe(e);
        tour += tourDeRangement(e, 0, sens) > 0 ? precedent.azimuts.y + jeu - etendue.x : precedent.azimuts.x - jeu - etendue.y;
      }
      if (Math.abs(tour) > PLACE_DU_POINT) [tour, portes] = [0, empiles];
    }
    const pose = poser(tour, decalage, portes);
    empiles.push(...noeuds.flatMap((n) => n.meshes.map(([m, dansLaPrise]): Porte => ({ sommets: sommetsDe(m, produit(os, pose, dansLaPrise)), indices: indicesDe(m), element: '', membres: [] }))));
    precedent = { boite, azimuts: azimuts(bruts, pose, depuis), tour, decalage };
    return pose;
  });
}

/** Les nœuds rigides de `scene` à reposer d'une prise de la base, `prises` ses repères par os : chacun dans le repère de
 *  la prise dont l'os le porte. Un nœud que porte un autre os reste sous cet os. */
const noeudsARanger = (scene: SceneChargee, prises: ReadonlyMap<string, Attache>): NoeudARanger[] => {
  const noeuds = new Map<Object3D, { readonly nom: string; readonly meshes: Mesh[] }>();
  for (const [mesh, { objet, noeud }] of scene.origines) {
    if ((mesh as SkinnedMesh).isSkinnedMesh) continue;
    noeuds.set(objet, { nom: noeud, meshes: [...(noeuds.get(objet)?.meshes ?? []), mesh] });
  }
  return [...noeuds].flatMap(([objet, { nom, meshes }]) => {
    const os = osDe(objet);
    const prise = os && prises.get(os.name);
    if (!os || !prise) return [];
    const depuis = inverse(produit(os.matrixWorld, matriceDe(prise)));
    return [{
      nom, dansLaPrise: produit(depuis, objet.matrixWorld), fourreau: objet.userData.fourreau === true,
      meshes: meshes.map((m) => [m, produit(depuis, m.matrixWorld)] as const),
    }];
  });
};

/** Un nœud rangé : la pièce qu'il est, sa pose dans l'os de son emplacement et, s'ils le mènent, les `poids` de cet
 *  emplacement ; `sous`, s'il est rangé sous un clip. */
interface NoeudRange extends PieceRangee {
  readonly pose: Matrix4;
  readonly poids: Readonly<Record<string, number>> | undefined;
  readonly sous: (clip: string) => boolean;
}

/** Le premier emplacement de la base `montee` où se range l'élément `element`, tenu à la prise `ligne`. */
const rangementDuTenu = ({ points }: BaseMontee, ligne: string, element: string) =>
  (points.some((p) => p.id === ligne && p.genre === 'prise') ? points.find((p) => p.genre === 'emplacement' && p.elements.includes(element)) : undefined);

/** Les nœuds que la tenue `montes` (par ligne, son élément) range sur la base `montee`, sur le corps de `base` au repos,
 *  ses formes posées : chaque objet porté à un emplacement, et chaque objet tenu à une prise, sous les clips dont le
 *  geste l'occupe (`prisesOccupees`) ou, tenu des deux mains, sous tout clip qui n'est pas dérivé à deux mains. */
function rangerLaTenue(base: SceneChargee, scenes: ReadonlyMap<string, SceneChargee>, montee: BaseMontee, montes: ReadonlyMap<string, string>): NoeudRange[] {
  const repos = new Map<string, Matrix4>();
  base.scene.traverse((n) => { if ((n as Bone).isBone) repos.set(n.name, n.matrixWorld.clone()); });
  const membres = membresDesOs(base);
  const portes = [...portesDe(base, '', repos, membres), ...[...montes.values()].flatMap((element) => portesDe(scenes.get(element)!, element, repos, membres))];
  const prises = new Map(montee.points.flatMap((p) => (p.genre === 'prise' ? [[p.attache.os, p.attache] as const] : [])));
  const maniement = montes.has('secondaire') || !montee.points.some((p) => p.id === 'secondaire') ? undefined : montee.secondesPrises.get(montes.get('main') ?? '');
  const aDeuxMains = new Set(maniement === undefined ? [] : Object.values((maniement && montee.clipsDeuxMains[maniement]) ?? {}));
  const occupe = (ligne: string) => (clip: string) =>
    (montee.prisesOccupees[clip] ?? []).some((prise) => prise === ligne) || (ligne === 'main' && maniement !== undefined && clip !== '' && !aDeuxMains.has(clip));

  const parPoint = new Map<string, { readonly cle: string; readonly ligne: string; readonly element: string; readonly sous: NoeudRange['sous'] }[]>();
  for (const [ligne, element] of montes) {
    const tenu = rangementDuTenu(montee, ligne, element);
    const cle = tenu ? `${tenu.id}#${ligne}` : ligne;
    const point = [cle, cle.split('#')[0]].map((id) => montee.points.find((p) => p.id === id && p.genre === 'emplacement')).find((p) => p !== undefined);
    if (point) parPoint.set(point.id, [...(parPoint.get(point.id) ?? []), { cle, ligne, element, sous: tenu ? occupe(ligne) : () => true }]);
  }
  return [...parPoint].flatMap(([id, objets]) => {
    const point = montee.points.find((p) => p.id === id)!;
    const offrant = point.offertPar ? [...montes.values()].find((element) => element in point.offertPar!) : '';
    if (offrant === undefined) return [];
    const attache: EmplacementOffert = offrant === '' ? point.attache : point.offertPar![offrant];
    const os = repos.get(attache.os)!;
    const ranges = [...objets].sort((a, b) => a.cle.localeCompare(b.cle, 'en', { numeric: true }))
      .map((o) => ({ ...o, noeuds: noeudsARanger(scenes.get(o.element)!, prises) })).filter((o) => o.noeuds.length);
    const poses = rangerAuPoint(ranges.map((o) => o.noeuds), attache, os, { portes, offrant, membre: membres.get(attache.os) });
    return ranges.flatMap(({ ligne, sous, noeuds }, k) => noeuds.map((n): NoeudRange => ({
      ligne, mesh: n.nom, offrant, os: attache.os, pose: produit(poses[k], n.dansLaPrise), poids: attache.poids, sous,
    })));
  });
}

/** Le mélange des `repere(os)` de `poids`, chacun interpolé dans celui des précédents à sa part du poids cumulé. */
function melange(poids: Readonly<Record<string, number>>, repere: (os: string) => Matrix4): Matrix4 {
  const [p, q, e] = [new Vector3(), new Quaternion(), new Vector3()];
  let cumul = 0;
  for (const [os, part] of Object.entries(poids)) {
    const [p2, q2, e2] = [new Vector3(), new Quaternion(), new Vector3()];
    repere(os).decompose(p2, q2, e2);
    cumul += part;
    p.lerp(p2, part / cumul);
    q.slerp(q2, part / cumul);
    e.lerp(e2, part / cumul);
  }
  return new Matrix4().compose(p, q, e);
}

/** Une tenue à ranger : la base et ses éléments en GLB, la base montée et, par ligne, l'élément qui s'y monte. */
export interface TenueARanger {
  readonly base: Uint8Array;
  readonly elements: ReadonlyMap<string, Uint8Array>;
  readonly appuis: ManifesteDeBase['appuis'];
  readonly montee: BaseMontee;
  readonly montes: readonly Monte[];
}

/** Les nœuds que la tenue range sur `corps` (`pieces`) et, à chacun des `instants`, la transformation de chacun dans le
 *  repère de la base, en 16 nombres colonne par colonne, `null` s'il n'y est pas rangé (`poses`). Un clip que la base n'a
 *  pas est refusé. */
export async function posesDeLaTenue({ base: octets, elements, appuis, montee, montes }: TenueARanger, corps: CorpsDeRangement, instants: readonly InstantDeRangement[]): Promise<{ pieces: PieceRangee[]; poses: (number[] | null)[][] }> {
  const base = await chargerScene(octets);
  const scenes = new Map(await Promise.all([...elements].map(async ([id, glb]) => [id, await chargerScene(glb)] as const)));
  for (const { scene } of [base, ...scenes.values()]) {
    poserFormes(scene, corps.morphes);
    scene.updateMatrixWorld(true);
  }
  const parLigne = new Map<string, string>();
  for (const { ligne, element } of montes) if (element !== null && !parLigne.has(ligne)) parLigne.set(ligne, element);
  const ranges = rangerLaTenue(base, scenes, montee, parLigne);
  const repos = new Map<string, Matrix4>();
  const os = new Map<string, Bone>();
  base.scene.traverse((n) => { if ((n as Bone).isBone) { os.set(n.name, n as Bone); repos.set(n.name, n.matrixWorld.clone()); } });
  const gabarit: GabaritPose | null = corps.gabarit ? poserLaPose(base.scene, corps.gabarit, { appuis }, base.squelette ?? undefined) : null;

  const mixer = new AnimationMixer(base.scene);
  const poses = instants.map(({ clip, t }) => {
    mixer.stopAllAction();
    const joue = base.clips.find((c) => c.name === clip);
    if (clip !== '' && !joue) throw new Error(`rangement : clip absent de la base : ${clip}`);
    if (joue) {
      const action = mixer.clipAction(joue);
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
    }
    const jouer = () => { if (joue) mixer.setTime(t); };
    if (gabarit) reposerGabarit(gabarit, jouer, gabarit.clipsPlantes.includes(clip));
    else jouer();
    base.scene.updateMatrixWorld(true);
    const monde = (nom: string) => os.get(nom)!.matrixWorld;
    return ranges.map((r) => {
      if (!r.sous(clip)) return null;
      const porteur = r.poids ? melange(r.poids, (nom) => produit(monde(nom), inverse(repos.get(nom)!), repos.get(r.os)!)) : monde(r.os);
      return produit(porteur, r.pose).toArray();
    });
  });
  return { pieces: ranges.map(({ ligne, mesh, offrant, os: porteur }) => ({ ligne, mesh, offrant, os: porteur })), poses };
}
