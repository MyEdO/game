/** LES RELIEFS DU PONT D'UBERSREIK (Guide VF 04 l.174) : `clef`, `pileCentrale`, `entrelacs` et `pilastre` de `grodni-reliefs.js`
 *  du POC. Coordonnées de la face, les mêmes des deux côtés : droite, hauteur, saillie. MyEdO/game#7264 */
import type { PointDeBati, UvDeBati } from './atelier';

/** Ce que les reliefs demandent à l'atelier. */
export interface Tailleur {
  face(m: string, c: number, points: readonly PointDeBati[], u: number, v: number, uv?: readonly UvDeBati[]): void;
  box(x: number, y: number, s: number, w: number, h: number, d: number, m: string, c: number, echelle?: number): void;
}
type Coin = readonly [number, number];

const { PI, sin, cos } = Math, DEUX = [-1, 1] as const;
const OMBRE = 0x202226, JOINT = 0x11151a, ARDOISE = 0x596068, GRANIT = 0x838991, POLI = 0xa9aeb1, BRONZE = 0xbd8340, OR = 0xe6b666;

/** Le ciseau posé au nu `x` de la face `cote`, à l'abscisse `s` et la hauteur `y`, à l'échelle `k`. */
function ciseau({ face, box }: Tailleur, cote: number, s: number, y: number, x: number, k = 1) {
  const pt = ([u, v, p]: PointDeBati): PointDeBati => [cote * (x + k * p), y + k * v, s - cote * k * u];
  const dalle = (points: readonly PointDeBati[], c: number, m = 'flat') =>
    face(m, c, points.map(pt), 1, 1, points.map(([u, v, p]) => [(u + p * 0.67) / 4.3, (v + p * 0.43) / 4.3]));
  const bloc = (u: number, v: number, p: number, w: number, h: number, d: number, c: number, m = 'stone') => box(...pt([u, v, p]), k * d, k * h, k * w, m, c, 4.2);
  /** Le listel de `contour`, taillé du fond `p` au nu `q`, sous un biseau `b`. */
  function relief(contour: readonly Coin[], p: number, q: number, b: number, c: number, flanc = ARDOISE, clair = POLI, m = 'flat') {
    const n = contour.length, centre = contour.reduce(([X, Y], [u, v]) => [X + u / n, Y + v / n] as const, [0, 0] as Coin);
    const bord = (i: number, d: number, t = 0): PointDeBati => [contour[i][0] + (centre[0] - contour[i][0]) * t, contour[i][1] + (centre[1] - contour[i][1]) * t, d];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = bord(i, p), z = bord(j, p), A = bord(i, q - b * 0.32), Z = bord(j, q - b * 0.32), D = bord(i, q, b), E = bord(j, q, b);
      dalle([a, z, Z, A], flanc, m);
      dalle([A, Z, E, D], (a[1] + z[1]) / 2 >= centre[1] ? clair : flanc, m);
      dalle([[centre[0], centre[1], q], D, E], c, m);
    }
  }
  function ruban(a: Coin, b: Coin, w: number, p: number, q: number, c: number, flanc = OMBRE, haut = POLI) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const bord = ([u, v]: Coin, f: number): Coin => [u - (dy * f * w) / (2 * l), v + (dx * f * w) / (2 * l)];
    relief([bord(a, -1), bord(b, -1), bord(b, 1), bord(a, 1)], p, q, 0.107, c, flanc, haut);
  }
  return { dalle, bloc, relief, ruban };
}

/** Les rangs du casque : hauteur, demi-largeur, profondeur et teinte. */
const CASQUE = [
  [2.786, 0.518, 0.395, 0x373d40], [2.872, 0.674, 0.589, 0x535e66], [3.057, 0.822, 0.74, 0x676e73], [3.307, 0.916, 0.835, 0x485058],
  [3.385, 0.929, 0.831, JOINT], [3.419, 0.984, 0.914, 0x373b40], [3.46, 0.996, 0.932, 0x858d94], [3.735, 0.974, 0.912, 0x666d74],
  [3.774, 0.953, 0.89, 0x22272d], [3.809, 0.915, 0.852, 0x4b525b], [3.951, 0.876, 0.825, 0x9cadbe], [4.118, 0.798, 0.765, 0xbfcedd],
  [4.264, 0.676, 0.653, 0xc0d1e4], [4.382, 0.511, 0.471, 0xcbd6e5], [4.471, 0.301, 0.27, 0xc2cbda], [4.501, 0.012, 0.011, 0xacb9c9],
];

