/**
 * LES EFFETS DU KIT (#5784) : ce qui jaillit d'un coup, d'un sort ou d'une zone, peint à l'encre et au lavis, à la manière
 * des gravures du kit, jamais en pixels. Un effet est un `Dessin` : sa durée, et ce qu'il peint à chaque instant, tiré
 * d'avance d'une graine (le même effet se rejoue à l'identique). `VISUELS` dessine chaque visuel d'une phase à son point,
 * `PROJECTILES` chaque chose qui vole d'un point à un autre ; un `CalqueDEffets` les
 * peint par-dessus ce qu'il couvre, `secouer` ébranle une scène. Les noms de `VISUELS` et de `PROJECTILES` sont ceux du
 * catalogue des rendus du noyau (`src/data/schemas/defs/rendus.ts`), que l'affichage qui les joue confronte.
 * Méthode inspirée de pixelfx (https://github.com/patch-gg/pixelfx, MIT) : l'effet en code, la palette en paramètre,
 * l'arrêt sur image au contact.
 */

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

/** L'encre des contours, sépia presque noire. */
const ENCRE = '#1b120a';
/** La hauteur du cœur d'une figure au-dessus de son pied, à l'échelle 1 : là où frappe un coup, d'où part un tir. */
const CORPS = 50;
/** La terre que soulève un coup. */
const TERRE = '#9c8462';
/** Le rouge d'une coupure, celui du dégradé de l'entaille sous Godot. */
const SANG = '#8a0909';
/** Le blanc chaud des cœurs lumineux. */
const LUMIERE = '#fff4cf';

// ─── Outils de peinture ───────────────────────────────────────────────────────────────────────────────────────

