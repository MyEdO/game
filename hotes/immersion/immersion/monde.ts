/** La scène three d'un lieu. */
import type { Apports, Lieu } from './lieu';
import { AlwaysDepth, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { CHAMP_DE_L_OEIL, type Respirer, type Servis, type Ville } from './contrat';
import {
  type LotDeBati,
  type SourceDeLumiere,
  couronnesDuMonde,
  espaceDeLaScene,
  lotsDuTerrain,
  sourceDuBati,
  toitsDuMonde,
  volumeDuMonde,
} from '../../../src/noyau/index';
import { type DecorSuivi, parVoisinage, suivreLaPortee, suivreLesDecors } from '../portee';
import { maillageDuLot, rendreSesTableaux } from '../lotDuBati';
import { LOIN_DE_L_OEIL, PRES_DE_L_OEIL } from '../lumiere';
import { armerLesAscenseurs, armerLesBarques } from '../passeurs';
import { coqueSeule, instancier } from './poses';
import { poserLeTerrain } from './terrain';
import { geometrieDuMaillage } from '../monde';
import { dessinsDuDecor } from '../dessinsDuDecor';
import { fumees } from '../fumees';
import { type FoyerPose, brulerLesFoyers, foyersDuModele, foyersPoses, vapeursPosees } from '../flammes';

/** La teinte de la maçonnerie tranchée par la coupe. */
const TRANCHE = 0xb9a888;

/** Où se dessinent les lots : leurs matières, leur groupe, et ce que montre selon l'œil chaque groupe de lots dessiné. */
interface ChantierDesLots {
  matiere: Lieu['matiere'];
  ensemble: Group;
  portees: Set<(oeil: Vector3, dedansM: number) => boolean>;
  respirer: Respirer;
}
/** Dessine `desLots` dans un groupe caché. */
async function dessinerLesLots({ matiere, ensemble, portees, respirer }: ChantierDesLots, desLots: readonly LotDeBati[]) {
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

/** Monte la scène three du `lieu` : son sol, son volume, ses décors, son bâti, ses barques et ses foyers. */
export async function monterLeMonde(lieu: Lieu, { lots, cheminees, feux: feuxDuBati, aretes, decors, decorsServis }: Apports, servis: Servis, ville: Ville | undefined, respirer: Respirer) {
  const {
    scene3d, cat, mpc, sceneDuVolume, milieu, matiere, lire, eau, flotte, origine, altitude, altitudeA, poserLeSol, plans, abriDe,
  } = lieu;
  const scene = new Scene();
  const camera = new PerspectiveCamera(CHAMP_DE_L_OEIL, 1, PRES_DE_L_OEIL, LOIN_DE_L_OEIL);
  const monde = new Group();
  const ensemble = new Group();
  scene.add(ensemble);
  // L'œil se mène à plat ; ce qui le porte s'élève avec le sol.
  const porteur = new Group();
  scene.add(porteur);
  porteur.add(camera);
  const tranche = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: TRANCHE, side: DoubleSide, depthFunc: AlwaysDepth }));
  // Les murs vus par leur chant affleurent la coupe au-dessus de leur tranche.
  tranche.renderOrder = 1;
  const barques = eau && await armerLesBarques(scene3d, origine, eau.plan.centre[1], (definition) => coqueSeule(definition, cat, servis, lire));
  if (barques) ensemble.add(barques.flotte);
  if (flotte) {
    flotte.position.set(-origine.x, 0, -origine.z);
    ensemble.add(flotte);
  }
  const pre = ville || milieu.contours.length ? await poserLeTerrain(lieu, servis.fichiers, espaceDeLaScene(scene3d, cat).bornes, ensemble) : undefined;
  await respirer();
  // Un décor servi se dessine par son modèle : le volume n'en modèle pas les faces.
  const volume = volumeDuMonde({ ...sceneDuVolume, entities: sceneDuVolume.entities.filter((e) => e.kind !== 'prop' || !e.decor || !decorsServis.has(e.decor.id)) }, decorsServis, cat);
  await respirer();
  await Promise.all([...volume.morceaux, ...toitsDuMonde(sceneDuVolume, decorsServis, cat), ...couronnesDuMonde(sceneDuVolume, cat)].map(async (g) => {
    const { geometrie, matieres: noms } = geometrieDuMaillage(g);
    monde.add(new Mesh(poserLeSol(geometrie), await Promise.all(noms.map((nom) => matiere(nom)))));
  }));
  const poses = [...aretes, ...decors];
  for (const { elements } of new Set(poses.flatMap((g) => g.poses))) elements[13] += altitudeA(elements[12], elements[14], elements[13]);
  const { refletantes, instances } = await instancier(monde, poses, servis.fichiers, lire);
  monde.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  const suivis = (await Promise.all(instances.map(async ({ maillage, abrite }): Promise<DecorSuivi> => ({ abrite, dessins: await dessinsDuDecor(maillage, milieu.atmosphere, abrite) })))).flatMap(parVoisinage);
  for (const { maillage } of instances) maillage.removeFromParent();
  for (const { dessins } of suivis) for (const { dessin } of dessins) monde.add(dessin);
  ensemble.add(monde);
  const portees: ChantierDesLots['portees'] = new Set([suivreLesDecors(suivis)]);
  const poserDesLots = (desLots: readonly LotDeBati[]) => dessinerLesLots({ matiere, ensemble, portees, respirer }, desLots);
  (await poserDesLots(altitude ? [...lots, ...lotsDuTerrain(altitude, origine)] : lots)).montrer(true);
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
    ...decors.flatMap((g) => vapeursPosees(g.racine, g.poses, g.abrite === true)),
    ...feuxDesRues.map((s): FoyerPose => ({ place: placeDuFeu(s), couleur: s.couleur, abrite: abriDe(s, s.hM) !== 'ciel', ...(s.visuel === 'feu' ? { genre: 'feu', largeurM: 0.5 } : s.visuel === 'flammeche' ? { genre: 'flammeche', largeurM: 0.04 } : { genre: 'lampe', largeurM: 0.3 }) })),
  ];
  const flammes = foyers.length ? [brulerLesFoyers(scene, foyers)] : [];
  // Les ébauches, les rameaux et les foyers sont tirés : rien ne lit plus les modèles des décors.
  monde.traverse((o) => { if (o instanceof Mesh) rendreSesTableaux(o.geometry); });
  return { scene, camera, porteur, ensemble, monde, tranche, barques, pre, volume, refletantes, portees, dessinerLesLots: poserDesLots, ascenseurs, fumer, feuxDesRues, placeDuFeu, foyers, flammes };
}
export type MondeMonte = Awaited<ReturnType<typeof monterLeMonde>>;
