/**
 * LE MONUMENT (MyEdO/game#7264) : chaque volume de `Emprise.batisseur` posé à son repère. Les formes et leurs proportions viennent
 * de `blackRock` (`city.js`), `tourMagnus` (`tour-magnus.js`) et `beffroi` (`beffroi.js`) du POC d'Ubersreik. MyEdO/game#7252
 */
import type { VolumeDeMonument } from '../../../data/schemas/grammaire/monument';
import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { couleur } from './lot';

type Monument = Extract<NonNullable<Emprise['batisseur']>, { type: 'monument' }>;
type VolumeDeType<T extends VolumeDeMonument['type']> = Extract<VolumeDeMonument, { type: T }>;

const DEUX = [-1, 1] as const, TAU = 2 * Math.PI;
const NOIR = 0x19151c, LUEUR = 0xc68a43, FER = 0x4f4546, CUIVRE = 0x9d7847;
/** La part de la hauteur d'une lancette sous son ogive, et la flèche d'une ogive (`arch` de `city.js`), au rayon. */
const NAISSANCE = 0.72, FLECHE_DE_L_ARC = 1.46;

export function batirMonument(e: Emprise, a: AtelierDeBati): void {
  const { repere, batisseur } = e;
  if (batisseur?.type !== 'monument' || !repere) throw new Error(`monument : ${e.id} n'est pas un monument relevé`);
  a.rattacher(e.id, null, 'masse');
  for (const v of batisseur.volumes) batir(ouvrier(a, repere, batisseur, v), v);
}

