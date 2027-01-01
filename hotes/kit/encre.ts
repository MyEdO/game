/** L’encre d’un effet : ses couleurs et ses traits communs. */
import {
  bosses,
  brisee,
  ENCRE,
  hasard,
  LUMIERE,
  melange,
  pinceau,
  tache,
  trace,
  polygone,
  type Eclat,
  placeDeLEclat,
  nuee,
} from './peinture';

/** Un point du repère de ce que le calque couvre. */
export type Point = readonly [number, number];

/** Ce qu'un effet peint : sa durée, et sa peinture à `ms` millisecondes de son début (0 ≤ `ms` ≤ `dureeMs`), devant la
 *  figure qu'il prend et, pour ce qui passe `derriere` elle ou s'ouvre à ses pieds, sous elle ; `frappeMs` : quand il la frappe, à défaut dès son début ; `filtre` : ce que devient la figure elle-même. */
export interface Dessin {
  dureeMs: number;
  frappeMs?: number;
  derriere?(ctx: CanvasRenderingContext2D, ms: number): void;
  filtre?: readonly { filter: string; offset: number }[];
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
export const CORPS = 27;
/** La terre que soulève un coup. */
export const TERRE = '#9c8462';
/** Le rouge d'une coupure, celui du dégradé de l'entaille. */
export const SANG = '#8a0909';
/** Les reflets verdâtres d'une fange corrompue. */
export const VERT_MALADIF = '#9fd040';
/** L'ivoire d'une dent. */
export const IVOIRE = '#eee2c4';

/** Le sable du sablier du Temps. */
export const SABLE = '#c9b48a';

/** Une tête de bête qui charge, le front en avant, depuis la racine de sa corne. */
export const TETE_BASSE: readonly Point[] = [[4, -7], [-5, -12], [-10, -14], [-20, -24], [-20, -14], [-34, -15], [-52, -9], [-44, 0], [-50, 6], [-38, 9], [-41, 16], [-26, 14], [-14, 19], [2, 30], [12, 31], [15, 24], [9, 14], [7, 2]];

/** Un cri d'effroi : le temps qu'il dure, et jusqu'où vont ses ondes, en parts du chemin de sa bouche à qui il effraie. */
export const DUREE_DU_CRI = 1000, PORTEE_DU_CRI = 1.35;

/** Quand la première onde d'un cri passe sur qui se tient à la `part` du chemin jusqu'à celui qu'il vise, depuis son début. */
export const passageDuCri = (part: number): number => 740 * Math.max(0, Math.min(1, part / PORTEE_DU_CRI));

/** Les branches d'une étincelle de lumière. */
export const QUATRE = [1, 1, 1, 1];

/** Le bord d'une lueur couchée au sol. */
export const ROND = Array.from({ length: 12 }, () => 1);

/** Un trait de foudre le long de `pts` : sa lueur, son encre, sa teinte et son cœur blanc, large de `largeur`, d'opacité `vie`. */
export function foudroyer(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, couleur: string, vie = 1) {
  trace(ctx, pts, largeur * 3.2, melange(couleur, couleur, 0, 0.3 * vie));
  trace(ctx, pts, largeur + 2.6, melange(ENCRE, ENCRE, 0, 0.9 * vie));
  trace(ctx, pts, largeur, melange(couleur, LUMIERE, 0.15, vie));
  trace(ctx, pts, largeur * 0.38, melange(LUMIERE, LUMIERE, 0, vie));
}

/** Une étincelle de foudre : un éclat brisé de trois coudes, né de `r`, de `de` vers l'angle `a` sur `long`. */
export const crepitement = (r: () => number, de: Point, a: number, long: number): Point[] => brisee(r, de, [de[0] + Math.cos(a) * long, de[1] + Math.sin(a) * long], 3, long * 0.3);

/** Le temps d'un éclair au point d'un contact : un trait de lumière franc dans l'axe `axe`, un plus court en travers. */
export function contact(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, axe: number, vie: number) {
  if (vie <= 0) return;
  for (const [a, l, e] of [[axe, 1, 0.2], [axe + Math.PI / 2, 0.5, 0.16]]) {
    const [dx, dy] = [Math.cos(a) * rayon * l, Math.sin(a) * rayon * l], pts: Point[] = [-1, -0.5, 0, 0.5, 1].map((t) => [x + dx * t, y + dy * t]);
    pinceau(ctx, pts, rayon * e * vie, melange(LUMIERE, LUMIERE, 0, 0.95 * vie));
  }
}

/** Un éclat anguleux de rayon `t` en (`x`, `y`), tourné de `angle`. */
export function eclater(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, b: readonly number[], angle: number, teinte: string) {
  if (t < 0.4) return;
  polygone(ctx, b.slice(0, 5).map((v, i): Point => { const a = angle + (i / 5) * Math.PI * 2; return [x + Math.cos(a) * v * t, y + Math.sin(a) * v * t * 0.8]; }));
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.4, t * 0.55); ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = teinte; ctx.fill();
}

