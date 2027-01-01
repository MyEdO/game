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

/* ce qui revient d'un objet à l'autre */
export const crane = (m: Matiere, oeil: string) => a('M-18,-5C-19,-29 19,-29 18,-5C18,3 13,6 11,9L10,21H-10L-11,9C-13,6 -18,3 -18,-5Z', m.moyen) + nu('M-15,-7C-15,-20 -4,-23.4 4,-22C-6,-18 -10,-10 -9,1C-13,0 -15,-3 -15,-7Z', m.clair) + nu('M9,-19C18,-12 18,0 10,7L8.6,19.8H4C6,8 12,-4 9,-19Z', m.sombre, 'opacity=".55"')
  + nu('M-13,-5C-12,-10 -4,-9 -2.6,-4C-4,3 -11,3 -13,-5ZM13,-5C12,-10 4,-9 2.6,-4C4,3 11,3 13,-5Z', ENCRE) + rond(-7.4, -3.6, 2.3, oeil) + rond(7.4, -3.6, 2.3, oeil) + nu('M0,2L-3,8H3Z', ENCRE) + trait('M-5,13V21M0,13V21M5,13V21', ENCRE, 1.8);
export const flamme = (m: Matiere) => a('M1,-28C4,-17 18,-11 18,7C18,19 10,26 0,26C-10,26 -18,19 -18,8C-18,0 -13,-5 -11,-12C-7,-10 -6,-7 -6,-4C-1,-10 1,-18 1,-28Z', m.moyen) + nu('M1,-8C4,0 11,3 11,12C11,19 6,23.6 0,23.6C-6,23.6 -11,19 -11,13C-11,8 -8,6 -7,2C-4,4 -4,6 -4,8C-1,4 1,-1 1,-8Z', m.clair) + nu('M0,10C2,14 5,15 5,18.4C5,21.6 3,23 0,23C-3,23 -5,21.4 -5,18.6C-5,15 -1,14 0,10Z', '#ffffff');
export const etoile = (R: number, creux: number, n: number) => `${Array.from({ length: n * 2 }, (_, i) => { const t = (Math.PI * i) / n - Math.PI / 2, k = i % 2 ? creux : R; return `${i ? 'L' : 'M'}${(k * Math.cos(t)).toFixed(1)},${(k * Math.sin(t)).toFixed(1)}`; }).join('')}Z`;
export const eclat = (x: number, y: number, k = 1, m: Matiere = OR) => en(a(etoile(10, 4, 4), m.clair, 1.8), x, y, 0, k);
export const main = (m: Matiere) => a('M-13,25L-14,8L-24,-3C-26,-7 -21,-10 -18,-7L-12,-1L-14,-19C-14,-24 -8,-24.6 -7,-20L-5,-8L-4,-24C-3.4,-29 3,-29 3,-24L3.4,-8L7,-22C8.4,-26.6 14,-25 13,-20L10.6,-5L15,-13C17.6,-17 22.6,-14 20.6,-10L13,8L11,25Z', m.moyen) + nu('M-11.6,23.6L-12.6,8L-21,-2C-22,-6 -20,-6.6 -18.4,-5L-10.6,3L-8,23.6Z', m.clair) + trait('M-5,-7L-4,-1M3.6,-7L3.4,0M10,-4L8,2', m.sombre, 1.8);
