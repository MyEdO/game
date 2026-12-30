/** Les dessins d'un décor instancié, du plus proche de l'œil au plus lointain. MyEdO/game#7264 */
import { type BufferGeometry, InstancedMesh, type Material, MeshLambertMaterial, type MeshStandardMaterial } from 'three';
import type { Atmosphere } from './atmosphere';
import { ebaucheDe } from './ebauche';
import { essenceDe, massesSousLesRameaux, matiereDesRameaux, OMBRE_DES_MASSES, rameauxDe } from './feuillages';
import { mettreAuDedans } from './matieres';
import type { DessinDuDecor } from './portee';
import { faireTourner } from './rouages';
import { suivreLaNuit } from './verreDeLanterne';

/** En multiples du rayon d'un modèle : où finit son dessin plein, puis son dessin allégé, puis son ébauche, soit deux pixels et demi
 *  de rayon au champ de la marche. */
export const DESSINS = { finesse: 14, allege: 45, rayons: 300 };
/** L'écart d'un dessin allégé, en parts de la taille du modèle : un cercle de fer y tient encore sur ses douves. */
const ECART_ALLEGE = 0.004;
/** Les rameaux d'un feuillage : leur grossissement, et jusqu'où ils se dessinent, en multiples de son rayon et au moins à `plancherM` mètres. */
const FEUILLES = [{ grossis: 1, rayons: 14, plancherM: 35 }, { grossis: 2.4, rayons: 45, plancherM: 110 }] as const;
/** Celle des verres d'une lanterne servie. */
const VITRES = 'vitres';
/** L'écart d'une ébauche de feuillage, en parts de sa taille : ses rameaux en cachent les facettes. */
const ECART_D_UN_FEUILLAGE = 0.08;

/** Les dessins de `maillage`, `abrite` ou sous le ciel : le modèle, puis son ébauche ; d'un feuillage, ses rameaux sur ses masses assombries, puis son ébauche. */
export async function dessinsDuDecor(maillage: InstancedMesh, atmosphere: Atmosphere, abrite = false): Promise<DessinDuDecor[]> {
  const { geometry, material } = maillage;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const rayon = geometry.boundingSphere!.radius, loin = DESSINS.rayons * rayon, essence = Array.isArray(material) ? undefined : essenceDe(material.name),
    reduite = await ebaucheDe(geometry, essence ? ECART_D_UN_FEUILLAGE : undefined);
  const comme = (geometrie: BufferGeometry, matiere: Material | Material[], ombre: boolean) => {
    const m = new InstancedMesh(geometrie, matiere, maillage.count);
    m.name = maillage.name;
    m.castShadow = ombre;
    m.receiveShadow = true;
    m.instanceMatrix.copy(maillage.instanceMatrix);
    return m;
  };
  if (maillage.userData.tourne) for (const m of [material].flat()) faireTourner(m, atmosphere);
  for (const m of [material].flat()) if (m.name === VITRES) suivreLaNuit(m as MeshStandardMaterial, atmosphere, abrite);
  if (abrite) for (const m of [material].flat()) mettreAuDedans(m, atmosphere);
  if (!essence) {
    if (!reduite) return [{ dessin: maillage, deM: 0, aM: loin }];
    const [fin, milieu] = [DESSINS.finesse * rayon, DESSINS.allege * rayon];
    return [{ dessin: maillage, deM: 0, aM: fin }, { dessin: comme((await ebaucheDe(geometry, ECART_ALLEGE)) ?? geometry, material, true), deM: fin, aM: milieu }, { dessin: comme(reduite, material, true), deM: milieu, aM: loin }];
  }
  const pleine = material as MeshStandardMaterial, lointaine = reduite ?? geometry, { map, color, side } = pleine;
  const mate = (part: number) => new MeshLambertMaterial({ name: essence, map, color: color.clone().multiplyScalar(part), side });
  const [pres, feuillu] = FEUILLES.map((f) => Math.max(f.rayons * rayon, f.plancherM));
  return [
    { dessin: comme(massesSousLesRameaux(lointaine, essence), mate(OMBRE_DES_MASSES), true), deM: 0, aM: feuillu },
    { dessin: comme(lointaine, mate(1), true), deM: feuillu, aM: loin },
    ...FEUILLES.map(({ grossis }, k) => ({ dessin: comme(rameauxDe(geometry, essence, grossis), matiereDesRameaux(pleine, essence, atmosphere), false), deM: k ? pres : 0, aM: k ? feuillu : pres })),
  ];
}
