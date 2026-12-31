/**
 * Les fenêtres du bâti, au repère d'un côté, la rue en +z : `windowAt` de `joinery` du POC d'Ubersreik (`joinery.js`), son
 * plein cintre, et ce qu'un modèle (`MODELES_DE_FENETRE`, `data/schemas/grammaire/bati.ts`) bâtit autour. MyEdO/game#7652
 */
import type { ModeleDeFenetre, ModeleDeVitrail, VoletsDeFenetre } from '../../../data/schemas/grammaire/bati';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { estVeillee, etatDeFenetre, poseDesRuines, voletEnRuine, type Delabrement } from './fenetresEnRuine';
import { poseDesBardeaux, poseDesChandelles } from './garnitures';
import { menuiserieDeVantail } from './modelesDePorte';

const BOIS = 0x875b3e, SOMBRE = 0x523726, PALE = 0xc6ac88, BLONDE = 0xe8dcc0, ARDOISE = 0x4c6a68, CLOU = 0x6e5a45, APPUI = 0x9c8f7c, GRANIT = 0x7b7268, FER = 0x3d3a38;
const COTES = [-1, 1];
const { PI, sin, cos, sqrt } = Math;

export const DEBORD_APPUI = 0.435 / 2;
export const BAS_APPUI = 0.2275;
export const DEBORD_LINTEAU = 0.205 / 2;
/** L'avancée (m) d'une bretèche devant son mur. */
const AVANCEE_M = 0.42;

/** Le modèle d'une fenêtre du rez-de-chaussée : rien n'y avance sur la rue. */
export const fenetreDuRez = (modele?: ModeleDeFenetre) => modele === 'breteche' || modele === 'balcon' ? undefined : modele;

/** Pose une fenêtre de centre (`x`, `y`) au plan `z`, son `paint` aux volets, bâtie selon `modele`. */
export type PoseDeFenetre = (x: number, y: number, z: number, w: number, h: number, paint: number, seed: number, volets: VoletsDeFenetre | undefined, modele?: ModeleDeFenetre) => void;