/** La clef d'une grande arche, sous la voie à `hauteur` : un nain casqué, sa barbe en deux gorges. */
export function clef(t: Tailleur, cote: number, s: number, hauteur: number) {
  const { bloc, dalle, relief, ruban } = ciseau(t, cote, s, hauteur - 5.9, 8.2, 1.25);
  bloc(0, 2.52, -0.092, 3.52, 4.08, 0.835, 0x44484a);
  bloc(0, 2.48, 0.343, 3.084, 4.027, 0.158, JOINT, 'flat');
  const lueurs = 14;
  for (let i = 0; i < lueurs; i++) {
    const v = 0.542 + (3.99 * i) / lueurs, V = v + 3.99 / lueurs, l = 0.5 - 0.5 * cos(PI * Math.min(1, (i / lueurs) * 1.21));
    const c = Math.round(44 + 113 * l) * 65536 + Math.round(34 + 72 * l) * 256 + Math.round(26 + 28 * l);
    dalle([[-1.408, v, 0.441], [1.408, v, 0.441], [1.408, V, 0.441], [-1.408, V, 0.441]], c, 'glow');
  }
  dalle([[-1.74, 0, 1.022], [1.74, 0, 1.022], [1.74, 0.44, 1.06], [-1.74, 0.44, 1.06]], ARDOISE, 'stone');
  dalle([[-1.74, 0, 1.022], [-1.74, 0.36, -0.81], [1.74, 0.36, -0.81], [1.74, 0, 1.022]], OMBRE, 'stone');
  bloc(0, 0.429, 0.2, 3.58, 0.116, 1.86, GRANIT);
  bloc(0, 0.5, 0.533, 3.44, 0.053, 1.122, POLI, 'flat');
  for (const f of DEUX) {
    dalle([[f * 1.74, 0, 1.022], [f * 1.74, 0.44, 1.06], [f * 1.74, 0.44, -0.81], [f * 1.74, 0.36, -0.81]], ARDOISE, 'stone');
    bloc(f * 1.565, 2.51, 0.313, 0.37, 4.034, 1.119, 0x5b6369);
    bloc(f * 1.556, 2.51, 0.883, 0.261, 4.03, 0.095, 0xb6c1cb, 'lime');
    bloc(f * 1.401, 2.51, 0.808, 0.052, 4.012, 0.202, OMBRE, 'flat');
    bloc(f * 1.69, 2.51, 0.926, 0.044, 4.01, 0.058, GRANIT, 'flat');
  }
  bloc(0, 4.529, 0.219, 3.627, 0.144, 1.478, ARDOISE);
  const pan = (w: number, bas: number, haut: number, r: number): Coin[] => [[-w, bas], [w, bas], [w, haut - r], [w - r, haut], [-w + r, haut], [-w, haut - r]];
  relief(pan(1.038, 0.534, 2.968, 0.406), 0.456, 1.033, 0.069, GRANIT, 0x343e42, POLI, 'stone');
  relief(pan(0.851, 0.61, 2.812, 0.313), 1.032, 1.158, 0.085, ARDOISE, 0x41494b, POLI);
  relief(pan(0.697, 0.688, 2.554, 0.269), 1.156, 1.187, 0.028, JOINT, OMBRE, 0x353c3e);
  for (const f of DEUX) {
    const gorge: Coin[] = [[0.125, 0.755], [0.571, 0.755], [0.571, 2.205], [0.363, 2.452], [0.125, 2.452]];
    relief(gorge.map(([u, v]) => [u * f, v]), 1.18, 1.267, 0.1, 0x9dabb6, 0x363e43, GRANIT, 'lime');
    ruban([f * 0.677, 2.331], [f * 0.963, 2.632], 0.056, 1.039, 1.171, 0x34393a);
    ruban([f * 0.536, 0.769], [f * 0.535, 2.211], 0.062, 1.248, 1.296, GRANIT);
  }
  relief([[-0.103, 0.732], [0.103, 0.732], [0.103, 2.457], [-0.103, 2.457]], 1.18, 1.366, 0.155, GRANIT, 0x3e474b, POLI);
  bloc(0, 0.706, 1.24, 1.275, 0.057, 0.168, GRANIT, 'flat');
  const COTES = 12, coin = ([v, w, d]: number[], i: number): PointDeBati => [w * sin(PI * (i / COTES - 0.5)), v, 0.745 + d * cos(PI * (i / COTES - 0.5))];
  for (let j = 1; j < CASQUE.length; j++) for (let i = 0; i < COTES; i++) {
    const a = CASQUE[j - 1], b = CASQUE[j];
    dalle([coin(a, i), coin(a, i + 1), coin(b, i + 1), coin(b, i)], b[3], j >= 10 ? 'lime' : j === 7 ? 'iron' : 'flat');
  }
  for (const f of DEUX) {
    const facette = (points: readonly PointDeBati[], c: number) => dalle(points.map(([u, v, d]) => [f * u, v, d]), c);
    facette([[0.065, 3.413, 1.642], [0.813, 3.409, 1.236], [0.636, 3.208, 1.356], [0.115, 2.899, 1.52]], JOINT);
    facette([[0.142, 3.325, 1.65], [0.659, 3.349, 1.47], [0.16, 3.019, 1.603]], 0x586269);
    facette([[0.126, 3.361, 1.652], [0.681, 3.366, 1.482], [0.592, 3.311, 1.526], [0.143, 3.293, 1.657]], 0x181d22);
    facette([[0.162, 2.903, 1.517], [0.691, 3.281, 1.444], [0.847, 3.349, 1.229], [0.621, 2.931, 1.203]], 0x858c90);
    facette([[0.167, 2.899, 1.522], [0.698, 3.283, 1.451], [0.689, 3.323, 1.46], [0.159, 2.954, 1.585]], 0x343940);
    facette([[0, 3.415, 1.731], [0.161, 3.396, 1.633], [0.117, 2.833, 1.517], [0, 2.803, 1.666]], f > 0 ? 0x656e75 : 0x9ca5ab);
  }
}

