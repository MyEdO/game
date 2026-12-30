/**
 * LA FACE TOURNÉE : la figurine de face d'un pion, tournée vers la droite. Chaque pièce y est un relief dont la ligne médiane avance et dont les
 * bords restent en place ; un objet rangé (`data-rigide`) s'y déplace d'un bloc ; le bras du fond passe derrière le corps, celui de devant avance. MyEdO/game#6425
 */
import { segmentsDe, type Deformation } from './posture';

type Matrice = readonly [a: number, b: number, c: number, d: number, e: number, f: number];
type Point = readonly [x: number, y: number];
const UN: Matrice = [1, 0, 0, 1, 0, 0];
const fois = ([a, b, c, d, e, f]: Matrice, [g, h, i, j, k, l]: Matrice): Matrice => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
const n = (v: number) => +v.toFixed(2);
const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const nombres = (s: string) => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);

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

/** Le tracé `d` sous la matrice `m`, en cubiques courtes : les déplacer une à une courbe le tracé entier. */
function trace(d: string, [a, b, c, e, tx, ty]: Matrice): string {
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
    else if (ellipse) for (const c of arc(p, ellipse, q)) cubique(c, 1);
    else if (de === 'C') cubique([p, ...points], 2);
    else if (de === 'Q') cubique([p, entre(p, points[0], 2 / 3), entre(q, points[0], 2 / 3), q], 2);
    else if (de === 'L' || Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.01) cubique([p, entre(p, q, 1 / 3), entre(p, q, 2 / 3), q], 2);
    if (de === 'Z') s += 'Z';
  }
  return s;
}

const attributs = (balise: string): Record<string, string> => Object.fromEntries([...balise.matchAll(/ ([\w:-]+)="([^"]*)"/g)].map(([, nom, v]) => [nom, v]));
const CONTOURS: Readonly<Record<string, (a: Record<string, string>) => string>> = {
  path: (a) => a.d,
  rect: ({ x = '0', y = '0', width, height }) => `M${x},${y}h${width}v${height}h${-+width}Z`,
  circle: ({ cx = '0', cy = '0', r }) => `M${+cx - +r},${cy}a${r},${r} 0 1 1 ${2 * +r},0a${r},${r} 0 1 1 ${-2 * +r},0Z`,
  ellipse: ({ cx = '0', cy = '0', rx, ry }) => `M${+cx - +rx},${cy}a${rx},${ry} 0 1 1 ${2 * +rx},0a${rx},${ry} 0 1 1 ${-2 * +rx},0Z`,
  polygon: ({ points }) => `M${points}Z`,
  line: ({ x1, y1, x2, y2 }) => `M${x1},${y1}L${x2},${y2}`,
};
const DU_CONTOUR = new Set(['d', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'points', 'x1', 'y1', 'x2', 'y2', 'transform', 'stroke-width']);

/** Le dessin `svg` à plat, au repère de la pièce qui le porte : chaque contour y est un tracé (`trace`), sans groupe ni document qui le
 *  déplace ; ceux d'un objet rangé portent le point où il s'accroche (`data-rigide`). */
function aplati(svg: string): string {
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
    return `<path d="${trace(contour(a), ici)}"${rigide}${garde}${bord === undefined ? '' : ` stroke-width="${n(+bord * Math.sqrt(Math.abs(ici[0] * ici[3] - ici[1] * ici[2])))}"`}${seule ? '/' : ''}>`;
  });
}

/** Les points d'un tracé à plat (`trace`). */
const pointsDe = (d: string): Point[] => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(([, x, y]) => [+x, +y]);
const etendue = (v: number[]) => [Math.min(...v), Math.max(...v)] as const;
const boite = (points: Point[]) => { const [g, d] = etendue(points.map(([x]) => x)), [h, b] = etendue(points.map(([, y]) => y)); return { g, d, h, haut: b - h }; };

/** Le dessin à plat `plat` passé par la déformation que `de` donne à chacun de ses tracés ; un objet rangé suit son point d'accroche, d'un bloc. */
const deplace = (plat: string, de: (points: Point[]) => Deformation): string =>
  plat.replace(/<path d="([^"]*)"(?: data-rigide="([^"]*)")?/g, (_, d: string, accroche?: string) => {
    const f = de(pointsDe(d)), [ax, ay] = accroche ? nombres(accroche) : [0, 0], [bx, by] = f(ax, ay);
    const g: Deformation = accroche ? (x, y) => [x + bx - ax, y + by - ay] : f;
    return `<path d="${d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_p, x: string, y: string) => g(+x, +y).map(n).join(','))}"`;
  });

