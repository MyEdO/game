import type { FamilleDeMotifs } from '../types';
import { n } from '../../paysages/formes';
import {
  ARDOISE, baieDroite, baieGauche, bloc, BOIS, butte, cerne, CREPI, feuillu, iso, ligne, maison, menhir, merlons, ombre, ombreAuSol, p, PIERRE, pointe, poly, pt, rocher, sapin,
  toit, tourCarree, tourRonde, TUILE, variantes,
} from '../formes';
import type { Iso, Pans, Tons } from '../formes';

/** Le trait des lieux. */
const W = 1.6;

/** Une maison d'un bourg : son emprise `[u0, u1] × [v0, v1]`, la hauteur de ses murs, celle de son toit, l'axe du faîte. */
type Maison = readonly [u0: number, v0: number, u1: number, v1: number, h: number, rh: number, axe: 'u' | 'v'];

/** Les `maisons` d'un bourg, du fond vers l'avant, les toits aux `pans`. */
const bourg = (P: Iso, maisons: readonly Maison[], pans: Pans = TUILE) => [...maisons].sort((a, b) => a[2] + a[3] - b[2] - b[3])
  .map(([u0, v0, u1, v1, h, rh, axe]) => maison(P, u0, v0, u1, v1, h, rh, axe, W, CREPI, pans)).join('');

/** Une rangée de maisons au pied `v`, une par `u`, de hauteurs alternées, au faîte selon `axe`. */
const rangee = (v: number, us: readonly number[], axe: 'u' | 'v'): Maison[] =>
  us.map((u, i) => [u, v, u + 3.6, v + 3.8, 4.4 + (i % 2) * 0.8, 3.6, axe]);

/** Une église : sa nef au faîte le long de `u` depuis `(u, v)`, longue de `l`, son clocher carré à flèche d'ardoise au
 *  bout droit, haut de `h`. */
function eglise(P: Iso, u: number, v: number, l: number, h: number, murs: Tons = CREPI): string {
  return maison(P, u, v, u + l, v + 4.4, h * 0.36, h * 0.3, 'u', W, murs, TUILE)
    + bloc(P, u + l - 0.4, v + 0.4, u + l + 3.2, v + 4, 0, h * 0.7, murs, W) + baieGauche(P, v + 4, u + l + 0.9, u + l + 1.9, h * 0.42, h * 0.6)
    + pointe(P, u + l - 0.4, v + 0.4, u + l + 3.2, v + 4, h * 0.7, h * 0.55, ARDOISE, W);
}

/** Une enceinte carrée de demi-côté `a`, haute de `h`, crénelée : les courtines du fond, le `dedans`, les courtines de
 *  devant, une `tour` à chaque angle, la porte fortifiée sur la face éclairée. */
function enceinte(P: Iso, a: number, h: number, dedans: string, tour: (u: number, v: number) => string): string {
  const t = 1.3, nb = Math.round((2 * a / t + 1) / 4);
  const courtine = (u0: number, v0: number, u1: number, v1: number) => bloc(P, u0, v0, u1, v1, 0, h, PIERRE, W)
    + merlons(P, u0, v0, u1, v1, h, u1 - u0 > 2 * t ? nb : 1, v1 - v0 > 2 * t ? nb : 1, PIERRE, W);
  return ombreAuSol(P, -a, -a, a, a, 3.5) + p(poly(P(-a, -a), P(a, -a), P(a, a), P(-a, a)), 'roche-clair', 0, 0.7)
    + courtine(-a, -a, a, -a + t) + courtine(-a, -a, -a + t, a) + tour(-a, -a) + dedans
    + courtine(-a, a - t, a, a) + courtine(a - t, -a, a, a) + tour(-a, a) + tour(a, -a)
    + bloc(P, -2.2, a - t - 0.5, 2.2, a + 0.6, 0, h * 1.45, PIERRE, W) + merlons(P, -2.2, a - t - 0.5, 2.2, a + 0.6, h * 1.45, 2, 2, PIERRE, W)
    + baieGauche(P, a + 0.6, -1.1, 1.1, 0, h * 0.85) + tour(a, a);
}

