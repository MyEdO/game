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
  adoucie,
  anneau,
  borne,
  bosses,
  bouleDeFeu,
  brasier,
  brisee,
  cloche,
  ecuEntier,
  demiEcu,
  ENCRE,
  type Eclat,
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
const TERRE = '#9c8462';
/** Le rouge d'une coupure, celui du dégradé de l'entaille. */
const SANG = '#8a0909';
/** Les reflets verdâtres d'une fange corrompue. */
const VERT_MALADIF = '#9fd040';
/** L'ivoire d'une dent. */
const IVOIRE = '#eee2c4';
/** Le sable du sablier du Temps. */
const SABLE = '#c9b48a';
/** Une tête de bête qui charge, le front en avant, depuis la racine de sa corne. */
const TETE_BASSE: readonly Point[] = [[4, -7], [-5, -12], [-10, -14], [-20, -24], [-20, -14], [-34, -15], [-52, -9], [-44, 0], [-50, 6], [-38, 9], [-41, 16], [-26, 14], [-14, 19], [2, 30], [12, 31], [15, 24], [9, 14], [7, 2]];
/** Un cri d'effroi : le temps qu'il dure, et jusqu'où vont ses ondes, en parts du chemin de sa bouche à qui il effraie. */
const DUREE_DU_CRI = 1000, PORTEE_DU_CRI = 1.35;
/** Quand la première onde d'un cri passe sur qui se tient à la `part` du chemin jusqu'à celui qu'il vise, depuis son début. */
export const passageDuCri = (part: number): number => 740 * Math.max(0, Math.min(1, part / PORTEE_DU_CRI));
/** Les branches d'une étincelle de lumière. */
const QUATRE = [1, 1, 1, 1];
/** Le bord d'une lueur couchée au sol. */
const ROND = Array.from({ length: 12 }, () => 1);

/** Un trait de foudre le long de `pts` : sa lueur, son encre, sa teinte et son cœur blanc, large de `largeur`, d'opacité `vie`. */
function foudroyer(ctx: CanvasRenderingContext2D, pts: readonly Point[], largeur: number, couleur: string, vie = 1) {
  trace(ctx, pts, largeur * 3.2, melange(couleur, couleur, 0, 0.3 * vie));
  trace(ctx, pts, largeur + 2.6, melange(ENCRE, ENCRE, 0, 0.9 * vie));
  trace(ctx, pts, largeur, melange(couleur, LUMIERE, 0.15, vie));
  trace(ctx, pts, largeur * 0.38, melange(LUMIERE, LUMIERE, 0, vie));
}

/** Une étincelle de foudre : un éclat brisé de trois coudes, né de `r`, de `de` vers l'angle `a` sur `long`. */
const crepitement = (r: () => number, de: Point, a: number, long: number): Point[] => brisee(r, de, [de[0] + Math.cos(a) * long, de[1] + Math.sin(a) * long], 3, long * 0.3);

/** Le temps d'un éclair au point d'un contact : un trait de lumière franc dans l'axe `axe`, un plus court en travers. */
function contact(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, axe: number, vie: number) {
  if (vie <= 0) return;
  for (const [a, l, e] of [[axe, 1, 0.2], [axe + Math.PI / 2, 0.5, 0.16]]) {
    const [dx, dy] = [Math.cos(a) * rayon * l, Math.sin(a) * rayon * l], pts: Point[] = [-1, -0.5, 0, 0.5, 1].map((t) => [x + dx * t, y + dy * t]);
    pinceau(ctx, pts, rayon * e * vie, melange(LUMIERE, LUMIERE, 0, 0.95 * vie));
  }
}

/** Un éclat anguleux de rayon `t` en (`x`, `y`), tourné de `angle`. */
function eclater(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, b: readonly number[], angle: number, teinte: string) {
  if (t < 0.4) return;
  polygone(ctx, b.slice(0, 5).map((v, i): Point => { const a = angle + (i / 5) * Math.PI * 2; return [x + Math.cos(a) * v * t, y + Math.sin(a) * v * t * 0.8]; }));
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.4, t * 0.55); ctx.strokeStyle = ENCRE; ctx.stroke(); ctx.fillStyle = teinte; ctx.fill();
}

/** Où en est l'éclat `e`, `s` secondes après avoir jailli de (`x`, `y`) : en vol, ou posé là où il a touché la hauteur `sol`. */
function chuter(e: Eclat, x: number, y: number, s: number, sol: number, k: number) {
  const au = (t: number) => placeDeLEclat({ ...e, v: e.v * k }, x, y, Math.max(0, t), 460 * k);
  if (au(s)[1] < sol) return { au, pose: null };
  let [vole, touche] = [0, s];
  for (let i = 0; i < 8; i++) { const t = (vole + touche) / 2; if (au(t)[1] >= sol) touche = t; else vole = t; }
  return { au, pose: au(touche)[0] };
}

