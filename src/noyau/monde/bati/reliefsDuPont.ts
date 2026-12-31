/** LES RELIEFS DU PONT D'UBERSREIK : l'ancêtre casqué des clefs et des piles, la hache et le marteau croisés de la pile centrale, les tresses et les
 *  treillis. Chacun se taille au ciseau dans une dalle, en hauteurs sur un quadrillage. Repère de la face, le même des deux côtés : `u` à droite,
 *  `v` en montant, la saillie vers le fleuve (m). MyEdO/game#7949 */
import { patine, type PointDeBati, type UvDeBati } from './atelier';

/** Ce que les reliefs demandent à l'atelier. */
export interface Tailleur {
  face(m: string, c: number, points: readonly PointDeBati[], u: number, v: number, uv?: readonly UvDeBati[]): void;
  box(x: number, y: number, s: number, w: number, h: number, d: number, m: string, c: number, echelle?: number): void;
}
/** La dalle à tailler : son côté du pont, son milieu et son pied, le nu du mur, ses dimensions et le pas du ciseau. */
interface Dalle { cote: number; s: number; y: number; x: number; w: number; h: number; pas: number }
/** Ce que le ciseau laisse en (`u`, `v`) : une saillie, et le bronze où il est rapporté. */
type Taille = (u: number, v: number) => { p: number; bronze?: boolean };

const { PI, abs, cos, exp, floor, hypot, max, min, round, sin, sqrt } = Math, DEUX = [-1, 1] as const;
const GRANIT = 0x7d8385, BRONZE = 0x8a6b3f, VERDET = 0x55786a, MOTIF_M = 3.45;

const lisse = (a: number, b: number, t: number) => { const k = min(1, max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** La teinte à `t` de `a` vers `b`. */
const melange = (a: number, b: number, t: number) => [16, 8, 0].reduce((c, d) => c | (round(((a >> d) & 255) * (1 - t) + ((b >> d) & 255) * t) << d), 0);
/** Une bosse ronde de demi-axes `a` et `b`. */
const bosse = (u: number, v: number, a: number, b: number) => sqrt(max(0, 1 - (u / a) ** 2 - (v / b) ** 2));
/** La saillie `p` d'une pièce plate au bord abattu sur `biseau`, à la distance signée `d` de son contour. */
const piece = (d: number, p: number, biseau: number) => p * lisse(0, biseau, -d);
const boite = (u: number, v: number, a: number, b: number) => { const x = abs(u) - a, y = abs(v) - b; return hypot(max(x, 0), max(y, 0)) + min(max(x, y), 0); };

/** Taille `forme` dans la `dalle`. Le creux s'encrasse et l'arête s'use ; le bronze verdit où l'eau séjourne. */
function tailler(t: Tailleur, { cote, s, y, x, w, h, pas }: Dalle, forme: Taille) {
  const n = round(w / pas), m = round(h / pas), au = (i: number, j: number) => ({ u: (i / n - 0.5) * w, v: (j / m) * h });
  const grille = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n + 1 }, (__, i) => {
    const { u, v } = au(i, j);
    // Le tour de la dalle rentre dans le mur.
    return i % n && j % m ? forme(u, v) : { p: -0.2 };
  }));
  const point = (i: number, j: number): PointDeBati => { const { u, v } = au(i, j); return [cote * (x + grille[j][i].p), y + v, s - cote * u]; };
  const p = (i: number, j: number) => grille[min(m, max(0, j))][min(n, max(0, i))].p;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, ici = coins.reduce((a, [k, l]) => a + p(k, l) / 4, 0);
    const autour = (p(i - 2, j) + p(i + 3, j) + p(i, j - 2) + p(i, j + 3)) / 4, creux = max(-1, min(1, (ici - autour) / (1.6 * pas)));
    const bronze = coins.some(([k, l]) => (grille[l][k] as ReturnType<Taille>).bronze), coulure = 0.5 + 0.5 * sin(5.1 * i * pas + 3 * sin(1.7 * j * pas));
    const teinte = bronze ? melange(BRONZE, VERDET, lisse(-0.2, 0.9, 0.7 * coulure - creux)) : GRANIT;
    const pts = coins.map(([k, l]) => point(k, l)), uv = coins.map(([k, l]): UvDeBati => { const { u, v } = au(k, l); return [(u + s) / MOTIF_M, (v + 0.6 * p(k, l)) / MOTIF_M]; });
    t.face(bronze ? 'iron' : 'stone', patine(teinte, 0.86 + (creux < 0 ? 0.5 : 0.3) * creux - 0.08 * coulure), pts, 1, 1, uv);
  }
}

