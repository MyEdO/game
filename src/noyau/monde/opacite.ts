import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { propFootTiles } from './footprint';
import type { Pt } from './path';
import { METRES_PER_LEVEL } from './relief';
import { hauteurDe, heightAt, plafondDe, plancherPresent, tileAt, type Scene } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { memoByRefDeps } from './sceneMemo';
import { terrainOpaque, terrainSolidHeightM } from './terrain';

/** Sommet des masses opaques de chaque colonne, lu en O(1) par la vision et le tir. */
export interface GrilleDesMasses {
  g: Uint8Array;
  topH: Float64Array;
  w: number;
  h: number;
}

export function caseDansGrille({ w, h }: Scene['dimensions'], x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < w && y < h;
}

function calculerGrilleDesMasses(scene: Scene, cat: Catalogue): GrilleDesMasses {
  const { w, h } = scene.dimensions;
  const g = new Uint8Array(w * h);
  const topH = new Float64Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const terrain = tileAt(scene, x, y, 0, cat);
      if (!terrainOpaque(terrain, cat)) continue;
      const i = y * w + x;
      g[i] = 1;
      topH[i] = heightAt(scene, x, y) + (terrainSolidHeightM(terrain, cat) || METRES_PER_LEVEL);
    }
  }
  const mpt = sceneMetresPerTile(scene);
  for (const e of scene.entities) {
    if (e.kind !== 'prop' || !e.decor || !entreeDe('props', e.decor.id, cat)?.opaque) continue;
    for (const { x, y } of propFootTiles(e.decor.id, e.pos, e.facing, mpt, cat)) {
      if (!caseDansGrille(scene.dimensions, x, y)) continue;
      const i = y * w + x;
      const sommet = heightAt(scene, x, y) + METRES_PER_LEVEL;
      topH[i] = g[i] ? Math.max(topH[i], sommet) : sommet;
      g[i] = 1;
    }
  }
  return { g, topH, w, h };
}

const grilleRetenue = memoByRefDeps<Scene, GrilleDesMasses>();

export function grilleDesMasses(scene: Scene, cat: Catalogue = catalogueDuProcessus()): GrilleDesMasses {
  return grilleRetenue(scene, [cat], () => calculerGrilleDesMasses(scene, cat));
}

/** La hauteur (m) à laquelle une masse opaque (`masseOcculte`) juge le regard entre `de` et `vers`, au tir comme à la
 *  vue : le plus haut de leurs sols (`hauteurDe`), si bien que deux cases se voient l'une l'autre ou pas du tout. */
export const solDuRegard = (scene: Scene, de: Pt, vers: Pt): number => Math.max(hauteurDe(scene, de), hauteurDe(scene, vers));

export function masseOcculte(grille: GrilleDesMasses, index: number, hauteur: number): boolean {
  return !!grille.g[index] && hauteur < grille.topH[index];
}

function caseAuDepart(coord: number, pas: number): number {
  const centre = Math.round(coord);
  return pas < 0 && coord === centre - 0.5 ? centre - 1 : centre;
}

/** Visite d'une colonne du rayon : sa case, son index de grille, l'intervalle paramétrique `[tIn, tOut]` du rayon (0 au
 *  départ, 1 à l'arrivée) qui la traverse, et si elle est une extrémité. Rend `true` pour arrêter le parcours. */
export type VisiteDeColonne = (x: number, y: number, index: number, tIn: number, tOut: number, extremite: boolean) => boolean;

/** Parcourt chaque colonne de la grille que le rayon `from`→`to` traverse, extrémités comprises, dans l'ordre ; un coin
 *  franchi exactement n'en ajoute aucune. Rend `true` dès qu'une visite le rend. */
