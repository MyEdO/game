/**
 * LES MARQUES DURABLES DU KIT (#5808, #5876) : ce qu'une entité qui dure sur une figure (un État, une Psychologie, une
 * posture) montre tant qu'elle dure, peint à l'encre, au
 * pinceau et au lavis, en boucle sur sa tête, son corps ou ses jambes, et son nom à sa teinte au-dessus de sa tête. Le `Dessin` d'une marque
 * est périodique : `dureeMs` est sa période, `peindre(ctx, ms)` peint la même image à `ms` et à `ms + dureeMs`. Les noms
 * de `MARQUES` sont ceux des visuels de marque du noyau (`src/data/schemas/grammaire/marque.ts`, `marqueVisuel`).
 */
import { calqueDEffets, type CalqueDEffets, type Dessin, type Encre, type Point } from './effets';
import { bosses, cloche, ENCRE, etoile, fenetre, flamme, hachures, hasard, LUMIERE, melange, pinceau, polygone, sortie, tache, volute } from './peinture';

/** La hauteur, au-dessus de la tête, du bas de la pile des noms, à l'échelle 1. */
const NOMS = 28;
/** Ce que le calque d'un porteur couvre au-delà de son pied et de sa tête, à l'échelle 1 : tout ce qu'une marque peint. */
const MARGE = { cote: 75, dessus: 78, dessous: 25 };
const TOUR = Math.PI * 2;

/** Le point à la part `t` du segment de `a` à `b`. */
const entre = ([ax, ay]: Point, [bx, by]: Point, t: number): Point => [ax + (bx - ax) * t, ay + (by - ay) * t];
/** La part de `t` après sa partie entière. */
const frac = (t: number) => t - Math.floor(t);
/** La part de la période `d` où tombe `ms`, dans [0, 1[ ; exacte à `ms + d` pour des millisecondes entières. */
const phase = (ms: number, d: number) => (((ms % d) + d) % d) / d;
/** Une oscillation de -1 à 1 qui fait `n` tours (entier) par période, décalée de `o`. */
const onde = (p: number, n: number, o: number) => Math.sin(TOUR * (p * n + o));

/** Une goutte, sa pointe en haut, son ventre de rayon `r` en (`x`, `y`), cernée d'encre, son reflet clair. */
function goutte(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fond: string, etire = 1) {
  if (r <= 0.3) return;
  const h = r * 2.3 * etire;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.bezierCurveTo(x + r * 0.35, y - h * 0.6, x + r, y - r * 0.7, x + r, y);
  ctx.arc(x, y, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * 0.7, x - r * 0.35, y - h * 0.6, x, y - h);
  ctx.closePath();
  ctx.fillStyle = fond;
  ctx.fill();
  ctx.lineWidth = Math.max(0.9, r / 3);
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  tache(ctx, x - r * 0.35, y - r * 0.3, r * 0.3, [1, 1, 1, 1, 1], LUMIERE);
}

/** Un trait de pinceau le long de `pts`, à bouts ronds : l'encre au bord, `fond` au cœur, d'opacité `alpha`. */
function trace(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, fond: string, alpha = 1) {
  if (alpha <= 0.01 || largeur <= 0.1) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
  ctx.lineWidth = largeur + 2.2;
  ctx.strokeStyle = ENCRE;
  ctx.stroke();
  ctx.lineWidth = largeur;
  ctx.strokeStyle = fond;
  ctx.stroke();
  ctx.restore();
}

/** Un coup de pinceau effilé cerné d'encre : l'encre plus large d'abord, la teinte par-dessus. */
function filet(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, fond: string, alpha = 1, queue = false) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  pinceau(ctx, pts, largeur + 2.4, ENCRE, queue);
  pinceau(ctx, pts, largeur, fond, queue);
  ctx.restore();
}

/** Le segment de `a` à `b` en `n` points, que `pinceau` effile. */
const segment = ([ax, ay]: Point, [bx, by]: Point, n = 6) => Array.from({ length: n }, (_, i): Point => [ax + ((bx - ax) * i) / (n - 1), ay + ((by - ay) * i) / (n - 1)]);

type FaiseurDeMarque = (pied: Point, tete: Point, e: Required<Encre>) => Dessin;

/** Les marques des États, par le nom de son visuel, chacune peinte sur la figure dont le pied et la tête sont en `pied`
 *  et `tete` : une marque de la tête sur la tête, des jambes ou du sol sur le pied, du corps entre les deux. */