/** Le blason de bronze de la pile centrale, sous la voie à `hauteur`. */
export function pileCentrale(t: Tailleur, cote: number, s: number, hauteur: number) {
  const { bloc, relief, ruban } = ciseau(t, cote, s, hauteur - 4.1, 8.42);
  bloc(0, -0.013, -0.27, 6.12, 5.981, 1.03, 0x454a45);
  for (const f of DEUX) for (let i = 0; i < 3; i++) {
    const b = 2.49 - 0.506 * i, a = 4.66 - 0.595 * i, p = 0.044 * i;
    const aile: Coin[] = [[0.52, b + 0.376], [a, b + 0.376], [a - 0.484, b - 0.05], [2.47 - i * 0.19, b - 0.05], [1.236, b - 1.42]];
    relief(aile.map(([u, v]) => [f * u, v]), 0.57, 0.82 + p, 0.052, 0xdf9a44, 0x674225, OR, 'iron');
    ruban([f * (2.409 - i * 0.19), b - 0.032], [f * (a - 0.496), b - 0.032], 0.073, 0.865 + p, 0.951 + p, OR);
    ruban([f * (2.47 - i * 0.19), b - 0.058], [f * 1.248, b - 1.41], 0.095, 0.864 + p, 0.95 + p, 0x78471f);
  }
  relief([[-2.196, -1.98], [2.196, -1.98], [2.315, -0.872], [0.674, 2.954], [-0.674, 2.954], [-2.315, -0.872]], 0.632, 1.068, 0.064, 0x596257, 0x303935, GRANIT, 'stone');
  const gemme = (w: number, h: number): Coin[] => [[-w, -h * 0.6], [0, -h], [w, -h * 0.6], [w, h * 0.6], [0, h], [-w, h * 0.6]];
  relief(gemme(0.896, 1.616), 1.069, 1.18, 0.07, 0x28251c, OMBRE, BRONZE);
  relief(gemme(0.734, 1.463), 1.181, 1.361, 0.12, BRONZE, 0x734821, OR, 'iron');
  relief(gemme(0.533, 1.152), 1.364, 1.51, 0.103, 0x613720, 0x3c3023, 0xffcf78);
  relief(gemme(0.393, 0.974), 1.512, 1.691, 0.27, 0xb36a2d, 0x744721, OR, 'iron');
  for (const f of DEUX) bloc(0, f * 1.322, 1.44, 0.172, 0.577, 0.327, OR, 'iron');
}