/** Un fanion rouge au bout de sa hampe haute de `h`, plantée en `(x, y)`. */
const fanion = (x: number, y: number, h: number) => ligne(`M${pt(x, y)}v${n(-h)}`, 'encre', W * 1.1)
  + p(poly(pt(x, y - h), pt(x + h * 0.75, y - h * 0.78), pt(x, y - h * 0.5)), 'toit-clair', W * 0.8);

/** Un étendard rouge à deux pointes, bordé d'or à la hampe, au bout de sa hampe haute de `h` plantée en `(x, y)`. */
const etendard = (x: number, y: number, h: number) => ligne(`M${pt(x, y)}v${n(-h)}`, 'encre', W * 1.2)
  + p(poly(pt(x, y - h), pt(x + h, y - h * 0.94), pt(x + h * 0.76, y - h * 0.72), pt(x + h, y - h * 0.5), pt(x, y - h * 0.48)), 'toit-clair', W * 0.8)
  + p(poly(pt(x, y - h), pt(x + h * 0.24, y - h * 0.985), pt(x + h * 0.24, y - h * 0.487), pt(x, y - h * 0.48)), 'or', W * 0.6);

/** Une cathédrale : sa nef de pierre au faîte le long de `v` depuis `(u, v)`, ses baies sur le flanc d'ombre, deux
 *  tours à flèche d'ardoise de part et d'autre du portail, la rose d'or au-dessus de lui. */
function cathedrale(P: Iso, u: number, v: number): string {
  const f = v + 9.4, tour = (c: number) => tourCarree(P, c, v + 8, 1.7, 17, W, PIERRE, ARDOISE, 11);
  return ombreAuSol(P, u, v, u + 5, v + 7, 3) + bloc(P, u, v, u + 5, v + 7, 0, 8.4, PIERRE, W)
    + [1.2, 3.2, 5.2].map((d) => baieDroite(P, u + 5, v + d, v + d + 0.9, 3.4, 7)).join('')
    + toit(P, u, v, u + 5, v + 7, 8.4, 5, 'v', PIERRE, TUILE, W)
    + tour(u - 1) + bloc(P, u + 0.7, v + 6.4, u + 4.3, f, 0, 12.4, PIERRE, W) + toit(P, u + 0.7, v + 6.4, u + 4.3, f, 12.4, 3, 'v', PIERRE, TUILE, W)
    + baieGauche(P, f, u + 1.7, u + 3.3, 0, 4.4)
    + p(poly(P(u + 2.5, f, 11.6), P(u + 3.8, f, 9.4), P(u + 2.5, f, 7.2), P(u + 1.2, f, 9.4)), 'or', W * 0.7)
    + tour(u + 6);
}

/** Un palais : son donjon crénelé que coiffe une lanterne à haute flèche d'ardoise et un étendard, devant lui le logis
 *  de pierre au toit d'ardoise depuis `(u, v)`, long de `l`, une tourelle à flèche à deux de ses angles ; `xy` rend le
 *  point d'écran d'un point du sol. */
function palais(P: Iso, xy: (u: number, v: number) => [number, number], k: number, u: number, v: number, l: number): string {
  const c = u + l / 2, d = v - 2, [dx, dy] = xy(c, d);
  const tourelle = (tu: number, tv: number) => { const [x, y] = xy(tu, tv); return tourRonde(x, y, 3.3, 24, W, PIERRE, ARDOISE, 16); };
  return tourCarree(P, c, d, 2.7, 20, W, PIERRE) + bloc(P, c - 1.5, d - 1.5, c + 1.5, d + 1.5, 20, 23.4, PIERRE, W)
    + pointe(P, c - 1.5, d - 1.5, c + 1.5, d + 1.5, 23.4, 10, ARDOISE, W) + etendard(dx, dy - 33 * k, 9.5)
    + tourelle(u, v) + ombreAuSol(P, u, v, u + l, v + 3.6, 2) + bloc(P, u, v, u + l, v + 3.6, 0, 8, PIERRE, W)
    + [0.24, 0.5, 0.76].map((t) => baieGauche(P, v + 3.6, u + l * t - 0.45, u + l * t + 0.45, 3.2, 6.4)).join('')
    + toit(P, u, v, u + l, v + 3.6, 8, 4.6, 'u', PIERRE, ARDOISE, W)
    + tourelle(u + l, v + 3.8);
}

