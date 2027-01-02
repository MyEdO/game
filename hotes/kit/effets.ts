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
  borne,
  bosses,
  brisee,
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
} from './peinture';
import { VISUELS_DE_L_IMPACT } from './visuelsDeLImpact';
import { VISUELS_DU_SORT_ET_DE_LA_BETE } from './visuelsDuSort';
import {
  corps,
  crepitement,
  type Dessin,
  type Encre,
  enVol,
  type FaiseurDeProjectile,
  type FaiseurDeVisuel,
  foudroyer,
  type Point,
  SABLE,
  TERRE,
  traine,
} from './encre';

/** Les visuels d'une phase, chacun peint au pied de la figure ou sur la case qu'il touche, par le nom que lui donne le
 *  catalogue des rendus. */
export const VISUELS = {
  ...VISUELS_DE_L_IMPACT,
  ...VISUELS_DU_SORT_ET_DE_LA_BETE,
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
  const milieu = texte.length / 2;
  const coupe = texte.length <= 21 ? -1 : [...texte.matchAll(/ /g)].reduce((proche, { index }) => Math.abs(index - milieu) < Math.abs(proche - milieu) ? index : proche, -1);
  const lignes = coupe < 0 ? [texte] : [texte.slice(0, coupe), texte.slice(coupe + 1)];
  const longueur = Math.max(...lignes.map((l) => l.length));
  const dureeMs = 1700;
  return {
    dureeMs,
    peindre(ctx, ms) {
      const pose = sortie(fenetre(ms, 0, 180));
      const vie = 1 - fenetre(ms, 1250, dureeMs);
      if (pose <= 0 || vie <= 0) return;
      const y = pied - 100 * k - 10 * k * sortie(fenetre(ms, 0, dureeMs));
      ctx.font = `700 ${taille}px "Alegreya Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const demi = (longueur * taille * LARGEUR_D_UNE_LETTRE / 2 + 6 * k) * pose, trait = Array.from({ length: 7 }, (_, i): Point => [x - demi + (2 * demi * i) / 6, y + 8.5 * k + ecarts[i] * k]);
      pinceau(ctx, trait, 4.4 * k, melange(ENCRE, ENCRE, 0, 0.8 * vie));
      pinceau(ctx, trait, 2.2 * k, melange(couleur, LUMIERE, 0.2, vie));
      ctx.globalAlpha = pose * vie;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.6 * k;
      ctx.strokeStyle = ENCRE;
      ctx.fillStyle = melange(couleur, LUMIERE, 0.72);
      lignes.forEach((ligne, i) => {
        const haut = y - (lignes.length - 1 - i) * taille * 1.15;
        ctx.strokeText(ligne, x, haut);
        ctx.fillText(ligne, x, haut);
      });
      ctx.globalAlpha = 1;
    },
  };
}
/** Le cap d'un vol à la part `u` (radians). */
const cap = (de: Point, vers: Point, u: number, h: number) => {
  const [ax, ay] = enVol(de, vers, Math.max(0, u - 0.01), h);
  const [bx, by] = enVol(de, vers, Math.min(1, u + 0.01), h);
  return Math.atan2(by - ay, bx - ax);
};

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
    const b = bosses(r, 7, 0.4), phase = r() * 2 * Math.PI;
    const reflet = melange(couleur, LUMIERE, 0.65);
    return {
      dureeMs,
      peindre(ctx, ms) {
        const u = ms / dureeMs;
        const longueur = Math.min(0.35, u), q = traine(de, vers, u, h, longueur, 17);
        pinceau(ctx, q, 9.5 * k, ENCRE, true);
        pinceau(ctx, q, 7 * k, couleur, true);
        pinceau(ctx, q.slice(5), 3 * k, reflet, true);
        /** Deux fils se croisent autour du trait et s'enroulent à sa pointe. */
        const ecarts = q.map((_, i): Point => {
          const v = i / (q.length - 1), a = cap(de, vers, u - (1 - v) * longueur, h);
          const d = 13 * k * (1 - v) * Math.min(1, u * 8) * Math.sin(phase + ms / 55 + v * 7);
          return [-d * Math.sin(a), d * Math.cos(a)];
        });
        for (const sens of [-1, 1]) {
          const fil = q.map(([px, py], i): Point => [px + sens * ecarts[i][0], py + sens * ecarts[i][1]]);
          pinceau(ctx, fil, 3 * k, ENCRE);
          pinceau(ctx, fil, 1.65 * k, reflet);
        }
        const [x, y] = enVol(de, vers, u, h);
        tache(ctx, x, y, 6 * k, b, melange(couleur, LUMIERE, 0.4), ENCRE, ms / 40);
        tache(ctx, x, y, 2.8 * k, b, LUMIERE, '', ms / 30);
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
 *  de sa durée si les temps par segment sont connus, de sa longueur sinon. */
function leLongDe(chemin: readonly Point[], durees?: readonly number[]): (u: number) => { place: Point; cap: number } {
  const longueurs = durees ?? chemin.slice(1).map((p, i) => Math.hypot(p[0] - chemin[i][0], p[1] - chemin[i][1]));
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

/** Ce que lève chaque foulée d'un coureur le long de `chemin`, parcouru en `dureeMs`, à la `force` de sa course : un peu
 *  de poussière rejetée derrière lui, et deux mottes. */
function sousLesPas(chemin: readonly Point[], dureeMs: number, k: number, r: () => number, force: number, durees?: readonly number[]): Dessin['peindre'] {
  const le = leLongDe(chemin, durees), length = Math.max(2, Math.round(dureeMs / FOULEE_MS)), foulees = Array.from({ length }, (_, i) => {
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

type FaiseurDeTrainee = (chemin: readonly Point[], p: Required<Parcours> & { durees?: readonly number[] }) => Dessin;

/** Les traînées d'un déplacement, peintes le long du chemin de la figure (de pied en pied) tant qu'elle le parcourt, par
 *  le nom que leur donne le catalogue des rendus ; chacune s'éteint après l'arrivée. */
export const TRAINEES = {
  /** La poussière que lèvent, l'un après l'autre, les talons d'une Course. LDB 15 l.39-41 */
  'poussiere-de-course': (chemin, { echelle: k, graine, dureeMs, durees }) => {
    const peindre = sousLesPas(chemin, dureeMs, k, hasard(graine), 0.8, durees);
    return { dureeMs: dureeMs + VIE_D_UNE_FOULEE, peindre };
  },
  /** L'élan d'une Charge : la terre qu'arrache chacun de ses pas, et celle que son arrêt pousse devant lui. LDB 15 l.33-37 */
  'elan-de-charge': (chemin, { echelle: k, graine, dureeMs, durees }) => {
    const r = hasard(graine), pas = sousLesPas(chemin, dureeMs, k, r, 1.25, durees), { place: [x, y], cap: axe } = leLongDe(chemin)(1);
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
   *  LDB 62 l.270-272 */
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
