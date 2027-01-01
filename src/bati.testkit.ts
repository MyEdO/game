/** Les maisons des essais. */
import { catalogueDuProcessus } from './data/catalogueDuProcessus';
import { sceneMetresPerTile } from './geometry/grid';
import { scenarioDeVille } from './scenes/villes/ville';
import type { Emprise } from './noyau/monde/scene';
import { decorsDuBati } from './noyau/monde/volume/passagesDuCorps';
import { atelierDuMonde, type BatiDUnMorceau } from './noyau/monde/bati/atelierDuMonde';
import { creerEmprise } from './noyau/monde/bati/tracerEmprise';

export const cat = catalogueDuProcessus();
export const semence = cat['semences-de-scene.json'];
export const m = sceneMetresPerTile(semence);
export const rep = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: m };
export const enCases = (points: number[][]) => points.map(([x, y]) => ({ x: x / m, y: y / m }));
export const rectangle = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export type Maison = Extract<NonNullable<Emprise['batisseur']>, { type: 'maisonMarchande' }>;

/** Une maison sans fenêtres ni porte relevée, son contour en mètres. */
export function maison(id: string, points: number[][], ajouts?: Emprise['ajouts']): Emprise {
  const e = creerEmprise(id, enCases(points), rep, { style: { id: 'maison' }, batisseur: {
    type: 'maisonMarchande', genre: 'marchand', floors: 2, story: 3.2, h: 6.72, rise: 1.72, couleurDuToit: '#41444b', enduit: '#afa08a', pierre: '#999183',
    style: 0, cheminee: false, sansFenetres: !ajouts,
  } });
  return ajouts ? { ...e, ajouts } : e;
}

export type Ajout = NonNullable<Emprise['ajouts']>[number];
export type Secteur = Parameters<typeof scenarioDeVille>[0]['secteurs'][number];
export function sceneDe(coteM: number, emprises: Emprise[], decors: Secteur['decors'] = [], batiments?: Secteur['batiments']) {
  const cote = Math.ceil(coteM / m);
  const ville = { type: 'ville' as const, id: 'essai', label: 'Essai', maison: 'Ville d’essai.', scene: {
    id: 'essai', label: 'Essai', desc: 'Essai du bâti.', dimensions: { w: cote, h: cote }, terrain: semence.terrain.id, ambiance: semence.ambiance, northDeg: 0,
    origineDuReleve: rep.origineDuReleve, heroStart: { x: 0, y: 0 },
  }, secteurs: [{ id: 'essai', emprises, decors, ...(batiments && { batiments }) }] };
  let n = 0;
  return scenarioDeVille(ville).construire(() => `e${n++}`, cat).scene;
}
export function batir(...essai: Parameters<typeof sceneDe>) {
  const scene = sceneDe(...essai);
  return atelierDuMonde(scene, decorsDuBati(scene, cat));
}
/** L'aire (m²) des triangles d'une matière. */
export const aireDes = ({ lots }: Pick<BatiDUnMorceau, 'lots'>, mat: string) => lots.filter((l) => l.mat === mat).reduce((aire, { positions: p, indices }) => {
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((d) => p[3 * indices[i + k] + d])), [u, v] = [b, c].map((q) => q.map((x, d) => x - a[d]));
    aire += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return aire;
}, 0);