/** Une capitale impériale : l'enceinte à grosses tours rondes, le palais au fond, la cathédrale à deux tours devant
 *  lui, les rangées de toits entre eux, un second étendard sur la tour de droite. */
function capitale(): string {
  const [x, y, k, a] = [48.5, 70, 1.75, 11.2], P = iso(x, y, k);
  const xy = (u: number, v: number): [number, number] => [x + (u - v) * k, y + (u + v) * k * 0.5];
  const dedans = bourg(P, [...rangee(-9.7, [-9.7, -5.3, -0.9], 'v'), ...rangee(-5.5, [-9.7, -5.3], 'u')])
    + palais(P, xy, k, 0.4, -5.6, 8.8)
    + bourg(P, [[-9.8, -1, -7.4, 3, 4.4, 3.4, 'v']]) + cathedrale(P, -7, -1.5)
    + bourg(P, [...rangee(0.4, [1.6, 5.3], 'v'), ...rangee(5.2, [1.4, 5.3], 'u')]);
  const droite = xy(a, -a);
  return enceinte(P, a, 5, dedans, (u, v) => { const [tx, ty] = xy(u, v); return tourRonde(tx, ty, 6.3, 14, W); })
    + etendard(droite[0], droite[1] - 17, 8);
}

/** Un tonneau debout, son pied centré en `(x, y)`, de rayon `r`. */
const tonneau = (x: number, y: number, r: number) => ombre(x + r * 0.6, y + r * 0.3, r * 1.5, r * 0.6)
  + p(`M${pt(x - r, y - r * 2.2)}Q${pt(x - r * 1.25, y - r)} ${pt(x - r, y)}A${n(r)} ${n(r * 0.45)} 0 0 0 ${pt(x + r, y)}Q${pt(x + r * 1.25, y - r)} ${pt(x + r, y - r * 2.2)}Z`, 'bois-sombre', W)
  + `<ellipse cx="${n(x)}" cy="${n(y - r * 2.2)}" rx="${n(r)}" ry="${n(r * 0.45)}" fill="var(--carte-bois-clair)" ${cerne(W)}/>`;

/** Une dalle de pierre vue de face, de `(x0, y0)` à `(x1, y1)` : son dessus et son bout droit à l'ombre en fuite. */
const dalle = (x0: number, y0: number, x1: number, y1: number, fuite = 2.6) =>
  p(poly(pt(x0, y0), pt(x0 + fuite, y0 - fuite * 0.8), pt(x1 + fuite, y0 - fuite * 0.8), pt(x1, y0)), 'roche-clair', W)
  + p(poly(pt(x1, y0), pt(x1 + fuite, y0 - fuite * 0.8), pt(x1 + fuite, y1 - fuite * 0.8), pt(x1, y1)), 'roche-sombre', W)
  + p(poly(pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)), 'roche', W);

/** La porte d'un karak : la montagne à deux épaules, ses neiges, la façade taillée dans son flanc (pilastres, porte à
 *  pans coupés où luit la forge, linteau aux runes d'or, fronton à degrés), deux tours de garde et leurs feux, l'escalier. */
