/**
 * LA PORTE DE L'IMMERSION : la scène d'une partie dessinée en 3D par three, vue à hauteur d'homme. Le monde du noyau
 * (morceaux, nappes de toit, couronnes) en maillages, ses matières texturées, ses arêtes posées par les kits
 * `arete--<famille>`, sa lumière sous le regard `immersion`, et l'œil mené sans règle. Les maisons et le mobilier
 * de la scène se dessinent par lots de bâti et instances de modèles. La marche et le survol partagent la caméra,
 * le ciel, l'horloge et la passe de dessin par `lens`, sauf sous la lumière de contrôle.
 */
import {
  ACESFilmicToneMapping, AgXToneMapping, AlwaysDepth, Box3, BufferAttribute, BufferGeometry, CineonToneMapping, Color, DoubleSide, Euler, Group, HemisphereLight, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping,
  type Object3D, PerspectiveCamera, Quaternion, Scene, SRGBColorSpace, TextureLoader, type ToneMapping, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { boiteDe } from '../../src/geometry/indexDeBoites';
import { paresseux } from '../../src/lib/paresseux';
import { noeudsCachesSelon, paletteSelon } from '../../src/lib/variantesDeModele';
import {
  altitudeDeLaScene,
  lotsDuTerrain,
  aretesDeLaScene,
  carreDeLaDistanceAuSegment,
  cleDInstance,
  contourAuNiveau,
  couronnesDuMonde,
  currentSeason,
  dansLeContour,
  decorsDuBati,
  deposerLeBati,
  empreinteDuBati,
  ENJAMBEE_M,
  espaceDeLaScene,
  EYE_H,
  fxDuLieu,
  lireLeReleve,
  meteoDuLieu,
  morceauxDuBati,
  MINUTES_PER_DAY,
  passageDeLOeil,
  oeilsSousPlafond,
  pleinDe,
  portesBatiesAuContact,
  posesDesDecors,
  RAYON_DE_L_OEIL_M,
  reperesDuReleve,
  sceneDuVolume as sceneSansLeBati,
  sceneMetresPerTile,
  sceneSun,
  sourceDuBati,
  sourcesPoseesDeLaScene,
  toitsDuMonde,
  volumeDuMonde,
  type AreteDessinee,
  type Jeu,
  type JeuDuNoyau,
  type LotDeBati,
  type PorteDuBati,
  type PoseDeDecor,
  type Pt,
  type ReleveServi,
  type RoleDAnimation,
  type SourceDeLumiere,
  angleDuDecor,
} from '../../src/noyau/index';
import { adressesDevantLesSeuils, devantLeSeuil, type AdresseDeVille } from './adresses';
import { noeudDeLaPiece, poseDeLaPiece, uvDeLaPiece } from './aretes';
import { atmosphere, type InstantDuCiel } from './atmosphere';
import { batiEnFond } from './batiEnFond';
import { dessinerAutour } from './autourDeLOeil';
import { dessinsDuDecor } from './dessinsDuDecor';
import { lecteurDeDessins } from './dessins';
import { fumees } from './fumees';
import type { EauDuReleve } from './eau';
import { piloterLePanorama, type Panorama } from './panorama';
import { prechauffer } from './prechauffe';
import { precipitations } from './precipitations';
import { reliefDuSol } from './relief';
import { champDuSol } from './champDuSol';
import { matiereDuSol, type TerrainPeint } from './matiereDuSol';
import { solDeLaVille } from './sol';
import { respiration } from './respiration';
import { estTournant } from './rouages';
import { installerLesHabitants, type Habitant, type PresenceAuPoste, type ServiceDeVisite } from './habitants';
import { maillageDesTouffes, touffesAuPiedDesMurs } from './herbes';
import { poseDUneCoque, posesDesVehicules } from './vehicules';
import { armerLesAscenseurs, armerLesBarques, suivreLesNavettes } from './passeurs';
import { eclairer, ENERGIE_EN_THREE, LOIN_DE_L_OEIL, PRES_DE_L_OEIL, type Abri } from './lumiere';
import { imagesDuKit, imagesDuVolume, matiereDuKit, matiereDuVolume, texturesDEmblemes, texturesServies, salir } from './matieres';
import { geometrieDuMaillage, ouvrirLeSol } from './monde';
import { maillageDuLot } from './lotDuBati';
import { type DecorSuivi, suivreLaPortee, suivreLesDecors } from './portee';
import { NATURES, prairie } from './prairie';
import { lens } from './optique';
import { poserLesPortes, type EtatDesPortes, type Passant } from './portes';
import { suivreLesEscaliers } from './escaliers';
import { suivreLEncaissement } from './encaissement';
import { allumerLesFeux, selonSesFlammes } from './feux';
import { brulerLesFoyers, eclairerLaMatiere, foyersDuModele, foyersPoses, type FoyerPose } from './flammes';
import { hauteurDeLOeil, menerLOeil, poseDeLaVue, type VueDeLOeil } from './oeil';
import { volDesOiseaux } from './volDesOiseaux';

export { respiration } from './respiration';
export type { VueDeLOeil } from './oeil';
export type { AdresseDeVille } from './adresses';
export type { Panorama } from './panorama';
export type { Habitant, Modele, PresenceAuPoste, ServiceDeVisite } from './habitants';
export { gardeRobeDuModele, modelesDesHabitants, verifierHabitant } from './habitants';
export type { InstantDuCiel } from './atmosphere';
export { fxDuLieu, MINUTES_PER_DAY, type Catalogue, type MeteoDuLieu } from '../../src/noyau/index';

/** Les courbes de l'écran qu'on peut juger : `aucune` garde celle de `grade` (`lens`), les autres la remplacent par la
 *  leur ; sous la lumière de contrôle, `aucune` n'en pose aucune. */
export const COURBES: Readonly<Record<string, ToneMapping>> = { aucune: NoToneMapping, filmic: CineonToneMapping, aces: ACESFilmicToneMapping, agx: AgXToneMapping };

/** Une surface d'un kit d'arête (`Surface`, `hotes/godot/asset/surfaces.ts`) : le matériau du GLB qu'elle nomme, le rang de sa couleur dans la palette d'une arête et sa matière (`<domaine>--<id>`), si elle en a une. */
interface SurfaceDeKit { nom: string; palette: string; matiere?: string }
export interface ModeleServi {
  modele: string;
  fichier: string;
  surfaces: readonly SurfaceDeKit[];
  selon?: unknown;
  clips?: Readonly<Partial<Record<RoleDAnimation, string>>>;
}

/** Ce que la page sert à côté d'elle : les textures sous `textures` et leurs fichiers, les kits d'arête sous `modeles`,
 *  par famille et les décors rigides par type de décor. */
export interface Servis {
  textures: string;
  releve?: string;
  fichiers: ReadonlySet<string>;
  kits: ReadonlyMap<string, ModeleServi>;
  decors: ReadonlyMap<string, ModeleServi>;
  vehicules: ReadonlyMap<string, ModeleServi>;
}

/** Les réglages de l'image : sa courbe (`COURBES`), sa finesse (pixels de l'écran par pixel CSS), et la lumière
 *  neutre de contrôle (une ambiante blanche qui rend chaque albédo tel quel, sans soleil, ciel, brume ni ombre) ;
 *  `depart`, la case ou l'arrivée d'où la ville se dessine, et `actionnerLaPorte`, ce que joue le visiteur debout en `pied` sur une porte : le refus à lui dire, `null` jouée. */
export interface Reglages { courbe: keyof typeof COURBES; finesse: (largeur: number, hauteur: number) => number; controle: boolean; depart: VueDeLOeil['case'] | AdresseDeVille['arrivee']; apercu?: boolean; /** L'heure et le temps qu'il fait, à défaut ceux de la partie. */ climat?: () => InstantDuCiel; actionnerLaPorte?: (porte: PorteDuBati, pied: Pt) => string | null }

/** L'immersion montée : son rendu, sa scène et son œil three, le dessin d'une image, l'œil posé à une vue (sa place,
 *  son regard, son champ et sa hauteur au-dessus du sol, gardée à la marche), et son démontage. */
export interface ImmersionMontee {
  readonly adresses: readonly AdresseDeVille[];
  rendu: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  survoler(vue: Panorama | null): void;
  /** Regarde à la verticale le point `centre` de la scène, sur `hauteurM` mètres de haut, la ville coupée au-dessus du sol où se
   *  tient `coupe` (`COUPE_M`). */
  plonger(centre: { x: number; y: number }, hauteurM: number, coupe: Pt): void;
  /** Tient les portes de la ville dans l'état des drapeaux de `scene`, le battant de chacune qui change rejoué. */
  accorderLesPortes(scene: EtatDesPortes): void;
  poserAdresse(arrivee: AdresseDeVille['arrivee'], emprise?: string, vue?: VueDeLOeil): void;
  dessiner(): void;
  poser(vue: VueDeLOeil): void;
  demonter(): void;
}

/** Ce que le sol dessiné déborde des tracés, en mètres. */
const BORD_DU_SOL_M = 80;
/** Le plus long chemin qu'un habitant prenne : `facteur` fois la ligne droite, et `jeuM` mètres. */
const DETOUR = { facteur: 2, jeuM: 40 };
/** Où se coupe la ville vue de haut (m au-dessus d'un sol) : au-dessus des têtes et des meubles, sous le linteau des portes. */
const COUPE_M = 2.1;
/** La teinte de la maçonnerie tranchée par la coupe. */
const TRANCHE = 0xb9a888;
/** Ce que la tranche des murs cède (m) à la coupe pour rester en vue. */
const SOUS_LA_COUPE_M = 0.01;

/** Les quartiers dont le dessin se lit à la fois : le réseau de l'un pendant que l'autre se déplie. */
const LECTURES = 6;
/** La part de leur éclat que donnent les feux du dehors en plein jour, sous une pluie battante. */
const JOUR_DE_PLUIE = 0.75;

/** Le champ de vision vertical de l'œil, en degrés (`Monde.tscn`, nœud `Oeil`), sous une vue qui n'en porte pas. */
const CHAMP_DE_L_OEIL = 75;

interface Ville {
  base: string;
  habitants?: Habitant[];
  adresses: readonly AdresseDeVille[];
  signal: AbortSignal;
  service?: ServiceDeVisite;
  auPoste?: PresenceAuPoste;
}

/** Le fichier `adresse` du relevé, s'il est servi. */
async function lireAuReleve<T>(adresse: string, signal?: AbortSignal): Promise<T | undefined> {
  const r = await fetch(adresse, { signal, cache: 'no-cache' });
  if (r.status === 404) return undefined;
  if (!r.ok) throw new Error(`Relevé inaccessible (${r.status}) : ${adresse}`);
  return r.json();
}

/** La coque d'un véhicule seule, son origine à l'origine. */
async function coqueSeule(definition: string, cat: JeuDuNoyau['catalogue'], servis: Servis) {
  const coque = new Group();
  await instancier(coque, [await poseDUneCoque(definition, cat, servis)], servis.fichiers, texturesServies(new TextureLoader(), servis.textures));
  return coque;
}

async function chargerLaFlotte({ base, signal }: Ville, cat: JeuDuNoyau['catalogue'], servis: Servis) {
  const flotte = new Group();
  await instancier(flotte, await posesDesVehicules(base, signal, cat, servis), servis.fichiers, texturesServies(new TextureLoader(), servis.textures));
  flotte.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return flotte;
}

/** Monte dans `racine` l'immersion de la scène de `etat`, ses textures et ses kits lus de `servis`, sous `reglages` ;
 *  rendue une fois tout chargé, l'ombre calculée sur le monde entier. */
export async function monterLImmersion(racine: HTMLElement, etat: Jeu & Pick<JeuDuNoyau, 'catalogue'>, servis: Servis, reglages: Reglages, ville?: Ville, avancer: (part: number) => void = () => {}): Promise<ImmersionMontee> {
  ville?.signal.throwIfAborted();
  const scene3d = etat.scene!;
  const cat = etat.catalogue;
  const meteo = meteoDuLieu(etat);
  const instantFixe = { minute: etat.gameTime % MINUTES_PER_DAY, fx: fxDuLieu(meteo, cat) }, instantDuCiel = reglages.climat ?? (() => instantFixe);
  const sceneDuVolume = sceneSansLeBati(scene3d);
  const respirer = respiration(ville?.signal);
  const mpc = sceneMetresPerTile(scene3d);
  const plateau = { oeilM: EYE_H, oeilsSousPlafond: oeilsSousPlafond(sceneDuVolume, cat) };
  const scene = new Scene();
  const camera = new PerspectiveCamera(CHAMP_DE_L_OEIL, 1, PRES_DE_L_OEIL, LOIN_DE_L_OEIL);
  const chargeur = new TextureLoader();
  const lire = texturesServies(chargeur, servis.textures);
  const releve = ville?.base ?? servis.releve;
  const decorsDuSol = decorsDuBati(scene3d, cat), morceaux = morceauxDuBati(scene3d, decorsDuSol);
  /** Le bâti de la scène : relevé, il est tout entier là sans ses `dessins`, qui se lisent autour de l'œil ; sinon il se calcule. */
  async function lireLeBati() {
    const servi = releve && !reglages.apercu ? await lireAuReleve<ReleveServi>(`${releve}/bati.json`, ville?.signal) : undefined;
    if (servi?.empreinte === empreinteDuBati(scene3d, decorsDuSol)) return { batiment: lireLeReleve(servi), dessins: servi.dessins };
    return { batiment: await batiEnFond(morceaux, (part) => avancer(0.7 * part), ville?.signal), dessins: undefined };
  }
  const rez = (scene3d.emprises ?? []).map((e) => contourAuNiveau(e, 0, mpc));

  const cadres = rez.map((contour) => {
    const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  });
  /** Le point `p` de la scène, en cases, est-il dans une maison ? */
  const sousUnToit = (p: Pt) => cadres.some((c, i) => p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1 && dansLeContour(p, rez[i]));
  const { enScene, enReleve } = reperesDuReleve(scene3d);
  const caves = (scene3d.batiments ?? []).flatMap((b) => (b.pieces ?? []).filter((p) => p.niveau < 0).map((p) => p.contour.map(({ x, z }) => enScene({ x, y: z }))));
  /** Ce qui couvre le point `p` de la scène, en cases, à `hM` mètres de la rue : la terre d'une cave, qui court aussi hors des maisons, ou un toit. */
  const abriDe = (p: Pt, hM: number): Abri => hM < 0 && caves.some((c) => dansLeContour(p, c)) ? 'terre' : sousUnToit(p) ? 'toit' : 'ciel';

  const milieu = {
    atmosphere: atmosphere(),
    lireReleve: releve ? texturesServies(chargeur, releve) : undefined,
    emblemes: texturesDEmblemes(chargeur, cat),
    origine: scene3d.origineDuReleve ?? { x: 0, z: 0 },
    contours: rez.map((contour) => contour.map((p) => ({ x: p.x * mpc, z: p.y * mpc }))),
  };
  const encaissement = suivreLEncaissement((scene3d.emprises ?? []).map((e, i) => ({ contour: milieu.contours[i], hautM: e.batisseur && 'h' in e.batisseur ? e.batisseur.h : 0 })));
  const matieres = new Map<string, Promise<Material>>();
  const matiere = (nom: string) => matieres.get(nom) ?? matieres.set(nom, matiereDuVolume(nom, imagesDuVolume(nom, servis.fichiers), lire, milieu)).get(nom)!;
  const monde = new Group();
  const sourcesPosees = sourcesPoseesDeLaScene(scene3d, cat);
  const [{ batiment, dessins }, aretes, { decors, decorsServis }, eauDuReleve, flotte, panorama] = await Promise.all([
    lireLeBati(),
    aretesPosees(aretesDeLaScene(sceneDuVolume, cat), mpc, servis),
    decorsPoses(posesDesDecors(sceneDuVolume, cat, scene3d.emprises), currentSeason(etat.gameTime, cat), mpc, servis, abriDe, sourcesPosees, pauvreteDe(scene3d.emprises ?? [], mpc)),
    releve && !reglages.apercu ? lireAuReleve<EauDuReleve>(`${releve}/eau.json`, ville?.signal) : undefined,
    ville && !reglages.apercu ? chargerLaFlotte(ville, cat, servis) : undefined,
    reglages.controle ? undefined : chargeur.loadAsync(`${servis.textures}/sky.png`),
  ]);
  await respirer();
  const { lots, cheminees, feux: feuxDuBati, portes, escaliers, conduits, plans } = batiment;
  deposerLeBati(scene3d, cat, batiment);
  const altitude = altitudeDeLaScene(scene3d, portes);
  let jouee = scene3d, espace = espaceDeLaScene(jouee, cat);
  const eau = eauDuReleve && scene3d.fleuve && { ...eauDuReleve, fleuve: scene3d.fleuve };
  const { origine } = milieu;
  const relief = altitude && reliefDuSol(altitude, origine);
  if (relief) {
    milieu.atmosphere.carteDuSol.value = relief.carte;
    milieu.atmosphere.cadreDuSol.value = relief.cadre;
  }
  /** L'altitude (m) où se dessine ce qui se tient au point `x`, `z` de la scène, en mètres, `h` au-dessus de la rue. */
  const altitudeA = (x: number, z: number, h?: number) => altitude?.a(x + origine.x, z + origine.z, h) ?? 0;
  /** Un sol à plat, percé au-dessus des caves et levé sur les courbes de niveau. */
  const poserLeSol = (geometrie: BufferGeometry) => {
    const perce = ouvrirLeSol(geometrie, surLesCaves);
    return relief ? relief.epouser(perce) : perce;
  };
  const surLesCaves = plans.filter((p) => p.planchers.some((c) => c.niveau < 0)).flatMap((p) => p.planchers.filter((c) => c.niveau === 0)
    .flatMap((c) => c.trous.map((trou) => trou.map(({ x, y }) => ({ x: x - origine.x, y: y - origine.z })))));
  const ensemble = new Group();
  scene.add(ensemble);
  // L'œil se mène à plat ; ce qui le porte s'élève avec le sol.
  const porteur = new Group();
  scene.add(porteur);
  porteur.add(camera);
  const tranche = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: TRANCHE, side: DoubleSide, depthFunc: AlwaysDepth }));
  // Les murs vus par leur chant affleurent la coupe au-dessus de leur tranche.
  tranche.renderOrder = 1;
  const barques = eau && await armerLesBarques(scene3d, origine, eau.plan.centre[1], (definition) => coqueSeule(definition, cat, servis));
  if (barques) ensemble.add(barques.flotte);
  if (flotte) {
    flotte.position.set(-origine.x, 0, -origine.z);
    ensemble.add(flotte);
  }
  let pre: ReturnType<typeof prairie> | undefined;
  // Le sol plat hors du volume couvre les tracés, la marche et le plan d'eau, moins le lit du fleuve.
  if (ville || milieu.contours.length) {
    const etendue = new Box3();
    for (const anneau of milieu.contours) for (const p of anneau) etendue.expandByPoint(new Vector3(p.x, 0, p.z));
    etendue.expandByScalar(BORD_DU_SOL_M);
    const { x0, y0, x1, y1 } = espace.bornes;
    etendue.expandByPoint(new Vector3(x0 * mpc, 0, y0 * mpc)).expandByPoint(new Vector3(x1 * mpc, 0, y1 * mpc));
    if (eau) {
      const { centre: [x, , z], dimensions: [largeur, profondeur] } = eau.plan;
      etendue.union(new Box3().setFromCenterAndSize(new Vector3(x - origine.x, 0, z - origine.z), new Vector3(largeur, 0, profondeur)));
    }
    const { min, max } = etendue;
    const lit = eau?.fleuve.map(({ x, nord, sud }) => ({ x: x - origine.x, nord: nord - origine.z, sud: sud - origine.z }));
    const auReleve = (contour: readonly { x: number; z: number }[]) => contour.map((p) => ({ x: p.x + origine.x, z: p.z + origine.z }));
    const solDeVille = sceneDuVolume.layers[0].tiles[0];
    const traces = (scene3d.sols ?? []).map((s) => ({ ...s, terrain: s.terrain.id, contour: auReleve(s.contour.map((p) => ({ x: p.x * mpc, z: p.y * mpc }))) }));
    const champ = champDuSol(milieu.contours.map(auReleve), traces, { ville: solDeVille, cour: scene3d.reliefDefaults.cliff.id, campagne: cat['semences-de-scene.json'].terrain.id },
      eau && [...eau.fleuve.map(({ x, nord }) => ({ x, z: nord })), ...eau.fleuve.map(({ x, sud }) => ({ x, z: sud })).reverse()]);
    const terrains = await Promise.all(champ.terrains.map(async (id): Promise<TerrainPeint> => {
      const { albedo, relief: bosse, teinte } = imagesDuVolume(`terrain--${id}`, servis.fichiers), { swatch, built } = cat['terrains.json'].find((t) => t.id === id)!;
      const [image, normales] = await Promise.all([albedo ? lire(albedo, true) : null, bosse ? lire(bosse, false) : null]);
      return { albedo: image, relief: normales, teinte: teinte ? swatch : '#fff', dur: !!built, nature: NATURES[id] };
    }));
    const sous = matiereDuSol(champ, terrains, await lire('mud.webp', true), milieu.atmosphere, origine);
    // Le parvis d'un portail et le plateau de jeu portent la matière du sol.
    for (const nom of ['street', `terrain--${solDeVille}`]) matieres.set(nom, Promise.resolve(sous));
    const sol = new Mesh(poserLeSol(solDeLaVille({ x0: min.x, z0: min.z, x1: max.x, z1: max.z }, lit).translate(0, -0.02, 0)), sous);
    sol.receiveShadow = true;
    ensemble.add(sol);
    ensemble.add(maillageDesTouffes(touffesAuPiedDesMurs(milieu.contours.map(auReleve), champ, portes.filter((p) => p.baseM === undefined)), (x, z) => altitude?.rue(x, z) ?? 0, origine));
    pre = prairie(champ, (x, z) => altitude?.rue(x, z) ?? 0, origine, milieu.atmosphere);
    ensemble.add(...pre.maillages, volDesOiseaux(etendue, milieu.atmosphere));
  }
  await respirer();
  // Un décor servi se dessine par son modèle : le volume n'en modèle pas les faces.
  const volume = volumeDuMonde({ ...sceneDuVolume, entities: sceneDuVolume.entities.filter((e) => e.kind !== 'prop' || !e.decor || !decorsServis.has(e.decor.id)) }, decorsServis, cat);
  await respirer();
  await Promise.all([...volume.morceaux, ...toitsDuMonde(sceneDuVolume, decorsServis, cat), ...couronnesDuMonde(sceneDuVolume, cat)].map(async (g) => {
    const { geometrie, matieres: noms } = geometrieDuMaillage(g);
    monde.add(new Mesh(poserLeSol(geometrie), await Promise.all(noms.map(matiere))));
  }));
  const poses = [...aretes, ...decors];
  for (const { elements } of new Set(poses.flatMap((g) => g.poses))) elements[13] += altitudeA(elements[12], elements[14], elements[13]);
  const { refletantes, instances } = await instancier(monde, poses, servis.fichiers, lire);
  monde.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  const suivis = await Promise.all(instances.map(async ({ maillage, abrite }): Promise<DecorSuivi> => ({ abrite, dessins: await dessinsDuDecor(maillage, milieu.atmosphere) })));
  for (const { maillage } of instances) maillage.removeFromParent();
  for (const { dessins } of suivis) for (const { dessin } of dessins) monde.add(dessin);
  ensemble.add(monde);
  /** Ce que montre selon l'œil chaque groupe de lots dessiné. */
  const portees = new Set<(oeil: Vector3, dedansM: number) => boolean>([suivreLesDecors(suivis)]);
  /** Dessine `desLots` dans un groupe caché. */
  async function dessinerLesLots(desLots: readonly LotDeBati[]) {
    const groupe = new Group(), proches: Parameters<typeof suivreLaPortee>[0][number][] = [];
    for (const lot of desLots) {
      const maillage = await maillageDuLot(lot, matiere);
      groupe.add(maillage);
      if (lot.portee !== 'loin') proches.push({ maillage, portee: lot.portee });
      await respirer();
    }
    const accorder = suivreLaPortee(proches);
    groupe.visible = false;
    ensemble.add(groupe);
    const montrer = (oui: boolean) => {
      groupe.visible = oui;
      if (oui) portees.add(accorder);
      else portees.delete(accorder);
    };
    return {
      groupe, montrer,
      oublier() {
        montrer(false);
        ensemble.remove(groupe);
        groupe.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
      },
    };
  }
  (await dessinerLesLots(altitude ? [...lots, ...lotsDuTerrain(altitude, origine)] : lots)).montrer(true);
  const ascenseurs = await armerLesAscenseurs(plans, origine, (emprise) => altitude?.deLEmprise(emprise) ?? 0, async (desLots) => {
    const corps = new Group();
    for (const lot of desLots) corps.add(await maillageDuLot(lot, matiere));
    return corps;
  });
  ensemble.add(ascenseurs.equipages);
  const fumer = fumees(scene, altitude ? cheminees.map(([x, y, z]) => [x, y + altitude.a(x, z), z]) : cheminees, origine);
  const feuxDesRues = feuxDuBati.map(({ foyer: [x, y, z], ton }) => sourceDuBati({ ton, foyer: [x - origine.x, y, z - origine.z] }, mpc, cat));
  const placeDuFeu = ({ x, y, hM }: SourceDeLumiere) => new Vector3(x * mpc, hM + altitudeA(x * mpc, y * mpc, hM), y * mpc);
  const foyers: FoyerPose[] = [
    ...decors.flatMap((g) => (g.couleurDuFeu ? foyersPoses(foyersDuModele(g.racine), g.poses, g.abrite === true, g.couleurDuFeu) : [])),
    ...feuxDesRues.map((s): FoyerPose => ({ place: placeDuFeu(s), couleur: s.couleur, abrite: abriDe(s, s.hM) !== 'ciel', ...(s.visuel === 'feu' ? { genre: 'feu', largeurM: 0.5 } : s.visuel === 'flammeche' ? { genre: 'flammeche', largeurM: 0.04 } : { genre: 'lampe', largeurM: 0.3 }) })),
  ];
  const tampon = new Vector2();
  const flammes = foyers.length ? brulerLesFoyers(scene, foyers) : undefined;

  ville?.signal.throwIfAborted();
  const toile = racine.ownerDocument.createElement('canvas');
  const rendu = new WebGLRenderer({ canvas: toile, antialias: true });
  const vie = new AbortController();
  const indications = racine.ownerDocument.createElement('div');
  let demonte = false, discussions = 0, aDessiner = true;
  let derniere: number | undefined;
  let ciel: ReturnType<typeof eclairer> | undefined;
  let averses: ReturnType<typeof precipitations> | undefined;
  let feux: ReturnType<typeof allumerLesFeux> | undefined;
  let survol: {
    pilote: ReturnType<typeof piloterLePanorama>;
    position: Vector3; rotation: Euler; fov: number; near: number;
  } | undefined;
  let quartiers: ReturnType<typeof dessinerAutour> | undefined;
  let habitants: Awaited<ReturnType<typeof installerLesHabitants>> | undefined;
  let oeil: ReturnType<typeof menerLOeil> | null = null;
  let etages: ReturnType<typeof suivreLesEscaliers> | undefined;
  let battants: Awaited<ReturnType<typeof poserLesPortes>> = null;
  let navettes: ReturnType<typeof suivreLesNavettes> | undefined;
  let oeilDuVisiteurM = plateau.oeilM;
  const visible = () => !demonte && racine.isConnected && racine.clientWidth > 0 && racine.clientHeight > 0;
  const taille = new ResizeObserver(ajuster);
  const demonter = () => {
    if (demonte) return;
    demonte = true;
    ville?.signal.removeEventListener('abort', demonter);
    vie.abort();
    quartiers?.arreter();
    habitants?.demonter();
    rendu.setAnimationLoop(null);
    survol?.pilote.demonter();
    averses?.demonter();
    feux?.demonter();
    flammes?.demonter();
    ciel?.demonter();
    flotte?.traverse((o) => {
      if (!(o instanceof InstancedMesh)) return;
      o.dispose();
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    taille.disconnect();
    oeil?.demonter();
    battants?.demonter();
    navettes?.demonter();
    indications.remove();
    rendu.dispose();
    rendu.forceContextLoss();
    toile.remove();
  };
  function ajuster() {
    if (!visible()) return;
    const { clientWidth: l, clientHeight: h } = racine;
    rendu.setPixelRatio(reglages.finesse(l, h));
    rendu.setSize(l, h);
    camera.aspect = l / h;
    if (survol) survol.pilote.cadrer();
    else camera.updateProjectionMatrix();
    rendu.shadowMap.needsUpdate = true;
    aDessiner = true;
  }
  function elever() {
    porteur.position.y = survol ? 0 : altitudeA(camera.position.x, camera.position.z, camera.position.y - oeilDuVisiteurM);
    porteur.updateMatrixWorld();
  }
  /** Montre de la ville ce qui se voit d'où se tient l'œil ; de haut, le dedans qu'ouvre la coupe. */
  function montrerLesProches() {
    const oeil = camera.getWorldPosition(new Vector3()), dedansM = tranche.parent ? 1.5 * (oeil.y - tranche.position.y) : 0;
    quartiers?.suivre(survol ? survol.pilote.centre() : { x: oeil.x + origine.x, y: oeil.z + origine.z });
    for (const accorder of portees) if (accorder(oeil, dedansM)) rendu.shadowMap.needsUpdate = true;
    pre?.semer(oeil);
  }
  function dessiner() {
    if (!visible() || !peindre || !(oeil || survol)) return;
    aDessiner = false;
    elever();
    montrerLesProches();
    if (ciel) {
      const instant = instantDuCiel(), abri = abriDe({ x: camera.position.x / mpc, y: camera.position.z / mpc }, camera.position.y);
      ciel.actualiser(camera, instant, abri, encaissement(camera.position.x, camera.position.z, camera.position.y));
      averses?.actualiser(camera, instant);
      feux?.actualiser(camera.getWorldPosition(new Vector3()), camera.getWorldDirection(new Vector3()), camera.position.y - oeilDuVisiteurM, abri !== 'ciel', Math.max(0, milieu.atmosphere.night.value - 0.16, JOUR_DE_PLUIE * milieu.atmosphere.rain.value));
    }
    peindre();
  }
  let peindre: (() => void) | undefined;
  try {
    const passant: Passant = (zone) => habitants?.occupe(zone) ?? false;
    /** Où l'œil se tient, au repère de la scène. */
    const pied = () => espace.pointA({ x: camera.position.x / mpc, y: camera.position.z / mpc }, camera.position.y - oeilDuVisiteurM);
    battants = await poserLesPortes(racine, camera, portes, { ...milieu, altitude }, matiere, scene3d, {
      auContact: () => new Set(portesBatiesAuContact(jouee, pied(), cat).map(({ id }) => id)),
      actionner: reglages.actionnerLaPorte && ((porte) => reglages.actionnerLaPorte!(porte, pied())),
      passant,
    });
    ville?.signal.throwIfAborted();
    ville?.signal.addEventListener('abort', demonter, { once: true });
    racine.append(toile, indications);
    if (dessins) {
      const lire = lecteurDeDessins(vie.signal), portesDe = new Map<string, PorteDuBati[]>();
      for (const p of portes) {
        const siennes = portesDe.get(p.emprise);
        if (siennes) siennes.push(p);
        else portesDe.set(p.emprise, [p]);
      }
      const siennesDe = morceaux.map(([{ emprises = [] }, , , voisines]) => emprises.filter((e) => !voisines?.has(e.id)));
      const lireLe = (rang: number, vue: 'ebauche' | 'detail') => lire(`${releve}/dessins/${dessins[rang][vue]}`);
      quartiers = dessinerAutour('y' in reglages.depart ? enReleve(reglages.depart) : { x: reglages.depart.x, y: reglages.depart.z }, {
        boites: siennesDe.map((siennes) => boiteDe(siennes.flatMap((e) => e.contour.map(enReleve)))),
        travaux: LECTURES,
        ebaucher: async (i) => dessinerLesLots((await lireLe(i, 'ebauche')).lots),
        async detailler(i) {
          const { lots, vantaux } = await lireLe(i, 'detail'), ouvrages = new Map(vantaux), dessin = await dessinerLesLots(lots);
          const effacer = await battants?.monter(siennesDe[i].flatMap((e) => portesDe.get(e.id) ?? []).map((p) => ({ ...p, vantail: ouvrages.get(p.id) })), dessin.groupe);
          return { ...dessin, oublier() { effacer?.(); dessin.oublier(); } };
        },
        changer() {
          rendu.shadowMap.needsUpdate = true;
          aDessiner = true;
        },
      });
      await quartiers.ouvrir((part) => avancer(0.7 * part));
    } else await battants?.monter(portes, monde);
    rendu.outputColorSpace = SRGBColorSpace;
    rendu.toneMapping = COURBES[reglages.courbe];
    peindre = reglages.controle ? () => rendu.render(scene, camera) : lens(rendu, scene, camera, milieu.atmosphere, origine);
    const soleilA = (minute: number) => sceneSun(scene3d, minute, cat);
    if (!panorama) scene.add(new HemisphereLight(0xffffff, 0xffffff, ENERGIE_EN_THREE));
    else {
      ciel = eclairer(scene, rendu, milieu.atmosphere, panorama, origine, eau, soleilA);
      averses = precipitations(scene, rendu, ensemble, milieu.atmosphere);
      const feuDe = (source: SourceDeLumiere) => {
        const { x, y, hM, couleur, energie, rayonCases } = source;
        const sol = paresseux({ cote: () => espace.solSous({ x, y }, hM) ?? 0 });
        return selonSesFlammes({ place: placeDuFeu(source), couleur, energie, porteeM: rayonCases * mpc, abrite: abriDe(source, hM) !== 'ciel', solM: () => sol.cote }, foyers);
      };
      feux = allumerLesFeux(scene, [...feuxDesRues, ...sourcesPosees].map(feuDe));
      for (const m of refletantes) m.envMap = ciel.reflets;
    }
    const enCases = (x: number, z: number) => enScene({ x, y: z });
    /** La marche d'un œil à `oeilM` du sol, les portes dans leur état. */
    const marche = (oeilM = plateau.oeilM) => espace.pour(RAYON_DE_L_OEIL_M, oeilM);
    const hauteurSous = (oeilM: number) => (x: number, y: number, z: number, depuis?: number) => {
      const locale = hauteurDeLOeil(volume.hauteurs, { oeilM, oeilsSousPlafond: plateau.oeilsSousPlafond }, x, y, z);
      if (reglages.apercu && !z) return oeilM > plateau.oeilM ? oeilM : locale ?? oeilM;
      if (!ville || z !== 0 || (locale !== null && !depuis)) return locale;
      const pas = marche(oeilM), niveau = depuis ? pas.sol({ x, y }, depuis) : pas.auRez.sol({ x, y });
      return niveau === null ? locale : niveau + oeilM;
    };
    /** Aucun battant en mouvement ne balaie-t-il ce point ? */
    const battantsLibres = (p: VueDeLOeil['case']) => battants?.passageLibre(p.x * mpc, p.y * mpc) ?? true;
    type Passage = ReturnType<typeof marche>['auRez']['passe'];
    const avecBattants = (passage: Passage): Passage => (de, vers, hors) => passage(de, vers, hors) && battantsLibres(vers);
    const libreAuRez = avecBattants((...trajet) => marche().auRez.passe(...trajet));
    const auSol = hauteurSous(plateau.oeilM);
    const placeLibre = (p: VueDeLOeil['case']) => auSol(p.x, p.y, 0) !== null && marche().tient({ ...p, z: 0 }) && libreAuRez(p, p);
    const pauseDuDialogue = (pause: boolean) => {
      discussions = Math.max(0, discussions + (pause ? 1 : -1));
      oeil?.suspendre(!!survol || discussions > 0);
    };
    let t = 0;
    navettes = suivreLesNavettes(racine, camera, [...barques?.navettes ?? [], ...ascenseurs.navettes], ({ x, y, z }) => auSol(x / mpc, z / mpc, 0, y) ?? y + plateau.oeilM, plateau.oeilM);
    const image = (maintenant: number) => {
      if (!visible()) { derniere = undefined; return; }
      const dt = derniere === undefined ? 0 : Math.min(0.1, (maintenant - derniere) / 1000);
      derniere = maintenant;
      t += dt;
      milieu.atmosphere.clock.value = t;
      if (survol) {
        survol.pilote.avancer(dt);
        survol.pilote.cadrer();
      }
      if (!survol && navettes?.avancer(dt)) rendu.shadowMap.needsUpdate = true;
      const mouvement = oeil?.avancer(dt), rotation = battants?.avancer(dt);
      habitants?.avancer(dt);
      if (rotation) rendu.shadowMap.needsUpdate = true;
      if (!survol && (mouvement || rotation)) {
        etages?.indiquer();
        battants?.indiquer(etages?.auRez());
        navettes?.indiquer(etages?.auRez());
      }
      if (!aDessiner && !mouvement && !rotation && !fumer && !flammes && !survol && !reglages.climat && !(averses && instantFixe.fx.temps?.precip)) return;
      fumer?.(t, camera.position.x, camera.position.z);
      flammes?.animer(t, milieu.atmosphere.night.value, rendu.getDrawingBufferSize(tampon).y);
      dessiner();
    };
    function survoler(vue: Panorama | null) {
      if (demonte) return;
      if (vue) {
        if (survol) survol.pilote.poser(vue);
        else {
          const { position, rotation, fov, near } = camera;
          survol = {
            pilote: piloterLePanorama(camera, toile, vue, origine),
            position: position.clone(), rotation: rotation.clone(), fov, near,
          };
          rendu.shadowMap.needsUpdate = true;
          oeil?.suspendre(true);
          habitants?.suspendre(true);
          indications.hidden = true;
          battants?.indiquer(false);
          navettes?.indiquer(false);
        }
        survol.pilote.cadrer();
      } else {
        if (!survol) return;
        survol.pilote.demonter();
        camera.position.copy(survol.position);
        camera.rotation.copy(survol.rotation);
        camera.fov = survol.fov;
        camera.near = survol.near;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        survol = undefined;
        habitants?.suspendre(false);
        oeil?.suspendre(discussions > 0);
        indications.hidden = false;
        etages?.indiquer();
        battants?.indiquer(etages?.auRez());
        rendu.shadowMap.needsUpdate = true;
      }
      aDessiner = true;
      derniere = undefined;
    }
    function accorderLesPortes({ flags }: EtatDesPortes) {
      if (demonte || flags === jouee.flags) return;
      jouee = { ...jouee, flags };
      espace = espaceDeLaScene(jouee, cat);
      battants?.accorder(jouee);
    }
    /** La tranche des murs, des cloisons et des cheminées à la hauteur `y`, portes et passages ouverts. */
    function trancher(y: number) {
      const points: number[] = [], indices: number[] = [], coupes = <T extends { bas: number; haut: number }>(pleins: readonly T[], niveau = 0) => pleins.filter((c) => c.bas + niveau < y && c.haut + niveau > y);
      const niveauDe = ({ planchers }: (typeof plans)[number]) => planchers.flatMap((c) => (c.emprise && altitude?.deLEmprise(c.emprise)) || [])[0];
      const parois = plans.flatMap((p) => coupes(p.planchers.flatMap((c) => c.parois), niveauDe(p))).flatMap((paroi) => [...pleinDe(paroi, paroi.bas, () => true)]);
      const souches = conduits.flatMap((c) => coupes([c], altitude?.a(c.contour[0].x, c.contour[0].y)));
      for (const plein of [...parois, ...souches.map((c) => c.contour)]) {
        const i = points.length / 3;
        for (const p of plein) points.push(p.x - origine.x, 0, p.y - origine.z);
        for (let k = 2; k < plein.length; k++) indices.push(i, i + k - 1, i + k);
      }
      tranche.geometry.dispose();
      tranche.geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3)).setIndex(indices);
      tranche.position.y = y;
      if (!tranche.parent) ensemble.add(tranche);
    }
    function plonger(centre: { x: number; y: number }, hauteurM: number, coupe: Pt) {
      const { x, y: z } = enReleve(centre), hauteur = (espace.coteDe(coupe) ?? 0) + altitudeA(coupe.x * mpc, coupe.y * mpc) + COUPE_M;
      if (!tranche.parent || tranche.position.y !== hauteur - SOUS_LA_COUPE_M) trancher(hauteur - SOUS_LA_COUPE_M);
      survoler({
        id: '', nom: '', centre: [x, 0, z], a: 0, b: 0, r: hauteurM, champ: CHAMP_DE_L_OEIL, adapter: 'plan', rapport: 0, pres: 0,
        rayonMin: hauteurM, rayonMax: hauteurM, inclinaisonMin: 0,
        plan: { altitude: hauteur, limitesX: [x, x], limitesZ: [z, z] },
      });
    }
    function poser(vue: VueDeLOeil) {
      if (demonte) return;
      if (survol) survoler(null);
      const z = vue.etage ?? 0;
      const oeilM = oeilDuVisiteurM = vue.oeilM ?? plateau.oeilM;
      const hauteur = hauteurSous(oeilM);
      const { position, rotation } = poseDeLaVue(vue, mpc, hauteur(vue.case.x, vue.case.y, z) ?? oeilM);
      camera.position.copy(position);
      camera.rotation.copy(rotation);
      camera.fov = vue.champDeg ?? CHAMP_DE_L_OEIL;
      camera.updateProjectionMatrix();
      oeil?.demonter();
      navettes?.debarquer();
      const batiLibre = avecBattants(oeilM > plateau.oeilM ? () => true
        : z ? passageDeLOeil(scene3d, cat, z, oeilM, [], () => false) : (...trajet) => marche(oeilM).auRez.passe(...trajet));
      const libre: Passage = !z && oeilM <= plateau.oeilM
        ? (de, vers, hors) => batiLibre(de, vers, hors)
          && (habitants?.passageLibre(enReleve(de), enReleve(vers), camera.position.y - oeilM) ?? true)
        : batiLibre;
      etages = escaliers.length && !z && oeilM <= plateau.oeilM
        ? suivreLesEscaliers(indications, camera, scene3d, mpc, oeilM, escaliers, libre, conduits) : undefined;
      const interieur = plans.length && !z && oeilM <= plateau.oeilM ? marcheDansLesBatiments(oeilM) : undefined;
      oeil = menerLOeil(camera, toile, mpc, z, (x, y, niveau) => hauteur(x, y, niveau, camera.position.y - oeilM), libre,
        (clic) => (etages?.auRez() ?? true) && (!!battants?.actionner(clic) || (!clic && !!navettes?.actionner())), etages, interieur, navettes?.aBord);
      oeil.suspendre(discussions > 0);
      battants?.indiquer();
      navettes?.indiquer(!z);
      derniere = undefined;
      aDessiner = true;
      rendu.shadowMap.needsUpdate = true;
    }
    /** La marche libre où un bâtiment porte un plan : la place de l'œil au bout du pas (repère de la scène), `null` arrêté, `undefined` hors des plans. */
    function marcheDansLesBatiments(oeilM: number) {
      return (u: number, v: number) => {
        if (etages && !etages.auRez()) return undefined;
        const { x, y: hauteur, z } = camera.position, de = { x: x / mpc, y: z / mpc }, a = { x: u / mpc, y: v / mpc }, ici = marche(oeilM);
        if (!ici.dansUnPlan(de) && !ici.dansUnPlan(a)) return undefined;
        const y = hauteur - oeilM, pas = ici.avancer(de, a, y);
        if (!pas) return null;
        const place = { x: pas.p.x * mpc, y: pas.y + oeilM, z: pas.p.y * mpc };
        if (!battantsLibres(pas.p)) return null;
        const auRez = Math.abs(y) < ENJAMBEE_M && Math.abs(pas.y) < ENJAMBEE_M;
        return auRez && !(habitants?.passageLibre(enReleve(de), enReleve(pas.p), y) ?? true) ? null : place;
      };
    }
    const libreEnMetres = (x: number, z: number) => placeLibre(enCases(x, z));
    function libreDansLaRue(x: number, z: number) {
      const p = enCases(x, z);
      return placeLibre(p) && !cadres.some((c, i) => p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1 && dansLeContour(p, rez[i]));
    }
    /** Le point libre selon `libre` le plus proche de `x`, `z` (mètres du relevé), à 12 m au plus, cherché d'abord vers `lacet`. */
    function arriveeLibre(x: number, z: number, lacet?: number, libre = libreDansLaRue) {
      if (libre(x, z)) return { x, z };
      const direction = lacet === undefined ? 0 : (lacet - 90) * Math.PI / 180;
      const pas = 0.25;
      for (let r = pas; r <= 12; r += pas) {
        const n = Math.ceil(2 * Math.PI * r / pas);
        for (let i = 0; i < n; i++) {
          const ecart = lacet === undefined ? i : (i % 2 ? -1 : 1) * Math.ceil(i / 2);
          const a = direction + ecart * 2 * Math.PI / n;
          const u = x + r * Math.cos(a), v = z + r * Math.sin(a);
          if (libre(u, v)) return { x: u, z: v };
        }
      }
      console.warn(`Arrivée sans point libre à 12 m : ${x}, ${z}.`);
      return { x, z };
    }
    await respirer();
    const portesDuRez = portes.filter((p) => p.baseM === undefined);
    const { adresses, acces } = adressesDevantLesSeuils(ville?.adresses ?? [], portesDuRez, libreDansLaRue);
    function poserAdresse({ x, z, lacet, tangage }: AdresseDeVille['arrivee'], emprise?: string, vue?: VueDeLOeil) {
      if (demonte) return;
      const seuil = emprise ? devantLeSeuil(portesDuRez, emprise, undefined, 3, libreDansLaRue) : undefined;
      const arrivee = seuil ?? arriveeLibre(x, z, lacet, (u, v) =>
        libreDansLaRue(u, v) && !habitants?.occupe((p) => Math.hypot(p.x - u, p.z - v) < 4 * RAYON_DE_L_OEIL_M));
      poser({
        nom: '', regard: 'immersion', case: enCases(arrivee.x, arrivee.z), lacet: seuil?.lacet ?? lacet, tangage,
        champDeg: vue?.champDeg, oeilM: vue?.oeilM,
      });
    }
    function accueillirLesHabitants() {
      if (!ville || !marche) return;
      const seuils = new Set(acces.map(({ id }) => id));
      const horsDuVisiteur = (x: number, z: number) =>
        Math.hypot(camera.position.x + origine.x - x, camera.position.z + origine.z - z) >= 2 * RAYON_DE_L_OEIL_M;
      function hauteur(x: number, z: number, depuis?: number) {
        const p = enCases(x, z);
        const niveau = auSol(p.x, p.y, 0, depuis);
        return niveau === null ? null : niveau - plateau.oeilM;
      }
      const foule = new Group();
      scene.add(foule);
      const enVille = (p: { x: number; z: number }) => ({ ...enCases(p.x, p.z), z: 0 });
      /** Voit-on de `de` à `vers`, à `hauteurM` du sol ? */
      function vueDegagee(de: { x: number; z: number; solM?: number }, vers: { x: number; z: number; solM?: number }, hauteurM: number) {
        const cote = (p: { x: number; z: number; solM?: number }) => (hauteur(p.x, p.z, p.solM) ?? 0) + hauteurM;
        return !espace.regard({ ...enVille(de), h: cote(de) }, { ...enVille(vers), cotes: [cote(vers)] }).blocked;
      }
      void installerLesHabitants(racine, camera, foule, ville.base, vie.signal, {
        cat, origine, adresses, habitants: ville.habitants, minute: () => instantDuCiel().minute, service: ville.service, auPoste: ville.auPoste,
        libre: (x, z) => horsDuVisiteur(x, z) && libreEnMetres(x, z), arriveeLibre, seuils,
        stationnement: (x, z) => {
          const point = { x, y: z };
          return horsDuVisiteur(x, z) && acces.every(({ de, vers }) => carreDeLaDistanceAuSegment(point, de, vers) >= 0.95 ** 2)
            && libreDansLaRue(x, z) && (battants?.horsDebattement(x, z) ?? true);
        },
        sol: (x, z, depuis) => hauteur(x, z, depuis) ?? 0, altitude: (x, z) => altitude?.a(x, z) ?? 0,
        passe: (de, vers) => marche().trajet(enVille(de), enVille(vers))?.z === 0 && battantsLibres(enVille(vers)),
        *chemin(de, vers) {
          const budget = DETOUR.facteur * Math.hypot(vers.x - de.x, vers.z - de.z) + DETOUR.jeuM;
          const trouve = yield* marche().cheminsDepuis(enVille(de), { budget }).chercher(enVille(vers));
          return trouve?.points.slice(1).map((p) => { const { x, y } = enReleve(p); return { x, z: y }; }) ?? [];
        },
        vueDegagee,
        suspendre: pauseDuDialogue,
      }).then((population) => {
        if (demonte) { population.demonter(); return; }
        habitants = population;
        habitants.suspendre(!!survol);
      }).catch((erreur: unknown) => {
        if (!demonte) console.warn('Habitants indisponibles.', erreur);
      });
    }
    await respirer();
    ciel?.actualiser(camera, instantDuCiel());
    montrerLesProches();
    await prechauffer(rendu, scene, ensemble, respirer, (part) => avancer(0.7 + 0.3 * part));
    taille.observe(racine);
    ajuster();
    accueillirLesHabitants();
    rendu.setAnimationLoop(image);
    return { rendu, scene, camera, adresses, dessiner, poser, poserAdresse, survoler, plonger, accorderLesPortes, demonter };
  } catch (erreur) {
    demonter();
    throw erreur;
  }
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
function pauvreteDe(emprises: NonNullable<NonNullable<Jeu['scene']>['emprises']>, mpc: number): (p: Pt) => boolean {
  const devant = 3 / mpc, maisons = emprises.flatMap((e) => (e.batisseur?.type === 'maisonMarchande' && e.batisseur.delabrement === 'forte' ? [{ contour: e.contour, boite: boiteDe(e.contour) }] : []));
  return (p) => maisons.some(({ contour, boite: { x0, x1, y0, y1 } }) => p.x > x0 - devant && p.x < x1 + devant && p.y > y0 - devant && p.y < y1 + devant
    && (dansLeContour(p, contour) || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < devant * devant)));
}

