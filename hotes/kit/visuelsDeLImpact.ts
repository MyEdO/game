/** Les visuels d’un tir, d’une explosion et d’une zone. */
import {
  anneau,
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
  sortie,
  tache,
  volute,
} from './peinture';
import { CORPS, crepitement, type FaiseurDeVisuel, foudroyer, type Point, SANG, TERRE } from './encre';

/** Les visuels d’un tir, d’une explosion et d’une zone. */
export const VISUELS_DE_L_IMPACT = {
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
  /** Une lumière blanche aveuglante : ses rais, son cœur éclatant et un anneau qui chatoie. LDB 48 l.300 */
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
  /** Une poussière d'or lourde qui tombe comme neige, sa lueur chaude, et qui se dépose en patine. VDM 31 l.7 */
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
  /** Une brume grise et opaque qui rampe au ras du sol, et ses vrilles sombres. VDM 49 l.5 */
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
  /** Trois griffes d'ambre qui lacèrent la cible, l'éclair du contact et leurs filaments rouge orangé. LDB 48 l.88, VDM 67 l.9 */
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
} satisfies Record<string, FaiseurDeVisuel>;
