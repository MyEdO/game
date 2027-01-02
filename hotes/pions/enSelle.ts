/** LE CAVALIER EN SELLE : ses jambes pliées sur les flancs de sa monture, son étoffe étalée sur elle. MyEdO/game#6425 */
import type { Point } from '../kit/animation/trace';
import { aplati, attributs, boite, pointsDe } from './aplat';
import { melange } from '../kit/peinture';
import { assombrir, ENCRE, n, trait } from './trace';

/** Ce que la selle d'une monture règle de son cavalier, au repère du pied et à son échelle : la hauteur de l'assise, ce que ses genoux
 *  s'écartent, et la longueur de sa jambe, celle d'un homme au plus, qui compte une unité de la monture. */
export interface Assise { selle: number; ecart: number; jambe: number }

/** L'os d'une jambe en selle, de la hanche au genou, à la cheville puis à la semelle : sa part de l'écart des genoux, et de combien il descend sous l'assise. */
const OS: readonly Point[] = [[0.3, -0.6], [1, 11.3], [1.01, 36.4], [1.01, 43.2]];
/** Où ces points tombent sur une jambe debout, de la hanche au sol. */
const JOINTURES = [0, 0.48, 0.86, 1];
/** La hauteur de l'étrier où se pose le pied, et la hampe d'une lance. */
export const etrier = ({ selle, jambe }: Assise) => selle - OS[3]![1] * jambe;

/** Ce que perd de sa longueur un pied tourné vers l'avant, dans l'étrier. */
const PIED_DE_FACE = 0.28;
const doux = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const FER = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
/** Un trait de `d`, de la largeur `l` et de la teinte `teinte`, cerné. */
const cerneDe = (d: string, l: number, teinte: string) => `<path d="${d}" stroke="${ENCRE}" stroke-width="${n(l + 1.3)}" ${FER}/><path d="${d}" stroke="${teinte}" stroke-width="${n(l)}" ${FER}/>`;
const CUIR = 'var(--cuir, #5a3c22)', METAL = '#868a93';
/** La housse d'une monture, à la livrée de son cavalier vêtu d'`etoffe` sans se confondre avec elle : plus sombre sous une étoffe de couleur, rouge sous une terne ou une sombre. */
export const housse = (etoffe: string) => {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(etoffe.slice(i, i + 2), 16));
  return Math.max(r!, v!, b!) < 100 || Math.max(r!, v!, b!) - Math.min(r!, v!, b!) < 60 ? melange(etoffe, '#942d28', 0.88) : assombrir(etoffe, 0.72);
};
/** L'écart des genoux sur une monture dont l'étrier est à sa taille. */
const GENOUX = 20;
/** L'étrivière et l'étrier, sous la jambe et le pied qui s'y pose : à la cheville (`x`, `y`), sous la semelle à la hauteur `sol`, à la demi-largeur `demi` du pied, à la taille `k`. */
const etrierAuPied = (x: number, y: number, sol: number, demi: number, k: number) => {
  const l = demi + 1.5 * k, [haut, bas] = [y - 1.5 * k, sol + 0.5 * k];
  return cerneDe(`M${n(x)},${n(y - 16 * k)}V${n(haut)}`, 1.6 * k, CUIR)
    + cerneDe(`M${n(x - l)},${n(bas)}C${n(x - l)},${n(haut + 2 * k)} ${n(x - 2 * k)},${n(haut)} ${n(x)},${n(haut)}C${n(x + 2 * k)},${n(haut)} ${n(x + l)},${n(haut + 2 * k)} ${n(x + l)},${n(bas)}Z`, 1.2 * k, METAL);
};

