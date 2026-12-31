/** LE DESSIN À PLAT : un dessin vectoriel ramené à des tracés en cubiques, au repère de la pièce qui le porte. MyEdO/game#6425 */
import { segmentsDe } from './posture';
import { n } from './trace';

type Matrice = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
export type Point = readonly [x: number, y: number];
const UN: Matrice = [1, 0, 0, 1, 0, 0];
const fois = ([a, b, c, d, e, f]: Matrice, [g, h, i, j, k, l]: Matrice): Matrice => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
export const nombres = (s: string) => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);

/** La matrice d'un attribut `transform`. */
function matrice(transform: string): Matrice {
  let m = UN;
  for (const [, nom, args] of transform.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b, c] = nombres(args), r = (a * Math.PI) / 180;
    if (nom === 'translate') m = fois(m, [1, 0, 0, 1, a, b ?? 0]);
    else if (nom === 'scale') m = fois(m, [a, 0, 0, b ?? a, 0, 0]);
    else if (nom === 'skewX') m = fois(m, [1, 0, Math.tan(r), 1, 0, 0]);
    else if (nom === 'skewY') m = fois(m, [1, Math.tan(r), 0, 1, 0, 0]);
    else if (nom === 'matrix') m = fois(m, nombres(args) as unknown as Matrice);
    else if (nom === 'rotate') m = fois(fois(fois(m, [1, 0, 0, 1, b ?? 0, c ?? 0]), [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), [1, 0, 0, 1, -(b ?? 0), -(c ?? 0)]);
  }
  return m;
}

/** Les cubiques d'un arc d'ellipse de `p` à `q`. */
function arc(p: Point, [rx0, ry0, phi, grand, sens]: readonly number[], q: Point): Point[][] {
  if (!rx0 || !ry0) return [[p, p, q, q]];
  const f = (phi * Math.PI) / 180, co = Math.cos(f), si = Math.sin(f), dx = (p[0] - q[0]) / 2, dy = (p[1] - q[1]) / 2;
  const x1 = co * dx + si * dy, y1 = -si * dx + co * dy, trop = Math.max(1, Math.sqrt((x1 / rx0) ** 2 + (y1 / ry0) ** 2)), rx = Math.abs(rx0) * trop, ry = Math.abs(ry0) * trop;
  const bas = (rx * y1) ** 2 + (ry * x1) ** 2, k = (grand === sens ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - bas) / (bas || 1)));
  const cx1 = (k * rx * y1) / ry, cy1 = (-k * ry * x1) / rx, cx = co * cx1 - si * cy1 + (p[0] + q[0]) / 2, cy = si * cx1 + co * cy1 + (p[1] + q[1]) / 2;
  const t0 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx);
  let dt = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - t0;
  if (sens && dt < 0) dt += 2 * Math.PI;
  if (!sens && dt > 0) dt -= 2 * Math.PI;
  const pas = Math.ceil(Math.abs(dt) / (Math.PI / 2)) || 1, d = dt / pas, h = (4 / 3) * Math.tan(d / 4);
  const en = (x: number, y: number): Point => [cx + co * rx * x - si * ry * y, cy + si * rx * x + co * ry * y];
  return Array.from({ length: pas }, (_, i) => {
    const a = t0 + i * d, b = a + d;
    return [en(Math.cos(a), Math.sin(a)), en(Math.cos(a) - h * Math.sin(a), Math.sin(a) + h * Math.cos(a)), en(Math.cos(b) + h * Math.sin(b), Math.sin(b) - h * Math.cos(b)), en(Math.cos(b), Math.sin(b))];
  });
}

