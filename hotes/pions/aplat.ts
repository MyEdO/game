/** LE DESSIN À PLAT : un dessin vectoriel ramené à des tracés en cubiques, au repère de la pièce qui le porte. MyEdO/game#6425 */
import { composee, courbesDeLArc, IDENTITE, matriceDe, segmentsDe, type Matrice, type Point } from '../kit/animation/trace';
import { n } from './trace';

export const nombres = (s: string) => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);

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
  let debut = ici;
  for (const segment of segmentsDe(d)) {
    const [de, ...v] = segment, p = ici, points = v.flatMap((x, k): Point[] => (k % 2 ? [] : [[x, v[k + 1]]]));
    ici = de === 'Z' ? debut : [v[v.length - 2], v[v.length - 1]];
    const q = ici;
    if (de === 'M') { debut = q; s += `M${mis(q)}`; }
    else if (de === 'A') {
      let la = p;
      for (const c of courbesDeLArc(p, v)) {
        if (c[0] === 'L') { cubique([la, la, q, q], Math.min(1, finesse)); continue; }
        const [, a1, b1, a2, b2, x, y] = c;
        cubique([la, [a1, b1], [a2, b2], [x, y]], Math.min(1, finesse));
        la = [x, y];
      }
    }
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
  const pile: { m: Matrice; rigide: string }[] = [{ m: IDENTITE, rigide: '' }];
  return svg.replace(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g, (balise, fin: string, nom: string, reste: string, seule: string) => {
    const { m, rigide } = pile[pile.length - 1];
    if (fin) { if (nom === 'g' || nom === 'svg') pile.pop(); return nom === 'svg' ? '</g>' : balise; }
    const a = attributs(balise);
    if (nom === 'g' || nom === 'svg') {
      let ici = m;
      if (nom === 'svg') {
        const [vx = 0, vy = 0, vl = 1, vh = 1] = nombres(a.viewBox ?? ''), l = +(a.width ?? vl), h = +(a.height ?? vh), k = Math.min(l / vl, h / vh);
        ici = a.viewBox ? composee(m, [k, 0, 0, k, +(a.x ?? 0) + (l - vl * k) / 2 - vx * k, +(a.y ?? 0) + (h - vh * k) / 2 - vy * k]) : composee(m, [1, 0, 0, 1, +(a.x ?? 0), +(a.y ?? 0)]);
      }
      if (a.transform) ici = composee(ici, matriceDe(a.transform));
      const epaisseur = a['stroke-width'] === undefined ? '' : ` stroke-width="${n(+a['stroke-width'] * Math.sqrt(Math.abs(ici[0] * ici[3] - ici[1] * ici[2])))}"`;
      if (!seule) pile.push({ m: ici, rigide: a['data-rigide'] === undefined ? rigide : ` data-rigide="${n(ici[4])},${n(ici[5])}"` });
      return nom === 'svg' ? `<g${seule}>` : `<g${reste.replace(/ (?:transform|stroke-width|data-rigide)="[^"]*"/g, '')}${epaisseur}${seule}>`;
    }
    const contour = CONTOURS[nom];
    if (!contour) return balise;
    const ici = a.transform ? composee(m, matriceDe(a.transform)) : m, garde = Object.entries(a).filter(([k]) => !DU_CONTOUR.has(k)).map(([k, v]) => ` ${k}="${v}"`).join('');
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
