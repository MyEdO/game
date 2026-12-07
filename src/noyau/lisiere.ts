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
import { DIR4_ORDER } from '../geometry/dir8';
import { hash32, seedStream } from '../lib/hash';
import { terrainDuPourtour } from './lumiereDeLaScene';
import { tileAt, type Scene, type SceneEntity } from './monde/scene';
import { putLayer, resizeGrid } from './sceneEdit';

/** Un bord de la scène : le nord (y vers 0) et l'ouest (x vers 0) sont au fond du plateau vu de haut. */
export type BordDeLaScene = 'nord' | 'ouest' | 'sud' | 'est';

/** Une bande de la lisière : de la profondeur `de` à la profondeur `a` (en cases au-delà de l'arène, 1 la plus proche),
 *  la part `densite` de ses cases porte un décor tiré au poids parmi `decors` (ids de `props.json`). */
export interface BandeDeLaLisiere {
  de: number;
  a: number;
  densite: number;
  decors: readonly { decor: string; poids: number }[];
}

/** La lisière qu'un lieu déclare autour de ses scènes générées : sa largeur en cases au-delà de chaque bord, les bords
 *  où le décor pousse, ses bandes, et ses repères, chacun posé à sa case, comptée depuis le coin nord-ouest de l'arène
 *  (négative au-delà de son bord nord ou ouest). */
export interface Lisiere {
  largeur: number;
  bords: readonly BordDeLaScene[];
  bandes: readonly BandeDeLaLisiere[];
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

/** La profondeur de la case (x, y) au-delà de l'arène de `w` × `h` cases qui commence à (`l`, `l`), 0 dedans. */
const profondeurDe = (x: number, y: number, l: number, w: number, h: number) => Math.max(0, l - x, l - y, x - (l + w - 1), y - (l + h - 1));

/** `scene` entourée de sa `lisiere` : sa grille agrandie de `largeur` cases de chaque côté (`resizeGrid`), couverte au
 *  dehors du terrain de son pourtour (`terrainDuPourtour`), son rectangle jouable borné à l'ancienne grille, et les
 *  décors de la lisière posés dehors : ses repères à leur case, puis, à graine tirée de la scène, sur les cases de ses
 *  bords, ceux de la bande qui couvre leur profondeur, chacun tourné vers un point cardinal tiré. */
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
  const tirage = seedStream(hash32('lisiere', scene.id, w, h));
  const semes: SceneEntity[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = profondeurDe(x, y, l, w, h);
    const bande = lisiere.bandes.find((b) => b.de <= p && p <= b.a);
    if (!bande || !bordsDe(x, y, l, w, h).some((b) => lisiere.bords.includes(b)) || prises.has(`${x},${y}`)) continue;
    if (tirage() >= bande.densite) continue;
    let reste = tirage() * bande.decors.reduce((s, d) => s + d.poids, 0);
    const choisi = bande.decors.find((d) => (reste -= d.poids) < 0) ?? bande.decors[bande.decors.length - 1];
    semes.push({ ...decor(`lisiere-${x}-${y}`, choisi.decor, x, y), facing: DIR4_ORDER[Math.floor(tirage() * DIR4_ORDER.length)] });
  }
  return { ...bornee, entities: [...bornee.entities, ...reperes, ...semes] };
}
