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
/** La part `t`, bornée, adoucie aux deux bouts (le `smoothstep` des shaders). */
export const adoucie = (t: number) => { const b = borne(t); return b * b * (3 - 2 * b); };
/** La part de `ms` dans la fenêtre [`de`, `a`], bornée. */
export const fenetre = (ms: number, de: number, a: number) => borne((ms - de) / (a - de));
/** Une cloche 0 → 1 → 0 sur [0, 1]. */
export const cloche = (t: number) => Math.sin(Math.PI * borne(t));

/** Les bosses d'une tache : `n` rayons relatifs autour de 1. */
export const bosses = (r: () => number, n: number, ampleur: number) => Array.from({ length: n }, () => 1 - ampleur / 2 + r() * ampleur);

/** Le tour d'une tache, ajouté au chemin en cours. */
function bord(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], angle: number, ecrase: number) {
  const n = b.length;
  const pt = (i: number): Point => {
    const a = angle + (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * rayon * b[i % n], y + Math.sin(a) * rayon * b[i % n] * ecrase];
  };
  const [x0, y0] = pt(0);
  const [x1, y1] = pt(1);
  ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2);
  for (let i = 1; i <= n; i++) {
    const [ax, ay] = pt(i);
    const [bx, by] = pt(i + 1);
    ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  ctx.closePath();
}
/** Une tache d'encre de rayon `rayon` en (`x`, `y`), aux bords bosselés (`b`), tournée de `angle`, aplatie de `ecrase`
 *  en hauteur ; remplie de `fond`, cernée de `contour` si donné. */
export function tache(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], fond: string, contour = '', angle = 0, ecrase = 1) {
  if (rayon <= 0.2) return;
  ctx.beginPath();
  bord(ctx, x, y, rayon, b, angle, ecrase);
  ctx.fillStyle = fond;
  ctx.fill();
  if (contour) {
    ctx.lineWidth = Math.max(0.8, rayon / 14);
    ctx.strokeStyle = contour;
    ctx.stroke();
  }
}

/** Un anneau couché au sol, de centre (`x`, `y`), aplati de `aplati`, tracé de chaque trait `[largeur, teinte]` dans
 *  l'ordre : l'encre du bord d'abord, la teinte par-dessus ; de l'angle `de` à l'angle `a`, tout son tour si rien ne le dit. */