/** Une natte à trois brins de demi-largeur `l`, d'axe zéro : chacun passe à son tour par-dessus. */
function natte(u: number, v: number, l: number, tour: number) {
  let p = 0;
  for (let k = 0; k < 3; k++) {
    const a = 2 * PI * (v / tour + k / 3), d = (u - 0.52 * l * sin(a)) / (0.5 * l);
    if (abs(d) < 1) p = max(p, sqrt(1 - d * d) * (0.72 + 0.28 * cos(2 * a)));
  }
  return p;
}

/** La tête de l'ancêtre dans un cadre haut de 1 et large de 0,74, `u` de son axe et `v` de la pointe de sa barbe : casque à nasal, sourcils, moustache, barbe à trois nattes. */
function ancetre(u: number, v: number) {
  const a = abs(u);
  let p = 0;
  // La barbe, en mèches, puis ses trois nattes cerclées.
  const large = 0.33 * sqrt(lisse(0.01, 0.38, v));
  if (a < large && v < 0.56) p = max(p, 0.17 * sqrt(1 - (u / large) ** 2) * lisse(0.6, 0.45, v) + 0.016 * sin(88 * a + 9 * sin(9 * v)) * lisse(0.04, 0.14, v));
  for (const [axe, bas, l] of [[0, 0, 0.062], [0.155, 0.1, 0.05]] as const) if (v > bas && v < 0.34) {
    const q = natte(a - axe * lisse(0, 0.3, v + 0.05), v, l, 0.13);
    if (q) p = max(p, 0.06 + 0.13 * q * lisse(bas, bas + 0.035, v));
    if (abs(v - bas - 0.055) < 0.012 && abs(a - axe * lisse(0, 0.3, v + 0.05)) < l * 0.95) p = max(p, 0.2);
  }
  // Le visage : joues, pommettes, orbites creuses sous les sourcils, nez large.
  if (v > 0.4 && v < 0.72) p = max(p, 0.2 * bosse(u, v - 0.55, 0.27, 0.22) + 0.05 * bosse(a - 0.13, v - 0.53, 0.09, 0.06));
  p -= 0.1 * exp(-(((a - 0.105) / 0.055) ** 2) - ((v - 0.592) / 0.03) ** 2);
  p += 0.035 * bosse(a - 0.105, v - 0.588, 0.034, 0.016) + 0.075 * exp(-(((v - 0.632 + 0.18 * (a - 0.12)) / 0.02) ** 2)) * lisse(0.24, 0.2, a);
  p = max(p, 0.16 + 0.13 * bosse(u, v - 0.52, 0.066, 0.05), v > 0.5 && v < 0.63 ? (0.29 - 0.6 * (v - 0.5)) * lisse(0.055, 0.03, a) : 0);
  // La moustache tombe de part et d'autre du nez.
  const m = v - (0.478 - 0.5 * (a - 0.02) ** 1.4 * 2.2), creve = 0.036 * lisse(0.3, 0.05, a) + 0.006;
  if (a < 0.29 && abs(m) < creve) p = max(p, 0.2 + 0.085 * sqrt(1 - (m / creve) ** 2) + 0.01 * sin(160 * m + 30 * a));
  // Le casque : sa calotte à côtes, son bandeau riveté, son nasal et ses joues de fer.
  if (v > 0.655) p = max(p, 0.27 * bosse(u, v - 0.655, 0.33, 0.33) + 0.025 * lisse(0.022, 0.008, a) + 0.012 * lisse(0.014, 0.004, abs(a - 0.16 * bosse(0, v - 0.655, 1, 0.33))));
  if (abs(v - 0.675) < 0.034 && a < 0.335) p = max(p, 0.3 * sqrt(max(0, 1 - (u / 0.4) ** 2)) + 0.02 + 0.022 * bosse(((u + 4) % 0.1) - 0.05, v - 0.675, 0.018, 0.018));
  if (a > 0.235 && a < 0.33 && v > 0.42 && v < 0.67) p = max(p, piece(boite(a - 0.283, v - 0.55, 0.046, 0.125), 0.19, 0.012) - 0.12 * (a - 0.235));
  return max(0, p);
}

