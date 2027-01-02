/** Les formes que les motifs de carte composent, au cadre `CADRE_DES_MOTIFS` : des volumes vus de trois quarts, le flanc
 *  gauche éclairé, le flanc droit à l'ombre, cernés d'encre, une ombre portée au pied. */
import { n } from '../paysages/formes';
import { seedStream } from '../../../lib/hash';

/** `nombre` variantes du `dessin`, la i-ème tirée de la graine `graine + i`. */
export const variantes = (graine: number, nombre: number, dessin: (r: () => number) => string): string[] =>
  Array.from({ length: nombre }, (_, i) => dessin(seedStream(graine + i)));

/** Les trois teintes d'un volume, en noms de jetons `--carte-*` : le dessus, le flanc éclairé, le flanc d'ombre. */
export type Tons = readonly [string, string, string];
/** Les deux teintes d'un toit ou d'un feuillage : le pan éclairé, le pan d'ombre. */
export type Pans = readonly [string, string];

export const PIERRE: Tons = ['roche-clair', 'roche', 'roche-sombre'];
export const CREPI: Tons = ['mur-clair', 'mur-clair', 'mur-sombre'];
export const BOIS: Tons = ['bois-clair', 'bois-clair', 'bois-sombre'];
export const TUILE: Pans = ['toit-clair', 'toit-sombre'];
export const ARDOISE: Pans = ['ardoise-clair', 'ardoise-sombre'];

const jeton = (teinte: string) => `var(--carte-${teinte})`;

/** Le cerne d'encre, d'un trait `w`. */
export const cerne = (w: number) => `stroke="var(--carte-encre)" stroke-width="${n(w)}" stroke-linejoin="round"`;

/** La silhouette `d` à l'aplat de la `teinte`, cernée d'un trait `w` (0 : sans cerne). */
export const p = (d: string, teinte: string, w = 0, opacite = 1) =>
  `<path d="${d}" fill="${jeton(teinte)}"${w ? ` ${cerne(w)}` : ''}${opacite < 1 ? ` opacity="${opacite}"` : ''}/>`;

/** Le tracé ouvert `d`, à la `teinte`, d'un trait `w` aux bouts ronds. */
export const ligne = (d: string, teinte: string, w: number, opacite = 1) =>
  `<path d="${d}" fill="none" stroke="${jeton(teinte)}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"${opacite < 1 ? ` opacity="${opacite}"` : ''}/>`;

