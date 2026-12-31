/** Le fil d'un décor sans UV : chaque pièce de son maillage reçoit le motif de sa matière le long de sa plus grande
 *  longueur, à une place du motif qui lui est propre. MyEdO/game#7949 */
import { BufferAttribute, BufferGeometry } from 'three';
import { METRES_PAR_MOTIF } from './matieres';

/** Le motif d'une matière de décor tient en un mètre, quand ses images en couvrent `METRES_PAR_MOTIF` au bâti. */
const SERRE = METRES_PAR_MOTIF;
/** Deux sommets à moins d'un cinquième de millimètre sont le même. */
const PAR_METRE = 5e3;
/** Une cote de sommet tient en dix-sept bits, trois en un entier exact. */
const COTES = 2 ** 17;
/** En deçà de ce rapport de longueurs (au carré), une pièce ronde ou cubique n'a pas de fil : elle prend l'axe x. */
const ALLONGEE = 1.3;

type Axes = readonly [number, number, number, number, number, number, number, number, number];

/** La direction la plus étendue de la covariance `c` (xx, xy, xz, yy, yz, zz), et son étendue. */
function etendue(c: readonly number[]): [number, number, number, number] {
  let [x, y, z] = [c[0] + 1e-9, c[3] * 0.7 + 1e-9, c[5] * 0.9 + 1e-9], l = 0;
  for (let k = 0; k < 24; k++) {
    const [u, v, w] = [c[0] * x + c[1] * y + c[2] * z, c[1] * x + c[3] * y + c[4] * z, c[2] * x + c[4] * y + c[5] * z];
    l = Math.hypot(u, v, w);
    if (l < 1e-14) break;
    [x, y, z] = [u / l, v / l, w / l];
  }
  const n = Math.hypot(x, y, z) || 1;
  return [x / n, y / n, z / n, l];
}

/** Le repère d'une pièce de covariance `c` : son fil, puis ses deux travers. */
function repere(c: readonly number[]): Axes {
  const [x, y, z, l] = etendue(c);
  const reste = [c[0] - l * x * x, c[1] - l * x * y, c[2] - l * x * z, c[3] - l * y * y, c[4] - l * y * z, c[5] - l * z * z];
  const [u, v, w, m] = etendue(reste);
  if (l < ALLONGEE * m) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  // Le travers se redresse sur le fil ; une pièce sans largeur en prend un quelconque.
  const p = u * x + v * y + w * z;
  let [a, b, d] = [u - p * x, v - p * y, w - p * z];
  if (m < 1e-10 || Math.hypot(a, b, d) < 0.1) [a, b, d] = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y];
  const n = Math.hypot(a, b, d);
  [a, b, d] = [a / n, b / n, d / n];
  return [x, y, z, a, b, d, y * d - z * b, z * a - x * d, x * b - y * a];
}

/** Les pièces d'un maillage : la racine de chaque sommet, ceux de même place et d'un même triangle réunis. */
function pieces(p: ArrayLike<number>, index: ArrayLike<number>): Uint32Array {
  const n = p.length / 3, parent = new Uint32Array(n), vus = new Map<number, number>();
  const cote = (v: number) => (Math.round(v * PAR_METRE) + COTES * 1.5) % COTES;
  const racine = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < n; i++) {
    const cle = (cote(p[3 * i]) * COTES + cote(p[3 * i + 1])) * COTES + cote(p[3 * i + 2]);
    parent[i] = vus.get(cle) ?? i;
    if (parent[i] === i) vus.set(cle, i);
  }
  for (let t = 0; t < index.length; t += 3) for (const k of [1, 2]) parent[racine(index[t + k])] = racine(index[t]);
  return parent.map((_, i) => racine(i));
}

/** L'index `rangs` de `sommets` sommets, sur seize bits quand ils y tiennent. */
export const indexSerre = (rangs: Uint32Array, sommets: number) => new BufferAttribute(sommets <= 0xffff ? Uint16Array.from(rangs) : rangs, 1);

/** Vrai quand le modèle ne dit rien de son motif : sans UV, ou toutes au même point. */
export function estSansMotif(geometrie: BufferGeometry): boolean {
  const uv = geometrie.attributes.uv;
  return !uv || Array.from({ length: uv.count }, (_, i) => i).every((i) => uv.getX(i) === uv.getX(0) && uv.getY(i) === uv.getY(0));
}

