/** Les matières et les gestes dont se peignent les objets de l'écran (`objetsPeints`, `outilsPeints`), au carré de -32 à 32, le centre à l'origine. MyEdO/game#7801 */
import { melange } from '../kit/peinture';
import { assombrir, ENCRE, rond, trait } from './trace';

export const FER = { clair: '#dfe4ea', moyen: '#9aa3b0', sombre: '#5c6470' }, OR = { clair: '#ffe08a', moyen: '#e0ac3f', sombre: '#97661f' };
export const CUIR = { clair: '#b57d48', moyen: '#7f4f2a', sombre: '#4c2d17' }, BOIS = { clair: '#b98b56', moyen: '#8a5d34', sombre: '#553618' };
export const OS = { clair: '#f6efd8', moyen: '#dccfa9', sombre: '#a18f66' }, SANG = { clair: '#f0705a', moyen: '#c2362b', sombre: '#7c1b18' };
export const LIN = { clair: '#fbf5e4', moyen: '#e3d7b8', sombre: '#ad9d78' }, EAU = { clair: '#c6ecff', moyen: '#57a9d8', sombre: '#2b648c' }, PEAU = { clair: '#f0c39c', moyen: '#d39b70', sombre: '#94603f' };
export type Matiere = Readonly<Record<'clair' | 'moyen' | 'sombre', string>>;
/** Une lueur de magie à la couleur `c`. */
export const lueur = (c: string): Matiere => ({ clair: melange(c, '#ffffff', 0.62), moyen: c, sombre: assombrir(c, 0.5) });

/** Un aplat cerné d'encre. */
export const a = (d: string, fill: string, e = 2.4) => `<path d="${d}" fill="${fill}" stroke="${ENCRE}" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** Un aplat nu, posé dans une forme cernée. */
export const nu = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
/** Un trait cerné d'encre. */
export const c = (d: string, couleur: string, e: number) => trait(d, ENCRE, e + 4) + trait(d, couleur, e);
export const r = (x: number, y: number, rayon: number, fill: string, e = 2.4) => rond(x, y, rayon, fill, `stroke="${ENCRE}" stroke-width="${e}"`);
export const en = (dessin: string, x: number, y: number, angle = 0, k = 1, ky = k) => `<g transform="translate(${x},${y}) rotate(${angle}) scale(${k},${ky})">${dessin}</g>`;
export const tourne = (n: number, dessin: string, depart = 0) => Array.from({ length: n }, (_, i) => en(dessin, 0, 0, depart + (360 * i) / n)).join('');