/** La rêne du côté `cote`, du mors `mors` à ce qui la tient (`au`), à la taille `k` de la monture : tendue à la main, son bout qui en retombe du côté proche, ou `lachee` sur l'encolure, en boucle. */
export function rene([mx, my]: Point, [x, y]: Point, cote: -1 | 1, k: number, lachee: boolean): string {
  const [a, b] = lachee ? [[3 * cote, 11 * k], [6 * cote, 17 * k]] as const : [[8 * cote, (y - my) * 0.3], [9 * cote, (y - my) * -0.28]] as const;
  const d = `M${n(mx)},${n(my)}C${n(mx + a[0] * k)},${n(my + a[1])} ${n(x + b[0] * k)},${n(y + b[1])} ${n(x)},${n(y)}`;
  return (lachee || cote > 0 ? '' : cerneDe(`M${n(x)},${n(y)}q${n(-3.4 * k)},${n(3 * k)} ${n(-2.2 * k)},${n(8 * k)}`, 1.1 * k, CUIR)) + cerneDe(d, 1.1 * k, CUIR);
}

/** Le bord de chaque cadre qui coupe une jambe au-dessus du pied. */
const COUPES: Readonly<Record<string, number>> = { 'url(#f-sans-pieds)': -4.4, 'url(#f-sans-jambe-gauche)': -15 };
/** Le dessin à plat `plat`, ses points passés par `f`, ceux que cache un cadre (`COUPES`) ramenés à son bord (`coupe`). */
function deplie(plat: string, f: (x: number, y: number, coupe: boolean) => Point): string {
  const bords = [Infinity];
  return plat.replace(/<(\/?)g\b[^>]*>| d="([^"]*)"/g, (tout, ferme: string | undefined, d: string | undefined) => {
    if (d !== undefined) return ` d="${d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x: string, y: string) => { const bord = bords[bords.length - 1]!; return f(+x, Math.min(+y, bord), +y > bord).map(n).join(','); })}"`;
    if (ferme) bords.pop(); else bords.push(Math.min(bords[bords.length - 1]!, COUPES[attributs(tout)['clip-path'] ?? ''] ?? Infinity));
    return ferme ? tout : tout.replace(/ clip-path="[^"]*"/, '');
  });
}