/** Ce que partagent les volumes : leurs teintes, les faces de leur pourtour et leurs garnitures. */
function ouvrier(a: AtelierDeBati, repere: NonNullable<Emprise['repere']>, m: Monument, v: VolumeDeMonument) {
  const cap = repere.a + ((v.a ?? 0) * Math.PI) / 180, [ca, sa] = [Math.cos(repere.a), Math.sin(repere.a)], [cc, sc] = [Math.cos(cap), Math.sin(cap)];
  const X = repere.x + ca * v.x - sa * v.z, Z = repere.z + sa * v.x + ca * v.z;
  const teintes = { ...m, ...v }, pierre = couleur(teintes.pierre), toit = couleur(teintes.couleurDuToit);
  const parement = couleur(m.parement), bois = couleur(m.bois);
  /** Les émissions qui suivent partent du point (`x`, `z`) du volume, tournées de `b`. */
  const aller = (x = 0, z = 0, b = 0) => a.base(X + cc * x - sc * z, Z + sc * x + cc * z, cap + b);
  /** Le pan de cap `b` à `d` du centre : `x` le long du pan, `z` vers le dehors. */
  const pan = (b: number, d: number) => aller(-Math.sin(b) * d, Math.cos(b) * d, b);
  /** Les quatre faces d'un pavé `w` × `d`, la longueur de chacune et son rang : devant, flanc, derrière, flanc. */
  const faces = (w: number, d: number, poser: (longueur: number, rang: number) => void) => {
    for (let k = 0; k < 4; k++) {
      pan((k * Math.PI) / 2, (k % 2 ? w : d) / 2);
      poser(k % 2 ? d : w, k);
    }
    aller();
  };
  aller();

  /** Une lancette au nu du pan : son embrasure, son appui, ses piédroits et son archivolte (`lancet` de `city.js`). */
  function lancette(x: number, y: number, w: number, h: number, eclairee: boolean) {
    const r = w / 2, naissance = y + h * NAISSANCE, [mat, ton] = eclairee ? ['glow', LUEUR] as const : ['flat', NOIR] as const;
    a.panel(mat, ton, x, y, 0.03, w, naissance - y);
    a.face(mat, ton, [[x - r, naissance, 0.03], [x + r, naissance, 0.03], [x, y + h, 0.03]]);
    a.box(x, y - 0.07, 0.1, w + 0.34, 0.17, 0.42, 'stone', parement);
    for (const s of DEUX) {
      a.box(x + s * (r + 0.06), (y + naissance) / 2, 0.05, 0.17, naissance - y, 0.3, 'stone', patine(parement, 0.8));
      a.face('brick', parement, [[x + s * r, naissance, 0.17], [x, y + h, 0.17], [x, y + h + 0.29, 0.17], [x + s * (r + 0.2), naissance, 0.17]], 0.6, 0.12);
    }
    if (w > 1.17) a.box(x, y + h * 0.48, 0.08, 0.13, h * 0.96, 0.12, 'stone', patine(pierre, 0.7));
    if (h >= 3) for (let Y = y + 1.6; Y < naissance - 0.4; Y += 1.67) a.box(x, Y, 0.09, w, 0.1, 0.1, 'iron', FER);
  }
  /** Les merlons d'une face longue de `l`, dont le pied est à `y`. */
  function merlons(l: number, y: number) {
    const n = Math.max(2, Math.round(l / 1.9));
    for (let i = 0; i < n; i++) a.box((i + 0.5 - n / 2) * (l / n), y + 0.62, -0.4, (l / n) * 0.56, 1.24, 0.86, 'stone', parement);
  }
  /** Une ogive de rayon `r` née à `y`, son intrados profond de `p` et son écoinçon jusqu'à `haut`, au nu `z` du pan (`arch` de `city.js`). */
  function ogive(x: number, y: number, z: number, r: number, haut: number, p: number) {
    const f = r * FLECHE_DE_L_ARC, k = r * 0.16, N = 7;
    for (const s of DEUX) {
      const q = (t: number, moulure: number, dz: number): PointDeBati => [x + s * (r + moulure) * (1 - t ** 1.84), y + (f + moulure) * t, z + dz];
      const sommet = (t: number): PointDeBati => [q(t, k, 0)[0], haut, z];
      for (let j = 0; j < N; j++) {
        const [t, u] = [j / N, (j + 1) / N];
        a.face('stone', patine(pierre, 0.7), [q(t, 0, 0), q(u, 0, 0), q(u, 0, -p), q(t, 0, -p)], 0.31, p / 3);
        a.face('fieldstone', pierre, [q(t, k, 0), q(u, k, 0), sommet(u), sommet(t)], 0.21, 0.85);
        a.face('stone', parement, [q(t, 0, 0.12), q(u, 0, 0.12), q(u, k, 0.12), q(t, k, 0.12)], 0.54, 0.22);
        a.face('stone', patine(pierre, 0.7), [q(t, k, 0), q(u, k, 0), q(u, k, 0.12), q(t, k, 0.12)], 0.35, 0.14);
      }
    }
    return f;
  }
  /** Un épi de fer en haut d'un toit. */
  const epi = (x: number, y: number, z: number, h: number) => {
    a.cyl(x, y, z, 0.13, h, 'iron', FER, 0.03, 6);
    a.cyl(x, y + h * 0.35, z, 0.24, h * 0.16, 'iron', CUIVRE, 0.13, 6);
  };
  return { a, pierre, toit, parement, bois, aller, pan, faces, lancette, merlons, ogive, epi };
}
type Ouvrier = ReturnType<typeof ouvrier>;

/** Une baie éclairée sur `n`, au rang `i` d'une rangée. */
const eclaire = (i: number, n: number | undefined) => n !== undefined && i % n === 0;

function batir(o: Ouvrier, v: VolumeDeMonument): void {
  switch (v.type) {
    case 'corps': return corps(o, v);
    case 'tour': return tour(o, v);
    case 'croupe': return croupe(o, v);
    case 'pignons': return pignons(o, v);
    case 'arcades': return arcades(o, v);
    case 'portail': return portail(o, v);
    case 'etendard': return etendard(o, v);
    case 'galerie': return galerie(o, v);
    case 'trompe': return trompe(o, v);
    case 'ascenseur': return ascenseur(o, v);
  }
}

