/** Les formes que les motifs de carte composent, au cadre `CADRE_DES_MOTIFS` : un tirage de variantes, un cerne
 *  d'encre, et les pièces que plusieurs familles partagent (le pic, la maison, le clocher, la tourelle). */
import { alea, n } from '../paysages/formes';

/** `nombre` variantes du `dessin`, la i-ème tirée de la graine `graine + i`. */
export const variantes = (graine: number, nombre: number, dessin: (r: () => number) => string): string[] =>
  Array.from({ length: nombre }, (_, i) => dessin(alea(graine + i)));

/** La silhouette `d` à l'aplat du jeton `--carte-<teinte>`, cernée d'encre d'un trait `trait` : le trait posé sous l'aplat
 *  ne laisse paraître que le contour extérieur. */
export const cerne = (d: string, teinte: string, trait: number) =>
  `<path d="${d}" fill="var(--carte-encre)" stroke="var(--carte-encre)" stroke-width="${n(trait * 2)}" stroke-linejoin="round"/><path d="${d}" fill="var(--carte-${teinte})"/>`;

/** Un pic, son pied centré en `(x, y)`, à l'échelle `s`, sa hauteur, sa largeur et son sommet tirés par `r` ; la neige
 *  sur les plus hauts. */
export function montagne(x: number, y: number, s: number, r: () => number): string {
  const h = (17 + r() * 9) * s, w = (13 + r() * 5) * s, sx = x + (r() - 0.5) * 4 * s;
  const hachures = Array.from({ length: 5 }, (_, i) => {
    const t = (i + 1) / 6;
    return `M${n(sx + (x + w - sx) * t * 0.9)} ${n(y - h + h * t * 0.9)}l${n(-2.5 * s)} ${n(5 * s)}`;
  }).join('');
  const neige = h > 22 * s
    ? `<path d="M${n(sx)} ${n(y - h)}L${n(sx - w * 0.26)} ${n(y - h * 0.72)}L${n(sx - w * 0.08)} ${n(y - h * 0.78)}L${n(sx + w * 0.05)} ${n(y - h * 0.7)}L${n(sx + w * 0.24)} ${n(y - h * 0.75)}Z" fill="var(--carte-neige)"/>`
    : '';
  return `<path d="M${n(x - w)} ${n(y)}L${n(sx)} ${n(y - h)}L${n(x + w)} ${n(y)}Z" fill="var(--carte-roche)"/>`
    + `<path d="M${n(sx)} ${n(y - h)}L${n(x + w)} ${n(y)}L${n(sx + w * 0.15)} ${n(y)}L${n(sx + w * 0.05)} ${n(y - h * 0.5)}Z" fill="var(--carte-roche-ombre)"/>${neige}`
    + `<path d="${hachures}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.5 * s)}" opacity="0.7"/>`
    + `<path d="M${n(x - w)} ${n(y)}L${n(sx)} ${n(y - h)}L${n(x + w)} ${n(y)}" fill="none" stroke="var(--carte-encre)" stroke-width="${n(0.8 * s)}" stroke-linejoin="round"/>`;
}

/** Le trait d'un bâti à l'échelle `s`. */
export const bati = (s: number) => `stroke="var(--carte-encre)" stroke-width="${n(0.4 * s)}" stroke-linejoin="round"`;

/** Une maison, son pied centré en `(x, y)`, à l'échelle `s`. */
export function maison(x: number, y: number, s: number): string {
  const w = 4.2 * s, h = 3.4 * s;
  return `<rect x="${n(x - w / 2)}" y="${n(y - h)}" width="${n(w)}" height="${n(h)}" fill="var(--carte-mur)" ${bati(s)}/>`
    + `<path d="M${n(x - w / 2 - 0.15 * s)} ${n(y - h)}L${n(x)} ${n(y - h - 3 * s)}L${n(x + w / 2 + 0.15 * s)} ${n(y - h)}Z" fill="var(--carte-toit)" ${bati(s)}/>`;
}

/** Un clocher, son pied centré en `(x, y)`, à l'échelle `s`. */
export function clocher(x: number, y: number, s: number): string {
  return `<rect x="${n(x - 1.8 * s)}" y="${n(y - 7 * s)}" width="${n(3.6 * s)}" height="${n(7 * s)}" fill="var(--carte-mur)" ${bati(s)}/>`
    + `<path d="M${n(x - 2.4 * s)} ${n(y - 7 * s)}L${n(x)} ${n(y - 13 * s)}L${n(x + 2.4 * s)} ${n(y - 7 * s)}Z" fill="var(--carte-roche-ombre)" ${bati(s)}/>`;
}

/** Une tourelle haute de `haut`, son pied centré en `(x, y)`, à l'échelle `s`. */
export function tourelle(x: number, y: number, s: number, haut: number): string {
  return `<rect x="${n(x - 2 * s)}" y="${n(y - haut * s)}" width="${n(4 * s)}" height="${n(haut * s)}" fill="var(--carte-mur)" ${bati(s)}/>`
    + `<path d="M${n(x - 2.6 * s)} ${n(y - haut * s)}L${n(x)} ${n(y - (haut + 5) * s)}L${n(x + 2.6 * s)} ${n(y - haut * s)}Z" fill="var(--carte-toit)" ${bati(s)}/>`;
}