/** La clef d'une grande arche, sous la voie à `hauteur` : l'ancêtre dans son cadre mouluré. */
export function clef(t: Tailleur, cote: number, s: number, hauteur: number) {
  const w = 4.4, h = 5.7, y = hauteur - 5.9;
  t.box(cote * 7.9, y + h / 2, s, 0.7, h - 0.04, w - 0.04, 'stone', patine(GRANIT, 0.6), MOTIF_M);
  tailler(t, { cote, s, y, x: 8.2, w, h, pas: 0.075 }, (u, v) => {
    const bord = -boite(u, v - h / 2, w / 2 - 0.05, h / 2 - 0.05), cadre = 0.42 * lisse(0.02, 0.1, bord) * lisse(0.44, 0.34, bord) + 0.12 * lisse(0.62, 0.56, bord);
    return { p: max(cadre, 5.1 * ancetre(u / 5.1, (v - 0.35) / 5.1)) };
  });
}

/** Le blason de la pile centrale, sous la voie à `hauteur` : une hache et un marteau de bronze croisés sur une dalle à pans. */
export function pileCentrale(t: Tailleur, cote: number, s: number, hauteur: number) {
  const r = 3;
  tailler(t, { cote, s, y: hauteur - 7.1, x: 8.15, w: 2 * r, h: 2 * r, pas: 0.085 }, (u, w) => {
    const v = w - r, bord = r - 0.05 - max(abs(u), abs(v), 0.74 * (abs(u) + abs(v)));
    if (bord < 0) return { p: 0 };
    if (bord < 0.5) return { p: 0.5 * lisse(0, 0.09, bord) - 0.16 * lisse(0.09, 0.02, abs(bord - 0.25)), bronze: false };
    let p = 0;
    for (const sens of DEUX) {
      // Le manche, du bas d'un côté au haut de l'autre ; le fer au bout.
      const a = (sens * PI) / 4, x = u * cos(a) - v * sin(a), z = u * sin(a) + v * cos(a), dessus = sens > 0 ? 0.12 : 0;
      p = max(p, piece(boite(x, z + 0.1, 0.13, 1.95), 0.34 + dessus + 0.03 * sin(16 * z), 0.08), piece(hypot(x, z + 2.05) - 0.22, 0.42 + dessus, 0.12));
      if (sens > 0) {
        const tete = boite(x, z - 1.45, 0.78, 0.4 - 0.08 * lisse(0.3, 0.6, abs(x)));
        p = max(p, piece(tete, 0.72, 0.1) - 0.09 * lisse(0.05, 0.01, abs(abs(x) - 0.5)) + 0.05 * lisse(0.2, 0.14, hypot(x, z - 1.45)));
      } else {
        const l = -x, demi = 0.24 + 0.62 * lisse(0.1, 0.95, l) ** 1.3, creux = hypot(l - 2.05, z - 1.35) - 1.12;
        p = max(p, piece(boite(x, z - 1.35, 0.3, 0.26), 0.62, 0.09), piece(max(abs(z - 1.35) - demi, -l + 0.05, l - 1.02 - 0.12 * cos((z - 1.35) * 1.6), -creux - 0.35), 0.6 - 0.36 * lisse(0.5, 1.05, l), 0.07));
      }
    }
    const semis = 0.05 * bosse(((u + 9) % 0.7) - 0.35, ((v + 9.35) % 0.7) - 0.35, 0.07, 0.07);
    return p > 0.02 ? { p: 0.12 + p, bronze: true } : { p: 0.1 + semis };
  });
}

