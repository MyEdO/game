/** Une ville d'essai, bâtie en mètres du relevé, pour les suites de l'espace d'une scène. */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { TestScenario } from '../test-scenarios/_shared';
import { scenarioDeVille, type lireVille } from '../villes/ville';
import { creerEmprise } from '../../noyau/monde/bati/tracerEmprise';
import { batiDeLaScene, espaceDeLaScene } from '../../noyau/monde/espaceDeLaScene';
import type { Emprise, Scene } from '../../noyau/monde/scene';

export const cat = catalogueDuProcessus();
export const M = 2;
const repere = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: M };
/** Un point donné en mètres du relevé d'essai. */
export const en = (x: number, y: number, z = 0) => ({ x: x / M, y: y / M, z });
const PORTE = { type: 'porteDeFacade', modele: 'cintree', z: 0.1, largeurM: 1.2, hauteurM: 2.2, couleur: '#b9a898', teinte: '#68462e' } as const;

/** Une maison d'un étage, contour en mètres, une porte au milieu de chacun des murs `portes`. */
export const maison = (id: string, [x0, y0, x1, y1]: number[], portes: number[] = []): Emprise => ({
  ...creerEmprise(id, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x / M, y: y / M })), repere, { style: { id: 'maison' }, batisseur: {
    type: 'maisonMarchande', genre: 'marchand', floors: 2, story: 3.2, h: 6.72, rise: 1.72, couleurDuToit: '#41444b', enduit: '#afa08a', pierre: '#999183', style: 0, cheminee: false, sansFenetres: true,
  } }),
  ...(portes.length && { ajouts: portes.map((cote) => ({ ...PORTE, cote, x: 0 })) }),
});
export const monter = (s: TestScenario) => { let n = 0; return s.construire(() => `e${n++}`, cat).scene; };
const { terrain, ambiance } = cat['semences-de-scene.json'];
/** Le document de la ville d'essai. */
export const documentDeVille = (emprises: Emprise[], fleuve?: Scene['fleuve']): ReturnType<typeof lireVille> => ({
  type: 'ville', id: 'essai', label: 'Essai', maison: 'Ville d’essai.',
  scene: { id: 'essai', label: 'Essai', desc: 'Essai de l’espace.', dimensions: { w: 30, h: 30 }, terrain: terrain.id, ambiance, northDeg: 0, origineDuReleve: repere.origineDuReleve, heroStart: { x: 0, y: 0 }, fleuve },
  secteurs: [{ id: 'essai', emprises, decors: [] }],
});
export const villeDe = (emprises: Emprise[], fleuve?: Scene['fleuve']) => monter(scenarioDeVille(documentDeVille(emprises, fleuve)));
/** L'espace de `scene`, les portes que `ouverte` retient ouvertes. */
export const espace = (scene: Scene, ouverte: (id: string) => boolean = () => true) =>
  espaceDeLaScene(scene, cat, { portesOuvertes: new Set(batiDeLaScene(scene, cat).portes.map((p) => p.id).filter(ouverte)) });
/** La seule porte de `scene` sur la rue, et son milieu (m) le long du mur nord. */
export function baieDeLaPorte(scene: Scene) {
  const porte = batiDeLaScene(scene, cat).portes.find((p) => p.baseM === undefined)!;
  return { porte, x: porte.x };
}
