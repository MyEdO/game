/** Les kits et les décors servis, posés en groupes d'instances. */
import {
  type AreteDessinee,
  type Jeu,
  type JeuDuNoyau,
  type PoseDeDecor,
  type Pt,
  type SourceDeLumiere,
  angleDuDecor,
  carreDeLaDistanceAuSegment,
  cleDInstance,
  type currentSeason,
  dansLeContour,
} from '../../../src/noyau/index';
import { boiteDe } from '../../../src/geometry/indexDeBoites';
import type { Servis, SurfaceDeKit, Ville } from './contrat';
import { Box3, Color, Euler, Group, InstancedMesh, Matrix4, Mesh, type MeshStandardMaterial, type Object3D, Quaternion, TextureLoader, Vector3 } from 'three';
import { poseDUneCoque, posesDesVehicules } from '../vehicules';
import { imagesDuKit, matiereDuKit, salir, texturesServies } from '../matieres';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { noeudsCachesSelon, paletteSelon } from '../../../src/lib/variantesDeModele';
import { noeudDeLaPiece, poseDeLaPiece, uvDeLaPiece } from '../aretes';
import { estTournant } from '../rouages';
import { eclairerLaMatiere } from '../flammes';
import { type Abri, ENERGIE_EN_THREE } from '../lumiere';

/** La coque d'un véhicule seule, son origine à l'origine. */
export async function coqueSeule(definition: string, cat: JeuDuNoyau['catalogue'], servis: Servis) {
  const coque = new Group();
  await instancier(coque, [await poseDUneCoque(definition, cat, servis)], servis.fichiers, texturesServies(new TextureLoader(), servis.textures));
  return coque;
}

export async function chargerLaFlotte({ base, signal }: Ville, cat: JeuDuNoyau['catalogue'], servis: Servis) {
  const flotte = new Group();
  await instancier(flotte, await posesDesVehicules(base, signal, cat, servis), servis.fichiers, texturesServies(new TextureLoader(), servis.textures));
  flotte.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return flotte;
}

export interface GroupeDePoses {
  racine: Object3D;
  surfaces: readonly SurfaceDeKit[];
  noeud: string;
  poses: Matrix4[];
  palette: Record<string, string>;
  arete?: { garde: ReadonlySet<string> | null; echelle: Vector3 };
  caches?: readonly string[];
  couleurDuFeu?: string;
  /** Sous un toit : le ciel ne se mire pas dans l'eau du décor. */
  abrite?: boolean;
  /** Chez une maison délabrée : ses matières ont noirci comme elle. */
  vieilli?: boolean;
  vehicules?: { id: string; definition: string }[];
}

/** Vrai d'un point, en cases, sous une maison très délabrée ou devant elle. */
export function pauvreteDe(emprises: NonNullable<NonNullable<Jeu['scene']>['emprises']>, mpc: number): (p: Pt) => boolean {
  const devant = 3 / mpc, maisons = emprises.flatMap((e) => (e.batisseur?.type === 'maisonMarchande' && e.batisseur.delabrement === 'forte' ? [{ contour: e.contour, boite: boiteDe(e.contour) }] : []));
  return (p) => maisons.some(({ contour, boite: { x0, x1, y0, y1 } }) => p.x > x0 - devant && p.x < x1 + devant && p.y > y0 - devant && p.y < y1 + devant
    && (dansLeContour(p, contour) || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < devant * devant)));
}

/** Ce que la crasse et la fumée laissent de la couleur d'un décor vieilli. */
const VIEILLI = new Color(0.46, 0.42, 0.38);