function corps({ a, pierre, parement, faces, lancette, merlons }: Ouvrier, v: VolumeDeType<'corps'>) {
  const { y, w, d, h } = v;
  a.box(0, y + h / 2, 0, w, h, d, 'stone', pierre, 4.6);
  for (const c of v.corniches ?? []) a.box(0, y + c, 0, w + 0.8, 0.44, d + 0.8, 'fieldstone', parement);
  if (!y) a.box(0, 0.6, 0, w + 0.7, 1.2, d + 0.7, 'fieldstone', patine(pierre, 0.8));
  faces(w, d, (l, rang) => {
    for (const r of v.baies ?? []) {
      if (r.faces === 'devant' ? rang : r.faces === 'longues' ? rang % 2 : r.faces === 'flancs' && rang % 2 === 0) continue;
      const pas = l / (r.nombre + 0.35);
      for (let i = 0; i < r.nombre; i++) lancette((i - (r.nombre - 1) / 2) * pas, y + r.y, r.w, r.h, eclaire(i + rang, r.eclairees));
    }
    if (v.contreforts) {
      const n = rang % 2 ? Math.max(2, Math.round((v.contreforts * d) / w)) : v.contreforts;
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1) - 0.5) * (l - 1);
        a.box(x, y + h * 0.45, 0.35, 0.95, h * 0.9, 0.9, 'stone', patine(pierre, 1.1));
        a.box(x, y + h * 0.2, 0.5, 1.2, h * 0.4, 1.3, 'fieldstone', patine(pierre, 0.9));
        a.box(x, y + h * 0.9, 0.35, 1.2, 0.36, 1.15, 'brick', parement);
      }
    }
    if (v.creneaux) merlons(l + 0.4, y + h);
  });
}

function tour({ a, pierre, parement, toit, aller, pan, lancette, epi }: Ouvrier, v: VolumeDeType<'tour'>) {
  const { y, rayonM: r, h, pans: n, tete } = v, sommet = v.rayonHautM ?? r, tetier = tete?.h ?? 0, R = sommet + (tete?.saillieM ?? 0), haut = y + h;
  const bandeau = (Y: number, rayon: number) => a.cyl(0, Y, 0, rayon + 0.12, 0.38, 'brick', parement, rayon + 0.26, n);
  a.cyl(0, y, 0, r, h - tetier, 'stone', pierre, sommet, n);
  if (!y) a.cyl(0, 0, 0, r + 0.45, 1.6, 'fieldstone', patine(pierre, 0.8), r + 0.1, n);
  if (tete) {
    a.cyl(0, haut - tetier - 1.4, 0, sommet + 0.05, 1.42, 'fieldstone', patine(pierre, 0.85), R, n);
    a.cyl(0, haut - tetier, 0, R, tetier, 'stone', pierre, R, n);
  }
  bandeau(haut - 0.38, R);
  const face = (k: number) => ((k + 0.5) * TAU) / n, apotheme = Math.cos(Math.PI / n), rayonA = (Y: number) => r + (sommet - r) * Math.min(1, Y / (h - tetier));
  for (let k = 0; k < n; k++) {
    for (const b of v.baies ?? []) {
      if (k % (b.unPanSur ?? 1)) continue;
      pan(face(k), (b.y >= h - tetier ? R : rayonA(b.y)) * apotheme);
      lancette(0, y + b.y, b.w, b.h, eclaire(k, b.eclairees));
    }
    if (v.contreforts) {
      pan((k * TAU) / n, Math.min(r, sommet));
      const l = h - tetier, e = Math.min(1.1, r * 0.11);
      a.box(0, y + l / 2, 0, e, l, 0.8, 'stone', patine(pierre, 0.88));
      a.box(0, y + 0.62, 0, e + 0.32, 1.24, 1.2, 'fieldstone', patine(pierre, 0.88));
      a.box(0, haut - tetier - 0.5, 0, e + 0.16, 0.3, 1, 'brick', parement);
    }
    if (v.coiffe === 'creneaux') {
      pan(face(k), R * apotheme);
      a.box(0, haut + 0.56, -0.3, ((R * TAU) / n) * 0.55, 1.2, 0.75, 'stone', parement);
    }
  }
  aller();
  if (v.flecheM === undefined) return;
  // `helm` de `tour-magnus.js`
  const profil = [[0, 1.13], [0.074, 0.9], [0.49, 0.43], [0.5, 0.45], [0.525, 0.39], [1, 0.013]], F = v.flecheM;
  profil.slice(1).forEach(([t, q], i) => {
    const [s, p] = profil[i], bague = i === 2;
    a.cyl(0, haut + s * F, 0, R * p, (t - s) * F, bague ? 'iron' : 'roof', bague ? CUIVRE : i ? toit : patine(toit, 1.3), R * q, n);
  });
  epi(0, haut + F - 0.3, 0, Math.max(1.1, F * 0.12));
}