export const MARQUES = {
  /** Des flammes qui lèchent le corps, et leur fumée au-dessus de la tête. */
  feu: (pied, [tx, ty], { couleur, echelle: k, graine }) => {
    const [x, cy] = entre(pied, [tx, ty], 0.4);
    const r = hasard(graine);
    const langues = Array.from({ length: 8 }, (_, i) => ({ dx: (r() - 0.5) * 30, dy: 2 + r() * 46, h: 18 + r() * 16, o: r(), n: 1 + (i % 2), b: r() }))
      .sort((a, b) => b.dy - a.dy);
    const fumees = Array.from({ length: 4 }, (_, i) => ({ o: i / 4 + r() * 0.15, dx: (r() - 0.5) * 16, b: bosses(r, 7, 0.5), t: 6 + r() * 4 }));
    return {
      dureeMs: 1200,
      peindre(ctx, ms) {
        const p = phase(ms, 1200);
        for (const f of fumees) {
          const u = frac(p + f.o);
          volute(ctx, tx + (f.dx + onde(u, 1, f.o) * 5 + u * 6) * k, ty - (2 + u * 24) * k, f.t * k * (0.5 + u), f.b, '#3a342c', cloche(u) * 0.9);
        }
        for (const l of langues) {
          const u = frac(p * l.n + l.o);
          const s = cloche(u);
          flamme(ctx, x + l.dx * k, cy + (25 - l.dy - u * 12) * k, l.h * k * s, l.h * 0.4 * k * s, onde(p, 3, l.b) * 4 * k, couleur);
        }
      },
    };
  },
  /** Des flammèches qui dansent autour de la figure. */
  flammeche: (pied, tete, { couleur, echelle: k, graine }) => {
    const [x, cy] = entre(pied, tete, 0.7);
    const r = hasard(graine);
    const n = 3 + Math.floor(r() * 2);
    const feux = Array.from({ length: n }, (_, i) => ({ a: i / n + r() * 0.1, h: 22 + r() * 44, t: 13 + r() * 5, o: r(), b: bosses(r, 7, 0.3) }));
    return {
      dureeMs: 2400,
      peindre(ctx, ms) {
        const p = phase(ms, 2400);
        const places = feux.map((f) => ({ f, a: TOUR * (p + f.a) })).sort((u, v) => Math.sin(u.a) - Math.sin(v.a));
        for (const { f, a } of places) {
          const px = x + Math.cos(a) * 26 * k;
          const py = cy + (44 - f.h - onde(p, 2, f.o) * 6) * k + Math.sin(a) * 7 * k;
          const vif = (1 + 0.25 * onde(p, 6, f.o)) * (0.75 + 0.25 * Math.sin(a));
          tache(ctx, px, py - f.t * 0.4 * k, f.t * 0.9 * k * vif, f.b, melange(couleur, LUMIERE, 0.3, 0.15));
          flamme(ctx, px, py, f.t * k * vif, f.t * 0.45 * k * vif, -Math.cos(a) * 3 * k + onde(p, 4, f.o) * 1.5 * k, couleur);
        }
      },
    };
  },
  /** Un halo qui pulse autour de la figure, et des lueurs qui montent. */
  lueur: (pied, tete, { couleur, echelle: k, graine }) => {
    const [x, cy] = entre(pied, tete, 0.6);
    const r = hasard(graine);
    const aura = bosses(r, 9, 0.12);
    const nimbe = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 + r() * 0.03, l: 0.25 + r() * 0.2, t: 0.7 + r() * 0.5 }));
    const lueurs = Array.from({ length: 6 }, (_, i) => ({ o: i / 6 + r() * 0.1, dx: (r() - 0.5) * 44, t: 1.8 + r() * 1.4, b: bosses(r, 6, 0.3) }));
    const clair = melange(couleur, LUMIERE, 0.35);
    return {
      dureeMs: 3600,
      peindre(ctx, ms) {
        const p = phase(ms, 3600);
        const pouls = 1 + 0.1 * onde(p, 2, 0);
        for (const [rr, a] of [[1, 0.1], [0.8, 0.12], [0.58, 0.14]]) tache(ctx, x, cy, 30 * k * rr * pouls, aura, melange(couleur, LUMIERE, 0.4, a), '', TOUR * p, 1.45);
        for (const n of nimbe) {
          const de = TOUR * (n.a + p);
          const pts = Array.from({ length: 6 }, (_, i): Point => {
            const a = de + (i / 5) * n.l;
            return [x + Math.cos(a) * 31 * k * pouls, cy + Math.sin(a) * 45 * k * pouls];
          });
          filet(ctx, pts, 2.6 * k * n.t * (0.8 + 0.2 * pouls), clair, 0.95);
        }
        for (const l of lueurs) {
          const u = frac(p * 2 + l.o);
          tache(ctx, x + (l.dx + onde(u, 1, l.o) * 4) * k, cy + (30 - u * 84) * k, l.t * k * cloche(u), l.b, clair, ENCRE);
        }
      },
    };
  },
  /** Des étoiles qui tournent en ellipse au-dessus de la tête. */
  etoiles: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const n = 3 + Math.floor(r() * 3);
    const astres = Array.from({ length: n }, (_, i) => ({ a: i / n + (r() - 0.5) * 0.08, t: 0.85 + r() * 0.3, b: bosses(r, 5, 0.3), o: r() }));
    const cy = tete - 17 * k;
    const place = (a: number): Point => [x + Math.cos(a) * 19 * k, cy + Math.sin(a) * 6 * k];
    return {
      dureeMs: 1600,
      peindre(ctx, ms) {
        const p = phase(ms, 1600);
        const places = astres.map((s) => ({ s, a: TOUR * (p + s.a) })).sort((u, v) => Math.sin(u.a) - Math.sin(v.a));
        for (const { s, a } of places) {
          const pres = (Math.sin(a) + 1) / 2;
          const sillage = Array.from({ length: 6 }, (_, i) => place(a - (5 - i) * 0.12));
          pinceau(ctx, sillage, 2.6 * k, melange(couleur, ENCRE, 0.2, 0.25 + 0.35 * pres), true);
          ctx.save();
          ctx.globalAlpha = 0.55 + 0.45 * pres;
          etoile(ctx, ...place(a), (5 + 3 * pres) * k * s.t, s.b, couleur, TOUR * (p + s.o));
          ctx.restore();
        }
      },
    };
  },
  /** Des volutes lentes et sombres qui montent de la tête, et des « z » qui montent et s'effacent. */
  sommeil: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const volutes = Array.from({ length: 3 }, (_, i) => ({ o: i / 3 + r() * 0.1, b: bosses(r, 7, 0.45), t: 4 + r() * 2 }));
    const z = Array.from({ length: 3 }, (_, i) => ({ o: i / 3 + 0.12 + r() * 0.06, b: r(), t: 0.85 + r() * 0.3 }));
    return {
      dureeMs: 3600,
      peindre(ctx, ms) {
        const p = phase(ms, 3600);
        for (const v of volutes) {
          const u = frac(p + v.o);
          const alpha = cloche(u) * 0.9;
          const [vx, vy, rayon] = [x + (3 + onde(u, 1, v.o) * 5 + u * 6) * k, tete - (4 + u * 20) * k, v.t * k * (0.6 + u)];
          tache(ctx, vx, vy, rayon, v.b, melange(couleur, ENCRE, 0.45, 0.6 * alpha), melange(ENCRE, ENCRE, 0, 0.6 * alpha));
          hachures(ctx, vx, vy, rayon * 0.85, 3.5, 0.3 * alpha);
        }
        for (const l of z) {
          const u = frac(p + l.o);
          const alpha = fenetre(u, 0, 0.15) * (1 - fenetre(u, 0.6, 1));
          const s = (3.5 + u * 4.5) * k * l.t;
          const [zx, zy] = [x + (9 + u * 16 + onde(u, 1, l.b) * 3) * k, tete - (8 + u * 22) * k];
          const c = Math.cos(-0.25);
          const sn = Math.sin(-0.25);
          const pts = ([[-s, -s], [s, -s * 0.9], [-s * 0.9, s], [s, s]] as const).map(([a, b]): Point => [zx + a * c - b * sn, zy + a * sn + b * c]);
          trace(ctx, pts, 2.6 * k, melange(couleur, LUMIERE, 0.35), alpha);
        }
      },
    };
  },
  /** Des gouttes de sueur qui perlent et tombent, et des traits de tremblement de part et d'autre de la tête. */
  effroi: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const gouttes = [-1, 1].map((cote, i) => ({ cote, o: i * 0.5 + r() * 0.15, dx: 9 + r() * 3, t: 0.85 + r() * 0.3 }));
    const traits = [-1, 1].flatMap((cote) => [0, 1].map((j) => ({ cote, j, o: r(), l: 9 + r() * 4 })));
    const eau = melange(couleur, LUMIERE, 0.5);
    return {
      dureeMs: 1400,
      peindre(ctx, ms) {
        const p = phase(ms, 1400);
        for (const t of traits) {
          const tx = x + t.cote * (15 + t.j * 5) * k + onde(p, 10, t.o) * 1.3 * k;
          const cy = tete - (1 - t.j * 2) * k;
          const h = t.l * (1 - t.j * 0.3) * k;
          const pts: Point[] = [0, 1, 2, 3].map((i): Point => [tx + t.cote * Math.sin((i / 3) * Math.PI) * 2.5 * k, cy - h / 2 + (h * i) / 3]);
          filet(ctx, pts, 2.4 * k, couleur, 0.75 + 0.25 * onde(p, 5, t.o));
        }
        for (const g of gouttes) {
          const u = frac(p + g.o);
          const perle = sortie(u / 0.4);
          const chute = fenetre(u, 0.4, 1);
          const gx = x + g.cote * (g.dx + chute * 4) * k;
          const gy = tete - 5 * k + chute * chute * 34 * k;
          goutte(ctx, gx, gy, 3.2 * k * g.t * perle * (1 - fenetre(u, 0.8, 1)), eau, 1 + chute * 0.5);
        }
      },
    };
  },
  /** Des traits éclatés qui jaillissent au-dessus de la tête, par saccades. */
  sursaut: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const salves = [0, 1].map(() => Array.from({ length: 7 }, (_, i) => ({ a: -Math.PI * (0.12 + (0.76 * i) / 6) + (r() - 0.5) * 0.18, l: 9 + r() * 6, t: 0.8 + r() * 0.4 })));
    const cy = tete - 11 * k;
    return {
      dureeMs: 1300,
      peindre(ctx, ms) {
        const p = phase(ms, 1300);
        const t = frac(p * 2 + 0.2);
        const salve = salves[Math.floor(p * 2 + 0.2) % 2];
        const jet = sortie(t / 0.14);
        const vie = 1 - fenetre(t, 0.5, 0.85);
        if (vie <= 0) return;
        for (const s of salve) {
          const de = (5 + s.l * 0.45 * jet) * k;
          const a = (5 + s.l * jet) * k;
          const pts = segment([x + Math.cos(s.a) * de, cy + Math.sin(s.a) * de], [x + Math.cos(s.a) * a, cy + Math.sin(s.a) * a]);
          filet(ctx, pts, 4.4 * k * s.t * vie, melange(couleur, LUMIERE, 0.2), 1, true);
        }
      },
    };
  },
  /** Un bandeau de brume sombre qui ondule devant les yeux. */
  voile: (_pied, [x, cy], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const o = r();
    const brumes = Array.from({ length: 3 }, (_, i) => ({ o: i / 3 + r() * 0.1, b: bosses(r, 7, 0.4), t: 3 + r() * 2 }));
    const fond = melange(couleur, ENCRE, 0.55, 0.92);
    return {
      dureeMs: 2400,
      peindre(ctx, ms) {
        const p = phase(ms, 2400);
        for (const b of brumes) {
          const u = frac(p + b.o);
          volute(ctx, x - (16 + u * 20) * k, cy + (onde(u, 1, b.o) * 3 - u * 6) * k, b.t * k * (0.7 + u), b.b, couleur, cloche(u) * 0.8);
        }
        for (const s of [-1, 1]) {
          const pan = Array.from({ length: 6 }, (_, i): Point => [x - (13 + i * 3.4) * k, cy + (s * 2.2 + onde(p, 1, o + i * 0.12 + s * 0.1) * (0.6 + i * 0.5)) * k]);
          filet(ctx, pan, 3.4 * k, melange(couleur, ENCRE, 0.45), 0.92, false);
        }
        const n = 11;
        const haut: Point[] = [];
        const bas: Point[] = [];
        for (let i = 0; i < n; i++) {
          const s = i / (n - 1);
          const px = x + (-15 + s * 31) * k;
          const demi = (2.6 + 2.4 * Math.sin(Math.PI * (0.15 + s * 0.7))) * k;
          const vague = onde(p, 1, o + s * 0.7) * 1.4 * k;
          haut.push([px, cy - demi + vague]);
          bas.push([px, cy + demi + vague * 0.6 + onde(p, 2, o + s * 0.5) * 0.6 * k]);
        }
        polygone(ctx, [...haut, ...[...bas].reverse()]);
        ctx.fillStyle = fond;
        ctx.fill();
        ctx.lineJoin = 'round';
        ctx.lineWidth = 1.4 * k;
        ctx.strokeStyle = ENCRE;
        ctx.stroke();
        hachures(ctx, x, cy, 4.5 * k, 3, 0.35);
        pinceau(ctx, haut.map(([a, b]): Point => [a, b + 1.6 * k]).slice(2, 9), 1.4 * k, melange(couleur, LUMIERE, 0.3, 0.7));
      },
    };
  },
  /** De petites ondes brisées autour des oreilles. */
  bourdonnement: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const ondes = [-1, 1].flatMap((cote) => [0, 1, 2].map((i) => ({ cote, o: i / 3 + r() * 0.06, z: Array.from({ length: 7 }, () => 0.6 + r() * 0.8) })));
    const cy = tete + k;
    const teinte = melange(couleur, LUMIERE, 0.2);
    return {
      dureeMs: 1500,
      peindre(ctx, ms) {
        const p = phase(ms, 1500);
        for (const w of ondes) {
          const u = frac(p + w.o);
          const rayon = (6 + u * 16) * k;
          const cx = x + w.cote * 9 * k;
          const centre = w.cote > 0 ? 0 : Math.PI;
          const pts = w.z.map((z, i): Point => {
            const a = centre + (i / 6 - 0.5) * 2 + (i > 3 ? 0.12 : 0);
            const rr = rayon + (i % 2 ? z : -z) * 1.1 * k;
            return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
          });
          const alpha = cloche(u);
          trace(ctx, pts.slice(0, 4), 1.9 * k, teinte, alpha);
          trace(ctx, pts.slice(4), 1.9 * k, teinte, alpha);
        }
      },
    };
  },
  /** Des liens tendus qui serrent les jambes et frémissent. */
  liens: ([x, pied], _tete, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const tours = Array.from({ length: 3 }, (_, j) => ({ h: 5 + j * 8 + r() * 2, penche: (r() - 0.5) * 0.25, o: r(), rx: 12 + r() * 2 }));
    const bouts = [-1, 1].map((cote) => ({ cote, o: r(), l: 9 + r() * 5, j: Math.floor(r() * 3) }));
    const corde = melange(couleur, ENCRE, 0.15);
    const ellipse = (t: (typeof tours)[number], p: number, de: number, a: number): Point[] => {
      const serre = 1 + 0.035 * onde(p, 4, t.o);
      const tremble = onde(p, 8, t.o) * 0.6 * k;
      return Array.from({ length: 13 }, (_, i) => {
        const ang = de + ((a - de) * i) / 12;
        const [ex, ey] = [Math.cos(ang) * t.rx * serre * k, Math.sin(ang) * 3.6 * k];
        return [x + ex * Math.cos(t.penche) - ey * Math.sin(t.penche), pied - t.h * k + ex * Math.sin(t.penche) + ey * Math.cos(t.penche) + tremble];
      });
    };
    return {
      dureeMs: 1000,
      peindre(ctx, ms) {
        const p = phase(ms, 1000);
        for (const t of tours) trace(ctx, ellipse(t, p, Math.PI, TOUR), 1.6 * k, corde, 0.55);
        for (const b of bouts) {
          const t = tours[b.j];
          const [ax, ay] = ellipse(t, p, 0, 0)[0];
          const depart: Point = [b.cote > 0 ? ax : 2 * x - ax, ay];
          const fouet = onde(p, 3, b.o) * 3 * k;
          const pts = [0, 1, 2, 3].map((i): Point => [depart[0] + b.cote * (i / 3) * b.l * k, depart[1] + (i / 3) * (3 * k + fouet) - Math.sin((i / 3) * Math.PI) * 2 * k]);
          filet(ctx, pts, 2.6 * k, corde, 1, true);
        }
        for (const t of tours) {
          const devant = ellipse(t, p, 0, Math.PI);
          trace(ctx, devant, 2.8 * k, corde);
          ctx.strokeStyle = melange(ENCRE, ENCRE, 0, 0.8);
          ctx.lineWidth = 0.9 * k;
          ctx.beginPath();
          for (const [qx, qy] of devant.slice(1, -1)) {
            ctx.moveTo(qx - 1.1 * k, qy - 1.2 * k);
            ctx.lineTo(qx + 1.1 * k, qy + 1.2 * k);
          }
          ctx.stroke();
        }
      },
    };
  },
  /** Des bouffées de buée qui sortent de la bouche par à-coups. */
  'souffle-court': (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const bouffees = [0, 1].map(() => Array.from({ length: 3 }, (_, i) => ({ d: i * 0.09, t: 0.8 + r() * 0.4, dy: (r() - 0.5) * 3, b: bosses(r, 7, 0.4) })));
    const [bx, by] = [x + 8 * k, tete + 6 * k];
    return {
      dureeMs: 1700,
      peindre(ctx, ms) {
        const p = phase(ms, 1700);
        const t = frac(p * 2 + 0.3);
        for (const f of bouffees[Math.floor(p * 2 + 0.3) % 2]) {
          const v = fenetre(t, f.d, f.d + 0.8);
          if (v <= 0 || v >= 1) continue;
          const alpha = Math.min(1, v * 6) * (1 - v) ** 0.8;
          const pas = sortie(v);
          const [px, py] = [bx + (pas * 20 + f.d * 20) * k, by + (f.dy - pas * 5) * k];
          const rayon = (2.5 + pas * 7) * k * f.t;
          tache(ctx, px, py, rayon, f.b, melange(couleur, LUMIERE, 0.55, 0.85 * alpha), melange(ENCRE, ENCRE, 0, 0.6 * alpha * alpha));
          hachures(ctx, px, py, rayon * 0.8, 3, 0.15 * alpha);
        }
      },
    };
  },
  /** Des gouttes qui tombent du corps et tachent le sol. */
  saignement: ([x, pied], tete, { couleur, echelle: k, graine }) => {
    const [cx, cy] = entre([x, pied], tete, 0.63);
    const r = hasard(graine);
    const gouttes = Array.from({ length: 3 }, (_, i) => ({ o: i / 3 + r() * 0.1, dx: (r() - 0.5) * 18, h: 30 + r() * 18, sol: -1 + r() * 7, t: 0.85 + r() * 0.3, b: bosses(r, 8, 0.5) }));
    const sang = melange(couleur, '#3a0802', 0.2);
    return {
      dureeMs: 1500,
      peindre(ctx, ms) {
        const p = phase(ms, 1500);
        for (const g of gouttes) {
          const u = frac(p + g.o);
          const tombe = fenetre(u, 0.3, 0.52);
          const sol = pied + g.sol * k;
          const etale = fenetre(u, 0.52, 0.62);
          const seche = 1 - fenetre(u, 0.7, 1);
          if (etale > 0) {
            tache(ctx, x + g.dx * k, sol, (2.5 + 5 * sortie(etale)) * k * g.t, g.b, melange(couleur, '#3a0802', 0.45, 0.9 * seche), melange(ENCRE, ENCRE, 0, 0.7 * seche), g.o * 7, 0.42);
            for (const s of [-1, 1]) tache(ctx, x + (g.dx + s * (3 + etale * 6)) * k, sol - Math.sin(Math.PI * etale) * 4 * k, 0.9 * k * (1 - etale), [1, 1, 1, 1], sang);
          }
          const haut = cy + (39 - g.h) * k;
          tache(ctx, cx + g.dx * 0.6 * k, haut - 1.5 * k, 2.6 * k * g.t, g.b, sang, ENCRE, 0, 0.8);
          if (tombe >= 1) continue;
          const gy = haut + tombe * tombe * (sol - haut);
          const gx = cx + (x - cx) * tombe + g.dx * (0.6 + 0.4 * tombe) * k;
          goutte(ctx, gx, gy, 3 * k * g.t * sortie(u / 0.3), sang, 1 + tombe * 0.8);
        }
      },
    };
  },
  /** Des bulles qui montent du corps et crèvent. */
  bulles: (pied, tete, { couleur, echelle: k, graine }) => {
    const [x, cy] = entre(pied, tete, 0.5);
    const r = hasard(graine);
    const bulles = Array.from({ length: 6 }, (_, i) => ({ o: i / 6 + r() * 0.08, n: 1 + (i % 2), dx: (r() - 0.5) * 34, de: 18 + r() * 24, monte: 40 + r() * 22, t: 0.8 + r() * 0.5, b: bosses(r, 7, 0.15) }));
    const fond = melange(couleur, LUMIERE, 0.2, 0.6);
    return {
      dureeMs: 2000,
      peindre(ctx, ms) {
        const p = phase(ms, 2000);
        for (const b of bulles) {
          const u = frac(p * b.n + b.o);
          const px = x + (b.dx + onde(u, 2, b.o) * 3) * k;
          const py = cy + (31 - b.de - u * b.monte) * k;
          const rayon = (1 + 3.6 * sortie(u / 0.8)) * k * b.t * Math.min(1, u * 8);
          if (u < 0.86) {
            tache(ctx, px, py, rayon, b.b, fond, ENCRE);
            tache(ctx, px - rayon * 0.35, py - rayon * 0.35, rayon * 0.28, [1, 1, 1, 1], LUMIERE);
            continue;
          }
          const w = fenetre(u, 0.86, 1);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * TOUR + b.o * TOUR;
            tache(ctx, px + Math.cos(a) * rayon * (1 + w * 1.6), py + Math.sin(a) * rayon * (1 + w * 1.6), 1.1 * k * (1 - w), [1, 1, 1, 1], melange(couleur, ENCRE, 0.3));
          }
        }
      },
    };
  },
  /** Une veine de colère qui bat au-dessus de la tête, et des ondes de chaleur qui montent des épaules. */
  rage: (pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const [, epaule] = entre(pied, [x, tete], 0.8);
    const ondes = [-1, 1].flatMap((cote) => [0, 1].map((i) => ({ cote, o: i / 2 + r() * 0.2, dx: 10 + r() * 4, l: 0.8 + r() * 0.4 })));
    const veine = Array.from({ length: 4 }, (_, i) => ({ a: TOUR * (0.125 + i / 4) + (r() - 0.5) * 0.12, l: 0.85 + r() * 0.3 }));
    const [vx, vy] = [x + 12 * k, tete - 14 * k];
    const chaud = melange(couleur, LUMIERE, 0.3);
    return {
      dureeMs: 1200,
      peindre(ctx, ms) {
        const p = phase(ms, 1200);
        for (const o of ondes) {
          const u = frac(p + o.o);
          const bas = epaule - u * 18 * k;
          const pts = Array.from({ length: 6 }, (_, i): Point => [x + o.cote * (o.dx + u * 6 + Math.sin(i * 1.4 + TOUR * u) * 2.2) * k, bas - i * 2.6 * k * o.l]);
          filet(ctx, pts, 1.9 * k, chaud, cloche(u) * 0.9, true);
        }
        const bat = 1 + 0.25 * Math.max(0, onde(p, 2, 0)) ** 3;
        for (const v of veine) {
          const [cx, cy] = [Math.cos(v.a), Math.sin(v.a)];
          const [px, py] = [-cy, cx];
          const d = 7.5 * k * bat;
          const w = 3.8 * k * bat * v.l;
          const pts = [-1, -0.5, 0, 0.5, 1].map((s): Point => {
            const creux = (1 - s * s) * 2.2 * k;
            return [vx + cx * (d - creux) + px * s * w, vy + cy * (d - creux) + py * s * w];
          });
          filet(ctx, pts, 3.4 * k * bat, couleur, 1);
          pinceau(ctx, pts.slice(1, 4), 1 * k, melange(couleur, LUMIERE, 0.5, 0.85));
        }
      },
    };
  },
  /** Une mire qui se resserre devant les yeux, et le fil de la visée qui la rejoint. */
  mire: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const o = r();
    const [mx, my] = [x + 30 * k, tete + 2 * k];
    const clair = melange(couleur, LUMIERE, 0.25);
    return {
      dureeMs: 2000,
      peindre(ctx, ms) {
        const p = phase(ms, 2000);
        const serre = 1 - 0.28 * sortie(fenetre(p, 0.05, 0.55)) + 0.28 * fenetre(p, 0.8, 1);
        const rayon = 8.5 * k * serre;
        const pas = Array.from({ length: 5 }, (_, i): Point => entre([x + 6 * k, tete], [mx - rayon, my], (i + 0.3) / 5));
        pas.forEach((pt, i) => tache(ctx, pt[0], pt[1], 0.9 * k, [1, 1, 1, 1], melange(couleur, ENCRE, 0.2, 0.35 + 0.12 * i)));
        const cercle = Array.from({ length: 25 }, (_, i): Point => [mx + Math.cos((i / 24) * TOUR) * rayon, my + Math.sin((i / 24) * TOUR) * rayon]);
        trace(ctx, cercle, 1.8 * k, clair, 0.95);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TOUR + o * 0.01;
          const [ca, sa] = [Math.cos(a), Math.sin(a)];
          trace(ctx, [[mx + ca * rayon * 0.5, my + sa * rayon * 0.5], [mx + ca * (rayon + 4 * k), my + sa * (rayon + 4 * k)]], 1.8 * k, clair);
        }
        tache(ctx, mx, my, 1.3 * k * (1 + 0.4 * fenetre(p, 0.5, 0.6) * (1 - fenetre(p, 0.6, 0.8))), [1, 1, 1, 1], couleur, ENCRE);
      },
    };
  },
  /** Un écu de lavis levé devant le corps, que traverse un reflet. */
  garde: (pied, tete, { couleur, echelle: k, graine }) => {
    const [x, cy] = entre(pied, tete, 0.55);
    const r = hasard(graine);
    const o = r();
    const [ex, ey] = [x + 13 * k, cy];
    const fond = melange(couleur, LUMIERE, 0.15, 0.5);
    const bord = melange(couleur, ENCRE, 0.2);
    return {
      dureeMs: 2400,
      peindre(ctx, ms) {
        const p = phase(ms, 2400);
        const s = 1 + 0.04 * onde(p, 1, o);
        const [l, h] = [11 * k * s, 15 * k * s];
        const ecu: Point[] = [[ex - l, ey - h], [ex + l, ey - h], [ex + l, ey - h * 0.1], [ex + l * 0.55, ey + h * 0.6], [ex, ey + h], [ex - l * 0.55, ey + h * 0.6], [ex - l, ey - h * 0.1]];
        polygone(ctx, ecu);
        ctx.fillStyle = fond;
        ctx.fill();
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3.4 * k;
        ctx.strokeStyle = ENCRE;
        ctx.stroke();
        ctx.lineWidth = 1.8 * k;
        ctx.strokeStyle = bord;
        ctx.stroke();
        hachures(ctx, ex - l * 0.35, ey + h * 0.2, l * 0.6, 3, 0.25);
        const u = fenetre(p, 0.15, 0.55);
        if (u > 0 && u < 1) {
          ctx.save();
          polygone(ctx, ecu);
          ctx.clip();
          const bx = ex - l * 1.4 + u * l * 2.8;
          pinceau(ctx, [[bx - 4 * k, ey + h], [bx + 4 * k, ey - h]], 3.4 * k, melange(LUMIERE, LUMIERE, 0, 0.75 * cloche(u)));
          ctx.restore();
        }
      },
    };
  },
  /** Deux anneaux qui tournent au-dessus de la tête, et des éclats qui spiralent vers leur cœur. */
  concentration: (_pied, [x, tete], { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const anneaux = [-1, 1].map((sens, i) => ({ sens, penche: sens * (0.22 + r() * 0.08), o: i * 0.5 + r() * 0.1 }));
    const eclats = Array.from({ length: 4 }, (_, i) => ({ a: i / 4 + r() * 0.08, o: i / 4 + r() * 0.1, t: 0.8 + r() * 0.4, b: bosses(r, 5, 0.3) }));
    const clair = melange(couleur, LUMIERE, 0.35);
    const cy = tete - 15 * k;
    const anneau = (n: (typeof anneaux)[number], de: number, a: number): Point[] => Array.from({ length: 10 }, (_, i): Point => {
      const t = de + ((a - de) * i) / 9;
      const [ex, ey] = [Math.cos(t) * 18 * k, Math.sin(t) * 5 * k];
      return [x + ex * Math.cos(n.penche) - ey * Math.sin(n.penche), cy + ex * Math.sin(n.penche) + ey * Math.cos(n.penche)];
    });
    return {
      dureeMs: 2400,
      peindre(ctx, ms) {
        const p = phase(ms, 2400);
        tache(ctx, x, cy, 3.8 * k * (1 + 0.2 * onde(p, 2, 0)), [1, 1, 1, 1, 1], melange(couleur, LUMIERE, 0.5), ENCRE);
        for (const n of anneaux) {
          const de = TOUR * (p * n.sens + n.o);
          filet(ctx, anneau(n, de, de + Math.PI * 1.2), 2.4 * k, clair, 1, true);
        }
        for (const e of eclats) {
          const u = frac(p * 2 + e.o);
          const a = TOUR * (e.a + u * 0.5);
          const d = (30 - 26 * sortie(u)) * k;
          ctx.save();
          ctx.globalAlpha *= Math.min(1, u * 5) * (1 - fenetre(u, 0.7, 0.95));
          etoile(ctx, x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.4, 3.4 * k * e.t, e.b, clair, TOUR * u);
          ctx.restore();
        }
      },
    };
  },
} satisfies Record<string, FaiseurDeMarque>;

