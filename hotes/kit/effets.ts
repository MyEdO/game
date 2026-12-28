/**
 * LES EFFETS DU KIT (#5784) : ce qui jaillit d'un coup, d'un sort ou d'une zone, peint à l'encre et au lavis, à la manière
 * des gravures du kit, jamais en pixels. Un effet est un `Dessin` : sa durée, et ce qu'il peint à chaque instant, tiré
 * d'avance d'une graine (le même effet se rejoue à l'identique). `VISUELS` dessine chaque visuel d'une phase à son point,
 * `PROJECTILES` chaque chose qui vole d'un point à un autre, `TRAINEES` ce qu'un déplacement laisse le long de son chemin,
 * `vignetteDuGeste` le nom d’un geste au-dessus de son auteur ;
 * un `CalqueDEffets` les peint par-dessus ce qu'il couvre, `secouer` ébranle une scène. Les noms de `VISUELS`, de
 * `PROJECTILES` et de `TRAINEES` sont ceux du catalogue des rendus du noyau (`src/data/schemas/defs/scene/rendus.ts`), que
 * l'affichage qui les joue confronte.
 * Méthode inspirée de pixelfx (https://github.com/patch-gg/pixelfx, MIT) : l'effet en code, la palette en paramètre,
 * l'arrêt sur image au contact.
 */
import {
  anneau,
  borne,
  bosses,
  brisee,
  cloche,
  ENCRE,
  etoile,
  fenetre,
  flamme,
  gerbe,
  hachures,
  hasard,
  LUMIERE,
  melange,
  pinceau,
  placeDeLEclat,
  polygone,
  sortie,
  tache,
  trace,
  volute,
} from './peinture';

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
const CORPS = 50;
/** La terre que soulève un coup. */
const TERRE = '#9c8462';
/** Le rouge d'une coupure, celui du dégradé de l'entaille sous Godot. */
const SANG = '#8a0909';
/** Les reflets verdâtres d'une fange corrompue. */
const VERT_MALADIF = '#9fd040';
/** L'ivoire d'une dent. */
const IVOIRE = '#eee2c4';
/** Le sable du sablier du Temps. */
const SABLE = '#e0cfa0';

/** Un trait de foudre le long de `pts` : sa lueur, son encre, sa teinte et son cœur blanc, large de `largeur`, d'opacité `vie`. */
function foudroyer(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, couleur: string, vie = 1) {
  trace(ctx, pts, largeur * 3.2, melange(couleur, couleur, 0, 0.3 * vie));
  trace(ctx, pts, largeur + 2.6, melange(ENCRE, ENCRE, 0, 0.9 * vie));
  trace(ctx, pts, largeur, melange(couleur, LUMIERE, 0.15, vie));
  trace(ctx, pts, largeur * 0.38, melange(LUMIERE, LUMIERE, 0, vie));
}

/** Une étincelle de foudre : un éclat brisé de trois coudes, né de `r`, de `de` vers l'angle `a` sur `long`. */
const crepitement = (r: () => number, de: Point, a: number, long: number): Point[] => brisee(r, de, [de[0] + Math.cos(a) * long, de[1] + Math.sin(a) * long], 3, long * 0.3);

/** Une bouffée de poussière claire en (`x`, `y`), de rayon `rayon`, aux bords `b`, teinte de `couleur`, d'opacité `vie` :
 *  un lavis cerné d'encre, lisible sur un sol clair comme sur un sol sombre. */