/** Les fenêtres d'un atelier ; `delabrementDe`, l'usure de la maison qui les porte, et `estGrillee`, si des barreaux gardent le point (`x`, `y`) de son côté. */
export function poseDesFenetres(atelier: AtelierDeBati, delabrementDe: (emprise: string) => Delabrement | undefined, estGrillee: (x: number, y: number) => boolean = () => false) {
  const { box, face, panel } = atelier;
  const bardeaux = poseDesBardeaux(atelier), { bloc } = menuiserieDeVantail(atelier);
  const rod = (a: PointDeBati, b: PointDeBati, w: number, d: number, color = BOIS, mat = 'ash') => atelier.rod(a, b, w, d, color, mat);

  const ruiner = poseDesRuines(atelier), veiller = poseDesChandelles(atelier);
  /** Le délabrement de la maison de la fenêtre (`x`, `y`), et son état. */
  const ruineDe = (x: number, y: number, seed: number) => {
    const degre = delabrementDe(atelier.emprise);
    return degre && { degre, ...etatDeFenetre(degre, atelier.emprise, x, y, seed), ...(estGrillee(x, y) && { etat: 'eclairee' as const }) };
  };
  /** Ce que chaque modèle bâtit autour de sa fenêtre ; rend le plan où elle se pose. */
  const ENTOURAGES: Readonly<Record<ModeleDeFenetre, (x: number, y: number, z: number, w: number, h: number, paint: number, seed: number) => number>> = {
    abritee(x, y, z, w, h, _paint, seed) {
      const haut = y + h / 2 + 0.2, large = w + 0.62;
      bardeaux(x, haut + 0.3, z + 0.02, large, 0.27, 0.56, seed);
      for (const s of COTES) {
        const u = x + s * (w / 2 + 0.2);
        box(u, haut - 0.03, z + 0.07, 0.1, 0.56, 0.12, 'ash', SOMBRE);
        rod([u, haut - 0.27, z + 0.12], [u, haut + 0.03, z + 0.46], 0.08, 0.09, BOIS);
      }
      return z;
    },
    breteche(x, y, z, w, h, paint, seed) {
      const bas = y - h / 2 - 0.56, haut = y + h / 2 + 0.16, demi = w / 2 + 0.17, plan = z + AVANCEE_M, bois = patine(SOMBRE, 0.94 + 0.12 * sin(seed));
      box(x, (bas + haut) / 2, z + AVANCEE_M / 2, 2 * demi, haut - bas, AVANCEE_M, 'worn', patine(paint, 0.96), 1.6);
      for (const s of COTES) {
        const u = x + s * demi;
        box(u, (bas + haut) / 2, plan, 0.12, haut - bas + 0.05, 0.13, 'ash', bois);
        rod([x - s * (demi - 0.06), bas + 0.07, plan + 0.02], [x + s * (demi - 0.06), y - h / 2 - 0.24, plan + 0.02], 0.08, 0.06, bois);
        box(u - s * 0.08, bas - 0.06, z + AVANCEE_M / 2 + 0.03, 0.14, 0.13, AVANCEE_M + 0.2, 'ash', bois);
        rod([u - s * 0.08, bas - 0.52, z + 0.02], [u - s * 0.08, bas - 0.1, plan - 0.04], 0.13, 0.13, bois);
      }
      box(x, bas, plan, 2 * demi + 0.16, 0.13, 0.16, 'ash', bois);
      bardeaux(x, haut + 0.34, z, 2 * demi + 0.36, 0.32, AVANCEE_M + 0.34, seed);
      return plan;
    },
    pignon(x, y, z, w, h, paint, seed) {
      const base = y + h / 2 + 0.16, demi = w / 2 + 0.2, pointe = 0.62, avant = z + 0.4, bois = patine(SOMBRE, 0.94 + 0.12 * sin(seed));
      face('worn', patine(paint, 1.15), [[x - demi, base, z + 0.2], [x + demi, base, z + 0.2], [x, base + pointe, z + 0.2]], demi, pointe / 2);
      box(x, base + 0.02, z + 0.2, 2 * demi + 0.2, 0.13, 0.3, 'ash', bois);
      rod([x, base + 0.06, z + 0.23], [x, base + pointe - 0.04, z + 0.23], 0.09, 0.07, bois);
      for (const s of COTES) {
        const p = (u: number, v: number, d: number): PointDeBati => [x + s * u, base + v, d], bas = demi + 0.12, chute = -0.1, faite = pointe + 0.05;
        face('roof', ARDOISE, s < 0 ? [p(bas, chute, z), p(bas, chute, avant), p(0, faite, avant), p(0, faite, z)] : [p(bas, chute, avant), p(bas, chute, z), p(0, faite, z), p(0, faite, avant)], 0.2, demi / 2);
        rod(p(bas, chute - 0.02, avant - 0.03), p(0, faite - 0.04, avant - 0.03), 0.11, 0.07, bois);
        rod([x + s * demi, base - 0.32, z + 0.06], [x + s * demi, base - 0.02, avant - 0.1], 0.09, 0.09, BOIS);
        box(x + s * demi, y + 0.1, z + 0.05, 0.12, h + 0.1, 0.1, 'ash', bois);
      }
      return z;
    },
    balcon(x, y, z, w, h, _paint, seed) {
      const sol = y - h / 2 - 0.27, demi = w / 2 + 0.36, plan = z + 0.72, main = sol + 0.72, bois = patine(SOMBRE, 0.94 + 0.12 * sin(seed)), clair = patine(BOIS, 1.12);
      box(x, sol - 0.03, z + 0.38, 2 * demi + 0.1, 0.08, 0.76, 'worn', clair, 1.6);
      box(x, sol - 0.1, plan, 2 * demi + 0.1, 0.12, 0.1, 'ash', bois);
      for (const s of COTES) {
        const u = x + s * demi;
        box(u, sol - 0.12, z + 0.38, 0.12, 0.12, 0.8, 'ash', bois);
        rod([u, sol - 0.6, z + 0.03], [u, sol - 0.16, plan - 0.12], 0.12, 0.12, bois);
        box(u, (sol + main) / 2, plan, 0.1, main - sol + 0.08, 0.1, 'ash', bois);
        box(u, main, z + 0.38, 0.08, 0.07, 0.74, 'ash', clair);
        for (const v of [0.18, 0.42]) box(u, (sol + main) / 2, z + v, 0.045, main - sol, 0.045, 'ash', bois);
      }
      box(x, main, plan, 2 * demi + 0.12, 0.08, 0.12, 'ash', clair);
      const n = Math.max(4, Math.round((2 * demi) / 0.17));
      for (let i = 1; i < n; i++) box(x - demi + (2 * demi * i) / n, (sol + main) / 2, plan, 0.05, main - sol, 0.05, 'ash', bois);
      return z;
    },
    fronton(x, y, z, w, h, _paint, seed) {
      const haut = y + h / 2 + 0.12, demi = w / 2 + 0.2, pierre = patine(BLONDE, 0.96 + 0.06 * sin(seed)), moulure = patine(BLONDE, 1.06);
      for (const s of COTES) box(x + s * (w / 2 + 0.17), y, z + 0.07, 0.16, h + 0.24, 0.16, 'ashlar', pierre);
      box(x, haut + 0.07, z + 0.09, 2 * demi + 0.06, 0.14, 0.2, 'ashlar', pierre);
      box(x, haut + 0.17, z + 0.12, 2 * demi + 0.2, 0.06, 0.28, 'ashlar', moulure);
      // Le fronton, triangulaire ou en segment d'arc.
      const pied = haut + 0.2, L = demi + 0.08, fleche = 0.26, n = seed % 2 ? 6 : 2;
      const dos = Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = 1 - (2 * i) / n; return [x + t * L, pied + fleche * (n === 2 ? 1 - Math.abs(t) : 1 - t * t)]; });
      bloc(dos, z, z + 0.12, 'ashlar', pierre);
      for (let i = 0; i < n; i++) rod([dos[i][0], dos[i][1] + 0.03, z + 0.11], [dos[i + 1][0], dos[i + 1][1] + 0.03, z + 0.11], 0.07, 0.26, moulure, 'ashlar');
      return z;
    },
    ogive(x, y, z, w, h, _paint, seed) {
      const bas = y - h / 2 - 0.06, pied = y + h / 2 + 0.05, demi = w / 2 + 0.2, fleche = 0.62, N = 4, pierre = patine(GRANIT, 0.94 + 0.08 * sin(seed));
      // L'arc brisé : deux arcs de rayon `R` centrés à la naissance.
      const R = (demi ** 2 + fleche ** 2) / (2 * demi), ouverture = Math.asin(fleche / R);
      const dos = Array.from({ length: 2 * N + 1 }, (_, i): [number, number] => {
        const k = i <= N ? i : 2 * N - i, s = i <= N ? 1 : -1, t = (ouverture * k) / N;
        return [x + s * (demi - R + R * cos(t)), pied + R * sin(t)];
      });
      bloc(dos, z, z + 0.1, 'ashlar', patine(pierre, 0.72));
      for (let i = 0; i < 2 * N; i++) rod([...dos[i], z + 0.14], [...dos[i + 1], z + 0.14], 0.16, 0.24, pierre, 'ashlar');
      for (const s of COTES) box(x + s * demi, (bas + pied) / 2, z + 0.14, 0.17, pied - bas, 0.24, 'ashlar', pierre);
      const barreaux = Math.max(2, Math.round(w / 0.2));
      for (let i = 1; i < barreaux; i++) box(x - w / 2 + (w * i) / barreaux, y, z + 0.27, 0.03, h + 0.04, 0.03, 'iron', FER);
      for (const v of [-0.26, 0.26]) box(x, y + v * h, z + 0.27, w + 0.16, 0.035, 0.035, 'iron', FER);
      return z;
    },
  };

  function vitreCintree(a: number, b: number, front: number, radius: number, wh: number, glow: number, timber: number, verre = 'lattice') {
    const spring = b + wh - radius;
    panel(verre, glow, a, b, front + 0.065, radius * 2, spring - b, 1, 1 - radius / wh);
    const p = (angle: number, r: number, d: number): PointDeBati => [a + r * cos(angle), spring + r * sin(angle), front + d];
    const N = 7;
    for (let f = 0; f < N; f++) {
      const A = (f * PI) / N, B = ((f + 1) * PI) / N;
      const paneTop: PointDeBati[] = [p(A, radius, 0.065), p(B, radius, 0.065), [a, spring, front + 0.065]];
      face(verre, glow, paneTop, 1, 1, 0, 0, paneTop.map(([X, Y]) => [0.5 + (X - a) / (radius * 2), (Y - b) / wh]));
      face('ash', timber, [p(A, radius, 0.129), p(B, radius, 0.129), p(B, radius + 0.105, 0.129), p(A, radius + 0.105, 0.129)], 0.132, 0.071);
      face('ash', SOMBRE, [p(A, radius, 0.04), p(B, radius, 0.04), p(B, radius, 0.129), p(A, radius, 0.129)], 0.105, 0.071);
    }
  }

  const couleurDeVitre = (seed: number) => seed % 4 === 0 ? 0x51483e : 0xffcb88;

  function fenetreCintree(x: number, y: number, z: number, w: number, h: number, paint: number, seed: number, volets: VoletsDeFenetre | undefined, modele?: ModeleDeFenetre) {
    if (modele) z = ENTOURAGES[modele](x, y, z, w, h, paint, seed);
    const rayon = w / 2, bas = y - h / 2, jambage = h - rayon, milieu = bas + jambage / 2;
    const ruine = ruineDe(x, y, seed);
    const veillee = estVeillee(ruine?.etat, seed);
    if (veillee) veiller(x, bas, z);
    vitreCintree(x, bas, z + 0.053, rayon, h, couleurDeVitre(seed), paint, 'lattice');
    if (ruine) ruiner(ruine.etat, ruine.graine, x, milieu, z, w, jambage);
    for (const s of COTES) {
      box(x + s * (rayon + 0.045), milieu, z + 0.142, 0.112, jambage + 0.119, 0.169, 'ash', paint);
      box(x, milieu + s * jambage / 2, z + 0.142, w + 0.18, 0.094, 0.16, 'ash', paint);
    }
    box(x, milieu, z + 0.167, 0.078, jambage, 0.111, 'ash', paint);
    appuiEtVolets(x, milieu, z, w, jambage, paint, seed, modele === 'breteche' ? undefined : volets, ruine, rayon);
  }

  function windowAt(x: number, y: number, z: number, w: number, h: number, paint: number, seed: number, volets: VoletsDeFenetre | undefined, modele?: ModeleDeFenetre) {
    if (modele) z = ENTOURAGES[modele](x, y, z, w, h, paint, seed);
    const t = w / 2, l = h / 2, ruine = ruineDe(x, y, seed), veillee = estVeillee(ruine?.etat, seed);
    if (ruine) ruiner(ruine.etat, ruine.graine, x, y, z, w, h);
    box(x, y, z + 0.04, w + 0.21, h + 2 * DEBORD_LINTEAU, 0.12, 'ash', SOMBRE);
    const n = Math.max(1, Math.round(w / 0.78)), step = w / n, sienne = seed % n;
    if (veillee) veiller(x - t + step * (sienne + 0.5), y - l, z);
    for (let i = 0; i < n; i++) {
      const u = x - t + step * (i + 0.5);
      panel('lattice', couleurDeVitre(seed), u, y - l, z + 0.118, step, h, 1, 1, i - sienne);
      if (i) box(u - step * 0.5, y, z + 0.167, 0.078, h + 0.08, 0.111, 'ash', BOIS);
    }
    for (const s of COTES) {
      box(x + t * s, y, z + 0.142, 0.082, h + 0.119, 0.169, 'ash', BOIS);
      box(x, y + s * l, z + 0.138, w + 0.135, 0.094, 0.18, 'ash', BOIS);
      box(x, y + l * s, z + 0.21, w + 0.186, 0.032, 0.062, 'ash', 0xb08a5e);
    }
    box(x, y + 0.166 * h, z + 0.139, w + 0.04, 0.066, 0.132, 'ash', SOMBRE);
    appuiEtVolets(x, y, z, w, h, paint, seed, modele === 'breteche' ? undefined : volets, ruine);
  }

  /** Un vitrail de centre (`x`, `y`) dans son cadre de pierre : une seule vitre, dont le dessin se lit dans ses UV, en largeurs de baie, sous zéro pour une rose, sous moins deux pour celle de Morr. */
  function vitrail(modele: ModeleDeVitrail, x: number, y: number, z: number, w: number, h: number) {
    const r = w / 2, bas = y - h / 2, rose = modele !== 'lancette', fleche = Math.min(h - 0.1, w * 0.95), naissance = bas + h - fleche;
    // L'arc brisé : deux arcs de rayon `R` centrés à la naissance.
    const R = (r * r + fleche * fleche) / (2 * r), ouverture = Math.asin(fleche / R), N = 5;
    const tour: [number, number][] = rose ? Array.from({ length: 32 }, (_, i) => [x + r * cos((i * PI) / 16), y + (h / 2) * sin((i * PI) / 16)])
      : [[x - r, bas], [x + r, bas], ...Array.from({ length: 2 * N + 1 }, (_, i): [number, number] => {
        const k = i <= N ? i : 2 * N - i, s = i <= N ? 1 : -1, t = (ouverture * k) / N;
        return [x + s * (r - R + R * cos(t)), naissance + R * sin(t)];
      })];
    face('vitrail', 0xffffff, tour.map(([u, v]) => [u, v, z + 0.05]), 1, 1, 0, 0, tour.map(([u, v]) => [(u - x) / w, rose ? (v - y) / h - (modele === 'rose' ? 1 : 3) : (v - bas) / w]), 'exacts');
    const dehors = tour.map(([u, v], i): [number, number] => {
      const [a, b] = [tour[(i + tour.length - 1) % tour.length], tour[(i + 1) % tour.length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [u + (0.14 * (b[1] - a[1])) / l, v - (0.14 * (b[0] - a[0])) / l];
    });
    // L'archivolte, un bandeau saillant puis un biseau vers le verre.
    const pale = modele === 'roseDeMorr' ? patine(GRANIT, 1.12) : PALE, avant = z + (rose ? 0.24 : 0.13), creux = z + (rose ? 0.12 : 0.13);
    const levre = tour.map(([u, v], i): [number, number] => [u + 0.4 * (dehors[i][0] - u), v + 0.4 * (dehors[i][1] - v)]);
    tour.forEach(([u, v], i) => {
      const j = (i + 1) % tour.length, [U, V] = tour[j], [a, b] = dehors[i], [A, B] = dehors[j], [l, m] = levre[i], [L, M] = levre[j];
      face('ashlar', patine(pale, i % 2 ? 0.9 : 1), [[a, b, avant], [A, B, avant], [L, M, avant], [l, m, avant]], 0.3, 0.08);
      face('ashlar', patine(pale, 0.8), [[l, m, avant], [L, M, avant], [U, V, creux], [u, v, creux]], 0.3, 0.08);
      face('ashlar', patine(pale, 0.7), [[u, v, creux], [U, V, creux], [U, V, z], [u, v, z]], 0.3, 0.13);
      face('ashlar', patine(pale, 0.8), [[A, B, avant], [a, b, avant], [a, b, z], [A, B, z]], 0.3, avant - z);
    });
    if (rose) {
      // Le remplage de pierre, au droit des plombs du dessin.
      const au = (t: number, k: number): PointDeBati => [x + t * r * cos((k * PI) / 16), y + t * (h / 2) * sin((k * PI) / 16), z + 0.085], gros = 0.05 + 0.012 * w;
      for (const t of [0.32, 0.78]) for (let k = 0; k < 32; k += 2) rod(au(t, k), au(t, k + 2), gros, 0.09, pale, 'ashlar');
      for (let k = 0; k < 32; k += 4) rod(au(0.32, k), au(0.78, k), gros, 0.09, pale, 'ashlar');
    }
    if (!rose) box(x, bas - 0.12, z + 0.1, w + 0.3, 0.13, 0.22, 'ashlar', PALE);
  }

  /** L'appui d'une fenêtre et ses `volets` : clos, ils se rabattent sur la baie, jusqu'à l'arc de rayon `cintre` qui la couvre. */
  function appuiEtVolets(x: number, y: number, z: number, w: number, h: number, paint: number, seed: number, volets: VoletsDeFenetre | undefined, ruine: ReturnType<typeof ruineDe>, cintre = 0) {
    const t = w / 2, l = h / 2, clos = volets === 'clos';
    if (ruine) rod([x - t - 0.14, y - l - 0.12, z + 0.12], [x + t + 0.14, y - l - 0.1 - 0.05 * sin(seed), z + 0.12], 0.09, 0.3, SOMBRE, 'worn');
    else {
      box(x, y - l - 0.1, z + 0.08, w + 2 * DEBORD_APPUI, 0.09, 0.32, 'ashlar', APPUI);
      for (const s of COTES) box(x + s * (w / 2 - 0.04), y - l - (0.145 + BAS_APPUI) / 2, z + 0.05, 0.12, BAS_APPUI - 0.145, 0.18, 'ashlar', patine(APPUI, 0.82));
    }
    if (!volets || (ruine && ruine.etat === 'barricadee')) return;
    for (const s of COTES) {
      const volet = ruine && !clos ? voletEnRuine(ruine.degre, ruine.graine, s) : { absent: false, pend: 0 };
      if (volet.absent) continue;
      const penche = sin(volet.pend), droit = cos(volet.pend), gond = l - 0.148;
      const theta = 0.15 + 0.36 * (0.5 + 0.5 * sin(seed * 19 + s * 1.7)), breadth = clos ? t + 0.06 : Math.min(t + 0.05, 0.65);
      const point = (u: number, v: number, o = 0): PointDeBati => clos ? [x + s * (t + 0.067 - u), y + v, z + 0.262 + o] : [
        x + s * (t + 0.067 + (u * droit + (v - gond) * penche) * cos(theta) - o * sin(theta)),
        y + gond + (v - gond) * droit - u * penche,
        z + 0.15 + u * sin(theta) + o * cos(theta),
      ];
      const haut = (u: number) => l + (clos && cintre ? sqrt(Math.max(0, cintre ** 2 - (t + 0.067 - u) ** 2)) : 0);
      for (let j = 0; j < 4; j++) {
        const u = ((j + 0.5) * breadth) / 4;
        const hue = patine(paint, 0.93 + 0.085 * sin(j * 4 + s * seed));
        const a = point(u, -l), b = point(u, haut(u)), g = u - breadth * 0.12, d = u + breadth * 0.12;
        const planche = [point(g, -l), point(d, -l), point(d, haut(d)), point(g, haut(g))];
        face('ash', hue, clos && s > 0 ? planche.reverse() : planche, breadth * 0.24, h * 0.65);
        if (j === 3) rod(a, b, breadth * 0.22, 0.054, paint);
      }
      for (const v of [-l + 0.148, l - 0.148]) {
        rod(point(0, v, 0.035), point(breadth, v, 0.035), 0.092, 0.047, SOMBRE);
        rod(point(-0.071, v, 0.067), point(breadth * 0.76, v, 0.067), 0.041, 0.039, 0x645346, 'iron');
        for (const t of [0.09, 0.41]) if (t < breadth) box(...point(t, v, 0.092), 0.028, 0.028, 0.022, 'iron', CLOU);
      }
      rod(point(0.049, -l + 0.18, 0.018), point(breadth - 0.045, l - 0.18, 0.018), 0.077, 0.041, paint);
    }
  }

  return { windowAt, fenetreCintree, vitreCintree, vitrail };
}
