/** Les visuels d’un tir, d’une explosion et d’une zone. */
import { AVANT_LE_TIR_MS } from './animation/tirs';
import { deLaMainAuSol } from './visuelsDesDomaines';
import {
  anneau,
  bosses,
  brisee,
  cloche,
  ENCRE,
  etoile,
  fenetre,
  gerbe,
  hasard,
  LUMIERE,
  melange,
  pinceau,
  placeDeLEclat,
  sortie,
  tache,
  nuee,
  polygone,
  bouleDeFeu,
  trace,
  brasier,
} from './peinture';
import {
  CORPS,
  contact,
  type FaiseurDeVisuel,
  foudroyer,
  type Point,
  SANG,
  TERRE,
  retomber,
  QUATRE,
  gicler,
  eclater,
} from './encre';

/** Les visuels d’un tir, d’une explosion et d’une zone. */
export const VISUELS_DE_L_IMPACT = {
  /** Le feu et la fumée d'une bouche à poudre, crachés du côté `sens`. */
  'eclair-de-bouche': (x, pied, { couleur, echelle: k, graine, sens, vers }) => {
    const y = pied - CORPS * k, axe = vers ? Math.atan2(vers[1] - y, sens * (vers[0] - x)) : 0;
    const c = Math.cos(axe), s = Math.sin(axe);
    const devant = (u: number, v: number): Point => [x + sens * (u * c - v * s) * k, y + (u * s + v * c) * k];
    const r = hasard(graine);
    /** La fumée naît large et déchiquetée devant la bouche, puis file dans l'axe du coup. */
    const portee = vers ? Math.min(1, Math.hypot(vers[0] - x, vers[1] - y) / (90 * k)) : 1;
    const fumee = Array.from({ length: 10 }, (_, i) => ({ va: 1 + 4.9 * i + 4 * r(), h: (r() - 0.5) * (6 + i), monte: 3 + 11 * r(), t: 5.4 - 0.26 * i + 2 * r(), d: 12 * i, meurt: 560 + 300 * r(), b: bosses(r, 11, 0.7) }));
    const pointes = [0, 1, 2, 3, 4].map((i) => ({ a: (i - 2) * 0.4 + (r() - 0.5) * 0.14, l: [12, 18, 34, 18, 12][i] }));
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        nuee(ctx, fumee.map((f) => { const u = fenetre(ms, f.d, 620 + f.d), avance = sortie(u), [px, py] = devant(f.va * avance * portee, f.h * avance); return { x: px, y: py - f.monte * u * u * k, rayon: f.t * k * sortie(Math.min(1, u * 7 + 0.3)) * (1 + 0.35 * u) * (1 - 0.6 * fenetre(ms, f.meurt - 300, f.meurt) ** 2), b: f.b }; }), '#a49c90', 0.92 * (1 - fenetre(ms, 480, 900) ** 1.5));
        const flash = 1 - fenetre(ms, 50, 110) ** 2;
        if (flash < 0.3) return;
        for (const [part, teinte] of [[1, couleur], [0.55, LUMIERE]] as const) {
          const pointe = (a: number, l: number) => devant(Math.cos(a) * l * part * flash, Math.sin(a) * l * part * flash);
          polygone(ctx, [devant(0, -3.4 * part), ...pointes.flatMap(({ a, l }, i) => [pointe(a, l), ...(i < 4 ? [pointe(a + 0.2, 9)] : [])]), devant(0, 3.4 * part)]);
          if (part === 1) { ctx.lineJoin = 'round'; ctx.lineWidth = 1.7 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); }
          ctx.fillStyle = teinte; ctx.fill();
        }
      },
    };
  },
  /** Les volutes qui se nouent autour du lanceur et convergent vers lui. */
  canalisation: (x, y, { couleur, echelle, graine, vers }) => {
    const k = echelle * 0.6, r = hasard(graine), coin = bosses(r, 8, 0.5), cy = y - 24 * echelle;
    const [mainX, mainY] = vers ?? [x, cy], part = vers ? AVANT_LE_TIR_MS : 590, fin = part + 160;
    const atteint = (ms: number) => fenetre(ms, part - 210, part) ** 2;
    const rubans = [0, 1, 2].map((i) => ({ a: (i / 3) * Math.PI * 2 + r() * 0.5, v: 45 + r() * 15, l: 5 + r() * 3 }));
    /** Trois rubans d'un seul tenant, effilés aux deux bouts, s'enroulent vers sa poitrine : leur moitié du fond passe derrière lui, l'autre devant. */
    const tourner = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      const u = fenetre(ms, 0, part), nait = Math.min(1, 0.35 + ms / 160);
      if (u >= 1) return;
      ctx.save(); ctx.translate((mainX - x) * atteint(ms), (mainY - cy) * atteint(ms));
      ctx.beginPath(); ctx.rect(x - 200 * k, devant ? cy : cy - 200 * k, 400 * k, 200 * k); ctx.clip();
      for (const f of rubans) {
        const tour = f.a + u * 5, au = (s: number): Point => { const t = tour - s * 2.7 * nait, d = f.v * k * (1 - u * u * 0.96) * (0.5 + 0.66 * s); return [x + Math.cos(t) * d, cy + Math.sin(t) * d * 0.46 + 18 * k * s * (1 - u)]; };
        const fil = Array.from({ length: 26 }, (_, i) => au(1 - i / 25)), l = f.l * k * (1 - 0.55 * u);
        pinceau(ctx, fil, l + 2 * k, ENCRE); pinceau(ctx, fil, l, couleur); pinceau(ctx, fil.slice(4, 24), l * 0.32, melange(couleur, LUMIERE, 0.8));
      }
      ctx.restore();
    };
    return {
      dureeMs: fin,
      derriere(ctx, ms) {
        const rayon = 52 * k * (1 - sortie(fenetre(ms, 0, part)));
        if (rayon > 5 * k) {
          ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); ctx.rotate(ms / 290);
          ctx.setLineDash([9 * k, 5 * k]); ctx.beginPath(); ctx.arc(0, 0, rayon, 0, Math.PI * 2);
          for (const [l, teinte] of [[5.4, ENCRE], [2.8, melange(couleur, LUMIERE, 0.3)]] as const) { ctx.lineWidth = l * k; ctx.strokeStyle = teinte; ctx.stroke(); }
          ctx.restore();
        }
        tourner(ctx, ms, false);
      },
      peindre(ctx, ms) {
        tourner(ctx, ms, true);
        /** Tout converge en un point, qui éclate d'un coup. */
        const u = atteint(ms), rayon = 8 * sortie(fenetre(ms, 120, part - 110)) + 8 * sortie(fenetre(ms, part - 50, part));
        if (vers && u > 0 && u < 1) {
          const fil = [0, 0.25, 0.5, 0.75, 1].map((t): Point => [x + (mainX - x) * u * t, cy + (mainY - cy) * u * t - 4 * k * cloche(t)]);
          const force = k * cloche(u);
          pinceau(ctx, fil, 8 * force, ENCRE);
          pinceau(ctx, fil, 5 * force, couleur);
          pinceau(ctx, fil, 2 * force, LUMIERE);
        }
        const px = x + (mainX - x) * u, py = cy + (mainY - cy) * u;
        etoile(ctx, px, py, rayon * k * (1 - fenetre(ms, part + 20, fin) ** 1.6), coin, couleur, Math.min(ms, part) / 200);
        contact(ctx, px, py, 22 * k, Math.atan2(mainY - cy, mainX - x), cloche(fenetre(ms, part - 45, part + 60)));
      },
    };
  },
  /** Les étincelles d'un fer qui heurte un fer : de fins traits de feu qui jaillissent du contact vers qui a frappé, retombent et refroidissent. */
  etincelles: (x, pied, { echelle: k, graine, sens }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine), coin = [1.25, 0.6, 0.9, 0.55, 1.3, 0.6, 0.85];
    const eclats = gerbe(r, 16, { v: [120, 340], t: [1.2, 2.2], ouverture: Math.PI * 0.6, axe: -Math.PI / 2 - sens * 0.8, d: [300, 480] });
    return {
      dureeMs: 480,
      peindre(ctx, ms) {
        for (const e of eclats) {
          const vie = 1 - fenetre(ms, e.d * 0.4, e.d);
          if (vie <= 0) continue;
          const pts = [0.07, 0.035, 0].map((t) => placeDeLEclat({ ...e, v: e.v * k }, x, y, Math.max(0, ms / 1000 - t), 420 * k));
          if (pts[2][1] > pied + 5 * k) continue;
          pinceau(ctx, pts, (e.t * vie + 1.2) * k, '#7a2c0a', true);
          pinceau(ctx, pts, e.t * k * vie, melange('#ffb03a', LUMIERE, 0.35 + 0.65 * vie), true);
        }
        etoile(ctx, x, y, 12.5 * k * (1 - fenetre(ms, 50, 105) ** 2), coin, '#ffc860', -0.9 * sens + (ms > 45 ? 0.6 : 0));
      },
    };
  },
  /** La poussière qu'un projectile soulève en manquant. */
  poussiere: (x, y, { echelle: k, graine }) => {
    const r = hasard(graine);
    const nuees = Array.from({ length: 11 }, (_, i) => ({ dx: (i % 2 ? 1 : -1) * (6 + 2.4 * i + 5 * r()), h: 2 + 9 * r(), t: 6.6 - 0.36 * i + 2 * r(), d: 260 * r(), b: bosses(r, 12, 0.5) }));
    const cailloux = gerbe(r, 8, { v: [150, 250], t: [1.2, 2.2], ouverture: Math.PI * 0.8, axe: -Math.PI / 2 });
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        nuee(ctx, nuees.map((n) => { const v = fenetre(ms, n.d * 0.4, 680 + n.d); return { x: x + n.dx * k * sortie(v), y: y - n.h * k * sortie(v) * (0.5 + 0.5 * v), rayon: n.t * 1.3 * k * sortie(Math.min(1, v * 3)) * (1 - v ** 3), b: n.b }; }), melange(TERRE, '#e0c898', 0.35), 0.92);
        retomber(ctx, cailloux, x, y - 2 * k, ms / 1000, y, k, melange(TERRE, ENCRE, 0.45), 1 - fenetre(ms, 700, 900));
      },
    };
  },
  /** La boule de feu, sa fumée et ses débris. */
  explosion: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k * 0.4;
    const r = hasard(graine);
    const branches = bosses(r, 9, 0.8);
    const feu = [...gerbe(r, 9, { v: [10, 27], t: [15, 23] }), ...gerbe(r, 2, { v: [0, 5], t: [18, 22] })].map((f) => ({ ...f, b: bosses(r, 11, 0.5) }));
    const debris = gerbe(r, 12, { v: [110, 230], t: [1.8, 3.6], ouverture: Math.PI * 1.3, axe: -Math.PI / 2 });
    return {
      dureeMs: 1100,
      peindre(ctx, ms) {
        const enfle = sortie(fenetre(ms, 20, 230)), eteint = fenetre(ms, 240, 560), monte = fenetre(ms, 240, 1100);
        /** Le feu se ramasse au cœur de sa fumée, qui prend sa place, gonfle, monte et se déchire en lambeaux. */
        const bouffee = (f: (typeof feu)[number], ouvre: number, taille: number) => ({ x: x + Math.cos(f.a) * f.v * k * ouvre, y: y - 12 * k + Math.sin(f.a) * f.v * k * ouvre * 0.7 - monte * (26 + f.t) * k, rayon: f.t * k * taille, b: f.b });
        if (ms > 170) nuee(ctx, feu.map((f, i) => bouffee(f, 1 + 1.3 * monte, fenetre(ms, 170, 330) * (0.95 + 0.2 * monte) * (1 - 0.6 * fenetre(ms, 420 + 28 * i, 800 + 27 * i) ** 1.4))), '#5a5148', 1 - fenetre(ms, 640, 1100) ** 1.6);
        bouleDeFeu(ctx, feu.map((f) => bouffee(f, (0.4 + 0.6 * enfle) * (1 - 0.75 * eteint), enfle * (1 - eteint))), melange(couleur, '#5a0c04', 0.4 * eteint));
        retomber(ctx, debris, x, y, ms / 1000, pied, k, melange(TERRE, ENCRE, 0.7), 1 - fenetre(ms, 900, 1100));
        etoile(ctx, x, y - 6 * k, 44 * k * (1 - fenetre(ms, 0, 150)), branches, couleur, graine);
      },
    };
  },
  /** L'éclat d'un sort : des langues de lumière qui jaillissent en se tordant, et au sol un cercle de signes qui tourne. */
  'eclat-magique': (x, y, { couleur, echelle: k, graine, vers }) => {
    const r = hasard(graine);
    const rais = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * Math.PI * 2 + (r() - 0.5) * 0.34, l: (i % 3 ? 20 : 40) + r() * 14, w: (i % 3 ? 3.4 : 6.4) + r() * 1.6, vrille: (r() - 0.5) * 0.16, d: r() * 60 }));
    const poussieres = gerbe(r, 16, { v: [40, 120], t: [0.9, 2.2] }), coeur = bosses(r, 9, 0.3);
    const runes = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, forme: [0, 1, 2].map(() => [(r() - 0.5) * 6, (r() - 0.5) * 6] as const) }));
    const rune = (a: number, rayon: number): Point => [x + Math.cos(a) * rayon * k, y + Math.sin(a) * rayon * 0.42 * k];
    return deLaMainAuSol(vers, runes.map(({ a }) => rune(a, 23)), k, couleur, {
      dureeMs: 800,
      peindre(ctx, ms) {
        const cy = y - CORPS * k, vie = 1 - fenetre(ms, 420, 800);
        /** Au sol, le cercle du sort et ses signes. */
        const cercle = sortie(fenetre(ms, 0, 260)), clair = melange(couleur, LUMIERE, 0.35), tour = ms / 900, mince = vie ** 0.7;
        if (vie > 0) anneau(ctx, x, y, (vers ? 23 + 7 * cercle : 30 * cercle) * k, 0.42, [[3.4 * k * mince, ENCRE], [1.7 * k * mince, clair]]);
        for (const { a, forme } of runes) {
          const [rx, ry] = rune(a + tour, vers ? 23 : 23 * cercle);
          trace(ctx, forme.map(([dx, dy]): Point => [rx + dx * k, ry + dy * 0.6 * k]), 1.3 * k * vie, clair);
          if (vers) tache(ctx, rx, ry, 1.3 * k * vie, coeur, clair, ENCRE, a);
        }
        if (vers) return;
        /** L'éclat : des langues de lumière qui se tordent, longues et courtes, minces au départ et à la pointe. */
        for (const [bord, teinte] of [[2.6 * k, ENCRE], [0, melange(couleur, LUMIERE, 0.2)], [-3 * k, LUMIERE]] as const) for (const e of rais) {
          const [de, a] = [sortie(fenetre(ms, 150 + e.d, 560 + e.d)), sortie(fenetre(ms, e.d * 0.5, 190 + e.d))], fin = 1 - fenetre(ms, 240 + e.d, 620 + e.d);
          if (a - de < 0.04 || fin <= 0) continue;
          const pts = Array.from({ length: 7 }, (_, i): Point => { const s = de + ((a - de) * i) / 6, t = e.a + e.vrille * s * s, d = (5 + e.l * s) * k; return [x + Math.cos(t) * d, cy + Math.sin(t) * d * 0.85]; });
          const large = Math.min(e.w * fin, e.l * (a - de) * 0.3) * k, marge = bord * Math.min(1, large / (2.4 * k));
          if (large + marge > 0.3) pinceau(ctx, pts, large + marge, teinte);
        }
        for (const p of poussieres) { const [px, py] = placeDeLEclat({ ...p, v: p.v * k }, x, cy, ms / 1000, 40 * k); tache(ctx, px, py, p.t * k * vie, p.b, melange(couleur, LUMIERE, 0.65)); }
        etoile(ctx, x, cy, 10 * k * (1 - fenetre(ms, 40, 190)), coeur, couleur, 0.2);
      },
    });
  },
  /** La lumière d'une prière : des anneaux qui montent et des rais. */
  halo: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const grains = Array.from({ length: 10 }, (_, i) => ({ dx: (i / 9 - 0.5) * 44 + (r() - 0.5) * 6, h: 34 + r() * 40, t: 2.4 + r() * 2, d: r() * 420 }));
    const filets = Array.from({ length: 6 }, (_, i) => ({ u: (i / 5 - 0.5) * 1.1, l: 0.2 + r() * 0.2, d: r() * 380, t: 1.4 + r() * 1.6 }));
    const clair = melange(couleur, LUMIERE, 0.5);
    /** Le rai tombe du ciel, puis se referme sur lui-même. */
    const ouvert = (ms: number) => 1 - fenetre(ms, 780, 1100) ** 2;
    const rai = (ctx: CanvasRenderingContext2D, ms: number, parts: readonly number[], force: number) => {
      const haut = y - 150 * k, bas = haut + 150 * k * sortie(fenetre(ms, 0, 240)), g = ctx.createLinearGradient(0, haut, 0, bas);
      for (const [t, a] of [[0, 0], [0.3, 0.35], [1, 1]]) g.addColorStop(t, melange(clair, LUMIERE, 0.3 * t, a * force));
      ctx.fillStyle = g;
      for (const part of parts) {
        const l = 27 * k * part * ouvert(ms);
        ctx.beginPath(); ctx.moveTo(x - l * 0.3, haut); ctx.lineTo(x - l, bas); ctx.ellipse(x, bas, l, l * 0.4, 0, Math.PI, 0, true); ctx.lineTo(x + l * 0.3, haut); ctx.closePath(); ctx.fill();
      }
    };
    const cercle = (ctx: CanvasRenderingContext2D, ms: number, arc: readonly [number, number]) => {
      const rayon = 27 * k * sortie(fenetre(ms, 160, 420)) * ouvert(ms);
      if (rayon > 1) anneau(ctx, x, y, rayon, 0.4, [[4.6 * k, ENCRE], [2.4 * k, melange(couleur, LUMIERE, 0.35)]], arc);
      /** Des ondes de lumière en partent. */
      for (const d of [420, 640]) { const v = fenetre(ms, d, d + 330); if (v > 0 && v < 1) anneau(ctx, x, y, (27 + 12 * sortie(v)) * k * ouvert(ms), 0.4, [[3.4 * k * (1 - v), ENCRE], [1.8 * k * (1 - v), melange(couleur, LUMIERE, 0.5)]], arc); }
    };
    return {
      dureeMs: 1100,
      derriere(ctx, ms) {
        rai(ctx, ms, [1, 0.72, 0.42], 0.42);
        for (const f of filets) {
          const v = fenetre(ms, 80 + f.d, 480 + f.d), au = (t: number): Point => [x + f.u * (8 + 17 * t) * k * ouvert(ms), y - 150 * k * (1 - t)];
          if (v > 0 && v < 1) pinceau(ctx, [0, 0.25, 0.5, 0.75, 1].map((s) => au(Math.min(1, v * 1.2 - f.l * (1 - s) * 1.2))), f.t * k * cloche(v) * 1.6, LUMIERE);
        }
        cercle(ctx, ms, [Math.PI, Math.PI * 2]);
      },
      peindre(ctx, ms) {
        rai(ctx, ms, [0.6], 0.12);
        cercle(ctx, ms, [0, Math.PI]);
        for (const g of grains) { const v = fenetre(ms, 200 + g.d, 680 + g.d); etoile(ctx, x + g.dx * k, y - (4 + g.h * v) * k, g.t * 1.18 * k * cloche(v), QUATRE, couleur, Math.PI / 2); }
      },
    };
  },
  /** Des langues de feu qui jaillissent et retombent en braises. */
  'gerbe-de-flammes': (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const langues = [-1, -0.62, -0.28, 0.02, 0.36, 0.68, 1].map((dx) => ({ dx: dx * 22 + (r() - 0.5) * 4, dy: (r() - 0.35) * 7, h: 58 - Math.abs(dx) * 30 + r() * 10, d: Math.abs(dx) * 90 + r() * 40, o: r() * 6 })), devant = [-0.8, -0.3, 0.25, 0.75].map((dx, i) => ({ dx: dx * 22, dy: 5 + (i % 2) * 2, h: 20 + r() * 8, d: 40 + r() * 60, o: r() * 6 }));
    const branches = bosses(r, 7, 0.8);
    const flammeches = Array.from({ length: 9 }, (_, i) => ({ dx: ((i * 0.618) % 1) * 2 - 1, d: 120 + i * 62, monte: 34 + r() * 24, h: 9 + r() * 6, o: r() * 6 }));
    /** Le gros du feu monte dans son dos, un rang plus bas le prend par devant jusqu'à la taille : on le voit brûler. */
    const flamber = (ctx: CanvasRenderingContext2D, ms: number, rang: typeof langues) => brasier(ctx, rang.map((l) => { const h = l.h * k * sortie(fenetre(ms, l.d, l.d + 170)) * (1 - fenetre(ms, 420, 930) ** 2) * (0.88 + 0.12 * Math.sin(ms / 38 + l.o)); return { x: x + l.dx * k, y: y + l.dy * k, h, l: Math.min(11 * k, h * 0.34), penche: (Math.sin(ms / 85 + l.o) * 5 - l.dx * 0.22) * k }; }), couleur);
    return {
      dureeMs: 950,
      derriere: (ctx, ms) => flamber(ctx, ms, langues),
      peindre(ctx, ms) {
        flamber(ctx, ms, devant);
        etoile(ctx, x, y - 10 * k, 20 * k * (1 - fenetre(ms, 0, 130)), branches, couleur, graine);
        /** Des flammèches se détachent autour de lui et montent. */
        for (const f of flammeches) { const v = fenetre(ms, f.d, f.d + 330), h = f.h * k * cloche(Math.min(1, v * 0.8 + 0.2)); if (v > 0 && v < 1 && h > 1.5) brasier(ctx, [{ x: x + (f.dx * 27 + Math.sin(ms / 70 + f.o) * 2.5) * k, y: y - (12 + f.monte * v) * k, h, l: h * 0.36, penche: Math.sin(ms / 60 + f.o) * 2 * k }], couleur); }
      },
    };
  },
  /** Un nuage de souffle qui s'étale, lavé de sa teinte. */
  nuage: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const nuees = gerbe(r, 22, { v: [4, 48], t: [10, 16] }).map((n) => ({ ...n, b: bosses(r, 12, 0.34) })), vert = melange(couleur, '#dccb22', 0.62), fonce = melange(vert, '#2c3a08', 0.75);
    const filets = Array.from({ length: 8 }, (_, i) => ({ dx: (i / 7 - 0.5) * 70 + (r() - 0.5) * 10, d: 60 + r() * 520, h: 44 + r() * 28, ph: r() * 6 }));
    const masse = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      const u = fenetre(ms, 0, 1500), ouvre = sortie(u * 1.3), perd = fenetre(ms, 900, 1500);
      nuee(ctx, nuees.filter((n) => Math.sin(n.a) > 0 === devant).map((n) => ({ x: x + Math.cos(n.a) * n.v * k * ouvre, y: y - 9 * k + (Math.sin(n.a) * n.v * (devant ? 0.2 : 0.42) * ouvre - u * (devant ? 2 : 14) + Math.sin(ms / 210 + n.a * 4) * 1.6) * k, rayon: n.t * k * (0.4 + 0.7 * sortie(u * 1.8)) * (1 - 0.2 * perd), b: n.b })), devant ? vert : melange(vert, fonce, 0.25), 0.94 * (1 - fenetre(ms, 1000, 1480) ** 1.6));
    };
    return {
      dureeMs: 1500,
      derriere: (ctx, ms) => masse(ctx, ms, false),
      peindre(ctx, ms) {
        masse(ctx, ms, true);
        /** Des vapeurs s'en détachent, montent en ondulant et s'effilent. */
        for (const f of filets) {
          const v = fenetre(ms, f.d, f.d + 900), long = 0.42 * cloche(v) + 0.06;
          if (v <= 0 || v >= 1) continue;
          const pts = Array.from({ length: 14 }, (_, i): Point => { const h = v * 0.9 + long * (i / 13); return [x + (f.dx + Math.sin(h * 7 + f.ph) * (2 + 5 * h)) * k, y - (12 + f.h * h) * k]; });
          pinceau(ctx, pts, 3.6 * k * cloche(v) ** 0.5, fonce); pinceau(ctx, pts, 1.8 * k * cloche(v) ** 0.5, melange(vert, LUMIERE, 0.3));
        }
      },
    };
  },
  /** Des ondes qui s'élargissent au sol, comme des cercles dans l'eau. */
  onde: (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const nuees = gerbe(r, 24, { v: [0, 14], t: [3, 6] }).map((n, i) => ({ ...n, a: (Math.floor(i / 4) / 6) * Math.PI * 2 + (r() - 0.5) * 0.42 }));
    /** Chaque ride est faite d'arcs qui s'amincissent, jamais d'un cercle fermé. */
    const rides = [0, 1, 2].map((i) => ({ d: i * 140, arcs: Array.from({ length: 4 }, (_, j) => ({ de: (j / 4) * Math.PI * 2 + r() * 0.6 + i, long: 1 + r() * 0.5 })) }));
    return {
      dureeMs: 1000,
      derriere(ctx, ms) {
        const front = sortie(fenetre(ms, 0, 720));
        /** Six touffes de poussière chassées vers le dehors, jamais une couronne. */
        nuee(ctx, nuees.map((n) => { const loin = 12 + (48 + n.v) * front; return { x: x + Math.cos(n.a) * loin * k, y: y + Math.sin(n.a) * loin * 0.45 * k - 5 * front * k, rayon: n.t * k * (0.5 + 0.8 * front) * (1.2 - n.v / 24), b: n.b }; }), melange(TERRE, couleur, 0.25), 1 - fenetre(ms, 260, 780));
        for (const { d, arcs } of rides) {
          const v = fenetre(ms, d, d + 640);
          if (v <= 0 || v >= 1) continue;
          const rx = (12 + 60 * sortie(v)) * k;
          for (const { de, long } of arcs) {
            const pts = Array.from({ length: 13 }, (_, i): Point => { const a = de + (long * i) / 12; return [x + Math.cos(a) * rx, y + Math.sin(a) * rx * 0.45]; });
            pinceau(ctx, pts, 5 * k * (1 - v) + 1.6 * k * Math.min(1, 3 * (1 - v)), ENCRE);
            pinceau(ctx, pts, 5 * k * (1 - v), melange(couleur, LUMIERE, 0.45));
          }
        }
      },
      peindre() {},
    };
  },
  /** Une nappe de flammes qui brûle sur une case : le sol roussi, des langues qui naissent et meurent. */
  'nappe-de-flammes': (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    /** Trois rangs en ellipse, plus petits au fond : deux derrière la figure, un devant elle. */
    const rangs = [[6, -10, 13, 24], [8, -3, 22, 34], [9, 7, 13, 29]].map(([n, dy, h, large]) => Array.from({ length: n }, (_, i) => { const u = (2 * i) / (n - 1) - 1; return { dx: u * large + (r() - 0.5) * 6, dy: dy + 3 * (1 - u * u) * Math.sign(dy) + (r() - 0.5) * 3, h: h * (0.7 + 0.6 * r()), d: Math.abs(u) * 170 + r() * 40, o: r() * 6 }; }));
    const roussi = bosses(r, 13, 0.75);
    const bruler = (ctx: CanvasRenderingContext2D, ms: number, rang: (typeof rangs)[number]) => {
      const tombe = 1 - fenetre(ms, 1050, 1480) ** 2;
      brasier(ctx, rang.map((l) => { const h = l.h * k * sortie(fenetre(ms, l.d, l.d + 240)) * tombe * (0.78 + 0.22 * Math.sin(ms / 62 + l.o)); return { x: x + l.dx * k, y: y + l.dy * k, h, l: Math.min(8.6 * k, h * 0.5), penche: Math.sin(ms / 110 + l.o) * 4 * k }; }), couleur);
    };
    return {
      dureeMs: 1500,
      derriere(ctx, ms) {
        tache(ctx, x, y, 34 * k * sortie(fenetre(ms, 0, 500)) * (1 - fenetre(ms, 1250, 1500) ** 2), roussi, melange('#2a160a', '#2a160a', 0, 0.5), '', 0, 0.42);
        bruler(ctx, ms, rangs[0]); bruler(ctx, ms, rangs[1]);
      },
      peindre: (ctx, ms) => bruler(ctx, ms, rangs[2]),
    };
  },
  /** La marque d'une touche à l'arme : l'éclair du contact, puis le sang qui gicle du côté où va le coup et retombe au sol. */
  entaille: (x, pied, { echelle: k, graine, sens, sol = pied }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const gouttes = gerbe(r, 13, { v: [70, 270], t: [0.8, 2.1], ouverture: Math.PI * 0.8, axe: sens > 0 ? -0.5 : Math.PI + 0.5 });
    const taille = Array.from({ length: 14 }, (_, i): Point => { const s = i / 13; return [x + sens * (s - 0.5) * 27 * k + sens * Math.sin(Math.PI * s) * 5 * k, y + (s - 0.5) * 29 * k - Math.sin(Math.PI * s) * 5 * k]; });
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        const seche = 1 - fenetre(ms, 560, 900), ouverte = 1 - fenetre(ms, 170, 380);
        /** L'éclair de la lame passe d'un trait fin, plus long que lui ; la plaie s'ouvre sur son torse, puis se referme. */
        if (ms < 80) { pinceau(ctx, taille, 3 * k + 1.6, ENCRE); pinceau(ctx, taille, 3 * k, LUMIERE); }
        else if (ouverte > 0) { const plaie = taille.slice(3, 11); pinceau(ctx, plaie, 4.4 * k * ouverte + 1.6 * Math.min(1, 3 * ouverte), ENCRE); pinceau(ctx, plaie, 4.4 * k * ouverte, SANG); }
        gicler(ctx, gouttes, x, y, ms / 1000, sol, k, melange(SANG, ENCRE, 0.12), seche);
      },
    };
  },
  /** L'arme qui passe sans toucher : l'air qu'elle fend, un croissant au large de la figure, par-dessus sa tête et derrière elle, et deux filets qui le suivent. */
  sillage: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const r = hasard(graine), y = pied - CORPS * k, air = melange(couleur, LUMIERE, 0.45), ombre = melange(couleur, ENCRE, 0.35), N = 30;
    const arcs = [{ rayon: 35, l: 5, d: 0 }, { rayon: 29 + 1.4 * r(), l: 1.4, d: 45 }, { rayon: 39 + 1.4 * r(), l: 1.2, d: 70 }];
    return {
      dureeMs: 420,
      derriere(ctx, ms) {
        for (const { rayon, l, d } of arcs) {
          const tete = sortie(fenetre(ms, d - 30, d + 170)), queue = fenetre(ms, d + 80, d + 330);
          if (tete - queue < 0.12) continue;
          const pts = Array.from({ length: N + 1 }, (_, j): Point => { const a = -2.95 + 3.25 * (queue + (tete - queue) * (j / N)); return [x + sens * Math.cos(a) * rayon * k, y + Math.sin(a) * rayon * 0.92 * k]; });
          const large = l * k * Math.min(1, (tete - queue) * 2.2);
          pinceau(ctx, pts, large + 2 * k, ENCRE); pinceau(ctx, pts, large, l > 2 ? ombre : air);
          if (l > 2) pinceau(ctx, pts.slice(1, -1).map(([px, py]): Point => [px + (px - x) * 0.025, py + (py - y) * 0.025]), large * 0.6, air);
        }
      },
      peindre() {},
    };
  },
  /** La touche d'un coup contondant : l'éclair du contact, l'air qui s'écarte en rond, et la poussière que le choc fait tomber
   *  du corps, à la teinte de la terre, quelle que soit celle du rendu. */
  choc: (x, pied, { echelle: k, graine, sens }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const coin = bosses(r, 7, 0.5), lignes = Array.from({ length: 7 }, (_, i) => ({ a: (sens > 0 ? 0 : Math.PI) + (i / 6 - 0.5) * 3.6 + (r() - 0.5) * 0.3, l: 7 + r() * 10, t: 1.6 + r() * 1.2, d: r() * 50 }));
    const bouffees = Array.from({ length: 8 }, (_, i) => ({ a: (sens > 0 ? 0 : Math.PI) + (r() - 0.5) * 2.6, v: 13 + 2.4 * i, t: 4.6 + r() * 3.2, monte: 3 + r() * 5, b: bosses(r, 11, 0.5) }));
    return {
      dureeMs: 620,
      derriere(ctx, ms) {
        const v = fenetre(ms, 60, 620);
        if (v > 0) nuee(ctx, bouffees.map((b) => ({ x: x + Math.cos(b.a) * (6 + b.v * sortie(v)) * k, y: y + (Math.sin(b.a) * b.v * 0.7 * sortie(v) - b.monte * v * v) * k, rayon: b.t * k * (0.5 + 0.55 * sortie(v)), b: b.b })), melange(TERRE, LUMIERE, 0.35), 1 - fenetre(v, 0.2, 0.75) ** 1.5);
      },
      peindre(ctx, ms) {
        for (const l of lignes) {
          const u = fenetre(ms, 30 + l.d, 250 + l.d), de = (11 + 26 * sortie(u)) * k, fin = de + l.l * k * (1 - u * u);
          if (u > 0 && u < 1) { const pts = [0, 0.3, 0.7, 1].map((t): Point => [x + Math.cos(l.a) * (fin + (de - fin) * t), y + Math.sin(l.a) * (fin + (de - fin) * t)]); pinceau(ctx, pts, (l.t + 1.8) * k * (1 - u * 0.7), ENCRE); pinceau(ctx, pts, l.t * 0.8 * k * (1 - u * 0.7), LUMIERE); }
        }
        const taille = (7 + 4 * sortie(fenetre(ms, 0, 40))) * (1 - fenetre(ms, 50, 165));
        etoile(ctx, x, y, taille * k, coin, '#e8b050', 0.4 * sens + ms / 900);
        contact(ctx, x, y, 19 * k, -0.3 * sens, 1 - fenetre(ms, 25, 100));
      },
    };
  },
  /** La foudre qui tombe du ciel sur la cible : deux frappes, l'éclair blanc du contact, ses crépitements. LDB 48 l.106 */
  foudre: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const bas: Point = [x, pied - CORPS * k * 0.45], coin = bosses(r, 9, 0.8);
    const frappes = [0, 1].map(() => {
      const tronc = [...brisee(r, [x + (r() - 0.5) * 70 * k, pied - 200 * k], [x + (r() - 0.5) * 8 * k, pied - 52 * k], 8, 12 * k), ...brisee(r, [x + (r() - 0.5) * 6 * k, pied - 40 * k], bas, 3, 4 * k)];
      const fourches = [3, 6].map((i) => brisee(r, tronc[i], [tronc[i][0] + (r() - 0.5) * 80 * k, tronc[i][1] + (30 + r() * 30) * k], 4, 7 * k));
      return { tronc, fourches };
    });
    const eclats = Array.from({ length: 16 }, (_, i) => { const auSol = i % 2 > 0, a = auSol ? r() * Math.PI * 2 : -Math.PI / 2 + (r() - 0.5) * 0.9, de: Point = auSol ? [x + Math.cos(a) * 8 * k, pied + Math.sin(a) * 4 * k] : [x + (r() - 0.5) * 16 * k, pied - (10 + r() * 32) * k]; return { d: 60 + i * 34, t: 2.4 - i * 0.1, pts: brisee(r, de, [de[0] + Math.cos(a) * (auSol ? 26 : 13) * k, de[1] + Math.sin(a) * (auSol ? 11 : 13) * k], 4, 4 * k) }; });
    const rond = Array.from({ length: 22 }, (_, i) => (i % 2 ? 0.74 : 1.06) + r() * 0.2), pierres = gerbe(r, 9, { v: [90, 190], t: [1.3, 2.6], ouverture: Math.PI * 0.9, axe: -Math.PI / 2 });
    return {
      dureeMs: 760,
      derriere(ctx, ms) {
        /** Chaque frappe allume l'air autour de lui. */
        for (const de of [0, 230]) if (ms >= de) for (const l of [1, 0.84, 0.68, 0.52]) tache(ctx, ...bas, 42 * l * k * (1 - fenetre(ms, de + 70, de + 200) ** 2), rond.map((b) => 0.94 + (b - 0.95) * 0.12), melange(couleur, LUMIERE, 0.4, 0.2), '', de / 100);
        tache(ctx, x, pied, 23 * k * sortie(fenetre(ms, 0, 60)) * (1 - fenetre(ms, 560, 760) ** 2), rond, '#1d1830', ENCRE, 0, 0.45);
      },
      peindre(ctx, ms) {
        /** Chaque frappe est entière dès sa première image, puis s'amincit. */
        frappes.forEach(({ tronc, fourches }, i) => {
          const reste = 1 - fenetre(ms, i * 230 + 90, i * 230 + 210) ** 2;
          if (ms < i * 230 || reste <= 0.05) return;
          foudroyer(ctx, tronc, (i ? 3.8 : 5.4) * k * reste, couleur);
          for (const f of fourches) foudroyer(ctx, f, 2.2 * k * reste, couleur);
        });
        for (const e of eclats) { const v = fenetre(ms, e.d, e.d + 130); if (v > 0 && v < 1) foudroyer(ctx, e.pts, e.t * k * (1 - v * v), couleur); }
        retomber(ctx, pierres, x, pied - 2 * k, ms / 1000, pied, k, melange(TERRE, ENCRE, 0.6), 1 - fenetre(ms, 600, 760));
        for (const [de, l] of [[0, 26], [230, 18]]) if (ms >= de) etoile(ctx, ...bas, l * k * (1 - fenetre(ms, de + 60, de + 170)), coin, couleur, de);
      },
    };
  },
  /** Une lumière blanche aveuglante : ses rais, son cœur éclatant et un anneau qui chatoie. LDB 48 l.300 */
  eblouissement: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * 1.35 * k;
    const r = hasard(graine);
    const rais = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * Math.PI * 2 + (r() - 0.5) * 0.3, v: [50, 24, 38, 20][i % 4] + r() * 12, t: [6.6, 3.4, 5, 3][i % 4] + r(), part: 220 + r() * 180 }));
    const rond = bosses(r, 14, 0.16), or = melange(couleur, '#f0b030', 0.5), restes = Array.from({ length: 5 }, (_, i) => ({ dx: (i - 2) * 6 + (r() - 0.5) * 5, dy: (r() - 0.5) * 14, d: 380 + i * 48, t: 5 + r() * 3 }));
    /** Des rais inégaux, larges du cœur et effilés au loin, qui s'amincissent quand il s'éteint ; ceux du haut passent derrière la figure. */
    const rayonner = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      for (const ra of rais) {
        const a = ra.a + ms / 2600, perd = fenetre(ms, ra.part, ra.part + 280), l = ra.v * k * sortie(fenetre(ms, -10, 110)) * (1 + 0.25 * perd), de = l * 0.92 * perd ** 1.6, large = ra.t * k * (1 - perd);
        if (Math.sin(a) > 0.1 !== devant || large < 0.3) continue;
        const pts = [1, 0.8, 0.6, 0.4, 0.2, 0].map((t): Point => [x + Math.cos(a) * (de + (l - de) * t), y + Math.sin(a) * (de + (l - de) * t)]);
        for (const [plus, teinte] of [[1.6, melange(or, ENCRE, 0.6)], [0, or], [-0.45, LUMIERE]] as const) pinceau(ctx, pts, plus < 0 ? large * (1 + plus) : large + plus * k * (1 - perd), teinte, perd < 0.05);
      }
    };
    return {
      dureeMs: 740,
      derriere: (ctx, ms) => rayonner(ctx, ms, false),
      peindre(ctx, ms) {
        rayonner(ctx, ms, true);
        /** Le cœur est toute lumière : pas de cerne. */
        const coeur = 17 * k * sortie(fenetre(ms, -20, 50)) * (1 - fenetre(ms, 140, 420) ** 2) * (1 + 0.06 * Math.sin(ms / 14));
        for (const [part, teinte] of [[1, or], [0.84, melange(or, LUMIERE, 0.6)], [0.66, '#fffdf4']] as const) tache(ctx, x, y, coeur * part, rond, teinte, '', ms / 300);
        /** Il en danse encore devant ses yeux. */
        for (const e of restes) etoile(ctx, x + e.dx * k, y - (8 + e.dy) * k, e.t * k * cloche(fenetre(ms, e.d, e.d + 170)), QUATRE, or);
      },
    };
  },
  /** Une poussière d'or lourde qui tombe comme neige, sa lueur chaude, et qui se dépose en patine. VDM 31 l.7 */
  'poussiere-d-or': (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const grains = Array.from({ length: 96 }, () => ({ dx: (r() - 0.5) * 72, d: r() * 600 - 60, t: 1 + r() * 0.9, ph: r() * 6, sol: (r() - 0.5) * 16, b: bosses(r, 5, 0.4) })), or = melange(couleur, '#d88a00', 0.4);
    const bouffees = Array.from({ length: 9 }, () => ({ dx: (r() - 0.5) * 44, dy: (r() - 0.5) * 14, t: 5 + r() * 5, b: bosses(r, 11, 0.5) }));
    /** Une poignée de poudre s'ouvre au-dessus de la figure ; ses paillettes en tombent, quelques-unes scintillent. */
    const pluie = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      const v = fenetre(ms, 0, 760);
      if (!devant && v < 1) nuee(ctx, bouffees.map((b) => ({ x: x + b.dx * k * (0.45 + 0.75 * sortie(v)), y: pied + (-78 + b.dy + 30 * v * v) * k, rayon: b.t * k * (0.5 + 0.7 * sortie(v)), b: b.b })), melange(or, LUMIERE, 0.6), 0.7 * fenetre(v, 0, 0.1) * (1 - fenetre(v, 0.15, 0.9)));
      for (const [i, g] of grains.entries()) {
        const f = fenetre(ms, g.d, g.d + 640), reste = 1 - fenetre(ms, 1060 + g.d * 0.25, 1300 + g.d * 0.3) ** 2;
        if (f <= 0 || g.sol > 0 !== devant || reste <= 0) continue;
        const px = x + (g.dx * (0.4 + 0.6 * sortie(f)) + Math.sin(ms / 190 + g.ph) * 4 * (1 - f)) * k, py = pied + (g.sol - 76 * (1 - f * f)) * k, t = g.t * k * reste * Math.min(1, f * 8);
        if (i % 20 === 0) etoile(ctx, px, py, 4 * t * (0.75 + 0.25 * Math.sin(ms / 70 + g.ph * 3)), QUATRE, or);
        else eclater(ctx, px, py, 0.95 * t, g.b, g.ph + (f < 1 ? ms / 90 : 0), i % 4 === 1 ? melange(or, LUMIERE, 0.5) : or);
      }
    };
    return {
      dureeMs: 1500,
      derriere: (ctx, ms) => pluie(ctx, ms, false),
      peindre: (ctx, ms) => pluie(ctx, ms, true),
    };
  },
  /** Une brume grise et opaque qui rampe au ras du sol. VDM 49 l.5 */
  'brume-rampante': (x, pied, { couleur, echelle: k, graine, sens }) => {
    const r = hasard(graine), ombre = melange(couleur, '#5e5680', 0.55), cerne = melange(ombre, ENCRE, 0.55), jour = melange(ombre, '#d8d2ea', 0.4);
    /** Des lambeaux bas, au dos en volutes, qui n'en font qu'un par rang : deux rangs derrière la figure, deux devant jusqu'à ses genoux.
     *  Elle gagne la case d'un bord à l'autre, puis chaque lambeau se resserre et se perd à son heure. */
    const rangs = [[-10, 10, 60], [-4, 9, 52], [2.5, 8.5, 60], [9, 7, 48]].map(([dy, h, large], j) => ({ devant: j > 1, lambeaux: Array.from({ length: 5 }, (_, i) => {
      const u = i / 2 - 1, n = 3 + Math.floor(r() * 2);
      return { u, dx: u * large + (r() - 0.5) * 8, dy: dy + (r() - 0.5) * 2, demi: (21 + r() * 9) * (1 - 0.25 * Math.abs(u)), h: h * (0.8 + r() * 0.75) * (1 - 0.35 * Math.abs(u)), meurt: 1020 + r() * 420, d: j * 40 + (u + 1) * 200, o: r() * 6, bosse: Array.from({ length: n }, () => 0.62 + r() * 0.38) };
    }) }));
    const ramper = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      for (const { lambeaux } of rangs.filter((q) => q.devant === devant)) {
        const formes = lambeaux.flatMap((f) => {
          const nait = sortie(fenetre(ms, f.d, f.d + 380)), perd = fenetre(ms, f.meurt, f.meurt + 260), demi = f.demi * nait * (1 - 0.75 * perd) * k, h = f.h * nait * (1 - perd) ** 0.7 * k;
          if (h < 1.2 * k) return [];
          const cx = x + sens * (f.dx - 20 * (1 - nait) + ms / 90) * k, cy = pied + f.dy * k, n = f.bosse.length;
          /** Son dos : une bosse après l'autre, la plus haute au milieu ; son ventre rase le sol. */
          const dos = (part: number): Point[] => Array.from({ length: n * 8 + 1 }, (_, i): Point => { const s = i / (n * 8), b = Math.min(n - 1, Math.floor(s * n)), v = s * n - b, haut = (0.28 + 0.72 * Math.sin(Math.PI * v) ** 0.6) * f.bosse[b] * (0.35 + 0.65 * cloche(s)) * (1 + 0.1 * Math.sin(ms / 230 + f.o + b * 2)); return [cx + (s * 2 - 1) * demi * part, cy - haut * h * part * (part < 1 ? 1.12 : 1)]; });
          return [{ f, cx, cy, demi, h, dos }];
        });
        const poser = (part: number) => { ctx.beginPath(); for (const { cx, cy, demi, h, dos } of formes) { const pts = dos(part), y0 = cy - (1 - part) * h * 0.5; ctx.moveTo(cx - demi * part, y0); for (const p of pts) ctx.lineTo(p[0], Math.min(p[1], y0)); ctx.quadraticCurveTo(cx + demi * 0.5 * part, y0 + h * 0.26 * part, cx, y0 + h * 0.2 * part); ctx.quadraticCurveTo(cx - demi * 0.5 * part, y0 + h * 0.26 * part, cx - demi * part, y0); } };
        ctx.lineJoin = 'round';
        poser(1); ctx.lineWidth = 2 * k; ctx.strokeStyle = cerne; ctx.stroke(); ctx.fillStyle = ombre; ctx.fill();
        poser(0.78); ctx.fillStyle = jour; ctx.fill();
        /** Une volute s'enroule dans les plus hauts. */
        for (const { f, cx, cy, h } of formes) if (h > 8.5 * k) pinceau(ctx, Array.from({ length: 12 }, (_, i): Point => { const s = i / 11, a = -2.6 + s * 4.6, l = h * (0.42 - 0.28 * s); return [cx + sens * Math.cos(a) * l * 1.5, cy - h * 0.42 + Math.sin(a + f.o * 0.05) * l]; }), 1.7 * k, melange(ombre, ENCRE, 0.35));
      }
    };
    return {
      dureeMs: 1700,
      derriere: (ctx, ms) => ramper(ctx, ms, false),
      peindre: (ctx, ms) => ramper(ctx, ms, true),
    };
  },
  /** Trois griffes d'ambre qui lacèrent la cible, l'éclair du contact et leurs filaments rouge orangé. LDB 48 l.88, VDM 67 l.9 */
  'griffes-d-ambre': (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const griffes = [-1, 0, 1].map((o) => {
      const [dx, dy] = [sens * 0.7, 0.71];
      const long = (0.85 + 0.15 * (1 - Math.abs(o)) + (r() - 0.5) * 0.12) * 54 * k;
      const a: Point = [x - dx * long * 0.5 - dy * o * 10 * k * sens, y - dy * long * 0.45 + dx * o * 10 * k * sens];
      return Array.from({ length: 10 }, (_, i): Point => [a[0] + dx * long * (i / 9) + sens * Math.sin((i / 9) * Math.PI) * 10 * k, a[1] + dy * long * (i / 9) - Math.sin((i / 9) * Math.PI) * 4 * k]);
    });
    const FIGE = 330, eclats = griffes.map((pts) => pts.slice(1, 9).map((ou) => ({ ou, va: (r() - 0.35) * 70 * sens, saute: 20 + r() * 70, t: 1.3 + r() * 1.5, b: bosses(r, 6, 0.6), a: r() * 6, sol: 2 + r() * 6 })));
    return {
      dureeMs: 860,
      peindre(ctx, ms) {
        /** L'ambre suit la griffe, se fige dans la plaie, puis craque et tombe en éclats. */
        griffes.forEach((pts, i) => {
          const de = i * 28, tete = pts.slice(0, Math.max(2, Math.ceil(pts.length * sortie(fenetre(ms, de - 40, de + 70))))), casse = FIGE + de;
          if (ms < de - 40) return;
          if (ms < casse) {
            pinceau(ctx, tete, 7.4 * k + 2.4, ENCRE); pinceau(ctx, tete, 7.4 * k, ms < de + 80 ? LUMIERE : melange(couleur, '#ffb040', 0.35));
            if (ms >= de + 80) { pinceau(ctx, tete.map(([px, py]): Point => [px - sens * 0.8 * k, py - 1.2 * k]), 2 * k, melange('#ffb040', LUMIERE, 0.6)); if (ms > casse - 90) for (const n of [3, 5, 7]) pinceau(ctx, [[pts[n][0] - 3 * k, pts[n][1] + 3 * k], [pts[n][0] + k, pts[n][1]], [pts[n][0] + 3 * k, pts[n][1] - 3.4 * k]], 1.6 * k, ENCRE); }
            return;
          }
          const t = (ms - casse) / 1000, reste = 1 - fenetre(ms, 740, 860);
          for (const e of eclats[i]) eclater(ctx, e.ou[0] + e.va * k * Math.min(t, 0.32), Math.min(pied + e.sol * k, e.ou[1] + (430 * t * t - e.saute * t) * k), e.t * k * reste, e.b, e.a + e.va * Math.min(t, 0.32) * 0.2, melange(couleur, '#ffb040', 0.35));
        });
      },
    };
  },
} satisfies Record<string, FaiseurDeVisuel>;