function bouffee(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, b: readonly number[], couleur: string, vie: number) {
  if (vie <= 0.01) return;
  tache(ctx, x, y, rayon, b, melange(couleur, LUMIERE, 0.35, 0.7 * vie), melange(ENCRE, ENCRE, 0, 0.45 * vie));
  hachures(ctx, x, y + rayon * 0.3, rayon * 0.6, 4, 0.15 * vie);
}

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
  /** La foudre qui tombe du ciel sur la cible : deux frappes, l'éclair blanc du contact, ses crépitements. LDB 48 l.106 */
  foudre: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const bas: Point = [x, pied - CORPS * k * 0.45];
    const frappes = [0, 1].map(() => {
      const tronc = brisee(r, [x + (r() - 0.5) * 70 * k, pied - 200 * k], bas, 10, 12 * k);
      const fourches = [3, 6].map((i) => brisee(r, tronc[i], [tronc[i][0] + (r() - 0.5) * 80 * k, tronc[i][1] + (30 + r() * 30) * k], 4, 7 * k));
      return { tronc, fourches };
    });
    const eclats = gerbe(r, 10, { v: [14, 40], t: [9, 16], d: [60, 560], ouverture: Math.PI * 1.4, axe: -Math.PI / 2 }).map((e) => ({ ...e, pts: crepitement(r, [bas[0] + Math.cos(e.a) * e.v * k, bas[1] + Math.sin(e.a) * e.v * k * 0.7], e.a, e.t * k) }));
    const rond = bosses(r, 9, 0.15);
    return {
      dureeMs: 760,
      peindre(ctx, ms) {
        const lueur = cloche(fenetre(ms, 20, 520));
        tache(ctx, x, pied, 28 * k * sortie(fenetre(ms, 30, 90)), rond, melange('#141026', '#141026', 0, 0.5 * (1 - fenetre(ms, 380, 760))), '', 0, 0.45);
        tache(ctx, ...bas, 24 * k * lueur, rond, melange(couleur, LUMIERE, 0.2, 0.22 * lueur));
        frappes.forEach(({ tronc, fourches }, i) => {
          const debut = i * 230;
          const vie = 1 - fenetre(ms, debut + 120, debut + 210);
          if (ms < debut || vie <= 0) return;
          const n = Math.max(2, Math.ceil(tronc.length * sortie(fenetre(ms, debut, debut + 40))));
          foudroyer(ctx, tronc.slice(0, n), (i ? 3.6 : 5) * k, couleur, vie);
          for (const f of fourches) if (n > 6) foudroyer(ctx, f, 2 * k, couleur, vie);
        });
        for (const e of eclats) {
          const v = fenetre(ms, e.d, e.d + 120);
          if (v > 0 && v < 1) foudroyer(ctx, e.pts, 1.6 * k, couleur, 1 - v);
        }
        for (const [de, a] of [[35, 120], [260, 320]]) if (ms >= de && ms < a) etoile(ctx, ...bas, (de > 100 ? 20 : 30) * k, [1, 0.6, 1, 0.75, 1, 0.6, 1, 0.75], LUMIERE, graine + de);
      },
    };
  },
  /** Une lumière blanche aveuglante : ses rais, son cœur éclatant et un anneau qui chatoie. LDB 48 l.302 */
  eblouissement: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const rais = gerbe(r, 10, { v: [46, 80], t: [7, 11] });
    const rond = bosses(r, 10, 0.12);
    const scintilles = gerbe(r, 8, { v: [26, 56], t: [5, 8], d: [140, 720] });
    const bord = melange(couleur, ENCRE, 0.6);
    return {
      dureeMs: 1000,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, 1000);
        const vie = 1 - fenetre(ms, 520, 1000);
        tache(ctx, x, y, 40 * k * sortie(fenetre(ms, 0, 140)) * vie, rond, melange(couleur, LUMIERE, 0.5, 0.35 * vie));
        for (const ra of rais) {
          const a = ra.a + u * 0.3;
          const l = ra.v * k * sortie(fenetre(ms, 0, 160)) * (1 - 0.35 * fenetre(ms, 480, 1000));
          if (l <= 12 * k) continue;
          const pts: Point[] = [[x + Math.cos(a) * 8 * k, y + Math.sin(a) * 6 * k], [x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8]];
          pinceau(ctx, pts, ra.t * k * vie + 2.4, melange(bord, bord, 0, 0.9 * vie), true);
          pinceau(ctx, pts, ra.t * k * vie, melange(couleur, LUMIERE, 0.6, vie), true);
        }
        const v = fenetre(ms, 60, 820);
        if (v > 0 && v < 1) {
          const chatoie = 0.5 + 0.5 * Math.sin(ms / 30);
          anneau(ctx, x, y, (18 + sortie(v) * 34) * k, 0.6, [[3.4 * k * (1 - v) + 2, melange(bord, bord, 0, 0.8 * (1 - v))], [3.4 * k * (1 - v), melange(couleur, LUMIERE, 0.5 * chatoie, 1 - v)]]);
        }
        tache(ctx, x, y, 18 * k * (0.4 + 0.6 * (1 - fenetre(ms, 60, 700))) * vie, rond, LUMIERE, bord, u * 3);
        for (const s of scintilles) {
          const w = cloche(fenetre(ms, s.d, s.d + 240));
          if (w > 0) etoile(ctx, x + Math.cos(s.a) * s.v * k, y + Math.sin(s.a) * s.v * k * 0.8, s.t * k * w, [1, 0.3, 1, 0.3], couleur);
        }
        if (ms < 100) etoile(ctx, x, y, 36 * k, [1, 0.6, 1, 0.6, 1, 0.6, 1, 0.6], LUMIERE, graine);
      },
    };
  },
  /** Une poussière d'or lourde qui tombe comme neige, sa lueur chaude, et qui se dépose en patine. VDM 05 l.134 */
  'poussiere-d-or': (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const grains = Array.from({ length: 34 }, () => ({ dx: (r() - 0.5) * 88, h: 60 + r() * 80, d: r() * 620, t: 1.3 + r() * 2.3, ph: r() * 6, sol: (r() - 0.5) * 18, b: bosses(r, 6, 0.5) }));
    const patine = bosses(r, 10, 0.3);
    const rond = bosses(r, 10, 0.08);
    return {
      dureeMs: 1500,
      peindre(ctx, ms) {
        const fin = 1 - fenetre(ms, 1100, 1500);
        const lueur = sortie(fenetre(ms, 0, 400)) * fin;
        for (const [rayon, alpha] of [[44, 0.1], [32, 0.12], [20, 0.14]]) tache(ctx, x, pied - 40 * k, rayon * k * lueur, rond, melange(couleur, LUMIERE, 0.4, alpha));
        tache(ctx, x, pied, 36 * k * sortie(fenetre(ms, 250, 1100)), patine, melange(couleur, '#6a4a08', 0.35, 0.55 * fin), melange(couleur, ENCRE, 0.6, 0.7 * fin), 0, 0.42);
        for (const g of grains) {
          const f = fenetre(ms, g.d, g.d + 820);
          if (f <= 0) continue;
          const px = x + g.dx * k + Math.sin(ms / 190 + g.ph) * 5 * k * (1 - f);
          const py = pied + g.sol * k - g.h * k * (1 - f * f);
          tache(ctx, px, py, g.t * k * fin, g.b, melange(couleur, LUMIERE, f < 1 ? 0.25 : 0, fin), melange(ENCRE, ENCRE, 0, 0.8 * fin), g.ph, f < 1 ? 1 : 0.5);
        }
      },
    };
  },
  /** Une brume grise et opaque qui rampe au ras du sol, et ses vrilles sombres. VDM 08 l.124 */
  'brume-rampante': (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const nappes = gerbe(r, 16, { v: [0, 48], t: [18, 28] }).map((n) => ({ ...n, d: ((Math.cos(n.a) * n.v * sens + 46) / 92) * 450 })).sort((a, b) => Math.sin(a.a) * a.v - Math.sin(b.a) * b.v);
    const vrilles = gerbe(r, 5, { v: [34, 62], d: [100, 400] });
    return {
      dureeMs: 1700,
      peindre(ctx, ms) {
        const fin = 1 - fenetre(ms, 1150, 1700);
        for (const n of nappes) {
          const v = sortie(fenetre(ms, n.d, n.d + 500));
          if (v <= 0) continue;
          const vie = v * fin;
          const px = x + Math.cos(n.a) * n.v * k * 1.3 - sens * (1 - v) * 24 * k + sens * fenetre(ms, 0, 1700) * 12 * k;
          const py = pied + Math.sin(n.a) * n.v * k * 0.4 - 4 * k;
          const rayon = n.t * k * (0.7 + 0.4 * v);
          tache(ctx, px, py, rayon, n.b, melange(couleur, '#4a4a56', 0.35, 0.45 * vie), '', n.a, 0.4);
          tache(ctx, px, py - rayon * 0.12, rayon * 0.7, n.b, melange(couleur, '#c8c8d0', 0.2, 0.4 * vie), '', n.a + 1, 0.36);
        }
        for (const v of vrilles) {
          const long = v.v * k * sortie(fenetre(ms, v.d, v.d + 800));
          const pts = Array.from({ length: 9 }, (_, i): Point => {
            const s = 1 - i / 8;
            const ondule = Math.sin(s * 6 + ms / 210 + v.a * 3) * 6 * k * s;
            return [x + Math.cos(v.a) * long * s - Math.sin(v.a) * ondule, pied + Math.sin(v.a) * long * s * 0.42 + Math.cos(v.a) * ondule * 0.42];
          });
          pinceau(ctx, pts, 5 * k * fin, melange(ENCRE, '#2a2a38', 0.4, 0.8 * fin), true);
        }
      },
    };
  },
  /** Trois griffes d'ambre qui lacèrent la cible, l'éclair du contact et leurs filaments rouge orangé. LDB 48 l.88, VDM 11 l.136 */
  'griffes-d-ambre': (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const griffes = [-1, 0, 1].map((o) => {
      const [dx, dy] = [sens * 0.7, 0.71];
      const long = (0.85 + 0.15 * (1 - Math.abs(o)) + (r() - 0.5) * 0.12) * 66 * k;
      const a: Point = [x - dx * long * 0.5 - dy * o * 10 * k * sens, y - dy * long * 0.45 + dx * o * 10 * k * sens];
      return Array.from({ length: 10 }, (_, i): Point => [a[0] + dx * long * (i / 9) + sens * Math.sin((i / 9) * Math.PI) * 10 * k, a[1] + dy * long * (i / 9) - Math.sin((i / 9) * Math.PI) * 4 * k]);
    });
    const filaments = gerbe(r, 9, { v: [14, 34], t: [10, 20], d: [60, 240] }).map((f) => ({ ...f, griffe: Math.floor(r() * 3), place: 1 + Math.floor(r() * 5) }));
    return {
      dureeMs: 760,
      peindre(ctx, ms) {
        const vie = 1 - fenetre(ms, 300, 760);
        const eclair = ms < 90;
        griffes.forEach((pts, i) => {
          const tete = Math.max(2, Math.ceil(pts.length * sortie(fenetre(ms, i * 28 - 40, i * 28 + 70))));
          const queue = Math.floor((pts.length - 2) * sortie(fenetre(ms, 110 + i * 28, 420 + i * 28)));
          if (ms > i * 28 - 40) {
            pinceau(ctx, pts.slice(0, tete), 3 * k * vie + 1.4, melange(ENCRE, ENCRE, 0, 0.8 * vie));
            pinceau(ctx, pts.slice(0, tete), 2 * k * vie, melange(SANG, '#e04a1a', 0.4, vie));
          }
          const p = pts.slice(queue, tete);
          const force = 1 - fenetre(ms, 200 + i * 28, 420 + i * 28);
          if (p.length < 2 || force <= 0) return;
          pinceau(ctx, p, 8 * k * force + 2, ENCRE);
          pinceau(ctx, p, 8 * k * force, eclair ? LUMIERE : melange(couleur, '#ffb040', 0.2));
          pinceau(ctx, p, 1.6 * k * force, melange(LUMIERE, LUMIERE, 0, force));
        });
        for (const f of filaments) {
          const v = fenetre(ms, f.d, f.d + 500);
          if (v <= 0 || v >= 1) continue;
          const [ox, oy] = griffes[f.griffe][f.place];
          const pts = Array.from({ length: 6 }, (_, i): Point => {
            const s = (i / 5) * sortie(v);
            return [ox + Math.cos(f.a) * f.v * k * s + Math.sin(s * 7 + f.a) * 3 * k, oy + Math.sin(f.a) * f.v * k * s - s * 10 * k];
          });
          pinceau(ctx, pts, 3 * k * (1 - v) + 1.2, melange(ENCRE, ENCRE, 0, 0.5 * (1 - v)), true);
          pinceau(ctx, pts, 2.2 * k * (1 - v), melange('#e8502a', couleur, 0.25, 1 - v), true);
        }
        etoile(ctx, x, y, 24 * k * (1 - fenetre(ms, 0, 110)), [1, 0.6, 1, 0.75, 1, 0.6], LUMIERE, sens);
      },
    };
  },
  /** Des ronces vertes hérissées d'épines qui jaillissent du sol autour de la cible, sous une pluie fine de lueurs vertes. LDB 48 l.747 */
  ronces: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const tiges = gerbe(r, 7, { v: [16, 40], t: [44, 68], d: [0, 180] }).map((t) => ({ ...t, sens: r() < 0.5 ? -1 : 1 })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    const mottes = gerbe(r, 8, { v: [60, 120], t: [2, 3.6], ouverture: Math.PI, axe: -Math.PI / 2 });
    const gouttes = gerbe(r, 16, { v: [-50, 50], t: [80, 140], d: [120, 1000] });
    const fonce = melange(couleur, '#0e3a08', 0.7);
    return {
      dureeMs: 1400,
      peindre(ctx, ms) {
        const fin = 1 - fenetre(ms, 1050, 1400);
        tache(ctx, x, pied, 34 * k * sortie(fenetre(ms, 0, 160)), [1, 1.2, 0.8, 1.1, 0.9, 1.2, 0.8], melange(TERRE, ENCRE, 0.5, 0.5 * fin), '', 0, 0.42);
        for (const m of mottes) {
          const [px, py] = placeDeLEclat(m, x, pied - 4 * k, ms / 1000, 420);
          if (py <= pied + 6 * k) tache(ctx, px, py, m.t * k, m.b, melange(TERRE, ENCRE, 0.3), ENCRE);
        }
        for (const t of tiges) {
          const pousse = sortie(fenetre(ms, t.d, t.d + 280)) * (1 - fenetre(ms, 900 + t.d, 1300));
          if (pousse <= 0.02) continue;
          const base: Point = [x + Math.cos(t.a) * t.v * k, pied + Math.sin(t.a) * t.v * k * 0.45];
          const dehors = t.sens;
          const pts = Array.from({ length: 10 }, (_, i): Point => {
            const s = ((9 - i) / 9) * pousse;
            const arc = s * Math.PI * 0.85;
            return [base[0] + dehors * (1 - Math.cos(arc)) * t.t * k * 0.45 + t.sens * Math.sin(s * 14 + t.a) * 3 * k, base[1] - Math.sin(arc) * t.t * k * 0.75];
          });
          pinceau(ctx, pts, 4.4 * k + 2.4, ENCRE, true);
          pinceau(ctx, pts, 4.4 * k, fonce, true);
          for (let i = 1; i < 8; i++) {
            const [ax, ay] = pts[i];
            const [bx, by] = pts[i + 1];
            const l = Math.hypot(bx - ax, by - ay) || 1;
            const c = i % 2 ? 1 : -1;
            const e = (2.6 + i * 0.4) * k;
            const [nx, ny] = [(-(by - ay) / l) * c, ((bx - ax) / l) * c];
            const [ux, uy] = [(ax - bx) / l, (ay - by) / l];
            polygone(ctx, [[ax + ux * 2.2 * k, ay + uy * 2.2 * k], [ax + nx * e * 1.7 + ux * e * 1.1, ay + ny * e * 1.7 + uy * e * 1.1], [ax - ux * 2.2 * k, ay - uy * 2.2 * k]]);
            ctx.fillStyle = fonce;
            ctx.fill();
            ctx.lineWidth = 1;
            ctx.strokeStyle = ENCRE;
            ctx.stroke();
          }
        }
        for (const g of gouttes) {
          const v = fenetre(ms, g.d, g.d + 360);
          if (v <= 0 || v >= 1) continue;
          const px = x + g.v * k;
          const py = pied - g.t * k * (1 - v) + Math.sin(g.a) * 10 * k;
          tache(ctx, px, py, 2.4 * k, [1, 1, 1, 1], melange(couleur, LUMIERE, 0.45), melange(ENCRE, ENCRE, 0, 0.7));
          pinceau(ctx, [[px, py - 8 * k], [px, py]], 1.6 * k, melange(couleur, LUMIERE, 0.3, 0.7), true);
        }
      },
    };
  },
  /** Des lambeaux de suaire violets qui dérivent lentement, et le sable fin qui s'écoule. VDM 09 l.130, LDB 48 l.501 */
  suaires: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const lambeaux = Array.from({ length: 4 }, (_, i) => ({ x0: (i - 1.5) * 26 + (r() - 0.5) * 12, y0: 24 + r() * 56, l: 34 + r() * 18, w: 9 + r() * 4, d: i * 90 + r() * 120, ph: r() * 6, dx: (r() - 0.5) * 30, penche: (r() - 0.5) * 0.6, bord: bosses(r, 8, 0.8) }));
    const sable = Array.from({ length: 30 }, () => ({ dx: (r() - 0.5) * 56, d: r() * 1200, v: 140 + r() * 60, t: 0.8 + r() * 0.8 }));
    return {
      dureeMs: 1700,
      peindre(ctx, ms) {
        const fin = 1 - fenetre(ms, 1300, 1700);
        const tas = sortie(fenetre(ms, 200, 1400));
        tache(ctx, x, pied - 2 * k * tas, 11 * k * tas, [1, 1.1, 0.9, 1, 1.1, 0.9], melange(SABLE, ENCRE, 0.3, 0.9 * fin), melange(ENCRE, ENCRE, 0, 0.7 * fin), 0, 0.5);
        for (const g of sable) {
          const s = (ms - g.d) / 1000;
          if (s < 0) continue;
          const py = pied - 120 * k + g.v * k * s;
          if (py > pied) continue;
          const pts: Point[] = [[x + g.dx * k, py - 7 * k], [x + g.dx * k, py]];
          pinceau(ctx, pts, g.t * k * 2.4 * fin, melange(ENCRE, ENCRE, 0, 0.6 * fin), true);
          pinceau(ctx, pts, g.t * k * 1.4 * fin, melange(SABLE, couleur, 0.2, fin), true);
        }
        for (const l of lambeaux) {
          const f = fenetre(ms, l.d, l.d + 1400);
          const vie = Math.min(1, f * 4) * (1 - fenetre(f, 0.6, 1));
          if (vie <= 0) continue;
          const [cx, cy] = [x + (l.x0 + l.dx * f) * k, pied - (l.y0 + f * 30) * k];
          const n = 9;
          const ligne = (cote: number) => Array.from({ length: n }, (_, i): Point => {
            const s = i / (n - 1) - 0.5;
            const large = l.w * k * (0.35 + 0.65 * Math.sin(Math.PI * (s + 0.5)) ** 0.5) * (cote > 0 ? 1 : l.bord[i % 8] * 0.8 + 0.2);
            const [px, py] = [s * l.l * k, Math.sin(s * 4 + ms / 300 + l.ph) * 6 * k + (cote * large) / 2];
            return [cx + px * Math.cos(l.penche) - py * Math.sin(l.penche), cy + px * Math.sin(l.penche) + py * Math.cos(l.penche)];
          });
          const haut = ligne(-1);
          polygone(ctx, [...haut, ...ligne(1).reverse()]);
          ctx.fillStyle = melange(couleur, '#3a1a50', 0.25, 0.85 * vie);
          ctx.fill();
          ctx.lineWidth = 1.4 * k;
          ctx.strokeStyle = melange(ENCRE, ENCRE, 0, 0.85 * vie);
          ctx.stroke();
          pinceau(ctx, haut.map(([px, py]): Point => [px, py + 2.6 * k]), l.w * k * 0.3, melange(couleur, LUMIERE, 0.4, vie));
        }
      },
    };
  },
  /** Une fange sombre et stagnante qui sourd du sol, ses bulles et ses reflets verdâtres. LDB 45 l.111 */
  bourbier: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const flaque = bosses(r, 11, 0.45);
    const remous = bosses(r, 9, 0.4);
    const bulles = gerbe(r, 7, { v: [0, 26], t: [3, 6], d: [150, 1100] });
    const reflets = gerbe(r, 7, { v: [4, 30], t: [3, 5], d: [100, 1200] });
    return {
      dureeMs: 1600,
      peindre(ctx, ms) {
        const etale = sortie(fenetre(ms, 0, 520)) * (1 - 0.6 * fenetre(ms, 1150, 1600));
        const vie = 1 - fenetre(ms, 1250, 1600);
        const sourd = cloche(fenetre(ms, 0, 700));
        tache(ctx, x, pied, 38 * k * etale, flaque, melange(couleur, '#120814', 0.55, 0.92 * vie), melange(ENCRE, ENCRE, 0, vie), ms / 2000, 0.45);
        tache(ctx, x - 4 * k, pied - 2 * k - sourd * 5 * k, 24 * k * etale, remous, melange(couleur, '#2a0a30', 0.1, 0.8 * vie), melange(VERT_MALADIF, ENCRE, 0.55, 0.5 * vie), -ms / 1500, 0.4 + sourd * 0.3);
        tache(ctx, x - 8 * k, pied - 4 * k - sourd * 7 * k, 7 * k * etale, remous, melange(VERT_MALADIF, couleur, 0.6, 0.45 * vie), '', 0, 0.4);
        for (const b of bulles) {
          const v = fenetre(ms, b.d, b.d + 400);
          if (v <= 0 || v >= 1) continue;
          const [bx, by] = [x + Math.cos(b.a) * b.v * k, pied + Math.sin(b.a) * b.v * k * 0.42];
          if (v < 0.8) {
            tache(ctx, bx, by - b.t * k * 0.4, b.t * k * sortie(v * 1.4), b.b, melange(couleur, '#3a1040', 0.2, vie), ENCRE);
            tache(ctx, bx - b.t * k * 0.3, by - b.t * k * 0.8, b.t * k * 0.3, [1, 1, 1, 1], melange(VERT_MALADIF, VERT_MALADIF, 0, 0.8 * vie));
          } else anneau(ctx, bx, by, b.t * k * (1 + (v - 0.8) * 8), 0.45, [[1.4 * k, melange(VERT_MALADIF, ENCRE, 0.3, (1 - v) * 5 * vie)]]);
        }
        for (const g of reflets) {
          const w = cloche(fenetre(ms, g.d, g.d + 300)) * vie;
          if (w <= 0) continue;
          const [gx, gy] = [x + Math.cos(g.a) * g.v * k, pied + Math.sin(g.a) * g.v * k * 0.42];
          for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
            const pts: Point[] = [[gx - dx * g.t * k * w, gy - dy * g.t * k * w], [gx + dx * g.t * k * w, gy + dy * g.t * k * w]];
            pinceau(ctx, pts, 2.6 * k + 1.4, melange(ENCRE, ENCRE, 0, 0.6 * vie));
            pinceau(ctx, pts, 2.6 * k, melange(VERT_MALADIF, VERT_MALADIF, 0, vie));
          }
        }
      },
    };
  },
  /** Le sol qui s'ouvre en une gueule de crocs et se referme sur la cible, et la gerbe rouge. ADE II 02 l.845 */
  'crocs-du-sol': (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const n = 12;
    const crocs = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + (r() - 0.5) * 0.2, h: 22 + r() * 12, l: 10 + r() * 4 })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    const gouttes = gerbe(r, 16, { v: [70, 170], t: [2.4, 4.6], ouverture: Math.PI * 1.3, axe: -Math.PI / 2 });
    const fosse = bosses(r, 10, 0.3);
    const CLAQUE = 380;
    return {
      dureeMs: 1000,
      peindre(ctx, ms) {
        const ouvre = sortie(fenetre(ms, 0, 120));
        const monte = sortie(fenetre(ms, 60, 300)) * (1 - fenetre(ms, 650, 1000));
        const ferme = sortie(fenetre(ms, CLAQUE - 70, CLAQUE));
        const [rx, ry] = [36 * k, 15 * k];
        tache(ctx, x, pied, rx * 1.15 * ouvre * (1 - 0.7 * fenetre(ms, 700, 1000)), fosse, melange('#1a0606', '#1a0606', 0, 0.9), ENCRE, 0, 0.42);
        anneau(ctx, x, pied, rx * ouvre, ry / rx, [[7 * k * monte + 2, melange(ENCRE, ENCRE, 0, monte)], [7 * k * monte, melange(couleur, '#3a0606', 0.35, monte)]]);
        for (const c of crocs) {
          if (monte <= 0.02) break;
          const [bx, by] = [x + Math.cos(c.a) * rx, pied + Math.sin(c.a) * ry];
          const h = c.h * k * monte;
          const penche = -0.3 + 0.6 * ferme;
          const [tx, ty] = [bx - Math.cos(c.a) * h * penche, by - h - Math.sin(c.a) * h * penche * 0.42];
          const [ex, ey] = [-Math.sin(c.a) * c.l * k * 0.5, Math.cos(c.a) * c.l * k * 0.2];
          ctx.beginPath();
          ctx.moveTo(bx - ex - c.l * k * 0.4, by - ey);
          ctx.quadraticCurveTo((bx + tx) / 2 - c.l * k * 0.2, (by + ty) / 2, tx, ty);
          ctx.quadraticCurveTo((bx + tx) / 2 + c.l * k * 0.2, (by + ty) / 2, bx + ex + c.l * k * 0.4, by + ey);
          ctx.closePath();
          ctx.fillStyle = IVOIRE;
          ctx.fill();
          ctx.lineWidth = 1.4 * k;
          ctx.strokeStyle = ENCRE;
          ctx.stroke();
        }
        if (ms >= CLAQUE) {
          for (const g of gouttes) {
            const [px, py] = placeDeLEclat(g, x, pied - 24 * k, (ms - CLAQUE) / 1000, 420);
            if (py > pied + ry) continue;
            tache(ctx, px, py, g.t * k * (1 - fenetre(ms, 650, 1000)), g.b, melange(couleur, SANG, 0.4), ENCRE);
          }
          if (ms < CLAQUE + 80) etoile(ctx, x, pied - 22 * k, 22 * k, [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, graine);
        }
      },
    };
  },
  /** Une brève déchirure verticale dans le réel, noire au-dedans, aux bords d'une lueur violente, qui se referme. LDB 50 l.43 */
  dechirure: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const n = 12;
    const bords = [0, 1].map(() => Array.from({ length: n + 1 }, () => 0.7 + r() * 0.6));
    const eclats = gerbe(r, 12, { v: [50, 120], t: [6, 11], d: [60, 420] }).map((e) => ({ ...e, s: 0.15 + r() * 0.7, cote: r() < 0.5 ? -1 : 1 }));
    const h = 54 * k;
    const forme = (w: number) => {
      const cote = (c: number) => Array.from({ length: n + 1 }, (_, i): Point => {
        const s = i / n;
        return [x + (s - 0.5) * 8 * k + c * w * Math.sin(Math.PI * s) ** 0.8 * bords[c > 0 ? 1 : 0][i], y - h + 2 * h * s];
      });
      return [...cote(-1), ...cote(1).reverse()];
    };
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        const ouvre = sortie(fenetre(ms, 0, 90)) * (1 - fenetre(ms, 480, 760) ** 2);
        const w = 15 * k * ouvre * (1 + 0.12 * Math.sin(ms / 30));
        if (w > 0.5) {
          polygone(ctx, forme(w));
          ctx.lineJoin = 'miter';
          ctx.lineWidth = 11 * k;
          ctx.strokeStyle = melange(couleur, couleur, 0, 0.4);
          ctx.stroke();
          ctx.fillStyle = melange('#0a0010', couleur, 0.3);
          ctx.fill();
          polygone(ctx, forme(w * 0.55));
          ctx.fillStyle = '#050008';
          ctx.fill();
          polygone(ctx, forme(w));
          ctx.lineWidth = 3.6 * k;
          ctx.strokeStyle = ENCRE;
          ctx.stroke();
          ctx.lineWidth = 2 * k;
          ctx.strokeStyle = melange(couleur, LUMIERE, 0.45);
          ctx.stroke();
        }
        for (const e of eclats) {
          const v = fenetre(ms, e.d, e.d + 260);
          if (v <= 0 || v >= 1 || ouvre <= 0) continue;
          const [ox, oy] = [x + e.cote * w * 0.9, y - h + 2 * h * e.s];
          const a = e.cote > 0 ? e.a * 0.25 : Math.PI + e.a * 0.25;
          const d = e.v * k * sortie(v);
          const pts: Point[] = [[ox + Math.cos(a) * d * 0.6, oy + Math.sin(a) * d * 0.6], [ox + Math.cos(a) * d, oy + Math.sin(a) * d]];
          pinceau(ctx, pts, e.t * 0.4 * k + 1.6, melange(ENCRE, ENCRE, 0, 1 - v), true);
          pinceau(ctx, pts, e.t * 0.4 * k, melange(couleur, LUMIERE, 0.4, 1 - v), true);
        }
        const pince = cloche(fenetre(ms, 700, 900));
        if (pince > 0) pinceau(ctx, [[x, y - h * pince], [x, y + h * pince]], 5 * k * pince, LUMIERE);
      },
    };
  },
  /** La fureur qui s'empare d'une figure : des coups de pinceau rouges, brisés, qui jaillissent autour de sa tête, sa
   *  vapeur lavée, et l'encre qui bat comme un pouls. */
  fureur: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k * 1.25;
    const r = hasard(graine);
    const griffes = gerbe(r, 9, { v: [30, 58], t: [5, 9], ouverture: Math.PI * 1.3, axe: -Math.PI / 2, d: [0, 260] }).map((g) => ({ ...g, coudes: Math.floor(r() * 1e6) }));
    const vapeur = bosses(r, 9, 0.4);
    const bord = melange(couleur, ENCRE, 0.55);
    return {
      dureeMs: 1100,
      peindre(ctx, ms) {
        const vie = 1 - fenetre(ms, 700, 1100);
        const pouls = 1 + 0.12 * Math.sin(ms / 55);
        tache(ctx, x, y + 6 * k, 30 * k * sortie(fenetre(ms, 0, 220)) * pouls, vapeur, melange(couleur, couleur, 0, 0.28 * vie), melange(bord, bord, 0, 0.5 * vie));
        hachures(ctx, x, y + 6 * k, 24 * k, 4, 0.18 * vie);
        for (const g of griffes) {
          const v = fenetre(ms, g.d, g.d + 420);
          if (v <= 0 || v >= 1) continue;
          const de: Point = [x + Math.cos(g.a) * 12 * k, y + Math.sin(g.a) * 9 * k];
          const pts = brisee(hasard(g.coudes), de, [de[0] + Math.cos(g.a) * g.v * k * sortie(v), de[1] + Math.sin(g.a) * g.v * k * sortie(v)], 3, 6 * k);
          pinceau(ctx, pts, g.t * k * (1 - v) + 2.2, melange(ENCRE, ENCRE, 0, 0.9 * (1 - v)), true);
          pinceau(ctx, pts, g.t * k * (1 - v), melange(couleur, LUMIERE, 0.15, 1 - v), true);
        }
      },
    };
  },
  /** L'effroi qui glace une figure : un frisson d'encre bleue qui tremble autour d'elle, ses gouttes froides qui
   *  coulent, et le lavis pâle qui la recouvre. */
  effroi: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const gouttes = gerbe(r, 7, { v: [14, 26], t: [2.4, 4], d: [80, 480] });
    const voile = bosses(r, 10, 0.3);
    const bord = melange(couleur, ENCRE, 0.6);
    return {
      dureeMs: 1200,
      peindre(ctx, ms) {
        const vie = 1 - fenetre(ms, 800, 1200);
        tache(ctx, x, y, 32 * k * sortie(fenetre(ms, 0, 200)), voile, melange(couleur, LUMIERE, 0.4, 0.3 * vie), melange(bord, bord, 0, 0.45 * vie));
        for (let i = 0; i < 3; i++) {
          const tremble = Math.sin(ms / 22 + i * 2) * 2.4 * k * vie;
          const h = (36 + i * 10) * k;
          const pts: Point[] = Array.from({ length: 7 }, (_, j) => [x - h * 0.5 + (h * j) / 6 + tremble, y - (20 + i * 9) * k + (j % 2 ? 3 : -3) * k]);
          pinceau(ctx, pts, 3.4 * k * vie + 1.6, melange(ENCRE, ENCRE, 0, 0.7 * vie));
          pinceau(ctx, pts, 2.2 * k * vie, melange(couleur, LUMIERE, 0.3, vie));
        }
        for (const g of gouttes) {
          const v = fenetre(ms, g.d, g.d + 520);
          if (v <= 0 || v >= 1) continue;
          const gx = x + Math.cos(g.a) * g.v * k;
          const gy = y + Math.sin(g.a) * g.v * k * 0.6 + sortie(v) * 26 * k;
          tache(ctx, gx, gy, g.t * k * (1 - v * 0.4), [1, 1, 1.5, 1], melange(couleur, LUMIERE, 0.2, 1 - v), melange(ENCRE, ENCRE, 0, 0.7 * (1 - v)), -Math.PI / 2);
        }
      },
    };
  },
  /** Trois griffures parallèles qui lacèrent la cible en diagonale, l'une après l'autre, et leurs gouttes de sang. */
  griffures: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const penche = 0.5 + r() * 0.35;
    const traits = [-1, 0, 1].map((o) => {
      const long = (52 + (r() - 0.5) * 12 - Math.abs(o) * 6) * k;
      const [dx, dy] = [sens * Math.cos(penche), Math.sin(penche)];
      const [ox, oy] = [x + o * 11 * k * dy * sens - dx * long * 0.5, y - o * 11 * k * dx * sens - dy * long * 0.5];
      return Array.from({ length: 8 }, (_, i): Point => [ox + dx * long * (i / 7) - dy * Math.sin((i / 7) * Math.PI) * 5 * k * sens, oy + dy * long * (i / 7) + dx * Math.sin((i / 7) * Math.PI) * 5 * k * sens]);
    });
    const gouttes = gerbe(r, 10, { v: [40, 110], t: [1.2, 2.8], ouverture: Math.PI, axe: -Math.PI / 2, d: [40, 140] });
    return {
      dureeMs: 640,
      peindre(ctx, ms) {
        const vie = 1 - fenetre(ms, 300, 640);
        traits.forEach((pts, i) => {
          const tete = Math.max(2, Math.ceil(pts.length * sortie(fenetre(ms, i * 30 - 20, i * 30 + 70))));
          if (ms < i * 30 - 20) return;
          const p = pts.slice(0, tete);
          const eclair = ms < i * 30 + 80;
          pinceau(ctx, p, 7 * k * vie + 2.4, melange(ENCRE, ENCRE, 0, 0.9 * vie + 0.1));
          pinceau(ctx, p, 7 * k * vie, eclair ? LUMIERE : melange(SANG, couleur, 0.3, vie));
          pinceau(ctx, p, 1.6 * k * vie, melange('#3a0802', '#3a0802', 0, vie));
        });
        for (const g of gouttes) {
          if (ms < g.d) continue;
          const [px, py] = placeDeLEclat(g, x, y, (ms - g.d) / 1000, 420);
          tache(ctx, px, py, g.t * k * vie, g.b, melange(SANG, '#3a0802', 0.3), ENCRE);
        }
        etoile(ctx, x, y, 20 * k * (1 - fenetre(ms, 0, 100)), [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, sens);
      },
    };
  },
  /** Deux arcs de crocs, la mâchoire du haut et celle du bas, qui se referment sur la cible, puis s'écartent en
   *  laissant le sang. */
  machoires: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const n = 5 + Math.floor(r() * 2);
    const crocs = [0, 1].map(() => Array.from({ length: n }, (_, i) => ({ s: (i + 0.5) / n, h: (0.75 + r() * 0.5) * (i === 0 || i === n - 1 ? 1.35 : 1) })));
    const gouttes = gerbe(r, 12, { v: [60, 140], t: [1.4, 3.2], ouverture: Math.PI * 1.2, axe: -Math.PI / 2 });
    const CLAQUE = 160;
    const l = 30 * k;
    return {
      dureeMs: 700,
      peindre(ctx, ms) {
        const ferme = sortie(fenetre(ms, 0, CLAQUE)) * (1 - 0.35 * fenetre(ms, 380, 700));
        const vie = 1 - fenetre(ms, 420, 700);
        const ecart = (1 - ferme) * 40 * k + 4 * k;
        for (const [j, haut] of [[0, -1], [1, 1]] as const) {
          const arc = (s: number): Point => [x + (s - 0.5) * 2 * l, y + haut * (ecart + 6 * k - Math.sin(s * Math.PI) * 14 * k)];
          const bord = Array.from({ length: 11 }, (_, i) => arc(i / 10));
          pinceau(ctx, bord, 9 * k * vie + 2.4, melange(ENCRE, ENCRE, 0, vie));
          pinceau(ctx, bord, 9 * k * vie, melange(couleur, '#3a0606', 0.45, vie));
          for (const c of crocs[j]) {
            const [bx, by] = arc(c.s);
            const h = 13 * k * c.h * vie;
            ctx.beginPath();
            ctx.moveTo(bx - 4 * k, by);
            ctx.quadraticCurveTo(bx - 1.5 * k, by - haut * h * 0.6, bx, by - haut * h);
            ctx.quadraticCurveTo(bx + 1.5 * k, by - haut * h * 0.6, bx + 4 * k, by);
            ctx.closePath();
            ctx.fillStyle = melange(IVOIRE, IVOIRE, 0, vie);
            ctx.fill();
            ctx.lineWidth = 1.3 * k;
            ctx.strokeStyle = melange(ENCRE, ENCRE, 0, vie);
            ctx.stroke();
          }
        }
        if (ms >= CLAQUE) {
          for (const g of gouttes) {
            const [px, py] = placeDeLEclat(g, x, y, (ms - CLAQUE) / 1000, 420);
            tache(ctx, px, py, g.t * k * vie, g.b, melange(SANG, couleur, 0.25), ENCRE);
          }
          if (ms < CLAQUE + 70) etoile(ctx, x, y, 24 * k, [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, graine);
        }
      },
    };
  },
  /** Le large arc d'une queue qui balaie la cible à hauteur de hanche, sa traîne d'écailles et la terre qu'elle soulève. */
  balayage: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k * 0.55;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const ample = 0.9 + r() * 0.2;
    const arc = (de: number, a: number): Point[] =>
      Array.from({ length: 16 }, (_, i): Point => {
        const t = Math.PI * (1.05 - 1.1 * (de + (a - de) * (i / 15)));
        return [x + sens * Math.cos(t) * 64 * k * ample, y + Math.sin(t) * 18 * k + 6 * k];
      });
    const nuees = gerbe(r, 6, { v: [30, 70], t: [7, 12], ouverture: Math.PI * 0.8, axe: -Math.PI / 2 - sens * 0.4 });
    const ecailles = gerbe(r, 7, { v: [70, 140], t: [1.6, 3], ouverture: Math.PI * 0.7, axe: sens > 0 ? -0.4 : Math.PI + 0.4 });
    return {
      dureeMs: 700,
      peindre(ctx, ms) {
        const tete = sortie(fenetre(ms, 0, 200));
        const queue = sortie(fenetre(ms, 160, 640)) * tete * 0.8;
        const vie = 1 - fenetre(ms, 420, 700);
        const u = fenetre(ms, 150, 700);
        for (const n of nuees) {
          const [px, py] = placeDeLEclat(n, x, pied, u * 0.8, -10);
          if (u > 0) volute(ctx, px, py, n.t * k * (0.6 + sortie(u)), n.b, TERRE, 1 - u);
        }
        if (tete - queue > 0.02) {
          const pts = arc(queue, tete);
          pinceau(ctx, pts, 16 * k * vie + 2.6, melange(ENCRE, ENCRE, 0, 0.85 * vie), true);
          pinceau(ctx, pts, 16 * k * vie, melange(couleur, ENCRE, 0.15, vie), true);
          pinceau(ctx, pts.slice(6), 4 * k * vie, melange(couleur, LUMIERE, 0.5, vie), true);
          for (const d of [-9, 9]) pinceau(ctx, arc(Math.max(queue, tete - 0.25), tete - 0.03).map(([px, py]): Point => [px, py + d * k]), 1.8 * k * vie, melange(ENCRE, ENCRE, 0, 0.6 * vie), true);
        }
        if (ms >= 150) {
          for (const e of ecailles) {
            const [px, py] = placeDeLEclat(e, x, y, (ms - 150) / 1000, 380);
            tache(ctx, px, py, e.t * k * vie, e.b, melange(couleur, ENCRE, 0.3), ENCRE);
          }
        }
        if (ms > 130 && ms < 210) etoile(ctx, x, y, 22 * k, [1, 0.6, 1, 0.75, 1, 0.6], LUMIERE, graine);
      },
    };
  },
  /** Une corne qui perce la cible d'un coup sec, son éclat blanc et la gerbe de traits qui en jaillit à l'opposé. */
  encorne: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const courbure = 10 + r() * 8;
    const axe = sens > 0 ? -0.25 : Math.PI + 0.25;
    const rayons = gerbe(r, 9, { v: [26, 48], t: [2, 3.6], ouverture: Math.PI * 0.9, axe });
    const eclats = gerbe(r, 8, { v: [80, 160], t: [1.2, 2.4], ouverture: Math.PI * 0.8, axe });
    const PERCE = 110;
    return {
      dureeMs: 620,
      peindre(ctx, ms) {
        const pousse = sortie(fenetre(ms, 0, PERCE)) * (1 - 0.7 * sortie(fenetre(ms, 260, 520)));
        const vie = 1 - fenetre(ms, 360, 620);
        const long = 60 * k;
        const pointe: Point = [x + sens * (pousse * 64 - 50) * k, y - 4 * k];
        const corne = Array.from({ length: 10 }, (_, i): Point => {
          const s = i / 9;
          return [pointe[0] - sens * long * s, pointe[1] + Math.sin(s * Math.PI * 0.9) * courbure * k + s * 14 * k];
        });
        if (vie > 0.02) {
          pinceau(ctx, corne, 22 * k + 3, melange(ENCRE, ENCRE, 0, vie), true);
          pinceau(ctx, corne, 22 * k, melange(couleur, IVOIRE, 0.35, vie), true);
          pinceau(ctx, corne.slice(0, 7), 5 * k, melange(LUMIERE, LUMIERE, 0, 0.7 * vie), true);
          for (const i of [4, 6, 8]) {
            const [px, py] = corne[i];
            const w = 10 * k * Math.max(0.12, i / 9) ** 0.8;
            pinceau(ctx, [[px - sens * 2 * k, py - w], [px + sens * 2 * k, py + w]], 1.8 * k, melange(ENCRE, ENCRE, 0, 0.6 * vie));
          }
        }
        if (ms >= PERCE) {
          const v = fenetre(ms, PERCE, PERCE + 260);
          for (const e of rayons) {
            if (v >= 1) break;
            const de: Point = [x + Math.cos(e.a) * 10 * k, y + Math.sin(e.a) * 10 * k];
            const a: Point = [x + Math.cos(e.a) * (10 + e.v * sortie(v)) * k, y + Math.sin(e.a) * (10 + e.v * sortie(v)) * k];
            pinceau(ctx, [de, a], e.t * k * (1 - v) + 1.4, ENCRE, true);
            pinceau(ctx, [de, a], e.t * k * (1 - v), LUMIERE, true);
          }
          for (const e of eclats) {
            const [px, py] = placeDeLEclat(e, x, y, (ms - PERCE) / 1000, 400);
            tache(ctx, px, py, e.t * k * vie, e.b, melange(SANG, ENCRE, 0.2), ENCRE);
          }
          if (ms < PERCE + 90) etoile(ctx, x, y, 28 * k, [1, 0.55, 1.2, 0.6, 1, 0.55, 1.2], LUMIERE, axe);
        }
      },
    };
  },
  /** Un tentacule qui fouette la cible : une onde qui court le long de son corps ventousé jusqu'au claquement de sa pointe. */
  fouet: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const phase = r() * Math.PI;
    const gouttes = gerbe(r, 9, { v: [50, 120], t: [1.4, 3], ouverture: Math.PI * 1.2, axe: -Math.PI / 2 });
    const corps = (u: number, onde: number): Point[] =>
      Array.from({ length: 14 }, (_, i): Point => {
        const s = (i / 13) * u;
        return [x - sens * 70 * k * (1 - s), y - 30 * k * (1 - s) ** 2 + Math.sin(s * 9 + phase - onde) * 9 * k * s];
      });
    const CLAQUE = 170;
    return {
      dureeMs: 680,
      peindre(ctx, ms) {
        const u = sortie(fenetre(ms, 0, CLAQUE)) * (1 - 0.7 * sortie(fenetre(ms, 330, 680)));
        const vie = 1 - fenetre(ms, 440, 680);
        const pts = corps(Math.max(0.05, u), ms / 40);
        pinceau(ctx, pts, 12 * k * vie + 2.6, melange(ENCRE, ENCRE, 0, vie), true);
        pinceau(ctx, pts, 12 * k * vie, melange(couleur, ENCRE, 0.2, vie), true);
        pinceau(ctx, pts.slice(3), 4 * k * vie, melange(couleur, LUMIERE, 0.45, vie), true);
        for (const p of pts.slice(2, -2).filter((_, i) => i % 2 === 0)) tache(ctx, p[0], p[1] + 3 * k, 1.8 * k * vie, [1, 1, 1, 1, 1], melange(IVOIRE, couleur, 0.4, vie), ENCRE);
        if (ms >= CLAQUE) {
          for (const g of gouttes) {
            const [px, py] = placeDeLEclat(g, x, y, (ms - CLAQUE) / 1000, 400);
            tache(ctx, px, py, g.t * k * vie, g.b, melange(couleur, SANG, 0.5), ENCRE);
          }
          const v = fenetre(ms, CLAQUE, CLAQUE + 220);
          if (v < 1) anneau(ctx, x, y, (8 + sortie(v) * 24) * k, 0.8, [[2.4 * k * (1 - v) + 0.6, melange(ENCRE, ENCRE, 0, 1 - v)]]);
          if (ms < CLAQUE + 80) etoile(ctx, x, y, 22 * k, [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, graine);
        }
      },
    };
  },
  /** Une langue qui jaillit, claque sur la cible en l'engluant de bave et se rétracte. */
  claquement: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const sens = r() < 0.5 ? 1 : -1;
    const creux = 10 + r() * 14;
    const baves = gerbe(r, 10, { v: [40, 100], t: [1.6, 3.4], ouverture: Math.PI * 1.4, axe: -Math.PI / 2 });
    const CLAQUE = 150;
    return {
      dureeMs: 640,
      peindre(ctx, ms) {
        const u = sortie(fenetre(ms, 0, CLAQUE)) * (1 - sortie(fenetre(ms, 300, 600)));
        const vie = 1 - fenetre(ms, 480, 640);
        if (u > 0.02) {
          const pts = Array.from({ length: 12 }, (_, i): Point => {
            const s = (i / 11) * u;
            return [x - sens * 80 * k * (1 - s), y - 6 * k + Math.sin(s * Math.PI) * creux * k * 0.5 - (1 - s) * 4 * k];
          });
          pinceau(ctx, pts, 9 * k + 2.4, ENCRE, true);
          pinceau(ctx, pts, 9 * k, melange(couleur, '#5a0c1a', 0.2), true);
          pinceau(ctx, pts.slice(2), 2.2 * k, melange(couleur, LUMIERE, 0.55), true);
          const [bx, by] = pts[pts.length - 1];
          tache(ctx, bx, by, 7 * k * Math.min(1, u * 2), [1, 1.15, 0.9, 1.1, 0.95, 1.05], melange(couleur, '#5a0c1a', 0.15), ENCRE, 0, 0.8);
        }
        if (ms >= CLAQUE) {
          for (const b of baves) {
            const [px, py] = placeDeLEclat(b, x, y, (ms - CLAQUE) / 1000, 300);
            tache(ctx, px, py, b.t * k * vie, b.b, melange('#e8f0d0', couleur, 0.2, 0.9 * vie), melange(ENCRE, ENCRE, 0, 0.6 * vie));
          }
          tache(ctx, x, y + 4 * k, 12 * k * vie * (1 - 0.4 * fenetre(ms, CLAQUE, 640)), [1, 1.2, 0.8, 1.1, 0.9, 1.15, 0.85], melange('#e8f0d0', couleur, 0.25, 0.55 * vie), melange(ENCRE, ENCRE, 0, 0.5 * vie), graine, 0.7);
          if (ms < CLAQUE + 70) etoile(ctx, x, y, 20 * k, [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, graine);
        }
      },
    };
  },
  /** Le givre qui serre la cible : des cristaux qui se referment sur elle en couronne, son lavis glacé, puis s'émiettent. */
  givre: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const cristaux = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + (r() - 0.5) * 0.4, t: 7 + r() * 6, d: r() * 120, tour: r() * Math.PI }));
    const miettes = gerbe(r, 12, { v: [30, 80], t: [1, 2.2], d: [380, 560] });
    const lavis = bosses(r, 10, 0.35);
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        const serre = sortie(fenetre(ms, 0, 320));
        const vie = 1 - fenetre(ms, 560, 900);
        tache(ctx, x, y, 26 * k * (0.4 + 0.6 * serre) * vie, lavis, melange(couleur, LUMIERE, 0.3, 0.3 * vie), melange(couleur, ENCRE, 0.4, 0.4 * vie), graine, 1.25);
        for (const c of cristaux) {
          const v = sortie(fenetre(ms, c.d, c.d + 260));
          if (v <= 0) continue;
          const d = (62 - 40 * v) * k;
          const [cx, cy] = [x + Math.cos(c.a) * d, y + Math.sin(c.a) * d * 1.1];
          const t = c.t * k * vie * (0.4 + 0.6 * v);
          for (let b = 0; b < 3; b++) {
            const a = c.tour + (b / 3) * Math.PI;
            const pts: Point[] = [[cx - Math.cos(a) * t, cy - Math.sin(a) * t], [cx + Math.cos(a) * t, cy + Math.sin(a) * t]];
            pinceau(ctx, pts, 3.4 * k * vie + 1.6, melange(ENCRE, ENCRE, 0, vie));
            pinceau(ctx, pts, 3.4 * k * vie, melange(couleur, LUMIERE, 0.25, vie));
          }
        }
        for (const m of miettes) {
          if (ms < m.d) continue;
          const [px, py] = placeDeLEclat(m, x, y, (ms - m.d) / 1000, 260);
          tache(ctx, px, py, m.t * k * vie, m.b, melange(couleur, LUMIERE, 0.6), ENCRE);
        }
        const prise = fenetre(ms, 280, 360);
        if (prise > 0 && prise < 1) etoile(ctx, x, y, 26 * k * (1 - prise), [1, 0.5, 1, 0.5, 1, 0.5], couleur, graine);
      },
    };
  },
  /** Un regard pétrifiant : des rayons de pierre qui convergent sur la cible, la grisaille qui la gagne et ses fêlures. */
  petrification: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const rayons = Array.from({ length: 10 }, (_, i) => ({ a: (i / 10) * Math.PI * 2 + (r() - 0.5) * 0.3, l: 50 + r() * 22 }));
    const plaques = gerbe(r, 7, { v: [0, 0], t: [6, 11], d: [120, 420] }).map((p) => ({ ...p, dx: (r() - 0.5) * 30, dy: (r() - 0.5) * 60 }));
    const felures = Array.from({ length: 4 }, () => {
      const a = r() * Math.PI * 2;
      return brisee(r, [x, y], [x + Math.cos(a) * 26 * k, y + Math.sin(a) * 34 * k], 4, 5 * k);
    });
    return {
      dureeMs: 1000,
      peindre(ctx, ms) {
        const vie = 1 - fenetre(ms, 700, 1000);
        const v = fenetre(ms, 0, 260);
        if (v < 1) {
          for (const ray of rayons) {
            const de = ray.l * k * (1 - sortie(v) * 0.7);
            const pts: Point[] = [[x + Math.cos(ray.a) * de, y + Math.sin(ray.a) * de], [x + Math.cos(ray.a) * de * 0.3, y + Math.sin(ray.a) * de * 0.3]];
            pinceau(ctx, pts, 4 * k * (1 - v) + 1.4, ENCRE);
            pinceau(ctx, pts, 4 * k * (1 - v), melange(couleur, LUMIERE, 0.3));
          }
        }
        for (const p of plaques) {
          const g = sortie(fenetre(ms, p.d, p.d + 200));
          if (g <= 0) continue;
          tache(ctx, x + p.dx * k, y + p.dy * k, p.t * k * g * vie, p.b, melange(couleur, ENCRE, 0.25, 0.85 * vie), melange(ENCRE, ENCRE, 0, vie));
          hachures(ctx, x + p.dx * k, y + p.dy * k, p.t * k * g * vie, 3, 0.45 * vie);
        }
        const f = sortie(fenetre(ms, 380, 600));
        for (const pts of felures) {
          const n = Math.max(2, Math.ceil(pts.length * f));
          if (f > 0) trace(ctx, pts.slice(0, n), 1.6 * k * vie, melange(ENCRE, ENCRE, 0, vie));
        }
        if (ms > 240 && ms < 320) etoile(ctx, x, y, 24 * k, [1, 0.5, 1, 0.5, 1, 0.5, 1, 0.5], couleur, graine);
      },
    };
  },
  /** Le pied qui écrase le sol : l'impact sombre, les fissures qui rayonnent, les ondes couchées et la poussière. */
  secousse: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const fissures = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + (r() - 0.5) * 0.5;
      const l = (26 + r() * 22) * k;
      return brisee(r, [x, pied], [x + Math.cos(a) * l, pied + Math.sin(a) * l * 0.45], 4, 4 * k);
    });
    const nuees = gerbe(r, 6, { v: [60, 110], t: [4, 7], ouverture: Math.PI, axe: -Math.PI / 2 });
    const cailloux = gerbe(r, 10, { v: [60, 140], t: [1.4, 2.8], ouverture: Math.PI * 0.9, axe: -Math.PI / 2 });
    const creux = bosses(r, 9, 0.4);
    return {
      dureeMs: 820,
      peindre(ctx, ms) {
        const vie = 1 - fenetre(ms, 520, 820);
        tache(ctx, x, pied, 20 * k * sortie(fenetre(ms, 0, 60)) * vie, creux, melange(TERRE, ENCRE, 0.55, 0.9), ENCRE, 0, 0.42);
        const f = sortie(fenetre(ms, 20, 160));
        for (const pts of fissures) trace(ctx, pts.slice(0, Math.max(2, Math.ceil(pts.length * f))), 2.4 * k * vie, melange(ENCRE, ENCRE, 0, vie));
        for (let i = 0; i < 2; i++) {
          const v = fenetre(ms, i * 120, 520 + i * 120);
          if (v <= 0 || v >= 1) continue;
          anneau(ctx, x, pied, (16 + sortie(v) * 60) * k, 0.42, [[5 * k * (1 - v) + 2.2, melange(ENCRE, ENCRE, 0, 0.8 * (1 - v))], [5 * k * (1 - v), melange(couleur, LUMIERE, 0.2, 1 - v)]]);
        }
        const u = fenetre(ms, 0, 820);
        for (const n of nuees) {
          const [px, py] = placeDeLEclat(n, x, pied, u * 0.8, -8);
          volute(ctx, px, py, n.t * k * (0.6 + sortie(u)), n.b, TERRE, 0.8 * (1 - u));
        }
        for (const c of cailloux) {
          const [px, py] = placeDeLEclat(c, x, pied, u * 0.7, 360);
          if (py <= pied + 4) tache(ctx, px, py, c.t * k, c.b, melange(TERRE, ENCRE, 0.4), ENCRE);
        }
        if (ms < 70) etoile(ctx, x, pied - 6 * k, 24 * k, [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, graine);
      },
    };
  },
  /** La magie qui se dissipe aux mains du lanceur dont l'incantation échoue : une lueur qui crachote, des filets de sa
   *  teinte qui se brisent, puis une bouffée de fumée grise qui monte et s'efface. */
  dissipation: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const filets = Array.from({ length: 5 }, (_, i) => {
      const a = -Math.PI / 2 + (i - 2) * 0.55 + (r() - 0.5) * 0.3;
      return { a, pts: brisee(r, [x, y], [x + Math.cos(a) * (26 + r() * 12) * k, y + Math.sin(a) * (26 + r() * 12) * k], 4, 5 * k), d: r() * 80 };
    });
    const fumees = gerbe(r, 7, { v: [10, 26], t: [7, 12], ouverture: Math.PI * 0.8, axe: -Math.PI / 2, d: [180, 380] });
    const braises = gerbe(r, 8, { v: [20, 50], t: [1, 2], d: [60, 200] });
    const lueur = bosses(r, 8, 0.4);
    return {
      dureeMs: 1100,
      peindre(ctx, ms) {
        const crachote = (1 - fenetre(ms, 160, 460)) * (0.7 + 0.3 * Math.sin(ms / 18 + graine));
        tache(ctx, x, y, 14 * k * crachote, lueur, melange(couleur, LUMIERE, 0.4, 0.8 * crachote), melange(ENCRE, ENCRE, 0, 0.6 * crachote), graine);
        for (const f of filets) {
          const v = fenetre(ms, f.d, f.d + 300);
          if (v <= 0 || v >= 1) continue;
          const tete = Math.max(2, Math.ceil(f.pts.length * sortie(v * 2)));
          const queue = Math.min(tete - 1, Math.floor(f.pts.length * v));
          const p = f.pts.slice(queue, tete);
          trace(ctx, p, 3.4 * k * (1 - v) + 1.4, melange(ENCRE, ENCRE, 0, 0.8 * (1 - v)));
          trace(ctx, p, 2.2 * k * (1 - v), melange(couleur, LUMIERE, 0.3, 1 - v));
        }
        for (const b of braises) {
          if (ms < b.d) continue;
          const [px, py] = placeDeLEclat(b, x, y, (ms - b.d) / 1000, 120);
          const vie = 1 - fenetre(ms, b.d, b.d + 500);
          tache(ctx, px, py, b.t * k * vie, b.b, melange(couleur, '#5a5048', fenetre(ms, b.d, b.d + 400)), melange(ENCRE, ENCRE, 0, 0.6 * vie));
        }
        for (const f of fumees) {
          const u = fenetre(ms, f.d, 1100);
          if (u <= 0) continue;
          const [px, py] = [x + Math.cos(f.a) * f.v * k * sortie(u), y - 6 * k + Math.sin(f.a) * f.v * k * sortie(u) - 22 * k * u];
          const voile = cloche(u * 0.6 + 0.4) * sortie(fenetre(ms, f.d, f.d + 120));
          const rayon = f.t * k * (0.5 + sortie(u) * 1.1);
          tache(ctx, px, py, rayon, f.b, melange(couleur, '#d8d0c4', 0.55 + 0.3 * u, 0.6 * voile), melange(ENCRE, ENCRE, 0, 0.4 * voile));
          hachures(ctx, px, py, rayon * 0.8, 5, 0.12 * voile);
        }
      },
    };
  },
} satisfies Record<string, FaiseurDeVisuel>;

