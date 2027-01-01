/**
 * Les outils de peinture du kit (#5784, #5808) : l'encre, la tache, le coup de pinceau, le lavis et la gerbe tirée d'une
 * graine, que peignent les effets (`effets.ts`) et les marques des États (`etats.ts`). Ils ne rendent aucune pièce.
 */
import type { Point } from './effets';

/** L'encre des contours, sépia presque noire. */
export const ENCRE = '#1b120a';
/** Le blanc chaud des cœurs lumineux. */
export const LUMIERE = '#fff4cf';

/** Un tirage reproductible de graine `graine`, dans [0, 1[. */
export function hasard(graine: number): () => number {
  let a = graine >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rvb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** La teinte `a` mêlée de `t` à la teinte `b`, d'opacité `alpha` : en `#rrggbb` opaque, qu'un autre mélange relit. */
export function melange(a: string, b: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = rvb(a);
  const [r2, g2, b2] = rvb(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  const [r, g, v] = [m(r1, r2), m(g1, g2), m(b1, b2)];
  return alpha === 1 ? `#${[r, g, v].map((c) => c.toString(16).padStart(2, '0')).join('')}` : `rgba(${r},${g},${v},${alpha})`;
}
export const borne = (t: number) => Math.max(0, Math.min(1, t));
/** Une montée qui ralentit. */
export const sortie = (t: number) => 1 - (1 - borne(t)) ** 3;
/** La part de `ms` dans la fenêtre [`de`, `a`], bornée. */
export const fenetre = (ms: number, de: number, a: number) => borne((ms - de) / (a - de));
/** Une cloche 0 → 1 → 0 sur [0, 1]. */
export const cloche = (t: number) => Math.sin(Math.PI * borne(t));

/** Les bosses d'une tache : `n` rayons relatifs autour de 1. */
export const bosses = (r: () => number, n: number, ampleur: number) => Array.from({ length: n }, () => 1 - ampleur / 2 + r() * ampleur);

/** Une tache d'encre de rayon `rayon` en (`x`, `y`), aux bords bosselés (`b`), tournée de `angle`, aplatie de `ecrase`
 *  en hauteur ; remplie de `fond`, cernée de `contour` si donné. */
export function tache(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], fond: string, contour = '', angle = 0, ecrase = 1) {
  if (rayon <= 0.2) return;
  const n = b.length;
  const pt = (i: number): Point => {
    const a = angle + (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * rayon * b[i % n], y + Math.sin(a) * rayon * b[i % n] * ecrase];
  };
  ctx.beginPath();
  const [x0, y0] = pt(0);
  const [x1, y1] = pt(1);
  ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2);
  for (let i = 1; i <= n; i++) {
    const [ax, ay] = pt(i);
    const [bx, by] = pt(i + 1);
    ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  ctx.closePath();
  ctx.fillStyle = fond;
  ctx.fill();
  if (contour) {
    ctx.lineWidth = Math.max(0.8, rayon / 14);
    ctx.strokeStyle = contour;
    ctx.stroke();
  }
}

/** Un anneau couché au sol, de centre (`x`, `y`), aplati de `aplati`, tracé de chaque trait `[largeur, teinte]` dans
 *  l'ordre : l'encre du bord d'abord, la teinte par-dessus. */
export function anneau(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, aplati: number, traits: readonly (readonly [number, string])[]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, aplati);
  ctx.beginPath();
  ctx.arc(0, 0, rayon, 0, Math.PI * 2);
  for (const [largeur, teinte] of traits) {
    ctx.lineWidth = largeur;
    ctx.strokeStyle = teinte;
    ctx.stroke();
  }
  ctx.restore();
}

/** Un coup de pinceau le long de `pts`, effilé aux deux bouts (ou à la queue seule, `queue`), large de `largeur` en son
 *  plein, rempli de `fond`. */
export function pinceau(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, fond: string, queue = false) {
  if (pts.length < 2 || largeur <= 0.1) return;
  const gauche: Point[] = [];
  const droite: Point[] = [];
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const [ax, ay] = pts[Math.max(0, i - 1)];
    const [bx, by] = pts[Math.min(n, i + 1)];
    const l = Math.hypot(bx - ax, by - ay) || 1;
    const s = i / n;
    const w = (largeur / 2) * (queue ? Math.max(0.12, s) ** 0.8 : Math.max(0.12, Math.sin(Math.PI * s)) ** 0.7);
    const [nx, ny] = [-(by - ay) / l, (bx - ax) / l];
    gauche.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    droite.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  polygone(ctx, [...gauche, ...droite.reverse()]);
  ctx.fillStyle = fond;
  ctx.fill();
}

/** Un trait d'égale largeur `largeur` le long de `pts`, aux coudes vifs, de teinte `teinte`. */
export function trace(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, teinte: string) {
  if (pts.length < 2 || largeur <= 0.1) return;
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const p of pts.slice(1)) ctx.lineTo(...p);
  ctx.lineWidth = largeur;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = teinte;
  ctx.stroke();
}

/** Pose le chemin du polygone fermé de sommets `pts`, que l'appelant remplit ou cerne. */
export function polygone(ctx: CanvasRenderingContext2D, pts: readonly Point[]) {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const p of pts.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
}

/** Une ligne brisée de `de` à `vers` en `n` segments, chaque coude écarté au hasard de `r` d'au plus `ampleur` de part
 *  et d'autre ; ses bouts restent en place. */