export function anneau(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, aplati: number, traits: readonly (readonly [number, string])[], [de, a]: readonly [number, number] = [0, Math.PI * 2]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, aplati);
  ctx.beginPath();
  ctx.arc(0, 0, rayon, de, a);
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
    const w = (largeur / 2) * (queue ? s ** 0.7 : Math.max(0, Math.sin(Math.PI * s)) ** 0.8);
    const [nx, ny] = [-(by - ay) / l, (bx - ax) / l];
    gauche.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    droite.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  /** Un coup qui finit en son plein s'arrondit, il ne se coupe pas droit. */
  const [[x0, y0], [x1, y1]] = [pts[n - 1], pts[n]], a = Math.atan2(y1 - y0, x1 - x0), rond: Point[] = queue ? [1, 2, 3, 4, 5].map((i): Point => { const t = a + Math.PI / 2 - (i / 6) * Math.PI; return [x1 + Math.cos(t) * largeur / 2, y1 + Math.sin(t) * largeur / 2]; }) : [];
  const tour = [...gauche, ...rond, ...droite.reverse()];
  ctx.beginPath(); ctx.moveTo(...tour[0]);
  for (let i = 1; i < tour.length - 1; i++) {
    const [ax, ay] = tour[i], [bx, by] = tour[i + 1];
    /** Sa pointe reste vive, le reste s'arrondit. */
    if (i === n && !queue) ctx.lineTo(ax, ay); else ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  ctx.closePath();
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

/** Du feu d'un seul tenant : `tour` en trace le contour à la part `k` de sa taille ; cerné d'encre large de `encre`, son cœur aux teintes de `coeur`. */
function deFeu(ctx: CanvasRenderingContext2D, tour: (k: number) => void, encre: number, couleur: string, coeur: readonly string[] = [melange(couleur, '#ffd24a', 0.7), LUMIERE]) {
  const sur = (k: number) => { ctx.beginPath(); tour(k); };
  ctx.lineJoin = 'round';
  sur(1); ctx.lineWidth = encre; ctx.strokeStyle = ENCRE; ctx.stroke();
  for (const [k, fond] of [[1, melange(couleur, '#5a0c04', 0.28)], [0.78, couleur], ...coeur.map((teinte, i) => [0.54 - 0.24 * i, teinte] as const)] as const) { sur(k); ctx.fillStyle = fond; ctx.fill(); }
}
/** Une boule de feu : ses bouffées ne font qu'une masse, son cœur clair vers le haut. */
export function bouleDeFeu(ctx: CanvasRenderingContext2D, bouffees: readonly Bouffee[], couleur: string) {
  const vives = bouffees.filter(({ rayon }) => rayon > 0.5);
  if (vives.length) deFeu(ctx, (k) => { for (const { x, y, rayon, b } of vives) bord(ctx, x, y - rayon * (1 - k) * 0.25, rayon * k, b, 0, 0.94); }, Math.max(1.4, vives[0].rayon / 6), couleur);
}
/** Une langue de feu : son pied, sa hauteur, sa largeur, ce dont sa pointe penche. */
export interface Langue { x: number; y: number; h: number; l: number; penche: number }
/** Un feu d'un seul tenant, teint de `couleur` : ses langues, larges du pied, se tordent jusqu'à leur pointe et ne font qu'une flamme, cernée
 *  d'encre, son cœur au plus bas, clair ou aux teintes de `coeur`. Une langue plus mince que son trait ne se peint pas. */
export function brasier(ctx: CanvasRenderingContext2D, langues: readonly Langue[], couleur: string, coeur?: readonly string[]) {
  const vives = langues.filter(({ h, l }) => h >= 1 && l >= 2.2);
  if (!vives.length) return;
  deFeu(ctx, (k) => {
    for (const { x, y, h, l, penche: p } of vives) {
      const [hh, ll, pp] = [h * k, l * (0.3 + 0.7 * k), p * k], bas = y - h * 0.05 * (1 - k);
      ctx.moveTo(x, bas);
      ctx.bezierCurveTo(x - ll * 0.75, bas, x - ll * 1.05, bas - hh * 0.3, x - ll * 0.62 - pp * 0.35, bas - hh * 0.5);
      ctx.bezierCurveTo(x - ll * 0.35 - pp * 0.7, bas - hh * 0.68, x + pp * 0.1, bas - hh * 0.8, x + pp, bas - hh);
      ctx.bezierCurveTo(x + pp * 0.75 + ll * 0.3, bas - hh * 0.82, x + ll * 0.2 + pp * 0.5, bas - hh * 0.7, x + ll * 0.58 + pp * 0.2, bas - hh * 0.52);
      ctx.bezierCurveTo(x + ll * 1.1, bas - hh * 0.32, x + ll * 0.8, bas, x, bas);
      ctx.closePath();
    }
  }, Math.max(1.4, vives[0].l / 4), couleur, coeur);
}

/** Une bouffée d'une nuée : son centre, son rayon, ses bords. */
export interface Bouffee { x: number; y: number; rayon: number; b: readonly number[] }
/** De la fumée, de la poussière ou une vapeur d'un seul tenant, dont il reste la part `vie` : ses bouffées ne font qu'une masse, cernée d'encre, son ombre au bord, sa
 *  `couleur`, puis le jour qui la prend d'en haut ; un autre trait la `cerne` au besoin. Elle ne pâlit pas : ses bouffées rétrécissent l'une après l'autre, elle se troue et s'effiloche. */
export function nuee(ctx: CanvasRenderingContext2D, masse: readonly Bouffee[], couleur: string, vie = 1, cerne = melange(ENCRE, ENCRE, 0, 0.8)) {
  const bouffees = masse.map((q, i) => ({ ...q, rayon: q.rayon * adoucie(vie * 2 - ((i * 0.618) % 1)) })).filter(({ rayon }) => rayon > 0.4);
  if (!bouffees.length) return;
  const grosse = Math.max(...bouffees.map(({ rayon }) => rayon));
  for (const [part, monte, teinte] of [[1, 0, melange(couleur, ENCRE, 0.3)], [0.9, 0.09, melange(couleur, ENCRE, 0.04)], [0.6, 0.3, melange(couleur, LUMIERE, 0.25)]] as const) {
    ctx.beginPath();
    for (const { x, y, rayon, b } of bouffees) if (rayon * part > 0.2) bord(ctx, x - rayon * monte * 0.5, y - rayon * monte, rayon * part, b.map((l) => 1 + (l - 1) * 0.4), 0, 0.86);
    if (part === 1) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.2, 0.16 * grosse); ctx.strokeStyle = cerne; ctx.stroke(); }
    ctx.fillStyle = teinte;
    ctx.fill();
  }
  /** Les plus grosses s'enroulent sur elles-mêmes, d'un trait. */
  bouffees.forEach(({ x, y, rayon }, i) => {
    if (bouffees.length < 4 || rayon < 0.72 * grosse || rayon < 7 || i % 2) return;
    pinceau(ctx, Array.from({ length: 12 }, (_, j): Point => { const s = j / 11, a = 0.5 + i + s * 4.2, l = rayon * (0.66 - 0.46 * s); return [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.82]; }), rayon * 0.13, melange(couleur, ENCRE, 0.5));
  });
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

