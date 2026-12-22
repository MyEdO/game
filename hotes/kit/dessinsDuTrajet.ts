/**
 * Les dessins de la route au kit (MyEdO/game#7160, #4411) : la carte du trajet à l'encre sur son parchemin, les vignettes
 * des arrêts, et les semis (sapins, monts, vagues) que les décors partagent. SVG en chaînes.
 */
import { esc } from './kit';

/** Un tirage reproductible de graine `graine`, dans [0, 1[ ; chaque dessin de la route en tient ses places. */
const tirage = (graine: number) => () => ((graine = (graine * 1664525 + 1013904223) >>> 0) / 4294967296);

/** Une lisière de sapins de `x0` à `x1`, leur pied à `y`, hauts de `h` au plus, un tous les `pas` environ. */
const sapins = (x0: number, x1: number, y: number, h: number, encre: string, graine = 1, pas = 26): string => {
  const r = tirage(graine);
  let s = '';
  for (let x = x0; x < x1; x += pas * (0.6 + r() * 0.8)) {
    const hh = h * (0.55 + r() * 0.6), w = hh * 0.36;
    s += `<path d="M${x} ${y - hh}l${w * .45} ${hh * .3}h-${w * .2}l${w * .5} ${hh * .3}h-${w * .25}l${w * .55} ${hh * .4}h-${w * 2.1}l${w * .55}-${hh * .4}h-${w * .25}l${w * .5}-${hh * .3}h-${w * .2}z"/>`;
  }
  return `<g fill="${encre}">${s}</g>`;
};
/** Une ligne de monts sur la largeur `l`, leur pied à `y`, hauts de `ampleur` au plus, pleine jusqu'au `bas`. */
const monts = (y: number, ampleur: number, encre: string, graine = 1, pas = 90, l = 1707, bas = 780): string => {
  const r = tirage(graine);
  let d = `M0 ${y}`;
  for (let x = 0; x <= l + pas; x += pas * (0.5 + r())) d += `L${x} ${y - ampleur * (0.25 + r() * 0.75)}L${x + pas * .3} ${y - ampleur * (0.1 + r() * 0.4)}`;
  return `<path d="${d}L${l} ${bas}L0 ${bas}z" fill="${encre}"/>`;
};
/** `n` vagues entre `y0` et `y1` sur la largeur `l`, plus larges vers le bas. */
const vagues = (y0: number, y1: number, encre: string, n = 60, graine = 9, l = 1707): string => {
  const r = tirage(graine);
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = r() * l, y = y0 + r() * (y1 - y0), w = 14 + (y - y0) / (y1 - y0) * 40 + r() * 20;
    s += `<path d="M${x} ${y}q${w / 4} -${w / 9} ${w / 2} 0t${w / 2} 0"/>`;
  }
  return `<g fill="none" stroke="${encre}" stroke-width="1.2" opacity=".5">${s}</g>`;
};
/** Les semis que les décors peints à la même encre reprennent. */
export const SEMIS = { rng: tirage, sapins, monts, vagues };

/** Des arbres à l'encre, `n` par zone. */
const arbres = (zones: readonly (readonly [number, number, number, number, number])[], graine: number): string => {
  const r = tirage(graine);
  let s = '';
  for (const [x0, y0, x1, y1, n] of zones) for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    s += `<path d="M${x} ${y}l4 9h-8zM${x} ${y + 9}v3"/>`;
  }
  return `<g fill="none" stroke="#6a4f33" stroke-width="1" opacity=".75">${s}</g>`;
};
/** Des buttes à l'encre, chacune à son point, large de `l`. */
const buttes = (points: readonly (readonly [number, number, number])[]): string =>
  `<g fill="none" stroke="#6a4f33" stroke-width="1.1" opacity=".8">${points.map(([x, y, l]) => `<path d="M${x - l / 2} ${y}q${l / 2} -${l * .7} ${l} 0M${x - l * .2} ${y - l * .22}l${l * .12} ${l * .1}"/>`).join('')}</g>`;
/** La rose des vents de la carte, son nord. */
const rose = (x: number, y: number, r: number): string =>
  `<g transform="translate(${x} ${y})" fill="none" stroke="#5a4028" stroke-width="1"><circle r="${r * .7}"/><circle r="${r * .45}"/><path d="M0 -${r}L${r * .16} 0 0 ${r} -${r * .16} 0zM-${r} 0L0 -${r * .16} ${r} 0 0 ${r * .16}z" fill="rgba(90,64,40,.25)"/><text y="-${r + 4}" text-anchor="middle" font-family="Fell SC" font-size="10" fill="#5a4028" stroke="none">N</text></g>`;

