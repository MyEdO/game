/** Les visuels d’un sort posé et d’une attaque de bête. */
import { VISUELS_DES_DOMAINES } from './visuelsDesDomaines';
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
  polygone,
  sortie,
  tache,
  trace,
  nuee,
  brasier,
  adoucie,
  ecuEntier,
  demiEcu,
} from './peinture';
import {
  CORPS,
  type FaiseurDeVisuel,
  IVOIRE,
  type Point,
  SANG,
  TERRE,
  VERT_MALADIF,
  retomber,
  ROND,
  gicler,
  contact,
  DUREE_DU_CRI,
  PORTEE_DU_CRI,
  TETE_BASSE,
  QUATRE,
  eclater,
} from './encre';

/** Les visuels d’un sort posé et d’une attaque de bête. */
export const VISUELS_DU_SORT_ET_DE_LA_BETE = {
  ...VISUELS_DES_DOMAINES,
  /** Des ronces vertes hérissées d'épines qui jaillissent du sol autour de la cible. LDB 48 l.743 */
  ronces: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const tiges = [0.35, 1.5, 2.7, 3.6, 4.3, 5.1, 5.8].map((a, i) => ({ ...gerbe(r, 1, { v: [17, 27], t: i < 3 ? [34, 42] : [54, 72], d: [0, 180] })[0], a, sens: Math.cos(a) > 0 ? -1 : 1, motte: Array.from({ length: 4 }, () => ({ dx: (r() - 0.5) * 13, dy: r() * 3, t: 2 + r() * 2.2, b: bosses(r, 6, 0.5) })) }));
    const mottes = gerbe(r, 8, { v: [70, 140], t: [1.8, 3.4], ouverture: Math.PI, axe: -Math.PI / 2 });
    const fonce = melange(couleur, '#0e3a08', 0.62), clair = melange(couleur, '#d8f090', 0.35), terre = melange(TERRE, ENCRE, 0.35);
    const pousser = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      for (const t of tiges) {
        if (Math.sin(t.a) > 0 !== devant) continue;
        const pousse = sortie(fenetre(ms, t.d, t.d + 280)) * (1 - fenetre(ms, 900 + t.d, 1300)), sorti = sortie(fenetre(ms, t.d, t.d + 120)) * (1 - fenetre(ms, 1200, 1400));
        const base: Point = [x + Math.cos(t.a) * t.v * k, pied + Math.sin(t.a) * t.v * k * 0.42], serre = cloche(fenetre(ms, 380, 620)) + cloche(fenetre(ms, 640, 900));
        if (pousse > 0.02) {
          /** Elle sort de terre, monte, se recourbe sur la figure et la serre par à-coups. */
          const pts = Array.from({ length: 12 }, (_, i): Point => { const s = ((11 - i) / 11) * pousse, arc = s * Math.PI * 0.82; return [base[0] + t.sens * (1 - Math.cos(arc)) * t.t * k * (0.3 + 0.12 * serre) + Math.sin(s * 11 + t.a + ms / 260) * 3 * k, base[1] - Math.sin(arc) * t.t * k * (0.74 - 0.08 * serre)]; });
          pinceau(ctx, pts, 7.2 * k, ENCRE, true);
          for (let i = 1; i < 10; i++) {
            const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay) || 1, c = i % 2 ? 1 : -1, e = (2.4 + i * 0.36) * k, [nx, ny] = [(-(by - ay) / l) * c, ((bx - ax) / l) * c], [ux, uy] = [(ax - bx) / l, (ay - by) / l];
            polygone(ctx, [[ax + ux * 2.4 * k, ay + uy * 2.4 * k], [ax + nx * e * 1.9 + ux * e, ay + ny * e * 1.9 + uy * e], [ax - ux * 2.4 * k, ay - uy * 2.4 * k]]);
            ctx.lineJoin = 'round'; ctx.lineWidth = 1.6 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = fonce; ctx.fill();
          }
          pinceau(ctx, pts, 4.6 * k, fonce, true);
          pinceau(ctx, pts.map(([px, py]): Point => [px - 0.8 * k, py - 0.6 * k]).slice(1, 11), 1.5 * k, clair);
        }
        for (const m of t.motte) tache(ctx, base[0] + m.dx * k, base[1] + m.dy * k, m.t * k * sorti, m.b, terre, ENCRE, 0, 0.75);
      }
    };
    return {
      dureeMs: 1400,
      derriere: (ctx, ms) => pousser(ctx, ms, false),
      peindre(ctx, ms) {
        pousser(ctx, ms, true);
        retomber(ctx, mottes, x, pied - 4 * k, ms / 1000, pied + 3 * k, k, terre, 1 - fenetre(ms, 1000, 1300));
      },
    };
  },
  /** Des bandes de suaire violettes qui s'enroulent autour d'elle et se resserrent. VDM 55 l.9, LDB 48 l.499 */
  suaires: (x, pied, { couleur, echelle, graine }) => {
    const k = echelle * 0.72;
    const r = hasard(graine), N = 14, QUITTE = 1060;
    const bandes = [44, 29, 14].map((haut, i) => ({ haut, d: i * 170, pente: i % 2 ? -4 : 4, w: 12.5 + r() * 2, large: 28 + 5 * r(), bord: Array.from({ length: N + 1 }, (__, j) => (j % 2 ? 0.7 : 1.05) + r() * 0.34), tours: [0, 1].map(() => (r() - 0.5) * 1.6) }));
    const drap = melange(couleur, '#a8a294', 0.62), endroit = melange(drap, LUMIERE, 0.25), envers = melange(drap, ENCRE, 0.5);
    /** Un pan de linceul le long de `pts`, large de `w`, son bord bas effrangé par `dents` ; `plis` : l'endroit, plissé. */
    const pan = (ctx: CanvasRenderingContext2D, pts: readonly Point[], w: number, dents: readonly number[], plis: boolean) => {
      if (w < 0.6 || pts.length < 2) return;
      const n = pts.length - 1, large = (i: number) => w * Math.max(0.12, 1 - Math.abs((2 * i) / n - 1) ** 5) ** 0.6;
      const en = (i: number, part: number): Point => [pts[i][0], pts[i][1] + large(i) * part];
      const rang = pts.map((_, i) => i);
      polygone(ctx, [...rang.map((i) => en(i, -0.5)), ...rang.map((i) => en(n - i, 0.5 * dents[(n - i) % dents.length]))]);
      ctx.lineJoin = 'round'; ctx.lineWidth = 2.6 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = plis ? endroit : envers; ctx.fill();
      if (!plis) return;
      pinceau(ctx, rang.map((i) => en(i, 0.24)), w * 0.32, melange(drap, ENCRE, 0.2)); pinceau(ctx, rang.slice(Math.ceil(n * 0.15), Math.ceil(n * 0.72) + 1).map((i) => en(i, -0.08 + 0.2 * (i / n))), w * 0.1, melange(drap, ENCRE, 0.6));
      /** Des trous de mites. */
      if (n > 8) for (const [i, part] of [[4, -0.12], [9, 0.1]]) tache(ctx, ...en(i, part), w * 0.1, ROND, melange(drap, ENCRE, 0.8), '', 0, 0.7);
    };
    /** Le demi-tour d'une bande, devant ou derrière la figure, qu'elle serre de plus en plus près. */
    const tour = (b: (typeof bandes)[number], ms: number, devant: boolean): Point[] => {
      const file = sortie(fenetre(ms, b.d + (devant ? 0 : 200), b.d + (devant ? 260 : 460))), serre = b.large - 12 * sortie(fenetre(ms, b.d + 120, b.d + 560)) - 3.4 * (cloche(fenetre(ms, 720, 880)) + cloche(fenetre(ms, 900, 1060))), libre = 1 - sortie(fenetre(ms, b.d, b.d + 420));
      return Array.from({ length: N + 1 }, (_, i): Point => { const c = Math.cos((i / N) * file * Math.PI) * (devant ? 1 : -1); return [x + c * serre * k, pied - (b.haut + c * b.pente + (devant ? -5 : 5) * Math.sqrt(1 - c * c) + Math.sin(ms / (libre > 0 ? 55 : 140) + i * 0.6) * (0.7 + 9 * libre * (i / N))) * k]; });
    };
    return {
      dureeMs: 1700,
      derriere(ctx, ms) {
        for (const b of bandes) if (ms > b.d + 200) { const lache = fenetre(ms, QUITTE + b.d * 0.4, QUITTE + 380 + b.d * 0.4) ** 2; pan(ctx, tour(b, ms, false).map(([px, py]): Point => [px, py + lache * (pied - py)]), b.w * k * (1 - lache), b.bord, false); }
      },
      peindre(ctx, ms) {
        for (const b of bandes) {
          const pts = tour(b, ms, true), quitte = QUITTE + b.d * 0.4;
          if (ms < b.d + 20) continue;
          if (ms < quitte) {
            /** Son bout libre flotte sur le côté. */
            const [bx, by] = pts[N], long = 15 * sortie(fenetre(ms, b.d + 240, b.d + 480));
            if (long > 2) pan(ctx, Array.from({ length: 7 }, (_, i): Point => { const s = i / 6; return [bx - s * long * k + 2 * k, by + (s * s * 9 + Math.sin(ms / 110 + s * 4) * 3 * s) * k]; }), b.w * 0.62 * k, b.bord, false);
            pan(ctx, pts, b.w * k, b.bord, true);
            continue;
          }
          /** Il cède : il se déchire en deux lambeaux, qui se déroulent, tombent en planant et se couchent au sol. */
          b.tours.forEach((vire, j) => {
            const part = pts.slice(j * 7, j * 7 + 8), [cx, cy] = part[4], t = fenetre(ms, quitte + j * 45, quitte + j * 45 + 380), a = vire * sortie(t), reste = 1 - fenetre(ms, 1540, 1700) ** 2, plat = 1 - 0.36 * t * t;
            const [px, py] = [cx + ((j - 0.5) * -26 * sortie(t) + Math.sin(t * 6 + j) * 4 * (1 - t)) * k, cy + (pied + ((j - 0.5) * 5 + 2) * k - cy) * t * t];
            pan(ctx, part.map(([qx, qy], i): Point => [px + (Math.cos(a) * (qx - cx) - Math.sin(a) * (qy - cy)) * reste * (1 + 0.25 * t), py + ((Math.sin(a) * (qx - cx) + Math.cos(a) * (qy - cy)) * plat + Math.sin(i * 1.1 + ms / 80) * 4 * k * (1 - 0.6 * t)) * reste]), b.w * k * plat * reste, b.bord.slice(j * 7), true);
          });
        }
      },
    };
  },
  /** Une fange sombre et stagnante qui sourd du sol, et ses bulles. LDB 45 l.97 */
  bourbier: (x, pied, { couleur, echelle, graine }) => {
    const k = echelle * 0.74;
    const r = hasard(graine);
    const flaque = bosses(r, 13, 0.34), fange = melange(couleur, '#5a4048', 0.42), creux = melange(couleur, '#0c060e', 0.72);
    const bulles = Array.from({ length: 7 }, () => ({ dx: (r() - 0.5) * 48, dy: 2 + r() * 9, t: 3.4 + r() * 3.4, d: 120 + r() * 950, gouttes: gerbe(r, 4, { v: [40, 80], t: [0.8, 1.5], ouverture: Math.PI * 0.9, axe: -Math.PI / 2 }) }));
    const coulures = Array.from({ length: 6 }, (_, i) => ({ u: (i / 5 - 0.5) * 1.1 + (r() - 0.5) * 0.1, l: 5 + r() * 7, d: 360 + r() * 420 }));
    const etale = (ms: number) => sortie(fenetre(ms, 0, 420)) * (1 - fenetre(ms, 1300, 1560) ** 2), restes = Array.from({ length: 6 }, (_, i) => ({ dx: (i - 2.5) * 11 + (r() - 0.5) * 6, dy: (r() - 0.5) * 14, t: 3 + r() * 4, b: bosses(r, 9, 0.4), d: 1440 + r() * 60 }));
    /** La hauteur de la fange à la part `u` de son bord, de -1 à 1 : elle monte sur les pieds, houle, puis redescend. */
    const monte = (u: number, ms: number) => 10 * sortie(fenetre(ms, 240, 820)) * (1 - fenetre(ms, 1120, 1420) ** 2) * Math.max(0, 1 - Math.abs(u) ** 2.4) * (0.84 + 0.2 * Math.sin(u * 5.4 + ms / 230) + 0.07 * Math.sin(u * 11 - ms / 150));
    return {
      dureeMs: 1600,
      derriere(ctx, ms) {
        const e = etale(ms);
        /** Il en reste des flaques, qui sèchent. */
        if (ms > 1360) for (const f of restes) tache(ctx, x + f.dx * k, pied + f.dy * k, f.t * k * (1 - fenetre(ms, f.d, 1600) ** 2), f.b, fange, ENCRE, 0, 0.45);
        tache(ctx, x, pied, 38 * k * e, flaque, creux, ENCRE, 0, 0.45);
        tache(ctx, x, pied - k, 32 * k * e, flaque, fange, '', 0.4, 0.42);
        anneau(ctx, x, pied, 25 * k * e * (0.85 + 0.15 * Math.sin(ms / 160)), 0.42, [[1.4 * k, melange(fange, VERT_MALADIF, 0.4)]]);
      },
      peindre(ctx, ms) {
        const e = etale(ms), M = 28, l = 33 * k * e;
        if (e < 0.05) return;
        const dessus = Array.from({ length: M + 1 }, (_, i): Point => { const u = (i / M) * 2 - 1; return [x + u * l, pied - monte(u, ms) * k]; }), dessous = dessus.map((_, i): Point => { const u = 1 - (i / M) * 2; return [x + u * l, pied + Math.sqrt(1 - u * u) * (12 + 2.6 * Math.sin(u * 8 + 1) + 1.4 * Math.sin(u * 15 + ms / 300)) * k * e]; });
        polygone(ctx, [...dessus, ...dessous]); ctx.lineJoin = 'round'; ctx.lineWidth = 2.8 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = fange; ctx.fill();
        /** Des rides rondes s'y élargissent. */
        for (const [dx, dy, d] of [[-11, 6, 0], [13, 5, 340], [1, 9, 620]]) { const v = ((ms + d) % 900) / 900; anneau(ctx, x + dx * k * e, pied + dy * k * e, 8 * k * v * e, 0.36, [[1.5 * k * (1 - v), melange(fange, LUMIERE, 0.35)]]); }
        pinceau(ctx, dessus.slice(3, M - 2).map(([px, py]): Point => [px, py + 2.4 * k]), 2.4 * k, melange(fange, LUMIERE, 0.4));
        for (const c of coulures) {
          const long = c.l * sortie(fenetre(ms, c.d, c.d + 520)) * (1 - fenetre(ms, 1120, 1360)), h = monte(c.u, ms);
          if (long < 0.6 || h < 4) continue;
          const [px, py] = [x + c.u * l, pied - (h - 3) * k];
          pinceau(ctx, [0, 0.34, 0.67, 1].map((s): Point => [px + Math.sin(s * 3 + c.u) * k, py + s * long * k]), 3.6 * k, creux, true);
        }
        /** Trois bras de fange sortent autour d'elle, se referment sur ses jambes et retombent. */
        for (const [dx, d, haut, enroule] of [[-25, 300, 72, 4.3], [24, 390, 60, 4.5], [-4, 500, 30, 3.4]]) {
          const long = haut * sortie(fenetre(ms, d, d + 420)) * (1 - fenetre(ms, 1080, 1380) ** 2), S = 14;
          if (long < 3) continue;
          const pts: Point[] = [[x + dx * k, pied + 5 * k]];
          for (let i = 1; i <= S; i++) { const s = i / S, a = -Math.PI / 2 - Math.sign(dx) * (enroule * s ** 2.6 - 0.12 + 0.16 * Math.sin(ms / 150 + dx + s * 3)); pts.push([pts[i - 1][0] + (Math.cos(a) * long * k) / S, pts[i - 1][1] + (Math.sin(a) * long * k) / S]); }
          pts.reverse(); pinceau(ctx, pts, 12.4 * k, ENCRE, true); pinceau(ctx, pts, 8.8 * k, melange(fange, LUMIERE, 0.12), true); pinceau(ctx, pts.slice(3, S).map(([px, py]): Point => [px - 1.4 * k, py - 0.6 * k]), 1.8 * k, melange(fange, LUMIERE, 0.5));
        }
        for (const b of bulles) {
          const v = fenetre(ms, b.d, b.d + 360), [bx, by] = [x + b.dx * k * e, pied + b.dy * k * e], t = b.t * k * sortie(Math.min(1, v * 1.5)) * e;
          if (v > 0 && v < 1) { tache(ctx, bx, by - t * 0.3, t, ROND, melange(fange, LUMIERE, 0.3), ENCRE, 0, 0.92); pinceau(ctx, [2.4, 2.9, 3.5, 4].map((a): Point => [bx + Math.cos(a) * t * 0.62, by - t * 0.3 + Math.sin(a) * t * 0.62]), t * 0.3, melange(fange, LUMIERE, 0.6)); }
          else if (v >= 1) gicler(ctx, b.gouttes, bx, by - 2 * k, (ms - b.d - 360) / 1000, by, k, fange, 1 - fenetre(ms, b.d + 620, b.d + 720));
        }
      },
    };
  },
  /** Le sol qui s'ouvre en une gueule de crocs et se referme sur la cible, et la gerbe rouge. ADE II 13 l.89 */
  'crocs-du-sol': (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const n = 12, CLAQUE = 380, gueule = '#1a0606', chair = melange(couleur, '#3a0606', 0.35);
    const crocs = Array.from({ length: n }, (_, i) => ({ a: ((i + 0.5) / n) * Math.PI * 2 + (r() - 0.5) * 0.12, h: 23 + r() * 9, l: 6.4 + r() * 1.6 })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    const gouttes = gerbe(r, 14, { v: [130, 300], t: [1, 2.2], ouverture: Math.PI * 1.1, axe: -Math.PI / 2 });
    /** La gueule s'ouvre, mord, rentre ses dents, puis se referme. */
    const ouvre = (ms: number) => 36 * k * sortie(fenetre(ms, 0, 130)) * (1 - fenetre(ms, 800, 1000) ** 2);
    const rang = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      const rx = ouvre(ms), sort = sortie(fenetre(ms, 60, 300)) * (1 - fenetre(ms, 600, 800) ** 2), ferme = sortie(fenetre(ms, CLAQUE - 70, CLAQUE)) * (1 - 0.6 * fenetre(ms, 520, 760)), arc = devant ? [-0.16, Math.PI + 0.16] as const : [Math.PI, Math.PI * 2] as const;
      const levre = () => anneau(ctx, x, pied, rx, 0.42, [[9 * k, ENCRE], [5.6 * k, chair], [1.6 * k, melange(chair, LUMIERE, 0.35)]], arc);
      if (rx < 2) return;
      if (!devant) levre();
      for (const c of crocs) {
        if (sort <= 0.03 || Math.sin(c.a) > 0 !== devant) continue;
        const [bx, by] = [x + Math.cos(c.a) * rx * 0.94, pied + Math.sin(c.a) * rx * (devant ? 0.37 : 0.4)], h = c.h * k * sort, dedans = -Math.cos(c.a) * (h * 0.22 * (ferme - 1) + rx * 1.02 * ferme * sort), l = c.l * k * (0.55 + 0.45 * Math.abs(Math.sin(c.a)));
        const [tx, ty] = [bx + dedans, by - h * (1 - 0.12 * ferme) - Math.sin(c.a) * 9 * k * ferme], [mx, my] = [bx + dedans * 0.25, by - h * 0.55];
        ctx.beginPath(); ctx.moveTo(bx - l, by); ctx.quadraticCurveTo(mx - l * 0.85, my, tx, ty); ctx.quadraticCurveTo(mx + l * 0.85, my, bx + l, by); ctx.closePath();
        ctx.lineJoin = 'round'; ctx.lineWidth = 2.6 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = devant ? IVOIRE : melange(IVOIRE, ENCRE, 0.22); ctx.fill();
        pinceau(ctx, [[tx, ty + 3 * k], [mx + l * 0.36, my], [bx + l * 0.5, by]], 2.6 * k, melange(IVOIRE, '#7a5a34', 0.55), true);
      }
      if (devant) levre();
    };
    return {
      dureeMs: 1000, frappeMs: CLAQUE,
      derriere(ctx, ms) {
        if (ouvre(ms) < 2) return;
        tache(ctx, x, pied, ouvre(ms), ROND, gueule, '', 0, 0.42);
        rang(ctx, ms, false);
      },
      peindre(ctx, ms) {
        rang(ctx, ms, true);
        contact(ctx, x, pied - 22 * k, 24 * k, 0, 1 - fenetre(ms, CLAQUE + 20, CLAQUE + 110) - (ms < CLAQUE ? 1 : 0));
        gicler(ctx, gouttes, x, pied - 22 * k, (ms - CLAQUE) / 1000, pied + 6 * k, k, melange(couleur, SANG, 0.4), 1 - fenetre(ms, 860, 1000));
      },
    };
  },
  /** Une brève déchirure verticale dans le réel, noire au-dedans, aux bords d'une lueur violente, qui se referme. LDB 50 l.43 */
  dechirure: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - 42 * k;
    const r = hasard(graine), n = 16;
    const bords = [0, 1].map(() => Array.from({ length: n + 1 }, () => 0.72 + r() * 0.56)), axe = Array.from({ length: n + 1 }, (_, i) => (i / n - 0.5) * 9 + (r() - 0.5) * 3.4);
    const eclatFinal = bosses(r, 7, 0.8);
    /** Une fente effilée des deux bouts, large de `w` en son milieu, haute de deux fois `h`. */
    const fente = (w: number, h: number, ms: number) => { const cote = (c: 0 | 1) => axe.map((dx, i): Point => { const s = i / n; return [x + dx * k + (c ? 1 : -1) * w * Math.sin(Math.PI * s) ** 1.3 * (bords[c][i] + 0.16 * Math.sin(Math.floor(ms / 70) * 2.3 + i * 1.9 + c)), y - h + 2 * h * s]; }); return [...cote(0), ...cote(1).reverse()]; };
    /** Ce qu'elle aspire : des éclats du monde filent vers elle et s'y perdent. */
    const aspires = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * Math.PI * 2 + (r() - 0.5) * 0.4, v: 44 + r() * 26, t: 1.4 + r() * 1.4, d: 150 + r() * 400 }));
    return {
      dureeMs: 900,
      derriere(ctx, ms) {
        const h = 50 * k * sortie(fenetre(ms, -40, 110)) * (1 - 0.35 * fenetre(ms, 560, 780)), ouvre = (0.12 + 0.88 * sortie(fenetre(ms, 110, 290))) * (1 - fenetre(ms, 540, 780) ** 2), w = 25 * k * ouvre * (1 + 0.07 * Math.sin(ms / 34));
        if (w > 0.6) {
          for (const [plus, teinte] of [[5.4, ENCRE], [3.4, melange(couleur, LUMIERE, 0.75)], [1.6, couleur], [0, '#0a0010']] as const) { polygone(ctx, fente(w + plus * k * (0.35 + 0.65 * ouvre), h + plus * 0.7 * k, ms)); ctx.fillStyle = teinte; ctx.fill(); }
          /** Des filaments en travers, de biais, qui se tendent et cèdent. */
          for (const [s, pente, d] of [[0.34, 9, 270], [0.55, -12, 350], [0.68, 7, 310]]) if (ms > 140 && ms < d + 120) { const l = w * Math.sin(Math.PI * s) ** 1.3 * 0.9, cx = x + axe[Math.round(s * n)] * k, cy = y - h + 2 * h * s; pinceau(ctx, [-1, -0.4, 0.3, 1].map((t): Point => [cx + t * l, cy + (t * pente + (1 - t * t) * 6) * k]), 2 * k * (1 - fenetre(ms, d, d + 120)), melange(couleur, LUMIERE, 0.5)); }
        }
        for (const e of aspires) { const v = fenetre(ms, e.d, e.d + 260) ** 1.6; if (v > 0 && v < 1) { const d = e.v * k * (1 - v); const [c, s] = [Math.cos(e.a), Math.sin(e.a)], pointe = (plus: number): Point[] => [[d - (3 + plus) * k, 0], [d + 7 * k, e.t * k * 1.5 + plus * k], [d + (13 + plus) * k, 0.6 * k], [d + 8 * k, -e.t * k * 1.5 - plus * k]].map(([l, t]): Point => [x + c * l - s * t, y + (s * l + c * t) * 1.15]); for (const [plus, teinte] of [[1.3, ENCRE], [0, melange(couleur, LUMIERE, 0.25)]] as const) { polygone(ctx, pointe(plus)); ctx.fillStyle = teinte; ctx.fill(); } } }
      },
      peindre(ctx, ms) {
        /** Les bords se touchent : un trait de lumière, qui se referme sur son milieu. */
        const trait = fenetre(ms, 690, 750) * (1 - fenetre(ms, 780, 900) ** 2);
        for (const [l, teinte] of [[6.4, ENCRE], [3.8, melange(couleur, LUMIERE, 0.5)], [1.8, LUMIERE]] as const) pinceau(ctx, [-1, -0.5, 0, 0.5, 1].map((t): Point => [x + axe[Math.round((t + 1) * n / 2)] * 0.4 * k, y + 36 * t * k * trait]), l * k * Math.min(1, trait * 2), teinte);
        etoile(ctx, x, y, 12 * k * cloche(fenetre(ms, 690, 830)), eclatFinal, couleur, 0.3);
      },
    };
  },
  /** La fureur qui prend une figure : une aura de sang jaillit de ses flancs et de ses épaules, sans toucher terre, et s'enfle à
   *  chacun de ses deux cris. */
  fureur: (x, pied, { couleur, echelle, graine }) => {
    const k = echelle * 0.72, sang = melange(couleur, SANG, 0.45);
    const r = hasard(graine);
    /** Une aura d'un seul tenant : des pointes autour de son corps, tirées vers le haut. */
    const pointes = Array.from({ length: 36 }, (_, i) => ({ a: ((i + (r() - 0.5) * 0.7) / 36) * Math.PI * 2, l: i % 2 ? 0.05 * r() : 0.25 + r() ** 1.4, o: r() * 6 }));
    const gouttes = gerbe(r, 12, { v: [50, 120], t: [1, 2], ouverture: 2.4, axe: -Math.PI / 2, d: [60, 440] });
    return {
      dureeMs: 960,
      derriere(ctx, ms) {
        const cri = Math.max(cloche(fenetre(ms, 60, 420)), cloche(fenetre(ms, 430, 860)));
        const sort = sortie(fenetre(ms, 0, 130)) * (1 - fenetre(ms, 810, 930) ** 2);
        for (const [plus, large, teinte] of [[2, 1, ENCRE], [0, 1, sang], [0, 0.4, melange(couleur, '#ff5a30', 0.6)]] as const) if (sort > 0.02) {
          polygone(ctx, pointes.map(({ a, l, o }): Point => {
            const haut = Math.max(0, -Math.sin(a)), jet = l * (7 + 17 * haut) * (0.35 + 0.65 * cri + 0.12 * Math.sin(ms / 28 + o)) * large, tour = 0.5 + 0.5 * sort;
            return [x + (Math.cos(a) * (9 + 6 * large + jet + 5 * large * cri) * tour + Math.sin(ms / 50 + o) * l * large) * k, pied + (-37 + Math.sin(a) * (24 + 7 * large + jet + 4 * large * cri) * tour - jet * 0.5) * k];
          }));
          ctx.lineJoin = 'round'; if (plus) { ctx.lineWidth = 2 * plus * k; ctx.strokeStyle = teinte; ctx.stroke(); } ctx.fillStyle = teinte; ctx.fill();
        }
        for (const g of gouttes) {
          if (ms < g.d) continue;
          const [px, py] = placeDeLEclat({ ...g, v: g.v * k }, x + Math.cos(g.a) * 26 * k, pied - 62 * k, (ms - g.d) / 1000, -50 * k), reste = 1 - fenetre(ms, g.d + 160, g.d + 520);
          tache(ctx, px, py, g.t * k * reste, g.b, melange(couleur, '#ff5a30', 0.4), ENCRE);
        }
      },
      peindre() {},
    };
  },
  /** Le cri de qui fait peur : ses ondes partent de sa bouche, s'élargissent, et vont jusqu'à ceux qu'il effraie (`vers`). */
  effroi: (x, pied, { couleur, echelle: k, graine, sens, vers = [x + sens * 120 * k, pied] }) => {
    const N = 24;
    const bouche: Point = [x + sens * 7 * k, pied - 33 * k], cible: Point = [vers[0], vers[1] - 24 * k], loin = Math.hypot(cible[0] - bouche[0], cible[1] - bouche[1]), cap = Math.atan2(cible[1] - bouche[1], cible[0] - bouche[0]), voix = melange(couleur, '#8f5fd8', 0.6);
    const au = (a: number, l: number): Point => [bouche[0] + Math.cos(cap + a) * l, bouche[1] + Math.sin(cap + a) * l * 0.85];
    const tirer = (ctx: CanvasRenderingContext2D, pts: readonly Point[], large: number, trait = trace) => { trait(ctx, pts, large + 1.7 * k * Math.min(1, large / (2 * k)), ENCRE); trait(ctx, pts, large, voix); };
    return {
      dureeMs: DUREE_DU_CRI,
      derriere(ctx, ms) {
        for (const i of [0, 1, 2, 3]) {
          /** Elle s'élargit autour de sa bouche, vibre, passe sur qui elle effraie et s'amincit derrière lui, suivie de son écho. */
          const u = fenetre(ms, i * 90, i * 90 + 740), rayon = PORTEE_DU_CRI * u * loin + 9 * k + Math.sin(ms / 13 + graine) * 0.9 * k, gros = 0.7 * Math.min(1, u * 5 + 0.3) * (1 - u ** 3) ** 0.7 * k;
          if (u <= 0 || u >= 1) continue;
          for (const [recul, l, demi] of [[6, 1.1, 0.3], [0, 2.6, 0.46]]) if (l * gros >= 0.4 && rayon > recul * k) tirer(ctx, Array.from({ length: N + 1 }, (_, j) => au(((2 * j) / N - 1) * (demi - 0.12 * u), rayon - recul * k)), l * gros);
        }
        /** Il jaillit de sa gueule. */
        for (const a of [-0.75, -0.4, 0, 0.4, 0.75]) { const u = fenetre(ms, 0, 260); if (u < 1) tirer(ctx, [0, 0.33, 0.66, 1].map((s) => au(a, (2 + 16 * u + s * 15 * (1 - u)) * k)), 3 * k * (1 - u), pinceau); }
      },
      peindre() {},
    };
  },
  /** Quatre griffures parallèles qui lacèrent la cible en diagonale, et leur sang, qui part avec le coup. */
  griffures: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k, r = hasard(graine), penche = 0.75 + r() * 0.2, [dx, dy] = [sens * Math.cos(penche), Math.sin(penche)];
    /** Quatre entailles fines, d'un seul coup de patte, qui ne sortent pas du corps. */
    const traits = [-1.5, -0.5, 0.5, 1.5].map((o) => {
      const long = (18 - Math.abs(o) * 4 + r() * 3) * k, [ox, oy] = [x + sens * k + o * 4.2 * k * dy * sens - dx * long * 0.5, y - o * 4.2 * k * dx * sens - dy * long * 0.5];
      return Array.from({ length: 12 }, (_, i): Point => { const s = i / 11, creux = Math.sin(s * Math.PI) * 2.6 * k * sens; return [ox + dx * long * s - dy * creux, oy + dy * long * s + dx * creux]; });
    });
    /** Du bout de chaque entaille partent une ou deux gouttes, chacune à son heure. */
    const gouttes = traits.map((_, i) => gerbe(r, 1 + (i % 2), { v: [50, 150], t: [1, 1.9], ouverture: 0.8, axe: Math.atan2(dy * 0.35, dx) - sens * 0.2 })), departs = traits.map((_, i) => 60 + ((i * 2) % 3) * 45 + r() * 25);
    return {
      dureeMs: 640,
      peindre(ctx, ms) {
        traits.forEach((pts, i) => {
          const t = ms - 12 * i, ferme = 1 - fenetre(t, 125, 305);
          if (t < 0 || ferme <= 0) return;
          const p = pts.slice(0, Math.max(3, Math.ceil(12 * sortie(fenetre(t, -16, 85)))));
          const l = (i === 1 || i === 2 ? 2 : 1.45) * k * ferme;
          pinceau(ctx, p, l + 1.1 * k * ferme, ENCRE);
          pinceau(ctx, p, l, melange(SANG, couleur, 0.35));
          pinceau(ctx, p.slice(-6), 1.15 * k * (1 - fenetre(t, 45, 98)), LUMIERE);
        });
        gouttes.forEach((g, i) => gicler(ctx, g, ...traits[i][11], (ms - departs[i]) / 1000, pied, k, melange(SANG, ENCRE, 0.12), 1 - fenetre(ms, 420, 640)));
      },
    };
  },
  /** Deux arcs de crocs, la mâchoire du haut et celle du bas, qui se referment sur la cible, puis s'écartent en
   *  laissant le sang. */
  machoires: (x, pied, { couleur, echelle, graine }) => {
    const y = pied - CORPS * echelle, k = echelle * 0.86;
    const r = hasard(graine);
    const N = 7, HAUT = [1, -1] as const, CLAQUE = 210, PART = 540;
    /** Les crocs, inégaux et de travers, ceux du bas entre ceux du haut. */
    const dents = HAUT.map((_, j) => Array.from({ length: N - j }, (__, i) => ({ u: (i + 0.5 + 0.5 * j) / N, h: (i === 1 || i === N - 2 - j ? 22 : 9 + r() * 8), l: 3.2 + r() * 1.8, biais: (r() - 0.5) * 5 }))), crete = HAUT.map(() => Array.from({ length: 21 }, (_, i) => 1 + (i % 4 === 2 ? 0.16 : 0) + (r() - 0.5) * 0.12));
    const gouttes = gerbe(r, 13, { v: [110, 230], t: [1, 2.1], ouverture: Math.PI * 1.2, axe: -Math.PI / 2 }), os = melange(couleur, '#3a2a22', 0.74), gencive = melange(couleur, '#2a0606', 0.5);
    return {
      dureeMs: 760, frappeMs: CLAQUE,
      peindre(ctx, ms) {
        /** Elles s'ouvrent grand, claquent, secouent leur proie, puis se rouvrent et s'effacent en s'amincissant. */
        const lache = fenetre(ms, 330, PART), ecart = (24 + 12 * sortie(fenetre(ms, 0, 120))) * (1 - fenetre(ms, 130, CLAQUE) ** 2) + 34 * lache ** 1.2, secoue = Math.sin(ms / 17) * 3 * cloche(fenetre(ms, CLAQUE, 330)), taille = sortie(fenetre(ms, -40, 90)), mince = 1 - fenetre(ms, 490, PART) ** 1.5;
        if (taille > 0.05 && mince > 0.06) HAUT.forEach((vers, j) => {
          ctx.save(); ctx.lineJoin = 'round'; ctx.translate(x + secoue * k, y - vers * ecart * k); ctx.rotate(secoue * 0.02 + vers * 0.05); ctx.scale(taille * (0.8 + 0.2 * mince), taille * (0.4 + 0.6 * taille) * mince);
          const au = (a: number, rx: number, ry: number): Point => [Math.cos(a) * rx * k, -vers * (3 + Math.sin(a) * ry) * k], racine = (u: number): Point => au(Math.acos(1 - 2 * u), 27, 10);
          for (const { u, h, l, biais } of dents[j]) {
            const [bx, by] = racine(0.06 + 0.88 * u), w = l * k, bout: Point = [bx + ((0.5 - u) * 6 + biais) * k, by + vers * h * k];
            ctx.beginPath(); ctx.moveTo(bx - w, by - vers * 3 * k); ctx.quadraticCurveTo(bx - w * 0.7, by + vers * h * 0.55 * k, ...bout); ctx.quadraticCurveTo(bx + w * 0.7, by + vers * h * 0.55 * k, bx + w, by - vers * 3 * k); ctx.closePath();
            ctx.lineWidth = 2.4 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = IVOIRE; ctx.fill();
            pinceau(ctx, [bout, [bx + w * 0.4, by + vers * h * 0.4 * k], [bx + w * 0.5, by]], w * 0.8, melange(IVOIRE, '#7a5a34', 0.55), true);
          }
          /** Une mâchoire d'os et de cuir, crêtée, effilée jusqu'à ses coins ; dessous, la gencive. */
          const tour = (rx: number, ry: number, bosse: boolean) => Array.from({ length: 21 }, (_, i) => au((i / 20) * Math.PI, rx * (bosse && i > 1 && i < 19 ? 0.5 + 0.5 * crete[j][i] : 1), ry * (bosse ? crete[j][i] : 1)));
          for (const [ry, dedans, teinte] of [[22, 9, os], [13.5, 8, gencive]] as const) { polygone(ctx, [...tour(35, ry, ry > 20), ...tour(33, dedans, false).reverse()]); ctx.lineWidth = 2.6 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = teinte; ctx.fill(); }
          for (const i of [5, 8, 12, 15]) { const a = (i / 20) * Math.PI; pinceau(ctx, [au(a, 33, 20), au(a + 0.05, 33, 17), au(a, 33, 14.5)], 1.9 * k, melange(os, ENCRE, 0.6)); }
          pinceau(ctx, tour(33, 19.5, true).slice(4, 11), 2 * k, melange(os, LUMIERE, 0.35));
          ctx.restore();
        });
        contact(ctx, x, y, 17 * k, 0, 1 - fenetre(ms, CLAQUE, CLAQUE + 80) - (ms < CLAQUE ? 1 : 0));
        gicler(ctx, gouttes, x, y, (ms - CLAQUE) / 1000, pied, k, melange(SANG, couleur, 0.15), 1 - fenetre(ms, 620, 750));
      },
    };
  },
  /** Le large arc d'une queue qui balaie la cible à hauteur de hanche, sa traîne d'écailles et la terre qu'elle soulève. */
  balayage: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const r = hasard(graine), N = 26, TOUCHE = 150, cuir = melange(couleur, '#4a6a1c', 0.35), ventre = melange(couleur, '#f0e2a8', 0.6), coin = bosses(r, 8, 0.8);
    const nuees = gerbe(r, 11, { v: [30, 95], t: [4, 8], ouverture: Math.PI * 0.8, axe: -Math.PI / 2 + sens * 0.7 }).map((n) => ({ ...n, b: bosses(r, 11, 0.6) }));
    const pierres = gerbe(r, 8, { v: [90, 190], t: [1.2, 2.4], ouverture: Math.PI * 0.6, axe: -Math.PI / 2 + sens * 0.8 });
    /** La queue tient à qui frappe : elle tourne à ras de terre autour de sa racine, fauche la figure aux chevilles
     *  et finit devant elle, avant de se retirer. */
    const tourne = (ms: number) => -0.95 + 1.6 * fenetre(ms, 0, 270) ** 1.5 + 0.12 * Math.sin(ms / 60) * fenetre(ms, 270, 340);
    const queue = (ms: number): Point[] => {
      const a = tourne(ms), part = fenetre(ms, 380, 690) ** 2, tard = a - 0.5 * (1 - fenetre(ms, 200, 380)), [rx, ry]: Point = [x - sens * (76 + 110 * part) * k, pied - 9 * k];
      return Array.from({ length: N }, (_, i): Point => { const s = 1 - i / (N - 1), angle = a + (tard - a) * s * s, l = 122 * k * s; return [rx + sens * Math.cos(angle) * l, ry + (Math.sin(angle) * 0.46 + 0.07 * s) * l]; });
    };
    const corps = (ctx: CanvasRenderingContext2D, ms: number) => {
      const pts = queue(ms), L = 17 * k, en = (i: number, part: number): Point => { const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(N - 1, i + 1)], l = Math.hypot(bx - ax, by - ay) || 1, w = (L / 2) * (i / (N - 1)) ** 0.7 * part, haut = sens; return [pts[i][0] + ((by - ay) / l) * w * -haut, pts[i][1] + ((bx - ax) / l) * w * haut]; };
      /** Sa crête d'abord, son corps ensuite, puis ses écailles. */
      for (let i = 4; i < N - 1; i += 2) { const [a, b, c] = [en(i, 0.8), en(i + 1.0 | 0, 0.8), en(Math.max(0, i - 1), 1.95)]; polygone(ctx, [en(i - 1, 0.7), c, b, a]); ctx.lineJoin = 'round'; ctx.lineWidth = 2 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = melange(cuir, '#c8541c', 0.7); ctx.fill(); }
      pinceau(ctx, pts, L + 3 * k, ENCRE, true); pinceau(ctx, pts, L, cuir, true);
      pinceau(ctx, pts.map((_, i) => en(i, -0.62)).slice(3), L * 0.3, ventre, true);
      for (let i = 7; i < N - 1; i += 2) { const [a, b, c] = [en(i, 0.62), en(Math.max(0, i - 2), 0.12), en(i, -0.3)]; pinceau(ctx, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], c], 1.9 * k, melange(cuir, ENCRE, 0.6)); }
    };
    return {
      dureeMs: 700, frappeMs: 270,
      peindre(ctx, ms) {
        const u = fenetre(ms, TOUCHE, 700);
        if (u > 0) nuee(ctx, nuees.map((n) => { const [px, py] = placeDeLEclat({ ...n, v: n.v * k }, x, pied, u * 0.8, -10 * k); return { x: px, y: py, rayon: n.t * k * (0.6 + sortie(u) * 0.6) * (1 - u * u), b: n.b }; }), TERRE);
        corps(ctx, ms);
        if (ms < TOUCHE) return;
        retomber(ctx, pierres, x, pied - 3 * k, (ms - TOUCHE) / 1000, pied + 2 * k, k, melange(TERRE, ENCRE, 0.45), 1 - fenetre(ms, 560, 700));
        etoile(ctx, x + sens * 3 * k, pied - 5 * k, 23 * k * (1 - fenetre(ms, TOUCHE + 90, TOUCHE + 190) ** 2), coin, '#e8c070', 0.2);
      },
    };
  },
  /** Une corne qui perce la cible d'un coup sec, son éclat blanc et la gerbe de traits qui en jaillit à l'opposé. */
  encorne: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine), PERCE = 130, LONG = 46;
    const courbure = 7 + r() * 5, axe = sens > 0 ? -0.35 : Math.PI + 0.35, poil = melange(couleur, '#2e2018', 0.82);
    const eclats = gerbe(r, 13, { v: [110, 240], t: [1.1, 2.2], ouverture: Math.PI * 0.7, axe });
    const frapper = (ctx: CanvasRenderingContext2D, ms: number) => {
      /** Elle arrive de loin, perce, se relève dans la plaie, puis s'arrache. */
      const perce = fenetre(ms, 0, PERCE) ** 1.6, leve = sortie(fenetre(ms, PERCE, 270)), retrait = fenetre(ms, 300, 600) ** 1.5, taille = 1 - fenetre(ms, 470, 610) ** 2;
      if (taille < 0.05) return;
      ctx.save(); ctx.translate(x + sens * (12 - 74 * (1 - perce) - 92 * retrait) * k, y - (5 * leve + 2) * k); ctx.scale(sens * taille, taille); ctx.rotate(0.1 - 0.3 * leve + 0.15 * retrait);
      const corne = Array.from({ length: 12 }, (_, i): Point => { const s = i / 11; return [-LONG * k * s, (Math.sin(s * Math.PI * 0.9) * courbure + s * 8) * k]; }), [bx, by] = corne[11];
      /** La tête d'où elle part, basse, qui charge, noyée d'ombre. */
      const tete = TETE_BASSE.map(([dx, dy]): Point => [bx + dx * k, by + dy * k]);
      /** L'autre corne, au loin. */
      const loin = corne.map(([px, py]): Point => [px * 0.72 + bx * 0.28 - 3 * k, py - 13 * k + (px - bx) * 0.1]); pinceau(ctx, loin, 10 * k, ENCRE, true); pinceau(ctx, loin, 7.6 * k, melange(melange(couleur, IVOIRE, 0.35), ENCRE, 0.35), true);
      polygone(ctx, tete); ctx.lineJoin = 'round'; ctx.lineWidth = 2.6 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = poil; ctx.fill();
      /** Le dessous de la tête reste dans l'ombre, l'échine et le front prennent le jour, son poil se hérisse. */
      const au = (dx: number, dy: number): Point => [bx + dx * k, by + dy * k];
      ctx.save(); polygone(ctx, tete); ctx.clip();
      polygone(ctx, [au(-56, 3), au(-36, 5), au(-18, 11), au(-4, 21), au(8, 29), au(8, 40), au(-56, 40)]); ctx.fillStyle = melange(poil, ENCRE, 0.45); ctx.fill();
      for (const [dx, dy, l] of [[-12, -9, 12], [-22, -12, 13], [-33, -9, 12], [-26, -3, 11], [-16, -2, 9], [-40, -4, 10]]) pinceau(ctx, [au(dx, dy), au(dx - l * 0.5, dy - 1), au(dx - l, dy + 3)], 2.4 * k, melange(poil, LUMIERE, 0.3));
      ctx.restore();
      /** Un naseau, la gueule fendue. */
      tache(ctx, ...au(9.6, 22), 2.2 * k, ROND, ENCRE, '', 0.5, 0.7);
      pinceau(ctx, [au(-11, 19), au(-3, 23), au(6, 28.4)], 2.4 * k, ENCRE);
      for (const [dx, dy] of [[-4, 22.6], [2, 25.6]]) { polygone(ctx, [au(dx - 1.6, dy), au(dx + 1.8, dy + 1.4), au(dx + 1, dy - 4)]); ctx.fillStyle = IVOIRE; ctx.fill(); }
      pinceau(ctx, corne, 14.6 * k, ENCRE, true); pinceau(ctx, corne, 12 * k, melange(couleur, IVOIRE, 0.35), true);
      pinceau(ctx, corne.slice(0, 9).map(([px, py]): Point => [px, py - 1.6 * k]), 2.8 * k, melange(couleur, LUMIERE, 0.8), true);
      for (const i of [5, 7, 9]) { const [px, py] = corne[i], w = 5.4 * k * (i / 11) ** 0.8; pinceau(ctx, [[px - 1.6 * k, py - w], [px + 0.6 * k, py], [px - 1.6 * k, py + w]], 1.8 * k, melange(couleur, ENCRE, 0.65)); }
      /** Une touffe de poils couvre sa racine. */
      for (const [plus, teinte] of [[2.6, ENCRE], [0, poil]] as const) for (const [dy, l, tombe] of [[-9, 12, -3], [-5, 17, -2], [0, 15, 1], [5, 14, 4]]) pinceau(ctx, [[bx + (l + plus * 0.4) * k, by + (dy + tombe) * k], [bx + l * 0.45 * k, by + (dy + tombe * 0.2) * k], [bx - 5 * k, by + dy * k]], (7.4 + plus) * k, teinte, true);
      /** Un œil furieux sous l'arcade. */
      tache(ctx, ...au(-1, 13.4), 5 * k, ROND, ENCRE, '', 0.4, 0.8); tache(ctx, ...au(-0.6, 13.9), 3.5 * k, ROND, '#ffb040', '', 0.4, 0.72); tache(ctx, ...au(0.6, 14.4), 1.5 * k, ROND, ENCRE);
      pinceau(ctx, [au(-9, 7), au(-2, 9), au(6, 14.6)], 4.8 * k, ENCRE);
      ctx.restore();
    };
    return {
      dureeMs: 620, frappeMs: PERCE,
      /** Sa pointe ressort derrière la figure ; devant, elle s'arrête à la plaie. */
      derriere: (ctx, ms) => frapper(ctx, ms),
      peindre(ctx, ms) {
        ctx.save(); ctx.beginPath(); ctx.rect(sens > 0 ? x - 200 * k : x + k, y - 100 * k, 199 * k, 200 * k); ctx.clip();
        frapper(ctx, ms);
        ctx.restore();
        if (ms < PERCE) return;
        contact(ctx, x, y - 2 * k, 22 * k, axe, 1 - fenetre(ms, PERCE + 30, PERCE + 130));
        gicler(ctx, eclats, x + sens * 3 * k, y - 2 * k, (ms - PERCE) / 1000, pied, k, melange(SANG, ENCRE, 0.12), 1 - fenetre(ms, 540, 620));
      },
    };
  },
  /** Un tentacule qui fouette la cible : une onde qui court le long de son corps ventousé jusqu'au claquement de sa pointe. */
  fouet: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    const gouttes = gerbe(r, 9, { v: [50, 120], t: [1, 2.2], ouverture: Math.PI * 1.2, axe: -Math.PI / 2 }), CLAQUE = 210, N = 24;
    return {
      dureeMs: 680, frappeMs: CLAQUE,
      peindre(ctx, ms) {
        /** Il s'arme en crosse au-dessus d'elle, s'abat de la pointe, puis se retire du côté d'où il vient. */
        const sort = sortie(fenetre(ms, -30, 130)) - fenetre(ms, 400, 680) ** 1.6, bat = fenetre(ms, 120, CLAQUE) ** 1.6, ondule = 6 * (1 - bat) + 5 * fenetre(ms, CLAQUE, 420);
        const [bx, by] = [x - sens * 74 * k, y + 12 * k], [hx, hy] = [x - sens * (52 - 14 * bat) * k, y - (58 - 26 * bat) * k], [tx, ty] = [x + sens * (-18 + 24 * bat) * k, y - (62 * (1 - bat) - 4) * k];
        const au = (t: number): Point => { const v = 1 - t, w = Math.sin(t * 8 - ms / 60) * ondule * t * k; return [v * v * bx + 2 * v * t * hx + t * t * tx, v * v * by + 2 * v * t * hy + t * t * ty + w]; };
        if (sort > 0.05) {
          /** De la pointe à la racine : le pinceau part effilé. */
          const n = Math.max(3, Math.ceil(N * sort)), pts = Array.from({ length: n }, (_, i) => au(sort * (1 - i / (n - 1)))), gros = 15 * (n / N) ** 0.7;
          pinceau(ctx, pts, gros * k + 3, ENCRE, true); pinceau(ctx, pts, gros * k, melange(couleur, ENCRE, 0.2), true);
          pinceau(ctx, pts.map(([px, py], i): Point => [px, py - 2.4 * k * (i / N)]), 0.29 * gros * k, melange(couleur, LUMIERE, 0.4), true);
          for (let i = 5; i < n - 1; i += 2) { const [px, py] = pts[i], [qx, qy] = pts[i + 1], l = Math.hypot(qx - px, qy - py) || 1, e = (4.6 * k * (i / N)) ** 1; tache(ctx, px - ((qy - py) / l) * e * sens, py + ((qx - px) / l) * e * -sens, 2.3 * k * (i / N) + 0.5 * k, ROND, melange(IVOIRE, couleur, 0.35), ENCRE); }
        }
        contact(ctx, x, y, 17 * k, 0.9 * sens, (ms >= CLAQUE - 10 ? 1 : 0) - fenetre(ms, CLAQUE + 10, CLAQUE + 90));
        gicler(ctx, gouttes, x, y, (ms - CLAQUE) / 1000, pied, k, melange(SANG, couleur, 0.2), 1 - fenetre(ms, 520, 680));
      },
    };
  },
  /** Une langue qui jaillit, s'enroule autour de la cible, claque du bout, serre et lâche d'un coup. */
  claquement: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k, r = hasard(graine), coin = bosses(r, 8, 0.8), CLAQUE = 130, SERRE = 260, LACHE = 430;
    const baves = gerbe(r, 6, { v: [50, 150], t: [0.6, 1.1], ouverture: Math.PI * 0.9, axe: -Math.PI / 2 }), chair = melange(couleur, '#5a0c1a', 0.25), bave = melange('#b4cc7c', couleur, 0.1);
    const RX = 14.5, BRAS = 0.56, N = 60, serree = (ms: number) => 1 - 0.27 * fenetre(ms, SERRE, LACHE - 60) * (1 - fenetre(ms, LACHE, LACHE + 90));
    /** Son chemin : elle vient de loin, passe devant la taille de sa proie, fait le tour par derrière et revient devant ; `s` de sa racine à son bout. */
    const chemin = (s: number, mou: number, lache: number, serre: number): Point => {
      const large = RX * serre;
      if (s < BRAS) { const t = s / BRAS; return [x - sens * (92 - (92 - large) * t) * k, y + (8 - 13 * Math.sin(t * Math.PI) * mou) * k]; }
      const t = (s - BRAS) / (1 - BRAS), a = Math.PI - t * Math.PI * 2.62;
      return [x + sens * Math.cos(a) * large * (1 + 0.3 * lache * t) * k, y + (8 + Math.sin(a) * 3.8 * serre - 9.5 * t + 12 * lache * t) * k];
    };
    const derriereElle = (s: number) => { const t = (s - BRAS) / (1 - BRAS); return t > 0.38 && t < 0.765; };
    const langue = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      const u = ms < CLAQUE ? BRAS * 1.12 * sortie(fenetre(ms, -20, CLAQUE)) : ms < LACHE ? BRAS * 1.12 + (1 - BRAS * 1.12) * sortie(fenetre(ms, CLAQUE, SERRE)) : 1 - fenetre(ms, LACHE + 30, 690) ** 1.35;
      if (u < 0.04) return;
      const lache = fenetre(ms, LACHE - 20, LACHE + 130), mou = 1 - 0.85 * fenetre(ms, SERRE, LACHE - 40) + 0.6 * fenetre(ms, LACHE, LACHE + 60), brins: Point[][] = [], larges: number[][] = [];
      let avant = false;
      for (let i = 0; i <= N; i++) {
        const s = (i / N) * u, voulu = derriereElle(s) !== devant;
        if (voulu) { if (!avant) { brins.push([]); larges.push([]); } brins[brins.length - 1].push(chemin(s, mou, lache, serree(ms))); larges[larges.length - 1].push((12.5 - 6.7 * Math.min(1, s / BRAS) - 3.6 * fenetre(i / N, 0.6, 1)) * k); }
        avant = voulu;
      }
      brins.forEach((pts, j) => {
        for (const [plus, teinte] of [[3, ENCRE], [0, chair]] as const) for (let i = 1; i < pts.length; i++) trace(ctx, [pts[i - 1], pts[i]], larges[j][i] + plus * k, teinte);
        if (!devant) return;
        pinceau(ctx, pts.slice(1), 1.9 * k, melange(chair, ENCRE, 0.5));
        pinceau(ctx, pts.slice(1, -1).map(([px, py], i): Point => [px, py - larges[j][i] * 0.27]), 1.9 * k, melange(couleur, LUMIERE, 0.55));
      });
    };
    return {
      dureeMs: 720, frappeMs: CLAQUE,
      derriere: (ctx, ms) => langue(ctx, ms, false),
      peindre(ctx, ms) {
        langue(ctx, ms, true);
        const [bx, by] = chemin(1, 1, 0, 1);
        etoile(ctx, bx, by, ms < SERRE - 30 ? 0 : 11 * k * (1 - fenetre(ms, SERRE + 50, SERRE + 130) ** 2), coin, '#f0c890', 0.3);
        gicler(ctx, baves, bx, by, (ms - SERRE) / 1000, pied, k, bave, 1 - fenetre(ms, 520, 620));
      },
    };
  },
  /** Le givre qui serre la cible : la glace gagne le sol, des lames en jaillissent autour d'elle, puis volent en miettes. */
  givre: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const lames = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + 0.2 + (r() - 0.5) * 0.3; return { a, h: 26 + r() * 26, l: 4.8 + r() * 2.8, d: r() * 150, penche: Math.cos(a) * (7 + r() * 5), brise: 0.24 + r() * 0.42, biais: (r() - 0.5) * 0.22, casse: 580 + r() * 130, vire: (r() - 0.5) * 2.6 }; }).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    const miettes = gerbe(r, 14, { v: [50, 130], t: [1.3, 2.8], ouverture: Math.PI * 1.2, axe: -Math.PI / 2 });
    const nappe = bosses(r, 12, 0.4), glace = melange(couleur, LUMIERE, 0.55), trait = melange(couleur, ENCRE, 0.78);
    const dresser = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      for (const { a, h, l, d, penche, brise, biais, casse, vire } of lames) {
        const v = sortie(fenetre(ms, d, d + 130));
        if (Math.sin(a) > 0 !== devant || v <= 0.03) continue;
        const [bx, by] = [x + Math.cos(a) * 21 * k, pied + Math.sin(a) * 9 * k], fond = 1 - fenetre(ms, casse + 60, 990) ** 1.6, au = (cote: number, t: number, haut = 1): Point => [bx + (cote * l * (1 - t) * (0.4 + 0.6 * haut) + penche * v * t * haut) * k, by - h * v * t * haut * k + (cote ? 0 : 1.6 * k * (1 - t))];
        const lame = (pts: readonly Point[], ombre: readonly Point[]) => { ctx.lineJoin = 'round'; polygone(ctx, pts); ctx.lineWidth = 2.2 * k; ctx.strokeStyle = trait; ctx.stroke(); ctx.fillStyle = glace; ctx.fill(); polygone(ctx, ombre); ctx.fillStyle = melange(couleur, ENCRE, 0.22); ctx.fill(); };
        if (ms < casse) { lame([au(-1, 0), au(0, 1), au(1, 0), au(0, 0)], [au(0, 1), au(1, 0), au(0, 0)]); continue; }
        /** Elle casse de biais, à sa hauteur : sa pointe verse et tombe d'un bloc, son pied fond. */
        const [g, m, dr] = [brise - biais, brise, brise + biais];
        if (fond > 0.05) lame([au(-1, 0, fond), au(-1, g, fond), au(0, m, fond), au(1, dr, fond), au(1, 0, fond), au(0, 0, fond)], [au(0, m, fond), au(1, dr, fond), au(1, 0, fond), au(0, 0, fond)]);
        const t = fenetre(ms, casse, casse + 230), reste = 1 - fenetre(ms, 880, 1000) ** 2, [cx, cy] = au(0, (1 + brise) / 2), sol = by + 2 * k, ang = vire * sortie(t) + Math.sign(vire) * 0.4 * t, [px, py] = [cx + Math.cos(a) * 15 * t * k, cy - 7 * k * cloche(t) * (1 - t) + (sol - cy) * t * t];
        const bloc = (p: Point): Point => [px + (Math.cos(ang) * (p[0] - cx) - Math.sin(ang) * (p[1] - cy)) * reste, py + (Math.sin(ang) * (p[0] - cx) + Math.cos(ang) * (p[1] - cy)) * reste * (1 - 0.35 * t)];
        lame([au(-1, g), au(0, 1), au(1, dr), au(0, m)].map(bloc), [au(0, 1), au(1, dr), au(0, m)].map(bloc));
      }
    };
    return {
      dureeMs: 1000,
      derriere(ctx, ms) {
        const large = sortie(fenetre(ms, 0, 240)) * (1 - fenetre(ms, 840, 1000) ** 2);
        tache(ctx, x, pied, 31 * k * large, nappe, melange(couleur, ENCRE, 0.35), trait, 0, 0.42);
        tache(ctx, x, pied - 1.5 * k, 27 * k * large, nappe, glace, '', 0, 0.42);
        dresser(ctx, ms, false);
      },
      peindre(ctx, ms) {
        dresser(ctx, ms, true);
        /** La lumière court sur les lames dressées. */
        lames.forEach(({ a, h, penche }, i) => etoile(ctx, x + (Math.cos(a) * 21 + penche * 0.8) * k, pied + (Math.sin(a) * 9 - h * 0.8) * k, 6 * k * cloche(fenetre(ms, 220 + i * 34, 380 + i * 34)), QUATRE, couleur));
        retomber(ctx, miettes, x, pied - 20 * k, (ms - 590) / 1000, pied + 2 * k, k, glace, 1 - fenetre(ms, 900, 1000));
      },
    };
  },
  /** Un regard pétrifiant : des éclats de pierre montent de ses pieds, la figure se fige, grise, se fêle, puis sa croûte vole en morceaux. */
  petrification: (x, pied, { couleur, echelle, graine }) => {
    const k = echelle * 0.8, y = pied - CORPS * k, r = hasard(graine), CASSE = 820, DUREE = 1300;
    const monte = Array.from({ length: 22 }, (_, i) => ({ u: (i % 7) / 3 - 1 + (r() - 0.5) * 0.2, h: 4 + 52 * (i / 22) + r() * 8, d: 14 * i + r() * 60, t: 2 + r() * 2.2, b: bosses(r, 5, 0.5) }));
    const lezardes = [[-6, 22, 1, 0], [1, 0, -3, -18], [1, 0, 7, -9], [6, 18, 1, 0], [-3, 11, -8, 4], [-2, -12, 3, -20]].map(([x0, y0, x1, y1]) => brisee(r, [x + x0 * k, y + y0 * k], [x + x1 * k, y + y1 * k], 9, 2.6 * k));
    const croute = [30, 14, -2, -18].flatMap((haut) => gerbe(r, 5, { v: [50, 130], t: [2.4, 4.6], ouverture: Math.PI * 1.5, axe: -Math.PI / 2 }).map((e) => ({ haut, e })));
    return {
      dureeMs: DUREE,
      filtre: [[0, 0, 1], [120, 0, 1], [360, 1, 1.12], [CASSE, 1, 1.12], [CASSE + 30, 0, 1.5], [CASSE + 160, 0, 1], [DUREE, 0, 1]].map(([ms, gris, clair]) => ({ offset: ms / DUREE, filter: `grayscale(${gris}) contrast(${1 - 0.22 * gris}) brightness(${clair})` })),
      peindre(ctx, ms) {
        for (const m of monte) { const v = fenetre(ms, m.d, m.d + 200); if (v > 0 && v < 1) eclater(ctx, x + m.u * (24 - 13 * v) * k, y + (30 - m.h * sortie(v)) * k, m.t * k * cloche(v) ** 0.5, m.b, v * 5 + m.d, melange(couleur, ENCRE, 0.12)); }
        if (ms > 480 && ms < CASSE) for (const [i, l] of lezardes.entries()) { const n = Math.ceil(l.length * fenetre(ms, 480 + i * 60, 620 + i * 60)); if (n > 1) pinceau(ctx, l.slice(0, n), 1.9 * k, ENCRE); }
        if (ms > CASSE - 60 && ms < CASSE) for (const l of lezardes) pinceau(ctx, l, 1.5 * k, LUMIERE);
        for (const { haut, e } of croute) retomber(ctx, [e], x + Math.cos(e.a) * 9 * k, y + haut * k, (ms - CASSE) / 1000, pied, k, melange(couleur, e.t > 3.4 ? LUMIERE : ENCRE, 0.18), 1 - fenetre(ms, DUREE - 160, DUREE));
        contact(ctx, x, y, 26 * k, 0.5, (ms < CASSE ? 0 : 1) - fenetre(ms, CASSE + 20, CASSE + 110));
      },
    };
  },
  /** Le pied qui écrase le sol : la terre éclate en dalles qui sautent et retombent, la poussière chassée en couronne. */
  secousse: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine), N = 8;
    /** Le sol éclate en dalles, séparées par des fentes qui s'ouvrent du point d'impact. */
    const rives = Array.from({ length: N }, (_, i) => ({ a: ((i + (r() - 0.5) * 0.5) / N) * Math.PI * 2, r0: 9 + r() * 6, r1: 26 + r() * 20 }));
    const dalles = rives.map((g, i) => { const d = rives[(i + 1) % N], a1 = d.a + (i === N - 1 ? Math.PI * 2 : 0); return { g, d, a1, milieu: (g.a + a1) / 2, bout: Math.min(g.r1, d.r1) * (0.82 + r() * 0.42), coupe: 0.42 + r() * 0.2, leve: 2 + r() * 7, clair: (r() - 0.5) * 0.24, ebreche: Array.from({ length: 12 }, () => r() - 0.5) }; }).sort((p, q) => Math.sin(p.milieu) - Math.sin(q.milieu));
    const nuees = gerbe(r, 25, { v: [0, 16], t: [5, 9] }).map((n, i) => ({ ...n, a: ((Math.floor(i / 5) + 0.3) / 5) * Math.PI * 2 + (r() - 0.5) * 0.56 }));
    const cailloux = gerbe(r, 12, { v: [90, 190], t: [1.3, 2.8], ouverture: Math.PI * 0.95, axe: -Math.PI / 2 });
    return {
      dureeMs: 900,
      derriere(ctx, ms) {
        const vie = 1 - fenetre(ms, 600, 900), front = sortie(fenetre(ms, 0, 480)), ouvre = sortie(fenetre(ms, 0, 110));
        nuee(ctx, nuees.map((n) => { const loin = 24 + (26 + n.v) * front; return { x: x + Math.cos(n.a) * loin * k, y: pied + Math.sin(n.a) * loin * 0.42 * k - 7 * k * front, rayon: n.t * k * (0.6 + 0.8 * front), b: n.b }; }), melange(TERRE, LUMIERE, 0.15), 1 - fenetre(ms, 200, 720));
        if (vie === 1) tache(ctx, x, pied, 33 * k * ouvre * (1 - fenetre(ms, 430, 600)), ROND, melange(ENCRE, couleur, 0.12), '', 0, 0.42);
        for (const { g, d, a1, milieu, bout, coupe, leve, clair, ebreche } of dalles) {
          const saute = leve * (cloche(fenetre(ms, 0, 300)) + 0.35 * (1 - fenetre(ms, 300, 520)) * ouvre), ecart = 3.2 * ouvre, bascule = 0.55 * cloche(fenetre(ms, 0, 340));
          const au = (a: number, l: number, h: number): Point => [x + (Math.cos(a) * l + Math.cos(milieu) * ecart) * k, pied + (Math.sin(a) * l + Math.sin(milieu) * ecart) * 0.42 * k - h * k];
          const q = 1 - fenetre(ms, 560 + 40 * (leve % 3), 700 + 60 * (leve % 3)) ** 1.5, jeu = 0.06;
          /** Un morceau de dalle, d'une `part` à l'autre de sa longueur, aux bords ébréchés. */
          const tour = (de: number, a: number, h: number, bas: number, m: number): Point[] => {
            const au2 = (t: number, part: number, e: number): Point => { const r0 = g.r0 + (d.r0 - g.r0) * t, r1 = Math.min(bout, g.r1 + (d.r1 - g.r1) * t) * (1 - 0.12 * Math.abs(2 * t - 1)), l = r0 + (r1 - r0) * part * q; return au(g.a + jeu + (a1 - g.a - 2 * jeu) * t + ebreche[(m + e) % 12] * 0.14, l + ebreche[(m + e + 5) % 12] * 4 * q, h * (1 + (part - 0.5) * 2 * bascule) - bas); };
            return [au2(0, de, 0), au2(0, (de + a) / 2, 1), au2(0, a, 2), au2(0.33, a, 3), au2(0.66, a, 4), au2(1, a, 5), au2(1, (de + a) / 2, 6), au2(1, de, 7), au2(0.5, de, 8)];
          };
          ctx.lineJoin = 'round';
          /** Retombées, elles rentrent dans le sol l'une après l'autre : il n'en reste que les fentes, qui se referment. */
          if (q < 0.3) { pinceau(ctx, [au(g.a, g.r0 * 0.3, 0), au(g.a, g.r0, 0), au(g.a + 0.1, (g.r0 + g.r1) / 2, 0), au(g.a, g.r1 * vie + g.r0 * (1 - vie), 0)], 3.2 * k * vie, ENCRE); continue; }
          for (const [de, a, h, m] of [[0, coupe - 0.05, saute * 1.5 + 0.6, 3], [coupe + 0.05, 1, saute, 0]]) for (const [bas, teinte] of [[3.4, melange(TERRE, ENCRE, 0.62)], [0, melange('#85735a', clair * (m ? -1 : 1) < 0 ? ENCRE : LUMIERE, 0.04 + 0.6 * Math.abs(clair))]] as const) { polygone(ctx, tour(de, a, h, bas, m)); ctx.lineWidth = 1.7 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = teinte; ctx.fill(); }
        }
        for (const c of cailloux) {
          const [px, py] = placeDeLEclat({ ...c, v: c.v * k }, x, pied, ms / 1000, 430 * k);
          if (py <= pied + 6 * k) tache(ctx, px, py, c.t * k * vie, c.b, melange(TERRE, ENCRE, 0.4), ENCRE);
        }
      },
      peindre() {},
    };
  },
  /** La magie qui se dissipe aux mains du lanceur dont l'incantation échoue : une lueur qui crachote, des filets de sa
   *  teinte qui se brisent, puis une bouffée de fumée grise qui monte et s'efface. */
  dissipation: (px, pied, { couleur, echelle, graine, vers }) => {
    const [x, y] = vers ?? [px, pied - CORPS * echelle * 1.1], k = echelle * 0.65;
    const r = hasard(graine);
    /** Chaque sort dessine son étoile, chaque branche emporte son arc du sceau. */
    const branches = 4 + graine % 5, secteur = 2 * Math.PI / branches, morceaux = Array.from({ length: branches }, (_, i) => ({ a: i * secteur, va: 6 + r() * 34, tourne: (r() - 0.5) * 8, tombe: 14 + r() * 58 }));
    const grains = gerbe(r, 16, { v: [16, 60], t: [0.9, 2], d: [0, 160] }), fumees = gerbe(r, 9, { v: [2, 11], t: [5, 9] }), CASSE = 330, R = 19;
    return {
      dureeMs: 1100, frappeMs: CASSE,
      peindre(ctx, ms) {
        const casse = fenetre(ms, CASSE, 900), vie = 1 - fenetre(ms, 560, 900), ouvre = sortie(fenetre(ms, 0, 150)), faiblit = ms > 170 && ms < CASSE ? 0.55 + 0.45 * Math.sign(Math.sin(ms / 17)) : 1, tour = ms / 700, teinte = melange(couleur, '#8a8480', 0.7 * casse);
        if (casse > 0) nuee(ctx, fumees.map((f) => ({ x: x + Math.cos(f.a) * f.v * k * sortie(casse), y: y + Math.sin(f.a) * f.v * k * 0.9 - (12 + 26 * casse) * k, rayon: f.t * k * (0.4 + casse) * (1 - 0.5 * casse), b: f.b })), '#8a8480', 1 - fenetre(casse, 0.4, 1));
        if (vie > 0) for (const [large, encre] of [[3.8 * vie, ENCRE], [1.9 * vie, melange(teinte, faiblit < 1 ? ENCRE : LUMIERE, 0.3)]] as const) for (const m of morceaux) {
          const milieu = m.a + tour + secteur / 2, [dx, dy] = [Math.cos(milieu) * m.va * sortie(casse), Math.sin(milieu) * m.va * sortie(casse) + m.tombe * casse * casse], [cx, cy] = [Math.cos(milieu) * R * 0.8, Math.sin(milieu) * R * 0.8], pivot = m.tourne * casse;
          const au = (a: number, rayon: number): Point => { const [px, py] = [Math.cos(a + tour) * rayon * ouvre - cx, Math.sin(a + tour) * rayon * ouvre - cy]; return [x + (cx + dx + px * Math.cos(pivot) - py * Math.sin(pivot)) * k, y + (cy + dy + px * Math.sin(pivot) + py * Math.cos(pivot)) * k]; };
          trace(ctx, Array.from({ length: 9 }, (_, i) => au(m.a + (i / 8) * secteur, R)), large * k, encre);
          trace(ctx, [au(m.a, R * 0.86), au(m.a + secteur / 2, R * (branches % 2 ? 0.24 : 0.54)), au(m.a + secteur, R * 0.86)], large * 0.8 * k, encre);
        }
        if (casse > 0) for (const g of grains) { const v = fenetre(ms, CASSE + g.d, CASSE + 420 + g.d); if (v > 0 && v < 1) tache(ctx, x + Math.cos(g.a) * (R * 0.6 + g.v * sortie(v)) * k, y + (Math.sin(g.a) * (R * 0.6 + g.v * sortie(v)) + 24 * v * v) * k, g.t * k * (1 - v), g.b, melange(couleur, LUMIERE, 0.3), ENCRE); }
        contact(ctx, x, y, 20 * k, 0.6, (ms >= CASSE ? 1 : 0) - fenetre(ms, CASSE, CASSE + 80));
      },
    };
  },
  /** Un trait qui se fiche : l'éclair du contact, la hampe plantée qui vibre du côté d'où il vient, et le sang qui perle dessous. */
  perforation: (x, pied, { echelle: k, graine, sens, sol = pied }) => {
    const y = pied - CORPS * k, r = hasard(graine), gouttes = gerbe(r, 7, { v: [24, 90], t: [0.8, 1.9], ouverture: Math.PI * 0.7, axe: -Math.PI / 2 }), coin = bosses(r, 7, 0.5);
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        /** Elle vibre, se détache et tombe au sol, où elle gît. */
        const reste = 1 - fenetre(ms, 780, 900), chute = fenetre(ms, 480, 700), angle = (sens > 0 ? Math.PI : 0) + sens * (0.16 + 0.2 * Math.sin(ms / 17) * Math.exp(-ms / 130) + 2.9 * chute), [c, s] = [Math.cos(angle), Math.sin(angle)], X = x - sens * 13 * chute * k, Y = y + (sol - y) * chute * chute, au = (l: number, w = 0): Point => [X + (c * l - s * w) * k * reste, Y + (s * l + c * w) * k * reste];
        for (const cote of [-1, 1]) { polygone(ctx, [au(9.4, 0), au(11.4, 2.3 * cote), au(15, 2.3 * cote), au(13.6, 0)]); ctx.lineJoin = 'round'; ctx.lineWidth = 1.2 * reste; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = '#d9d0bd'; ctx.fill(); }
        pinceau(ctx, [au(0), au(7), au(14)], (1.8 * k + 1.2) * reste, ENCRE); pinceau(ctx, [au(0), au(7), au(14)], 1.4 * k * reste, '#c9a870');
        gicler(ctx, gouttes, x, y, ms / 1000, sol, k, melange(SANG, ENCRE, 0.12), reste);
        if (ms < 150) etoile(ctx, x, y, 11 * k * (1 - fenetre(ms, 60, 150) ** 1.5), coin, LUMIERE, 0.4 * sens);
      },
    };
  },
  /** Un poing d'orque, spectre vert surgi de la Waaagh, qui s'arme au-dessus d'elle, l'écrase et se défait en flammèches. TT 11 l.224 */
  'poing-de-la-waaagh': (x, y, { couleur, echelle: k, graine, sens, sol: pied = y }) => {
    const r = hasard(graine), FRAPPE = 170, LACHE = 270, main = graine % 2 ? 1 : -1, chair = melange(couleur, '#8fe03a', 0.55), jour = melange(chair, LUMIERE, 0.45), ombre = melange(couleur, '#0e3a08', 0.45);
    const penche = -sens * (0.05 + r() * 0.06), [cx, cy] = [x, y - 35 * k], enfonce = Math.min(24, (pied - cy) / k - 4);
    const langues = Array.from({ length: 6 }, (_, i) => ({ dx: (i - 2.5) * 5.4, h: 20 + r() * 13, o: r() * 6 }));
    const braises = Array.from({ length: 5 }, (_, i) => ({ dx: (i - 2) * 11 + (r() - 0.5) * 6, dy: 14 + r() * 36, monte: 20 + r() * 18, h: 11 + r() * 8, d: LACHE + r() * 50, o: r() * 6 })), mottes = gerbe(r, 11, { v: [90, 210], t: [1.4, 3], ouverture: Math.PI * 0.95, axe: -Math.PI / 2 });
    /** Le poing dans son repère : ses phalanges à l'origine, son avant-bras vers le haut. */
    const poing = (ctx: CanvasRenderingContext2D, ms: number) => {
      const forme = (pts: readonly Point[], teinte: string) => { polygone(ctx, pts); ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = teinte; ctx.fill(); };
      const doigt = (pts: readonly Point[], large: number) => { trace(ctx, pts, large + 2.6, ENCRE); trace(ctx, pts, large, chair); };
      brasier(ctx, langues.map((l) => ({ x: l.dx, y: -56, h: l.h * (0.85 + 0.15 * Math.sin(ms / 40 + l.o)), l: 6.4, penche: Math.sin(ms / 80 + l.o) * 4 })), couleur, [jour, LUMIERE]);
      forme([[-12, -61], [-4, -58], [3, -62], [12, -59], [16, -32], [-16, -32]], chair);
      polygone(ctx, [[4, -59], [11, -58], [15, -32], [7, -32]]); ctx.fillStyle = ombre; ctx.fill();
      for (const c of [-1, 1]) for (const h of [-49, -40]) forme([[c * 15, h - 4], [c * 25, h + 1], [c * 16, h + 4]], jour);
      forme([[-17, -53], [17, -53], [19, -35], [-19, -35]], ombre);
      for (const u of [-10, 0, 10]) tache(ctx, u, -44, 2.2, ROND, jour, ENCRE);
      /** La paume, quatre doigts repliés dont on voit les jointures au ras du sol, et le pouce qui les serre. */
      forme([[-20, -36], [20, -36], [26, -27], [25, -8], [16, -1], [-16, -1], [-25, -8], [-26, -27]], ombre);
      for (const [u, haut] of [[-18.4, -20], [18.4, -20], [-6.2, -22], [6.2, -22]]) {
        const bas = Math.abs(u) > 10 ? -7 : -4.6;
        doigt([[u, haut], [u, bas]], 11.4); trace(ctx, [[u - 3.4, bas - 6.4], [u + 3.4, bas - 6.4]], 1.6, ombre); trace(ctx, [[u - 2.8, bas + 1.6], [u + 1.4, bas + 2.4]], 2.6, jour);
      }
      doigt([[-main * 23, -31], [-main * 12, -26.4], [main * 9, -24.6]], 12); trace(ctx, [[-main * 20, -33.4], [-main * 9, -29.4]], 2.4, jour);
      forme([[main * 7, -30], [main * 18, -24.4], [main * 7.4, -19.4]], melange(jour, IVOIRE, 0.5));
    };
    return {
      dureeMs: 820, frappeMs: FRAPPE,
      derriere(ctx, ms) {
        /** Son ombre se resserre sous elle, puis le sol encaisse. */
        const vient = fenetre(ms, 0, FRAPPE), s = (ms - FRAPPE) / 1000, reste = 1 - fenetre(ms, 600, 800);
        tache(ctx, x, pied, (44 - 18 * vient) * k * (ms < FRAPPE ? 1 : 1 - fenetre(ms, LACHE, 480)), ROND, melange(ENCRE, couleur, 0.2, 0.25 + 0.4 * vient), '', 0, 0.42);
        const u = fenetre(ms, FRAPPE, FRAPPE + 320);
        if (u > 0 && u < 1) { anneau(ctx, x, pied, (20 + 34 * sortie(u)) * k, 0.42, [[(5 * k + 2.4) * (1 - u), ENCRE], [5 * k * (1 - u), chair]]);
        }
        retomber(ctx, mottes, x, pied - 3 * k, s, pied + 3 * k, k, melange(TERRE, ENCRE, 0.2), reste);
      },
      peindre(ctx, ms) {
        /** Il recule d'abord pour prendre son élan, s'abat, l'enfonce, s'écrase sur elle, puis éclate en flammèches. */
        const nait = sortie(fenetre(ms, 0, 80)), abat = fenetre(ms, 90, FRAPPE) ** 2.2, haut = (40 + 14 * sortie(fenetre(ms, 0, 100))) * (1 - abat) - enfonce * sortie(fenetre(ms, FRAPPE + 64, FRAPPE + 110)), ecrase = cloche(fenetre(ms, FRAPPE + 60, FRAPPE + 190)), part = 1 - fenetre(ms, LACHE, LACHE + 56) ** 1.6;
        if (part > 0.04) {
          ctx.save(); ctx.translate(cx + Math.sin(penche) * haut * k, cy - Math.cos(penche) * haut * k); ctx.rotate(penche); ctx.scale(0.58 * k * nait * (1 + 0.16 * ecrase) * (1.2 - 0.2 * part), 0.58 * k * nait * (1 - 0.42 * ecrase + 0.22 * cloche(abat)) * part);
          poing(ctx, ms); ctx.restore();
        }
        contact(ctx, cx, cy, 34 * k, 0, 1 - fenetre(ms, FRAPPE, FRAPPE + 110) - (ms < FRAPPE ? 1 : 0));
        for (const b of braises) { const v = fenetre(ms, b.d, b.d + 200), h = b.h * k * cloche(Math.min(1, v * 0.8 + 0.2)); if (v > 0 && v < 1 && h > 1.5) brasier(ctx, [{ x: cx + (b.dx + Math.sin(ms / 70 + b.o) * 2.5) * k, y: cy - (b.dy + b.monte * v) * k, h, l: h * 0.36, penche: Math.sin(ms / 60 + b.o) * 2 * k }], couleur, [jour, LUMIERE]); }
      },
    };
  },
  /** Sa plaie se referme d'un bout à l'autre, à découvert, un reflet court sur sa cicatrice, et des croix de vie montent à ses côtés. LDB 85 l.298 */
  regain: (x, pied, { couleur, echelle: k, graine }) => {
    const r = hasard(graine), y = pied - (CORPS - 1) * k, or = melange(LUMIERE, '#ffd24a', 0.35), vert = melange(couleur, '#2f9a5a', 0.15);
    const plaie = Array.from({ length: 15 }, (_, j): Point => { const s = j / 14 - 0.5; return [x + (s * 11 + 1) * k, y + (s * 8 - 1.2 * Math.cos(s * Math.PI)) * k]; });
    const croix = [[-21, 6, 3.6], [19, 14, 5], [-15, 26, 5.4], [23, 34, 3.4], [-24, 38, 4]].map(([dx, haut, t], i) => ({ dx, haut, t, d: 60 + i * 95, monte: 20 + r() * 8 }));
    /** Une croix de demi-bras `t`, au trait. */
    const signe = (ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number) => {
      for (const [plus, large, teinte] of [[1.3, 0, ENCRE], [0, 0, vert], [-0.3, -0.62, or]] as const) for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const bras = t + plus * k, l = (t * 0.72 + plus * 2 * k) * (1 + large);
        trace(ctx, [[cx - dx * (bras - l / 2), cy - dy * (bras - l / 2)], [cx + dx * (bras - l / 2), cy + dy * (bras - l / 2)]], l, teinte);
      }
    };
    return {
      dureeMs: 980,
      filtre: [{ filter: 'none', offset: 0 }, { filter: `drop-shadow(0 0 5px ${couleur}) brightness(1.06)`, offset: 0.2 }, { filter: `drop-shadow(0 0 5px ${couleur}) brightness(1.06)`, offset: 0.45 }, { filter: `drop-shadow(0 0 0 ${couleur}) brightness(1)`, offset: 1 }],
      peindre(ctx, ms) {
        const pris = Math.round(14 * adoucie(fenetre(ms, 170, 500))), reste = 1 - fenetre(ms, 600, 760);
        if (pris < 13) { const ouverte = plaie.slice(pris); pinceau(ctx, ouverte, 4.6 * k, ENCRE); pinceau(ctx, ouverte, 2.8 * k, melange(SANG, '#e02020', 0.35)); }
        if (pris > 1 && reste > 0) { const cousue = plaie.slice(0, pris + 1); pinceau(ctx, cousue, 3.8 * k * reste, ENCRE); pinceau(ctx, cousue, 2.3 * k * reste, or); }
        const file = Math.round(17 * fenetre(ms, 500, 680));
        if (file > 0 && file < 17) pinceau(ctx, plaie.slice(Math.max(0, file - 5), Math.min(15, file + 1)), 3 * k, '#ffffff');
        for (const { dx, haut, t, d, monte } of croix) {
          const u = fenetre(ms, d, d + 500), ici = t * k * Math.min(1, u * 5) * (1 - fenetre(u, 0.65, 1));
          if (ici > 0.8 * k) signe(ctx, x + dx * k, pied - (haut + monte * sortie(u)) * k, ici);
        }
      },
    };
  },
  /** L'appel de qui encourage les siens : trois traits d'or partent de sa bouche, puis trois autres, plus grands. */
  harangue: (x, pied, { couleur, echelle: k, graine, sens }) => { const r = hasard(graine), penche = 0.05 * (r() - 0.5); return {
    dureeMs: 860,
    peindre(ctx, ms) {
      const [bx, by]: Point = [x + sens * 5 * k, pied - 33 * k], or = melange(couleur, '#ffb21e', 0.5);
      for (const [d, grand] of [[0, 1], [420, 1.4]] as const) for (const [a, l] of [[-0.66, 19], [-0.06, 25], [0.54, 18]] as const) {
        /** Large du côté de la bouche, il s'élance en pointe, puis sa base rejoint sa pointe. */
        const u = fenetre(ms, d, d + 400), de = (8 + (l + 4) * grand * fenetre(u, 0.35, 1) ** 1.5) * k, fin = (9 + l * grand * sortie(u * 1.8) + 5 * u) * k, demi = 0.17 * (1 - 0.5 * u) * grand ** 0.4;
        if (u <= 0 || fin - de < 3 * k) continue;
        const au = (b: number, e: number): Point => [bx + sens * Math.cos(a + penche + b) * e, by + Math.sin(a + penche + b) * e];
        polygone(ctx, [au(-demi, de), au(0, fin), au(demi, de)]);
        ctx.lineJoin = 'round'; ctx.lineWidth = 3.4 * k; ctx.strokeStyle = ENCRE; ctx.stroke();
        ctx.lineWidth = 0.9 * k; ctx.strokeStyle = or; ctx.stroke(); ctx.fillStyle = or; ctx.fill();
        polygone(ctx, [au(-demi * 0.5, de + k), au(0, de + (fin - de) * 0.7), au(demi * 0.2, de + k)]); ctx.fillStyle = LUMIERE; ctx.fill();
      }
    },
  }; },
  /** Le courage qui se brise : un écu paraît au-dessus de la figure, se fend d'un coup, et ses deux moitiés tombent de part et d'autre. */
  deroute: (x, pied, { couleur, echelle: k, graine, sens, sol: terre = pied }) => {
    const r = hasard(graine), fente = [0, 1, 2, 3, 4].map((i) => (i % 2 ? 1 : -1) * (1.6 + r() * 1.8)), eclats = gerbe(r, 10, { v: [80, 190], t: [1.2, 2.4], ouverture: Math.PI * 1.5, axe: -Math.PI / 2 });
    const coin = bosses(r, 9, 0.8), acier = melange(couleur, '#6c7488', 0.62), y = pied - 63 * k, CASSE = 300;
    const sueurs = Array.from({ length: 4 }, (_, i) => ({ cote: i % 2 ? 1 : -1, d: CASSE + 420 + i * 120, monte: 9 + r() * 7, loin: 10 + r() * 7 }));
    return {
      dureeMs: 1500,
      peindre(ctx, ms) {
        const pose = fenetre(ms, 0, 150), s = 0.46 * k * (0.5 + 0.5 * sortie(pose) + 0.12 * cloche(pose));
        if (ms < CASSE) { ecuEntier(ctx, x + Math.sin(ms / 14) * 1.5 * k * fenetre(ms, 150, CASSE), y, s, acier, fente, fenetre(ms, 130, 280)); return; }
        const reste = 1 - fenetre(ms, 900, 1100) ** 2;
        if (reste > 0) for (const cote of [-1, 1] as const) {
          const dure = cote < 0 ? 300 : 360, t = fenetre(ms, CASSE, CASSE + dure), saute = cloche(fenetre(ms, CASSE + dure, CASSE + dure + 170)), sol = terre + (cote < 0 ? 5 : 1) * k;
          demiEcu(ctx, cote, x + cote * (5 + 25 * sortie(t) + 3 * saute) * k, y + (sol - y) * t * t - (9 * cloche(t) * (1 - t) + 5 * saute) * k, s * reste, cote * (1.05 * t + 0.2 * saute + 0.1 * Math.sin((ms - CASSE - dure) / 60) * (ms < CASSE + dure ? 0 : 1 - fenetre(ms, CASSE + dure, CASSE + dure + 520))), 1 - 0.24 * t * t, acier, fente);
        }
        retomber(ctx, eclats, x, y, (ms - CASSE) / 1000, terre, k, melange(acier, LUMIERE, 0.35), reste);
        etoile(ctx, x, y, 11 * k * (1 - fenetre(ms, CASSE + 90, CASSE + 200) ** 2), coin, '#ffd890', 0.2);
        /** La panique : la sueur gicle de ses tempes. */
        for (const g of sueurs) { const v = fenetre(ms, g.d, g.d + 330); if (v <= 0 || v >= 1) continue; const au = (t: number): Point => [x + (sens * 5 + g.cote * (15 + g.loin * t)) * k, terre - (30 + g.monte * Math.sin(t * 2.4)) * k], pts = [au(Math.max(0, v - 0.2)), au(Math.max(0, v - 0.1)), au(v)], l = 3 * k * Math.min(1, (1 - v) * 4); pinceau(ctx, pts, l + 1.7 * k, ENCRE, true); pinceau(ctx, pts, l, '#a9c4d4', true); }
      },
    };
  },
} satisfies Record<string, FaiseurDeVisuel>;