/** Le nom du visuel d'une marque du kit. */
export type NomDeMarque = keyof typeof MARQUES;

/** Une marque durable à poser sur un porteur : son nom, sa teinte et son visuel (aucun : le nom seul). */
export interface MarqueAPeindre {
  texte: string;
  couleur: string;
  visuel: NomDeMarque | null;
}

/** Le porteur des marques : son pied et sa tête dans le repère de son élément, sa taille relative (1 : celle d'un pion),
 *  sa graine, stable d'une pose à l'autre, et la finesse de son calque (`calqueDEffets`). */
export interface Porteur {
  pied: Point;
  tete: Point;
  /** Le haut de sa jauge de vie, que ses noms ne couvrent pas. */
  jauge?: number;
  echelle?: number;
  graine: number;
  finesse: number;
}

/** Ce qu'un élément porte : la clé des marques posées, la pile de leurs noms et le calque de leurs visuels. */
interface Pose {
  cle: string;
  noms: HTMLElement;
  calque: CalqueDEffets | null;
}
const POSES = new WeakMap<HTMLElement, Pose>();

/**
 * Pose sur `hote` (un élément positionné, le pion) les marques `marques` : leurs noms à leur teinte, l'un au-dessus de
 * l'autre au-dessus de sa tête, et leurs visuels en boucle sur un calque d'effets enfant de `hote`, qui le suit.
 * Reposer les mêmes marques ne change rien ; d'autres remplacent les précédentes ; aucune retire tout.
 */