/** L'eau d'un trajet : le fleuve qu'il longe ou traverse, celui qu'il descend, la mer. */
export type EauDuTrajet = 'fleuve' | 'fleuve-voie' | 'mer';
/** Un trajet dessiné : ses deux bouts, la part faite (de 0 à 1), son eau. */
export interface TrajetDessine { de: string; vers: string; part: number; eau: EauDuTrajet }

/** Au-delà de ces lettres, le nom de l'arrivée se cale au bord de la carte. */
const LONG = 13;
const BOUTS = { depart: [70, 168], detour: [170, 150], arrivee: [286, 58] } as const;
/** Le point du trajet à la part `u`. */
const auPoint = (u: number): [number, number] => {
  const { depart: a, detour: c, arrivee: b } = BOUTS;
  return [(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]];
};
/** Le tracé du trajet de la part `u` à la part `v`. */
const trace = (u: number, v: number): string => Array.from({ length: 21 }, (_, k) => auPoint(u + (v - u) * k / 20).join(',')).join('L');

const TERRE = `${arbres([[10, 16, 190, 100, 20], [190, 130, 330, 205, 16], [10, 186, 110, 210, 4]], 4)}${buttes([[36, 56, 26], [66, 44, 30]])}`;
const RIVES = `<path d="M0 0H130C150 40 120 70 90 90S40 150 0 160z" fill="rgba(90,60,30,.16)" stroke="#3a2a18" stroke-width="1.2"/><path d="M342 0H250C240 30 262 44 280 70S310 110 342 120z" fill="rgba(90,60,30,.16)" stroke="#3a2a18" stroke-width="1.2"/>${vagues(20, 200, '#5f7a80', 26, 6, 341.4)}`;
const LIT = '<path d="M0 92C80 76 190 106 250 82S320 46 342 26" fill="none" stroke="#5f7a80" stroke-width="10" opacity=".9"/><path d="M0 92C80 76 190 106 250 82S320 46 342 26" fill="none" stroke="#a9bdbd" stroke-width="7"/>';

/** La carte du trajet : d'où, vers où, la route faite d'un trait plein, celle qui reste en tirets, le groupe entre elles. */
export function dessinDuTrajet({ de, vers, part, eau }: TrajetDessine): string {
  const fait = trace(0, part), reste = trace(part, 1), [ix, iy] = auPoint(part), { depart: a, arrivee: b } = BOUTS;
  const voie = eau === 'fleuve-voie' ? `<path d="M${fait}" fill="none" stroke="#5f7a80" stroke-width="11" opacity=".9"/><path d="M${reste}" fill="none" stroke="#5f7a80" stroke-width="11" opacity=".9"/><path d="M${fait}L${reste}" fill="none" stroke="#a9bdbd" stroke-width="8"/>` : eau === 'fleuve' ? LIT : '';
  return `<svg viewBox="0 0 342 214" preserveAspectRatio="none" role="img" aria-label="${esc(de)} – ${esc(vers)}">${eau === 'mer' ? RIVES : TERRE}${voie}
    <path d="M${reste}" fill="none" stroke="#3a2a18" stroke-width="1.6" stroke-dasharray="6 4" opacity=".8"/><path d="M${fait}" fill="none" stroke="#8a2416" stroke-width="3" stroke-linecap="round"/>
    <circle cx="${a[0]}" cy="${a[1]}" r="4.500" fill="#e6d5ad" stroke="#3a2a18" stroke-width="1.6"/><g transform="translate(${b[0]} ${b[1]})" fill="#3a2a18"><path d="M-11 4v-8h4v-4h3v4h3v-8h5v8h3v-4h4v12z"/></g>
    <circle cx="${ix}" cy="${iy}" r="7" fill="#9c2a1a" stroke="#5a130b" stroke-width="2"/>
    <g font-family="Fell SC" letter-spacing="1" fill="#2a1d12" stroke="#c9b083" stroke-width="3" stroke-linejoin="round" paint-order="stroke"><text x="${a[0] + 12}" y="${a[1] + 16}" font-size="12">${esc(de)}</text><text ${vers.length > LONG ? `x="336" y="${b[1] - 14}" text-anchor="end"` : `x="${b[0]}" y="${b[1] - 14}" text-anchor="middle"`} font-size="12.500">${esc(vers)}</text></g>
    ${rose(310, 184, 17)}</svg>`;
}

