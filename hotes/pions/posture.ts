/**
 * La posture d'un corps humanoïde : la déformation qui porte un dessin de face, droit et symétrique, à l'attitude du
 * porteur, un pied avancé, les épaules de trois quarts. Tout ce qui se dessine sur ce corps la traverse, sa peau comme
 * ses pièces, qui restent coupées au corps de face.
 */

type Point = readonly [x: number, y: number];
/** Où va chaque point du dessin de face. */
export type Deformation = (x: number, y: number) => Point;

/** Une attitude, en unités de la figurine. */
export interface Attitude {
  /** De combien chaque pied s'écarte de l'aplomb, l'avant devant, l'arrière derrière. */
  ecart: readonly [arriere: number, avant: number];
  /** De combien le genou avant se plie en avant, et les hanches descendent sur les jambes pliées. */
  genou: number;
  assise: number;
  /** De combien le bassin se porte vers l'avant (négatif : sur la jambe arrière). */
  bassin: number;
  /** De combien les épaules avancent sur le bassin, de combien la ligne médiane se porte vers l'avant du corps, et de
   *  combien l'épaule avant s'abaisse. */
  penche: number;
  tourne: number;
  epaule: number;
}

/** Le squelette que l'attitude déplace : l'ordonnée de sa hanche et de son épaule, et la demi-largeur de son tronc. */
interface Squelette {
  hanche: number;
  epaule: number;
  largeur: number;
}

const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const adoucie = (v: number) => { const t = borne(v); return t * t * (3 - 2 * t); };

/** La déformation d'un corps de squelette `s` à l'attitude `a`. */
export function postureDe(a: Attitude, s: Squelette): Deformation {
  return (x, y) => {
    /** La hauteur, 0 au pied et 1 à la hanche, puis 0 à la hanche et 1 à l'épaule. */
    const t = y / s.hanche, bas = borne(t, -0.2, 1), v = borne((y - s.hanche) / (s.epaule - s.hanche), 0, 1.5);
    /** De quelle jambe suit le point : 0 l'arrière, 1 l'avant. */
    const avant = adoucie((x + 3) / 6);
    const jambe = (avant * a.ecart[1] - (1 - avant) * a.ecart[0]) * (1 - bas);
    const pli = Math.sin(Math.PI * borne(bas)) * a.genou * (0.35 + 0.65 * avant);
    const u = borne(x / s.largeur, -1, 1);
    const median = a.tourne * (1 - u * u) * borne(0.45 + v, 0, 1) * adoucie(bas * 2);
    const pointe = 2.2 * borne(1 + y / 5) * borne(avant > 0.5 ? (x - 1.6) / 9 : (x + 9.6) / 9);
    return [
      x + jambe + pli + a.bassin * adoucie(bas) + a.penche * v + median + pointe,
      y + (avant - 0.45) * 2.6 * (1 - bas) + a.assise * bas + a.epaule * u * v - 0.5 * a.epaule * u * (1 - v) * adoucie(bas),
    ];
  };
}

/** La déformation d'un corps de squelette `s` planté d'aplomb face à qui le regarde : la tête, les épaules et le bassin sur
 *  un même axe, les pieds écartés de `ecart`, leurs pointes au dehors, la taille serrée sous des épaules larges ; une jambe
 *  au repos (`libre`, de -1 la gauche à 1 la droite, plus ou moins franchement), un peu plus ouverte et avancée. */
export function deFace({ ecart, libre }: { ecart: number; libre: number }, s: Squelette): Deformation {
  return (x, y) => {
    const bas = borne(y / s.hanche, -0.2, 1), v = borne((y - s.hanche) / (s.epaule - s.hanche), 0, 1.2);
    const cote = 2 * adoucie((x + 3) / 6) - 1, pointe = 1.8 * borne(1 + y / 5) * borne(x / s.largeur, -1, 1);
    /** De combien le point suit la jambe au repos, 0 sur l'autre. */
    const repos = borne(cote * Math.sign(libre)) * Math.abs(libre);
    return [
      0.88 * x * (1 - 0.1 * Math.sin(Math.PI * borne(v)) + 0.1 * borne(v)) + cote * (ecart + 1.4 * repos) * (1 - bas) + pointe,
      y + 1.4 * repos * (1 - borne(bas)),
    ];
  };
}

/** La rotation d'un dessin de face en trois quarts autour de son axe : sa ligne médiane avancée de `tourne`, ses bords,
 *  à `largeur` de l'axe, en place. */
const tournee = (tourne: number, largeur: number): Deformation => (x, y) => [x + tourne * (1 - borne(x / largeur, -1, 1) ** 2), y];

const n = (v: number) => +v.toFixed(2);
const ARGUMENTS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
/** La courbe entière que chaque commande de courbe abrège, `S` et `T` ayant pour premier point de contrôle le reflet du dernier. */
const COURBES: Readonly<Record<string, 'C' | 'Q'>> = { C: 'C', S: 'C', Q: 'Q', T: 'Q' };

/** Un segment d'un tracé, en absolu : ses points, le dernier où il finit, et d'un arc son ellipse et ses drapeaux. */
export interface Segment { de: 'M' | 'L' | 'C' | 'Q' | 'A' | 'Z'; points: Point[]; arc?: readonly number[] }

