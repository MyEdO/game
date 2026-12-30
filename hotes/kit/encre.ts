/** L’encre d’un effet : ses couleurs et ses traits communs. */
import { brisee, ENCRE, hachures, LUMIERE, melange, tache, trace } from './peinture';

/** Un point du repère de ce que le calque couvre. */
export type Point = readonly [number, number];

/** Ce qu'un effet peint : sa durée, et sa peinture à `ms` millisecondes de son début (0 ≤ `ms` ≤ `dureeMs`). */
export interface Dessin {
  dureeMs: number;
  peindre(ctx: CanvasRenderingContext2D, ms: number): void;
}

/** La teinte de l'effet (`#rrggbb`), sa taille relative (1 : à l'échelle d'une figurine) et sa graine. */
export interface Encre {
  couleur: string;
  echelle?: number;
  graine?: number;
}

/** Un vol : sa durée, et la hauteur de sa cloche à mi-vol (dans le repère du calque). */
export interface Vol extends Encre {
  dureeMs: number;
  cloche?: number;
}

/** La hauteur du cœur d'une figure au-dessus de son pied, à l'échelle 1 : là où frappe un coup, d'où part un tir. */
export const CORPS = 50;
/** La terre que soulève un coup. */
export const TERRE = '#9c8462';
/** Le rouge d'une coupure, celui du dégradé de l'entaille. */
export const SANG = '#8a0909';
/** Les reflets verdâtres d'une fange corrompue. */
export const VERT_MALADIF = '#9fd040';
/** L'ivoire d'une dent. */
export const IVOIRE = '#eee2c4';
/** Le sable du sablier du Temps. */
export const SABLE = '#e0cfa0';

/** Un trait de foudre le long de `pts` : sa lueur, son encre, sa teinte et son cœur blanc, large de `largeur`, d'opacité `vie`. */
export function foudroyer(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, couleur: string, vie = 1) {
  trace(ctx, pts, largeur * 3.2, melange(couleur, couleur, 0, 0.3 * vie));
  trace(ctx, pts, largeur + 2.6, melange(ENCRE, ENCRE, 0, 0.9 * vie));
  trace(ctx, pts, largeur, melange(couleur, LUMIERE, 0.15, vie));
  trace(ctx, pts, largeur * 0.38, melange(LUMIERE, LUMIERE, 0, vie));
}

/** Une étincelle de foudre : un éclat brisé de trois coudes, né de `r`, de `de` vers l'angle `a` sur `long`. */
export const crepitement = (r: () => number, de: Point, a: number, long: number): Point[] => brisee(r, de, [de[0] + Math.cos(a) * long, de[1] + Math.sin(a) * long], 3, long * 0.3);

/** Une bouffée de poussière claire en (`x`, `y`), de rayon `rayon`, aux bords `b`, teinte de `couleur`, d'opacité `vie` :
 *  un lavis cerné d'encre, lisible sur un sol clair comme sur un sol sombre. */
export function bouffee(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], couleur: string, vie: number) {
  if (vie <= 0.01) return;
  tache(ctx, x, y, rayon, b, melange(couleur, LUMIERE, 0.35, 0.7 * vie), melange(ENCRE, ENCRE, 0, 0.45 * vie));
  hachures(ctx, x, y + rayon * 0.3, rayon * 0.6, 4, 0.15 * vie);
}

// ─── Les visuels d'une phase ──────────────────────────────────────────────────────────────────────────────────

export type FaiseurDeVisuel = (x: number, y: number, e: Required<Encre>) => Dessin;
