/**
 * Projection isométrique (2.5D « à la Baldur's Gate ») : géométrie PURE d'une grille en losanges, commune au dessin du
 * plateau et au clic qui y cherche une case (#161). Ce qui a besoin du monde (`WALL_H_M`, `isoPxToM`) vit dans
 * `src/noyau/monde/iso.ts`, qui importe cette géométrie.
 */
export const TW = 64; // largeur d'un losange (pleine)
export const TH = 32; // hauteur d'un losange (pleine)
/** La hauteur d'un pan d'arête du plateau, qui tient les mètres d'une case, en pixels. */
export const HAUTEUR_D_ARETE = TH * 1.25;
const SPRITE_HEADROOM = 160; // place au-dessus des tuiles pour les sprites hauts
export const LEVEL_H = 96; // hauteur écran (px) d'un étage
/** Hauteur (px) d'une cloison dressée sur une arête (mur `WallSeg`) : un mur = un étage, une seule échelle de hauteur
 *  dans tout le monde. */
export const WALL_H = LEVEL_H;
/** Profondeur de tri : la base (anti-diagonale ÉCRAN) PRIME (× BASE_SCALE), l'étage `z` la départage (Z_STEP) : un
 *  cran d'anti-diagonale domine toute la pile d'étages. */
const Z_STEP = 2;
const BASE_SCALE = 64;

/** Le cran de quart de tour horaire sous lequel la grille se regarde. */
export type Rot = 0 | 1 | 2 | 3;

export interface Dims {
  w: number;
  h: number;
  /** Absent : 0. */
  rot?: Rot;
}

/** L'abscisse écran de l'ancre : la tuile la plus à gauche reste visible. */
const originX = (dims: Dims): number => ((dims.rot ?? 0) % 2 ? dims.w : dims.h) * (TW / 2);

/** Coordonnée de tuile tournée (grille → espace écran tourné). */
function rotTile(x: number, y: number, dims: Dims): { x: number; y: number } {
  const { w, h } = dims;
  switch (dims.rot ?? 0) {
    case 1: return { x: y, y: w - 1 - x };
    case 2: return { x: w - 1 - x, y: h - 1 - y };
    case 3: return { x: h - 1 - y, y: x };
    default: return { x, y };
  }
}

/** Inverse de `rotTile`, valable sur des flottants. */
function unrotTile(x: number, y: number, dims: Dims): { x: number; y: number } {
  const { w, h } = dims;
  switch (dims.rot ?? 0) {
    case 1: return { x: w - 1 - y, y: x };
    case 2: return { x: w - 1 - x, y: h - 1 - y };
    case 3: return { x: y, y: h - 1 - x };
    default: return { x, y };
  }
}

/** Le point écran du centre d'une tuile, de grille CONTINUE : les coins de case (`±0.5`) s'y projettent. */
export function tileCenter(x: number, y: number, dims: Dims): { cx: number; cy: number } {
  const r = rotTile(x, y, dims);
  return { cx: originX(dims) + (r.x - r.y) * (TW / 2), cy: SPRITE_HEADROOM + (r.x + r.y) * (TH / 2) };
}

/** Inverse de `tileCenter` SANS arrondi : l'écart au centre d'une case (∈ [-0.5,0.5]) sert au choix d'une ARÊTE. */
export function screenToTileF(px: number, py: number, dims: Dims): { x: number; y: number } {
  const a = (px - originX(dims)) / (TW / 2);
  const b = (py - SPRITE_HEADROOM) / (TH / 2);
  return unrotTile((a + b) / 2, (b - a) / 2, dims);
}

/** Chemin SVG d'un losange de sol centré sur la tuile. */
export function diamondPath(x: number, y: number, dims: Dims): string {
  const { cx, cy } = tileCenter(x, y, dims);
  return `M${cx},${cy - TH / 2} L${cx + TW / 2},${cy} L${cx},${cy + TH / 2} L${cx - TW / 2},${cy} Z`;
}

/** Profondeur de tri (plus grand = devant) : la diagonale écran de la case, l'étage `z` en départage. */
export function depth(x: number, y: number, dims: Dims, z = 0): number {
  const r = rotTile(x, y, dims);
  return (r.x + r.y) * BASE_SCALE + z * Z_STEP;
}