/** La tresse de bronze à deux brins d'un panneau haut de `h` et large de `w`, au nu `x` : chacun passe dessus, puis dessous. */
export function entrelacs(t: Tailleur, cote: number, s: number, y: number, h: number, w: number, x: number) {
  const { bloc, ruban, relief } = ciseau(t, cote, s, y, x);
  const n = Math.max(2, Math.round(h / (w * 0.85))), pas = (h - 0.16) / n, p = 0.365, b = w * 0.285, g = w * 0.144;
  bloc(0, h / 2, 0.006, w + 0.228, h + 0.193, 0.604, 0x59635f);
  bloc(0, h / 2, 0.317, w, h, 0.088, 0x302d22, 'flat');
  for (const f of DEUX) {
    bloc(f * w * 0.467, h / 2, p + 0.05, 0.104, h, 0.136, 0x95764a, 'flat');
    bloc(f * w * 0.517, h / 2, p + 0.024, 0.06, h + 0.07, 0.152, GRANIT, 'flat');
  }
  for (const j of [0, h]) bloc(0, j, p + 0.024, w + 0.116, 0.114, 0.141, BRONZE, 'iron');
  for (let i = 0; i < n; i++) for (const f of DEUX) {
    const a = 0.08 + pas * i, de: Coin = [b * f, a], vers: Coin = [-b * f, a + pas], dessus = (i % 2 === 0) === (f === 1), u = dessus ? 0.621 : 0.484;
    ruban(de, vers, g * 1.14, p, u, 0x49351e, OMBRE, 0x977446);
    ruban(de, vers, g, p + 0.047, u + 0.039, dessus ? 0xd4a15b : 0xab763d, 0x73502d, OR);
    if (i + 1 < n) relief([[f * b, a + pas - g * 0.79], [f * (b + g * 0.74), a + pas], [f * b, a + pas + g * 0.79], [f * (b - g * 0.59), a + pas]], p, 0.601, 0.121, BRONZE, 0x584025, OR);
  }
  for (const v of [0.08, h - 0.08]) ruban([-b, v], [b, v], g * 0.75, p, 0.604, BRONZE);
}

/** Le pilastre d'une pile de rive, haut de `h` : une tête de nain sur son fût. */
export function pilastre(t: Tailleur, cote: number, s: number, h: number) {
  const { bloc, relief, ruban, dalle } = ciseau(t, cote, s, 0, 7.95);
  const a = h - 0.133, b = a - 1.228, y = Math.max(0.82, b - 3.15);
  bloc(0, (a + 0.267) / 2, 0.077, 1.455, a - 0.267, 0.58, 0x535c55);
  bloc(0, (a + y) / 2, 0.383, 1.345, a - y, 0.088, 0x2d3334, 'flat');
  bloc(0, a - 0.681, 0.444, 1.221, 1.355, 0.067, 0x946735, 'glow');
  relief([[-0.574, y], [0.574, y], [0.574, b - 0.247], [0.381, b], [-0.381, b], [-0.574, b - 0.247]], 0.424, 0.709, 0.096, 0x737b77, 0x3f4541, GRANIT, 'stone');
  relief([[-0.361, y + 0.146], [0.361, y + 0.146], [0.361, b - 0.579], [0, b - 0.239], [-0.361, b - 0.579]], 0.715, 0.744, 0.087, OMBRE, 0x282e2c, GRANIT);
  for (const f of DEUX) {
    bloc(f * 0.173, (b + y - 0.481) / 2, 0.78, 0.255, b - y - 0.848, 0.105, 0x636b69, 'flat');
    ruban([f * 0.369, b - 0.56], [0, b - 0.212], 0.07, 0.728, 0.839, GRANIT);
    ruban([f * 0.589, y + 0.021], [f * 1.05, y - 0.499], 0.288, 0.356, 0.689, GRANIT, ARDOISE, POLI);
  }
  for (const j of [0.127, y - 0.037, b - 1.019]) bloc(0, j, 0.427, 1.45, 0.138, 0.808, GRANIT, 'stone');
  const rangs = [[-0.016, 0.341, 0.249], [0.266, 0.545, 0.499], [0.577, 0.574, 0.553], [0.717, 0.573, 0.573], [0.936, 0.497, 0.496], [1.106, 0.342, 0.342], [1.2, 0.063, 0.071]];
  const coin = ([v, w, d]: number[], i: number): PointDeBati => [w * sin((i * PI) / 10), b + v, 0.488 + d * cos((i * PI) / 10)];
  for (let j = 1; j < rangs.length; j++) for (let i = -5; i < 5; i++) {
    dalle([coin(rangs[j - 1], i), coin(rangs[j - 1], i + 1), coin(rangs[j], i + 1), coin(rangs[j], i)], j === 3 ? 0x363c40 : 0x858d8d);
  }
  for (const f of DEUX) {
    for (let i = 0; i < 4; i++) {
      const joue = (j: number, bas: boolean): PointDeBati => {
        const u = 0.061 + 0.104 * j, v = bas ? 0.143 + 0.089 * j : 0.556, w = 0.519 + 0.085 * v;
        return [f * u, b + v, 0.505 + (0.427 + 0.235 * v) * Math.sqrt(1 - (u / w) ** 2)];
      };
      dalle([joue(i, false), joue(i + 1, false), joue(i + 1, true), joue(i, true)], JOINT);
    }
    dalle([[0, b + 0.57, 1.122], [f * 0.084, b + 0.57, 1.09], [f * 0.078, b + 0.14, 1.001], [0, b + 0.103, 1.05]], f > 0 ? GRANIT : POLI);
  }
}