/** Ce que la crasse et la fumée laissent de la couleur d'un décor vieilli. */
const VIEILLI = new Color(0.46, 0.42, 0.38);

/** Un décor rigide garde le repère du GLB. Son origine est l'ancre de sa recette au pied du décor. */
async function decorsPoses(posesDuMonde: readonly PoseDeDecor[], saison: ReturnType<typeof currentSeason>, mpc: number, servis: Servis, abriDe: (p: Pt, hM: number) => Abri, sources: readonly SourceDeLumiere[], pauvre: (p: Pt) => boolean) {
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
 *  de même clé d'instanciation (`cleDInstance`, catalogue `aretes` à plat comme `VolumeDeScene._poses_de`) peintes une
 *  fois, de la palette de leur arête et texturées à l'étirement de la première (`peindre`), une `InstancedMesh` par
 *  maillage de la pièce, chaque instance à sa place, son lacet et son étirement exact (`poseDeLaPiece`) ; une arête
 *  sans kit servi qui porte sa pièce n'en pose aucune. La pièce d'une arête posée sur la masse (`surLaMasse`) ne garde
 *  que les maillages de ses emplacements, reculée du parement de son kit (le plus grand z des maillages `corps` de son
 *  nœud `mur`) pour que ce parement tombe sur la face de masse. */
async function aretesPosees(aretes: readonly AreteDessinee[], mpc: number, servis: Servis) {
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
