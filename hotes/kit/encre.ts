/** L’encre d’un effet : ses couleurs et ses traits communs. */
import { bosses, brisee, ENCRE, hachures, hasard, LUMIERE, melange, pinceau, tache, trace, volute } from './peinture';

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

// ─── Ce qui vole ──────────────────────────────────────────────────────────────────────────────────────────────

/** La place d'un vol de `de` à `vers` à la part `u` de sa durée, haussé de sa cloche `h` à mi-vol. */
export const enVol = (de: Point, vers: Point, u: number, h: number): Point => [de[0] + (vers[0] - de[0]) * u, de[1] + (vers[1] - de[1]) * u - 4 * h * u * (1 - u)];
/** La traîne d'un vol : les places des parts `u - longueur` à `u`. */
export const traine = (de: Point, vers: Point, u: number, h: number, longueur: number, n = 6): Point[] =>
  Array.from({ length: n }, (_, i) => enVol(de, vers, Math.max(0, u - longueur * (1 - i / (n - 1))), h));

export type FaiseurDeProjectile = (de: Point, vers: Point, v: Required<Vol>) => Dessin;

/** Un corps qui vole en tournant (`tours`), peint par `corps` à sa place, et sa traîne de fumée (`fumee`). */
export const corps = (peindre: (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, k: number, couleur: string, b: readonly number[]) => void, tours: number, fumee: boolean): FaiseurDeProjectile =>
  (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => {
    const r = hasard(graine);
    const b = bosses(r, 7, 0.45);
    const nuees = Array.from({ length: 6 }, () => bosses(r, 7, 0.5));
    return {
      dureeMs,
      peindre(ctx, ms) {
        const u = ms / dureeMs;
        if (fumee) nuees.forEach((nb, i) => {
          const v = u - (i + 1) * 0.07;
          if (v < 0) return;
          const [px, py] = enVol(de, vers, v, h);
          volute(ctx, px, py - i * 1.5 * k, (3 + i * 1.3) * k, nb, '#6a645a', 1 - i / 6);
        });
        else pinceau(ctx, traine(de, vers, u, h, 0.16), 3 * k, melange(ENCRE, ENCRE, 0, 0.3), true);
        const [x, y] = enVol(de, vers, u, h);
        peindre(ctx, x, y, u * tours * Math.PI * 2, k, couleur, b);
      },
    };
  };