/** Des débris jaillis de (`x`, `y`), `s` secondes après : ils volent en tournant, retombent et gisent au sol autour de `pied`, à la part `reste` de leur taille. */
function retomber(ctx: CanvasRenderingContext2D, eclats: readonly Eclat[], x: number, y: number, s: number, pied: number, k: number, teinte: string, reste: number) {
  if (s <= 0) return;
  for (const e of eclats) {
    const sol = pied + Math.sin(e.a * 7) * 5 * k, { au, pose } = chuter(e, x, y, s, sol, k), [px, py] = pose === null ? au(s) : [pose, sol];
    eclater(ctx, px, py, e.t * k * reste, e.b, pose === null ? e.a + s * 14 : e.a, teinte);
  }
}

/** Des gouttes jaillies de (`x`, `y`), `s` secondes après : elles filent, retombent, et font leur tache au sol autour de `pied`. */
function gicler(ctx: CanvasRenderingContext2D, gouttes: readonly Eclat[], x: number, y: number, s: number, pied: number, k: number, teinte: string, vie: number) {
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
type FaiseurDeVisuel = (x: number, y: number, e: Required<Encre> & { sens: number; sol?: number; vers?: Point }) => Dessin;

/** Les visuels d'une phase, chacun peint au pied de la figure ou sur la case qu'il touche, par le nom que lui donne le
 *  catalogue des rendus. */
export const VISUELS = {
  /** Le feu et la fumée d'une bouche à poudre, crachés du côté `sens`. */
  'eclair-de-bouche': (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k;
    const r = hasard(graine);
    /** La fumée naît large et déchiquetée devant la bouche, puis file dans l'axe du coup. */
    const fumee = Array.from({ length: 10 }, (_, i) => ({ va: 1 + 4.9 * i + 4 * r(), h: (r() - 0.5) * (6 + i), monte: 3 + 11 * r(), t: 5.4 - 0.26 * i + 2 * r(), d: 12 * i, meurt: 560 + 300 * r(), b: bosses(r, 11, 0.7) }));
    const pointes = [0, 1, 2, 3, 4].map((i) => ({ a: (i - 2) * 0.4 + (r() - 0.5) * 0.14, l: [12, 18, 34, 18, 12][i] }));
    return {
      dureeMs: 900,
      peindre(ctx, ms) {
        nuee(ctx, fumee.map((f) => { const u = fenetre(ms, f.d, 620 + f.d), s = sortie(u); return { x: x + sens * f.va * k * s, y: y + (f.h * s - f.monte * u * u) * k, rayon: f.t * k * sortie(Math.min(1, u * 7 + 0.3)) * (1 + 0.35 * u) * (1 - 0.6 * fenetre(ms, f.meurt - 300, f.meurt) ** 2), b: f.b }; }), '#a49c90', 0.92 * (1 - fenetre(ms, 480, 900) ** 1.5));
        const flash = 1 - fenetre(ms, 50, 110) ** 2;
        if (flash < 0.3) return;
        for (const [part, teinte] of [[1, couleur], [0.55, LUMIERE]] as const) {
          polygone(ctx, [[x, y - 3.4 * k * part], ...pointes.flatMap(({ a, l }, i): Point[] => [[x + sens * Math.cos(a) * l * k * part * flash, y + Math.sin(a) * l * k * part * flash], ...(i < 4 ? [[x + sens * Math.cos(a + 0.2) * 9 * k * part * flash, y + Math.sin(a + 0.2) * 9 * k * part * flash] as Point] : [])]), [x, y + 3.4 * k * part]]);
          if (part === 1) { ctx.lineJoin = 'round'; ctx.lineWidth = 1.7 * k; ctx.strokeStyle = ENCRE; ctx.stroke(); }
          ctx.fillStyle = teinte; ctx.fill();
        }
      },
    };
  },
  /** Les volutes qui se nouent autour du lanceur et convergent vers lui. */
  canalisation: (x, y, { couleur, echelle, graine }) => {
    const k = echelle * 0.6, r = hasard(graine), coin = bosses(r, 8, 0.5), cy = y - 24 * echelle;
    const rubans = [0, 1, 2].map((i) => ({ a: (i / 3) * Math.PI * 2 + r() * 0.5, v: 50 + r() * 16, l: 11 + r() * 4 }));
    /** Trois rubans d'un seul tenant, effilés aux deux bouts, s'enroulent vers sa poitrine : leur moitié du fond passe derrière lui, l'autre devant. */
    const tourner = (ctx: CanvasRenderingContext2D, ms: number, devant: boolean) => {
      const u = fenetre(ms, 0, 620), nait = Math.min(1, 0.35 + ms / 160);
      if (u >= 1) return;
      ctx.save(); ctx.beginPath(); ctx.rect(x - 200 * k, devant ? cy : cy - 200 * k, 400 * k, 200 * k); ctx.clip();
      for (const f of rubans) {
        const tour = f.a + u * 5, au = (s: number): Point => { const t = tour - s * 3 * nait, d = f.v * k * (1 - u * u * 0.96) * (0.5 + 0.66 * s); return [x + Math.cos(t) * d, cy + Math.sin(t) * d * 0.46]; };
        const fil = Array.from({ length: 26 }, (_, i) => au(1 - i / 25)), l = f.l * k * (1 - 0.55 * u);
        pinceau(ctx, fil, l + 3 * k, ENCRE); pinceau(ctx, fil, l, melange(couleur, LUMIERE, 0.15)); pinceau(ctx, fil.slice(4, 24), l * 0.42, melange(couleur, LUMIERE, 0.8));
      }
      ctx.restore();
    };
    return {
      dureeMs: 760,
      derriere(ctx, ms) {
        const rayon = 52 * k * (1 - sortie(fenetre(ms, 0, 620)));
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
        etoile(ctx, x, cy, (10 * sortie(fenetre(ms, 120, 480)) + 20 * sortie(fenetre(ms, 540, 590))) * k * (1 - fenetre(ms, 610, 750) ** 1.6), coin, couleur, ms < 540 ? ms / 200 : 0);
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
  'eclat-magique': (x, y, { couleur, echelle: k, graine }) => {
    const r = hasard(graine);
    const rais = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * Math.PI * 2 + (r() - 0.5) * 0.34, l: (i % 3 ? 20 : 40) + r() * 14, w: (i % 3 ? 3.4 : 6.4) + r() * 1.6, vrille: (r() - 0.5) * 0.16, d: r() * 60 }));
    const poussieres = gerbe(r, 16, { v: [40, 120], t: [0.9, 2.2] }), coeur = bosses(r, 9, 0.3);
    const runes = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, forme: [0, 1, 2].map(() => [(r() - 0.5) * 6, (r() - 0.5) * 6] as const) }));
    return {
      dureeMs: 800,
      peindre(ctx, ms) {
        const cy = y - CORPS * k, vie = 1 - fenetre(ms, 420, 800);
        /** Au sol, le cercle du sort et ses signes. */
        const cercle = sortie(fenetre(ms, 0, 260)), clair = melange(couleur, LUMIERE, 0.35), tour = ms / 900, mince = vie ** 0.7;
        if (vie > 0) anneau(ctx, x, y, 30 * k * cercle, 0.42, [[3.4 * k * mince, ENCRE], [1.7 * k * mince, clair]]);
        for (const { a, forme } of runes) {
          const [rx, ry] = [x + Math.cos(a + tour) * 23 * k * cercle, y + Math.sin(a + tour) * 23 * 0.42 * k * cercle];
          trace(ctx, forme.map(([dx, dy]): Point => [rx + dx * k, ry + dy * 0.6 * k]), 1.3 * k * vie, clair);
        }
        /** L'éclat : des langues de lumière qui se tordent, longues et courtes, minces au départ et à la pointe. */
        for (const [bord, teinte] of [[2.6 * k, ENCRE], [0, melange(couleur, LUMIERE, 0.2)], [-3 * k, LUMIERE]] as const) for (const e of rais) {
          const [de, a] = [sortie(fenetre(ms, 150 + e.d, 560 + e.d)), sortie(fenetre(ms, e.d * 0.5, 190 + e.d))], fin = 1 - fenetre(ms, 240 + e.d, 620 + e.d);
          if (a - de < 0.04 || fin <= 0) continue;
          const pts = Array.from({ length: 7 }, (_, i): Point => { const s = de + ((a - de) * i) / 6, t = e.a + e.vrille * s * s, d = (5 + e.l * s) * k; return [x + Math.cos(t) * d, cy + Math.sin(t) * d * 0.85]; });
          const large = Math.min(e.w * fin, e.l * (a - de) * 0.3) * k, marge = bord * Math.min(1, large / (2.4 * k));
          if (large + marge > 0.3) pinceau(ctx, pts, large + marge, teinte);
        }
        for (const p of poussieres) { const [px, py] = placeDeLEclat({ ...p, v: p.v * k }, x, cy, ms / 1000, 40 * k); tache(ctx, px, py, p.t * k * vie, p.b, melange(couleur, LUMIERE, 0.65)); }
        etoile(ctx, x, cy, 15 * k * (1 - fenetre(ms, 40, 260)), coeur, couleur, 0.2);
      },
    };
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
        for (const g of grains) { const v = fenetre(ms, 200 + g.d, 680 + g.d); etoile(ctx, x + g.dx * k, y - (4 + g.h * v) * k, g.t * 1.7 * k * cloche(v), QUATRE, couleur, Math.PI / 2); }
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
  /** L'arme qui passe sans toucher : l'air qu'elle fend, un croissant au large de la figure, par-dessus sa tête et derrière elle, et deux filets qui le suivent. */
  sillage: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const r = hasard(graine), y = pied - CORPS * k, air = melange(couleur, LUMIERE, 0.45), ombre = melange(couleur, ENCRE, 0.35), N = 30;
    const arcs = [{ rayon: 46, l: 9, d: 0 }, { rayon: 36.8 + 1.4 * r(), l: 1.8, d: 45 }, { rayon: 53.3 + 1.4 * r(), l: 1.6, d: 70 }];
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
    /** Deux étoiles trapues qui se succèdent ; des lignes de force inégales ; une bouffée de poussière chassée du vêtement. */
    const coins = [0, 1].map(() => bosses(r, 7, 0.5)), lignes = Array.from({ length: 7 }, (_, i) => ({ a: (sens > 0 ? 0 : Math.PI) + (i / 6 - 0.5) * 3.6 + (r() - 0.5) * 0.3, l: 9 + r() * 15, t: 2.4 + r() * 1.6, d: r() * 50 }));
    const bouffees = Array.from({ length: 8 }, (_, i) => ({ a: (sens > 0 ? 0 : Math.PI) + (r() - 0.5) * 2.6, v: 13 + 2.4 * i, t: 4.6 + r() * 3.2, monte: 3 + r() * 5, b: bosses(r, 11, 0.5) }));
    return {
      dureeMs: 620,
      peindre(ctx, ms) {
        const v = fenetre(ms, 60, 620);
        if (v > 0) nuee(ctx, bouffees.map((b) => ({ x: x + Math.cos(b.a) * (6 + b.v * sortie(v)) * k, y: y + (Math.sin(b.a) * b.v * 0.7 * sortie(v) - b.monte * v * v) * k, rayon: b.t * k * (0.5 + 0.55 * sortie(v)), b: b.b })), melange(TERRE, LUMIERE, 0.35), 1 - fenetre(v, 0.2, 0.75) ** 1.5);
        for (const l of lignes) {
          const u = fenetre(ms, 30 + l.d, 250 + l.d), de = (11 + 26 * sortie(u)) * k, fin = de + l.l * k * (1 - u * u);
          if (u > 0 && u < 1) { const pts = [0, 0.3, 0.7, 1].map((t): Point => [x + Math.cos(l.a) * (fin + (de - fin) * t), y + Math.sin(l.a) * (fin + (de - fin) * t)]); pinceau(ctx, pts, (l.t + 1.8) * k * (1 - u * 0.7), ENCRE); pinceau(ctx, pts, l.t * 0.8 * k * (1 - u * 0.7), LUMIERE); }
        }
        const eclate = ms < 80, taille = eclate ? 15 + 5 * sortie(fenetre(ms, 0, 50)) : ms < 250 ? 19 * (1 - fenetre(ms, 130, 300) ** 1.5) : 0;
        etoile(ctx, x, y, taille * k, coins[eclate ? 0 : 1], '#e8b050', 0.4 * sens + (eclate ? 0 : 0.5) + ms / 900);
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
  /** Une lumière blanche aveuglante : ses rais, son cœur éclatant et un anneau qui chatoie. LDB 48 l.302 */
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
  /** Une poussière d'or lourde qui tombe comme neige, sa lueur chaude, et qui se dépose en patine. VDM 05 l.134 */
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
  /** Une brume grise et opaque qui rampe au ras du sol. VDM 08 l.124 */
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
  /** Trois griffes d'ambre qui lacèrent la cible, l'éclair du contact et leurs filaments rouge orangé. LDB 48 l.88, VDM 11 l.136 */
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
  /** Des ronces vertes hérissées d'épines qui jaillissent du sol autour de la cible. LDB 48 l.747 */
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
  /** Des bandes de suaire violettes qui s'enroulent autour d'elle et se resserrent. VDM 09 l.130, LDB 48 l.501 */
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
  /** Une fange sombre et stagnante qui sourd du sol, et ses bulles. LDB 45 l.111 */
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
  /** Le sol qui s'ouvre en une gueule de crocs et se referme sur la cible, et la gerbe rouge. ADE II 02 l.842 */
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
    const gouttes = gerbe(r, 12, { v: [50, 120], t: [1, 2], ouverture: 2.4, axe: -Math.PI / 2, d: [60, 620] });
    return {
      dureeMs: 1250,
      derriere(ctx, ms) {
        const cri = Math.max(cloche(fenetre(ms, 60, 420)), cloche(fenetre(ms, 430, 860)));
        const sort = sortie(fenetre(ms, 0, 130)) * (1 - fenetre(ms, 900, 1200) ** 2);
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
          const u = fenetre(ms, i * 90, i * 90 + 740), rayon = PORTEE_DU_CRI * u * loin + 9 * k + Math.sin(ms / 13 + graine) * 0.9 * k, gros = Math.min(1, u * 5 + 0.3) * (1 - u ** 3) ** 0.7 * k;
          if (u <= 0 || u >= 1) continue;
          for (const [recul, l, demi] of [[6, 1.1, 0.4], [0, 2.6, 0.62]]) if (l * gros >= 0.4 && rayon > recul * k) tirer(ctx, Array.from({ length: N + 1 }, (_, j) => au(((2 * j) / N - 1) * (demi - 0.12 * u), rayon - recul * k)), l * gros);
        }
        /** Il jaillit de sa gueule. */
        for (const a of [-0.75, -0.4, 0, 0.4, 0.75]) { const u = fenetre(ms, 0, 260); if (u < 1) tirer(ctx, [0, 0.33, 0.66, 1].map((s) => au(a, (2 + 16 * u + s * 15 * (1 - u)) * k)), 3 * k * (1 - u), pinceau); }
      },
      peindre() {},
    };
  },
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
  /** Quatre griffures parallèles qui lacèrent la cible en diagonale, et leur sang, qui part avec le coup. */
  griffures: (x, pied, { couleur, echelle: k, graine, sens }) => {
    const y = pied - CORPS * k, r = hasard(graine), penche = 0.75 + r() * 0.2, [dx, dy] = [sens * Math.cos(penche), Math.sin(penche)];
    /** Quatre entailles fines, d'un seul coup de patte, qui ne sortent pas du corps. */
    const traits = [-1.5, -0.5, 0.5, 1.5].map((o) => {
      const long = (21 - Math.abs(o) * 4 + r() * 3) * k, [ox, oy] = [x + sens * k + o * 4.8 * k * dy * sens - dx * long * 0.5, y + 3 * k - o * 4.8 * k * dx * sens - dy * long * 0.5];
      return Array.from({ length: 12 }, (_, i): Point => { const s = i / 11, creux = Math.sin(s * Math.PI) * 2.6 * k * sens; return [ox + dx * long * s - dy * creux, oy + dy * long * s + dx * creux]; });
    });
    /** Du bout de chaque entaille partent une ou deux gouttes, chacune à son heure. */
    const gouttes = traits.map((_, i) => gerbe(r, 1 + (i % 2), { v: [50, 150], t: [1, 1.9], ouverture: 0.8, axe: Math.atan2(dy * 0.35, dx) - sens * 0.2 })), departs = traits.map((_, i) => 60 + ((i * 2) % 3) * 45 + r() * 25);
    return {
      dureeMs: 640,
      peindre(ctx, ms) {
        traits.forEach((pts, i) => {
          const d = i * 9, p = pts.slice(0, Math.max(3, Math.ceil(12 * sortie(fenetre(ms, d - 30, d + 60))))), ferme = 1 - fenetre(ms, 230 + i * 20, 380 + i * 20);
          if (ferme <= 0) return;
          const l = (ms < d + 70 ? 4 : 3 * (0.45 + 0.55 * (1 - fenetre(ms, 130, 330)))) * ferme;
          pinceau(ctx, p, (l + 1.7 * ferme) * k, ENCRE);
          pinceau(ctx, p, l * k, ms < d + 70 ? LUMIERE : melange(SANG, couleur, 0.35));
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
  dissipation: (x, pied, { couleur, echelle: k, graine }) => {
    const y = pied - CORPS * k * 1.1;
    const r = hasard(graine);
    /** Huit morceaux d'un sceau : chacun son arc de cercle et sa branche. */
    const HUITIEME = Math.PI / 4, morceaux = Array.from({ length: 8 }, (_, i) => ({ a: i * HUITIEME, va: 6 + r() * 34, tourne: (r() - 0.5) * 8, tombe: 14 + r() * 58 }));
    const grains = gerbe(r, 16, { v: [16, 60], t: [0.9, 2], d: [0, 160] }), fumees = gerbe(r, 9, { v: [2, 11], t: [5, 9] }), CASSE = 330, R = 19;
    return {
      dureeMs: 1100,
      peindre(ctx, ms) {
        const casse = fenetre(ms, CASSE, 900), vie = 1 - fenetre(ms, 560, 900), ouvre = sortie(fenetre(ms, 0, 150)), faiblit = ms > 170 && ms < CASSE ? 0.55 + 0.45 * Math.sign(Math.sin(ms / 17)) : 1, tour = ms / 700, teinte = melange(couleur, '#8a8480', 0.7 * casse);
        if (casse > 0) nuee(ctx, fumees.map((f) => ({ x: x + Math.cos(f.a) * f.v * k * sortie(casse), y: y + Math.sin(f.a) * f.v * k * 0.9 - (12 + 26 * casse) * k, rayon: f.t * k * (0.4 + casse) * (1 - 0.5 * casse), b: f.b })), '#8a8480', 1 - fenetre(casse, 0.4, 1));
        if (vie > 0) for (const [large, encre] of [[3.8 * vie, ENCRE], [1.9 * vie, melange(teinte, faiblit < 1 ? ENCRE : LUMIERE, 0.3)]] as const) for (const m of morceaux) {
          const milieu = m.a + tour + HUITIEME / 2, [dx, dy] = [Math.cos(milieu) * m.va * sortie(casse), Math.sin(milieu) * m.va * sortie(casse) + m.tombe * casse * casse], [cx, cy] = [Math.cos(milieu) * R * 0.8, Math.sin(milieu) * R * 0.8], pivot = m.tourne * casse;
          const au = (a: number, rayon: number): Point => { const [px, py] = [Math.cos(a + tour) * rayon * ouvre - cx, Math.sin(a + tour) * rayon * ouvre - cy]; return [x + (cx + dx + px * Math.cos(pivot) - py * Math.sin(pivot)) * k, y + (cy + dy + px * Math.sin(pivot) + py * Math.cos(pivot)) * k]; };
          trace(ctx, Array.from({ length: 9 }, (_, i) => au(m.a + (i / 8) * HUITIEME, R)), large * k, encre);
          trace(ctx, [au(m.a, R * 0.86), au(m.a + HUITIEME / 2, R * 0.42), au(m.a + HUITIEME, R * 0.86)], large * 0.8 * k, encre);
        }
        if (casse > 0) for (const g of grains) { const v = fenetre(ms, CASSE + g.d, CASSE + 420 + g.d); if (v > 0 && v < 1) tache(ctx, x + Math.cos(g.a) * (R * 0.6 + g.v * sortie(v)) * k, y + (Math.sin(g.a) * (R * 0.6 + g.v * sortie(v)) + 24 * v * v) * k, g.t * k * (1 - v), g.b, melange(couleur, LUMIERE, 0.3), ENCRE); }
        contact(ctx, x, y, 20 * k, 0.6, (ms >= CASSE ? 1 : 0) - fenetre(ms, CASSE, CASSE + 80));
      },
    };
  },
} satisfies Record<string, FaiseurDeVisuel>;

/** Le nom d'un visuel du kit. */
export type NomDeVisuel = keyof typeof VISUELS;

// ─── La vignette d’un geste ───────────────────────────────────────────────────────────────────────────────────

/** La chasse moyenne d'une lettre du cartouche, en tailles de sa police. */
const LARGEUR_D_UNE_LETTRE = 0.55;

/** Le nom d'un geste au-dessus de la figure dont le pied est en (`x`, `pied`) : `texte` en lettres claires de sa teinte, cernées
 *  d'encre, souligné d'un coup de pinceau ; il se pose, monte un peu et s'efface. */
export function vignetteDuGeste(x: number, pied: number, texte: string, { couleur, echelle: k = 1, graine = 1 }: Encre): Dessin {
  const r = hasard(graine);
  const ecarts = Array.from({ length: 7 }, () => (r() - 0.5) * 1.6);
  const taille = Math.round(14 * k);
  const dureeMs = 1700;
  return {
    dureeMs,
    peindre(ctx, ms) {
      const pose = sortie(fenetre(ms, 0, 180));
      const vie = 1 - fenetre(ms, 1250, dureeMs);
      if (pose <= 0 || vie <= 0) return;
      const y = pied - 100 * k - 10 * k * sortie(fenetre(ms, 0, dureeMs));
      ctx.font = `600 ${taille}px Spectral, Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const demi = (texte.length * taille * LARGEUR_D_UNE_LETTRE / 2 + 6 * k) * pose, trait = Array.from({ length: 7 }, (_, i): Point => [x - demi + (2 * demi * i) / 6, y + 8.5 * k + ecarts[i] * k]);
      pinceau(ctx, trait, 4.4 * k, melange(ENCRE, ENCRE, 0, 0.8 * vie));
      pinceau(ctx, trait, 2.2 * k, melange(couleur, LUMIERE, 0.2, vie));
      ctx.globalAlpha = pose * vie;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.6 * k;
      ctx.strokeStyle = ENCRE;
      ctx.strokeText(texte, x, y);
      ctx.fillStyle = melange(couleur, LUMIERE, 0.72);
      ctx.fillText(texte, x, y);
      ctx.globalAlpha = 1;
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
    if (u < 1) pinceau(ctx, traine(de, vers, u, h, 0.18), 2 * k, melange(LUMIERE, LUMIERE, 0, 0.35), true);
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
    ctx.fillStyle = '#c3c9d2';
    polygone(ctx, [[5.5 * k, 0], [-1.5 * k, -2.4 * k], [-1.5 * k, 2.4 * k]]);
    ctx.lineWidth = 1.2 * k;
    ctx.strokeStyle = ENCRE;
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = couleur;
    for (const s of [-1, 1]) {
      polygone(ctx, [[-long * k, 0], [-long * k + 5 * k, 0], [-long * k - 1.5 * k, s * 3 * k]]);
      ctx.fill();
      ctx.strokeStyle = ENCRE;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.restore();
  },
});

/** Un corps qui vole en tournant (`tours`), peint par `corps` à sa place, et sa traîne de fumée (`fumee`). */
const corps = (peindre: (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, k: number, couleur: string, b: readonly number[]) => void, tours: number, fumee: boolean, claire = false): FaiseurDeProjectile =>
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

/** Ce qui vole d'un point à un autre, par le nom que lui donne le catalogue des rendus. */
export const PROJECTILES = {
  fleche: trait(22, 1.5),
  carreau: trait(15, 2.2),
  balle: (de, vers, { couleur, echelle: k, dureeMs, cloche: h, graine }) => {
    const r = hasard(graine);
    const fumee = gerbe(r, 4, { v: [14, 34], t: [4, 7], ouverture: 1.4, axe: Math.atan2(vers[1] - de[1], vers[0] - de[0]) });
    return {
      dureeMs,
      peindre(ctx, ms) {
        const u = ms / dureeMs;
        const v = fenetre(ms, 0, dureeMs);
        nuee(ctx, fumee.map((f) => { const [px, py] = placeDeLEclat(f, de[0], de[1], v * 0.8, -30); return { x: px, y: py, rayon: f.t * k * (0.6 + v), b: f.b }; }), '#7a746a', 1 - v);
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
    tache(ctx, x, y, 5 * k, b, '#a89c86', ENCRE, a);
  }, 2, false, true),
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
    if (passe === 0 && b[3] > 1) nuee(ctx, [{ x, y: y - taille * (1.6 - vie), rayon: taille * (1.4 - vie * 0.6), b }], '#4a443c', Math.min(1, (1 - vie) * 2.2) * 0.8);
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
    if (passe === 0) tache(ctx, x, y, t + 1.8, b, melange(couleur, ENCRE, 0.7, 0.75 * fond));
    else if (passe === 1) tache(ctx, x, y, t, b, melange(couleur, '#d8d0c0', 0.3 + 0.4 * (1 - vie), fond));
    else tache(ctx, x - t * 0.15, y - t * 0.3, t * 0.5, b, melange(couleur, LUMIERE, 0.6, 0.6 * fond));
  }, 3, 30),
} satisfies Record<string, FaiseurDeProjectile>;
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

/** Le temps que retombe la poussière d'une foulée, en millisecondes, et l'écart de deux foulées. */
const VIE_D_UNE_FOULEE = 620, FOULEE_MS = 210;
/** Ce que lève chaque foulée d'un coureur le long de `chemin`, parcouru d'un pas égal en `dureeMs`, à la `force` de sa course : un peu
 *  de poussière rejetée derrière lui, et deux mottes. */
function sousLesPas(chemin: readonly Point[], dureeMs: number, k: number, r: () => number, force: number): Dessin['peindre'] {
  const le = leLongDe(chemin), length = Math.max(2, Math.round(dureeMs / FOULEE_MS)), foulees = Array.from({ length }, (_, i) => {
    const { place, cap: axe } = le((i + 0.35) / length), [x, y] = ecarte(place, axe, (i % 2 ? 4 : -4) * k), arriere = Math.atan2(Math.sin(axe) * -0.5 - 0.5, -Math.cos(axe));
    return { ne: ((i + 0.35) / length) * dureeMs, x, y, nuees: gerbe(r, 6, { v: [14, 62], t: [2, 3.8], ouverture: 0.7, axe: arriere }).map((g, j) => ({ ...g, cote: (j - 2.5) * 2.6 })), mottes: gerbe(r, 2, { v: [60, 130], t: [0.7, 1.4], ouverture: 0.8, axe: arriere }) };
  });
  return (ctx, ms) => {
    for (const { ne, x, y, nuees, mottes } of foulees) {
      const v = fenetre(ms, ne, ne + VIE_D_UNE_FOULEE), s = (v * VIE_D_UNE_FOULEE) / 1000;
      if (v <= 0 || v >= 1) continue;
      nuee(ctx, nuees.map((g) => { const [px, py] = placeDeLEclat({ ...g, v: g.v * k * force }, x, y, s, -6 * k); return { x: px + g.cote * k * force, y: y + (py - y) * 0.6, rayon: g.t * k * force * (0.6 + 0.8 * sortie(v)), b: g.b }; }), melange(SABLE, TERRE, 0.45), 1 - v);
      for (const m of mottes) {
        const [px, py] = placeDeLEclat({ ...m, v: m.v * k * force }, x, y, s, 420 * k);
        if (py <= y + 3 * k) tache(ctx, px, py, m.t * k * force, m.b, melange(TERRE, ENCRE, 0.5));
      }
    }
  };
}

type FaiseurDeTrainee = (chemin: readonly Point[], p: Required<Parcours>) => Dessin;

/** Les traînées d'un déplacement, peintes le long du chemin de la figure (de pied en pied) tant qu'elle le parcourt, par
 *  le nom que leur donne le catalogue des rendus ; chacune s'éteint après l'arrivée. */
export const TRAINEES = {
  /** La poussière que lèvent, l'un après l'autre, les talons d'une Course. LDB 15 l.39-41 */
  'poussiere-de-course': (chemin, { echelle: k, graine, dureeMs }) => {
    const peindre = sousLesPas(chemin, dureeMs, k, hasard(graine), 0.8);
    return { dureeMs: dureeMs + VIE_D_UNE_FOULEE, peindre };
  },
  /** L'élan d'une Charge : la terre qu'arrache chacun de ses pas, et celle que son arrêt pousse devant lui. LDB 15 l.33-37 */
  'elan-de-charge': (chemin, { echelle: k, graine, dureeMs }) => {
    const r = hasard(graine), pas = sousLesPas(chemin, dureeMs, k, r, 1.25), { place: [x, y], cap: axe } = leLongDe(chemin)(1);
    const nuees = gerbe(r, 7, { v: [50, 130], t: [5, 9], ouverture: 1.5, axe }), mottes = gerbe(r, 8, { v: [80, 170], t: [0.9, 1.9], ouverture: 1.7, axe: axe * 0.5 - Math.PI / 4 });
    return {
      dureeMs: dureeMs + VIE_D_UNE_FOULEE,
      peindre(ctx, ms) {
        pas(ctx, ms);
        const v = fenetre(ms, dureeMs - 40, dureeMs + VIE_D_UNE_FOULEE), s = (v * (VIE_D_UNE_FOULEE + 40)) / 1000;
        if (v <= 0 || v >= 1) return;
        nuee(ctx, nuees.map((g) => { const [px, py] = placeDeLEclat({ ...g, v: g.v * k }, x, y, s, -8 * k); return { x: px, y: py, rayon: g.t * k * (0.6 + sortie(v)), b: g.b }; }), melange(SABLE, TERRE, 0.45), 1 - v);
        for (const m of mottes) {
          const [px, py] = placeDeLEclat({ ...m, v: m.v * k }, x, y - 2 * k, s, 420 * k);
          if (py <= y + 5 * k) tache(ctx, px, py, m.t * k, m.b, melange(TERRE, ENCRE, 0.5));
        }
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
   *  durée jusqu'à son retrait, et une fois, immobile, quand l'écran demande à réduire le mouvement. Il commence à l'âge
   *  `depuis`, et appelle `auBout` quand sa durée l'a retiré. */
  poser(dessin: Dessin, enBoucle?: boolean, suite?: { depuis?: number; auBout?: () => void }): () => void;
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
export function calqueDEffets(hote: HTMLElement, { x, y, largeur, hauteur }: Boite, finesse: number, rang = 3000): CalqueDEffets {
  const toile = document.createElement('canvas');
  toile.className = 'calque-d-effets';
  toile.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${largeur}px;height:${hauteur}px;pointer-events:none;z-index:${rang}`;
  hote.append(toile);
  const ctx = toile.getContext('2d')!;
  const actifs: { dessin: Dessin; debut: number; enBoucle: boolean; auBout?: () => void }[] = [];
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
      const { dessin, debut, enBoucle, auBout } = actifs[i];
      if (enBoucle || horloge - debut <= dessin.dureeMs) continue;
      actifs.splice(i, 1);
      auBout?.();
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
    poser(dessin, enBoucle = false, { depuis = 0, auBout } = {}) {
      const reduit = mouvementReduit();
      if (reduit && !enBoucle) return () => {};
      if (boucle) avancer();
      const actif = { dessin, debut: horloge - depuis, enBoucle, ...(auBout ? { auBout } : {}) };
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