/** Le nom d'un visuel du kit. */
export type NomDeVisuel = keyof typeof VISUELS;

// ─── La vignette d’un geste ───────────────────────────────────────────────────────────────────────────────────

/** La chasse moyenne d'une lettre du cartouche, en tailles de sa police. */
const LARGEUR_D_UNE_LETTRE = 0.55;

/** Le cartouche d'un geste au-dessus de la figure dont le pied est en (`x`, `pied`) : un coup de pinceau lavé de la
 *  teinte du geste, cerné d'encre, qui porte `texte` en lettres d'encre ; il se pose, monte un peu et s'efface. */
export function vignetteDuGeste(x: number, pied: number, texte: string, { couleur, echelle: k = 1, graine = 1 }: Encre): Dessin {
  const r = hasard(graine);
  const bords = [0, 1].map(() => Array.from({ length: 9 }, () => (r() - 0.5) * 3));
  const taille = Math.round(13 * k);
  const dureeMs = 1700;
  return {
    dureeMs,
    peindre(ctx, ms) {
      const pose = sortie(fenetre(ms, 0, 180));
      const vie = 1 - fenetre(ms, 1250, dureeMs);
      if (pose <= 0 || vie <= 0) return;
      const y = pied - CORPS * k * 2 - 10 * k * sortie(fenetre(ms, 0, dureeMs));
      const demi = (texte.length * taille * LARGEUR_D_UNE_LETTRE / 2 + 10 * k) * pose;
      const bande = (dy: number, b: readonly number[]): Point[] => b.map((d, i): Point => [x - demi + (2 * demi * i) / (b.length - 1), y + dy * k + d * k]);
      const haut = bande(-9, bords[0]);
      const bas = bande(9, bords[1]);
      polygone(ctx, [...haut, ...bas.reverse()]);
      ctx.fillStyle = melange(couleur, LUMIERE, 0.55, 0.92 * vie);
      ctx.fill();
      ctx.lineWidth = 1.6 * k;
      ctx.strokeStyle = melange(ENCRE, ENCRE, 0, 0.85 * vie);
      ctx.stroke();
      pinceau(ctx, [[x - demi - 6 * k, y + 10 * k], [x + demi + 6 * k, y + 11 * k]], 3 * k, melange(couleur, ENCRE, 0.35, 0.8 * vie));
      if (pose < 1) return;
      ctx.font = `600 ${taille}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = melange(ENCRE, ENCRE, 0, vie);
      ctx.fillText(texte, x, y + 1);
    },
  };
}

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
    polygone(ctx, [[8 * k, 0], [-2 * k, -4.2 * k], [-2 * k, 4.2 * k]]);
    ctx.fill();
    ctx.fillStyle = couleur;
    for (const s of [-1, 1]) {
      polygone(ctx, [[-long * k, 0], [-long * k + 7 * k, 0], [-long * k - 2 * k, s * 4.5 * k]]);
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
  /** Un éclair qui file, brisé et rebrisé à chaque instant, sa tête éclatante et ses crépitements. */
  eclair: (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => ({
    dureeMs,
    peindre(ctx, ms) {
      const u = ms / dureeMs;
      const r = hasard(graine + Math.floor(ms / 45) * 31);
      const tete = enVol(de, vers, u, h);
      const pts = brisee(r, enVol(de, vers, Math.max(0, u - 0.42), h), tete, 8, 9 * k);
      foudroyer(ctx, pts, 4.6 * k, couleur);
      const c = cap(de, vers, u, h);
      for (const s of [-1, 1]) foudroyer(ctx, crepitement(r, pts[4 + s], c + s * (0.8 + r() * 0.6), (12 + r() * 10) * k), 1.8 * k, couleur);
      etoile(ctx, ...tete, 11 * k, [1, 0.6, 1, 0.75, 1, 0.6], couleur, ms / 20);
    },
  }),
  /** Un rayon droit et aveuglant, du lanceur à sa cible, qui s'amincit et s'éteint. */
  rayon: (de, vers, { couleur, echelle: k, dureeMs, graine }) => {
    const r = hasard(graine);
    const fils = Array.from({ length: 5 }, () => ({ ph: r() * 6, ecart: (r() - 0.5) * 2 }));
    return {
      dureeMs: dureeMs + 280,
      peindre(ctx, ms) {
        const front = sortie(fenetre(ms, 0, dureeMs * 0.6));
        const vie = 1 - fenetre(ms, dureeMs, dureeMs + 280);
        const [dx, dy] = [vers[0] - de[0], vers[1] - de[1]];
        const l = Math.hypot(dx, dy) || 1;
        const [nx, ny] = [-dy / l, dx / l];
        const w = (8 + Math.sin(ms / 22) * 1.4) * k * (0.25 + 0.75 * vie);
        const n = 10;
        const pts = Array.from({ length: n + 1 }, (_, i): Point => [de[0] + dx * front * (i / n), de[1] + dy * front * (i / n)]);
        pinceau(ctx, pts, w * 4, melange(couleur, LUMIERE, 0.3, 0.3 * vie));
        trace(ctx, pts, w + 3.2, melange(couleur, ENCRE, 0.6, vie));
        trace(ctx, pts, w, melange(couleur, LUMIERE, 0.3, vie));
        trace(ctx, pts, w * 0.45, LUMIERE);
        for (const f of fils) {
          const s = (ms / 300 + f.ph) % 1;
          if (s > front) continue;
          const [px, py] = [de[0] + dx * s + nx * f.ecart * w * 1.6, de[1] + dy * s + ny * f.ecart * w * 1.6];
          pinceau(ctx, [[px - (dx / l) * 12 * k, py - (dy / l) * 12 * k], [px, py]], 2.4 * k * vie, melange(LUMIERE, LUMIERE, 0, vie), true);
        }
        etoile(ctx, ...de, 12 * k * vie, [1, 0.5, 1, 0.5, 1, 0.5, 1, 0.5], couleur, ms / 60);
        if (front > 0.98) etoile(ctx, ...pts[n], 20 * k * (0.7 + 0.3 * Math.sin(ms / 18)) * vie, [1, 0.6, 1, 0.6, 1, 0.6, 1, 0.6], couleur, ms / 60);
      },
    };
  },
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

// ─── Les traînées d'un déplacement ────────────────────────────────────────────────────────────────────────────

/** Un parcours : la durée (ms) que met une figure à parcourir son chemin. */
export interface Parcours extends Encre {
  dureeMs: number;
}

/** Le chemin `chemin` (au moins deux points) parcouru d'un bout à l'autre : la place et le cap (radians) à la part `u`
 *  de sa longueur. */
function leLongDe(chemin: readonly Point[]): (u: number) => { place: Point; cap: number } {
  const longueurs = chemin.slice(1).map((p, i) => Math.hypot(p[0] - chemin[i][0], p[1] - chemin[i][1]));
  const total = longueurs.reduce((a, l) => a + l, 0) || 1;
  return (u) => {
    let reste = borne(u) * total;
    let i = 0;
    while (i < longueurs.length - 1 && reste > longueurs[i]) reste -= longueurs[i++];
    const [a, b] = [chemin[i], chemin[i + 1]];
    const s = longueurs[i] ? reste / longueurs[i] : 0;
    return { place: [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], cap: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
}

/** Les `n` + 1 places du chemin `le` des parts `de` à `a`. */
const troncon = (le: ReturnType<typeof leLongDe>, de: number, a: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => le(de + ((a - de) * i) / n).place);

/** Le point `p` écarté de `d` sur la normale du cap `cap`. */
const ecarte = (p: Point, cap: number, d: number): Point => [p[0] - Math.sin(cap) * d, p[1] + Math.cos(cap) * d];

type FaiseurDeTrainee = (chemin: readonly Point[], p: Required<Parcours>) => Dessin;

/** Les traînées d'un déplacement, peintes le long du chemin de la figure (de pied en pied) tant qu'elle le parcourt, par
 *  le nom que leur donne le catalogue des rendus ; chacune s'éteint après l'arrivée. */
export const TRAINEES = {
  /** Les bouffées de poussière que soulèvent les talons d'une Course, et ses traits de vitesse. LDB 15 l.39-41 */
  'poussiere-de-course': (chemin, { couleur, echelle: k, graine, dureeMs }) => {
    const r = hasard(graine);
    const le = leLongDe(chemin);
    const bouffees = Array.from({ length: 7 }, (_, i) => ({ u: (i + 0.2 + r() * 0.6) / 7, cote: (r() - 0.5) * 12, t: 4 + r() * 4, b: bosses(r, 7, 0.55), monte: 6 + r() * 12, vie: 380 + r() * 260 }));
    const traits = [{ ecart: -8, long: 0.2 }, { ecart: 0, long: 0.28 }, { ecart: 8, long: 0.16 }].map((t) => ({ ...t, retard: r() * 0.04 }));
    const fin = dureeMs + 640;
    return {
      dureeMs: fin,
      peindre(ctx, ms) {
        const u = fenetre(ms, 0, dureeMs);
        for (const b of bouffees) {
          const ne = b.u * dureeMs;
          const v = fenetre(ms, ne, ne + b.vie);
          if (v <= 0 || v >= 1) continue;
          const { place, cap } = le(b.u);
          const [px, py] = ecarte(place, cap, b.cote * k);
          bouffee(ctx, px - Math.cos(cap) * 8 * k * sortie(v), py - b.monte * k * sortie(v), b.t * k * (0.5 + sortie(v) * 1.1), b.b, couleur, 1 - v);
        }
        const vie = 1 - fenetre(ms, dureeMs - 60, dureeMs + 160);
        if (vie <= 0) return;
        const cap = le(u).cap;
        for (const t of traits) {
          const tete = Math.max(0, u - 0.06 - t.retard);
          const queue = Math.max(0, tete - t.long);
          if (tete - queue < 0.03) continue;
          const pts = troncon(le, queue, tete, 6).map((p) => ecarte([p[0], p[1] - 24 * k], cap, t.ecart * k));
          pinceau(ctx, pts, 3 * k * vie + 1.2, melange(ENCRE, ENCRE, 0, 0.75 * vie), true);
          pinceau(ctx, pts, 1.6 * k * vie, melange(couleur, LUMIERE, 0.5, vie), true);
        }
      },
    };
  },
  /** L'élan d'une Charge : un fort trait d'encre qui pousse vers l'avant, ses chevrons appuyés, et la gerbe de poussière
   *  qu'elle soulève à l'arrivée. LDB 15 l.33-37 */
  'elan-de-charge': (chemin, { couleur, echelle: k, graine, dureeMs }) => {
    const r = hasard(graine);
    const le = leLongDe(chemin);
    const arrivee = le(1);
    const nuees = gerbe(r, 5, { v: [60, 130], t: [6, 9], ouverture: Math.PI * 1.1, axe: -Math.PI / 2 });
    const cailloux = gerbe(r, 9, { v: [60, 130], t: [1.4, 2.6], ouverture: Math.PI, axe: -Math.PI / 2 });
    const fin = dureeMs + 650;
    return {
      dureeMs: fin,
      peindre(ctx, ms) {
        const u = sortie(fenetre(ms, 0, dureeMs) ** 1.4);
        const vie = 1 - fenetre(ms, dureeMs, dureeMs + 320);
        const queue = Math.max(0, u - 0.6) + fenetre(ms, dureeMs, dureeMs + 320) * 0.4;
        if (u - queue > 0.02 && vie > 0) {
          const pts = troncon(le, queue, u, 12).map((p): Point => [p[0], p[1] - 12 * k]);
          pinceau(ctx, pts, 15 * k * vie + 2.4, melange(ENCRE, ENCRE, 0, 0.85 * vie), true);
          pinceau(ctx, pts, 15 * k * vie, melange(couleur, '#7a3a12', 0.15, 0.9 * vie), true);
          pinceau(ctx, pts.slice(5), 3.4 * k * vie, melange(couleur, LUMIERE, 0.6, vie), true);
        }
        if (ms < dureeMs) {
          const { place, cap } = le(u);
          [0, 1, 2].forEach((i) => {
            const avance = (20 - i * 9) * k;
            const pointe: Point = [place[0] + Math.cos(cap) * avance, place[1] + Math.sin(cap) * avance - 26 * k];
            const bras = (s: number): Point => [pointe[0] - Math.cos(cap + s * 0.75) * 11 * k, pointe[1] - Math.sin(cap + s * 0.75) * 11 * k];
            const pts = [bras(1), pointe, bras(-1)];
            const force = 1 - i * 0.28;
            pinceau(ctx, pts, 4 * k * force + 1.6, melange(ENCRE, ENCRE, 0, 0.85 * force));
            pinceau(ctx, pts, 4 * k * force, melange(couleur, LUMIERE, 0.3, force));
          });
          return;
        }
        const s = (ms - dureeMs) / 1000;
        const v = fenetre(ms, dureeMs, fin);
        for (const g of nuees) {
          const [px, py] = placeDeLEclat(g, arrivee.place[0], arrivee.place[1], s * 0.8, -8);
          bouffee(ctx, px, py, g.t * k * (0.7 + sortie(v) * 1.4), g.b, SABLE, 1 - v);
        }
        for (const c of cailloux) {
          const [px, py] = placeDeLEclat(c, arrivee.place[0], arrivee.place[1] - 4 * k, s * 0.6, 320);
          if (py <= arrivee.place[1] + 6 * k) tache(ctx, px, py, c.t * k, c.b, melange(TERRE, ENCRE, 0.4), ENCRE);
        }
        etoile(ctx, arrivee.place[0], arrivee.place[1] - 20 * k, 18 * k * (1 - fenetre(ms, dureeMs, dureeMs + 110)), [1, 0.6, 1, 0.7, 1, 0.6], LUMIERE, graine);
      },
    };
  },
  /** Les traces d'un combattant repoussé qui glisse : deux sillons creusés dans le sol, et les mottes qu'ils rejettent.
   *  LDB 62 l.272-274 */
  glissade: (chemin, { couleur, echelle: k, graine, dureeMs }) => {
    const r = hasard(graine);
    const le = leLongDe(chemin);
    const mottes = gerbe(r, 10, { v: [30, 70], t: [1.8, 3.2], d: [0, dureeMs] }).map((m) => ({ ...m, ecart: (r() - 0.5) * 1.4 }));
    const fin = dureeMs + 900;
    return {
      dureeMs: fin,
      peindre(ctx, ms) {
        const u = sortie(fenetre(ms, 0, dureeMs));
        const vie = 1 - fenetre(ms, dureeMs + 300, fin);
        if (u > 0.02) {
          for (const d of [-1, 1]) {
            const pts = troncon(le, 0, u, 10).map((p, i, tous) => ecarte(p, le((u * i) / (tous.length - 1)).cap, d * 7 * k));
            pinceau(ctx, pts, 5 * k * vie + 1.4, melange(ENCRE, ENCRE, 0, 0.75 * vie));
            pinceau(ctx, pts, 4 * k * vie, melange(TERRE, couleur, 0.3, 0.9 * vie));
            pinceau(ctx, pts.map((p): Point => [p[0], p[1] - 1.6 * k]), 1.2 * k * vie, melange(LUMIERE, TERRE, 0.5, 0.6 * vie));
          }
        }
        for (const m of mottes) {
          if (ms < m.d) continue;
          const { place, cap } = le(m.d / dureeMs);
          const [px, py] = placeDeLEclat({ ...m, a: cap + Math.PI + m.ecart }, place[0], place[1] - 3 * k, ((ms - m.d) / 1000) * 0.7, 260);
          if (py <= place[1] + 8 * k) tache(ctx, px, py, m.t * k * vie, m.b, melange(TERRE, ENCRE, 0.4), ENCRE);
        }
      },
    };
  },
} satisfies Record<string, FaiseurDeTrainee>;

/** Le nom d'une traînée du kit. */
export type NomDeTrainee = keyof typeof TRAINEES;

// ─── Le calque ────────────────────────────────────────────────────────────────────────────────────────────────

/** Vrai quand l'écran demande à réduire le mouvement (`prefers-reduced-motion`). */
export const mouvementReduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** La boîte que couvre un calque, dans le repère de ce qu'il couvre. */
export interface Boite { x: number; y: number; largeur: number; hauteur: number }

/** Un calque d'effets : une toile posée sur ce qu'elle couvre, qui peint ses effets tant qu'ils durent. */
export interface CalqueDEffets {
  toile: HTMLCanvasElement;
  /** Peint `dessin` à partir de maintenant, et rend ce qui le retire. Hors boucle, il se retire au bout de sa durée et
   *  rien ne se peint quand l'écran demande à réduire le mouvement ; `enBoucle`, il se peint au temps pris modulo sa
   *  durée jusqu'à son retrait, et une fois, immobile, quand l'écran demande à réduire le mouvement. */
  poser(dessin: Dessin, enBoucle?: boolean): () => void;
  /** Fige `ms` millisecondes les effets en cours : l'arrêt sur image d'un contact. */
  figer(ms: number): void;
  /** Le temps des effets va `vitesse` fois plus vite. */
  vitesse: number;
  /** Les pixels de la toile par unité de la boîte : posée, la toile se refait à cette finesse et s'y repeint. */
  finesse: number;
}

/** Le plus de pixels de l'appareil qu'une toile d'aire inconnue peint par pixel CSS. */
const DENSITE_MAX = 2;
/** Le plus de pixels de l'appareil qu'une toile d'aire connue peint par image. */
const PIXELS_PAR_IMAGE = 5.65e6;

/** Les pixels de l'appareil qu'une toile peint par pixel CSS, sur un écran de densité `densite` (`devicePixelRatio`,
 *  1 s'il manque) : pour une toile de `aire` pixels CSS, bornée à `PIXELS_PAR_IMAGE` pixels peints ; sans aire, à
 *  `DENSITE_MAX`. */
export const densiteDeLEcran = (densite: number, aire = 0): number =>
  Math.min(densite || 1, aire > 0 ? Math.sqrt(PIXELS_PAR_IMAGE / aire) : DENSITE_MAX);

/**
 * Pose dans `hote` un calque qui couvre la `boite` du repère de `hote`, peint à `finesse` pixels par unité (l'échelle
 * de `hote` à l'écran, fois la densité de l'écran), au-dessus de ce qu'il contient. Sa boucle s'arrête quand plus rien
 * ne s'y peint ou que sa toile quitte le document.
 */
export function calqueDEffets(hote: HTMLElement, { x, y, largeur, hauteur }: Boite, finesse: number): CalqueDEffets {
  const toile = document.createElement('canvas');
  toile.className = 'calque-d-effets';
  toile.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${largeur}px;height:${hauteur}px;pointer-events:none;z-index:3000`;
  hote.append(toile);
  const ctx = toile.getContext('2d')!;
  const actifs: { dessin: Dessin; debut: number; enBoucle: boolean }[] = [];
  let horloge = 0;
  let vitesse = 1;
  let fige = 0;
  let avant = 0;
  let boucle = 0;

  /** La toile à la finesse du calque ; sans effet, à zéro pixel : vide, elle coûterait encore sa mémoire et sa part de
   *  chaque image. */
  const tailler = () => {
    toile.width = actifs.length ? Math.ceil(largeur * finesse) : 0;
    toile.height = actifs.length ? Math.ceil(hauteur * finesse) : 0;
  };
  tailler();

  /** Peint chaque effet actif à son âge, après avoir retiré ceux qui ont fini. */
  const image = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, toile.width, toile.height);
    ctx.setTransform(finesse, 0, 0, finesse, -x * finesse, -y * finesse);
    for (let i = actifs.length - 1; i >= 0; i--) {
      const { dessin, debut, enBoucle } = actifs[i];
      if (!enBoucle && horloge - debut > dessin.dureeMs) actifs.splice(i, 1);
    }
    if (!actifs.length) tailler();
    for (const { dessin, debut, enBoucle } of actifs) {
      const age = horloge - debut;
      ctx.save();
      dessin.peindre(ctx, enBoucle ? age % dessin.dureeMs : age);
      ctx.restore();
    }
  };

  /** Avance l'horloge des effets jusqu'à maintenant, l'arrêt sur image d'abord : son âge ne tient qu'au temps écoulé,
   *  jamais au découpage des images. */
  const avancer = () => {
    const maintenant = performance.now();
    const dt = maintenant - avant;
    avant = maintenant;
    const arret = Math.min(fige, dt);
    fige -= arret;
    horloge += (dt - arret) * vitesse;
  };

  const peindre = () => {
    avancer();
    image();
    boucle = actifs.length && toile.isConnected ? requestAnimationFrame(peindre) : 0;
  };

  const calque: CalqueDEffets = {
    toile,
    get vitesse() {
      return vitesse;
    },
    set vitesse(v) {
      if (boucle) avancer();
      vitesse = v;
    },
    get finesse() {
      return finesse;
    },
    set finesse(f) {
      finesse = f;
      tailler();
      if (!boucle && actifs.length) image();
    },
    poser(dessin, enBoucle = false) {
      const reduit = mouvementReduit();
      if (reduit && !enBoucle) return () => {};
      if (boucle) avancer();
      const actif = { dessin, debut: horloge, enBoucle };
      actifs.push(actif);
      if (actifs.length === 1) tailler();
      if (reduit) image();
      else if (!boucle) {
        avant = performance.now();
        boucle = requestAnimationFrame(peindre);
      }
      return () => {
        const i = actifs.indexOf(actif);
        if (i < 0) return;
        actifs.splice(i, 1);
        if (!boucle) image();
      };
    },
    figer(ms) {
      if (!boucle) return;
      avancer();
      fige = Math.max(fige, ms);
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