/** Un décor rigide garde le repère du GLB. Son origine est l'ancre de sa recette au pied du décor. */
export async function decorsPoses(posesDuMonde: readonly PoseDeDecor[], saison: ReturnType<typeof currentSeason>, mpc: number, servis: Servis, abriDe: (p: Pt, hM: number) => Abri, sources: readonly SourceDeLumiere[], pauvre: (p: Pt) => boolean) {
  const couleurs = new Map(sources.map((s) => [s.cle, s.couleur]));
  const parProp = new Map<string, Map<string, Pick<GroupeDePoses, 'couleurDuFeu' | 'abrite' | 'vieilli' | 'poses'>>>();
  for (const { prop, ancre, piedM, cap, biaisDeg, echelle = 1, luminaire, entId } of posesDuMonde) {
    if (!servis.decors.has(prop)) continue;
    const etats = parProp.get(prop) ?? parProp.set(prop, new Map()).get(prop)!;
    const couleurDuFeu = luminaire && entId !== undefined ? couleurs.get(`posee/${entId}`) : undefined;
    const etat = { couleurDuFeu, abrite: abriDe(ancre, piedM) !== 'ciel', vieilli: pauvre(ancre) }, cle = JSON.stringify(etat);
    const { poses } = etats.get(cle) ?? etats.set(cle, { ...etat, poses: [] }).get(cle)!;
    poses.push(new Matrix4().makeRotationY(-angleDuDecor({ facing: cap, biaisDeg })).scale(new Vector3(echelle, echelle, echelle)).setPosition(ancre.x * mpc, piedM, ancre.y * mpc));
  }
  const chargeur = new GLTFLoader();
  const decors: GroupeDePoses[] = [], decorsServis = new Set<string>();
  await Promise.all([...parProp].map(async ([prop, etats]) => {
    const manifeste = servis.decors.get(prop)!;
    const { modele, surfaces } = manifeste;
    const caches = noeudsCachesSelon([manifeste], [saison]);
    const palette = paletteSelon(manifeste, saison);
    try {
      const { scene } = await chargeur.loadAsync(manifeste.fichier);
      for (const etat of etats.values()) decors.push({ racine: scene, surfaces, noeud: modele, palette, caches, ...etat });
      decorsServis.add(prop);
    } catch (erreur) {
      console.warn(`Décor ${modele} indisponible, conservation du volume.`, erreur);
    }
  }));
  return { decors, decorsServis };
}

/** Les pièces des kits posées sur `aretes`, d'une scène de `mpc` mètres par case, en groupes d'instances : les pièces
 *  de même clé d'instanciation (`cleDInstance`, catalogue `aretes` à plat) peintes une
 *  fois, de la palette de leur arête et texturées à l'étirement de la première (`peindre`), une `InstancedMesh` par
 *  maillage de la pièce, chaque instance à sa place, son lacet et son étirement exact (`poseDeLaPiece`) ; une arête
 *  sans kit servi qui porte sa pièce n'en pose aucune. La pièce d'une arête posée sur la masse (`surLaMasse`) ne garde
 *  que les maillages de ses emplacements, reculée du parement de son kit (le plus grand z des maillages `corps` de son
 *  nœud `mur`) pour que ce parement tombe sur la face de masse. */
export async function aretesPosees(aretes: readonly AreteDessinee[], mpc: number, servis: Servis) {
  const chargeur = new GLTFLoader();
  const familles = [...new Set(aretes.flatMap((a) => (a.famille && servis.kits.has(a.famille) ? [a.famille] : [])))];
  const modeles = new Map(await Promise.all(familles.map(async (f) => {
    const kit = servis.kits.get(f)!;
    const lu = await chargeur.loadAsync(kit.fichier);
    const taille = new Box3().setFromObject(lu.scene).getSize(new Vector3());
    const corps = new Set(kit.surfaces.filter((s) => s.palette === 'corps').map((s) => s.nom));
    const parement = new Box3();
    lu.scene.getObjectByName('mur')?.traverse((o) => {
      if (o instanceof Mesh && [o.material].flat().some((m) => corps.has(m.name))) parement.expandByObject(o, true);
    });
    return [f, { kit, racines: new Map(lu.scene.children.map((n) => [n.name, n])), taille, parement: parement.max.z }] as const;
  })));
  const groupes = new Map<string, GroupeDePoses>();
  for (const a of aretes) {
    const lu = a.famille ? modeles.get(a.famille) : undefined;
    const noeud = lu && noeudDeLaPiece(new Set(lu.racines.keys()), a.piece, a.position);
    if (!lu || !noeud) continue;
    const pose = poseDeLaPiece(a, mpc, lu.taille);
    const cle = cleDInstance({ ...a, catalogue: 'aretes', ecart: 0 }, mpc);
    const garde = a.surLaMasse ? new Set<string>(a.surLaMasse.emplacements) : null;
    const instances = groupes.get(cle) ?? groupes.set(cle, {
      racine: lu.racines.get(noeud)!, surfaces: lu.kit.surfaces, noeud, palette: a.palette, arete: { garde, echelle: pose.echelle }, poses: [],
    }).get(cle)!;
    const place = new Matrix4().compose(pose.position, new Quaternion().setFromEuler(new Euler(0, pose.lacet, 0)), pose.echelle);
    instances.poses.push(a.surLaMasse ? place.multiply(new Matrix4().makeTranslation(0, 0, -lu.parement)) : place);
  }
  return groupes.values();
}