export function poserLesMarques(hote: HTMLElement, marques: readonly MarqueAPeindre[], { pied, tete, jauge = Infinity, echelle: k = 1, graine, finesse }: Porteur): void {
  const cle = JSON.stringify([marques, pied, tete, jauge, k, graine, finesse]);
  const avant = POSES.get(hote);
  if (avant?.cle === cle) return;
  if (avant) {
    avant.calque?.toile.remove();
    avant.noms.remove();
    POSES.delete(hote);
  }
  if (!marques.length) return;
  const visibles = marques.filter((m) => m.visuel);
  let calque: CalqueDEffets | null = null;
  if (visibles.length) {
    const [gauche, haut] = [Math.min(pied[0], tete[0]) - MARGE.cote * k, Math.min(pied[1], tete[1]) - MARGE.dessus * k];
    const [droite, bas] = [Math.max(pied[0], tete[0]) + MARGE.cote * k, Math.max(pied[1], tete[1]) + MARGE.dessous * k];
    calque = calqueDEffets(hote, { x: gauche, y: haut, largeur: droite - gauche, hauteur: bas - haut }, finesse);
    visibles.forEach((m, i) => calque!.poser(MARQUES[m.visuel!](pied, tete, { couleur: m.couleur, echelle: k, graine: graine + i * 7919 }), true));
  }
  const noms = document.createElement('div');
  noms.className = 'marques-d-etat';
  noms.style.cssText = `left:${tete[0]}px;top:${Math.min(tete[1] - NOMS * k, jauge - 2)}px`;
  for (const { texte, couleur } of marques) {
    const nom = document.createElement('span');
    nom.className = 'marque-d-etat';
    nom.textContent = texte;
    nom.style.color = couleur;
    noms.append(nom);
  }
  hote.append(noms);
  POSES.set(hote, { cle, noms, calque });
}