/** De combien avance un point à `u` rayons de la ligne médiane : tout au milieu, rien au bord, jamais serré de plus de moitié. */
const AVANCEE = 3.4, avance = (u: number) => AVANCEE * (1 - borne(Math.abs(u)) ** 1.35);
const RAYON_DE_LA_TETE = 8.6;
/** La tête : le visage avance vers la joue du fond, l'oreille du fond s'efface. */
const teteTournee: Deformation = (x, y) => [(x > RAYON_DE_LA_TETE ? RAYON_DE_LA_TETE + (x - RAYON_DE_LA_TETE) * 0.62 : x) + avance(x / RAYON_DE_LA_TETE) + 0.6 * borne(-x / RAYON_DE_LA_TETE), y + 0.025 * x];
/** La tête à plat `plat`, tournée : ce qui pointe du milieu vers le fond, bec ou long nez, avance d'un bloc ; une moitié de visage suit le visage. */
const teteTourneeDe = (plat: string) => deplace(plat, (points) => {
  const { g, d, haut } = boite(points);
  return g > -3 && g < 1 && d > 6 && haut < 26 ? (x, y) => [x + avance(0), y + 0.025 * x] : teteTournee;
});
/** Le tronc, plus étroit de biais, son épaule du fond plus haute. */
const troncTourne: Deformation = (x, y) => [(x + avance(x / 15)) * 0.96, y + 0.03 * x * borne((-y - 30) / 25)];

/** Le buste à plat `plat`, tourné : ce qui le barre, baudrier ou col, s'arrête au bord du fond de ses vêtements, le bras
 *  qui le cachait de face étant passé derrière ; ce qui le dépasse par le haut, une ramure, reste entier. */
function busteTourne(plat: string): string {
  const traces = [...plat.matchAll(/<path d="([^"]*)"(?! data-rigide)/g)].map(([, d]) => pointsDe(d));
  const deCorps = (points: Point[]) => { const { g, d, haut } = boite(points); return haut > 14 && d - g > 12 && Math.abs(d + g) < 5; };
  const vetements = traces.filter(deCorps).flat();
  const encolure = Math.min(...vetements.map(([, y]) => y));
  /** Le bord du fond à la hauteur `y`, sans fin là où nul vêtement ne couvre le corps. */
  const bord = (y: number) => { const la = vetements.filter(([, v]) => Math.abs(v - y) < 4); return la.length ? Math.max(...la.map(([x]) => x)) : Infinity; };
  return deplace(plat, (points) => {
    const { g, d, h } = boite(points);
    if (deCorps(points) || h < encolure - 4 || (d - g < 8 && (d + g) / 2 < bord(points[0][1]))) return troncTourne;
    return (x, y) => troncTourne(Math.min(x, Math.max(0, bord(y) - 0.3)), y);
  });
}
/** Les jambes, la pointe des pieds vers la droite, celle du fond posée plus loin. */
const jambesTournees: Deformation = (x, y) => {
  const fond = x >= 0, sol = 1 - borne(-y / 40), pointe = borne(fond ? (x - 3) / 9 : (x + 15) / 9);
  return [x + borne(1 + y / 8) * (fond ? 1.4 : 3.6) * pointe + (fond ? 0.6 : -0.6) * sol, y - (fond ? 1.6 * sol : 0)];
};

/** De combien le bras du fond, qui pend, dépasse du corps qui le cache. */
const BRAS_DU_FOND = 3;

/** Les membres qu'une pièce suit, d'après son nom ou celui d'une pièce qui la porte (`data-parent`). */
const MEMBRES = [['tete', /^tete$/], ['jambes', /^(?:jambe|pied|tibia)/], ['fond', /^bras-droite?\b/], ['devant', /^bras-gauche\b/], ['dos', /^dos$/]] as const;
interface Piece { nom: string; tete: string; pivot: Point; svg: string; membre?: (typeof MEMBRES)[number][0] }

/** Le contenu de `figure` sous les groupes et les documents qui n'en sont pas une pièce, et ce qui l'entoure. */
function deballee(figure: string): [avant: string, contenu: string, apres: string] {
  const seul = /^\s*<(g|svg)\b(?![^>]*data-piece)[^>]*>([\s\S]*)<\/\1>\s*$/.exec(figure);
  if (!seul) return ['', figure, ''];
  const de = figure.indexOf('>') + 1, [avant, contenu, apres] = deballee(seul[2]);
  return [figure.slice(0, de) + avant, contenu, apres + figure.slice(de + seul[2].length)];
}