const faites = new WeakMap<BufferGeometry, BufferGeometry>();

/** `geometrie`, sans motif, avec les UV de son fil et les teintes de ses sommets : par pièce, les deux axes du repère que sa face regarde le moins, en
 *  motifs ; un sommet que partagent deux faces d'axes différents se dédouble. */
export function geometrieAuFil(geometrie: BufferGeometry): BufferGeometry {
  const deja = faites.get(geometrie);
  if (deja) return deja;
  const p = geometrie.getAttribute('position').array, n = p.length / 3;
  const index = geometrie.index?.array ?? Uint32Array.from({ length: n }, (_, i) => i), piece = pieces(p, index);
  const sommes = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const s = sommes.get(piece[i]) ?? sommes.set(piece[i], new Array<number>(10).fill(0)).get(piece[i])!, [x, y, z] = [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
    [1, x, y, z, x * x, x * y, x * z, y * y, y * z, z * z].forEach((v, k) => { s[k] += v; });
  }
  const reperes = new Map([...sommes].map(([racine, [m, x, y, z, xx, xy, xz, yy, yz, zz]], rang) => {
    const [a, b, c] = [x / m, y / m, z / m];
    return [racine, { axes: repere([xx / m - a * a, xy / m - a * b, xz / m - a * c, yy / m - b * b, yz / m - b * c, zz / m - c * c]), centre: [a, b, c], place: [(rang * 0.618034) % 1, (rang * 0.754878) % 1] }] as const;
  }));

  const source: number[] = [], uv: number[] = [], neuf = new Uint32Array(index.length), places = [new Int32Array(n).fill(-1), new Int32Array(n).fill(-1), new Int32Array(n).fill(-1)];
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [3 * index[t], 3 * index[t + 1], 3 * index[t + 2]], { axes: e, centre, place } = reperes.get(piece[index[t]])!;
    const [ux, uy, uz, vx, vy, vz] = [p[j] - p[i], p[j + 1] - p[i + 1], p[j + 2] - p[i + 2], p[k] - p[i], p[k + 1] - p[i + 1], p[k + 2] - p[i + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const vers = [0, 1, 2].map((a) => Math.abs(nx * e[3 * a] + ny * e[3 * a + 1] + nz * e[3 * a + 2]));
    const face = vers[1] >= vers[0] && vers[1] >= vers[2] ? 1 : vers[2] >= vers[0] ? 2 : 0, [a, b] = face === 0 ? [1, 2] : face === 1 ? [0, 2] : [0, 1];
    for (let s = 0; s < 3; s++) {
      const o = index[t + s];
      if (places[face][o] < 0) {
        const [x, y, z] = [p[3 * o] - centre[0], p[3 * o + 1] - centre[1], p[3 * o + 2] - centre[2]];
        places[face][o] = source.push(o) - 1;
        uv.push((x * e[3 * a] + y * e[3 * a + 1] + z * e[3 * a + 2]) * SERRE + place[0] * METRES_PAR_MOTIF, (x * e[3 * b] + y * e[3 * b + 1] + z * e[3 * b + 2]) * SERRE + place[1] * METRES_PAR_MOTIF);
      }
      neuf[t + s] = places[face][o];
    }
  }
  const g = new BufferGeometry();
  g.name = geometrie.name;
  for (const nom of ['position', 'normal', 'color']) {
    const de = geometrie.getAttribute(nom);
    if (!de) continue;
    // Une normale tient sur quatre octets, comme celles du bâti : la ville tient des millions de ces sommets.
    const lu = nom === 'normal' ? new BufferAttribute(new Int8Array(4 * source.length), 4, true) : new BufferAttribute(new Float32Array(de.itemSize * source.length), de.itemSize);
    for (let i = 0; i < source.length; i++) for (let k = 0; k < de.itemSize; k++) lu.setComponent(i, k, de.getComponent(source[i], k));
    g.setAttribute(nom, lu);
  }
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(indexSerre(neuf, source.length));
  faites.set(geometrie, g);
  return g;
}