/** La moitié d'un écu de `couleur` fendu le long de `fente`, la gauche (`cote` -1) ou la droite (1) : le milieu de l'écu en (`x`, `y`),
 *  haut d'une trentaine d'unités à l'échelle `k`, tournée de `angle`, vue couchée à mesure que `plat` descend de 1 vers 0. */
export function demiEcu(ctx: CanvasRenderingContext2D, cote: -1 | 1, x: number, y: number, k: number, angle: number, plat: number, couleur: string, fente: readonly number[]) {
  const n = fente.length, ligne = fente.map((dx, i): Point => [i === 0 || i === n - 1 ? 0 : dx, -15 + (32 * i) / (n - 1)]);
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k * plat); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(...ligne[0]);
  ctx.quadraticCurveTo(cote * 7, -12.5, cote * 13, -14.5); ctx.bezierCurveTo(cote * 14, 0, cote * 10, 11, 0, 17);
  for (let i = n - 2; i > 0; i--) ctx.lineTo(...ligne[i]);
  ctx.closePath();
  ctx.fillStyle = melange(couleur, cote < 0 ? LUMIERE : ENCRE, cote < 0 ? 0.12 : 0.22); ctx.fill();
  ctx.lineWidth = 2.1; ctx.lineJoin = 'round'; ctx.strokeStyle = ENCRE; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cote * 10.4, -11.6); ctx.bezierCurveTo(cote * 11, 0, cote * 8, 8.6, cote * 2.6, 12.6);
  ctx.lineWidth = 1.5; ctx.strokeStyle = melange(couleur, LUMIERE, 0.55); ctx.stroke();
  ctx.restore();
}

/** Le même écu encore entier, sa bordure et son pal clair, d'opacité `vie` ; la fente y descend le long de `fente` jusqu'à la part `fissure`. */
export function ecuEntier(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, couleur: string, fente: readonly number[], fissure: number, vie = 1) {
  const n = fente.length;
  ctx.save();
  ctx.globalAlpha *= vie; ctx.translate(x, y); ctx.scale(k, k); ctx.lineJoin = 'round';
  const tour = (t: number) => { ctx.beginPath(); ctx.moveTo(0, -15 * t); ctx.quadraticCurveTo(7 * t, -12.5 * t, 13 * t, -14.5 * t); ctx.bezierCurveTo(14 * t, 0, 10 * t, 11 * t, 0, 17 * t); ctx.bezierCurveTo(-10 * t, 11 * t, -14 * t, 0, -13 * t, -14.5 * t); ctx.quadraticCurveTo(-7 * t, -12.5 * t, 0, -15 * t); ctx.closePath(); };
  tour(1); ctx.lineWidth = 2.6; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = melange(couleur, ENCRE, 0.22); ctx.fill();
  tour(0.8); ctx.fillStyle = melange(couleur, LUMIERE, 0.12); ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = melange(couleur, LUMIERE, 0.55); ctx.stroke();
  const bas = fissure * (n - 1), ligne = fente.flatMap((dx, i): Point[] => (i < bas + 1 ? [[(i === 0 || i === n - 1 ? 0 : dx) * Math.min(1, bas - i + 1), -15 + (32 * Math.min(i, bas)) / (n - 1)]] : []));
  if (fissure > 0) trace(ctx, ligne, 2.4, ENCRE);
  ctx.restore();
}