function croupe({ a, toit, bois, faces, aller, epi }: Ouvrier, v: VolumeDeType<'croupe'>) {
  const { y, w, d, h, faiteW: W, faiteD: D } = v, plomb = patine(toit, 1.35);
  const coins = (u: number, p: number, Y: number) => DEUX.flatMap((s) => DEUX.map((t): PointDeBati => [(s * u) / 2, Y, (t * p) / 2]));
  const bas = coins(w, d, y), coyau = coins(w * 0.84 + W * 0.16, d * 0.84 + D * 0.16, y + h * 0.085), faite = coins(W, D, y + h);
  a.box(0, y - 0.19, 0, w, 0.39, d, 'oak', bois);
  const lelong = (i: number, t: number): PointDeBati => {
    const p = coyau[i].map((q, k) => q + (faite[i][k] - q) * t);
    return [p[0] + Math.sign(p[0]) * 0.07, p[1] + 0.03, p[2] + Math.sign(p[2]) * 0.07];
  };
  for (const [i, j] of [[0, 2], [2, 3], [3, 1], [1, 0]]) {
    const u = (i + j === 2 || i + j === 4 ? w : d) / 3.3;
    a.face('roof', plomb, [bas[i], bas[j], coyau[j], coyau[i]], u, 0.42);
    a.face('roof', toit, [coyau[i], coyau[j], faite[j], faite[i]], u, h / 3.3);
    for (let t = 0.13; t < 0.96; t += 1.79 / h) a.face('roof', plomb, [lelong(i, t), lelong(j, t), lelong(j, t + 0.12 / h), lelong(i, t + 0.12 / h)], u, 0.17);
    a.rod(lelong(i, 0), lelong(i, 1), 0.3, 0.3, patine(FER, 1.4), 'iron');
  }
  a.box(0, y + h, 0, W + 0.26, 0.33, D + 0.26, 'iron', FER);
  for (const s of DEUX) if (W > 1 || s > 0) epi(W > 1 ? s * (W / 2) : 0, y + h + 0.1, 0, Math.max(1.2, h * 0.14));
  faces(w, d, (l, rang) => {
    if (l > 8) for (let u = -l / 2 + 0.9; u < l / 2 - 0.4; u += 1.75) a.box(u, y - 0.62, -0.5, 0.3, 0.55, 1.05, 'oak', patine(bois, 1.1));
    const n = !v.lucarnes ? 0 : rang % 2 ? Math.floor((v.lucarnes * d) / w) : v.lucarnes;
    const [basse, haute] = rang % 2 ? [w, W] : [d, D], T = 0.2, t = 0.16 + 0.84 * T;
    const recul = ((haute - basse) / 2) * t, Y = y + h * (0.085 + 0.915 * T), L = Math.min(2.1, Math.max(1.2, l / (n * 2.4))), H = L * 1.3;
    const prof = Math.min(6, (H * 1.7 * (basse - haute)) / 2 / h + 0.6);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * ((l * 0.72) / n);
      a.box(x, Y + H * 0.4, recul - prof / 2 + 0.3, L, H * 1.2, prof, 'oak', bois);
      const z = recul + 0.3;
      a.face('oak', patine(bois, 1.3), [[x - L / 2, Y + H, z], [x + L / 2, Y + H, z], [x, Y + H * 1.7, z]], 0.84, 0.67);
      for (const s of DEUX) a.face('roof', plomb, [[x + s * L * 0.64, Y + H * 0.92, z + 0.35], [x + s * L * 0.64, Y + H * 0.92, z - prof], [x, Y + H * 1.74, z - prof], [x, Y + H * 1.74, z + 0.35]], 1.49, 0.89);
      a.panel('glow', i % 2 ? NOIR : LUEUR, x, Y + 0.2, z + 0.03, L * 0.5, H * 0.72);
      a.box(x, Y + 0.2 + H * 0.36, z + 0.05, 0.1, H * 0.72, 0.08, 'oak', bois);
    }
  });
  aller();
}