export function brisee(r: () => number, de: Point, vers: Point, n: number, ampleur: number): Point[] {
  const [dx, dy] = [vers[0] - de[0], vers[1] - de[1]];
  const l = Math.hypot(dx, dy) || 1;
  return Array.from({ length: n + 1 }, (_, i): Point => {
    const e = i === 0 || i === n ? 0 : (r() - 0.5) * 2 * ampleur;
    return [de[0] + (dx * i) / n - (dy / l) * e, de[1] + (dy * i) / n + (dx / l) * e];
  });
}

/** Des hachures de gravure dans le disque (`x`, `y`, `rayon`), espacées de `pas`, à l'opacité `alpha`. */
export function hachures(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, pas: number, alpha: number) {
  if (rayon < 2 || alpha <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, rayon, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = melange(ENCRE, ENCRE, 0, alpha);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let d = -rayon * 2; d < rayon * 2; d += pas) {
    ctx.moveTo(x + d - rayon, y + rayon);
    ctx.lineTo(x + d + rayon, y - rayon);
  }
  ctx.stroke();
  ctx.restore();
}

/** Une étoile d'éclair : un cœur lumineux à `branches` pointes, de rayon `rayon`, cerné d'encre. */
export function etoile(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, branches: readonly number[], couleur: string, angle = 0) {
  if (rayon <= 0.5) return;
  const n = branches.length;
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = angle + (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? rayon * 0.42 : rayon * branches[i / 2];
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = melange(couleur, LUMIERE, 0.55);
  ctx.fill();
  ctx.lineWidth = Math.max(1, rayon / 12);
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  tache(ctx, x, y, rayon * 0.32, [1, 1, 1, 1, 1, 1], LUMIERE);
}

/** Une flamme : une langue posée en (`x`, `y`), haute de `h`, large de `l`, penchée de `penche`, teinte de `couleur`. */
export function flamme(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, l: number, penche: number, couleur: string) {
  if (h < 1) return;
  const langue = (k: number, fond: string, contour: boolean) => {
    const hh = h * k;
    const ll = l * k;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - ll, y - hh * 0.1, x - ll * 0.6 + penche * 0.4, y - hh * 0.7, x + penche, y - hh);
    ctx.bezierCurveTo(x + ll * 0.6 + penche * 0.4, y - hh * 0.7, x + ll, y - hh * 0.1, x, y);
    ctx.closePath();
    ctx.fillStyle = fond;
    ctx.fill();
    if (contour) {
      ctx.lineWidth = Math.max(0.9, l / 9);
      ctx.strokeStyle = ENCRE;
      ctx.stroke();
    }
  };
  langue(1, melange(couleur, '#5a0c04', 0.25), true);
  langue(0.66, melange(couleur, LUMIERE, 0.45), false);
  langue(0.34, LUMIERE, false);
}

/** Une volute de fumée ou de souffle : une tache lavée, hachurée, cernée d'encre pâle, d'opacité `alpha`. */
export function volute(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], couleur: string, alpha: number) {
  if (alpha <= 0.01) return;
  tache(ctx, x, y, rayon, b, melange(couleur, '#8a8070', 0.35, 0.5 * alpha), melange(ENCRE, ENCRE, 0, 0.55 * alpha));
  hachures(ctx, x, y, rayon * 0.85, 4, 0.35 * alpha);
}

/** Un jet de particules tirées une fois : `n` éclats, chacun son angle, sa vitesse, sa taille et sa graine. */
export interface Eclat { a: number; v: number; t: number; b: number[]; d: number }
/** Les bornes d'un tirage de gerbe : l'`ouverture` autour de l'`axe` (radians), la vitesse `v`, la taille `t` et le retard `d`. */
export interface Tirage { ouverture?: number; axe?: number; v?: readonly [number, number]; t?: readonly [number, number]; d?: readonly [number, number] }
export function gerbe(r: () => number, n: number, { ouverture = Math.PI * 2, axe = 0, v = [60, 160], t = [2, 5], d = [0, 0] }: Tirage = {}): Eclat[] {
  return Array.from({ length: n }, () => ({
    a: axe + (r() - 0.5) * ouverture, v: v[0] + r() * (v[1] - v[0]), t: t[0] + r() * (t[1] - t[0]), b: bosses(r, 7, 0.5), d: d[0] + r() * (d[1] - d[0]),
  }));
}
/** La place d'un éclat à `s` secondes : lancé de (`x`, `y`), freiné, tiré vers le bas par `poids`. */
export const placeDeLEclat = (e: Eclat, x: number, y: number, s: number, poids: number): Point => {
  const course = (e.v * (1 - Math.exp(-3 * s))) / 3;
  return [x + Math.cos(e.a) * course, y + Math.sin(e.a) * course * 0.75 + poids * s * s];
};
/** Les éclats `gerbe` lancés de `de` il y a `s` secondes, tirés par `poids`, chacun sa tache de `fond` à la taille `taille`. */
export function giclee(
  ctx: CanvasRenderingContext2D, gerbe: readonly Eclat[], [x, y]: Point, s: number, poids: number, taille: number, fond: string, contour = '',
): void {
  for (const e of gerbe) tache(ctx, ...placeDeLEclat(e, x, y, s, poids), e.t * taille, e.b, fond, contour);
}