/** Le tracé `d` sous la matrice `m`, en cubiques, chacune coupée jusqu'à `finesse` fois en deux : les déplacer une à une courbe le tracé entier. */
function trace(d: string, [a, b, c, e, tx, ty]: Matrice, finesse: number): string {
  let s = '', ici: Point = [0, 0];
  const mis = ([x, y]: Point) => `${n(a * x + c * y + tx)},${n(b * x + e * y + ty)}`;
  const entre = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const cubique = ([p, q, r, z]: readonly Point[], coupes: number) => {
    if (coupes && Math.hypot(z[0] - p[0], z[1] - p[1]) + Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.6) {
      const pq = entre(p, q, 0.5), qr = entre(q, r, 0.5), rz = entre(r, z, 0.5), pqr = entre(pq, qr, 0.5), qrz = entre(qr, rz, 0.5), m = entre(pqr, qrz, 0.5);
      cubique([p, pq, pqr, m], coupes - 1);
      cubique([m, qrz, rz, z], coupes - 1);
    } else s += `C${mis(q)} ${mis(r)} ${mis(z)}`;
  };
  for (const { de, points, arc: ellipse } of segmentsDe(d)) {
    const p = ici, q = ici = points[points.length - 1];
    if (de === 'M') s += `M${mis(q)}`;
    else if (ellipse) for (const c of arc(p, ellipse, q)) cubique(c, Math.min(1, finesse));
    else if (de === 'C') cubique([p, ...points], finesse);
    else if (de === 'Q') cubique([p, entre(p, points[0], 2 / 3), entre(q, points[0], 2 / 3), q], finesse);
    else if (de === 'L' || Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01) cubique([p, entre(p, q, 1 / 3), entre(p, q, 2 / 3), q], finesse);
    if (de === 'Z') s += 'Z';
  }
  return s;
}

export const attributs = (balise: string): Record<string, string> => Object.fromEntries([...balise.matchAll(/ ([\w:-]+)="([^"]*)"/g)].map(([, nom, v]) => [nom, v]));
const CONTOURS: Readonly<Record<string, (a: Record<string, string>) => string>> = {
  path: (a) => a.d,
  rect: ({ x = '0', y = '0', width, height }) => `M${x},${y}h${width}v${height}h${-+width}Z`,
  circle: ({ cx = '0', cy = '0', r }) => `M${+cx - +r},${cy}a${r},${r} 0 1 1 ${2 * +r},0a${r},${r} 0 1 1 ${-2 * +r},0Z`,
  ellipse: ({ cx = '0', cy = '0', rx, ry }) => `M${+cx - +rx},${cy}a${rx},${ry} 0 1 1 ${2 * +rx},0a${rx},${ry} 0 1 1 ${-2 * +rx},0Z`,
  polygon: ({ points }) => `M${points}Z`,
  line: ({ x1, y1, x2, y2 }) => `M${x1},${y1}L${x2},${y2}`,
};
const DU_CONTOUR = new Set(['d', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'points', 'x1', 'y1', 'x2', 'y2', 'transform', 'stroke-width']);

/** Le dessin `svg` à plat, au repère de la pièce qui le porte : chaque contour y est un tracé (`trace`, `finesse`), sans groupe ni document qui le
 *  déplace ; ceux d'un objet rangé portent le point où il s'accroche (`data-rigide`). */
export function aplati(svg: string, finesse = 2): string {
  const pile: { m: Matrice; rigide: string }[] = [{ m: UN, rigide: '' }];
  return svg.replace(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g, (balise, fin: string, nom: string, reste: string, seule: string) => {
    const { m, rigide } = pile[pile.length - 1];
    if (fin) { if (nom === 'g' || nom === 'svg') pile.pop(); return nom === 'svg' ? '</g>' : balise; }
    const a = attributs(balise);
    if (nom === 'g' || nom === 'svg') {
      let ici = m;
      if (nom === 'svg') {
        const [vx = 0, vy = 0, vl = 1, vh = 1] = nombres(a.viewBox ?? ''), l = +(a.width ?? vl), h = +(a.height ?? vh), k = Math.min(l / vl, h / vh);
        ici = a.viewBox ? fois(m, [k, 0, 0, k, +(a.x ?? 0) + (l - vl * k) / 2 - vx * k, +(a.y ?? 0) + (h - vh * k) / 2 - vy * k]) : fois(m, [1, 0, 0, 1, +(a.x ?? 0), +(a.y ?? 0)]);
      }
      if (a.transform) ici = fois(ici, matrice(a.transform));
      const epaisseur = a['stroke-width'] === undefined ? '' : ` stroke-width="${n(+a['stroke-width'] * Math.sqrt(Math.abs(ici[0] * ici[3] - ici[1] * ici[2])))}"`;
      if (!seule) pile.push({ m: ici, rigide: a['data-rigide'] === undefined ? rigide : ` data-rigide="${n(ici[4])},${n(ici[5])}"` });
      return nom === 'svg' ? `<g${seule}>` : `<g${reste.replace(/ (?:transform|stroke-width|data-rigide)="[^"]*"/g, '')}${epaisseur}${seule}>`;
    }
    const contour = CONTOURS[nom];
    if (!contour) return balise;
    const ici = a.transform ? fois(m, matrice(a.transform)) : m, garde = Object.entries(a).filter(([k]) => !DU_CONTOUR.has(k)).map(([k, v]) => ` ${k}="${v}"`).join('');
    const bord = a['stroke-width'] ?? (a.stroke ? '1' : undefined);
    return `<path d="${trace(contour(a), ici, finesse)}"${rigide}${garde}${bord === undefined ? '' : ` stroke-width="${n(+bord * Math.sqrt(Math.abs(ici[0] * ici[3] - ici[1] * ici[2])))}"`}${seule ? '/' : ''}>`;
  });
}

/** Les points d'un tracé à plat (`trace`). */
export const pointsDe = (d: string): Point[] => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => [+x, +y]);
const etendue = (v: number[]) => [Math.min(...v), Math.max(...v)] as const;
export const boite = (points: Point[]) => { const [g, d] = etendue(points.map(([x]) => x)), [h, b] = etendue(points.map(([, y]) => y)); return { g, d, h, haut: b - h }; };

