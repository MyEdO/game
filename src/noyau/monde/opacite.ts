import { chebyshev, pasDuTrajet } from '../../engine/grid';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { propFootTiles } from './footprint';
import type { Pt } from './path';
import { METRES_PER_LEVEL } from './relief';
import { edgeOf, hauteurDe, heightAt, plafondDe, plancherPresent, tileAt, type Scene } from './scene';
import { wallOnSight } from './vueDesAretes';
import { sceneMetresPerTile } from '../../geometry/grid';
import { memoByRef, memoByRefDeps } from './sceneMemo';
import { terrainOpaque, terrainSolidHeightM } from './terrain';

/** Hauteurs (m) des masses opaques de chaque colonne, `[pied, sommet]`, lues par la vision et le tir : `-Infinity` au pied de
 *  celle qui tient au sol, le plancher de son étage à celui d'un décor. */
export interface GrilleDesMasses {
  masses: (readonly (readonly [pied: number, sommet: number])[] | undefined)[];
  w: number;
  h: number;
}

export function caseDansGrille({ w, h }: Scene['dimensions'], x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < w && y < h;
}

function calculerGrilleDesMasses(scene: Scene, cat: Catalogue): GrilleDesMasses {
  const { w, h } = scene.dimensions;
  const masses: [number, number][][] = new Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const terrain = tileAt(scene, x, y, 0, cat);
      if (!terrainOpaque(terrain, cat)) continue;
      masses[y * w + x] = [[-Infinity, heightAt(scene, x, y) + (terrainSolidHeightM(terrain, cat) || METRES_PER_LEVEL)]];
    }
  }
  const mpt = sceneMetresPerTile(scene);
  for (const e of scene.entities) {
    if (e.kind !== 'prop' || !e.decor || !entreeDe('props', e.decor.id, cat)?.opaque) continue;
    for (const { x, y } of propFootTiles(e.decor.id, e.pos, e, mpt, cat)) {
      if (!caseDansGrille(scene.dimensions, x, y)) continue;
      const sol = heightAt(scene, x, y, e.z);
      (masses[y * w + x] ??= []).push([e.z ? sol : -Infinity, sol + METRES_PER_LEVEL]);
    }
  }
  return { masses, w, h };
}

const grilleRetenue = memoByRefDeps<Scene, GrilleDesMasses>();

export function grilleDesMasses(scene: Scene, cat: Catalogue = catalogueDuProcessus()): GrilleDesMasses {
  return grilleRetenue(scene, [cat], () => calculerGrilleDesMasses(scene, cat));
}

/** La hauteur (m) à laquelle une masse opaque (`masseOcculte`) juge le contact entre `de` et `vers` : le plus haut de leurs
 *  sols (`hauteurDe`). */
export const solDuRegard = (scene: Scene, de: Pt, vers: Pt): number => Math.max(hauteurDe(scene, de), hauteurDe(scene, vers));

export function masseOcculte(grille: GrilleDesMasses, index: number, hauteur: number): boolean {
  return !!grille.masses[index]?.some(([pied, sommet]) => pied <= hauteur && hauteur < sommet);
}