/** Un tirage reproductible de graine `graine`, dans [0, 1[. */
function hasard(graine: number): () => number {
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
/** La teinte `a` mêlée de `t` à la teinte `b`, d'opacité `alpha`. */
function melange(a: string, b: string, t: number, alpha = 1): string {
  const [r1, g1, b1] = rvb(a);
  const [r2, g2, b2] = rvb(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgba(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)},${alpha})`;
}
const borne = (t: number) => Math.max(0, Math.min(1, t));
/** Une montée qui ralentit. */
const sortie = (t: number) => 1 - (1 - borne(t)) ** 3;
/** La part de `ms` dans la fenêtre [`de`, `a`], bornée. */
const fenetre = (ms: number, de: number, a: number) => borne((ms - de) / (a - de));
/** Une cloche 0 → 1 → 0 sur [0, 1]. */
const cloche = (t: number) => Math.sin(Math.PI * borne(t));

/** Les bosses d'une tache : `n` rayons relatifs autour de 1. */
const bosses = (r: () => number, n: number, ampleur: number) => Array.from({ length: n }, () => 1 - ampleur / 2 + r() * ampleur);

/** Une tache d'encre de rayon `rayon` en (`x`, `y`), aux bords bosselés (`b`), tournée de `angle`, aplatie de `ecrase`
 *  en hauteur ; remplie de `fond`, cernée de `contour` si donné. */
function tache(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], fond: string, contour = '', angle = 0, ecrase = 1) {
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
function anneau(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, aplati: number, traits: readonly (readonly [number, string])[]) {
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
function pinceau(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, fond: string, queue = false) {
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
  ctx.beginPath();
  ctx.moveTo(...gauche[0]);
  for (const p of gauche.slice(1)) ctx.lineTo(...p);
  for (const p of droite.reverse()) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = fond;
  ctx.fill();
}

/** Des hachures de gravure dans le disque (`x`, `y`, `rayon`), espacées de `pas`, à l'opacité `alpha`. */
function hachures(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, pas: number, alpha: number) {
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
function etoile(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, branches: readonly number[], couleur: string, angle = 0) {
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
function flamme(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, l: number, penche: number, couleur: string) {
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
function volute(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], couleur: string, alpha: number) {
  if (alpha <= 0.01) return;
  tache(ctx, x, y, rayon, b, melange(couleur, '#8a8070', 0.35, 0.5 * alpha), melange(ENCRE, ENCRE, 0, 0.55 * alpha));
  hachures(ctx, x, y, rayon * 0.85, 4, 0.35 * alpha);
}

/** Un jet de particules tirées une fois : `n` éclats, chacun son angle, sa vitesse, sa taille et sa graine. */
interface Eclat { a: number; v: number; t: number; b: number[]; d: number }
/** Les bornes d'un tirage de gerbe : l'`ouverture` autour de l'`axe` (radians), la vitesse `v`, la taille `t` et le retard `d`. */
interface Tirage { ouverture?: number; axe?: number; v?: readonly [number, number]; t?: readonly [number, number]; d?: readonly [number, number] }
function gerbe(r: () => number, n: number, { ouverture = Math.PI * 2, axe = 0, v = [60, 160], t = [2, 5], d = [0, 0] }: Tirage = {}): Eclat[] {
  return Array.from({ length: n }, () => ({
    a: axe + (r() - 0.5) * ouverture, v: v[0] + r() * (v[1] - v[0]), t: t[0] + r() * (t[1] - t[0]), b: bosses(r, 7, 0.5), d: d[0] + r() * (d[1] - d[0]),
  }));
}
/** La place d'un éclat à `s` secondes : lancé de (`x`, `y`), freiné, tiré vers le bas par `poids`. */
const placeDeLEclat = (e: Eclat, x: number, y: number, s: number, poids: number): Point => {
  const course = (e.v * (1 - Math.exp(-3 * s))) / 3;
  return [x + Math.cos(e.a) * course, y + Math.sin(e.a) * course * 0.75 + poids * s * s];
};

// ─── Les visuels d'une phase ──────────────────────────────────────────────────────────────────────────────────

type FaiseurDeVisuel = (x: number, y: number, e: Required<Encre>) => Dessin;

/** Les visuels d'une phase, chacun peint au pied de la figure ou sur la case qu'il touche, par le nom que lui donne le
 *  catalogue des rendus. */
export const VISUELS = {
  /** Le feu et la fumée d'une bouche à poudre. */
  'eclair-de-bouche': (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const branches = bosses(r, 7, 0.9);
    const fumee = gerbe(r, 5, { v: [20, 50], t: [6, 11] });
    return {
      dureeMs: 650,
      peindre(ctx, ms) {
        for (const f of fumee) {
          const u = fenetre(ms, 80, 650);
          const [px, py] = placeDeLEclat(f, x, y, u * 0.6, -40);
          volute(ctx, px, py, f.t * k * (0.6 + u), f.b, '#7a746a', 1 - u);
        }
        const flash = 1 - fenetre(ms, 0, 170);
        etoile(ctx, x, y, 22 * k * flash, branches, couleur, graine);
      },
    };
  },
  /** Les volutes qui se nouent autour du lanceur et convergent vers lui. */
  canalisation: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const fils = gerbe(r, 10, { v: [40, 64], t: [3, 5] });
    const b = bosses(r, 7, 0.3);
    return {
      dureeMs: 700,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 700);
        const vie = Math.min(1, 0.7 + ms / 80) * (1 - fenetre(ms, 560, 700));
        const cy = y - 24 * k;
        const rayon = 52 * k * (1 - sortie(u) * 0.7);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, 0.5);
        ctx.rotate(u * 2.4);
        ctx.setLineDash([8 * k, 5 * k]);
        ctx.beginPath();
        ctx.arc(0, 0, rayon, 0, Math.PI * 2);
        ctx.lineWidth = 3.4 * k;
        ctx.strokeStyle = melange(ENCRE, ENCRE, 0, 0.7 * vie);
        ctx.stroke();
        ctx.lineWidth = 2 * k;
        ctx.strokeStyle = melange(couleur, LUMIERE, 0.2, vie);
        ctx.stroke();
        ctx.restore();
        for (const f of fils) {
          const tour = f.a + u * 3.6;
          const dist = f.v * k * (1 - u * 0.85);
          const queue = Array.from({ length: 7 }, (_, i): Point => {
            const t2 = tour - i * 0.2;
            const d2 = dist + i * 3 * k;
            return [x + Math.cos(t2) * d2, cy + Math.sin(t2) * d2 * 0.55];
          }).reverse();
          pinceau(ctx, queue, f.t * k * 2.6 + 2, melange(ENCRE, ENCRE, 0, 0.65 * vie), true);
          pinceau(ctx, queue, f.t * k * 2.6, melange(couleur, LUMIERE, 0.25, vie), true);
          tache(ctx, ...queue[queue.length - 1], f.t * k * 0.9 * vie, f.b, melange(couleur, LUMIERE, 0.65));
        }
        const coeur = sortie(u) * (1 - fenetre(ms, 600, 700));
        tache(ctx, x, cy, 13 * k * coeur, b, melange(couleur, LUMIERE, 0.35), ENCRE, u * 4);
        tache(ctx, x, cy, 6 * k * coeur, [1, 1, 1, 1, 1, 1], LUMIERE);
      },
    };
  },
  /** Les étincelles d'un fer qui heurte un fer. */
  etincelles: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const eclats = gerbe(r, 16, { v: [110, 240], t: [9, 18] });
    return {
      dureeMs: 560,
      peindre(ctx, ms) {
        const s = ms / 1000;
        const vie = 1 - fenetre(ms, 220, 560) ** 2;
        for (const e of eclats) {
          const p = placeDeLEclat(e, x, y, s, 260);
          const q = placeDeLEclat(e, x, y, Math.max(0, s - 0.03), 260);
          const lg = e.t * k * vie;
          const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
          const bout: Point = [p[0] - ((p[0] - q[0]) / l) * lg, p[1] - ((p[1] - q[1]) / l) * lg];
          pinceau(ctx, [bout, p], 6.5 * k * vie, ENCRE, true);
          pinceau(ctx, [bout, p], 4 * k * vie, melange(couleur, '#ffd27a', 0.7), true);
        }
        etoile(ctx, x, y, 20 * k * (1 - fenetre(ms, 0, 140)), [1, 0.7, 1, 0.8, 1], '#ffd27a');
      },
    };
  },
  /** La poussière qu'un projectile soulève en manquant. */
  poussiere: (x, y, { echelle: k, graine }) => {
    const r = hasard(graine);
    const nuees = gerbe(r, 7, { v: [40, 90], t: [8, 13], ouverture: Math.PI, axe: -Math.PI / 2 });
    const cailloux = gerbe(r, 8, { v: [50, 110], t: [1.2, 2.4], ouverture: Math.PI * 0.9, axe: -Math.PI / 2 });
    return {
      dureeMs: 800,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 800);
        for (const n of nuees) {
          const [px, py] = placeDeLEclat(n, x, y, u * 0.8, -8);
          volute(ctx, px, py, n.t * k * (0.7 + sortie(u) * 1.6), n.b, TERRE, 1 - u);
        }
        for (const c of cailloux) {
          const [px, py] = placeDeLEclat(c, x, y, u * 0.6, 320);
          if (py <= y + 4) tache(ctx, px, py, c.t * k, c.b, ENCRE);
        }
      },
    };
  },
  /** La boule de feu, sa fumée et ses débris. */
  explosion: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k * 0.4;
    const r = hasard(graine);
    const branches = bosses(r, 9, 0.8);
    const feu = gerbe(r, 7, { v: [8, 26], t: [14, 22] });
    const fumee = gerbe(r, 7, { v: [20, 55], t: [9, 16] });
    const debris = gerbe(r, 12, { v: [110, 240], t: [1.5, 3.2] });
    return {
      dureeMs: 1100,
      peindre(ctx, ms) {
        const s = ms / 1000;
        for (const f of fumee) {
          const u = fenetre(ms, 180, 1100);
          if (u <= 0) continue;
          const [px, py] = placeDeLEclat(f, x, y - 10 * k, u * 0.9, -60);
          volute(ctx, px, py, f.t * k * (0.5 + u), f.b, '#4a443c', 1 - u);
        }
        const boule = fenetre(ms, 30, 700);
        if (boule < 1) {
          const vie = 1 - boule;
          for (const [rang, fond] of [[1, melange(couleur, '#5a0c04', 0.35 + boule * 0.4)], [0.66, melange(couleur, LUMIERE, 0.35 * vie)], [0.34, LUMIERE]] as const) {
            for (const f of feu) {
              const d = f.v * k * sortie(boule * 1.4);
              const rayon = f.t * k * rang * Math.min(1, boule * 6) * (1 - boule * 0.55);
              tache(ctx, x + Math.cos(f.a) * d, y - 10 * k + Math.sin(f.a) * d * 0.6 - boule * 14 * k, rayon, f.b, fond, rang === 1 ? ENCRE : '', f.a);
            }
          }
        }
        for (const d of debris) {
          if (s > 0.9) break;
          const [px, py] = placeDeLEclat(d, x, y, s, 420);
          tache(ctx, px, py, d.t * k, d.b, ENCRE);
        }
        etoile(ctx, x, y - 6 * k, 44 * k * (1 - fenetre(ms, 0, 150)), branches, couleur, graine);
      },
    };
  },
  /** L'éclat d'un sort : des rayons de pinceau et un cercle de runes qui tourne. */
  'eclat-magique': (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const rayons = gerbe(r, 10, { v: [36, 62], t: [6, 10] });
    const poussieres = gerbe(r, 12, { v: [40, 110], t: [1.2, 2.4] });
    return {
      dureeMs: 800,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 800);
        const cy = y - CORPS * k;
        ctx.save();
        ctx.translate(x, cy);
        ctx.scale(1, 0.55);
        ctx.rotate(u * 2);
        const rr = 30 * k * sortie(u * 1.5);
        ctx.strokeStyle = melange(couleur, ENCRE, 0.1, 1 - u);
        ctx.lineWidth = 2 * k;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          ctx.lineTo(Math.cos(a + 0.12) * (rr + 6 * k), Math.sin(a + 0.12) * (rr + 6 * k));
          ctx.stroke();
        }
        ctx.restore();
        for (const e of rayons) {
          const pousse = sortie(fenetre(ms, 0, 260));
          const retrait = fenetre(ms, 260, 700);
          const de = e.v * k * (0.25 + retrait * 0.75);
          const a = e.v * k * (0.25 + pousse * 0.75) + 8 * k;
          if (a <= de) continue;
          const pts: Point[] = [[x + Math.cos(e.a) * de, cy + Math.sin(e.a) * de * 0.7], [x + Math.cos(e.a) * a, cy + Math.sin(e.a) * a * 0.7]];
          pinceau(ctx, pts, e.t * k * 1.3 + 2.4, ENCRE);
          pinceau(ctx, pts, e.t * k * 1.3, melange(couleur, LUMIERE, 0.35));
        }
        etoile(ctx, x, cy, 26 * k * (1 - fenetre(ms, 0, 140)), [1, 0.7, 1, 0.7, 1, 0.7, 1, 0.7], couleur, graine);
        for (const p of poussieres) {
          const [px, py] = placeDeLEclat(p, x, cy, u * 0.8, -30);
          tache(ctx, px, py, p.t * k * (1 - u), p.b, melange(couleur, LUMIERE, 0.6));
        }
        tache(ctx, x, cy, 11 * k * cloche(fenetre(ms, 0, 380)), [1, 1.1, 0.9, 1, 1.1, 0.9], melange(couleur, LUMIERE, 0.7), ENCRE);
      },
    };
  },
  /** La lumière d'une prière : des anneaux qui montent et des rais. */
  halo: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const rais = gerbe(r, 7, { v: [0, 0], t: [2, 4], ouverture: 1, axe: 0 });
    const lueurs = gerbe(r, 10, { v: [10, 30], t: [1.2, 2.6] });
    const aura = bosses(r, 9, 0.15);
    return {
      dureeMs: 1100,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 1100);
        const vie = Math.min(1, 0.6 + ms / 90) * (1 - fenetre(ms, 750, 1100));
        const cy = y - CORPS * k * 0.8;
        tache(ctx, x, cy, 34 * k * sortie(fenetre(ms, -60, 260)), aura, melange(couleur, LUMIERE, 0.3, 0.55 * vie), melange(couleur, ENCRE, 0.6, 0.5 * vie));
        rais.forEach((ra, i) => {
          const dx = (i - 3) * 7 * k;
          const h = 90 * k * sortie(fenetre(ms, -60, 300));
          const pts: Point[] = [[x + dx, y], [x + dx * 0.6, y - h]];
          pinceau(ctx, pts, ra.t * 2.2 * k + 2.4, melange(couleur, ENCRE, 0.55, 0.8 * vie));
          pinceau(ctx, pts, ra.t * 2.2 * k, melange(couleur, LUMIERE, 0.2, vie));
        });
        for (let i = 0; i < 3; i++) {
          const v = fenetre(ms, i * 160, 700 + i * 160);
          if (v <= 0 || v >= 1) continue;
          anneau(ctx, x, y - v * 70 * k, 26 * k * (1 - v * 0.35), 0.4, [
            [5.4 * k * (1 - v) + 1.8, melange(ENCRE, ENCRE, 0, 0.85 * (1 - v))],
            [5.4 * k * (1 - v), melange(couleur, LUMIERE, 0.2, 1 - v)],
          ]);
        }
        etoile(ctx, x, cy, 15 * k * (0.55 + 0.45 * cloche(fenetre(ms, 0, 500))) * vie, [1, 0.75, 1, 0.75, 1, 0.75, 1, 0.75], couleur, u * 0.8);
        for (const l of lueurs) tache(ctx, x + Math.cos(l.a) * l.v * k, y - u * 80 * k * (0.5 + l.t / 3), l.t * k * cloche(u), l.b, LUMIERE, ENCRE);
      },
    };
  },
  /** Des langues de feu qui jaillissent et retombent en braises. */
  'gerbe-de-flammes': (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const langues = gerbe(r, 8, { v: [0, 22], t: [26, 46], d: [0, 160] });
    const branches = bosses(r, 7, 0.8);
    const braises = gerbe(r, 10, { v: [40, 90], t: [1.2, 2.2], ouverture: Math.PI, axe: -Math.PI / 2 });
    return {
      dureeMs: 950,
      peindre(ctx, ms) {
        for (const l of [...langues].sort((a, b) => Math.sin(a.a) - Math.sin(b.a))) {
          const v = fenetre(ms, l.d, l.d + 640);
          if (v <= 0 || v >= 1) continue;
          const bx = x + Math.cos(l.a) * l.v * k;
          const by = y + Math.sin(l.a) * l.v * k * 0.5;
          const ondule = Math.sin(ms / 60 + l.a * 3) * 4 * k;
          const taille = Math.min(1, v * 5) * cloche(0.5 + v / 2);
          flamme(ctx, bx, by - v * 12 * k, l.t * k * taille, l.t * k * 0.32 * taille, ondule, couleur);
        }
        etoile(ctx, x, y - 10 * k, 20 * k * (1 - fenetre(ms, 0, 130)), branches, couleur, graine);
        for (const b of braises) {
          const [px, py] = placeDeLEclat(b, x, y - 20 * k, ms / 1000, -20);
          tache(ctx, px, py, b.t * k * (1 - fenetre(ms, 300, 950)), b.b, melange(couleur, LUMIERE, 0.5), ENCRE);
        }
      },
    };
  },
  /** Un nuage de souffle qui s'étale, lavé de sa teinte. */
  nuage: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const nuees = gerbe(r, 11, { v: [24, 70], t: [12, 20] });
    return {
      dureeMs: 1500,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 1500);
        const alpha = Math.min(1, 0.4 + u * 6) * (1 - fenetre(ms, 800, 1500));
        for (const n of nuees) {
          const d = n.v * k * sortie(u * 1.3);
          const [px, py] = [x + Math.cos(n.a) * d, y - 10 * k + Math.sin(n.a) * d * 0.55 - u * 10 * k];
          tache(ctx, px, py, n.t * k * (0.6 + sortie(u) * 0.8), n.b, melange(couleur, '#d8d0c0', 0.3, 0.3 * alpha), melange(couleur, ENCRE, 0.55, 0.6 * alpha));
          hachures(ctx, px, py, n.t * k * 0.7, 4.5, 0.28 * alpha);
        }
      },
    };
  },
  /** Des ondes qui s'élargissent au sol, comme des cercles dans l'eau. */
  onde: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const nuees = gerbe(r, 14, { v: [0, 0], t: [4, 8] });
    return {
      dureeMs: 1000,
      peindre(ctx, ms) {
        const front = fenetre(ms, 0, 700);
        tache(ctx, x, y, 22 * k * (1 - fenetre(ms, 0, 140)), [1, 1.1, 0.9, 1, 1.1, 0.9], LUMIERE, ENCRE, 0, 0.5);
        if (front < 1) {
          const rx = (12 + sortie(front) * 70) * k;
          for (const n of nuees) {
            const v = sortie(front);
            const px = x + Math.cos(n.a) * rx * (0.9 + n.t / 40);
            const py = y + Math.sin(n.a) * rx * 0.5 - v * n.t * 1.6 * k;
            volute(ctx, px, py, n.t * k * (0.5 + v), n.b, TERRE, 1 - front);
          }
        }
        for (let i = 0; i < 3; i++) {
          const v = fenetre(ms, i * 150, 700 + i * 150);
          if (v <= 0 || v >= 1) continue;
          const rx = (12 + sortie(v) * 70) * k;
          anneau(ctx, x, y, rx, 0.5, [
            [6 * k * (1 - v) + 2.4, melange(ENCRE, ENCRE, 0, 0.8 * (1 - v))],
            [6 * k * (1 - v), melange(couleur, ENCRE, 0.3, 1 - v)],
          ]);
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1, 0.5);
          ctx.lineWidth = 1.6 * k * (1 - v);
          ctx.strokeStyle = melange(LUMIERE, LUMIERE, 0, 1 - v);
          ctx.beginPath();
          ctx.arc(0, -1.5 * k, rx, Math.PI * 1.05, Math.PI * 1.95);
          ctx.stroke();
          ctx.restore();
        }
      },
    };
  },
  /** Une nappe de flammes qui brûle sur une case : le sol roussi, des langues qui naissent et meurent. */
  'nappe-de-flammes': (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const langues = gerbe(r, 9, { v: [0, 26], t: [16, 30], d: [0, 900] });
    const roussi = bosses(r, 10, 0.4);
    return {
      dureeMs: 1500,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 1500);
        tache(ctx, x, y, 30 * k * sortie(u * 3), roussi, melange('#2a160a', '#2a160a', 0, 0.45 * (1 - fenetre(ms, 1100, 1500))), '', 0, 0.5);
        for (const l of [...langues].sort((a, b) => Math.sin(a.a) - Math.sin(b.a))) {
          const v = fenetre(ms, l.d, l.d + 560);
          if (v <= 0 || v >= 1) continue;
          const bx = x + Math.cos(l.a) * l.v * k;
          const by = y + Math.sin(l.a) * l.v * k * 0.5;
          flamme(ctx, bx, by, l.t * k * cloche(v), l.t * k * 0.36 * cloche(v), Math.sin(ms / 70 + l.a * 5) * 3 * k, couleur);
        }
      },
    };
  },
  /** La marque d'une touche à l'arme : une coupe d'encre rouge sang, son éclair blanc et ses gouttes. */
  entaille: (x, pied, { echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const gouttes = gerbe(r, 9, { v: [50, 120], t: [1.4, 3], ouverture: Math.PI * 1.2, axe: -Math.PI / 2 });
    return {
      dureeMs: 620,
      peindre(ctx, ms) {
        const trace = sortie(fenetre(ms, -60, 70));
        const vie = 1 - fenetre(ms, 260, 620);
        const eclair = 1 - fenetre(ms, 0, 90);
        etoile(ctx, x, y, 22 * k * eclair, [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, sens);
        const l = 26 * k;
        const a: Point = [x - sens * l, y - l * 0.8];
        const b: Point = [x + sens * l * (trace * 2 - 1), y - l * 0.8 + l * 1.6 * trace];
        const pts = Array.from({ length: 6 }, (_, i): Point => [a[0] + (b[0] - a[0]) * (i / 5), a[1] + (b[1] - a[1]) * (i / 5) + Math.sin((i / 5) * Math.PI) * 4 * k * sens]);
        pinceau(ctx, pts, 8 * k * vie, ENCRE);
        pinceau(ctx, pts, 5 * k * vie, eclair > 0 ? LUMIERE : melange(SANG, SANG, 0, vie));
        for (const g of gouttes) {
          const [px, py] = placeDeLEclat(g, x, y, ms / 1000, 380);
          tache(ctx, px, py, g.t * k * vie, g.b, melange(SANG, '#3a0802', 0.35));
        }
      },
    };
  },
  /** Le coup qui fend l'air devant la figure : un arc de pinceau effilé et ses traits de vitesse. */
  sillage: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const penche = (r() - 0.5) * 0.8;
    const vitesses = gerbe(r, 4, { v: [8, 18], t: [0.3, 0.55], d: [0, 50] });
    const arc = (rayon: number, de: number, a: number): Point[] =>
      Array.from({ length: 12 }, (_, i): Point => {
        const t = Math.PI * 0.5 + sens * Math.PI * 0.62 * (1 - 2 * (de + (a - de) * (i / 11)));
        const [cx, cy] = [Math.cos(t) * rayon * 1.6, Math.sin(t) * rayon * 0.5];
        return [x + cx * Math.cos(penche) - cy * Math.sin(penche), y + cx * Math.sin(penche) + cy * Math.cos(penche)];
      });
    return {
      dureeMs: 420,
      peindre(ctx, ms) {
        const tete = sortie(fenetre(ms, 0, 90));
        const queue = sortie(fenetre(ms, 50, 420)) * tete * 0.8;
        const vie = 1 - fenetre(ms, 260, 420);
        if (tete - queue < 0.02) return;
        const pts = arc(30 * k, queue, tete);
        pinceau(ctx, pts, 11 * k * vie + 1.8, melange(ENCRE, ENCRE, 0, 0.8 * vie), true);
        pinceau(ctx, pts, 11 * k * vie, melange(couleur, LUMIERE, 0.2, vie), true);
        pinceau(ctx, pts.slice(4), 2.6 * k * vie, melange(LUMIERE, LUMIERE, 0, vie * vie), true);
        for (const v of vitesses) {
          const de = Math.max(queue, tete - v.t);
          if (tete - de < 0.05 || ms < v.d) continue;
          pinceau(ctx, arc((30 + v.v) * k, de, tete - 0.08), 2 * k * vie, melange(ENCRE, ENCRE, 0, 0.6 * vie), true);
        }
      },
    };
  },
  /** La touche d'un coup contondant : une étoile d'encre écrasée, son éclair blanc, son onde et ses éclats, à la teinte
   *  de la terre, quelle que soit celle du rendu. */
  choc: (x, pied, { echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const rond = bosses(r, 9, 0.5);
    const pointes = gerbe(r, 9, { v: [22, 40], t: [5, 8] });
    const eclats = gerbe(r, 10, { v: [90, 190], t: [1.4, 3], ouverture: Math.PI * 1.4, axe: -Math.PI / 2 });
    const nuees = gerbe(r, 5, { v: [30, 60], t: [6, 10] });
    return {
      dureeMs: 560,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 560);
        for (const n of nuees) {
          const [px, py] = placeDeLEclat(n, x, y, u * 0.7, -20);
          volute(ctx, px, py, n.t * k * (0.6 + sortie(u)), n.b, TERRE, 1 - u);
        }
        const onde = fenetre(ms, 20, 300);
        if (onde > 0 && onde < 1) {
          anneau(ctx, x, y, (14 + sortie(onde) * 30) * k, 0.6, [[2.6 * k * (1 - onde) + 0.6, melange(ENCRE, ENCRE, 0, 0.8 * (1 - onde))]]);
        }
        const ecrasee = sortie(fenetre(ms, 0, 50)) * (1 - fenetre(ms, 160, 440));
        for (const [bord, fond] of [[2, ENCRE], [0, melange(TERRE, ENCRE, 0.5)]] as const) {
          for (const p of pointes) {
            const bout: Point = [x + Math.cos(p.a) * p.v * k * ecrasee, y + Math.sin(p.a) * p.v * k * 0.6 * ecrasee];
            pinceau(ctx, [bout, [x, y]], (p.t * k + bord) * ecrasee, fond, true);
          }
          tache(ctx, x, y, (9 * k + bord) * ecrasee, rond, fond, '', graine, 0.7);
        }
        for (const e of eclats) {
          const [px, py] = placeDeLEclat(e, x, y, ms / 1000, 420);
          tache(ctx, px, py, e.t * k * (1 - fenetre(ms, 300, 560)), e.b, melange(TERRE, ENCRE, 0.4), ENCRE);
        }
        if (ms < 70) etoile(ctx, x, y, 26 * k, [1, 0.7, 1, 0.8, 1, 0.7, 1], LUMIERE, graine);
      },
    };
  },
} satisfies Record<string, FaiseurDeVisuel>;

/** Le nom d'un visuel du kit. */
export type NomDeVisuel = keyof typeof VISUELS;

// ─── Ce qui vole ──────────────────────────────────────────────────────────────────────────────────────────────

/** La place d'un vol de `de` à `vers` à la part `u` de sa durée, haussé de sa cloche `h` à mi-vol. */
const enVol = (de: Point, vers: Point, u: number, h: number): Point => [de[0] + (vers[0] - de[0]) * u, de[1] + (vers[1] - de[1]) * u - 4 * h * u * (1 - u)];
/** Le cap d'un vol à la part `u` (radians). */
const cap = (de: Point, vers: Point, u: number, h: number) => {
  const [ax, ay] = enVol(de, vers, Math.max(0, u - 0.01), h);
  const [bx, by] = enVol(de, vers, Math.min(1, u + 0.01), h);
  return Math.atan2(by - ay, bx - ax);
};
/** La traîne d'un vol : les places des parts `u - longueur` à `u`. */
const traine = (de: Point, vers: Point, u: number, h: number, longueur: number, n = 6): Point[] =>
  Array.from({ length: n }, (_, i) => enVol(de, vers, Math.max(0, u - longueur * (1 - i / (n - 1))), h));

type FaiseurDeProjectile = (de: Point, vers: Point, v: Required<Vol>) => Dessin;

/** Un trait qui vole, empenné : `long` sa longueur, `epais` son épaisseur. */
const trait = (long: number, epais: number): FaiseurDeProjectile => (de, vers, { couleur, echelle: k, dureeMs, cloche: h }) => ({
  dureeMs,
  peindre(ctx, ms) {
    const u = ms / dureeMs;
    const [x, y] = enVol(de, vers, u, h);
    pinceau(ctx, traine(de, vers, u, h, 0.18), 2 * k, melange(LUMIERE, LUMIERE, 0, 0.35), true);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(cap(de, vers, u, h));
    ctx.lineCap = 'round';
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = (epais + 1.6) * k;
    ctx.beginPath();
    ctx.moveTo(-long * k, 0);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#a07a48';
    ctx.lineWidth = epais * k;
    ctx.stroke();
    ctx.fillStyle = ENCRE;
    ctx.beginPath();
    ctx.moveTo(8 * k, 0);
    ctx.lineTo(-2 * k, -4.2 * k);
    ctx.lineTo(-2 * k, 4.2 * k);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = couleur;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-long * k, 0);
      ctx.lineTo(-long * k + 7 * k, 0);
      ctx.lineTo(-long * k - 2 * k, s * 4.5 * k);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ENCRE;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  },
});

/** Un corps qui vole en tournant (`tours`), peint par `corps` à sa place, et sa traîne de fumée (`fumee`). */
const corps = (peindre: (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, k: number, couleur: string, b: readonly number[]) => void, tours: number, fumee: boolean): FaiseurDeProjectile =>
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

/** Une bouffée d'un jet, peinte en sa `passe` (toutes les bouffées d'une passe avant celles de la suivante). */
type Goutte = (ctx: CanvasRenderingContext2D, x: number, y: number, taille: number, vie: number, couleur: string, b: readonly number[], passe: number) => void;
/** Une traînée de matière (flammes, souffle) qui coule de `de` à `vers`, puis s'éteint : `goutte` peint chaque bouffée,
 *  en `passes` couches, `n` bouffées en tout. */
const jet = (goutte: Goutte, passes: number, n: number): FaiseurDeProjectile =>
  (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => {
    const r = hasard(graine);
    const bouffees = Array.from({ length: n }, (_, i) => ({ depart: (i / n) * dureeMs * 0.8, ecart: (r() - 0.5) * 10, b: bosses(r, 7, 0.5) }));
    const course = dureeMs * 0.55;
    return {
      dureeMs: dureeMs + course * 0.5,
      peindre(ctx, ms) {
        for (let passe = 0; passe < passes; passe++) {
          for (const bf of bouffees) {
            const u = (ms - bf.depart) / course;
            if (u < 0 || u > 1) continue;
            const [x, y] = enVol(de, vers, u, h * 0.4);
            goutte(ctx, x, y + bf.ecart * u * k, (5 + 13 * u) * k, 1 - u * u, couleur, bf.b, passe);
          }
        }
      },
    };
  };

/** Le vol `f`, mené du cœur d'une figure à celui d'une autre, de pied à pied. */
const auCorps = (f: FaiseurDeProjectile): FaiseurDeProjectile => (de, vers, v) => f([de[0], de[1] - CORPS * v.echelle], [vers[0], vers[1] - CORPS * v.echelle], v);

/** Ce qui vole du pied d'une figure à celui d'une autre, par le nom que lui donne le catalogue des rendus. */
const VOLS = {
  fleche: trait(34, 2.2),
  carreau: trait(22, 3.2),
  balle: (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => {
    const r = hasard(graine);
    const fumee = gerbe(r, 4, { v: [14, 34], t: [4, 7], ouverture: 1.4, axe: Math.atan2(vers[1] - de[1], vers[0] - de[0]) });
    return {
      dureeMs,
      peindre(ctx, ms) {
        const u = ms / dureeMs;
        const v = fenetre(ms, 0, dureeMs);
        for (const f of fumee) {
          const [px, py] = placeDeLEclat(f, de[0], de[1], v * 0.8, -30);
          volute(ctx, px, py, f.t * k * (0.6 + v), f.b, '#7a746a', 1 - v);
        }
        const q = traine(de, vers, u, h, 0.24);
        pinceau(ctx, q, 10 * k, melange(ENCRE, ENCRE, 0, 0.75), true);
        pinceau(ctx, q, 6 * k, melange(couleur, LUMIERE, 0.3), true);
        pinceau(ctx, q.slice(2), 2.4 * k, LUMIERE, true);
        const [x, y] = enVol(de, vers, u, h);
        tache(ctx, x, y, 5.4 * k, [1, 1, 1, 1, 1], '#4a4650', ENCRE);
        tache(ctx, x - 1.6 * k, y - 1.6 * k, 1.8 * k, [1, 1, 1, 1], LUMIERE);
      },
    };
  },
  boulet: corps((ctx, x, y, _a, k) => {
    tache(ctx, x, y, 8 * k, [1, 1, 1, 1, 1, 1], ENCRE);
    tache(ctx, x - 2.5 * k, y - 2.5 * k, 2.4 * k, [1, 1, 1, 1], 'rgba(255,244,207,.6)');
  }, 0, true),
  pierre: corps((ctx, x, y, a, k, _c, b) => {
    tache(ctx, x, y, 7 * k, b, '#8d8270', ENCRE, a);
    hachures(ctx, x, y, 6 * k, 2.4, 0.5);
  }, 2, false),
  'objet-lance': corps((ctx, x, y, a, k, couleur) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.lineCap = 'round';
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 5.6 * k;
    ctx.beginPath();
    ctx.moveTo(-13 * k, 0);
    ctx.lineTo(9 * k, 0);
    ctx.stroke();
    ctx.strokeStyle = '#8a6438';
    ctx.lineWidth = 3.2 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4 * k, -3 * k);
    ctx.lineTo(10 * k, -10 * k);
    ctx.quadraticCurveTo(18 * k, -1 * k, 13 * k, 9 * k);
    ctx.lineTo(4 * k, 3 * k);
    ctx.closePath();
    ctx.fillStyle = couleur;
    ctx.fill();
    ctx.lineWidth = 1.4 * k;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    pinceau(ctx, [[11 * k, -7 * k], [15 * k, 0], [12.5 * k, 6.5 * k]], 2 * k, LUMIERE);
    ctx.restore();
  }, 3, false),
  /** Une comète de pinceau, sa tête lumineuse et sa queue teinte. */
  'trait-magique': (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => {
    const r = hasard(graine);
    const b = bosses(r, 7, 0.4);
    return {
      dureeMs,
      peindre(ctx, ms) {
        const u = ms / dureeMs;
        const q = traine(de, vers, u, h, 0.35, 9);
        pinceau(ctx, q, 13 * k, ENCRE, true);
        pinceau(ctx, q, 10 * k, melange(couleur, ENCRE, 0.1), true);
        pinceau(ctx, q.slice(3), 5 * k, melange(couleur, LUMIERE, 0.6), true);
        const [x, y] = enVol(de, vers, u, h);
        tache(ctx, x, y, 7.5 * k, b, melange(couleur, LUMIERE, 0.4), ENCRE, ms / 40);
        tache(ctx, x, y, 3.6 * k, b, LUMIERE, '', ms / 30);
      },
    };
  },
  'jet-de-flammes': jet((ctx, x, y, taille, vie, couleur, b, passe) => {
    const t = taille * 1.6 * vie ** 0.35;
    const cy = y - taille * 0.6 * (1 - vie);
    const [bx, by, br] = [x + (b[1] - 1) * t * 2, cy - t * 0.65, t * 0.75 * b[0]];
    const langue: Point[] | null = b[2] > 1.15 ? [[bx + (b[4] - 1) * t * 3, by - t * 1.9 * vie], [bx, by - br * 0.6], [bx, by + br * 0.4]] : null;
    const corps = (bord: number, fond: string) => {
      tache(ctx, x, cy, t + bord, b, fond);
      tache(ctx, bx, by, br + bord, b, fond, '', b[5]);
      if (langue) pinceau(ctx, langue, br * 1.6 + bord * 2, fond, true);
    };
    if (passe === 0 && b[3] > 1) volute(ctx, x, y - taille * (1.6 - vie), taille * (1.4 - vie * 0.6), b, '#4a443c', Math.min(1, (1 - vie) * 2.2) * 0.8);
    else if (passe === 1) corps(1.8, ENCRE);
    else if (passe === 2) corps(0, melange(couleur, '#5a0c04', 0.3));
    else if (passe === 3) tache(ctx, x, cy - t * 0.1, t * 0.66, b, melange(couleur, LUMIERE, 0.45));
  }, 4, 50),
  'jet-de-souffle': jet((ctx, x, y, taille, vie, couleur, b, passe) => {
    const t = taille * 1.25;
    const fond = vie ** 0.5;
    if (passe === 0) tache(ctx, x, y, t + 1.8, b, melange(ENCRE, ENCRE, 0, 0.75 * fond));
    else if (passe === 1) tache(ctx, x, y, t, b, melange(couleur, '#d8d0c0', 0.3 + 0.4 * (1 - vie), fond));
    else hachures(ctx, x, y - t * 0.2, t * 0.7, 4, 0.3 * fond);
  }, 3, 30),
} satisfies Record<string, FaiseurDeProjectile>;
export const PROJECTILES = Object.fromEntries(Object.entries(VOLS).map(([nom, f]) => [nom, auCorps(f)])) as Record<keyof typeof VOLS, FaiseurDeProjectile>;

/** Le nom d'un projectile du kit. */
export type NomDeProjectile = keyof typeof PROJECTILES;

// ─── Le calque ────────────────────────────────────────────────────────────────────────────────────────────────

/** Vrai quand l'écran demande à réduire le mouvement (`prefers-reduced-motion`). */
export const mouvementReduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** La boîte que couvre un calque, dans le repère de ce qu'il couvre. */
export interface Boite { x: number; y: number; largeur: number; hauteur: number }

/** Un calque d'effets : une toile posée sur ce qu'elle couvre, qui peint ses effets tant qu'ils durent. */
export interface CalqueDEffets {
  toile: HTMLCanvasElement;
  /** Peint `dessin` à partir de maintenant ; rien quand l'écran demande à réduire le mouvement. */
  poser(dessin: Dessin): void;
  /** Fige `ms` millisecondes les effets en cours : l'arrêt sur image d'un contact. */
  figer(ms: number): void;
  /** Le temps des effets va `vitesse` fois plus vite. */
  vitesse: number;
}

/**
 * Pose dans `hote` un calque qui couvre la `boite` du repère de `hote`, peint à `finesse` pixels par unité (l'échelle
 * de `hote` à l'écran, fois la densité de l'écran), au-dessus de ce qu'il contient.
 */
export function calqueDEffets(hote: HTMLElement, { x, y, largeur, hauteur }: Boite, finesse: number): CalqueDEffets {
  const toile = document.createElement('canvas');
  toile.className = 'calque-d-effets';
  toile.width = Math.ceil(largeur * finesse);
  toile.height = Math.ceil(hauteur * finesse);
  toile.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${largeur}px;height:${hauteur}px;pointer-events:none;z-index:3000`;
  hote.append(toile);
  const ctx = toile.getContext('2d')!;
  const actifs: { dessin: Dessin; debut: number }[] = [];
  let horloge = 0;
  let fige = 0;
  let avant = 0;
  let boucle = 0;

  const peindre = (maintenant: number) => {
    const dt = Math.min(64, maintenant - avant);
    avant = maintenant;
    if (fige > 0) fige -= dt;
    else horloge += dt * calque.vitesse;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, toile.width, toile.height);
    ctx.setTransform(finesse, 0, 0, finesse, -x * finesse, -y * finesse);
    for (let i = actifs.length - 1; i >= 0; i--) {
      const { dessin, debut } = actifs[i];
      const age = horloge - debut;
      if (age > dessin.dureeMs) actifs.splice(i, 1);
    }
    for (const { dessin, debut } of actifs) {
      ctx.save();
      dessin.peindre(ctx, horloge - debut);
      ctx.restore();
    }
    boucle = actifs.length && toile.isConnected ? requestAnimationFrame(peindre) : 0;
  };

  const calque: CalqueDEffets = {
    toile,
    vitesse: 1,
    poser(dessin) {
      if (mouvementReduit()) return;
      actifs.push({ dessin, debut: horloge });
      if (!boucle) {
        avant = performance.now();
        boucle = requestAnimationFrame(peindre);
      }
    },
    figer(ms) {
      if (boucle) fige = Math.max(fige, ms);
    },
  };
  return calque;
}

/** Ébranle `el` d'une secousse de `force` pixels qui s'amortit en `dureeMs` ; immobile quand l'écran demande à réduire
 *  le mouvement. */
export function secouer(el: HTMLElement, force: number, dureeMs = 320): void {
  if (mouvementReduit()) return;
  const r = hasard(Math.round(force * 977 + dureeMs));
  const pas = 7;
  el.animate(Array.from({ length: pas + 1 }, (_, i) => {
    const f = i === pas ? 0 : force * (1 - i / pas);
    return { translate: `${((r() - 0.5) * 2 * f).toFixed(1)}px ${((r() - 0.5) * 2 * f).toFixed(1)}px` };
  }), { duration: dureeMs, easing: 'linear' });
}
