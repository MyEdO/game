/** Les formes que les couches du paysage composent : un tirage à graine, une crête en bruit, un sapin, un feuillu, un palmier, un
 *  fromager, leurs palmes et leurs feuilles. */

/** Une suite de nombres de 0 à 1, la même à chaque lecture pour une même `graine`. */
export function alea(graine: number): () => number {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un nombre écrit au dixième. */
export const n = (v: number) => String(Math.round(v * 10) / 10);

/** Une crête : sa ligne de -10 à 1610, à `base` sous ses pics les plus hauts de `amplitude`, un bruit lissé de
 *  graine `graine` sur `echelle` px ; `aigue` : des pics en arête. */
export function crete(graine: number, base: number, amplitude: number, echelle: number, aigue = false): [number, number][] {
  const r = alea(graine);
  const table = Array.from({ length: 512 }, () => r());
  const bruit = (x: number) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return table[i & 511] * (1 - u) + table[(i + 1) & 511] * u;
  };
  const points: [number, number][] = [];
  for (let x = -10; x <= 1610; x += 8) {
    let [v, a, fq, s] = [0, 1, 1 / echelle, 0];
    for (let o = 0; o < 5; o++) {
      let nv = bruit(x * fq + o * 37.3);
      if (aigue) nv = Math.pow(1 - Math.abs(2 * nv - 1), 1.5);
      v += nv * a; s += a; a *= 0.48; fq *= 2.07;
    }
    points.push([x, base - amplitude * (v / s)]);
  }
  return points;
}

