import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type { Scene } from '../monde/scene';
import { heightAt, layerTiles, tileAt } from '../monde/scene';
import { translaterLaScene } from '../translationDeLaScene';
import { terrainAbsent } from '../monde/terrain';
import type { Terrain } from '../../data/schemas/defs-scenes/scene';
import { empriseDuPinceau } from '../sceneEditLecture';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Pt } from './toitures';
import { pluriel } from '../../i18n';

/** Rectangle inclusif englobant deux cases (drag de zone/bâtiment/remplissage). */
export function rectFrom(a: Pt, b: Pt): RectDeCases {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}

/** Réécrit les tuiles de la couche `z` (immuable) — base partagée des outils de terrain. */
function withLayerTiles(scene: Scene, z: number, tiles: Terrain[]): Scene {
  return { ...scene, layers: scene.layers.map((l) => (l.z === z ? { ...l, tiles } : l)) };
}

/** Peint un carré de côté `brush` centré sur p (terrain), sur la couche `z` (défaut base). */
export function paintTiles(scene: Scene, p: Pt, terrain: Terrain, brush: number, z = 0): Scene {
  const cases = empriseDuPinceau(scene.dimensions, p, brush);
  if (!cases.length) return scene;
  const { w } = scene.dimensions;
  const tiles = [...layerTiles(scene, z)];
  for (const c of cases) tiles[c.y * w + c.x] = terrain;
  return withLayerTiles(scene, z, tiles);
}

/** Remplit un rectangle de terrain (sous-mode Rectangle), sur la couche `z` (défaut base). */
export function fillTerrainRect(scene: Scene, rect: RectDeCases, terrain: Terrain, z = 0): Scene {
  const { w, h } = scene.dimensions;
  const tiles = [...layerTiles(scene, z)];
  for (let y = rect.y; y < rect.y + rect.h; y++)
    for (let x = rect.x; x < rect.x + rect.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) tiles[y * w + x] = terrain;
  return withLayerTiles(scene, z, tiles);
}

/**
 * REDIMENSIONNE la grille : chaque couche est re-tissée à la nouvelle taille, tuiles et hauteurs
 * métriques recopiées dans la zone COMMUNE — les deux tableaux par case suivent l'index aplati `y·w+x`.
 * `height` n'est conservé que s'il porte une valeur non nulle.
 *
 * La SEMENCE des cases neuves est celle de la naissance d'une couche (`addLayer`, `buildScene`) : la
 * base (`z === 0`) reçoit le sol de la semence, un étage naît ABSENT
 * (`terrainAbsent`) — agrandir une grille ne BÂTIT pas un plancher en surplomb.
 *
 * La pose passe par `putLayer`, jamais par une reconstruction directe de `layers` : le CARDINAL de la
 * grille (#1789) est gardé là et nulle part ailleurs. Les nouvelles dimensions sont posées D'ABORD,
 * c'est contre elles que le cardinal se mesure. PUR — l'éditeur n'en tient que l'appel.
 *
 * `decalage` place l'ancienne grille dans la nouvelle : la case (x,y) va en (x+dx, y+dy), et tout ce que la scène
 * positionne la suit (`translaterLaScene`) ; la zone jouable est rognée à la nouvelle grille, retirée si rien n'en
 * reste. #4392
 */
export function resizeGrid(scene: Scene, w: number, h: number, decalage: { x: number; y: number } = { x: 0, y: 0 }, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { x: dx, y: dy } = decalage;
  const retissee = scene.layers.reduce<Scene>((s, layer) => {
    const semence: Terrain = layer.z === 0 ? cat['semences-de-scene.json'].terrain.id : terrainAbsent(cat);
    const tiles = new Array(w * h).fill(semence) as Terrain[];
    const height = new Array(w * h).fill(0) as number[];
    let hasHeight = false;
    for (let y = Math.max(0, -dy); y < Math.min(scene.dimensions.h, h - dy); y++)
      for (let x = Math.max(0, -dx); x < Math.min(scene.dimensions.w, w - dx); x++) {
        const i = (y + dy) * w + x + dx;
        tiles[i] = tileAt(scene, x, y, layer.z, cat);
        const hv = heightAt(scene, x, y, layer.z);
        if (hv) { height[i] = hv; hasHeight = true; }
      }
    return putLayer(s, layer.z, tiles, hasHeight ? height : undefined);
  }, { ...scene, dimensions: { w, h }, layers: [] });
  const translatee = translaterLaScene(retissee, dx, dy);
  const zone = translatee.zoneJouable;
  if (!zone) return translatee;
  const x0 = Math.max(0, zone.x), y0 = Math.max(0, zone.y);
  const x1 = Math.min(w, zone.x + zone.w), y1 = Math.min(h, zone.y + zone.h);
  const { zoneJouable: _rognee, ...sansZone } = translatee;
  return x1 <= x0 || y1 <= y0 ? sansZone : { ...translatee, zoneJouable: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
}

/** Ajoute une couche à la cote `z` (grille « vide » = transparente, à construire), triée par z. No-op si
 *  une couche `z` existe déjà. Source unique de l'ajout de couche (éditeur multi-niveaux). */
export function addLayer(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (scene.layers.some((l) => l.z === z)) return scene;
  const tiles = new Array(scene.dimensions.w * scene.dimensions.h).fill(terrainAbsent(cat)) as Terrain[];
  return { ...scene, layers: [...scene.layers, { z, tiles }].sort((a, b) => a.z - b.z) };
}

/** Retire la couche `z`. La base (z=0) et la dernière couche sont protégées (jamais de scène sans couche). */
export function removeLayer(scene: Scene, z: number): Scene {
  if (z === 0 || scene.layers.length <= 1) return scene;
  return { ...scene, layers: scene.layers.filter((l) => l.z !== z) };
}

/** Pose (ou REMPLACE) la couche `z` avec des tuiles complètes + hauteurs optionnelles, triée par z. Brique d'import
 *  d'une grille ASCII entière (`buildScene`) et du redimensionnement — là où `paintTiles`/`paintHeight` posent case par
 *  case. */
export function putLayer(scene: Scene, z: number, tiles: Terrain[], height?: number[]): Scene {
  // CARDINAL de la grille (#1789) : le refine du schéma garde les DOCUMENTS, ce mutateur garde le
  // RUNTIME — une couche posée courte rendrait des trous que `tileAt` devrait replier, et le repli
  // masquerait la pose malformée (`terrainWalkable(undefined) === false` là où le sol est praticable).
  const attendu = scene.dimensions.w * scene.dimensions.h;
  const court = ([['tiles', tiles.length], ['height', height?.length]] as const).find(
    ([, n]) => n !== undefined && n !== attendu,
  );
  if (court)
    throw new Error(
      `putLayer : couche z=${z}, \`${court[0]}\` porte ${court[1]} entrée${pluriel(Number(court[1]))} pour une grille `
      + `${scene.dimensions.w}×${scene.dimensions.h} — il en faut EXACTEMENT ${attendu}`,
    );
  const layer = { z, tiles, ...(height ? { height } : {}) };
  const others = scene.layers.filter((l) => l.z !== z);
  return { ...scene, layers: [...others, layer].sort((a, b) => a.z - b.z) };
}