/** Le tracé à plat `d` coupé où il est `dehors` : son `plein`, ramené au bord par `ramene`, et son `trait`, qui s'y arrête. */
export function coupe(d: string, dehors: (p: Point) => boolean, ramene: (p: Point) => Point): { plein: string; trait: string } {
  let plein = '', trait = '', leve = true, ici: Point = [0, 0], debut: Point = [0, 0];
  const mis = (points: readonly Point[]) => points.map((p) => p.map(n).join(',')).join(' '), milieu = (p: Point, q: Point): Point => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const cubique = ([p, q, r, z]: readonly Point[], coupes: number) => {
    const [dp, dz] = [dehors(p), dehors(z)];
    if (dp !== dz && coupes) {
      const pq = milieu(p, q), qr = milieu(q, r), rz = milieu(r, z), pqr = milieu(pq, qr), qrz = milieu(qr, rz), m = milieu(pqr, qrz);
      cubique([p, pq, pqr, m], coupes - 1);
      cubique([m, qrz, rz, z], coupes - 1);
      return;
    }
    plein += `C${mis([q, r, z].map(ramene))}`;
    if (dp || dz) leve = true;
    else { trait += `${leve ? `M${mis([p])}` : ''}C${mis([q, r, z])}`; leve = false; }
  };
  for (const [, de, points] of d.matchAll(/([MCZ])([^MCZ]*)/g)) {
    if (de === 'Z') { cubique([ici, ici, debut, debut], 5); plein += 'Z'; ici = debut; continue; }
    const suite = pointsDe(points!), p = ici;
    ici = suite[suite.length - 1]!;
    if (de === 'M') { debut = ici; plein += `M${mis([ramene(ici)])}`; leve = true; } else cubique([p, ...suite], 5);
  }
  return { plein, trait };
}