/** Où en est l'éclat `e`, `s` secondes après avoir jailli de (`x`, `y`) : en vol, ou posé là où il a touché la hauteur `sol`. */
export function chuter(e: Eclat, x: number, y: number, s: number, sol: number, k: number) {
  const au = (t: number) => placeDeLEclat({ ...e, v: e.v * k }, x, y, Math.max(0, t), 460 * k);
  if (au(s)[1] < sol) return { au, pose: null };
  let [vole, touche] = [0, s];
  for (let i = 0; i < 8; i++) { const t = (vole + touche) / 2; if (au(t)[1] >= sol) touche = t; else vole = t; }
  return { au, pose: au(touche)[0] };
}

/** Des débris jaillis de (`x`, `y`), `s` secondes après : ils volent en tournant, retombent et gisent au sol autour de `pied`, à la part `reste` de leur taille. */
export function retomber(ctx: CanvasRenderingContext2D, eclats: readonly Eclat[], x: number, y: number, s: number, pied: number, k: number, teinte: string, reste: number) {
  if (s <= 0) return;
  for (const e of eclats) {
    const sol = pied + Math.sin(e.a * 7) * 5 * k, { au, pose } = chuter(e, x, y, s, sol, k), [px, py] = pose === null ? au(s) : [pose, sol];
    eclater(ctx, px, py, e.t * k * reste, e.b, pose === null ? e.a + s * 14 : e.a, teinte);
  }
}

/** Des gouttes jaillies de (`x`, `y`), `s` secondes après : elles filent, retombent, et font leur tache au sol autour de `pied`. */
export function gicler(ctx: CanvasRenderingContext2D, gouttes: readonly Eclat[], x: number, y: number, s: number, pied: number, k: number, teinte: string, vie: number) {
  if (s <= 0) return;
  for (const g of gouttes) {
    const sol = pied + Math.sin(g.a * 7) * 5 * k, { au, pose } = chuter(g, x, y, s, sol, k);
    if (pose !== null) tache(ctx, pose, sol, g.t * 1.5 * k * vie, g.b, melange(teinte, ENCRE, 0.25), '', 0, 0.45);
    else {
      const [p, q] = [au(s), au(s - 0.035)], pts: Point[] = [q, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], p];
      pinceau(ctx, pts, g.t * 1.9 * k + 1.2, ENCRE, true); pinceau(ctx, pts, g.t * 1.9 * k, teinte, true);
    }
  }
}

// ─── Les visuels d'une phase ──────────────────────────────────────────────────────────────────────────────────

/** L'encre d'un visuel, et le côté où pousse ce qui le cause : 1 la droite de l'écran, -1 sa gauche ; la hauteur du sol, à défaut son pied ; où il va, pour qui porte au loin. */
export type FaiseurDeVisuel = (x: number, y: number, e: Required<Encre> & { sens: number; sol?: number; vers?: Point }) => Dessin;

// ─── Ce qui vole ──────────────────────────────────────────────────────────────────────────────────────────────

/** La place d'un vol de `de` à `vers` à la part `u` de sa durée, haussé de sa cloche `h` à mi-vol. */
export const enVol = (de: Point, vers: Point, u: number, h: number): Point => [de[0] + (vers[0] - de[0]) * u, de[1] + (vers[1] - de[1]) * u - 4 * h * u * (1 - u)];
/** La traîne d'un vol : les places des parts `u - longueur` à `u`. */
export const traine = (de: Point, vers: Point, u: number, h: number, longueur: number, n = 6): Point[] =>
  Array.from({ length: n }, (_, i) => enVol(de, vers, Math.max(0, u - longueur * (1 - i / (n - 1))), h));

export type FaiseurDeProjectile = (de: Point, vers: Point, v: Required<Vol>) => Dessin;

/** Un corps qui vole en tournant (`tours`), peint par `corps` à sa place, et sa traîne de fumée (`fumee`). */
export const corps = (peindre: (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, k: number, couleur: string, b: readonly number[]) => void, tours: number, fumee: boolean, claire = false): FaiseurDeProjectile =>
  (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => {
    const r = hasard(graine);
    const b = bosses(r, 7, 0.45);
    const nuees = Array.from({ length: 6 }, () => bosses(r, 7, 0.5));
    return {
      dureeMs,
      peindre(ctx, ms) {
        const u = ms / dureeMs;
        if (fumee) nuee(ctx, nuees.flatMap((b, i) => { const v = u - (i + 1) * 0.07; if (v < 0) return []; const [px, py] = enVol(de, vers, v, h); return [{ x: px, y: py - i * 1.5 * k, rayon: (4.4 - i * 0.5) * k, b }]; }), '#6a645a', 0.8);
        else pinceau(ctx, traine(de, vers, u, h, claire ? 0.26 : 0.16), (claire ? 7 : 3) * k, claire ? melange(LUMIERE, LUMIERE, 0, 0.6) : melange(ENCRE, ENCRE, 0, 0.3), true);
        const [x, y] = enVol(de, vers, u, h);
        peindre(ctx, x, y, u * tours * Math.PI * 2, k, couleur, b);
      },
    };
  };