/** Les segments du tracé `d`, en absolu, ses courbes abrégées écrites entières ; `Z` revient au dernier point de départ. */
export function segmentsDe(d: string): Segment[] {
  const jetons = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [], segments: Segment[] = [];
  let ici: Point = [0, 0], debut: Point = ici, i = 0, commande = '', controle: { de: 'C' | 'Q'; p: Point } | null = null;
  while (i < jetons.length) {
    if (/[a-zA-Z]/.test(jetons[i])) commande = jetons[i++];
    const C = commande.toUpperCase(), relatif = commande !== C, v = jetons.slice(i, i + ARGUMENTS[C]).map(Number), avant: typeof controle = controle;
    i += ARGUMENTS[C];
    controle = null;
    const [ox, oy] = relatif ? ici : [0, 0], courbe = COURBES[C];
    const points: Point[] = C === 'Z' ? [debut] : C === 'H' ? [[v[0] + ox, ici[1]]] : C === 'V' ? [[ici[0], v[0] + oy]] : C === 'A' ? [[v[5] + ox, v[6] + oy]]
      : v.flatMap((x, k) => (k % 2 ? [] : [[x + ox, v[k + 1] + oy] as const]));
    if (courbe && courbe !== C) points.unshift(avant?.de === courbe ? [2 * ici[0] - avant.p[0], 2 * ici[1] - avant.p[1]] : ici);
    if (courbe) controle = { de: courbe, p: points[points.length - 2] };
    segments.push({ de: courbe ?? (C === 'H' || C === 'V' ? 'L' : C as Segment['de']), points, ...(C === 'A' ? { arc: v.slice(0, 5) } : {}) });
    ici = points[points.length - 1];
    if (C === 'M') { debut = ici; commande = relatif ? 'l' : 'L'; }
  }
  return segments;
}

/** Le tracé `d` passé par `f`, en absolu ; un segment droit de plus de 3 unités devient la courbe qui passe par
 *  l'image de son milieu. */
function traceDeforme(d: string, f: Deformation): string {
  let ici: Point = [0, 0];
  const image = ([x, y]: Point) => { const [a, b] = f(x, y); return `${n(a)},${n(b)}`; };
  return segmentsDe(d).map(({ de, points, arc }) => {
    const p = ici, q = ici = points[points.length - 1], droit = de === 'L' || de === 'Z', loin = droit && Math.hypot(q[0] - p[0], q[1] - p[1]) > 3;
    if (loin) {
      const [ax, ay] = f(...p), [bx, by] = f(...q), [mx, my] = f((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      return `Q${n(2 * mx - (ax + bx) / 2)},${n(2 * my - (ay + by) / 2)} ${n(bx)},${n(by)}${de === 'Z' ? 'Z' : ''}`;
    }
    return de === 'Z' ? 'Z' : `${de}${arc ? `${arc.join(' ')} ` : ''}${points.map(image).join(' ')}`;
  }).join('');
}

const attribut = (balise: string, nom: string) => Number(new RegExp(` ${nom}="([^"]*)"`).exec(balise)?.[1] ?? 0);
const sans = (balise: string, noms: string) => balise.replace(new RegExp(` (?:${noms})="[^"]*"`, 'g'), '');

/** Le contenu du document `svg` passé par `f` : ses tracés et ses rectangles point par point, ses cercles et ses ellipses
 *  par leur centre. */
export function dessinDeforme(svg: string, f: Deformation): string {
  return svg.replace(/<\/?svg[^>]*>/g, '').replace(/<(path|rect|circle|ellipse)\b[^>]*>/g, (balise, nom: string) => {
    const tourne = / transform="rotate\(([^)]*)\)"/.exec(balise)?.[1].split(/[ ,]+/).map(Number);
    const g: Deformation = !tourne || (nom !== 'rect' && nom !== 'path') ? f : (x, y) => {
      const [a, cx = 0, cy = 0] = tourne, r = (a * Math.PI) / 180;
      return f(cx + (x - cx) * Math.cos(r) - (y - cy) * Math.sin(r), cy + (x - cx) * Math.sin(r) + (y - cy) * Math.cos(r));
    };
    if (nom === 'path') return sans(balise, 'transform').replace(/ d="([^"]*)"/, (_, d: string) => ` d="${traceDeforme(d, g)}"`);
    if (nom === 'rect') {
      const [x, y, l, h] = ['x', 'y', 'width', 'height'].map((a) => attribut(balise, a));
      return sans(balise, 'x|y|width|height|rx|ry|transform').replace('<rect', `<path d="${traceDeforme(`M${x},${y}h${l}v${h}h${-l}Z`, g)}"`);
    }
    const [cx, cy] = f(attribut(balise, 'cx'), attribut(balise, 'cy'));
    return sans(balise, tourne ? 'cx|cy|transform' : 'cx|cy').replace(`<${nom}`, `<${nom} cx="${n(cx)}" cy="${n(cy)}"${tourne ? ` transform="rotate(${tourne[0]} ${n(cx)} ${n(cy)})"` : ''}`);
  });
}

/** Où va chaque point d'une tête ou de sa coiffe tournée de trois quarts vers l'avant. */
export const TROIS_QUARTS: Deformation = tournee(1.5, 8.5);
/** Le dessin `svg` d'une tête ou de sa coiffe, tourné de trois quarts vers l'avant. */
export const deTroisQuarts = (svg: string): string => dessinDeforme(svg, TROIS_QUARTS);