/** Les vignettes des arrêts, à l'encre deux tons sur 250 × 250 : le pont effondré, le barrage de débris, le port, la paie,
 *  la chaudière. */
export const VIGNETTES = {
  pont: `<rect width="250" height="250" fill="#d8c493"/><g opacity=".35">${monts(150, 70, '#5c4326', 3, 40, 250, 250)}</g>
  ${sapins(0, 250, 168, 60, '#2a1d12', 6, 16)}<rect y="165" width="250" height="85" fill="#2a1d12"/>
  <path d="M60 250V186c26-26 60-26 86 0v10h-12c-18-16-44-16-62 0v54z" fill="#d8c493"/><path d="M186 180l26 8 4 62h-30z" fill="#d8c493"/><path d="M148 186l30-12 4 7-28 14zM150 214l22 3-4 9-20-3z" fill="#d8c493"/>
  <path d="M40 232c60-10 130-10 190 0M60 242c50-8 100-8 150 0" stroke="#8c7446" stroke-width="2" fill="none"/>
  <circle cx="196" cy="54" r="20" fill="#9c2a1a" opacity=".85"/>`,
  barrage: `<rect width="250" height="250" fill="#d8c493"/>${sapins(0, 250, 96, 46, '#8c7446', 6, 14)}<rect y="94" width="250" height="156" fill="#b9a26c"/>
    <g fill="none" stroke="#8c7446" stroke-width="2"><path d="M10 120q30 -8 60 0t60 0M120 230q30 -8 60 0t60 0M20 208q24 -6 48 0"/></g>
    <g fill="#2a1d12"><path d="M20 176l96-40 12 12-88 44zM80 196l150-30 6 14-146 34zM150 150l60-46 12 10-52 50zM36 214h190l14 16H26z"/><path d="M110 138l-16-44 8-3 18 44zM196 160l22-50 9 4-20 50z"/></g>
    <circle cx="52" cy="46" r="20" fill="#9c2a1a" opacity=".85"/>`,
  port: `<rect width="250" height="250" fill="#d8c493"/><rect y="170" width="250" height="80" fill="#b9a26c"/><g fill="#2a1d12"><path d="M0 150h120v22H0zM18 172h10v60H18zM60 172h10v60H60zM100 172h10v60h-10z"/><path d="M20 150V96h34v54zM62 150v-76l22-22 22 22v76z"/><path d="M150 176h86l-12 26h-62z"/><path d="M190 60h5v116h-5z"/><path d="M160 84c22 6 44 6 66 0 3 26 2 50-2 70-20 6-42 6-62 0-4-20-5-44-2-70z"/></g><g fill="none" stroke="#8c7446" stroke-width="2"><path d="M124 214q16-7 32 0t32 0 32 0M130 232q14-6 28 0t28 0"/></g><circle cx="204" cy="34" r="16" fill="#9c2a1a" opacity=".85"/>`,
  paie: `<rect width="250" height="250" fill="#d8c493"/><rect y="176" width="250" height="74" fill="#b9a26c"/><g fill="#2a1d12"><path d="M30 176h190v14H30zM48 190h12v52H48zM190 190h12v52h-12z"/><path d="M74 176v-30h42v30zM82 146c0-10 6-16 13-16s13 6 13 16z"/><circle cx="150" cy="166" r="10"/><circle cx="172" cy="168" r="8"/><circle cx="160" cy="152" r="8"/><path d="M196 176l6-64h8l6 64z"/></g><path d="M203 104c-8-10 4-14 0-26 10 8 12 18 6 26z" fill="#9c2a1a" opacity=".85"/>`,
  chaudiere: `<rect width="250" height="250" fill="#d8c493"/><rect y="190" width="250" height="60" fill="#b9a26c"/><g fill="#2a1d12"><path d="M50 190v-80c0-22 16-36 40-36h30c24 0 40 14 40 36v80z"/><path d="M150 96h46v14h-46zM186 96h12v94h-12z"/><path d="M92 74V42h26v32z"/></g><circle cx="105" cy="136" r="22" fill="#d8c493"/><path d="M105 136l12-12" stroke="#2a1d12" stroke-width="4"/><g fill="none" stroke="#8c7446" stroke-width="3" stroke-linecap="round"><path d="M160 120c20-10 30 6 50-6M162 140c22-8 34 8 58-4M160 160c18-6 30 8 46 0"/></g>`,
} as const;
