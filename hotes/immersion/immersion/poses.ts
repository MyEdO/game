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
  entreeDe,
  sourceDuDecor,
} from '../../../src/noyau/index';
import { boiteDe, indexDeBoites } from '../../../src/geometry/indexDeBoites';
import type { Respirer, Servis, SurfaceDeKit } from './contrat';
import { preparerParTranches } from '../respiration';
import {
  Box3,
  type BufferGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  LoadingManager,
  type Material,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { poseDUneCoque, posesDesVehicules, type VehiculePose } from '../vehicules';
import { imagesDuKit, matiereDuKit, METRES_PAR_MOTIF, salir, texturesServies } from '../matieres';
import { voirDePres } from '../matiereDePres';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { noeudsCachesSelon, paletteSelon } from '../../../src/lib/variantesDeModele';
import { estSansMotif, geometrieAuFil } from '../filDuDecor';
import { noeudDeLaPiece, poseDeLaPiece, uvDeLaPiece } from '../aretes';
import { estTournant } from '../rouages';
import { VAPEUR, eclairerLaMatiere, foyersDuModele, foyersPoses, vapeursPosees } from '../flammes';
import { ENERGIE_EN_THREE } from '../atmosphere';
import type { Abri } from '../lumiere';
import type { Atmosphere } from '../atmosphere';
import { dessinsDuDecor } from '../dessinsDuDecor';

/** La coque d'un véhicule seule, son origine à l'origine. */
export async function coqueSeule(definition: string, cat: JeuDuNoyau['catalogue'], servis: Servis, lire: ReturnType<typeof texturesServies>) {
  const coque = new Group();
  coque.add(...(await instancier([await poseDUneCoque(definition, cat, servis)], servis.fichiers, lire)).instances.map(({ maillage }) => maillage));
  return coque;
}

export async function chargerLaFlotte(poses: readonly VehiculePose[], signal: AbortSignal | undefined, cat: JeuDuNoyau['catalogue'], servis: Servis, lire: ReturnType<typeof texturesServies>) {
  return (await instancier(await posesDesVehicules(poses, signal, cat, servis), servis.fichiers, lire)).instances;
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
  const devant = 3 / mpc;
  const maisons = indexDeBoites(emprises.flatMap(({ batisseur, contour }) =>
    batisseur?.type === 'maisonMarchande' && batisseur.delabrement === 'forte' ? [[boiteDe(contour, devant), contour] as const] : []), 16 / mpc);
  return (p) => maisons(p, p, (contour) => dansLeContour(p, contour)
    || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < devant * devant));
}

/** Ce que la crasse et la fumée laissent de la couleur d'un décor vieilli. */
const VIEILLI = new Color(0.46, 0.42, 0.38);

let visite = 0;

