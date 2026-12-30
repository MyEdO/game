/** Les visuels d’un sort posé et d’une attaque de bête. */
import {
  anneau,
  bosses,
  brisee,
  cloche,
  ENCRE,
  etoile,
  fenetre,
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
import { CORPS, type Dessin, type FaiseurDeVisuel, IVOIRE, type Point, SABLE, SANG, TERRE, VERT_MALADIF, type Vol } from './encre';

/** Les visuels d’un sort posé et d’une attaque de bête. */
export const VISUELS_DU_SORT_ET_DE_LA_BETE = {
  /** Des ronces vertes hérissées d'épines qui jaillissent du sol autour de la cible, sous une pluie fine de lueurs vertes. LDB 48 l.743 */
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
  /** Des lambeaux de suaire violets qui dérivent lentement, et le sable fin qui s'écoule. VDM 55 l.9, LDB 48 l.499 */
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
  /** Une fange sombre et stagnante qui sourd du sol, ses bulles et ses reflets verdâtres. LDB 45 l.97 */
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
  /** Le sol qui s'ouvre en une gueule de crocs et se referme sur la cible, et la gerbe rouge. ADE II 13 l.89 */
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