/** Une aire au plan de tous les porteurs : son axe, son pied, sa taille. */
interface Aire { x: number; y: number; largeur: number; hauteur: number }
const seCoupent = (a: Aire, b: Aire) => Math.abs(a.x - b.x) < (a.largeur + b.largeur) / 2 && a.y > b.y - b.hauteur && b.y > a.y - a.hauteur;

/** Ce que la jauge et le visage d'un porteur couvrent sous ses noms, à l'échelle 1 : leur largeur, leur haut et leur bas de part et d'autre de sa tête. */
const VISAGE = { largeur: 40, haut: NOMS - 4, bas: 14 };

/** De combien chaque pile de `piles` monte pour qu'aucune n'en recouvre une autre : la plus basse à l'écran reste à sa
 *  place, chaque suivante passe au-dessus de celles qu'elle couperait. Celle qui couvrirait alors un de ses `visages`,
 *  ceux des autres porteurs, se replie (`null`) et n'écarte plus rien. */
function monteesDesNoms(piles: readonly (Aire & { visages: readonly Aire[] })[]): (number | null)[] {
  const posees: Aire[] = [];
  const montees = new Map<Aire, number | null>();
  for (const pile of [...piles].sort((a, b) => b.y - a.y)) {
    const posee = { ...pile };
    const coupee = () => posees.find((q) => seCoupent(q, posee));
    for (let q = coupee(); q; q = coupee()) posee.y = q.y - q.hauteur;
    const repliee = pile.visages.some((v) => seCoupent(v, posee));
    if (!repliee) posees.push(posee);
    montees.set(pile, repliee ? null : pile.y - posee.y);
  }
  return piles.map((pile) => montees.get(pile)!);
}

