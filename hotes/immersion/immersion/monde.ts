/** La scène three d'un lieu. */
import type { Apports, Lieu } from './lieu';
import { AlwaysDepth, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { CHAMP_DE_L_OEIL, type Respirer, type Servis, type Ville } from './contrat';
import {
  type LanterneDeVille,
  type LotDeBati,
  type SourceDeLumiere,
  couronnesDuMonde,
  espaceDeLaScene,
  lotsDuTerrain,
  preparerLeSocle,
  sourceDuBati,
  toitsDuMonde,
  volumeDuMonde,
} from '../../../src/noyau/index';
import { type PorteesM, suivreLaPortee } from '../portee';
import { reunirLesDecors } from '../decorsReunis';
import { type Bassins, creuserLesBassins, type LotVerse, ranger } from '../bassins';
import { tracerLesCellules } from '../cellules';
import { maillageDuLot } from '../lotDuBati';
import { LOIN_DE_L_OEIL, PRES_DE_L_OEIL } from '../lumiere';
import { armerLesAscenseurs, armerLesBarques } from '../passeurs';
import { coqueSeule, instancier } from './poses';
import { poserLeTerrain } from './terrain';
import { geometrieDuMaillage, lotsDeLaGeometrie } from '../monde';
import { dessinsDuDecor } from '../dessinsDuDecor';
import { preparerParTranches } from '../respiration';
import { fumees } from '../fumees';
import { type FoyerPose, brulerLesFoyers, foyersDuModele, foyersPoses, vapeursPosees } from '../flammes';

/** La teinte de la maçonnerie tranchée par la coupe. */
const TRANCHE = 0xb9a888;

/** Où se dessinent les lots, et ce que montre selon l'œil chaque groupe de lots dessiné. */
interface ChantierDesLots {
  bassins: Bassins;
  porteesM: PorteesM;
  portees: Set<(oeil: Vector3, dedansM: number) => boolean>;
  respirer: Respirer;
}
/** Dessine `desLots`, cachés d'abord. */
async function dessinerLesLots({ bassins, porteesM, portees, respirer }: ChantierDesLots, desLots: readonly LotDeBati[]) {
  const verses: Awaited<ReturnType<Bassins['verser']>>[] = [], proches: Parameters<typeof suivreLaPortee>[0][number][] = [], loins: LotVerse[] = [];
  try {
    for (const desLot of desLots) {
      const verse = await bassins.verser(desLot);
      verses.push(verse);
      if (desLot.portee === 'loin') loins.push(verse.lot);
      else proches.push({ lot: verse.lot, portee: desLot.portee });
      await respirer();
    }
    bassins.vider();
  } catch (erreur) {
    for (const { oublier } of verses) oublier();
    throw erreur;
  }
  const accorder = suivreLaPortee(proches, porteesM);
  const montrer = (oui: boolean) => {
    for (const lot of loins) lot.montre = oui;
    if (oui) portees.add(accorder);
    else { portees.delete(accorder); for (const { lot } of proches) lot.montre = false; }
  };
  return {
    montrer,
    oublier() {
      montrer(false);
      for (const { oublier } of verses) oublier();
    },
  };
}

/** Le foyer d'un feu du bâti, selon son ton. */
const FOYER_DU_TON: Readonly<Record<Apports['feux'][number]['ton'], Pick<FoyerPose, 'genre' | 'largeurM'>>> = { flamme: { genre: 'feu', largeurM: 0.5 }, chandelle: { genre: 'flammeche', largeurM: 0.04 }, lanterne: { genre: 'lampe', largeurM: 0.3 } };

/** Monte la scène three du `lieu` : son sol, son volume, ses décors, son bâti, ses barques et ses foyers. */
export async function monterLeMonde(lieu: Lieu, { sceneDuVolume, poserLeSol, flotte, lots, cheminees, feux: feuxDuBati, aretes, decors, decorsServis }: Apports, servis: Servis, ville: Ville | undefined, respirer: Respirer, rendu: WebGLRenderer, avancer: (part: number) => void, signal: AbortSignal) {
  const {
    scene3d, cat, mpc, milieu, matiere, lire, eau, origine, altitude, altitudeA, plans, abriDe, porteesM,
  } = lieu;
  const scene = new Scene();
  const camera = new PerspectiveCamera(CHAMP_DE_L_OEIL, 1, PRES_DE_L_OEIL, LOIN_DE_L_OEIL);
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
  const cellules = tracerLesCellules(), bassins = creuserLesBassins(rendu, cellules, ensemble, matiere);
  await respirer();
  for (const traites of preparerLeSocle(scene3d, cat)) if (traites % 32 === 0) await respirer();
  await respirer();
  const pre = ville || milieu.contours.length ? await poserLeTerrain(lieu, { sceneDuVolume, poserLeSol }, servis.fichiers, espaceDeLaScene(scene3d, cat).bornes, ensemble, (sol) => ranger(rendu, cellules, sol, respirer), ville ? signal : undefined) : undefined;
  avancer(1 / 5);
  await respirer();
  // Un décor servi se dessine par son modèle : le volume n'en modèle pas les faces.
  const volume = volumeDuMonde({ ...sceneDuVolume, entities: sceneDuVolume.entities.filter((e) => e.kind !== 'prop' || !e.decor || !decorsServis.has(e.decor.id)) }, decorsServis, cat);
  await respirer();
  const lotsDuVolume: LotDeBati[] = [];
  for (const g of [...volume.morceaux, ...toitsDuMonde(sceneDuVolume, decorsServis, cat), ...couronnesDuMonde(sceneDuVolume, cat)]) {
    const { geometrie, matieres } = geometrieDuMaillage(g);
    lotsDuVolume.push(...lotsDeLaGeometrie(await poserLeSol(geometrie), matieres));
    await respirer();
  }
  avancer(2 / 5);
  const poses = [...aretes, ...decors];
  for (const { elements } of new Set(poses.flatMap((g) => g.poses))) elements[13] += altitudeA(elements[12], elements[14], elements[13]);
  await respirer();
  const { refletantes, instances } = await instancier(poses, servis.fichiers, lire, respirer);
  avancer(3 / 5);
  await respirer();
  // Les décors posés pour de bon se trient à part de ceux qui vont et viennent, portes et meubles.
  const installes = reunirLesDecors(rendu, cellules, ensemble), mobiles = reunirLesDecors(rendu, cellules, ensemble);
  for (const { maillage } of flotte ?? []) for (let i = 0; i < maillage.count; i++) { maillage.instanceMatrix.array[16 * i + 12] -= origine.x; maillage.instanceMatrix.array[16 * i + 14] -= origine.z; }
  await preparerParTranches([...instances, ...flotte ?? []], respirer, async ({ maillage, abrite }) => {
    installes.decor(await dessinsDuDecor(maillage, milieu.atmosphere, abrite), abrite).placer(maillage.instanceMatrix.array);
  });
  avancer(4 / 5);
  const portees: ChantierDesLots['portees'] = new Set([installes.suivre, mobiles.suivre]);
  const poserDesLots = (desLots: readonly LotDeBati[]) => dessinerLesLots({ bassins, porteesM, portees, respirer }, desLots);
  (await poserDesLots([...lotsDuVolume, ...lots, ...altitude ? lotsDuTerrain(altitude, origine) : []])).montrer(true);
  const ascenseurs = await armerLesAscenseurs(plans, origine, (emprise) => altitude?.deLEmprise(emprise) ?? 0, async (desLots) => {
    const corps = new Group();
    for (const lot of desLots) corps.add(await maillageDuLot(lot, matiere));
    return corps;
  });
  ensemble.add(ascenseurs.equipages);
  const fumer = fumees(scene, altitude ? cheminees.map(([x, y, z]) => [x, y + altitude.a(x, z), z]) : cheminees, origine);
  const maisonDe = new Map((scene3d.batiments ?? []).flatMap(({ emprises }) => emprises.map((e) => [e, emprises[0]])));
  const feuxDesRues = feuxDuBati.map(({ foyer: [x, y, z], ton }) => sourceDuBati({ ton, foyer: [x - origine.x, y, z - origine.z] }, mpc, cat));
  const placeDuFeu = ({ x, y, hM }: SourceDeLumiere) => new Vector3(x * mpc, hM + altitudeA(x * mpc, y * mpc, hM), y * mpc);
  const foyersDesDecors = decors.map((g) => {
    const poses = g.couleurDuFeu ? foyersPoses(foyersDuModele(g.racine), g.poses, g.abrite === true, g.couleurDuFeu) : [];
    return { poses, lanternes: !g.abrite && poses.some(({ genre }) => genre === 'lampe') ? [...poses.map(({ place }) => place), ...g.poses.map((m) => new Vector3().setFromMatrixPosition(m))] : [] };
  });
  /** Les lanternes du dehors : celles des façades, chacune à sa maison, et celles des lampadaires, à la ville. */
  const lanternes: LanterneDeVille[] = [
    ...feuxDuBati.flatMap(({ emprise, foyer: [x, , z], ton }) => (ton === 'lanterne' ? [{ x, z, maison: maisonDe.get(emprise) ?? emprise }] : [])),
    ...foyersDesDecors.flatMap((d) => d.lanternes).map(({ x, z }) => ({ x: x + origine.x, z: z + origine.z })),
  ];
  const foyers: FoyerPose[] = [
    ...foyersDesDecors.flatMap(({ poses: posees }) => posees),
    ...decors.flatMap((g) => vapeursPosees(g.racine, g.poses, g.abrite === true)),
    ...feuxDesRues.map((s, i): FoyerPose => ({ place: placeDuFeu(s), couleur: s.couleur, abrite: abriDe(s, s.hM) !== 'ciel', ...FOYER_DU_TON[feuxDuBati[i].ton] })),
  ];
  const flammes = foyers.length ? [brulerLesFoyers(scene, foyers, milieu.atmosphere.lanternes)] : [];
  signal.throwIfAborted();
  avancer(1);
  return { scene, camera, cellules, mobiles, porteur, ensemble, tranche, barques, pre, volume, refletantes, portees, dessinerLesLots: poserDesLots, ascenseurs, fumer, feuxDesRues, lanternes, placeDuFeu, foyers, flammes };
}
export type MondeMonte = Awaited<ReturnType<typeof monterLeMonde>>;