function pignons({ a, pierre, parement, toit, pan, aller, lancette, epi }: Ouvrier, v: VolumeDeType<'pignons'>) {
  const { y, w, d, h } = v, l = w / 2;
  for (const b of [0, Math.PI]) {
    pan(b, d / 2);
    a.face('fieldstone', pierre, [[-l, y, 0], [l, y, 0], [0, y + h, 0]], w / 4.4, h / 4.4);
    for (const t of [0.1, 0.32]) {
      const n = Math.floor((w * (1 - t) - 2) / 1.8);
      for (let i = 0; i < n; i++) lancette((i - (n - 1) / 2) * 1.8, y + h * t, 0.72, 2.2, i % 3 === 1);
    }
    const n = Math.max(3, Math.round(h / 3));
    for (const s of DEUX) for (let k = 0; k < n; k++) {
      const x = s * l * (1 - k / n), Y = y + (h * (k + 0.35)) / n;
      a.box(x, Y, 0.1, (l / n) * 1.15, 0.4, 1, 'stone', parement);
      a.cyl(x, Y + 0.15, 0.1, 0.24, 1.4, 'stone', parement, 0.03, 6);
    }
    epi(0, y + h - 0.2, 0, Math.max(1.6, h * 0.16));
  }
  aller();
  for (const s of DEUX) {
    const p = (t: number, z: number): PointDeBati => [s * (l + 0.7) * (1 - t), y - 0.5 + (h + 0.7) * t, z];
    a.face('roof', toit, [p(0, d / 2 + 0.4), p(0, -d / 2 - 0.4), p(1, -d / 2 - 0.4), p(1, d / 2 + 0.4)], d / 3.3, h / 3.3);
    for (let k = 1; k < 10; k++) {
      const [x, Y] = p(k / 10, 0);
      a.box(x, Y, 0, 0.15, 0.13, d + 0.9, 'roof', patine(toit, 1.35));
    }
  }
  a.box(0, y + h + 0.15, 0, 0.36, 0.3, d + 0.9, 'iron', FER);
}

function arcades({ a, pierre, parement, lancette, ogive }: Ouvrier, v: VolumeDeType<'arcades'>) {
  const { y, travees: n, traveeM: L, h, saillieM: p } = v, pile = Math.min(1.5, L * 0.22), r = (L - pile) / 2;
  const naissance = Math.max(h * 0.35, h - r * FLECHE_DE_L_ARC - 1.3), w = r * 0.44;
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * L;
    a.box(x, y + h / 2, p / 2, pile, h, p, 'stone', pierre);
    a.box(x, y + h * 0.45, p + 0.2, pile * 0.44, h * 0.9, 0.5, 'fieldstone', parement);
    for (const [Y, H] of [[0.7, 1.4], [h * 0.19, 0.5], [naissance, 0.5], [h - 0.2, 0.5]]) a.box(x, y + Y, p / 2 + 0.1, pile + 0.36, H, p + 0.4, 'stone', parement);
    if (i === n) continue;
    const c = x + L / 2;
    ogive(c, y + naissance, p, r, y + h, p);
    for (const s of DEUX) lancette(c + s * r * 0.36, y + h * 0.23, w, Math.min(naissance + r * 0.5 - h * 0.23, h * 0.6), eclaire(i, v.eclairees) && s > 0);
  }
  a.box(0, y + h + 0.2, p / 2, n * L + pile, 0.42, p + 0.5, 'stone', parement);
}