function karak(): string {
  const montagne = ombre(54, 92, 50, 5)
    + p(poly('1 92', '12 66', '20 58', '28 30', '35 36', '50 5', '54 22', '49 34', '53 44', '53 92'), 'roche-clair')
    + p(poly('20 58', '28 30', '33 50', '24 74'), 'roche')
    + p(poly('50 5', '62 26', '68 22', '80 48', '88 58', '99 92', '53 92', '53 44', '49 34', '54 22'), 'roche-sombre')
    + p(poly('68 22', '80 48', '74 62', '66 40'), 'encre', 0, 0.2)
    + p(poly('50 5', '42.5 20.5', '46 18', '48 24', '54 22'), 'neige') + p(poly('50 5', '54 22', '56 17', '58.4 19.7'), 'neige-sombre')
    + p(poly('28 30', '24.6 42', '27.5 39', '30 43', '32 33.4'), 'neige') + p(poly('68 22', '65 24', '67.5 30', '70 27', '71.5 29.5'), 'neige-sombre')
    + ligne('M50 5L54 22L49 34L53 44', 'encre', 1, 0.55)
    + `<path d="${poly('1 92', '12 66', '20 58', '28 30', '35 36', '50 5', '62 26', '68 22', '80 48', '88 58', '99 92')}" fill="none" ${cerne(1.9)}/>`;
  const pilastre = (x: number) => p(`M${x} 47h7v45h-7Z`, 'roche-clair', W) + p(`M${x + 4.8} 47h2.2v45h-2.2Z`, 'roche-sombre')
    + p(`M${x - 1.2} 46h9.4v3.4h-9.4Z`, 'roche-clair', W) + p(`M${x - 1.2} 87h9.4v5h-9.4Z`, 'roche', W);
  const runes = ['M0 0v4M0 0l2 1.4l-2 1.4', 'M0 0l2.2 4M2.2 0l-2.2 4', 'M1 0v4M0 1l2 2', 'M0 4l1.1-4l1.1 4', 'M0 0v4M2 0v4M0 0l2 4', 'M0 0v4l2-2Z', 'M1 0v4M0 0l1 1.4l1-1.4']
    .map((d, i) => `<g transform="translate(${n(34.5 + i * 4.6)} 37.6)">${ligne(d, 'or', 0.9)}</g>`).join('');
  const facade = p(poly('31 92', '32.5 43', '67.5 43', '69 92'), 'roche', W) + p(poly('67.5 43', '71.5 45.5', '73 92', '69 92'), 'roche-sombre', W)
    + pilastre(32.5) + pilastre(60.5)
    + p(poly('40.5 92', '40.5 60', '45.5 53', '54.5 53', '59.5 60', '59.5 92'), 'roche-clair', W)
    + p(poly('43.5 92', '43.5 61.5', '47 56.5', '53 56.5', '56.5 61.5', '56.5 92'), 'encre')
    + p(poly('45.5 92', '45.5 74', '50 68', '54.5 74', '54.5 92'), 'or', 0, 0.3) + p(poly('47.5 92', '47.5 80', '50 76', '52.5 80', '52.5 92'), 'or', 0, 0.45)
    + p(poly('48 52.4', '52 52.4', '51.3 57.6', '48.7 57.6'), 'roche', W * 0.8)
    + p('M31.5 43h37.5v2.2h-37.5Z', 'encre', 0, 0.3)
    + dalle(29, 36, 71, 43) + p('M32.5 37.1h35v4.8h-35Z', 'ardoise-sombre', W * 0.6) + runes
    + dalle(36, 28.5, 64, 34)
    + p(poly('50 28.6', '53.4 31.2', '50 33.8', '46.6 31.2'), 'or', W * 0.7);
  const tour = (x: number) => {
    const P = iso(x, 89, 1);
    return ombreAuSol(P, -5.2, -5.2, 5.2, 5.2, 4) + tourCarree(P, 0, 0, 5.2, 17, W, PIERRE)
      + baieGauche(P, 5.2, -3.4, -2.2, 4, 8) + baieGauche(P, 5.2, 2.2, 3.4, 4, 8)
      + `<g transform="translate(0 10.6)">` + p(`M${pt(x - 3.4, 57)}Q${pt(x - 4.4, 51)} ${pt(x - 0.6, 46.5)}Q${pt(x + 0.4, 50)} ${pt(x + 2.2, 48)}Q${pt(x + 4.8, 53)} ${pt(x + 3.2, 57)}Z`, 'toit-clair', W * 0.8)
      + p(`M${pt(x - 1.6, 57)}Q${pt(x - 2, 53.5)} ${pt(x, 51)}Q${pt(x + 2, 54)} ${pt(x + 1.6, 57)}Z`, 'or') + '</g>';
  };
  return montagne + facade + tour(16) + tour(84) + p('M37.5 91.4h25v3h-25Z', 'roche-clair', W * 0.8) + p('M34.5 94.4h31v3.4h-31Z', 'roche-clair', W * 0.8);
}