/** La crête `points` fermée jusqu'au bas du cadre. */
export const massif = (points: [number, number][]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}L1610 900L-10 900Z`;

/** La hauteur de la crête `points` en `x`. */
export function hauteurEn(points: [number, number][], x: number): number {
  const i = Math.max(0, Math.min(points.length - 2, Math.floor((x + 10) / 8)));
  const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
  return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
}

/** Un sapin dentelé, son pied en `(x, y)`, haut de `h`, la largeur de ses étages tirée par `r`. */
export function sapin(x: number, y: number, h: number, r: () => number): string {
  const w = h * (0.3 + r() * 0.1);
  const etages = [1, 2, 3, 4, 5].map((i) => [y - h + (h * 0.94 * i) / 5, (w * i) / 5]);
  const droite = etages.map(([yy, ww]) => `L${n(x + ww * 0.55)} ${n(yy - h * 0.035)}L${n(x + ww)} ${n(yy)}L${n(x + ww * 0.35)} ${n(yy - h * 0.02)}`).join('');
  const gauche = etages.reverse().map(([yy, ww]) => `L${n(x - ww * 0.35)} ${n(yy - h * 0.02)}L${n(x - ww)} ${n(yy)}L${n(x - ww * 0.55)} ${n(yy - h * 0.035)}`).join('');
  return `M${n(x)} ${n(y - h)}${droite}L${n(x + w * 0.08)} ${n(y)}L${n(x - w * 0.08)} ${n(y)}${gauche}Z`;
}

/** Un feuillu, son pied en `(x, y)`, haut de `h`, sa ramure tirée par `r`. */
export function feuillu(x: number, y: number, h: number, r: () => number): string {
  const rond = (cx: number, cy: number, rr: number) => `M${n(cx - rr)} ${n(cy)}a${n(rr)} ${n(rr)} 0 1 0 ${n(2 * rr)} 0a${n(rr)} ${n(rr)} 0 1 0 ${n(-2 * rr)} 0Z`;
  const ramure = Array.from({ length: 6 }, () => rond(x + (r() - 0.5) * h * 0.5, y - h * 0.52 - r() * h * 0.42, h * (0.16 + r() * 0.12))).join('');
  return `M${n(x - h * 0.03)} ${n(y)}v${n(-h * 0.5)}h${n(h * 0.06)}v${n(h * 0.5)}Z${ramure}`;
}

/** Un palmier, son pied en `(x, y)`, haut de `h`, son stipe qui penche et ses palmes tirées par `r`. */
export function palmier(x: number, y: number, h: number, r: () => number): string {
  const [ex, tx, ty, lar] = [(r() - 0.5) * h * 0.34, x + (r() - 0.5) * h * 0.2, y - h * 0.5, Math.max(1.6, h * 0.026)];
  const [cx, cy] = [x + ex, y - h * 0.8];
  const stipe = `M${n(x - lar)} ${n(y)}Q${n(tx - lar * 0.6)} ${n(ty)} ${n(cx - lar * 0.5)} ${n(cy)}L${n(cx + lar * 0.5)} ${n(cy)}Q${n(tx + lar * 0.6)} ${n(ty)} ${n(x + lar)} ${n(y)}Z`;
  const palmes = Array.from({ length: 9 }, (_, k) => {
    const a = Math.PI * (1.08 + (k / 8) * 0.84) + (r() - 0.5) * 0.2;
    const l = h * (0.34 + r() * 0.16);
    return palme(cx, cy, l * Math.cos(a), l * Math.sin(a), l * (0.42 + r() * 0.3));
  }).join('');
  return stipe + palmes;
}

/** Une palme qui part de `(x, y)` vers `(dx, dy)` et retombe de `chute`, ses folioles en dents du dessous. */
export function palme(x: number, y: number, dx: number, dy: number, chute: number): string {
  const point = (t: number) => [x + dx * t * 1.12, y + dy * (1 - (1 - t) ** 2) + chute * t ** 2.2] as const;
  const long = Math.hypot(dx, dy);
  const pas = Math.max(5, Math.round(long / 13));
  const dos: string[] = [];
  const ventre: string[] = [];
  for (let k = 0; k <= pas; k++) {
    const t = k / pas;
    const [px, py] = point(t);
    dos.push(`${n(px)} ${n(py)}`);
    const pend = long * 0.24 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * (k % 2 ? 1 : 0.3);
    ventre.push(`${n(px + Math.sign(dx || 1) * pend * 0.25)} ${n(py + pend + 1)}`);
  }
  return `M${dos.join('L')}L${ventre.reverse().join('L')}Z`;
}

/** Un fromager, son pied en `(x, y)`, haut de `h` : ses contreforts, son fût et sa ramure en étages tirée par `r`. */
export function fromager(x: number, y: number, h: number, r: () => number): string {
  const l = h * 0.035;
  const fut = `M${n(x - l * 3.4)} ${n(y)}Q${n(x - l * 1.1)} ${n(y - h * 0.1)} ${n(x - l)} ${n(y - h * 0.3)}L${n(x - l * 0.8)} ${n(y - h * 0.9)}L${n(x + l * 0.8)} ${n(y - h * 0.9)}L${n(x + l)} ${n(y - h * 0.3)}Q${n(x + l * 1.1)} ${n(y - h * 0.1)} ${n(x + l * 3.4)} ${n(y)}Z`;
  const etages = [[0, 0.86, 0.34], [-0.2, 0.78, 0.22], [0.2, 0.74, 0.24], [0, 0.95, 0.24]].map(([dx, dy, w]) => nappe(x + dx * h, y - dy * h, w * h, h * 0.07, r)).join('');
  return fut + etages;
}

/** Une nappe de feuillage, centrée en `(x, y)`, large de `2 l`, haute de `h`, son dessus bosselé par `r`. */
export function nappe(x: number, y: number, l: number, h: number, r: () => number): string {
  const bosses = 9;
  let d = `M${n(x - l)} ${n(y)}`;
  for (let k = 1; k <= bosses; k++) {
    const [xa, xb] = [x - l + (2 * l * (k - 0.5)) / bosses, x - l + (2 * l * k) / bosses];
    d += `Q${n(xa)} ${n(y - h * (0.9 + r() * 1.1) * (0.5 + Math.sin((Math.PI * (k - 0.5)) / bosses)))} ${n(xb)} ${n(y - h * 0.6 * Math.sin((Math.PI * k) / bosses))}`;
  }
  return `${d}Q${n(x)} ${n(y + h * 0.7)} ${n(x - l)} ${n(y)}Z`;
}

/** Une grande feuille du premier plan, qui part de `(x, y)` à l'angle `a` (radians), longue de `l`, large de `w`. */
export const feuille = (x: number, y: number, a: number, l: number, w: number): string => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const p = (u: number, v: number) => `${n(x + c * u - s * v)} ${n(y + s * u + c * v)}`;
  return `M${p(0, 0)}C${p(l * 0.2, -w)} ${p(l * 0.7, -w)} ${p(l, 0)}C${p(l * 0.7, w)} ${p(l * 0.2, w)} ${p(0, 0)}Z`;
};

/** Une rangée d'arbres sur la crête `ligne` : `nombre` pieds tirés par `r`, chacun dessiné par `arbre` de `h` à `h + dh`, hors de `trouee`. */
export const rangee = (ligne: [number, number][], nombre: number, h: number, dh: number, r: () => number, arbre: typeof palmier, trouee: [number, number] = [0, 0]): string =>
  Array.from({ length: nombre }, () => { const x = r() * 1600; return x > trouee[0] && x < trouee[1] ? '' : arbre(x, hauteurEn(ligne, x) + 6, h + r() * dh, r); }).join('');

/** La lumière d'un plan de terre : ses couleurs au jour, sa silhouette sous la brume de l'aube, du soir et de la nuit. */
export type Lumiere = 'jour' | 'ombre';

/** L'ordonnée de la route de `relief-route-…`, où pose l'équipage à terre. */
export const ROUTE = 630;

/** Un dessin du cadre 960×360 d'avant posé au cadre de l'écran, à l'échelle de sa largeur, son haut descendu en `y`. */
const auCadre = (y: number) => (dessin: string) => `<g transform="translate(0 ${y}) scale(${1600 / 960})">${dessin}</g>`;
/** Le fleuve, la mer et leurs bateaux : leur bas au bas du cadre. */
export const auCadreDeLEau = auCadre(267);
/** La halte au bord de la route : son sol d'avant (`y = 258`) sur `ROUTE`. */
export const auCadreDeLaHalte = auCadre(ROUTE - 430);
