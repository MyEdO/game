/**
 * LES TRACÉS SVG LUS EN POINTS : l'attribut `d` d'un tracé en commandes absolues, passées par une matrice, et ses points.
 * La lecture commune du dépôt, sans DOM. MyEdO/game#7981
 */

export type Point = readonly [x: number, y: number];
/** Une boîte : son coin haut gauche, sa largeur et sa hauteur. */
export type Boite = readonly [x: number, y: number, largeur: number, hauteur: number];
/** Une transformation affine, dans l'ordre de `matrix()` en SVG. */
export type Matrice = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
export const IDENTITE: Matrice = [1, 0, 0, 1, 0, 0];

/** Un segment d'un tracé, en coordonnées absolues : `H` et `V` y sont des `L`, `S` et `T` des `C` et des `Q`. */
export type Segment = readonly [lettre: 'M' | 'L' | 'Q' | 'C' | 'A' | 'Z', ...valeurs: number[]];

const ARGUMENTS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Les segments absolus de l'attribut `d`. */
export function segmentsDe(d: string): Segment[] {
  const jetons = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [], segments: Segment[] = [];
  let i = 0, commande = '', x = 0, y = 0, x0 = 0, y0 = 0;
  /** Le dernier point de contrôle, que `S` et `T` reflètent, et la courbe qui l'a posé. */
  let controle: readonly ['C' | 'Q', number, number] | null = null;
  const reflet = (courbe: 'C' | 'Q'): Point => (controle?.[0] === courbe ? [2 * x - controle[1], 2 * y - controle[2]] : [x, y]);
  while (i < jetons.length) {
    if (/[a-zA-Z]/.test(jetons[i])) commande = jetons[i++];
    const C = commande.toUpperCase(), relatif = commande !== C, v = jetons.slice(i, i + ARGUMENTS[C]).map(Number);
    i += ARGUMENTS[C];
    const [ox, oy] = relatif ? [x, y] : [0, 0];
    if (C === 'Z') { segments.push(['Z']); [x, y] = [x0, y0]; controle = null; continue; }
    if (C === 'A') { [x, y] = [v[5] + ox, v[6] + oy]; segments.push(['A', ...v.slice(0, 5), x, y]); controle = null; continue; }
    const p = C === 'H' ? [v[0] + ox, y] : C === 'V' ? [x, v[0] + oy] : v.map((w, k) => w + (k % 2 ? oy : ox));
    if (C === 'M') { segments.push(['M', ...p]); [x0, y0] = p; commande = relatif ? 'l' : 'L'; controle = null; }
    else if (C === 'C' || C === 'S') { const q = C === 'S' ? [...reflet('C'), ...p] : p; segments.push(['C', ...q]); controle = ['C', q[2], q[3]]; }
    else if (C === 'Q' || C === 'T') { const q = C === 'T' ? [...reflet('Q'), ...p] : p; segments.push(['Q', ...q]); controle = ['Q', q[0], q[1]]; }
    else { segments.push(['L', ...p]); controle = null; }
    [x, y] = p.slice(-2);
  }
  return segments;
}

