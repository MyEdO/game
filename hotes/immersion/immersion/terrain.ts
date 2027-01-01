/** Le sol d'une ville hors du volume de sa scène, ses herbes et ses oiseaux. */
import type { Apports, Lieu } from './lieu';
import type { espaceDeLaScene } from '../../../src/noyau/index';
import { Box3, type Group, Mesh, Vector3 } from 'three';
import { champDuSol } from '../champDuSol';
import { type TerrainPeint, matiereDuSol } from '../matiereDuSol';
import { imagesDuVolume } from '../matieres';
import { prairie } from '../prairie';
import { rendreSesTableaux } from '../lotDuBati';
import { solDeCampagne, solDeLaVille } from '../sol';
import { maillageDesTouffes, touffesAuPiedDesMurs } from '../herbes';
import { volDesOiseaux } from '../volDesOiseaux';

/** Ce que le sol dessiné déborde des tracés, en mètres. */
const BORD_DU_SOL_M = 80;

/** Pose dans `ensemble` le sol plat hors du volume, rangé par `ranger` : il couvre les tracés, la marche (`bornes`) et le plan d'eau, moins le lit du fleuve. Rend sa prairie. */
export async function poserLeTerrain({ scene3d, cat, mpc, milieu, eau, origine, altitude, portes, matieres, lire }: Lieu, { sceneDuVolume, poserLeSol }: Pick<Apports, 'sceneDuVolume' | 'poserLeSol'>, fichiers: ReadonlySet<string>, bornes: ReturnType<typeof espaceDeLaScene>['bornes'], ensemble: Group, ranger: (sol: Mesh) => void) {
  const etendue = new Box3();
  for (const anneau of milieu.contours) for (const p of anneau) etendue.expandByPoint(new Vector3(p.x, 0, p.z));
  etendue.expandByScalar(BORD_DU_SOL_M);
  const { x0, y0, x1, y1 } = bornes;
  etendue.expandByPoint(new Vector3(x0 * mpc, 0, y0 * mpc)).expandByPoint(new Vector3(x1 * mpc, 0, y1 * mpc));
  if (eau) {
    const { centre: [x, , z], dimensions: [largeur, profondeur] } = eau.plan;
    etendue.union(new Box3().setFromCenterAndSize(new Vector3(x - origine.x, 0, z - origine.z), new Vector3(largeur, 0, profondeur)));
  }
  const { min, max } = etendue.clone();
  if (altitude) {
    const cadre = altitude.etendue;
    min.x = Math.min(min.x, cadre.x0 - origine.x);
    min.z = Math.min(min.z, cadre.y0 - origine.z);
    max.x = Math.max(max.x, cadre.x1 - origine.x);
    max.z = Math.max(max.z, cadre.y1 - origine.z);
  }
  const lit = eau?.fleuve.map(({ x, nord, sud }) => ({ x: x - origine.x, nord: nord - origine.z, sud: sud - origine.z }));
  const auReleve = (contour: readonly { x: number; z: number }[]) => contour.map((p) => ({ x: p.x + origine.x, z: p.z + origine.z }));
  const solDeVille = sceneDuVolume.layers[0].tiles[0];
  const traces = (scene3d.sols ?? []).map((s) => ({ ...s, terrain: s.terrain.id, contour: auReleve(s.contour.map((p) => ({ x: p.x * mpc, z: p.y * mpc }))) }));
  const champ = champDuSol(milieu.contours.map(auReleve), traces, { ville: solDeVille, cour: scene3d.reliefDefaults.cliff.id, campagne: cat['semences-de-scene.json'].terrain.id },
    eau && [...eau.fleuve.map(({ x, nord }) => ({ x, z: nord })), ...eau.fleuve.map(({ x, sud }) => ({ x, z: sud })).reverse()]);
  const terrains = await Promise.all(champ.terrains.map(async (id): Promise<TerrainPeint> => {
    const { albedo, relief: bosse, teinte } = imagesDuVolume(`terrain--${id}`, fichiers), { swatch, built, nature } = cat['terrains.json'].find((t) => t.id === id)!;
    const [image, normales] = await Promise.all([albedo ? lire(albedo, true) : null, bosse ? lire(bosse, false) : null]);
    return { albedo: image, relief: normales, teinte: teinte ? swatch : '#fff', dur: !!built, nature };
  }));
  const sous = matiereDuSol(champ, terrains, await lire('mud.webp', true), milieu.atmosphere, origine);
  // Le parvis d'un portail et le plateau de jeu portent la matière du sol.
  for (const nom of ['street', `terrain--${solDeVille}`]) matieres.set(nom, Promise.resolve(sous));
  const cadre = { x0: min.x, z0: min.z, x1: max.x, z1: max.z };
  const detail = poserLeSol(solDeLaVille(cadre, lit).translate(0, -0.02, 0));
  const campagne = solDeCampagne(cadre).translate(0, -0.02, 0);
  for (const geometrie of [detail, campagne]) {
    const sol = new Mesh(geometrie, sous);
    sol.receiveShadow = true;
    if (geometrie === detail) ranger(sol);
    rendreSesTableaux(geometrie);
    ensemble.add(sol);
  }
  ensemble.add(maillageDesTouffes(touffesAuPiedDesMurs(milieu.contours.map(auReleve), champ, portes.filter((p) => p.baseM === undefined)), (x, z) => altitude?.rue(x, z) ?? 0, origine));
  const pre = prairie(champ, terrains.map((t) => t.nature), (x, z) => altitude?.rue(x, z) ?? 0, origine, milieu.atmosphere);
  ensemble.add(...pre.maillages, volDesOiseaux(etendue, milieu.atmosphere));
  return pre;
}
