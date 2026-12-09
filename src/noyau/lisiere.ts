/**
 * LA LISIÈRE D'UNE SCÈNE (MyEdO/game#6441, MyEdO/game#6459) : le décor du dehors qu'une scène déclare (`Scene.lisiere`,
 * une entrée de `lisieres.json`) et qui se sème hors de son rectangle jouable (`Scene.zoneJouable`, #4392) quand elle
 * entre en jeu (`sceneEnJeu`). Une scène générée par le code (l'arène d'un combat) s'entoure de sa lisière par
 * `avecLaLisiere` ; une scène écrite la déclare à l'éditeur.
 */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { DIR4_ORDER } from '../geometry/dir8';
import { sceneMetresPerTile } from '../geometry/grid';
import { hash32, seedStream } from '../lib/hash';
import { terrainDuPourtour } from './lumiereDeLaScene';
import { entiteFootTiles } from './monde/footprint';
import type { RectDeCases } from '../data/schemas/grammaire/valeurs';
import { heightAt, rectJouable, solPraticable, tileAt, type Scene, type SceneEntity } from './monde/scene';
import { memoByRefDeps } from './monde/sceneMemo';
import { isSheltered, shelterField } from './monde/volume/toits';
import { terrainOpaque } from './monde/terrain';
import { poserLesNavires } from './planDeNavire';
import { putLayer, resizeGrid } from './sceneEdit';

/** Un bord de la scène (`lisieres.json`) : le nord (y vers 0) et l'ouest (x vers 0) sont au fond du plateau vu de haut. */
type BordDeLaScene = EntreeDuDataset<'lisieres'>['bords'][number];

/** La lisière dont s'entoure une scène générée : son type (`lisieres.json`), sa largeur en cases au-delà de chaque bord,
 *  et ses repères, chacun posé à sa case comptée depuis le coin nord-ouest de l'arène (négative au-delà de son bord
 *  nord ou ouest). */
export interface Lisiere {
  lisiere: Id<'lisiere'>;
  largeur: number;
  reperes?: readonly { decor: string; x: number; y: number }[];
}

/** Les bords du rectangle `r` au-delà desquels est la case (x, y). */
function bordsDe(x: number, y: number, r: RectDeCases): BordDeLaScene[] {
  return [
    ...(y < r.y ? ['nord' as const] : []),
    ...(x < r.x ? ['ouest' as const] : []),
    ...(y >= r.y + r.h ? ['sud' as const] : []),
    ...(x >= r.x + r.w ? ['est' as const] : []),
  ];
}

/** La profondeur de la case (x, y) au-delà du rectangle `r` (distance de Tchebychev), 0 dedans. */
const profondeurDe = (x: number, y: number, r: RectDeCases) => Math.max(0, r.x - x, r.y - y, x - (r.x + r.w - 1), y - (r.y + r.h - 1));

const decor = (id: string, decorId: string, x: number, y: number): SceneEntity => ({ id, kind: 'prop', decor: { id: decorId }, pos: { x, y } });

/** `scene` entourée de sa `lisiere` : sa grille agrandie de `largeur` cases de chaque côté (`resizeGrid`), son
 *  rectangle jouable borné à l'ancienne grille, le dehors couvert du sol de la case de bord la plus proche (celui du
 *  pourtour, `terrainDuPourtour`, si elle ne porte pas), ses repères posés, et sa lisière déclarée, que `sceneEnJeu`
 *  sème. */