/** Les courbes de Bézier de l'arc `v` (`rx ry pente grand sens x y`) parti de (`x1`, `y1`). */
export function courbesDeLArc([x1, y1]: Point, v: readonly number[]): Segment[] {
  const [x2, y2] = v.slice(5);
  let [rx, ry] = [Math.abs(v[0]), Math.abs(v[1])];
  if (!rx || !ry || (x1 === x2 && y1 === y2)) return [['L', x2, y2]];
  const pente = (v[2] * Math.PI) / 180, cp = Math.cos(pente), sp = Math.sin(pente), [dx, dy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const a = cp * dx + sp * dy, b = -sp * dx + cp * dy, etire = Math.sqrt(Math.max(1, (a / rx) ** 2 + (b / ry) ** 2));
  [rx, ry] = [rx * etire, ry * etire];
  const k = (v[3] === v[4] ? -1 : 1) * Math.sqrt(Math.max(0, (rx * ry) ** 2 / ((rx * b) ** 2 + (ry * a) ** 2) - 1));
  const [X, Y] = [(k * rx * b) / ry, (-k * ry * a) / rx], cx = cp * X - sp * Y + (x1 + x2) / 2, cy = sp * X + cp * Y + (y1 + y2) / 2;
  const depart = Math.atan2((b - Y) / ry, (a - X) / rx);
  let tour = Math.atan2((-b - Y) / ry, (-a - X) / rx) - depart;
  if (v[4] && tour < 0) tour += 2 * Math.PI;
  if (!v[4] && tour > 0) tour -= 2 * Math.PI;
  const n = Math.ceil(Math.abs(tour) / (Math.PI / 2) - 1e-6) || 1, pas = tour / n, h = (4 / 3) * Math.tan(pas / 4);
  const place = (u: number, w: number) => [cx + rx * u * cp - ry * w * sp, cy + rx * u * sp + ry * w * cp];
  return Array.from({ length: n }, (_, i): Segment => {
    const t = depart + i * pas, u = t + pas;
    return ['C', ...place(Math.cos(t) - h * Math.sin(t), Math.sin(t) + h * Math.cos(t)), ...place(Math.cos(u) + h * Math.sin(u), Math.sin(u) - h * Math.cos(u)), ...place(Math.cos(u), Math.sin(u))];
  });
}

/** Le point (`x`, `y`) passé par `m`. */
export const parLaMatrice = ([a, b, c, d, e, f]: Matrice, x: number, y: number): Point => [a * x + c * y + e, b * x + d * y + f];

/** `m` suivie de `n`, la plus proche du dessin. */
export const composee = (m: Matrice, n: Matrice): Matrice => {
  const [a, b] = [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1]], [c, d] = [m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3]];
  return [a, b, c, d, ...parLaMatrice(m, n[4], n[5])];
};
const FONCTIONS: Readonly<Record<string, (v: readonly number[]) => Matrice>> = {
  translate: ([x, y = 0]) => [1, 0, 0, 1, x, y],
  scale: ([x, y = x]) => [x, 0, 0, y, 0, 0],
  rotate: ([angle, cx = 0, cy = 0]) => {
    const r = (angle * Math.PI) / 180, [c, s] = [Math.cos(r), Math.sin(r)];
    return [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy];
  },
  skewX: ([angle]) => [1, 0, Math.tan((angle * Math.PI) / 180), 1, 0, 0],
  skewY: ([angle]) => [1, Math.tan((angle * Math.PI) / 180), 0, 1, 0, 0],
  matrix: (v) => v as unknown as Matrice,
};
/** La matrice d'un attribut `transform`. */
export const matriceDe = (transform = ''): Matrice =>
  [...transform.matchAll(/(\w+)\(([^)]*)\)/g)].reduce((m, [, nom, v]) => composee(m, FONCTIONS[nom](v.trim().split(/[ ,]+/).map(Number))), IDENTITE);

/** Les `segments` passés par `m`, leurs arcs en courbes. */
export function transformes(segments: readonly Segment[], m: Matrice): Segment[] {
  let ici: Point = [0, 0], debut: Point = [0, 0];
  return segments.flatMap((s) => {
    const suite: Segment[] = s[0] === 'A' ? courbesDeLArc(ici, s.slice(1) as number[]) : [s];
    if (s[0] === 'Z') ici = debut;
    else { ici = s.slice(-2) as unknown as Point; if (s[0] === 'M') debut = ici; }
    return suite.map(([lettre, ...v]): Segment => [lettre, ...v.flatMap((w, k) => (k % 2 ? [] : parLaMatrice(m, w, v[k + 1])))]);
  });
}

/** Une ligne brisée, et si elle se ferme sur son départ. */
export interface Ligne { points: Point[]; close: boolean }