/** Le sommet (m) de la masse opaque qui tient au sol de la colonne `index`, `-Infinity` sans elle. */
export function sommetAuSol(grille: GrilleDesMasses, index: number): number {
  return grille.masses[index]?.reduce((haut, [pied, sommet]) => (pied === -Infinity ? Math.max(haut, sommet) : haut), -Infinity) ?? -Infinity;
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

/** Le segment qui va de la hauteur `hIn` (m) à `hOut` dans la colonne `index` y franchit-il strictement un plancher
 *  (`grilleDesPlanchers`) ? */
function plancherFranchi(planchers: GrilleDesPlanchers, index: number, hIn: number, hOut: number): boolean {
  const hauteurs = planchers.hauteurs[index];
  if (!hauteurs) return false;
  const lo = Math.min(hIn, hOut) + TOLERANCE_M, hi = Math.max(hIn, hOut) - TOLERANCE_M;
  return hauteurs.some((hf) => lo < hf && hf < hi);
}

/** Ce qui arrête un regard sur la grille, lu par la vue, la lumière et le tir. `walls` : arêtes occultantes cardinales, clé
 *  `x,y,côté,z`. `aretes` : par arête cardinale (`edgeOf`), les hauteurs (m) et la couche `[pied, sommet, z]`
 *  (`etendueDeLArete`, `sommetDeLArete`) de ses arêtes occultantes. `sols` : le sol plein de chaque colonne, la surface (m) de sa
 *  couche la plus basse, celle du premier pont au-dessus d'une coque (`TerrainDef.coqueDeNavire`), `-Infinity` sans plancher
 *  (`plancherPresent`). */
export interface Occ extends GrilleDesMasses {
  walls: Set<string>;
  aretes: Map<string, (readonly [pied: number, sommet: number, z: number])[]>;
  planchers: GrilleDesPlanchers;
  sols: Float64Array;
}

/** L'indice de l'arête cardinale `e` (`edgeOf`) dans un tableau par case et côté d'une grille large de `w`. */
const indiceDeLArete = (w: number, { x, y, side }: NonNullable<ReturnType<typeof edgeOf>>): number => (y * w + x) * 2 + (side === 'E' ? 1 : 0);

/** Par couche qui en porte, le prédicat d'arête O(1) de la grille d'opacité, bâti UNE fois par `Occ` (`memoByRef`) et non par
 *  rayon : c'est le même pour tous les rayons d'une scène, et il en part un par case regardée. Les arêtes de
 *  `occ.walls` y sont cuites en tableau indexé par case et côté, lu à chaque pas sans clé de chaîne ; hors grille, l'arête se lit au Set. */
const edgeBlockerOf = memoByRef((occ: Occ) => {
  const parCouche = new Map<number, Uint8Array>();
  for (const cle of occ.walls) {
    const [x, y, side, z] = cle.split(',');
    let murs = parCouche.get(+z);
    if (!murs) parCouche.set(+z, murs = new Uint8Array(occ.w * occ.h * 2));
    if (caseDansGrille(occ, +x, +y)) murs[indiceDeLArete(occ.w, { x: +x, y: +y, side: side as 'N' | 'E' })] = 1;
  }
  return new Map([...parCouche].map(([z, murs]) => [z, (ax: number, ay: number, bx: number, by: number): boolean => {
    const e = edgeOf(ax, ay, bx, by);
    return !!e && (caseDansGrille(occ, e.x, e.y) ? murs[indiceDeLArete(occ.w, e)] === 1 : occ.walls.has(`${e.x},${e.y},${e.side},${z}`));
  }]));
});

/** Les arêtes dressées d'un `Occ` (`Occ.aretes`), par case et côté de sa grille large de `w`. */
interface AretesParCase { w: number; dressees: NonNullable<ReturnType<Occ['aretes']['get']>>[] }
/** Celles de `occ`, rangées UNE fois (`memoByRef`) : chaque pas de chaque rayon les lit, sans clé de chaîne. */
const aretesParCase = memoByRef((occ: Occ): AretesParCase => {
  const dressees: AretesParCase['dressees'] = [];
  for (const [cle, hauteurs] of occ.aretes) {
    const [x, y, side] = cle.split(',');
    if (caseDansGrille(occ, +x, +y)) dressees[indiceDeLArete(occ.w, { x: +x, y: +y, side: side as 'N' | 'E' })] = hauteurs;
  }
  return { w: occ.w, dressees };
});

/** Une arête occultante entre les cases adjacentes `a` et `b` de la grille se dresse-t-elle à la hauteur `h` (m), celles de
 *  la couche `hors` exceptées ? */
function areteA({ w, dressees }: AretesParCase, ax: number, ay: number, bx: number, by: number, h: number, hors: number | undefined): boolean {
  const e = edgeOf(ax, ay, bx, by);
  return !!e && !!dressees[indiceDeLArete(w, e)]?.some(([pied, sommet, z]) => z !== hors && pied < h && h < sommet);
}

/** Le rayon passe-t-il de la case `p` à la case `c` à la hauteur `h` (m) à travers une arête occultante ? Au coin
 *  franchi en diagonale, comme `wallOnSight` : seulement si ses deux contournements sont murés. `hors` : voir `areteA`. */
function areteFranchie(aretes: AretesParCase, px: number, py: number, x: number, y: number, h: number, hors: number | undefined): boolean {
  if (px === x || py === y) return areteA(aretes, px, py, x, y, h, hors);
  return (areteA(aretes, px, py, x, py, h, hors) || areteA(aretes, x, py, x, y, h, hors)) && (areteA(aretes, px, py, px, y, h, hors) || areteA(aretes, px, y, x, y, h, hors));
}

/** Ce que la grille ôte à un œil des hauteurs visées d'une case : `arrete`, aucune qu'un tir atteigne ; `cache`, aucune qu'il
 *  voie, une masse au contact de la case coupant aussi la vue ; `couvertes`, combien sont arrêtées ou coupées par la masse au
 *  contact que rencontre le dernier pas du trajet (`tilesBetween`) ; `horsStructure`, combien le sont par le sol ou une masse,
 *  mur plein compris, sans compter ni arête ni plancher. LDB 14 l.86 ; AA 76 l.15 */
export interface RegardSurLaGrille { arrete: boolean; cache: boolean; couvertes: number; horsStructure: number }

/** Ce que la scène, hors fumée, cache de la case `vers` à un œil ou une flamme à la hauteur `oeil` (m) dans la case `de` :
 *  chaque segment vers une hauteur visée s'arrête à un plancher (`plancherFranchi`), au sol plein (`Occ.sols`), à une masse
 *  hors des extrémités, à une arête dressée à sa hauteur (`areteFranchie`) ; au même étage, une arête occultante de cette
 *  couche arrête tout (`wallOnSight`), sauf `parDessus`, où chacune ne vaut que sa hauteur. */
export function regardSurLaGrille(
  scene: Scene, cat: Catalogue, occ: Occ, de: Pt, vers: Pt, oeil: number, visees: readonly number[], parDessus = false,
): RegardSurLaGrille {
  const z = de.z ?? 0, memeEtage = !parDessus && z === (vers.z ?? 0), murees = edgeBlockerOf(occ);
  if (memeEtage) {
    const murs = murees.get(z);
    if (murs && wallOnSight(scene, de, vers, z, murs, cat)) return { arrete: true, cache: true, couvertes: visees.length, horsStructure: 0 };
  }
  const toutes = (1 << visees.length) - 1;
  const pas = chebyshev(de, vers), dernierX = pasDuTrajet(de.x, vers.x, pas - 1, pas), dernierY = pasDuTrajet(de.y, vers.y, pas - 1, pas);
  const hors = memeEtage ? z : undefined, aretes = murees.size > (memeEtage && murees.has(z) ? 1 : 0) ? aretesParCase(occ) : null;
  let arretees = 0, parLaMasse = 0, auContact = 0, couvertes = 0;
  let px = NaN, py = NaN;
  colonnesDuRayon(occ, de, vers, (x, y, index, tIn, tOut, extremite) => {
    const ax = px, ay = py;
    px = x; py = y;
    const masses = extremite ? undefined : occ.masses[index];
    for (let i = 0; i < visees.length; i++) {
      const hauteur = 1 << i;
      if (parLaMasse & hauteur) continue;
      const hIn = oeil + tIn * (visees[i] - oeil), hOut = oeil + tOut * (visees[i] - oeil);
      const bas = Math.min(hIn, hOut) + TOLERANCE_M, haut = Math.max(hIn, hOut) - TOLERANCE_M;
      if (!(arretees & hauteur) && (plancherFranchi(occ.planchers, index, hIn, hOut)
        || (aretes && !Number.isNaN(ax) && areteFranchie(aretes, ax, ay, x, y, hIn, hors)))) arretees |= hauteur;
      if (bas < occ.sols[index]) parLaMasse |= hauteur;
      else if (masses?.some(([pied, sommet]) => pied <= haut && bas < sommet)) {
        if (chebyshev({ x, y }, vers) > 1) parLaMasse |= hauteur;
        else {
          auContact |= hauteur;
          if (x === dernierX && y === dernierY) couvertes |= hauteur;
        }
      }
    }
    arretees |= parLaMasse;
    return arretees === toutes;
  });
  const compter = (hauteurs: number) => visees.reduce((n, _, i) => n + (hauteurs >> i & 1), 0);
  return { arrete: arretees === toutes, cache: (arretees | auContact) === toutes, couvertes: compter(couvertes | arretees), horsStructure: compter(couvertes | parLaMasse) };
}
