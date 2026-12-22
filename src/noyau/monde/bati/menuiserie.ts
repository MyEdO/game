/**
 * `joinery` du POC d'Ubersreik (`joinery.js`), porté sur l'atelier injecté (conception V2a-1 § 3.1) : croisée
 * (`windowAt`), porte cintrée (`archedDoor`), retour étroit (`narrow`), travée de rue (`bay`), rive et pignon (`verge`),
 * écu (`comet`), lanterne murale (`lantern`), enseigne peinte (`fascia`). Le rôle et l'origine des pièces sont ceux que l'appelant rattache ; `canvasRoof` est injecté comme au POC.
 */
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { NB_PANS_CINTRE } from './charniere';
import type { Plan } from './lot';

export type Onglet = { profondeur: number; avance: number; bout: boolean };
type RiveTracee = { debut: Onglet; fin: Onglet; planches: boolean };

export interface InjectionDeMenuiserie {
  canvasRoof(x: number, y: number, z: number, w: number, drop: number, reach: number, stripes: number, tint: number): void;
}

export interface Menuiserie {
  windowAt(x: number, y: number, z: number, w: number, h: number, paint: number, seed?: number, open?: boolean): void;
  fenetreCintree: Menuiserie['windowAt'];
  archedDoor(x: number, z: number, r: number, spring: number, c: number, stain?: number): void;
  narrow(w: number, story: number, floors: number, h: number, seed: number): void;
  /** `toile` faux : sans le bloc d'auvent de boutique (toile, chevrons, aisseliers, lisse), quand le côté porte un `auvent`. */
  bay(x: number, w: number, story: number, floors: number, h: number, type: string, seed: number, market?: boolean, toile?: boolean): void;
  verge(len: number, profil: readonly { p: Plan; y: number }[], h: number, color: number, seed: number, depth: number | RiveTracee, sansFenetres?: boolean, riveSeule?: boolean): void;
  comet(u: number, y: number, z: number, width: number, colour: number, plain?: boolean): void;
  lantern(x: number, y: number, z: number): void;
  /** `fascia` de `joinery.js` : cadre, liteaux et panneau de la matière `enseigne-peinte:<words>`, que l'hôte peint. */
  fascia(x: number, y: number, z: number, w: number, h: number, words: string, paint: number): void;
}

export const LARGEUR_MIN_BAIE = 0.5;
export const DEBORD_APPUI = 0.435 / 2;
const RETOMBEE = 0.196, EPAISSEUR = 0.063;
export const BAS_APPUI = RETOMBEE + EPAISSEUR / 2;
export const DEBORD_LINTEAU = 0.205 / 2;

/** Place disponible entre les deux chevrons, linteau et appui compris. */
export function baieDePignon(profil: readonly { p: Plan; y: number }[], j: number, h: number) {
  const { p, y } = profil[j], voisins = [profil[j - 1], profil[j + 1]];
  if (voisins.some((v) => v.y >= y)) return;
  const courses = voisins.map((v) => Math.hypot(v.p[0] - p[0], v.p[1] - p[1]));
  const largeur = Math.min(0.9, 2 * (Math.min(...courses) - 0.23));
  if (largeur < LARGEUR_MIN_BAIE) return;
  const pente = Math.max(...voisins.map((v, k) => (y - v.y) / courses[k]));
  const bas = h + Math.min(0.85, Math.max(0.36, (y - h) * 0.15));
  const hauteur = Math.min(1.48, (y - h) * 0.38, y - pente * (largeur / 2 + 0.11) - 0.38 - bas);
  if (hauteur >= 0.5) return { largeur, bas, hauteur };
}