/** Les pièces de premier rang d'une figure (`data-piece`), dans leur ordre. */
function piecesDe(figure: string): Piece[] {
  const pieces: Piece[] = [], porteurs = new Map<string, string>(), balises = /<(\/?)(?:g|svg)\b[^>]*>/g;
  let fond = 0, de = 0, tete = '';
  for (let b = balises.exec(figure); b; b = balises.exec(figure)) {
    if (!b[1]) { if (!fond++) { tete = b[0]; de = balises.lastIndex; } }
    else if (!--fond) {
      const { 'data-piece': nom = '', 'data-parent': porteur, 'data-pivot': pivot = '0,0' } = attributs(tete), [x, y] = nombres(pivot);
      if (porteur) porteurs.set(nom, porteur);
      pieces.push({ nom, tete, pivot: [x, y], svg: figure.slice(de, b.index) });
    }
  }
  for (const p of pieces) for (let nom: string | undefined = p.nom; nom && !p.membre; nom = porteurs.get(nom)) p.membre = MEMBRES.find(([, forme]) => forme.test(nom!))?.[0];
  return pieces;
}

/** La figure de face `svg` (`figurine`, `deFace`) tournée vers la droite, chaque pièce à son pivot ; celle dont la tête ne tient pas sur l'axe du
 *  buste, déjà vue de biais ou de côté, reste la même. */
export function figureTournee(svg: string): string {
  const corps = /(<g class="corps">\s*<g [^>]*>)([\s\S]*)(<\/g>\s*<\/g>\s*<\/svg>)\s*$/.exec(svg);
  if (!corps) return svg;
  const [avant, contenu, apres] = deballee(corps[2]), pieces = piecesDe(contenu), la = (nom: string) => pieces.find((p) => p.nom === nom);
  const tete = la('tete');
  if (!tete || !la('buste') || Math.abs(tete.pivot[0]) >= 1) return svg;
  /** Le bras du fond passe derrière le corps, main comprise ; s'il se replie sur le corps, son avant-bras et sa main
   *  restent devant, sauf ce qu'il serre sous l'aisselle. */
  const replie = (la('main-droite')?.pivot[0] ?? 0) < (la('avant-bras-droite')?.pivot[0] ?? 0);
  const aisselle = pieces.findIndex(({ nom }) => nom === 'bras-droite');
  const derriere = ({ nom, membre }: Piece, i: number) => membre === 'fond' && (nom === 'bras-droite' || !replie || i < aisselle);
  const place = (s: string, x: number, y: number, k = 1, l = k): [string, Deformation] => [`<g transform="translate(${x},${y})${k === 1 && l === 1 ? '' : ` scale(${l},${k})`}">${s}</g>`, (a, b) => [a * l + x, b * k + y]];
  const tournee = ({ nom, membre, svg: s }: Piece): [string, Deformation] => {
    if (membre === 'dos') return place(s, -2, 0, 1, 0.96);
    if (membre === 'jambes') return [deplace(aplati(s), () => jambesTournees), jambesTournees];
    if (membre === 'tete') { const [t, f] = place(teteTourneeDe(aplati(s)), 1.6, 0.3); return [t, (x, y) => f(...teteTournee(x, y))]; }
    if (membre === 'devant') return place(s, 1.8, 0.4, 1.02);
    if (membre === 'fond') { const [t, f] = place(s, replie ? 0.6 : BRAS_DU_FOND, -2.6, 0.95); return [`<g style="filter:brightness(.84)">${t}</g>`, f]; }
    return [nom === 'buste' ? busteTourne(aplati(s)) : deplace(aplati(s), () => troncTourne), troncTourne];
  };
  const rangs = new Map(pieces.map((p, i) => [p, p.membre === 'dos' ? 0 : derriere(p, i) ? 1 : 2]));
  const posee = (p: Piece) => { const [s, f] = tournee(p); return `${p.tete.replace(/ data-pivot="[^"]*"/, ` data-pivot="${f(...p.pivot).map(n).join(',')}"`)}${s}</g>`; };
  return svg.slice(0, corps.index) + corps[1] + avant + [...pieces].sort((a, b) => rangs.get(a)! - rangs.get(b)!).map(posee).join('') + apres + corps[3];
}
