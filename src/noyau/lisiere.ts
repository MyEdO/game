/**
 * LA LISIÈRE D'UNE SCÈNE GÉNÉRÉE (MyEdO/game#6441) : le décor extérieur qu'un lieu sème autour du rectangle où se joue
 * une scène bâtie par le code (l'arène d'un combat). La scène s'agrandit de la lisière, son rectangle jouable reste
 * l'arène (`Scene.zoneJouable`, #4392 : la marche s'y borne), et les décors du catalogue (`props.json`) se posent au-delà,
 * en entités de la scène que les deux hôtes dessinent comme tout décor. Une scène écrite à la main pose les siens à
 * l'éditeur.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { hash32, seedStream } from '../lib/hash';
import { terrainDuPourtour } from './lumiereDeLaScene';
import { tileAt, type Scene, type SceneEntity } from './monde/scene';
import { putLayer, resizeGrid } from './sceneEdit';

/** Un bord de la scène : le nord (y vers 0) et l'ouest (x vers 0) sont au fond du plateau vu de haut. */
export type BordDeLaScene = 'nord' | 'ouest' | 'sud' | 'est';

/** La lisière qu'un lieu déclare autour de ses scènes générées : sa largeur en cases au-delà de chaque bord, les bords
 *  où le décor pousse, la part des cases de ces bords qui en portent un, les décors à y semer (ids de `props.json`)
 *  avec leur poids, et ses repères, chacun posé à sa case, comptée depuis le coin nord-ouest de l'arène (négative
 *  au-delà de son bord nord ou ouest). */
export interface Lisiere {
  largeur: number;
  bords: readonly BordDeLaScene[];
  densite: number;
  decors: readonly { decor: string; poids: number }[];
  reperes?: readonly { decor: string; x: number; y: number }[];
}

/** Les bords de la case (x, y) d'une grille dont l'arène de `w` × `h` cases commence à (`l`, `l`). */
function bordsDe(x: number, y: number, l: number, w: number, h: number): BordDeLaScene[] {
  return [
    ...(y < l ? ['nord' as const] : []),
    ...(x < l ? ['ouest' as const] : []),
    ...(y >= l + h ? ['sud' as const] : []),
    ...(x >= l + w ? ['est' as const] : []),
  ];
}

/** `scene` entourée de sa `lisiere` : sa grille agrandie de `largeur` cases de chaque côté (`resizeGrid`), couverte au
 *  dehors du terrain de son pourtour (`terrainDuPourtour`), son rectangle jouable borné à l'ancienne grille, et les
 *  décors de la lisière posés dehors : ses repères à leur case, puis, à graine tirée de la scène, un décor tiré au
 *  poids sur la part `densite` des cases de ses bords. */
export function avecLaLisiere(scene: Scene, lisiere: Lisiere, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { largeur: l } = lisiere;
  const { w, h } = scene.dimensions;
  const sol = terrainDuPourtour(scene, cat) ?? tileAt(scene, 0, 0, 0, cat);
  const agrandie = resizeGrid(scene, w + 2 * l, h + 2 * l, { x: l, y: l }, cat);
  const [W, H] = [w + 2 * l, h + 2 * l];
  const tiles: Terrain[] = Array.from({ length: W * H }, (_, i) => {
    const [x, y] = [i % W, Math.floor(i / W)];
    return bordsDe(x, y, l, w, h).length ? sol : tileAt(agrandie, x, y, 0, cat);
  });
  const bornee: Scene = { ...putLayer(agrandie, 0, tiles), zoneJouable: agrandie.zoneJouable ?? { x: l, y: l, w, h } };
  const decor = (id: string, decorId: string, x: number, y: number): SceneEntity => ({ id, kind: 'prop', decor: { id: decorId }, pos: { x, y } });
  const reperes = (lisiere.reperes ?? []).map((r, i) => decor(`lisiere-repere-${i}`, r.decor, l + r.x, l + r.y));
  const prises = new Set(reperes.map((e) => `${e.pos.x},${e.pos.y}`));
  const total = lisiere.decors.reduce((s, d) => s + d.poids, 0);
  const tirage = seedStream(hash32('lisiere', scene.id, w, h));
  const semes: SceneEntity[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bords = bordsDe(x, y, l, w, h);
    if (!bords.some((b) => lisiere.bords.includes(b)) || prises.has(`${x},${y}`)) continue;
    if (tirage() >= lisiere.densite) continue;
    let reste = tirage() * total;
    const choisi = lisiere.decors.find((d) => (reste -= d.poids) < 0) ?? lisiere.decors[lisiere.decors.length - 1];
    semes.push(decor(`lisiere-${x}-${y}`, choisi.decor, x, y));
  }
  return { ...bornee, entities: [...bornee.entities, ...reperes, ...semes] };
}