export function joinery(atelier: AtelierDeBati, { canvasRoof }: InjectionDeMenuiserie): Menuiserie {
  const { box, cyl, face, panel, hoop } = atelier;
  const PI = Math.PI, { sin, cos, hypot } = Math;
  const wood = 0x875b3e, dark = 0x523726, pale = 0xc6ac88, iron = 0x55493e, gold = 0xc28b46;
  const sides = [-1, 1];
  const rod = (a: PointDeBati, b: PointDeBati, w: number, d: number, color = wood, mat = 'ash') => atelier.rod(a, b, w, d, color, mat);

  function vitreCintree(a: number, b: number, front: number, radius: number, wh: number, glow: number, timber: number) {
    const spring = b + wh - radius;
    panel('lattice', glow, a, b, front + 0.065, radius * 2, spring - b, 1, 1 - radius / wh);
    const p = (angle: number, r: number, d: number): PointDeBati => [a + r * cos(angle), spring + r * sin(angle), front + d];
    const N = 7;
    for (let f = 0; f < N; f++) {
      const A = (f * PI) / N, B = ((f + 1) * PI) / N;
      const paneTop: PointDeBati[] = [p(A, radius, 0.065), p(B, radius, 0.065), [a, spring, front + 0.065]];
      face('lattice', glow, paneTop, 1, 1, 0, 0, paneTop.map(([X, Y]) => [0.5 + (X - a) / (radius * 2), (Y - b) / wh]));
      face('ash', timber, [p(A, radius, 0.129), p(B, radius, 0.129), p(B, radius + 0.105, 0.129), p(A, radius + 0.105, 0.129)], 0.132, 0.071);
      face('ash', dark, [p(A, radius, 0.04), p(B, radius, 0.04), p(B, radius, 0.129), p(A, radius, 0.129)], 0.105, 0.071);
    }
  }

  const couleurDeVitre = (seed: number) => seed % 4 === 0 ? 0x51483e : 0xffcb88;

  function fenetreCintree(x: number, y: number, z: number, w: number, h: number, paint: number, seed = 1, open = true) {
    const rayon = w / 2, bas = y - h / 2, jambage = h - rayon, milieu = bas + jambage / 2;
    vitreCintree(x, bas, z + 0.053, rayon, h, couleurDeVitre(seed), paint);
    for (const s of sides) {
      box(x + s * (rayon + 0.045), milieu, z + 0.142, 0.112, jambage + 0.119, 0.169, 'ash', paint);
      box(x, milieu + s * jambage / 2, z + 0.142, w + 0.18, 0.094, 0.16, 'ash', paint);
    }
    box(x, milieu, z + 0.167, 0.078, jambage, 0.111, 'ash', paint);
    appuiEtVolets(x, milieu, z, w, jambage, paint, seed, open);
  }

  function windowAt(x: number, y: number, z: number, w: number, h: number, paint: number, seed = 1, open = true) {
    const t = w / 2, l = h / 2;
    box(x, y, z + 0.04, w + 0.21, h + 2 * DEBORD_LINTEAU, 0.12, 'ash', dark);
    const n = Math.max(1, Math.round(w / 0.78)), step = w / n;
    for (let i = 0; i < n; i++) {
      const u = x - t + step * (i + 0.5);
      panel('lattice', couleurDeVitre(seed), u, y - l, z + 0.118, step, h);
      if (i) box(u - step * 0.5, y, z + 0.167, 0.078, h + 0.08, 0.111, 'ash', wood);
    }
    for (const s of sides) {
      box(x + t * s, y, z + 0.142, 0.082, h + 0.119, 0.169, 'ash', wood);
      box(x, y + s * l, z + 0.138, w + 0.135, 0.094, 0.18, 'ash', wood);
      box(x, y + l * s, z + 0.21, w + 0.186, 0.032, 0.062, 'ash', 0xb08a5e);
    }
    box(x, y + 0.166 * h, z + 0.139, w + 0.04, 0.066, 0.132, 'ash', dark);
    appuiEtVolets(x, y, z, w, h, paint, seed, open);
  }

  function appuiEtVolets(x: number, y: number, z: number, w: number, h: number, paint: number, seed: number, open: boolean) {
    const t = w / 2, l = h / 2;
    box(x, y - l - 0.11, z + 0.132, w + 2 * DEBORD_APPUI, 0.142, 0.456, 'stone', pale);
    box(x, y - l - RETOMBEE, z + 0.106, w + 0.286, EPAISSEUR, 0.323, 'stone', 0xd9c4a4);
    if (!open) return;
    for (const s of sides) {
      const theta = 0.15 + 0.36 * (0.5 + 0.5 * sin(seed * 19 + s * 1.7)), breadth = Math.min(t + 0.05, 0.65);
      const point = (u: number, v: number, o = 0): PointDeBati => [
        x + s * (t + 0.067 + u * cos(theta) - o * sin(theta)),
        y + v,
        z + 0.15 + u * sin(theta) + o * cos(theta),
      ];
      for (let j = 0; j < 4; j++) {
        const u = ((j + 0.5) * breadth) / 4;
        const hue = patine(paint, 0.93 + 0.085 * sin(j * 4 + s * seed));
        const a = point(u, -l), b = point(u, l);
        const A = point(u - breadth * 0.12, -l), B = point(u + breadth * 0.12, -l), C = point(u + breadth * 0.12, l), D = point(u - breadth * 0.12, l);
        face('ash', hue, [A, B, C, D], breadth * 0.24, h * 0.65);
        if (j === 3) rod(a, b, breadth * 0.22, 0.054, paint);
      }
      for (const v of [-l + 0.148, l - 0.148]) {
        rod(point(0, v, 0.035), point(breadth, v, 0.035), 0.092, 0.047, dark);
        rod(point(-0.071, v, 0.067), point(breadth * 0.76, v, 0.067), 0.041, 0.039, 0x645346, 'iron');
        for (const t of [0.09, 0.41]) if (t < breadth) box(...point(t, v, 0.092), 0.028, 0.028, 0.022, 'iron', gold);
      }
      rod(point(0.049, -l + 0.18, 0.018), point(breadth - 0.045, l - 0.18, 0.018), 0.077, 0.041, paint);
    }
  }

  function archedDoor(x: number, z: number, r: number, spring: number, c: number, stain = wood) {
    const debut = atelier.pieces.length;
    const border = 0.244;
    const arc = (a: number, R: number, d: number): PointDeBati => [x + R * cos(a), spring + R * sin(a), z + d];
    const n = NB_PANS_CINTRE;
    for (let j = 0; j < n; j++) {
      const a = (j * PI) / n, b = a + PI / n;
      const top = r + border + (j === 7 ? 0.108 : 0.022 * sin(j * 7)), Z = 0.337 + 0.027 * sin(j * 13) + (j === 7 ? 0.072 : 0);
      const col = patine(c, 0.87 + 0.16 * cos(j * 22.87));
      face('stone', 0x604e40, [arc(a, r - 0.032, 0.055), arc(b, r - 0.032, 0.055), arc(b, r + border, 0.055), arc(a, r + border, 0.055)], 0.13, 0.14);
      face('stone', col, [arc(a + 0.005, r, Z), arc(b - 0.005, r, Z), arc(b - 0.005, top, Z), arc(a + 0.005, top, Z)], 0.14, 0.16);
      for (const R of [top, r]) face('stone', col, [arc(a, R, 0.017), arc(b, R, 0.017), arc(b, R, Z), arc(a, R, Z)], 0.16, 0.19);
      for (const t of [a + 0.005, b - 0.005]) face('stone', col, [arc(t, r, 0.018), arc(t, r, Z), arc(t, top, Z), arc(t, top, 0.018)], 0.156, 0.183);
      face('ash', dark, [[x, spring, z + 0.097], arc(a, r, 0.097), arc(b, r, 0.097)]);
    }
    panel('ash', 0x38211b, x, 0, z + 0.097, r * 2, spring);
    for (const s of sides) {
      for (let j = 0; j < 6; j++) {
        const h = spring / 6, w = border + 0.052 * (j % 2);
        box(x + s * (r + w * 0.5), h * (j + 0.5), z + 0.146, w, h - 0.014, 0.371 + 0.018 * sin(j * 4 + s), 'stone', c, 1.46);
      }
      for (const y of [0.23, spring - 0.03]) box(x + s * (r + 0.138), y, z + 0.129, 0.364, 0.152, 0.531, 'stone', pale);
    }
    for (let j = 0; j < 11; j++) {
      const X = (i: number) => -r + (2 * r * i) / 11;
      const p = (u: number, v: number): PointDeBati => [x + u, v, z + 0.102];
      const a = X(j) + 0.005, b = X(j + 1) - 0.005, H = (u: number) => spring + Math.sqrt(r * r - u * u);
      const tone = patine(stain, 0.9 + 0.17 * Math.sin(j * 31.7));
      face('ash', tone, [p(a, 0), p(b, 0), p(b, H(b)), p(a, H(a))], 0.098, 1.35);
    }
    for (const t of [0.49, spring - 0.22]) {
      const left = x - r;
      box(x - 0.18, t, z + 0.139, 2 * r - 0.33, 0.084, 0.057, 'iron', iron);
      cyl(left + 0.051, t - 0.096, z + 0.178, 0.038, 0.203, 'iron', iron);
      for (let u = 0; u < 5; u++) box(left + 0.118 + u * r * 0.32, t, z + 0.177, 0.032, 0.036, 0.023, 'iron', gold);
      for (const s of sides) rod([x + 0.11, t, z + 0.146], [x + r * 0.62, t + 0.148 * s, z + 0.146], 0.045, 0.044, iron, 'iron');
    }
    const u = x + r * 0.55;
    box(u, 1.19, z + 0.143, 0.166, 0.286, 0.067, 'iron', iron);
    hoop(u, 1.127, z + 0.212, 0.088, gold, 0.016);
    box(u, 1.225, z + 0.192, 0.057, 0.058, 0.099, 'iron', gold);
    for (let i = 0; i < 2; i++) {
      const talon = Math.max(0.054, z - 0.081 + i * 0.015), nez = z + 0.859 - i * 0.315;
      box(x, 0.039 + i * 0.091, (talon + nez) / 2, 2 * r + 0.57 - i * 0.14, 0.094, nez - talon, 'stone', pale, 1.87);
    }
    atelier.marquerSeuil(x, z, 2 * r, spring + r, debut, { naissance: spring });
    for (let i = debut; i < atelier.pieces.length; i++) {
      const piece = atelier.pieces[i];
      if (piece.faces[0].mat !== 'stone') piece.vantail = true;
    }
  }

  function comet(u: number, y: number, z: number, width: number, colour: number, plain = false) {
    const profile: Plan[] = [[-0.42, 0.51], [0, 0.6], [0.42, 0.51], [0.39, -0.07], [0.28, -0.35], [0, -0.61], [-0.28, -0.35], [-0.39, -0.07]];
    const p = (a: number, b: number, d: number): PointDeBati => [u + a * width, y + b * width, z + d];
    const edge = (i: number, k: number, d: number) => p(profile[i][0] * k, profile[i][1] * k, d);
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8;
      face('ash', dark, [edge(i, 1, 0), edge(n, 1, 0), edge(n, 1, 0.088), edge(i, 1, 0.088)], 0.2, 0.06);
      face('iron', plain ? 0x6a6259 : gold, [edge(i, 1, 0.088), edge(n, 1, 0.088), edge(n, 0.917, 0.097), edge(i, 0.917, 0.097)], 0.2, 0.03);
      face('ash', colour, [edge(i, 0.917, 0.097), edge(n, 0.917, 0.097), p(0, 0, 0.097)], 0.3, 0.24);
    }
    const trails: PointDeBati[][] = [
      [[0.084, -0.139, 0.083], [0.012, 0.025, 0.089], [-0.016, 0.158, 0.068], [-0.143, 0.244, 0.042], [-0.127, 0.329, 0.039], [-0.232, 0.451, 0]],
      [[0.071, -0.164, 0.071], [-0.037, -0.138, 0.079], [-0.145, -0.097, 0.05], [-0.218, 0.026, 0.037], [-0.301, 0.014, 0.025], [-0.344, 0.175, 0]],
    ];
    for (const trail of trails) {
      const rail = (i: number, t: number) => {
        const [x, y, w] = trail[i];
        const [l, b] = trail[Math.max(0, i - 1)], [r, a] = trail[Math.min(trail.length - 1, i + 1)];
        const scale = (t * w) / hypot(r - l, a - b);
        return p(x + (a - b) * scale, y - (r - l) * scale, 0.119 + 0.014 * (1 - Math.abs(t)));
      };
      for (let j = 1; j < trail.length; j++)
        for (const t of sides)
          face('iron', plain ? (t > 0 ? 0x463c32 : 0x746451) : t > 0 ? 0xc68a35 : 0xffd268, [rail(j - 1, 0), rail(j - 1, t), rail(j, t), rail(j, 0)], 0.124, 0.077);
    }
    for (let i = 0; i < 16; i++) {
      const point = (k: number, r: number, d: number) => p(0.106 + r * cos((k * PI) / 8), -0.169 + r * sin((k * PI) / 8), d);
      face('iron', plain ? 0x756655 : 0xf3bd59, [point(i, 0.16, 0.135), point(i + 1, 0.16, 0.135), point(i + 1, 0.118, 0.165), point(i, 0.118, 0.165)], 0.078, 0.041);
      face('iron', plain ? 0x51483c : 0xc47e30, [point(i, 0.118, 0.165), point(i + 1, 0.118, 0.165), point(i, 0, 0.206)], 0.072, 0.083);
    }
  }

  function narrow(w: number, story: number, floors: number, h: number, seed: number) {
    const timber = [0x66442d, 0x56372a, 0x7d5031][seed % 3];
    const colour = [0x455448, 0x7a3d2c, 0x3e5057, 0x69573d][seed % 4];
    const half = w * 0.5 - 0.096;
    const hasDoor = w > 3.01 && seed % 3 === 0;
    box(0, 0.224, 0.056, w - 0.04, 0.448, 0.184, 'stone', pale);
    if (hasDoor) archedDoor(0, 0.09, 0.65, 1.77, pale, colour);
    else if (w > 2.31) windowAt(0, 1.653, 0.095, Math.min(w * 0.425, 1.51), 1.102, colour, seed, false);
    for (const s of sides) box(s * half, h / 2, 0.095, 0.135, h, 0.203, 'ash', timber);
    for (let i = 1; i < floors; i++) {
      const y = story * i + 0.23, top = i === floors - 1 ? h : y + story;
      box(0, y, 0.118, w, 0.207, 0.316, 'ash', timber);
      if (w > 2.62) {
        for (const s of sides) {
          const a = s * half;
          rod([a, y + 0.107, 0.067], [s * 0.55, top - 0.097, 0.067], 0.121, 0.133, timber);
        }
      }
      if (w > 2.28) windowAt(0, story * i + 1.695, 0.109, 0.816, 1.19, colour, seed + i, w > 3.35 && (seed + i) % 3 !== 0);
      else {
        panel('lattice', (seed + i) % 3 ? 0xb89264 : 0x493c30, 0, story * i + 1.115, 0.1, 0.699, 1.145);
        box(0, story * i + 1.062, 0.129, 1.032, 0.094, 0.302, 'ash', timber);
        box(0, story * i + 1.721, 0.13, 0.068, 1.204, 0.082, 'ash', timber);
      }
    }
  }

  function bay(x: number, w: number, story: number, floors: number, h: number, type: string, seed: number, market = false, toile = true) {
    const L = x - w / 2;
    const plaster = [0xe8c69e, 0xd19b6b, 0xeee4ca, 0xd0c3a9, 0xc37854, 0xc4b698][seed % 6];
    const paint = [0x675549, 0x825049, 0x3e6258, 0x775236, 0x78442f, 0x506355, 0x655737][seed % 7];
    const post = seed % 2 === 0 ? 0x62412d : 0x493227;
    const door = x + w * 0.248, H = story + 0.23,
      shop = (type === 'marchand' || type === 'place' || seed % 4 === 0) && (market || seed % 7 !== 3);
    const glassW = w * (shop ? 0.356 : 0.284);
    const wx = x - w * 0.187;
    const dw = Math.min(0.819, w * 0.111);
    const wall = ['fieldstone', 'mortar', 'clay', 'mortar', 'stone'][seed % 5];
    box(x, H * 0.5, 0.063, w - 0.012, H, 0.107, wall, 0xc9b79e, wall === 'clay' ? 2.97 : 3.794);
    box(x, 0.238, 0.09, w - 0.018, 0.448, 0.244, 'stone', 0x908371, 1.94);
    archedDoor(door, 0.125, dw, 1.87 - 0.13 * (seed % 3), 0xc9b89d, paint);
    const model = seed % 4;
    if (model === 1 && shop) {
      box(wx, 1.603, 0.238, glassW + 0.241, 1.794, 0.49, 'ash', post);
      box(wx, 2.542, 0.259, glassW + 0.397, 0.111, 0.749, 'ash', post);
    }
    const offset = model === 1 && shop ? 0.485 : 0.124;
    windowAt(wx, shop ? 1.646 : 1.79, offset, glassW, shop ? 1.54 : 1.214, paint, seed, !shop && w > 4.77);
    if (shop) {
      box(wx, 0.841, 0.507, glassW + 0.416, 0.129, 0.888, 'ash', wood);
      for (const s of sides) rod([wx + s * glassW * 0.36, 0.246, 0.116], [wx + s * glassW * 0.36, 0.832, 0.802], 0.116, 0.123, post);
      if (toile && !market && (model === 2 || model === 3)) {
        const awning = glassW + 0.841;
        canvasRoof(wx, 2.951, 0.131, awning, 0.414, 1.423, 7, paint);
        for (const s of sides) {
          const u = wx + s * (awning * 0.5 - 0.16);
          rod([u, 2.007, 0.143], [u, 2.476, 1.461], 0.068, 0.068);
          box(u, 2.519, 0.884, 0.087, 0.085, 1.472, 'ash', wood);
        }
        box(wx, 2.489, 1.518, awning, 0.089, 0.092, 'ash', post);
      }
    }
    for (const s of sides) box(x + s * (w / 2 - 0.078), H * 0.5, 0.132, 0.155, H, 0.197, 'ash', post);
    if (floors < 2) return;
    const artisan = type === 'artisan';
    const merchant = type === 'marchand';
    const over = (artisan ? 0.32 : 0.39) + 0.062 * (seed % 4);
    const jetty = Math.min(0.13, (0.66 - over) / Math.max(1, floors - 2));
    const count = Math.max(2, Math.min(4, Math.round(w / (artisan ? 2.71 : 2.48))));
    const posts = Array.from({ length: count + 1 }, (_, k) => {
      const sway = k === 0 || k === count ? 0 : 0.103 * Math.sin(seed * 1.65 + k * 2.13);
      return L + 0.098 + ((w - 0.196) * (k + sway)) / count;
    });
    const timber = [0x613f29, 0x704126, 0x473328, 0x493227, 0x663827][seed % 5];
    const projecting = !market && w > 6 && (merchant ? seed % 4 !== 0 : seed % 4 === 1);
    const principal = seed % 2 ? count - 1 : 0;
    const cabinet = projecting ? principal : -1;
    const blind = count > 2 && seed % 5 !== 2 ? (principal === 0 ? count - 1 : 0) : -1;
    const shade = [0xd3cabc, 0xd1d4be, 0x9ca7a9, 0xf6deae, 0xb9684c, 0xbcab8f, 0xf2daac][Math.floor(113 * Math.abs(sin(seed * 4.141 + w * 0.921))) % 7];
    for (let j = 1; j < floors; j++) {
      const y = j * story + 0.23, top = j === floors - 1 ? h : y + story, HH = top - y;
      const z = over + (j - 1) * jetty;
      const prev = j === 1 ? 0.11 : z - jetty;
      const wash = merchant || type === 'place' || seed % 3 !== 2 ? shade : plaster;
      box(x, y + HH * 0.5, z * 0.5, w - 0.02, HH, z, 'mortar', wash, 3.64);
      box(x, y, z + 0.03, w, 0.234, 0.265, 'ash', timber);
      box(x, top - 0.142, z + 0.04, w, 0.172, 0.186, 'ash', timber);
      box(x, y + 0.126, z + 0.104, w, 0.037, 0.119, 'ash', wood);
      for (let k = 0; k <= count; k++) {
        const u = posts[k], edge = k === 0 || k === count;
        const reach = z + 0.219;
        box(u, y + 0.5 * HH, z + 0.033, edge ? 0.21 : 0.16, HH, 0.19, 'ash', timber);
        box(u, y - 0.122, (prev + reach) / 2, 0.216, 0.245, reach - prev + 0.088, 'ash', timber);
        if (j === 1 || edge) {
          const foot = j === 1 && edge ? 0.91 : j === 1 ? 0.567 : 0.48;
          rod([u, y - foot, prev + 0.015], [u, y - 0.188, reach - 0.053], 0.155, 0.181, timber);
          box(u, y - foot + 0.032, prev + 0.041, 0.226, 0.211, 0.185, 'ash', timber);
          box(u, y - 0.128, reach + 0.054, 0.066, 0.066, 0.037, 'iron', iron);
        }
      }
      for (let k = 0; k < count; k++) {
        const l = posts[k], r = posts[k + 1], span = r - l;
        const u = (l + r) / 2, t = k < count / 2 ? 1 : -1;
        const off = z + 0.031;
        const variant = (seed + k * 13 + j * 7) % 11;
        if (k === blind && (j === 1 || (seed + j) % 3 !== 0)) {
          rod([u - t * span * 0.48, y + 0.074, off], [u + t * span * 0.48, top - 0.136, off], 0.167, 0.129, timber);
          if (variant < 4) rod([u + t * span * 0.48, y + 0.074, off + 0.013], [u - t * span * 0.48, top - 0.136, off + 0.013], 0.151, 0.13, timber);
          else rod([u - t * span * 0.48, y + HH * 0.61, off], [u - t * span * 0.15, top - 0.136, off], 0.129, 0.116, timber);
          if (j === 1 && merchant && seed % 3 === 1) comet(u, y + HH * 0.506, z + 0.108, Math.min(1.16, span * 0.51), seed % 5 === 0 ? 0x802d22 : 0x2a4664);
          continue;
        }
        const oriel = k === cabinet && j === 1 && span > 2;
        let front = z;
        if (oriel) {
          const outer = Math.min(1.37, span * 0.46);
          const half = outer * 0.68;
          front += 0.584;
          const bayTop = top - 0.283;
          const plan: Plan[] = [[-outer, z], [-half, front], [half, front], [outer, z]];
          for (let i = 0; i < 3; i++) {
            const A = (q: number, Y: number): PointDeBati => [u + plan[q][0], Y, plan[q][1]];
            const len = Math.hypot(plan[i + 1][0] - plan[i][0], plan[i + 1][1] - plan[i][1]);
            for (const [lo, hi, mat, colour] of [
              [y - 0.035, y + 0.157, 'ash', timber],
              [y + 0.157, bayTop - 0.159, 'mortar', shade],
              [bayTop - 0.159, bayTop, 'ash', timber],
            ] as [number, number, string, number][])
              face(mat, colour, [A(i, lo), A(i + 1, lo), A(i + 1, hi), A(i, hi)], len / 2, (hi - lo) / 2);
          }
          for (const Y of [y - 0.034, bayTop]) face('ash', timber, plan.map(([dx, d]): PointDeBati => [u + dx, Y, d]), 1.2, 0.37);
          for (const s of sides) {
            const X = u + s * half;
            box(X, (y + bayTop) / 2, front, 0.143, bayTop - y, 0.162, 'ash', timber);
            box(X, y - 0.105, (front + prev) * 0.5, 0.169, 0.211, front - prev + 0.309, 'ash', timber);
            rod([X, y - 0.198, z - 0.056], [X, y - 0.198, front + 0.031], 0.136, 0.14, timber);
            rod([X, y - 0.664, prev + 0.032], [X, y - 0.184, front - 0.097], 0.14, 0.157, timber);
            rod([u + s * outer, y + 0.23, z + 0.02], [X, bayTop - 0.187, front + 0.01], 0.112, 0.104, timber);
          }
          box(u, y + 0.764, front, half * 2, 0.104, 0.168, 'ash', timber);
          for (const s of sides) {
            rod([u, y + 0.177, front + 0.041], [u + s * (half - 0.04), y + 0.727, front + 0.041], 0.094, 0.093, timber);
            box(u + s * half, y + 0.243, front + 0.096, 0.176, 0.107, 0.041, 'iron', iron);
            box(u + s * half, bayTop - 0.241, front + 0.096, 0.176, 0.107, 0.041, 'iron', iron);
            box(u + s * half, y + 0.243, front + 0.125, 0.038, 0.038, 0.021, 'iron', gold);
          }
          box(u, bayTop - 0.135, front + 0.102, half * 2 + 0.137, 0.038, 0.05, 'ash', 0xb28e5a);
          box(u, bayTop - 0.045, front, half * 2 + 0.306, 0.111, 0.245, 'ash', wood);
        }
        const ww = oriel ? Math.min(span * 0.49, 1.56) : Math.min(span * (artisan ? 0.436 : 0.498), variant < 4 ? 0.806 : 1.25);
        const wh = Math.min(variant < 4 ? 1.09 : 1.381, HH * 0.457);
        const b = y + (oriel ? 0.917 : 0.879 + 0.061 * (variant % 4));
        const glow = variant < 3 ? 0x483e30 : variant % 2 ? 0xffc475 : 0xf3cb8b;
        const arch = oriel || (merchant && (seed + j * 2) % 4 === 1) || (artisan && variant === 5);
        const twin = ww > 1.003 && arch;
        if (arch) {
          const n = twin ? 2 : 1;
          for (let pane = 0; pane < n; pane++) {
            const step = ww / n, a = u - ww * 0.5 + (pane + 0.5) * step;
            const radius = step * 0.453, spring = b + wh - radius;
            vitreCintree(a, b, front, radius, wh, glow, timber);
            if (twin && pane === 1) box(u, (b + spring) * 0.5, front + 0.076, 0.087, spring - b + 0.127, 0.129, 'ash', timber);
          }
        } else {
          panel('lattice', glow, u, b, front + 0.053, ww, wh);
          if (ww > 0.81) box(u, b + wh * 0.5, front + 0.071, 0.059, wh, 0.099, 'ash', timber);
          box(u, b + wh, front + 0.09, ww + 0.252, 0.144, 0.155, 'ash', timber);
        }
        const jamb = wh - (arch ? ww * (twin ? 0.2265 : 0.453) : 0);
        for (const s of sides) {
          const X = u + s * (ww * 0.5 + 0.017);
          box(X, b + jamb / 2, front + 0.073, 0.112, jamb + 0.12, 0.128, 'ash', timber);
          if (!oriel && span > ww + 1.191 && variant % 3 === 0) {
            const wing = Math.min(0.493, (span - ww - 0.513) * 0.5);
            const middle = X + s * (wing * 0.5 + 0.081);
            box(middle, b + jamb * 0.5, front + 0.091, wing, jamb, 0.076, 'ash', paint, 1.15);
            for (const fraction of [0.16, 0.84]) box(middle, b + jamb * fraction, front + 0.143, wing + 0.026, 0.057, 0.039, 'iron', iron);
          }
        }
        if (wh > 1.187) box(u, b + wh * 0.586, front + 0.092, ww, 0.067, 0.105, 'ash', timber);
        box(u, b - 0.053, front + 0.132, ww + 0.319, 0.129, 0.391, 'ash', wood);
        if (!oriel) {
          if (j === 1 || variant < 5) {
            const sill = b - 0.117;
            box(u, sill, off, span, 0.136, 0.135, 'ash', timber);
            const side = u + t * (span * 0.484);
            rod([side, y + 0.089, off + 0.01], [u - t * span * (variant % 2 ? 0.48 : 0.023), sill, off + 0.01], 0.124, 0.13, timber);
          }
          if (variant >= 5 && span > 1.88) rod([u - t * span * 0.485, top - 0.827, off], [u - t * span * 0.213, top - 0.132, off], 0.129, 0.151, timber);
        }
      }
    }
    const depth = over + (floors - 2) * jetty + 0.132;
    box(x, h - 0.108, depth * 0.5, w + 0.083, 0.188, depth + 0.2, 'ash', dark);
    for (let k = 0; k <= count * 2; k++)
      box(L + 0.127 + ((w - 0.254) * k) / (count * 2), h - 0.232, depth * 0.576, 0.118, 0.173, depth * 0.982, 'ash', wood);
  }

  function riveTracee(points: Plan[], len: number, { debut, fin, planches }: RiveTracee, color: number, oak: number) {
    const bord = (x: number, y: number, dessous = 0): PointDeBati => {
      const t = x / len + 0.5;
      const z = fin.profondeur * (1 - t) + debut.profondeur * t;
      return [x - fin.avance * (1 - t) + debut.avance * t, y - z * 0.2 - dessous, z];
    };
    const ep = 0.085;
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [X, Y] = points[i], w = X - x;
      if (w <= 0) continue;
      const a = bord(x, y), b = bord(X, Y), c = bord(x, y, ep), d = bord(X, Y, ep);
      const longueur = hypot(w, Y - y), profondeur = (a[2] + b[2]) / 2;
      const uToit = longueur / 3.3, vToit = profondeur / 3.3;
      face(planches ? 'worn' : 'roof', color, [[x, y, 0], a, b, [X, Y, 0]], 1, 1, 0, 0,
        [[0, vToit], [0, 0], [uToit, 0], [uToit, vToit]], 'exacts');
      face('ash', oak, [[x, y - ep, 0], [X, Y - ep, 0], d, c], longueur / 3, profondeur / 3);
      face('ash', oak, [c, d, b, a], longueur / 3, ep / 3);
      if (i === 1 && fin.bout) face('ash', oak, [[x, y - ep, 0], c, a, [x, y, 0]], a[2] / 3, ep / 3);
      if (i === points.length - 1 && debut.bout) face('ash', oak, [d, [X, Y - ep, 0], [X, Y, 0], b], b[2] / 3, ep / 3);
      if (Math.min(w, b[0] - a[0], profondeur) < 0.15) continue;
      const nombre = Math.max(1, Math.round(Math.min(w, b[0] - a[0]) / 0.69));
      for (let j = 0; j < nombre; j++) {
        const t = (j + 0.5) / nombre, u = x + w * t, v = y + (Y - y) * t - ep - 0.04;
        const [U, V, Z] = bord(u, v);
        const depart: PointDeBati = [u, v, 0], finChevron: PointDeBati = [U, V, Z];
        // La sous-face est triangulée de [x, y - ep, 0] à d. Le chevron suit son pli sur un rampant à coupe oblique.
        const tDiagonale = (u - x) / ((b[0] - x) * Z / b[2] - (U - u));
        const milieu: PointDeBati = [u + (U - u) * tDiagonale, y - ep - 0.04 + (b[1] - y) * tDiagonale * Z / b[2], Z * tDiagonale];
        if (Math.abs(milieu[1] - (v + (V - v) * tDiagonale)) < 0.003) rod(depart, finChevron, 0.1, 0.1, oak);
        else {
          rod(depart, milieu, 0.1, 0.1, oak);
          rod(milieu, finChevron, 0.1, 0.1, oak);
        }
      }
    }
  }

  function verge(len: number, profil: readonly { p: Plan; y: number }[], h: number, color: number, seed: number, depth: number | RiveTracee, sansFenetres?: boolean, riveSeule?: boolean) {
    // le côté p → q du profil court de +len/2 (p) à −len/2 (q) au repère du côté ; un seul sommet intérieur : le pignon
    const p = profil[0].p, q = profil[profil.length - 1].p;
    const abscisse = (s: Plan) => len * 0.5 - ((s[0] - p[0]) * (q[0] - p[0]) + (s[1] - p[1]) * (q[1] - p[1])) / len;
    const A: Plan = [-len * 0.5, profil[profil.length - 1].y], B: Plan = [len * 0.5, profil[0].y];
    const points: Plan[] = [A, ...profil.slice(1, -1).reverse().map((s): Plan => [abscisse(s.p), s.y]), B];
    const mid: Plan | undefined = points.length === 3 ? points[1] : undefined;
    const rise = mid ? mid[1] - h : 0;
    const oak = seed % 2 ? dark : 0x694430;
    if (typeof depth !== 'number') return riveTracee(points, len, depth, color, oak);
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [X, T] = points[i], w = X - x;
      if (w < 0.07) continue;
      const dz = 0.036 - Math.max(0, 0.093 - Math.abs(y - T) * 0.06);
      face('roof', color, [[x, y + 0.018, -0.015], [X, T + 0.018, -0.015], [X, T + dz, depth], [x, y + dz, depth]], w / 3.3, depth / 3.3);
      rod([x, y + dz - 0.128, depth], [X, T + dz - 0.128, depth], 0.237, 0.147, oak);
      rod([x, y + dz - 0.05, depth + 0.079], [X, T + dz - 0.05, depth + 0.079], 0.051, 0.053, 0x966843);
      for (let j = 0; j < w - 0.22; j += 0.69) {
        const t = (j + 0.126) / w;
        box(x + w * t, y + (T - y) * t - 0.157, depth * 0.5, 0.135, 0.184, depth + 0.146, 'ash', oak);
      }
    }
    if (riveSeule) return;
    if (!mid || rise < 2.6 || Math.min(mid[0] - A[0], B[0] - mid[0]) < 1.17 || Math.max(A[1], B[1]) > h + 0.52 * rise) {
      if (Math.max(A[1], B[1], mid?.[1] || 0) < h + 0.53) return;
      const z = depth - 0.252;
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1], [X, T] = points[i];
        if (X - x < 0.07) continue;
        const n = Math.max(1, Math.round((X - x) / 1.53));
        face('mortar', seed % 2 ? 0xe4c49c : 0xc9a676, [[x, h, z], [X, h, z], [X, T, z], [x, y, z]], 1, 1, 0, 0, [[x / 3, 0], [X / 3, 0], [X / 3, (T - h) / 3], [x / 3, (y - h) / 3]]);
        rod([x, y - 0.125, z + 0.029], [X, T - 0.125, z + 0.029], 0.197, 0.176, oak);
        for (let k = 0; k <= n; k++) {
          const u = x + ((X - x) * k) / n, ht = y + ((T - y) * k) / n - h;
          if (ht < 0.22) continue;
          box(u, h + ht * 0.5, z + 0.026, 0.146, ht, 0.168, 'ash', oak);
          if (k === 0 || k === n) box(u, h + ht * 0.5, z * 0.5, 0.135, ht, z + 0.038, 'ash', oak);
          if (k < n && ht > 1.17) rod([u, h + ht * 0.77, z + 0.033], [u + (X - x) / n, h + 0.041, z + 0.033], 0.132, 0.141, oak);
        }
      }
      box(0, h, z, len, 0.177, 0.322, 'ash', oak);
      for (let j = 1; j < profil.length - 1; j++) {
        const baie = baieDePignon(profil, j, h);
        if (baie && !sansFenetres) windowAt(abscisse(profil[j].p), baie.bas + baie.hauteur / 2, z + 0.057, baie.largeur, baie.hauteur, oak, seed, false);
      }
      return;
    }
    const [x, y] = mid, left = x - A[0], right = B[0] - x, span = Math.min(left, right);
    const offset = depth - 0.228, wid = Math.min(span * 0.56, 1.51), wh = Math.min(1.59, rise * 0.351), sill = h + rise * 0.183;
    for (const s of sides) {
      const X = s < 0 ? A[0] : B[0], T = s < 0 ? A[1] : B[1];
      face('mortar', seed % 3 === 0 ? 0xc99c6d : 0xedd3a9, [[x, h, offset], [X, h, offset], [X, T, offset], [x, y, offset]], 1, 1, 0, 0, [[x / 3, 0], [X / 3, 0], [X / 3, (T - h) / 3], [x / 3, rise / 3]]);
      face('ash', oak, [[X, h, 0], [X, T, 0], [X, T, offset], [X, h, offset]], 0.21, (T - h) / 3);
      rod([x, y - 0.158, offset + 0.02], [X, T - 0.105, offset + 0.02], 0.162, 0.184, oak);
      const u = x + s * (wid * 0.5 + 0.131);
      const top = y + (T - y) * Math.abs((u - x) / (X - x));
      box(u, (h + top) * 0.5, offset + 0.049, 0.157, top - h, 0.184, 'ash', oak);
      if (top > h + 1) rod([X, h + 0.15, offset + 0.054], [u, top - 0.271, offset + 0.054], 0.134, 0.14, oak);
    }
    box((A[0] + B[0]) / 2, h + 0.037, offset, len, 0.246, 0.382, 'ash', oak);
    box(x, y - rise * 0.197, offset + 0.041, 0.135, rise * 0.39, 0.193, 'ash', oak);
    const v = sill + wh + 0.121;
    box(x, v, offset + 0.064, Math.min(span * 1.41, wid + 1.452), 0.162, 0.224, 'ash', oak);
    if (!sansFenetres) windowAt(x, sill + wh * 0.5, offset + 0.068, wid, wh, 0x694932, seed, seed % 3 === 1 && span > wid + 0.25);
  }

  /** joinery.js — lantern. */
  function lantern(x: number, y: number, z: number) {
    rod([x, y + 0.56, z], [x, y + 0.56, z + 0.72], 0.055, 0.066, iron, 'iron');
    rod([x, y + 0.17, z], [x, y + 0.56, z + 0.46], 0.046, 0.048, iron, 'iron');
    const axe = z + 0.619, noir = 0x312c29, laiton = 0xa57a42;
    cyl(x, y + 0.295, axe, 0.014, 0.272, 'iron', iron);
    hoop(x, y + 0.264, axe, 0.043, laiton, 0.01);
    cyl(x, y + 0.196, axe, 0.031, 0.04, 'iron', noir, 0.02);
    cyl(x, y + 0.12, axe, 0.15, 0.08, 'iron', noir, 0.045, 8);
    cyl(x, y + 0.101, axe, 0.133, 0.023, 'iron', laiton, 0.14, 8);
    cyl(x, y - 0.176, axe, 0.103, 0.285, 'glow', 0xffb358, 0.103, 8);
    for (let i = 0; i < 8; i++) {
      const angle = i * PI / 4;
      cyl(x + 0.105 * cos(angle), y - 0.18, axe + 0.105 * sin(angle), 0.009, 0.288, 'iron', noir, 0.009, 6);
    }
    cyl(x, y - 0.197, axe, 0.122, 0.026, 'iron', laiton, 0.128, 8);
    cyl(x, y - 0.245, axe, 0.04, 0.052, 'iron', noir, 0.125, 8);
    cyl(x, y - 0.27, axe, 0.018, 0.029, 'iron', noir, 0.036, 8);
  }

  /** `fascia` de `joinery.js`, sa géométrie : la toile peinte de `words` est la matière `enseigne-peinte:<words>` de l'hôte. */
  function fascia(x: number, y: number, z: number, w: number, h: number, words: string, paint: number) {
    box(x, y, z, w + 0.096, h + 0.083, 0.152, 'ash', paint, 1.7);
    for (const s of sides) box(x, y + s * (h * 0.5 + 0.053), z, w + 0.184, 0.072, 0.237, 'ash', dark);
    panel(`enseigne-peinte:${words}`, 0xffffff, x, y - h / 2, z + 0.081, w, h);
  }

  return { windowAt, fenetreCintree, archedDoor, narrow, bay, verge, comet, lantern, fascia };
}