/** Le point à la part `u` de la courbe de Bézier partie de `de`, `v` portant ses contrôles et sa fin ; un trait droit n'a que sa fin. */
function surLaCourbe([x0, y0]: Point, v: readonly number[], u: number): Point {
  const w = 1 - u;
  if (v.length === 2) return [x0 * w + v[0] * u, y0 * w + v[1] * u];
  if (v.length === 4) { const [a, b, c] = [w * w, 2 * w * u, u * u]; return [a * x0 + b * v[0] + c * v[2], a * y0 + b * v[1] + c * v[3]]; }
  const a = w * w * w, b = 3 * w * w * u, c = 3 * w * u * u, d = u * u * u;
  return [a * x0 + b * v[0] + c * v[2] + d * v[4], a * y0 + b * v[1] + c * v[3] + d * v[5]];
}

/** Les `segments`, sans arc, en lignes brisées : au plus `serre` entre deux points d'un trait droit, une courbe en dix points. */
export function lignesDe(segments: readonly Segment[], serre = Infinity): Ligne[] {
  const lignes: Ligne[] = [];
  let ici: Point = [0, 0];
  for (const [lettre, ...v] of segments) {
    if (lettre === 'M') { ici = [v[0], v[1]]; lignes.push({ points: [ici], close: false }); continue; }
    const ligne = lignes[lignes.length - 1];
    const bouts = lettre === 'Z' ? ligne.points[0] : v, [x, y] = bouts.slice(-2);
    if (lettre === 'Z') ligne.close = true;
    const n = bouts.length > 2 ? 10 : Math.max(1, Math.ceil(Math.hypot(x - ici[0], y - ici[1]) / serre));
    for (let i = 1; i <= n; i++) ligne.points.push(surLaCourbe(ici, bouts, i / n));
    ici = [x, y];
  }
  return lignes;
}

/** Les points de `ligne` qui suffisent à la redessiner sans s'en écarter de plus de `ecart`. */
function resserree({ points }: Ligne, ecart: number): Point[] {
  const garde = new Set([0, points.length - 1]), aVoir: [number, number][] = [[0, points.length - 1]];
  for (let bout = aVoir.pop(); bout; bout = aVoir.pop()) {
    const [i, j] = bout, [x1, y1] = points[i], [dx, dy] = [points[j][0] - x1, points[j][1] - y1], long = Math.hypot(dx, dy);
    let [loin, ou] = [ecart, 0];
    for (let k = i + 1; k < j; k++) {
      const [a, b] = [points[k][0] - x1, points[k][1] - y1], t = long ? Math.max(0, Math.min(1, (a * dx + b * dy) / long ** 2)) : 0, d = Math.hypot(a - t * dx, b - t * dy);
      if (d > loin) [loin, ou] = [d, k];
    }
    if (ou) { garde.add(ou); aVoir.push([i, ou], [ou, j]); }
  }
  return points.filter((_, i) => garde.has(i));
}
/** Les `segments` en traits droits, à `ecart` près. */
export const simplifies = (segments: readonly Segment[], ecart: number): Segment[] =>
  lignesDe(segments).flatMap((l) => [...resserree(l, ecart).map(([x, y], i): Segment => [i ? 'L' : 'M', x, y]), ...(l.close ? [['Z'] as Segment] : [])]);

/** La boîte de points `points`. */
export function boiteDe(points: readonly Point[]): Boite {
  const X = points.map((p) => p[0]), Y = points.map((p) => p[1]), x = Math.min(...X), y = Math.min(...Y);
  return [x, y, Math.max(...X) - x, Math.max(...Y) - y];
}
/** La boîte qui contient les boîtes `boites`. */
export const union = (boites: readonly Boite[]): Boite => boiteDe(boites.flatMap(([x, y, l, h]): Point[] => [[x, y], [x + l, y + h]]));

/** Vrai si les `lignes` couvrent le point (`x`, `y`), par la règle du nombre d'enroulements non nul. */
export function couvre(lignes: readonly Ligne[], x: number, y: number): boolean {
  let tours = 0;
  for (const { points } of lignes) {
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length];
      if (y1 <= y === y2 <= y) return;
      if (x1 + ((y - y1) / (y2 - y1)) * (x2 - x1) > x) tours += y2 > y1 ? 1 : -1;
    });
  }
  return tours !== 0;
}