export function colonnesDuRayon(grille: Scene['dimensions'], from: Pt, to: Pt, visite: VisiteDeColonne): boolean {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return false;
  const pasX = Math.sign(dx), pasY = Math.sign(dy);
  const distX = Math.abs(dx), distY = Math.abs(dy);
  let x = caseAuDepart(from.x, pasX);
  let y = caseAuDepart(from.y, pasY);
  const x0 = x, y0 = y;
  const finX = caseAuDepart(to.x, -pasX);
  const finY = caseAuDepart(to.y, -pasY);
  if ((pasX === 0 && from.x === x - 0.5) || (pasY === 0 && from.y === y - 0.5)) return false;
  let tIn = 0;
  for (;;) {
    const fin = x === finX && y === finY;
    const tOutX = x === finX ? Infinity : Math.abs(x + pasX / 2 - from.x) / distX;
    const tOutY = y === finY ? Infinity : Math.abs(y + pasY / 2 - from.y) / distY;
    const tOut = fin ? 1 : Math.min(tOutX, tOutY);
    if (caseDansGrille(grille, x, y) && visite(x, y, y * grille.w + x, tIn, tOut, fin || (x === x0 && y === y0))) return true;
    if (fin) return false;
    tIn = tOut;
    // Temps de franchissement mis au même dénominateur. Au coin, les deux axes avancent.
    const frontX = x === finX ? Infinity : Math.abs(x + pasX / 2 - from.x) * distY;
    const frontY = y === finY ? Infinity : Math.abs(y + pasY / 2 - from.y) * distX;
    if (frontX <= frontY) x += pasX;
    if (frontY <= frontX) y += pasY;
  }
}

/** Hauteurs (m) des planchers de chaque colonne qui ont un dessous : ceux qui sont le plafond (`plafondDe`) d'un plancher
 *  présent (`plancherPresent`) de la même colonne. Le relief d'une scène à une couche n'en porte aucun. */
export interface GrilleDesPlanchers {
  hauteurs: (readonly number[] | undefined)[];
}

function calculerGrilleDesPlanchers(scene: Scene, cat: Catalogue): GrilleDesPlanchers {
  const { w, h } = scene.dimensions;
  const hauteurs: (number[] | undefined)[] = new Array(w * h);
  if (scene.layers.length > 1) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const plafonds = new Set<number>();
        for (const { z } of scene.layers) {
          if (!plancherPresent(scene, x, y, z, cat)) continue;
          const plafond = plafondDe(scene, { x, y, z }, cat);
          if (Number.isFinite(plafond)) plafonds.add(plafond);
        }
        if (plafonds.size) hauteurs[y * w + x] = [...plafonds];
      }
    }
  }
  return { hauteurs };
}

const planchersRetenus = memoByRefDeps<Scene, GrilleDesPlanchers>();

export function grilleDesPlanchers(scene: Scene, cat: Catalogue = catalogueDuProcessus()): GrilleDesPlanchers {
  return planchersRetenus(scene, [cat], () => calculerGrilleDesPlanchers(scene, cat));
}

const TOLERANCE_M = 1e-9;

/** Le segment de hauteur `zDepart` (m, en `t = 0`) à `zArrivee` (en `t = 1`) franchit-il strictement, sur l'intervalle
 *  `[tIn, tOut]` de la colonne `index`, un de ses planchers (`grilleDesPlanchers`) ? Un intervalle de longueur nulle (un
 *  coin) n'en franchit aucun. */
export function plancherFranchi(
  planchers: GrilleDesPlanchers,
  index: number,
  tIn: number,
  tOut: number,
  zDepart: number,
  zArrivee: number,
): boolean {
  const hauteurs = planchers.hauteurs[index];
  if (!hauteurs || tOut - tIn <= TOLERANCE_M) return false;
  const zIn = zDepart + tIn * (zArrivee - zDepart), zOut = zDepart + tOut * (zArrivee - zDepart);
  const lo = Math.min(zIn, zOut) + TOLERANCE_M, hi = Math.max(zIn, zOut) - TOLERANCE_M;
  return hauteurs.some((hf) => lo < hf && hf < hi);
}