/** La jambe debout `dessin` du côté `cote`, sa hanche à la hauteur `hanche`, pliée sur la monture `assise`, à la largeur `carrure`. */
export function jambeEnSelle(dessin: string, cote: -1 | 1, hanche: number, { selle, ecart, jambe }: Assise, carrure: number): string {
  const plat = aplati(dessin, 3), points = [...plat.matchAll(/ d="([^"]*)"/g)].flatMap(([, d]) => pointsDe(d!));
  const milieu = (haut: number, bas: number) => { const { g, d } = boite(points.filter(([, y]) => y >= hanche * haut && y <= hanche * bas)); return (g + d) / 2; };
  const cuisse = milieu(1, 0.7), cheville = milieu(0.3, 0.18);
  const axe = (y: number) => cheville + (cuisse - cheville) * Math.min(1, Math.max(0, (y / hanche - 0.2) / 0.62));
  const os = OS.map(([part, descente]): Point => [cote * part * ecart, descente * jambe - selle]);
  const surLOs = (t: number): Point => { let i = 0; while (i < 2 && t > JOINTURES[i + 1]!) i++; const u = (t - JOINTURES[i]!) / (JOINTURES[i + 1]! - JOINTURES[i]!), [a, b] = [os[i]!, os[i + 1]!]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const arrondi = (t: number): Point => { const [a, b, c] = [surLOs(Math.max(-0.2, t - 0.07)), surLOs(t), surLOs(Math.min(1.2, t + 0.07))]; return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; };
  /** La direction de l'os en `t` ; le pied, sous la cheville, pend droit. */
  const vers = (t: number): Point => {
    const [a, b] = [arrondi(t - 0.05), arrondi(t + 0.05)], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, pend = Math.min(1, Math.max(0, (t - 0.8) / 0.1));
    const [x, y] = [((b[0] - a[0]) / long) * (1 - pend), ((b[1] - a[1]) / long) * (1 - pend) + pend], l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  const pied = carrure * (1 - PIED_DE_FACE) * Math.max(...points.filter(([, y]) => y > hanche * 0.1).map(([x]) => Math.abs(x - cheville)));
  return etrierAuPied(cote * OS[2]![0] * ecart, OS[2]![1] * jambe - selle, OS[3]![1] * jambe - selle, pied, ecart / GENOUX) + deplie(plat, (x, y, coupe) => { const t = 1 - y / hanche, [px, py] = arrondi(t), [dx, dy] = vers(t), o = (x - axe(y)) * carrure * (coupe ? 0.3 : 1 - PIED_DE_FACE * doux((t - 0.84) / 0.12)); return [px + o * dy, py - o * dx]; });
}

/** Ce qu'une basque ou une cape garde de sa longueur sous la hanche d'un cavalier. */
export const PAN_EN_SELLE = 0.52;
/** Une robe, étalée en selle : la part de sa longueur sur l'encolure et sur les jambes, combien de fois sa ceinture s'élargit à la hanche, de combien elle se resserre sous les genoux, et ce que l'ourlet garde de leur largeur. */
const ROBE = { encolure: 0.34, jambes: 0.95, hanche: 1.3, creux: 0.12, ourlet: 1.04 };
/** Les plis d'une robe étalée. */
const PLIS: readonly (readonly [part: number, de: number, a: number])[] = [[-0.82, 0.12, 0.62], [-0.62, 0.3, 0.9], [0.6, 0.16, 0.74], [0.84, 0.4, 0.94]];
/** De combien une étoffe déborde au plus de l'écart des genoux. */
const DEBORD = 9;
/** L'étoffe `dessin` qui tombe de la hanche `hanche`, ouverte sur l'encolure de la monture `assise` et tombant sur chaque jambe, à la largeur `carrure`. */
export function etoffeEnSelle(dessin: string, hanche: number, { ecart }: Assise, carrure: number): string {
  const plat = aplati(dessin, 3), points = [...plat.matchAll(/ d="([^"]*)"/g)].flatMap(([, d]) => pointsDe(d!)), { g, d, h, haut } = boite(points), demi = (d - g) / 2 || 1;
  const plein = (ecart + DEBORD) / carrure, ceinture = Math.min(demi, Math.max(...points.filter(([, y]) => y < h + 0.2 * haut).map(([x]) => Math.abs(x))));
  /** Un pagne ne couvre pas les genoux, et ne s'évase pas jusqu'à eux. */
  const taille = Math.min(ROBE.hanche * ceinture, plein), genou = taille + (plein - taille) * doux((0.7 - (h + haut) / hanche) / 0.5);
  const debout = (y: number) => ceinture + (demi - ceinture) * Math.min(1, Math.max(0, (y - h) / (haut || 1)));
  const etale = (x: number, y: number): Point => {
    const t = Math.max(0, 1 - y / hanche), flanc = doux(Math.abs(x) / demi), large = t < 0.36 ? genou - (genou - taille) * (1 - t / 0.36) ** 2 : genou * (1 - ROBE.creux * Math.sin((Math.PI * (t - 0.36)) / 0.64) + (ROBE.ourlet - 1) * doux((t - 0.36) / 0.64));
    return [(x / debout(y)) * large, hanche * (1 - t * (ROBE.encolure + (ROBE.jambes - ROBE.encolure) * flanc))];
  };
  const pan = 1 - (h + haut) / hanche;
  /** Les plis qui tombent de la hanche d'une robe longue, chacun à sa part de sa largeur et de `de` à `a` parts de sa longueur. */
  const plis = pan < 0.5 ? '' : PLIS.map(([part, de, a]) => trait(`M${[0, 0.25, 0.5, 0.75, 1].map((u) => { const y = hanche * (1 - pan * (de + (a - de) * u)); return etale(part * (0.75 + 0.25 * u) * debout(y), y).map(n).join(','); }).join('L')}`, ENCRE, 0.9, 'opacity=".45"')).join('');
  return deplie(plat, etale) + plis;
}