export function avecLaLisiere(scene: Scene, { lisiere, largeur: l, reperes = [] }: Lisiere, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { w, h } = scene.dimensions;
  const pourtour = terrainDuPourtour(scene, cat);
  const agrandie = resizeGrid(scene, w + 2 * l, h + 2 * l, { x: l, y: l }, cat);
  const arene = { x: l, y: l, w, h };
  const W = w + 2 * l;
  const tiles: Terrain[] = Array.from({ length: W * (h + 2 * l) }, (_, i) => {
    const [x, y] = [i % W, Math.floor(i / W)];
    if (!bordsDe(x, y, arene).length) return tileAt(agrandie, x, y, 0, cat);
    const bord = tileAt(scene, Math.max(0, Math.min(w - 1, x - l)), Math.max(0, Math.min(h - 1, y - l)), 0, cat);
    return terrainOpaque(bord, cat) ? pourtour ?? bord : bord;
  });
  return {
    ...putLayer(agrandie, 0, tiles),
    zoneJouable: agrandie.zoneJouable ?? arene,
    lisiere: { id: lisiere },
    entities: [...agrandie.entities, ...reperes.map((r, i) => decor(`lisiere-repere-${i}`, r.decor, l + r.x, l + r.y))],
  };
}

/** `scene` sans sa lisière, son décor semé à graine tirée de la scène sur les cases au-delà des bords de son type,
 *  chacune du décor tiré au poids dans la bande qui couvre sa profondeur, tourné vers un point cardinal tiré ; une case
 *  où une entité tient déjà (`entiteFootTiles`), dont le sol ne porte pas (`solPraticable`) ou qu'un toit couvre
 *  (`isSheltered`) reste nue. */
function semerLaLisiere(scene: Scene, cat: Catalogue): Scene {
  const { lisiere, ...semee } = scene;
  const type = lisiere && entreeDe('lisieres', lisiere.id, cat);
  if (!type) return lisiere ? semee : scene;
  const { bords, bandes } = type;
  const zone = rectJouable(scene);
  const { w: W, h: H } = scene.dimensions;
  const mpt = sceneMetresPerTile(scene);
  const tenues = new Set(scene.entities.filter((e) => (e.z ?? 0) === 0).flatMap((e) => entiteFootTiles(e, mpt, cat)).map((c) => `${c.x},${c.y}`));
  const couvert = shelterField(scene, cat);
  const tirage = seedStream(hash32('lisiere', scene.id, W, H));
  const semes: SceneEntity[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = profondeurDe(x, y, zone);
    const bande = bandes.find((b) => b.min <= p && p <= b.max);
    if (!bande || !bordsDe(x, y, zone).some((b) => bords.includes(b)) || tenues.has(`${x},${y}`) || !solPraticable(scene, x, y, 0, undefined, cat) || isSheltered(couvert, x, y, heightAt(scene, x, y, 0))) continue;
    if (tirage() >= bande.densite) continue;
    let reste = tirage() * bande.decors.reduce((s, d) => s + d.poids, 0);
    const choisi = bande.decors.find((d) => (reste -= d.poids) < 0) ?? bande.decors[bande.decors.length - 1];
    semes.push({ ...decor(`lisiere-${x}-${y}`, choisi.decor.id, x, y), facing: DIR4_ORDER[Math.floor(tirage() * DIR4_ORDER.length)] });
  }
  return { ...semee, entities: [...semee.entities, ...semes] };
}

/** Une scène entrée en jeu (`sceneEnJeu`) : ce qu'elle dérive de sa scène auteur ne se dérive pas une seconde fois, le
 *  registre des scènes (`registerScene`) ne la reçoit pas. */
export type SceneEnJeu = Scene & { readonly enJeu: true };

/** La scène auteur `scene` telle qu'elle entre en jeu : les ponts de ses navires posés (`poserLesNavires`), puis sa
 *  lisière semée (`semerLaLisiere`). Retenue par `scene` et le catalogue. */
const memoriserLaSceneEnJeu = memoByRefDeps<Scene, SceneEnJeu>();
export function sceneEnJeu(scene: Scene & { readonly enJeu?: never }, cat: Catalogue = catalogueDuProcessus()): SceneEnJeu {
  return memoriserLaSceneEnJeu(scene, [cat], () => semerLaLisiere(poserLesNavires(scene, cat), cat) as SceneEnJeu);
}