/** Écarte les noms des marques posées (`poserLesMarques`) sur les `porteurs` d'un même plan, où l'origine de l'élément de
 *  chacun est en `origine`, à l'échelle `echelle`, sa tête en `tete` dans son repère : aucun n'en recouvre un autre ; ceux
 *  qui couvriraient la jauge ou le visage d'un voisin se replient (`serree`), le survol du porteur ou son tour les montre. */
export function ecarterLesNoms(porteurs: readonly { hote: HTMLElement; origine: Point; echelle: number; tete: Point }[]): void {
  const visages = porteurs.map(({ origine: [x, y], echelle: k, tete }) => ({
    x: x + tete[0] * k, y: y + (tete[1] + VISAGE.bas) * k, largeur: VISAGE.largeur * k, hauteur: (VISAGE.haut + VISAGE.bas) * k,
  }));
  const nommes = porteurs.flatMap((p, i) => {
    const noms = POSES.get(p.hote)?.noms;
    return noms ? [{ ...p, noms, visages: visages.filter((_, j) => j !== i) }] : [];
  });
  const montees = monteesDesNoms(nommes.map(({ noms, origine: [x, y], echelle: k, visages: autres }) => ({
    x: x + parseFloat(noms.style.left) * k, y: y + parseFloat(noms.style.top) * k, largeur: noms.offsetWidth * k, hauteur: noms.offsetHeight * k, visages: autres,
  })));
  nommes.forEach(({ noms, echelle: k }, i) => {
    noms.classList.toggle('serree', montees[i] === null);
    noms.style.marginTop = `${-(montees[i] ?? 0) / k}px`;
  });
}

/** La part d'une pile de noms que le champ montre, en deçà de laquelle elle est coupée. */
const PILE_ENTIERE = 0.98;
const GUETS = new WeakMap<HTMLElement, IntersectionObserver>();
/** Voile (`coupee`) les noms des marques posées dans `champ`, un élément qui défile, tant que son bord les coupe : une pile s'y lit
 *  entière ou pas du tout, sauf au survol de son porteur ou à son tour. Les piles déjà guettées le restent. */
export function voilerLesNomsCoupes(champ: HTMLElement): void {
  if (typeof IntersectionObserver === 'undefined') return;
  const guet = GUETS.get(champ) ?? new IntersectionObserver((vues) => {
    for (const v of vues) v.target.classList.toggle('coupee', v.intersectionRatio < PILE_ENTIERE);
  }, { root: champ, threshold: PILE_ENTIERE });
  GUETS.set(champ, guet);
  champ.querySelectorAll('.marques-d-etat').forEach((noms) => guet.observe(noms));
}