function portail({ a, pierre, parement, bois, ogive }: Ouvrier, v: VolumeDeType<'portail'>) {
  const { y, w, h } = v, r = w / 2, f = r * FLECHE_DE_L_ARC, naissance = y + h - f, haut = y + h + r * 0.55, saillie = 0.3;
  a.panel('oak', bois, 0, y, saillie, w, naissance - y, (h - f) / 1.4, w / 1.4);
  for (const s of DEUX) {
    for (let k = 0; k < 8; k++) {
      const bord = (t: number): PointDeBati => [s * r * (1 - t ** 1.84), naissance + f * t, saillie], axe = (t: number): PointDeBati => [0, naissance + f * t, saillie];
      a.face('oak', bois, [axe(k / 8), bord(k / 8), bord((k + 1) / 8), axe((k + 1) / 8)], 0.8, 0.33);
    }
    a.box(0.05 * s, y + (h - 0.1) / 2, saillie + 0.04, 0.09, h - 0.1, 0.09, 'oak', patine(bois, 0.6));
    for (const t of [0.14, 0.45, 0.76]) {
      const Y = y + (naissance - y) * t;
      a.box((s * r) / 2, Y, saillie + 0.09, r * 0.94, 0.19, 0.14, 'iron', FER);
      for (const u of [0.12, 0.5, 0.88]) a.box(s * r * u, Y, saillie + 0.18, 0.11, 0.12, 0.08, 'iron', CUIVRE);
    }
    a.cyl(s * 0.6, y + 1.7, saillie + 0.12, 0.2, 0.09, 'iron', CUIVRE, 0.2, 8);
    for (let i = 0; i < 3; i++) {
      const e = 0.52, x = s * (r + e * (i + 0.5)), z = saillie + 0.15 + i * 0.22;
      a.box(x, (y + naissance) / 2, z / 2 + 0.1, e, naissance - y, z + 0.2, 'fieldstone', i === 1 ? patine(pierre, 0.75) : parement);
      a.box(x, naissance - 0.1, z / 2 + 0.2, e + 0.14, 0.34, z + 0.4, 'stone', parement);
      a.box(x, y + 0.65, z / 2 + 0.2, e + 0.12, 1.3, z + 0.4, 'stone', patine(pierre, 0.75));
    }
  }
  ogive(0, naissance, saillie + 0.6, r, haut, 0.6);
  a.box(0, haut + 0.2, 0.7, w + 3.6, 0.5, 1.8, 'fieldstone', parement);
  const n = Math.max(3, Math.round(w * 1.1));
  for (let i = 0; i < n; i++) a.box((i + 0.5 - n / 2) * ((w + 3) / n), haut - 0.45, 1, 0.5, 0.9, 0.7, 'stone', parement);
}

/** `standard` de `city.js`. */
function etendard({ a }: Ouvrier, v: VolumeDeType<'etendard'>) {
  const { y, w, h } = v, N = 10, tons = [couleur(v.gauche), couleur(v.droite)];
  a.box(0, y, 0.9, w + 0.5, 0.17, 0.2, 'iron', CUIVRE);
  for (const s of DEUX) a.box(s * w * 0.4, y, 0.45, 0.13, 0.2, 1, 'iron', CUIVRE);
  const p = (j: number, k: number): PointDeBati => [(j / N - 0.5) * w, y - k * h * (0.88 + 0.12 * Math.sin((TAU * j) / N) ** 2), 0.9 + 0.1 * Math.sin(j * 1.94) + 0.25 * k];
  for (let i = 0; i < N; i++) a.face('lime', tons[i < N / 2 ? 0 : 1], [p(i, 0), p(i + 1, 0), p(i + 1, 1), p(i, 1)], 0.16, h / 3);
}