/** La tresse de pierre d'un panneau haut de `h` et large de `w`, au nu `x` : deux rubans creusés d'un filet, chacun dessus puis dessous. */
export function entrelacs(t: Tailleur, cote: number, s: number, y: number, h: number, w: number, x: number) {
  const n = max(2, round(h / (w * 1.5))), pas = h / n, l = w * 0.15;
  tailler(t, { cote, s, y, x, w: w + 0.4, h, pas: 0.07 }, (u, v) => {
    const bord = min(w / 2 + 0.2 - abs(u), v, h - v);
    if (bord < 0.2) return { p: 0.3 * lisse(0, 0.05, bord) - 0.1 * lisse(0.05, 0, abs(bord - 0.12)) };
    let p = 0.06;
    for (const f of DEUX) {
      const a = (PI * v) / pas, axe = f * w * 0.27 * sin(a), pente = (f * w * 0.27 * PI * cos(a)) / pas, d = abs(u - axe) / sqrt(1 + pente * pente);
      // Aux croisements, un ruban sur deux passe dessus.
      const dessus = 0.05 * f * cos(a) * (floor(v / pas + 0.5) % 2 ? -1 : 1) * cos(a);
      if (d < l) p = max(p, 0.24 + dessus + 0.05 * sqrt(1 - (d / l) ** 2) - 0.05 * lisse(0.3 * l, 0.1 * l, d));
    }
    return { p };
  });
}

/** Le pilastre d'une pile de rive, haut de `h` : la tête de l'ancêtre sur un fût à cannelures. */
export function pilastre(t: Tailleur, cote: number, s: number, h: number) {
  const w = 1.5, tete = 1.95, pied = h - 0.15 - tete;
  tailler(t, { cote, s, y: 0, x: 7.95, w, h, pas: 0.06 }, (u, v) => {
    if (v > pied) return { p: 0.2 + tete * ancetre(u / tete, (v - pied) / tete) };
    if (v < 0.45 || v > pied - 0.28) return { p: 0.42 * lisse(0.74, 0.7, abs(u)) };
    return { p: (0.3 - 0.11 * lisse(0.1, 0.03, abs(((abs(u) + 0.16) % 0.32) - 0.16))) * lisse(0.66, 0.6, abs(u)) };
  });
}

/** Un treillis de bronze dans son losange, centré à la hauteur `y` : ses barreaux passent dessus puis dessous. */
export function treillis(t: Tailleur, cote: number, s: number, y: number) {
  const w = 3.3, h = 5.2, maille = 0.62;
  tailler(t, { cote, s, y: y - h / 2, x: 7.72, w, h, pas: 0.075 }, (u, z) => {
    const v = z - h / 2, bord = 1 - abs(u) / (w / 2 - 0.05) - abs(v) / (h / 2 - 0.05);
    if (bord < 0) return { p: -0.1 };
    if (bord < 0.17) return { p: 0.24 * lisse(0, 0.04, bord) - 0.06 * lisse(0.03, 0, abs(bord - 0.09)) };
    let p = 0.02;
    for (const f of DEUX) {
      const a = (u + f * 0.62 * v) / maille + 20, d = abs(a - round(a)) * maille, b = (u - f * 0.62 * v) / maille + 20;
      if (d < 0.1) p = max(p, 0.12 + 0.03 * f * cos(PI * b) * cos(PI * round(a)) + 0.06 * sqrt(1 - (d / 0.1) ** 2));
    }
    return { p, bronze: p > 0.05 };
  });
}