/** Un treillis tressé dans son losange, centré à la hauteur `y` : ses mailles luisent, couchées d'un côté puis de l'autre. */
export function treillis(t: Tailleur, cote: number, s: number, y: number) {
  const { dalle, relief } = ciseau(t, cote, s, y, 7.72);
  const w = 1.55, h = 2.45, pas = 0.36, losange = (k: number): Coin[] => [[0, -h * k], [w * k, -h * 0.2 * k], [w * k, h * 0.2 * k], [0, h * k], [-w * k, h * 0.2 * k], [-w * k, -h * 0.2 * k]];
  relief(losange(1.12), 0, 0.16, 0.05, BRONZE, 0x5a4125, OR, 'iron');
  dalle(losange(1.02).map(([u, v]) => [u, v, 0.175]), JOINT);
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const u = (i + j) * pas, v = (i - j) * pas;
    if (Math.abs(u) > w - 0.2 || Math.abs(v) > h * (1 - 0.8 * Math.abs(u) / w) - 0.22) continue;
    const g = (i + j) % 2 ? 1 : -1, L = 0.17, e = 0.066;
    dalle([[u - L - e * g, v - L * g + e, 0.19], [u - L + e * g, v - L * g - e, 0.19], [u + L + e * g, v + L * g - e, 0.19], [u + L - e * g, v + L * g + e, 0.19]], [0xffd07a, 0xf0a544, 0xffbe5e][(i * i + j + 9) % 3], 'glow');
  }
}

/** Une fenêtre à deux jours étroits sous un arc à pans, son pied à la hauteur `y`. */
export function fenetreGeminee(t: Tailleur, cote: number, s: number, y: number) {
  const { dalle, bloc, relief } = ciseau(t, cote, s, y, 7.7);
  const arc = (w: number, bas: number, haut: number): Coin[] => [[-w, bas], [w, bas], [w, haut - w * 0.8], [w * 0.5, haut], [-w * 0.5, haut], [-w, haut - w * 0.8]];
  relief(arc(0.82, -0.12, 2.02), 0, 0.2, 0.09, ARDOISE, 0x3c4447, GRANIT, 'stone');
  dalle(arc(0.62, 0.04, 1.84).map(([u, v]) => [u, v, 0.215]), JOINT);
  for (const f of DEUX) dalle(arc(0.17, 0.2, 1.5).map(([u, v]) => [u + f * 0.25, v, 0.23]), f > 0 ? 0xffe0a0 : 0xffcf86, 'glow');
  bloc(0, -0.16, 0.18, 1.9, 0.2, 0.5, GRANIT);
}