/** Les étages de bois de `beffroi.js`. */
function galerie({ a, bois, faces, aller }: Ouvrier, v: VolumeDeType<'galerie'>) {
  const { y, w, d, h } = v, sombre = patine(bois, 0.6), haut = y + h;
  a.box(0, y + 0.2, 0, w + 0.7, 0.4, d + 0.7, 'oak', sombre);
  a.box(0, haut - 0.15, 0, w + 0.5, 0.3, d + 0.5, 'oak', sombre);
  if (!v.ouverte) a.box(0, y + h / 2, 0, w - 0.3, h - 0.4, d - 0.3, 'oak', bois);
  faces(w, d, (l, rang) => {
    const n = Math.max(2, Math.round(l / 2.3)), pas = l / n;
    for (let i = 0; i <= n; i++) a.box((i - n / 2) * pas, y + h / 2, -0.15, 0.34, h, 0.36, 'oak', i % 3 ? bois : sombre);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - n / 2) * pas, [g, q] = [x - pas / 2, x + pas / 2];
      if (v.ouverte) {
        a.rod([g, haut - 1.5, -0.15], [g + pas * 0.42, haut - 0.3, -0.15], 0.24, 0.26, bois, 'oak');
        a.rod([q, haut - 1.5, -0.15], [q - pas * 0.42, haut - 0.3, -0.15], 0.24, 0.26, bois, 'oak');
        for (let b = 0; b < 3; b++) a.box(g + (pas * (b + 1)) / 4, y + 0.8, -0.15, 0.12, 0.9, 0.12, 'oak', sombre);
        continue;
      }
      const appui = y + h * 0.36, jour = h * 0.44, allume = (i + rang) % 3 === 0;
      a.panel('lime', 0x92755b, x, y + 0.45, 0.02, pas - 0.4, h * 0.36 - 0.6, 0.6, 0.4);
      a.rod([g + 0.2, y + 0.45, 0], [q - 0.2, appui - 0.1, 0], 0.2, 0.2, bois, 'oak');
      a.panel(allume ? 'glow' : 'flat', allume ? LUEUR : NOIR, x, appui, 0.02, pas - 0.45, jour);
      a.box(x, appui + jour / 2, 0.02, 0.12, jour, 0.12, 'oak', sombre);
      a.box(x, appui + jour * 0.55, 0.02, pas - 0.4, 0.12, 0.12, 'oak', sombre);
    }
    for (const Y of v.ouverte ? [y + 0.75, y + 1.3] : [y + h * 0.33, y + h * 0.83]) a.box(0, Y, -0.05, l, 0.22, 0.3, 'oak', bois);
    const portee = v.consolesM;
    if (portee) for (let i = 0; i <= n; i++) a.rod([(i - n / 2) * pas, y - portee * 1.5, -portee], [(i - n / 2) * pas, y + 0.1, 0.05], 0.4, 0.42, bois, 'oak');
  });
  aller();
}

/** La trompe de `beffroi.js` : ses anneaux, de l'embouchure au pavillon, au seizième de sa longueur. */
const ANNEAUX_DE_LA_CORNE = [[0, 0, 0.51], [2.3, -0.5, 0.76], [4.1, -0.57, 0.93], [5.62, 0.01, 1.07], [7.77, 1.46, 1.29], [10.81, 3.62, 1.54], [14, 5.92, 1.92], [15.97, 7.3, 2.42]] as const;
function trompe({ a, bois }: Ouvrier, v: VolumeDeType<'trompe'>) {
  const e = v.l / 16, N = 16, A = ANNEAUX_DE_LA_CORNE;
  const point = (i: number, k: number, dr = 0, avance = 0): PointDeBati => {
    const [z, y, r] = A[i], [z1, y1] = A[Math.min(i + 1, A.length - 1)], [z0, y0] = A[Math.max(i - 1, 0)];
    const t = Math.atan2(y1 - y0, z1 - z0), b = (k * TAU) / N, l = (r + dr) * Math.cos(b);
    return [(r + dr) * Math.sin(b) * e, v.y + (y + Math.cos(t) * l + avance * Math.sin(t)) * e, (z - Math.sin(t) * l + avance * Math.cos(t)) * e];
  };
  for (let i = 1; i < A.length; i++) for (let k = 0; k < N; k++) {
    for (const dr of [0, -0.17]) a.face('iron', dr ? 0x251d1b : i % 2 ? 0x996643 : 0x824e35, [point(i - 1, k, dr), point(i - 1, k + 1, dr), point(i, k + 1, dr), point(i, k, dr)]);
    const cercle = i === A.length - 1 ? 0xe0ac67 : 0x52382c;
    a.face('iron', cercle, [point(i, k, 0.17, -0.2), point(i, k + 1, 0.17, -0.2), point(i, k + 1, 0.17, 0.1), point(i, k, 0.17, 0.1)]);
    a.face('iron', cercle, [point(i, k, 0.17, 0.1), point(i, k + 1, 0.17, 0.1), point(i, k + 1, -0.17, 0.11), point(i, k, -0.17, 0.11)]);
  }
  for (const s of DEUX) {
    const x = s * 1.45 * e;
    a.rod([x, v.y - 9.4 * e, 0], [x, v.y - 0.4 * e, 8 * e], 0.38 * e, 0.45 * e, bois, 'oak');
    a.rod([x, v.y - 2.5 * e, 0], [x, v.y - 2.5 * e, 8 * e], 0.38 * e, 0.45 * e, bois, 'oak');
    a.rod([x, v.y - 2.6 * e, 7.9 * e], [x, v.y + 1.8 * e, 7.9 * e], 0.34 * e, 0.46 * e, bois, 'oak');
  }
  a.box(0, v.y - 0.15 * e, 7.9 * e, 3.7 * e, 0.43 * e, 0.54 * e, 'oak', patine(bois, 0.6));
}

