/** Les traits dont se dessinent les figurines et leurs armes : l'encre, l'aplat cerné, le trait et le rond. */
import { melange } from '../kit/peinture';

export const ENCRE = '#15100c', BRONZE = '#c9a14a';
/** Le contour d'encre d'un aplat. */
export const C = `stroke="${ENCRE}" stroke-width=".8" stroke-linejoin="round"`;
export const p = (d: string, fill: string, extra = C) => `<path d="${d}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
export const trait = (d: string, couleur: string, epaisseur: number, extra = '') => `<path d="${d}" stroke="${couleur}" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round" fill="none"${extra ? ` ${extra}` : ''}/>`;
export const rond = (x: number, y: number, r: number, fill: string, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;
export const assombrir = (h: string, k = 0.65) => melange(h, '#000000', 1 - k);
/** Un trait cerné : d'encre dessous, de `couleur` dessus (os, hampes, cordes). */
export const cerne = (d: string, couleur: string, e: number, plus = '') => trait(d, ENCRE, e + 1.5, plus) + trait(d, couleur, e, plus);
/** Un nombre de tracé, au millième. */
export const n = (v: number) => +v.toFixed(3);