/** Un quai de pierre et son entrepôt, la grue de bois sur le quai, l'eau du bassin, un bateau à quai sous sa voile. */
function port(): string {
  const P = iso(36, 60, 2.6);
  const eau = p('M26 70C38 54 82 50 96 64C101 80 88 97 58 97C36 97 18 88 26 70Z', 'eau-sombre', W)
    + ligne('M62 62h16M78 69h12M40 90h14M70 93h10', 'eau-clair', 1.8);
  const quai = ombreAuSol(P, -7, -5, 6, 5, 2) + bloc(P, -7, -5, 6, 5, 0, 2.2, PIERRE, W)
    + ligne(`M${P(-3.5, 5, 2.2)}L${P(-3.5, 5, 0)}M${P(0, 5, 2.2)}L${P(0, 5, 0)}M${P(6, 1, 2.2)}L${P(6, 1, 0)}`, 'encre', W * 0.6, 0.5);
  const entrepot = `<g transform="translate(0 ${n(-2.2 * 2.6)})">${maison(P, -6.4, -4, -0.4, 1.5, 4.2, 3.8, 'u', W)}</g>`;
  const grue = `<g transform="translate(0 ${n(-2.2 * 2.6)})">${bloc(P, 2.2, 0.6, 3.6, 2, 0, 9, BOIS, W)}`
    + ligne(`M${P(1.2, 1.3, 6)}L${P(2.9, 1.3, 9)}L${P(9, -3, 12)}`, 'encre', 4.2) + ligne(`M${P(1.2, 1.3, 6)}L${P(2.9, 1.3, 9)}L${P(9, -3, 12)}`, 'bois-clair', 2.2)
    + ligne(`M${P(9, -3, 12)}L${P(9, -3, 6.5)}`, 'encre', 1) + bloc(P, 8.2, -3.8, 9.8, -2.2, 4.9, 6.5, BOIS, W * 0.8) + '</g>';
  const bateau = ombre(72, 86, 20, 4, 0.25)
    + ligne('M71 80V47', 'encre', 2.6)
    + p('M60 52Q72 55 83 50Q85 61 84 69Q72 73 59 72Q61 62 60 52Z', 'mur-clair', W) + p('M77 52.4L83 50Q85 61 84 69L78.5 70.6Q79.5 61 77 52.4Z', 'mur-sombre')
    + p(poly('71 47', '77 44.8', '71 42.6'), 'toit-clair', W * 0.8)
    + p('M51 76Q70 82 91 73Q89 85 82 87H61Q54 84 51 76Z', 'bois-clair', W) + p('M54.5 81.5Q70 86 88.5 80Q86 86 82 87H61Q56.5 85 54.5 81.5Z', 'bois-sombre');
  return eau + quai + entrepot + grue + bateau;
}

/* Les symboles des lieux : les lieux habités, du hameau à la grande ville, puis les bâtis isolés, le port, les lieux anciens,
 * enfin la contrée, symbole d'une région à plan qui n'est pas une ville (`Region.plan.motif`, MyEdO/game#7024). */