/** L'ombre portée : une ellipse d'encre translucide. */
export const ombre = (x: number, y: number, rx: number, ry: number, opacite = 0.22) =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="var(--carte-encre)" opacity="${opacite}"/>`;

/** Le polygone fermé qui passe par les `points`. */
export const poly = (...points: string[]) => `M${points.join('L')}Z`;

/** Le point `x y` d'un tracé. */
export const pt = (x: number, y: number) => `${n(x)} ${n(y)}`;

/** La projection de trois quarts d'un point `(u, v, z)` : `u` fuit vers la droite, `v` vers la gauche, `z` monte. */
export type Iso = (u: number, v: number, z?: number) => string;

/** La projection de trois quarts d'origine `(x, y)`, à `k` unités d'écran par unité de sol. */
export const iso = (x: number, y: number, k: number): Iso => (u, v, z = 0) => pt(x + (u - v) * k, y + (u + v) * k * 0.5 - z * k);

/** L'ombre portée d'une emprise `[u0, u1] × [v0, v1]`, couchée vers la droite. */
export const ombreAuSol = (P: Iso, u0: number, v0: number, u1: number, v1: number, portee = 2.5) =>
  p(poly(P(u0, v1), P(u1 + portee, v1 - portee * 0.2), P(u1 + portee, v0 - portee), P(u1, v0), P(u0, v0)), 'encre', 0, 0.2);

/** Un bloc de `[u0, u1] × [v0, v1]`, de `z0` à `z1` : la face gauche éclairée, la face droite à l'ombre, le dessus. */
export function bloc(P: Iso, u0: number, v0: number, u1: number, v1: number, z0: number, z1: number, [dessus, clair, sombre]: Tons, w: number): string {
  return p(poly(P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)), clair, w)
    + p(poly(P(u1, v1, z0), P(u1, v0, z0), P(u1, v0, z1), P(u1, v1, z1)), sombre, w)
    + p(poly(P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)), dessus, w);
}

/** Un toit à deux pans posé à la hauteur `z`, haut de `rh`, son faîte le long de l'`axe`, sur des pignons aux `murs`. */
export function toit(P: Iso, u0: number, v0: number, u1: number, v1: number, z: number, rh: number, axe: 'u' | 'v', murs: Tons, [clair, sombre]: Pans, w: number): string {
  const um = (u0 + u1) / 2, vm = (v0 + v1) / 2, d = 0.6;
  if (axe === 'u') {
    return p(poly(P(u0, v0, z), P(u1, v0, z), P(u1, vm, z + rh), P(u0, vm, z + rh)), sombre, w)
      + p(poly(P(u1, v1, z), P(u1, v0, z), P(u1, vm, z + rh)), murs[2], w)
      + p(poly(P(u0 - d, v1 + d, z - d * 0.6), P(u1 + d, v1 + d, z - d * 0.6), P(u1 + d, vm, z + rh), P(u0 - d, vm, z + rh)), clair, w);
  }
  return p(poly(P(u0, v0, z), P(u0, v1, z), P(um, v1, z + rh), P(um, v0, z + rh)), clair, w)
    + p(poly(P(u0, v1, z), P(u1, v1, z), P(um, v1, z + rh)), murs[1], w)
    + p(poly(P(u1 + d, v1 + d, z - d * 0.6), P(u1 + d, v0 - d, z - d * 0.6), P(um, v0 - d, z + rh), P(um, v1 + d, z + rh)), sombre, w);
}

/** Un toit en pointe posé à la hauteur `z`, haut de `rh`. */
export function pointe(P: Iso, u0: number, v0: number, u1: number, v1: number, z: number, rh: number, [clair, sombre]: Pans, w: number): string {
  const sommet = P((u0 + u1) / 2, (v0 + v1) / 2, z + rh), d = 0.5;
  return p(poly(P(u0 - d, v1 + d, z), P(u1 + d, v1 + d, z), sommet), clair, w) + p(poly(P(u1 + d, v1 + d, z), P(u1 + d, v0 - d, z), sommet), sombre, w);
}

/** Une baie sombre sur la face gauche d'un bloc, en `v`, de `u0` à `u1` et de `z0` à `z1`. */
export const baieGauche = (P: Iso, v: number, u0: number, u1: number, z0: number, z1: number) =>
  p(poly(P(u0, v, z0), P(u1, v, z0), P(u1, v, z1), P(u0, v, z1)), 'encre');

/** Une baie sombre sur la face droite d'un bloc, en `u`, de `v0` à `v1` et de `z0` à `z1`. */
export const baieDroite = (P: Iso, u: number, v0: number, v1: number, z0: number, z1: number) =>
  p(poly(P(u, v0, z0), P(u, v1, z0), P(u, v1, z1), P(u, v0, z1)), 'encre');

/** Une maison de `[u0, u1] × [v0, v1]` : des murs hauts de `h`, un toit haut de `rh` au faîte le long de l'`axe`, sa
 *  porte sur la face éclairée, son ombre au sol. */
export function maison(P: Iso, u0: number, v0: number, u1: number, v1: number, h: number, rh: number, axe: 'u' | 'v', w: number, murs: Tons = CREPI, pans: Pans = TUILE): string {
  const um = (u0 + u1) / 2, l = Math.min(1.1, (u1 - u0) * 0.16);
  return ombreAuSol(P, u0, v0, u1, v1) + bloc(P, u0, v0, u1, v1, 0, h, murs, w)
    + baieGauche(P, v1, um - l, um + l, 0, Math.min(h * 0.7, 3.2))
    + toit(P, u0, v0, u1, v1, h, rh, axe, murs, pans, w);
}

/** Les merlons qui couronnent un bloc de `[u0, u1] × [v0, v1]` à la hauteur `z`, `nu` sur sa longueur et `nv` sur sa
 *  largeur, du fond vers l'avant. */
export function merlons(P: Iso, u0: number, v0: number, u1: number, v1: number, z: number, nu: number, nv: number, tons: Tons, w: number): string {
  const m = Math.min((u1 - u0) / (2 * nu - 1), (v1 - v0) / (2 * nv - 1)), pas = (a: number, b: number, k: number, nb: number) => (nb === 1 ? a : a + ((b - m - a) * k) / (nb - 1));
  const places: [number, number][] = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (i === 0 || j === 0 || i === nu - 1 || j === nv - 1) places.push([pas(u0, u1, i, nu), pas(v0, v1, j, nv)]);
  return places.sort((a, b) => a[0] + a[1] - b[0] - b[1]).map(([u, v]) => bloc(P, u, v, u + m, v + m, z, z + m * 0.9, tons, w * 0.6)).join('');
}

/** Une tour carrée de demi-côté `l` centrée en `(u, v)`, haute de `h`, coiffée de merlons ou d'une pointe aux `pans`. */
export function tourCarree(P: Iso, u: number, v: number, l: number, h: number, w: number, tons: Tons = PIERRE, pans?: Pans, rh = l * 2.4): string {
  const corps = bloc(P, u - l, v - l, u + l, v + l, 0, h, tons, w) + baieGauche(P, v + l, u - l * 0.18, u + l * 0.18, h * 0.55, h * 0.78);
  return corps + (pans ? pointe(P, u - l, v - l, u + l, v + l, h, rh, pans, w) : merlons(P, u - l, v - l, u + l, v + l, h, 2, 2, tons, w));
}

/** Une tour ronde de rayon `r`, son pied centré en `(x, y)`, haute de `h`, coiffée d'un cône aux `pans` haut de `rh` ou,
 *  sans eux, d'un chemin de ronde crénelé. */
export function tourRonde(x: number, y: number, r: number, h: number, w: number, [dessus, clair, sombre]: Tons = PIERRE, pans?: Pans, rh = r * 2.6): string {
  const fut = (a: number, haut: number, bas: number) => `M${pt(x - a, haut)}V${n(bas)}A${n(a)} ${n(a * 0.45)} 0 0 0 ${pt(x + a, bas)}V${n(haut)}Z`;
  const flanc = (a: number, haut: number, bas: number) => `M${pt(x + a * 0.15, haut)}V${n(bas + a * 0.44)}A${n(a)} ${n(a * 0.45)} 0 0 0 ${pt(x + a, bas)}V${n(haut)}Z`;
  const t = y - h, c = r * 1.22;
  let s = p(fut(r, t, y), clair, w) + p(flanc(r, t, y), sombre) + `<path d="${fut(r, t, y)}" fill="none" ${cerne(w)}/>`;
  if (pans) {
    return s + p(`M${pt(x - c, t)}Q${pt(x, t + c * 0.7)} ${pt(x + c, t)}L${pt(x, t - rh)}Z`, pans[0], w)
      + p(`M${pt(x + c * 0.12, t + c * 0.34)}Q${pt(x + c * 0.7, t + c * 0.3)} ${pt(x + c, t)}L${pt(x, t - rh)}Z`, pans[1]);
  }
  const k = r * 0.55;
  s += p(fut(c, t - k, t), clair, w) + p(flanc(c, t - k, t), sombre) + `<path d="${fut(c, t - k, t)}" fill="none" ${cerne(w)}/>`
    + `<ellipse cx="${n(x)}" cy="${n(t - k)}" rx="${n(c)}" ry="${n(c * 0.45)}" fill="${jeton(dessus)}" ${cerne(w)}/>`;
  for (const a of [-0.78, -0.2, 0.42]) s += p(`M${pt(x + a * c, t - k + c * 0.3)}v${n(-k * 1.1)}h${n(c * 0.36)}v${n(k * 1.1)}Z`, a > 0.1 ? sombre : clair, w);
  return s;
}

/** Un rocher à trois faces, son pied centré en `(x, y)`, à l'échelle `e`. */
export function rocher(x: number, y: number, e: number, w: number, [dessus, clair, sombre]: Tons = PIERRE): string {
  const q = (dx: number, dy: number) => pt(x + dx * e, y + dy * e);
  return ombre(x + 5 * e, y + 3 * e, 21 * e, 7 * e) + p(poly(q(-18, 0), q(-14, -16), q(2, -12), q(6, 6), q(-8, 5)), clair, w)
    + p(poly(q(2, -12), q(12, -18), q(18, -2), q(6, 6)), sombre, w) + p(poly(q(-14, -16), q(-2, -24), q(12, -18), q(2, -12)), dessus, w);
}

/** Un sapin en quatre étages haut de `h`, son pied en `(x, y)`, large de `l` par unité de hauteur, le flanc gauche éclairé. */
export function sapin(x: number, y: number, h: number, l: number, w: number): string {
  let s = ombre(x + h * 0.1, y + h * 0.01, h * 0.24, h * 0.07, 0.25) + p(`M${pt(x - h * 0.045, y)}L${pt(x - h * 0.03, y - h * 0.3)}H${n(x + h * 0.03)}L${pt(x + h * 0.045, y)}Z`, 'bois-sombre', w);
  for (let k = 0; k < 4; k++) {
    const bas = y - h * (0.14 + k * 0.2), haut = bas - h * (k === 3 ? 0.27 : 0.36), a = h * l * (1 - k * 0.2), c = h * 0.03;
    s += p(poly(pt(x, haut), pt(x + a, bas), pt(x + a * 0.4, bas - c), pt(x, bas + c), pt(x - a * 0.4, bas - c), pt(x - a, bas)), 'pin-sombre', w)
      + p(poly(pt(x, haut + c * 1.5), pt(x - a + c * 1.6, bas - c * 0.6), pt(x - a * 0.4, bas - c * 1.6), pt(x - a * 0.08, bas - h * 0.17)), 'pin-clair');
  }
  return s;
}

/** Un feuillu haut de `h`, son pied en `(x, y)` : un fût, une ramure de boules sombres, les boules claires en haut à
 *  gauche, leurs écarts tirés par `r`. */
export function feuillu(x: number, y: number, h: number, w: number, r: () => number, [clair, sombre]: Pans = ['feuillu-clair', 'feuillu-sombre']): string {
  const boule = (dx: number, dy: number, rayon: number, teinte: string) => `<circle cx="${n(x + dx * h)}" cy="${n(y - dy * h)}" r="${n(rayon * h)}" fill="${jeton(teinte)}" ${cerne(w)}/>`;
  const e = () => (r() - 0.5) * 0.06, g = 0.22 + r() * 0.04;
  return ombre(x + h * 0.1, y + h * 0.01, h * 0.3, h * 0.08, 0.25)
    + p(`M${pt(x - h * 0.06, y)}L${pt(x - h * 0.035, y - h * 0.45)}H${n(x + h * 0.035)}L${pt(x + h * 0.06, y)}Z`, 'bois-sombre', w)
    + boule(0.2 + e(), 0.48 + e(), g, sombre) + boule(-0.2 + e(), 0.46 + e(), g * 0.95, sombre) + boule(0.1 + e(), 0.72 + e(), g, sombre)
    + boule(-0.1 + e(), 0.62 + e(), g * 1.05, clair);
}

/** Un pic haut de `h` et large de `2 l`, son pied centré en `(x, y)` : le flanc gauche éclairé, le flanc droit à
 *  l'ombre, une arête brisée entre les deux tirée par `r`, la neige au sommet si `neige`. */
export function pic(x: number, y: number, l: number, h: number, w: number, r: () => number, neige: boolean): string {
  const sx = x + (r() - 0.5) * l * 0.5, haut = y - h;
  const m = (ax: number, ay: number, bx: number, by: number, t: number): [number, number] => [ax + (bx - ax) * t, ay + (by - ay) * t];
  const g1: [number, number] = [x - l * (0.52 + r() * 0.1), y - h * (0.36 + r() * 0.08)], g2: [number, number] = [g1[0] + l * 0.12, g1[1] - h * 0.02];
  const d1: [number, number] = [sx + (x + l - sx) * 0.45, y - h * (0.5 + r() * 0.1)], d2: [number, number] = [d1[0] + l * 0.12, d1[1] + h * 0.08];
  const a1: [number, number] = [sx + l * (0.1 + r() * 0.08), y - h * 0.66], a2: [number, number] = [sx - l * 0.06, y - h * 0.38], a3: [number, number] = [x + l * (0.12 + r() * 0.16), y];
  const P = ([px, py]: [number, number]) => pt(px, py);
  const clair = poly(pt(x - l, y), P(g1), P(g2), pt(sx, haut), P(a1), P(a2), P(a3));
  const sombre = poly(pt(sx, haut), P(d1), P(d2), pt(x + l, y), P(a3), P(a2), P(a1));
  const repli = poly(P(g2), P(m(g2[0], g2[1], sx, haut, 0.35)), P(m(a2[0], a2[1], x - l, y, 0.3)), P(m(x - l, y, a3[0], a3[1], 0.45)));
  const faille = poly(P(d2), P(m(d2[0], d2[1], a2[0], a2[1], 0.5)), P(m(a3[0], a3[1], x + l, y, 0.5)));
  let s = ombre(x + l * 0.15, y, l * 1.12, h * 0.07) + p(clair, 'roche-clair') + p(repli, 'roche') + p(sombre, 'roche-sombre') + p(faille, 'encre', 0, 0.22);
  if (neige) {
    const ng = m(sx, haut, g2[0], g2[1], 0.42), nd = m(sx, haut, d1[0], d1[1], 0.62), na = m(sx, haut, a1[0], a1[1], 1.15);
    s += p(poly(pt(sx, haut), P(ng), pt(ng[0] + l * 0.12, ng[1] - h * 0.07), pt(ng[0] + l * 0.2, ng[1] + h * 0.03), P(na)), 'neige')
      + p(poly(pt(sx, haut), P(na), pt(nd[0] - l * 0.12, nd[1] - h * 0.02), P(nd)), 'neige-sombre');
  }
  return s + ligne(`M${pt(sx, haut)}L${P(a1)}L${P(a2)}L${P(a3)}`, 'encre', w * 0.6, 0.55)
    + `<path d="${poly(pt(x - l, y), P(g1), P(g2), pt(sx, haut), P(d1), P(d2), pt(x + l, y))}" fill="none" ${cerne(w)}/>`;
}

/** Une butte large de `2 l` et haute de `h`, son pied centré en `(x, y)`, aux `pans`, son flanc droit à l'ombre. */
export function butte(x: number, y: number, l: number, h: number, w: number, [clair, sombre]: Pans = ['herbe-clair', 'herbe-sombre']): string {
  const dos = `M${pt(x - l, y)}C${pt(x - l * 0.6, y - h * 1.3)} ${pt(x + l * 0.5, y - h * 1.35)} ${pt(x + l, y)}Z`;
  return ombre(x + l * 0.12, y, l * 1.1, h * 0.16) + p(dos, clair, w)
    + p(`M${pt(x + l * 0.1, y - h * 0.97)}C${pt(x + l * 0.62, y - h * 0.9)} ${pt(x + l * 0.86, y - h * 0.42)} ${pt(x + l, y)}H${n(x + l * 0.3)}C${pt(x + l * 0.52, y - h * 0.3)} ${pt(x + l * 0.4, y - h * 0.7)} ${pt(x + l * 0.1, y - h * 0.97)}Z`, sombre)
    + `<path d="${dos}" fill="none" ${cerne(w)}/>`;
}

/** Une pierre levée haute de `h`, son pied centré en `(x, y)`, à l'échelle `e` : la face claire, le chant à l'ombre. */
export function menhir(x: number, y: number, h: number, e: number, w: number, [dessus, , sombre]: Tons = PIERRE): string {
  return ombre(x + 5 * e, y + 1.5 * e, 9 * e, 3 * e) + p(poly(pt(x + 1.5 * e, y - h + 1.5 * e), pt(x + 5.5 * e, y - h * 0.7), pt(x + 6 * e, y), pt(x + 1 * e, y + 2.5 * e)), sombre, w)
    + p(poly(pt(x - 5 * e, y + e), pt(x - 6 * e, y - h * 0.6), pt(x - 3 * e, y - h), pt(x + 1.5 * e, y - h + 1.5 * e), pt(x + 1 * e, y + 2.5 * e)), dessus, w);
}