/** L'ascenseur nain de l'illustration AU1 p. 7 : sa charpente croisée, sa cabine, ses poulies et sa passerelle haute. */
function ascenseur({ a, bois, faces, aller }: Ouvrier, v: VolumeDeType<'ascenseur'>) {
  const { y, w, d, h } = v, sombre = patine(bois, 0.6), haut = y + h, sol = y + (v.arretM ?? 0) + 0.15, n = Math.max(2, Math.round(h / 4)), pas = h / n;
  faces(w, d, (l) => {
    a.box(-l / 2, y + h / 2, 0, 0.3, h, 0.3, 'oak', sombre);
    for (let i = 0; i < n; i++) {
      const Y = y + i * pas, s = i % 2 ? 1 : -1;
      a.box(0, Y + pas, 0, l, 0.24, 0.24, 'oak', bois);
      if (i) a.rod([(-s * l) / 2, Y, 0], [(s * l) / 2, Y + pas, 0], 0.17, 0.17, bois, 'oak');
      a.box(-l / 2, Y + pas, 0, 0.42, 0.34, 0.42, 'iron', FER);
    }
    a.box(0, sol + 1, -0.3, l - 0.7, 0.12, 0.12, 'oak', bois);
    a.box(0, sol + 2.4, -0.3, l - 0.5, 0.18, 0.18, 'oak', bois);
    a.box(-l / 2 + 0.35, sol + 1.2, -0.35, 0.16, 2.4, 0.16, 'oak', bois);
  });
  aller();
  a.box(0, sol, 0, w - 0.4, 0.2, d - 0.4, 'oak', bois);
  a.box(0, haut - 3, -d / 2 - 0.4, w + 0.4, 0.24, d + 2, 'oak', bois);
  for (const s of DEUX) {
    a.rod([s * 0.3, sol + 2.4, 0], [s * 0.3, haut + 0.3, 0], 0.07, 0.07, 0x9a835f, 'oak');
    a.box(s * (w / 2 + 0.2), haut - 2, -d / 2 - 0.4, 0.12, 0.12, d + 2, 'oak', sombre);
    for (let k = 0; k < 12; k++) {
      const p = (t: number): PointDeBati => [s * 0.3, haut + 0.3 + 0.6 * Math.sin((TAU * t) / 12), 0.6 * Math.cos((TAU * t) / 12)];
      a.rod(p(k), p(k + 1), 0.16, 0.14, CUIVRE, 'iron');
    }
    a.face('roof', patine(sombre, 1.2), [[s * (w / 2 + 0.5), haut + 1, d / 2 + 0.5], [s * (w / 2 + 0.5), haut + 1, -d / 2 - 0.5], [0, haut + 2.1, -d / 2 - 0.5], [0, haut + 2.1, d / 2 + 0.5]], 1, 0.6);
  }
  a.box(0, haut + 0.3, 0, w, 0.22, 0.22, 'iron', FER);
  a.box(0, haut + 1.95, 0, 0.24, 0.24, d + 1, 'oak', sombre);
  faces(w, d, (l) => a.box(-l / 2, haut + 0.5, 0, 0.26, 1.1, 0.26, 'oak', sombre));
  aller();
}