/** Un maillage instancié par primitive du GLB, et ceux qui sont sous un toit. Seul un nœud extrait d'un kit perd sa pose d'auteur. */
export async function instancier(monde: Group, groupes: GroupeDePoses[], fichiers: ReadonlySet<string>, lire: ReturnType<typeof texturesServies>) {
  const produit = new Matrix4();
  const refletantes: MeshStandardMaterial[] = [], instances: { maillage: InstancedMesh; abrite: boolean }[] = [];
  await Promise.all(groupes.map(async (g) => {
    const { piece, refletantes: siennes } = await peindre(g, fichiers, lire);
    refletantes.push(...siennes);
    if (g.arete) {
      piece.matrix.identity();
      piece.matrixAutoUpdate = false;
    }
    piece.updateMatrixWorld(true);
    piece.traverseVisible((o) => {
      if (!(o instanceof Mesh)) return;
      const maillage = new InstancedMesh(o.geometry, o.material, g.poses.length);
      maillage.name = g.noeud;
      if (g.vehicules) maillage.userData.vehicules = g.vehicules;
      maillage.userData.tourne = estTournant(o);
      g.poses.forEach((m, i) => maillage.setMatrixAt(i, produit.multiplyMatrices(m, o.matrixWorld)));
      monde.add(maillage);
      instances.push({ maillage, abrite: g.abrite === true });
    });
  }));
  return { refletantes, instances };
}

/** La rugosité sous laquelle une matière est un miroir. */
const MIROIR = 0.3;

/** Les matières du manifeste, recolorées par arête ou par saison. Les décors gardent leurs UV ou reçoivent un motif métrique. */
async function peindre({ racine, surfaces, arete, palette, caches, couleurDuFeu, abrite, vieilli }: GroupeDePoses, fichiers: ReadonlySet<string>, lire: ReturnType<typeof texturesServies>) {
  const piece = racine.clone();
  const garde = arete?.garde;
  const parNom = new Map(surfaces.map((s) => [s.nom, s]));
  const maillages: Mesh[] = [];
  const retires: Mesh[] = [];
  const emissifs = new Set<Object3D>();
  if (!arete) piece.traverse((o) => {
    const nom = o.userData.name ?? o.name;
    if (caches?.includes(nom)) o.visible = false;
    if (nom === 'emet' || (o.parent && emissifs.has(o.parent))) emissifs.add(o);
  });
  piece.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    const gardee = !garde || [o.material].flat().some((m) => garde.has(parNom.get(m.name)?.palette ?? ''));
    (gardee ? maillages : retires).push(o);
  });
  for (const m of retires) m.removeFromParent();
  const refletantes: MeshStandardMaterial[] = [];
  await Promise.all(maillages.map(async (m) => {
    if (arete || !m.geometry.hasAttribute('uv')) {
      m.geometry = m.geometry.clone();
      m.geometry.setAttribute('uv', uvDeLaPiece(m.geometry, arete?.echelle ?? m.getWorldScale(new Vector3())));
    }
    // Le glTF ne porte que des matières PBR, que `GLTFLoader` lit en `MeshStandardMaterial`.
    const bases = (Array.isArray(m.material) ? m.material : [m.material]) as MeshStandardMaterial[];
    const peintes = bases.map(async (base) => {
      const surface = parNom.get(base.name);
      const couleur = surface && palette[surface.palette];
      const peinte = surface ? await matiereDuKit(base, couleur, imagesDuKit(surface.matiere, couleur !== undefined, fichiers), lire) : base.clone();
      if (surface?.palette === 'vitre' || surface?.palette === 'metal') refletantes.push(peinte);
      else if (abrite && peinte.roughness < MIROIR) {
        peinte.envMapIntensity = 0.1;
        refletantes.push(peinte);
      }
      if (vieilli && !emissifs.has(m)) {
        peinte.color.multiply(VIEILLI);
        salir(peinte);
      }
      if (emissifs.has(m)) eclairerLaMatiere(peinte, couleurDuFeu, ENERGIE_EN_THREE);
      return peinte;
    });
    const faites = await Promise.all(peintes);
    m.material = Array.isArray(m.material) ? faites : faites[0];
  }));
  return { piece, refletantes };
}