export const motifs: FamilleDeMotifs = [
  {
    id: 'lieu/hameau',
    nature: 'symbole',
    label: 'Hameau',
    variantes: variantes(401, 1, (r) => bourg(iso(47, 62, 2.5), [[-9, -3, 1, 4, 5.2, 5, 'u'], [3, -8, 9, -2, 4.2, 4.6, 'v']]) + feuillu(22, 92, 32, W, r)),
  },
  {
    id: 'lieu/village',
    nature: 'symbole',
    label: 'Village',
    variantes: variantes(402, 1, (r) => {
      const P = iso(50, 62, 2.05);
      return feuillu(84, 50, 24, W, r) + bourg(P, [[-12, -10, -5, -5, 4.2, 4, 'u'], [-1, -13, 5, -7, 4.2, 4.4, 'v'], [-14, -1, -8, 6, 4, 4.4, 'v'], [8, -6, 14, 1, 4.2, 4.2, 'v'], [-4, 5, 4, 10, 4.4, 4.2, 'u']])
        + eglise(P, -5, -3, 7, 15);
    }),
  },
  {
    id: 'lieu/ville',
    nature: 'symbole',
    label: 'Ville',
    variantes: variantes(403, 1, () => {
      const P = iso(50, 62, 2);
      const dedans = bourg(P, [[-7.4, -7.4, -2.4, -3.4, 4.6, 4, 'u'], [-0.6, -7.4, 3.6, -2.4, 4.6, 4.2, 'v'], [-7.4, 2, -3, 7, 4.4, 4, 'v'], [3.4, 1.4, 7.4, 6.6, 4.6, 4, 'v'], [4.6, -6.6, 7.6, -1.2, 4.2, 3.6, 'v']])
        + eglise(P, -6.4, -2, 6, 17) + bourg(P, [[-1.6, 3.2, 2.4, 7.2, 4.4, 3.8, 'u']]);
      return enceinte(P, 9.4, 3.6, dedans, (u, v) => tourCarree(P, u, v, 1.7, 5.6, W));
    }),
  },
  {
    id: 'lieu/grande-ville',
    nature: 'symbole',
    label: 'Grande ville',
    variantes: variantes(404, 1, () => {
      const P = iso(50, 63, 1.7);
      const dedans = bourg(P, [...rangee(-9.2, [-9, -4.4, 0.2], 'v'), ...rangee(-4.6, [-9], 'u')])
        + tourCarree(P, 6, -6, 2.5, 15, W, PIERRE) + fanion(50 + 12 * 1.7, 63 - 16 * 1.7, 8)
        + eglise(P, -7.6, -0.6, 8, 21, PIERRE)
        + bourg(P, [...rangee(4.8, [-9, -4.2, 0.6], 'v'), ...rangee(0.2, [5.6], 'u'), ...rangee(4.8, [5.4], 'v')]);
      return enceinte(P, 11, 4.2, dedans, (u, v) => tourCarree(P, u, v, 1.9, 7, W, PIERRE, ARDOISE, 4.6));
    }),
  },
  {
    id: 'lieu/capitale',
    nature: 'symbole',
    label: 'Capitale',
    variantes: variantes(414, 1, capitale),
  },
  {
    id: 'lieu/chateau',
    nature: 'symbole',
    label: 'Château',
    variantes: variantes(405, 1, () => {
      const [x, y, k] = [50, 70, 2.4], P = iso(x, y, k);
      const donjon = tourCarree(P, -1.4, -1.4, 2.9, 12.5, W) + fanion(x, y - 1.4 * k - 13.4 * k, 9);
      return enceinte(P, 6.6, 4.4, donjon, (u, v) => tourCarree(P, u, v, 1.75, 8, W, PIERRE, ARDOISE, 4.6));
    }),
  },
  {
    id: 'lieu/tour',
    nature: 'symbole',
    label: 'Tour',
    variantes: variantes(406, 1, () => ombre(60, 76, 16, 4.5)
      + tourRonde(47, 74, 9.5, 36, W, PIERRE, ARDOISE, 20)
      + p('M44 78.2v-6.4a3 3 0 0 1 6 0v6.4Z', 'encre') + p('M42.2 52h2v6.4h-2ZM49.6 61h2v6.4h-2Z', 'encre') + fanion(47, 18.4, 5.6)),
  },
  {
    id: 'lieu/monastere',
    nature: 'symbole',
    label: 'Monastère',
    variantes: variantes(407, 1, (r) => {
      const P = iso(52, 64, 2.3);
      return feuillu(15, 50, 26, W, r) + ombreAuSol(P, -10, -6, 10, 8, 2) + bloc(P, -10, -6, 10, -5, 0, 2.6, PIERRE, W) + bloc(P, -10, -6, -9, 8, 0, 2.6, PIERRE, W)
        + maison(P, -7, -3.5, 3, 1.5, 5.6, 5, 'u', W, CREPI, ARDOISE) + maison(P, -7, 1.5, -2.6, 6.5, 4, 3.6, 'v', W)
        + bloc(P, 3, -3.2, 7.4, 1.2, 0, 13, CREPI, W) + baieGauche(P, 1.2, 4.6, 5.8, 8.4, 11.4) + pointe(P, 3, -3.2, 7.4, 1.2, 13, 8, ARDOISE, W)
        + ligne(`M${P(5.2, -1, 21)}L${P(5.2, -1, 25.4)}M${P(4.2, -1, 23.4)}L${P(6.2, -1, 24.4)}`, 'encre', W * 1.2)
        + bloc(P, -9, 7, 10, 8, 0, 2.6, PIERRE, W) + bloc(P, 9, -5, 10, 7, 0, 2.6, PIERRE, W);
    }),
  },
  {
    id: 'lieu/ruine',
    nature: 'symbole',
    label: 'Ruine',
    variantes: variantes(408, 1, () => {
      const P = iso(50, 62, 2.9);
      return ombreAuSol(P, -8, -8, 7, 5, 2) + bloc(P, -6.5, -8, 7, -6.5, 0, 3.4, PIERRE, W) + bloc(P, 2.5, -8, 7, -6.5, 3.4, 10, PIERRE, W)
        + baieGauche(P, -6.5, 4.1, 5.5, 5.4, 8.4) + bloc(P, 5.6, -8, 7, -6.5, 10, 12, PIERRE, W)
        + bloc(P, -8, -8, -6.5, 5, 0, 4.4, PIERRE, W) + bloc(P, -8, -8, -6.5, -3, 4.4, 11, PIERRE, W) + bloc(P, -8, -3, -6.5, 0, 4.4, 7, PIERRE, W)
        + rocher(46, 66, 0.34, W) + bloc(P, 3.4, 3, 5.6, 5.2, 0, 7.5, PIERRE, W) + bloc(P, 3, 2.6, 6, 5.6, 0, 1.2, PIERRE, W)
        + rocher(34, 86, 0.3, W) + rocher(62, 92, 0.26, W)
        + ligne('M18 79l1.5-5M21 79.5v-6M24 79l1.5-4M74 62l1.5-5M77 62.5v-6', 'feuillu-sombre', 1.6);
    }),
  },
  {
    id: 'lieu/forteresse-naine',
    nature: 'symbole',
    label: 'Forteresse naine',
    variantes: variantes(409, 1, karak),
  },
  {
    id: 'lieu/auberge',
    nature: 'symbole',
    label: 'Auberge',
    variantes: variantes(410, 1, () => {
      const P = iso(50, 66, 2.7);
      return maison(P, -7, -5, 4, 2.4, 7.6, 5.6, 'u', W)
        + baieGauche(P, 2.4, -5.6, -4.2, 3.8, 5.8) + baieGauche(P, 2.4, 1.2, 2.6, 3.8, 5.8) + baieGauche(P, 2.4, -5.6, -4.2, 0.9, 2.6) + baieGauche(P, 2.4, 1.2, 2.6, 0.9, 2.6)
        + bloc(P, -4.6, -2.4, -3.2, -1, 12, 15.4, PIERRE, W)
        + maison(P, 5.4, -4.6, 10, 1.6, 3.8, 3.4, 'v', W, BOIS)
        + ligne(`M${P(-9.6, 5.6, 0)}L${P(-9.6, 5.6, 10.5)}L${P(-6.4, 5.6, 10.5)}`, 'encre', 3) + ligne(`M${P(-9.6, 5.6, 0)}L${P(-9.6, 5.6, 10.5)}L${P(-6.4, 5.6, 10.5)}`, 'bois-clair', 1.3)
        + p(poly(P(-8.9, 5.6, 9.6), P(-5.6, 5.6, 9.6), P(-5.6, 5.6, 6.4), P(-8.9, 5.6, 6.4)), 'or', W)
        + tonneau(49, 90, 3.6) + tonneau(57, 92.5, 3.2);
    }),
  },
  {
    id: 'lieu/port',
    nature: 'symbole',
    label: 'Port',
    variantes: variantes(411, 1, port),
  },
  {
    id: 'lieu/tombe',
    nature: 'symbole',
    label: 'Tombe',
    variantes: variantes(412, 1, () => butte(50, 82, 44, 46, 2)
      + p('M43.5 84V66h13v18Z', 'encre') + p('M45.5 84V72l4.5-4l4.5 4v12Z', 'feuillu-clair', 0, 0.22)
      + p('M38.5 85V64h5.6v21Z', 'roche-clair', W) + p('M55.9 85V64h5.6v21Z', 'roche-sombre', W) + p('M35.5 65l2.4-6.6h24.2l2.4 6.6Z', 'roche-clair', W)
      + menhir(18, 86, 15, 0.8, W) + menhir(83, 88, 11, 0.7, W)),
  },
  {
    id: 'lieu/cercle',
    nature: 'symbole',
    label: 'Cercle de pierres',
    variantes: variantes(413, 1, (r) => {
      const pierres = Array.from({ length: 9 }, (_, i): [number, number, number] => {
        const a = ((i + 0.5) / 9) * 2 * Math.PI;
        return [50 + Math.cos(a) * 35, 64 + Math.sin(a) * 17, 22 + r() * 12];
      }).sort((a, b) => a[1] - b[1]);
      const pose = ([x, y, h]: [number, number, number]) => menhir(x, y, h, 1.15, W);
      return `<ellipse cx="50" cy="66" rx="45" ry="24" fill="var(--carte-herbe-clair)" opacity="0.55"/>`
        + pierres.filter(([, y]) => y < 64).map(pose).join('')
        + ombre(53, 67, 13, 4.5) + bloc(iso(50, 64, 2), -3.4, -2, 3.4, 2, 0, 2.2, PIERRE, W)
        + pierres.filter(([, y]) => y >= 64).map(pose).join('');
    }),
  },
  {
    id: 'lieu/mine',
    nature: 'symbole',
    label: 'Mine',
    variantes: variantes(416, 1, () => {
      const P = iso(66, 70, 2.5), pied = (u: number, v: number, w: number, z: number) => `M${P(u, v)}L${P(w, v * 0.35, z)}`;
      const charpente = `${pied(-5, -3, -1.6, 13)}${pied(5, -3, 1.6, 13)}${pied(-5, 3, -1.6, 13)}${pied(5, 3, 1.6, 13)}`
        + `M${P(-3.9, 2.3, 4.4)}L${P(3.9, 2.3, 4.4)}M${P(-2.8, 1.7, 8.8)}L${P(2.8, 1.7, 8.8)}M${P(-2.2, 1, 13)}L${P(2.2, 1, 13)}`;
      const roue = `<circle cx="66" cy="33" r="7.4" fill="var(--carte-bois-sombre)" ${cerne(W)}/><circle cx="66" cy="33" r="4.2" fill="var(--carte-bois-clair)" ${cerne(W * 0.7)}/>`
        + ligne('M66 25.6v14.8M58.6 33h14.8', 'encre', W * 0.8);
      return butte(37, 84, 54, 50, W) + rocher(60, 84, 0.34, W)
        + p('M22 83V60h22v23Z', 'encre') + p(poly('17 84', '17 58', '22 58', '22 84'), 'bois-clair', W) + p(poly('44 84', '44 58', '49 58', '49 84'), 'bois-sombre', W)
        + p(poly('14 58', '14 52', '52 52', '52 58'), 'bois-clair', W)
        + ombreAuSol(P, -5, -3, 5, 3, 2.5) + ligne(charpente, 'encre', 4.6) + ligne(charpente, 'bois-clair', 2.4) + roue
        + p('M22 95q8 -13 18 -12q9 2 13 12q-16 5 -31 0Z', 'ardoise-sombre', W) + p('M31 90l4 -3l4 3l-4 3ZM41 92l3 -3l4 3l-3 2Z', 'ardoise-clair');
    }),
  },
  {
    id: 'lieu/pavillon-de-chasse',
    nature: 'symbole',
    label: 'Pavillon de chasse',
    variantes: variantes(417, 1, () => {
      const P = iso(48, 68, 2.7);
      const bois = 'M50 47v-5M50 45q-9 -1 -10 -11M43 41l-6 0M41 38l2 -6M50 45q9 -1 10 -11M57 41l6 0M59 38l-2 -6';
      return sapin(16, 72, 46, 0.3, W) + sapin(86, 66, 50, 0.3, W)
        + maison(P, -7, -4.6, 5.4, 3, 6, 6.4, 'u', W, BOIS, ARDOISE)
        + bloc(P, 2.6, -2.8, 4.2, -1.2, 10, 14.6, PIERRE, W)
        + baieGauche(P, 3, -1.8, 0.4, 0, 4.4) + baieGauche(P, 3, -5.8, -4.4, 2.2, 4.4) + baieGauche(P, 3, 2.8, 4.2, 2.2, 4.4)
        + `<g transform="translate(-6 17)">${ligne(bois, 'encre', 4)}${ligne(bois, 'mur-clair', 2)}</g>`
        + sapin(12, 94, 32, 0.32, W);
    }),
  },
  {
    id: 'lieu/contree',
    nature: 'symbole',
    label: 'Contrée',
    variantes: variantes(415, 1, (r) => butte(70, 86, 24, 22, W) + feuillu(20, 88, 26, W, r)
      + butte(46, 84, 34, 36, W) + fanion(46, 46, 22) + feuillu(80, 94, 20, W, r)),
  },
];