/** Un décor rigide garde le repère du GLB. Son origine est l'ancre de sa recette au pied du décor. Un véhicule remisé (`PropData.vehicule`) prend le modèle de sa coque, sa quille ou ses roues au pied du décor. */
export async function decorsPoses(posesDuMonde: readonly PoseDeDecor[], cat: JeuDuNoyau['catalogue'], saison: ReturnType<typeof currentSeason>, mpc: number, servis: Servis,
  abriDe: (p: Pt, hM: number) => Abri, sources: readonly SourceDeLumiere[], pauvre: (p: Pt) => boolean, ouverture?: { depart: Pt; respirer: Respirer; signal: AbortSignal; avancer: (part: number) => void }) {
  const signal = ouverture?.signal;
  signal?.throwIfAborted();
  const couleurs = new Map(sources.map((s) => [s.cle, s.couleur]));
  const modeleDe = (prop: string) => {
    const vehicule = entreeDe('props', prop, cat)?.vehicule;
    return vehicule ? servis.vehicules.get(vehicule.id) : servis.decors.get(prop);
  };
  const parProp = new Map<string, { distance: number; etats: Map<string, Pick<GroupeDePoses, 'couleurDuFeu' | 'abrite' | 'vieilli' | 'poses'>> }>();
  for (const { prop, ancre, piedM, cap, biaisDeg, echelle = 1, luminaire, entId } of posesDuMonde) {
    if (ouverture) await ouverture.respirer();
    if (!modeleDe(prop)) continue;
    const groupe = parProp.get(prop) ?? parProp.set(prop, { distance: Infinity, etats: new Map() }).get(prop)!;
    const { etats } = groupe;
    if (ouverture) groupe.distance = Math.min(groupe.distance, Math.hypot(ancre.x - ouverture.depart.x, ancre.y - ouverture.depart.y));
    const couleurDuFeu = luminaire && entId !== undefined ? couleurs.get(`posee/${entId}`) : undefined;
    const etat = { couleurDuFeu, abrite: abriDe(ancre, piedM) !== 'ciel', vieilli: pauvre(ancre) }, cle = JSON.stringify(etat);
    const { poses } = etats.get(cle) ?? etats.set(cle, { ...etat, poses: [] }).get(cle)!;
    poses.push(new Matrix4().makeRotationY(-angleDuDecor({ facing: cap, biaisDeg })).scale(new Vector3(echelle, echelle, echelle)).setPosition(ancre.x * mpc, piedM, ancre.y * mpc));
  }
  const gestion = new LoadingManager();
  if (signal) {
    // FileLoader partage ses requêtes par URL entre chargeurs. Le fragment distingue les visites sans modifier la requête HTTP.
    const fragment = '#visite-' + ++visite;
    gestion.setURLModifier((url) => url.startsWith('blob:') || url.startsWith('data:') ? url : url + fragment);
  }
  const chargeur = new GLTFLoader(gestion);
  const decors: GroupeDePoses[] = [], decorsServis = new Set<string>();
  const groupes = [...parProp].sort(([, a], [, b]) => a.distance - b.distance);
  let faits = 0;
  const interrompre = () => gestion.abort();
  signal?.addEventListener('abort', interrompre, { once: true });
  try {
    await preparerParTranches(groupes, ouverture?.respirer, async ([prop, { etats }]) => {
      signal?.throwIfAborted();
      const manifeste = modeleDe(prop)!;
      const { modele, surfaces } = manifeste;
      const caches = noeudsCachesSelon([manifeste], [saison]);
      const palette = paletteSelon(manifeste, saison);
      try {
        const { scene } = await chargeur.loadAsync(manifeste.fichier);
        signal?.throwIfAborted();
        const piedM = servis.decors.has(prop) ? 0 : new Box3().setFromObject(scene).min.y;
        for (const { poses } of piedM ? etats.values() : []) for (const pose of poses) pose.multiply(new Matrix4().makeTranslation(0, -piedM, 0));
        for (const etat of etats.values()) decors.push({ racine: scene, surfaces, noeud: modele, palette, caches, ...etat });
        decorsServis.add(prop);
      } catch (erreur) {
        signal?.throwIfAborted();
        if (erreur instanceof DOMException && erreur.name === 'AbortError') throw erreur;
        console.warn(`Décor ${modele} indisponible, conservation du volume.`, erreur);
      }
      ouverture?.avancer(++faits / groupes.length);
    });
    signal?.throwIfAborted();
    if (!groupes.length) ouverture?.avancer(1);
  } finally {
    signal?.removeEventListener('abort', interrompre);
  }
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
export async function instancier(groupes: GroupeDePoses[], fichiers: ReadonlySet<string>, lire: ReturnType<typeof texturesServies>, respirer?: Respirer) {
  const produit = new Matrix4();
  const refletantes: MeshStandardMaterial[] = [], instances: { maillage: InstancedMesh<BufferGeometry, Material>; abrite: boolean }[] = [];
  await preparerParTranches(groupes, respirer, async (g) => {
    const { piece, refletantes: siennes } = await peindre(g, fichiers, lire);
    refletantes.push(...siennes);
    if (g.arete) {
      piece.matrix.identity();
      piece.matrixAutoUpdate = false;
    }
    piece.updateMatrixWorld(true);
    piece.traverseVisible((o) => {
      if (!(o instanceof Mesh)) return;
      const maillage = new InstancedMesh(o.geometry, o.material as Material, g.poses.length);
      maillage.name = g.noeud;
      if (g.vehicules) maillage.userData.vehicules = g.vehicules;
      maillage.userData.tourne = estTournant(o);
      g.poses.forEach((m, i) => maillage.setMatrixAt(i, produit.multiplyMatrices(m, o.matrixWorld)));
      instances.push({ maillage, abrite: g.abrite === true });
    });
  });
  return { refletantes, instances };
}

/** Les maillages du décor `prop` abrité, vieillis ou non, et leurs dessins, à poser ailleurs un par un. */
export async function meubleACharger(prop: string, vieilli: boolean, cat: JeuDuNoyau['catalogue'], saison: ReturnType<typeof currentSeason>, servis: Servis, lire: ReturnType<typeof texturesServies>, atmosphere: Atmosphere) {
  const source = sourceDuDecor(prop, cat);
  const { decors } = await decorsPoses([{ cle: prop, prop, entId: prop, ...(source && { luminaire: true }), ancre: { x: 0, y: 0 }, case: { x: 0, y: 0, z: 0 }, piedM: 0, cap: 'N' }], cat, saison, 1, servis, () => 'toit', source ? [source] : [], () => vieilli);
  const foyers = decors.flatMap(({ racine, couleurDuFeu }) => [...couleurDuFeu ? foyersPoses(foyersDuModele(racine), [new Matrix4()], true, couleurDuFeu) : [], ...vapeursPosees(racine, [new Matrix4()], true)]);
  const { instances } = await instancier(decors.map((d) => ({ ...d, poses: [new Matrix4()] })), servis.fichiers, lire);
  return { foyers, source, maillages: await Promise.all(instances.map(async ({ maillage }) => {
    const place = new Matrix4();
    maillage.getMatrixAt(0, place);
    return { place, dessins: await dessinsDuDecor(maillage, atmosphere, true) };
  })) };
}

/** La rugosité sous laquelle une matière est un miroir. */
const MIROIR = 0.3;
/** Les matières d'un liquide à ciel ouvert, au rang des vitres dans un modèle, sombres jusqu'au fond. */
const LIQUIDES: ReadonlySet<string | undefined> = new Set(['prop--eau-dormante', 'prop--biere']);

/** Les matières du manifeste, recolorées par arête ou par saison. Les décors gardent leur motif ou reçoivent celui du fil de leurs pièces (`geometrieAuFil`). */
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
    const auFil = !arete && estSansMotif(m.geometry);
    if (arete) {
      m.geometry = m.geometry.clone();
      m.geometry.setAttribute('uv', uvDeLaPiece(m.geometry, arete.echelle));
    } else if (auFil) m.geometry = geometrieAuFil(m.geometry);
    // Le glTF ne porte que des matières PBR, que `GLTFLoader` lit en `MeshStandardMaterial`.
    const bases = (Array.isArray(m.material) ? m.material : [m.material]) as MeshStandardMaterial[];
    const peintes = bases.map(async (base) => {
      const surface = parNom.get(base.name);
      const liquide = LIQUIDES.has(surface?.matiere), couleur = surface && !liquide ? palette[surface.palette] : undefined;
      const peinte = surface ? await matiereDuKit(base, couleur, imagesDuKit(surface.matiere, couleur !== undefined, fichiers), lire) : base.clone();
      if (!emissifs.has(m)) voirDePres(peinte, surface?.matiere, auFil ? METRES_PAR_MOTIF : 1, auFil);
      const miroir = (surface?.palette === 'vitre' && !liquide) || surface?.palette === 'metal';
      if (!miroir && peinte.roughness < MIROIR) {
        peinte.envMapIntensity = abrite ? 0.03 : 0.3;
        // Sous un toit, la lumière des murs blanchirait un liquide lisse.
        if (abrite && liquide) peinte.roughness = 0.5;
        peinte.userData.miroir = true;
      }
      if (miroir) peinte.userData.miroir = true;
      if (peinte.userData.miroir) refletantes.push(peinte);
      if (vieilli && !emissifs.has(m)) {
        peinte.color.multiply(VIEILLI);
        salir(peinte);
      }
      if (base.name === VAPEUR) peinte.visible = false;
      if (emissifs.has(m)) eclairerLaMatiere(peinte, couleurDuFeu, ENERGIE_EN_THREE);
      return peinte;
    });
    const faites = await Promise.all(peintes);
    m.material = Array.isArray(m.material) ? faites : faites[0];
  }));
  return { piece, refletantes };
}
