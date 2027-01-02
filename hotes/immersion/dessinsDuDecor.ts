/** Les dessins d'un décor instancié, du plus proche de l'œil au plus lointain. MyEdO/game#7264 */
import { type BufferGeometry, type Material, type Mesh, MeshLambertMaterial, type MeshStandardMaterial } from 'three';
import type { Atmosphere } from './atmosphere';
import { ebaucheDe } from './ebauche';
import { essenceDe, massesSousLesRameaux, matiereDesRameaux, OMBRE_DES_MASSES, rameauxDe } from './feuillages';
import { reglerLaPartDuCiel } from './matieres';
import type { DessinDuDecor } from './decorsReunis';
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

/** Le modèle `geometrie`, puis ses versions allégées, à mesure que l'œil s'éloigne ; de près, c'est l'allégée qui porte l'ombre. */
export async function dessinsDUnModele(geometrie: BufferGeometry, matiere: Material): Promise<DessinDuDecor[]> {
  if (!geometrie.boundingSphere) geometrie.computeBoundingSphere();
  const { radius: rayon } = geometrie.boundingSphere!, loin = DESSINS.rayons * rayon, reduite = await ebaucheDe(geometrie), entier = { matiere, peint: true, ombre: true };
  if (!reduite) return [{ ...entier, geometrie, deM: 0, aM: loin }];
  const [fin, milieu] = [DESSINS.finesse * rayon, DESSINS.allege * rayon], allegee = (await ebaucheDe(geometrie, ECART_ALLEGE)) ?? geometrie;
  return [{ matiere, peint: true, ombre: false, geometrie, deM: 0, aM: fin }, { matiere, peint: false, ombre: true, geometrie: allegee, deM: 0, aM: fin }, { ...entier, geometrie: allegee, deM: fin, aM: milieu }, { ...entier, geometrie: reduite, deM: milieu, aM: loin }];
}

/** Les dessins de `maillage`, `abrite` ou sous le ciel : le modèle, puis son ébauche ; d'un feuillage, ses rameaux sur ses masses assombries, puis son ébauche. */
export async function dessinsDuDecor({ geometry, material, userData }: Mesh<BufferGeometry, Material>, atmosphere: Atmosphere, abrite = false): Promise<DessinDuDecor[]> {
  if (userData.tourne) faireTourner(material, atmosphere);
  if (material.name === VITRES) suivreLaNuit(material as MeshStandardMaterial, atmosphere, abrite);
  reglerLaPartDuCiel(material, atmosphere, abrite);
  const essence = essenceDe(material.name);
  if (!essence) return dessinsDUnModele(geometry, material);
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const rayon = geometry.boundingSphere!.radius, loin = DESSINS.rayons * rayon, lointaine = (await ebaucheDe(geometry, ECART_D_UN_FEUILLAGE)) ?? geometry;
  const pleine = material as MeshStandardMaterial, { map, color, side } = pleine;
  const mate = (part: number) => new MeshLambertMaterial({ name: essence, map, color: color.clone().multiplyScalar(part), side });
  const [pres, feuillu] = FEUILLES.map((f) => Math.max(f.rayons * rayon, f.plancherM));
  return [
    { geometrie: massesSousLesRameaux(lointaine, essence), matiere: mate(OMBRE_DES_MASSES), peint: true, ombre: true, deM: 0, aM: feuillu },
    { geometrie: lointaine, matiere: mate(1), peint: true, ombre: true, deM: feuillu, aM: loin },
    ...FEUILLES.map(({ grossis }, k) => ({ geometrie: rameauxDe(geometry, essence, grossis), matiere: matiereDesRameaux(pleine, essence, atmosphere), peint: true, ombre: false, deM: k ? pres : 0, aM: k ? feuillu : pres })),
  ];
}
