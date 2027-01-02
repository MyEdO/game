/** Les pièces des gravures (`defs/fouille.ts`, `defs/moment.ts`) : des choses cernées d'encre, à trois valeurs, sous une lumière qui les nomme. */
import { n } from './formes';
import { seedStream } from '../../../lib/hash';

export type P = readonly [number, number];
const ENCRE = 'var(--gravure-encre)';

export const trace = (pts: readonly P[], ferme = true): string => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${ferme ? 'Z' : ''}`;
const teinte = (nom: string): string => (nom.startsWith('url(') || nom === 'none' ? nom : `var(--${nom})`);

/** Une forme pleine de la teinte `couleur`, sans trait. */
export const plein = (d: string, couleur: string, opacite = 1): string => `<path d="${d}" fill="${teinte(couleur)}"${opacite < 1 ? ` opacity="${n2(opacite)}"` : ''}/>`;
/** Une forme cernée d'encre. */
export const cerne = (d: string, couleur: string, trait = 4): string => `<path d="${d}" fill="${teinte(couleur)}" stroke="${ENCRE}" stroke-width="${trait}" stroke-linejoin="round"/>`;
/** Un trait nu. */
export const trait = (d: string, couleur: string, largeur: number, opacite = 1): string =>
  `<path d="${d}" fill="none" stroke="${teinte(couleur)}" stroke-width="${largeur}" stroke-linecap="round" stroke-linejoin="round"${opacite < 1 ? ` opacity="${n2(opacite)}"` : ''}/>`;
const n2 = (v: number): string => String(Math.round(v * 100) / 100);

export const rect = (x: number, y: number, l: number, h: number): string => `M${n(x)} ${n(y)}h${n(l)}v${n(h)}h${n(-l)}Z`;
export const rond = (x: number, y: number, rx: number, ry = rx): string => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0Z`;

/** Un dégradé vertical, ou selon `sens` (`x1 y1 x2 y2`), de ses `teintes` et leurs opacités. */
export const degrade = (id: string, arrets: readonly (readonly [number, string, number?])[], sens = '0 0 0 1'): string => {
  const [x1, y1, x2, y2] = sens.split(' ');
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${arretsDe(arrets)}</linearGradient>`;
};
const arretsDe = (arrets: readonly (readonly [number, string, number?])[]): string => arrets.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="var(--${c})"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('');
/** Un halo : son dégradé et son disque centré en `(x, y)`. */
export const halo = (id: string, x: number, y: number, r: number, couleur: string, force: number, ry = r): string =>
  `<radialGradient id="${id}">${arretsDe([[0, couleur, force], [.35, couleur, force * .45], [1, couleur, 0]])}</radialGradient><path d="${rond(x, y, r, ry)}" fill="url(#${id})"/>`;
/** Le flou des brumes et des rais. */
export const flou = (id: string, force: number): string => `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${force}"/></filter>`;

/** L'ombre des bords et du pied, où se pose ce que la page dit. */
const ombreDesBords = (id: string): string => `<radialGradient id="${id}-bords" cx=".5" cy=".4" r=".72"><stop offset=".5" stop-color="${ENCRE}" stop-opacity="0"/><stop offset="1" stop-color="${ENCRE}" stop-opacity=".88"/></radialGradient>
  ${degrade(`${id}-pied`, [[0, 'gravure-encre', 0], [1, 'gravure-encre', .92]])}<path d="${rect(0, 0, 1600, 900)}" fill="url(#${id}-bords)"/><path d="${rect(0, 560, 1600, 340)}" fill="url(#${id}-pied)"/>`;

/** Un mur de pierres à joints, du coin `(x, y)` : ses rangs de `h`, ses pierres claires et sombres tirées à la `graine` ; `trou` : où le mur est ouvert. */
export function mur(x: number, y: number, l: number, haut: number, h: number, graine: number, fond = 'gravure-pierre-ombre', trou: (px: number, py: number) => boolean = () => false): string {
  const r = seedStream(graine);
  let [sombres, claires, moyennes] = ['', '', ''];
  for (let j = 0; j * h < haut; j++) {
    for (let px = x - (j % 2 ? h : 0) - r() * 20; px < x + l;) {
      const w = h * (1.4 + r() * 1.3), [a, b] = [Math.max(x, px) + 2, Math.min(x + l, px + w) - 2];
      const [yy, bas] = [y + j * h + 2, Math.min(y + haut, y + (j + 1) * h) - 2];
      if (b - a > 6 && bas - yy > 4 && !trou((a + b) / 2, (yy + bas) / 2)) {
        const c = Math.min(6, (b - a) / 4), d = `M${n(a + c)} ${n(yy)}L${n(b - c * r())} ${n(yy + r() * 2)}L${n(b)} ${n(yy + c)}L${n(b - r() * 2)} ${n(bas - c)}L${n(b - c)} ${n(bas)}L${n(a + c * r())} ${n(bas - r() * 2)}L${n(a)} ${n(bas - c)}L${n(a + r() * 2)} ${n(yy + c)}Z`;
        const t = r();
        if (t < .2) claires += d; else if (t < .55) moyennes += d; else sombres += d;
      }
      px += w;
    }
  }
  return plein(sombres, fond) + plein(moyennes, fond) + plein(moyennes, 'gravure-pierre', .35) + plein(claires, fond) + plein(claires, 'gravure-pierre', .6);
}

/** Des planches couchées ou debout sur le quadrilatère `(x, y, l, h)`, de `pas` en `pas`. */
export function planches(x: number, y: number, l: number, h: number, pas: number, graine: number, debout = false, fond = 'gravure-bois-ombre'): string {
  const r = seedStream(graine);
  let [claires, fentes] = ['', ''];
  for (let k = 0; k < (debout ? l : h); k += pas) {
    const [a, b] = debout ? [x + k, y] : [x, y + k];
    if (r() < .5) claires += debout ? rect(a, b, Math.min(pas, l - k), h) : rect(a, b, l, Math.min(pas, h - k));
    fentes += debout ? `M${n(a)} ${n(b)}v${n(h)}` : `M${n(a)} ${n(b)}h${n(l)}`;
    for (let i = 0; i < 3; i++) { const t = r(), u = r() * .3 + .1; fentes += debout ? `M${n(a + pas * (.25 + .5 * r()))} ${n(b + t * h)}v${n(u * h * .5)}` : `M${n(a + t * l)} ${n(b + pas * (.25 + .5 * r()))}h${n(u * l * .5)}`; }
  }
  return plein(rect(x, y, l, h), fond) + plein(claires, 'gravure-bois', .5) + trait(fentes, 'gravure-encre', 2.5, .7);
}

/** Une poutre de `(x1, y1)` à `(x2, y2)`, épaisse de `e`, son arête éclairée du côté `lumiere`. */
export function poutre(x1: number, y1: number, x2: number, y2: number, e: number, lumiere: 1 | -1 = -1, bois = 'gravure-bois'): string {
  const d = Math.hypot(x2 - x1, y2 - y1), [ux, uy] = [(x2 - x1) / d, (y2 - y1) / d], [vx, vy] = [-uy * e / 2, ux * e / 2];
  const c = (t: number, s: number): P => [x1 + ux * d * t + vx * s, y1 + uy * d * t + vy * s];
  return cerne(trace([c(0, 1), c(.02, -.2), c(0, -1), c(1, -1), c(.985, .3), c(1, 1)]), bois)
    + plein(trace([c(.01, lumiere), c(.99, lumiere), c(.99, lumiere * .35), c(.01, lumiere * .5)]), 'gravure-bois-clair', .7)
    + trait(`M${n(c(.12, .1)[0])} ${n(c(.12, .1)[1])}L${n(c(.5, .05)[0])} ${n(c(.5, .05)[1])}M${n(c(.6, -.1)[0])} ${n(c(.6, -.1)[1])}L${n(c(.88, 0)[0])} ${n(c(.88, 0)[1])}`, 'gravure-encre', 2, .6);
}

/** Des gravats le long de `x0` à `x1`, posés sur la ligne `base` et hauts de `h` au plus, chaque bloc à deux faces. */
export function gravats(x0: number, x1: number, base: (x: number) => number, h: number, graine: number, clair = 'gravure-pierre', sombre = 'gravure-pierre-ombre', pas = 1): string {
  const r = seedStream(graine);
  let s = '';
  for (let rang = 0; rang < 3; rang++) for (let x = x0 + r() * 30; x < x1; x += h * pas * (.5 + r() * .7)) {
    const t = h * (.35 + r() * .65) * (1 - rang * .16), y = base(x) + rang * h * .28, [a, b, c] = [r(), r(), r()];
    const pts: P[] = [[x - t * .75, y + t * .35], [x - t * (.6 + a * .1), y - t * (.1 + b * .3)], [x - t * .1, y - t * (.45 + c * .35)], [x + t * (.45 + a * .2), y - t * (.2 + b * .2)], [x + t * .75, y + t * .35]];
    const arete: P = [x + t * (c - .5) * .3, y - t * .02];
    s += cerne(trace(pts), sombre, 3) + plein(trace([pts[1], pts[2], pts[3], arete]), clair, .85);
  }
  return s;
}

/** Un cristal de malepierre debout sur `(x, y)`, haut de `h`, penché de `p` ; ses deux faces, son arête. */
export function cristal(x: number, y: number, h: number, p: number): string {
  const l = h * .19, bx = x + h * p;
  const [g, d]: [P, P] = [[bx - l * .8, y - h * .72], [bx + l * .75, y - h * .64]];
  return cerne(trace([[x - l, y], g, [bx, y - h], d, [x + l, y]]), 'malepierre-sombre', 3)
    + plein(trace([[x - l, y], g, [bx, y - h], [x + l * .1, y]]), 'malepierre') + plein(trace([[x - l * .55, y], [bx - l * .5, y - h * .7], [bx - l * .05, y - h * .93], [x - l * .15, y]]), 'malepierre-claire');
}
/** Une grappe de `nombre` cristaux autour de `(x, y)`. */
export function grappe(x: number, y: number, h: number, nombre: number, graine: number): string {
  const r = seedStream(graine);
  return Array.from({ length: nombre }, (_, k) => ({ u: (k / Math.max(1, nombre - 1) - .5) * 2, t: r() }))
    .map(({ u, t }) => ({ d: Math.abs(u), s: cristal(x + u * h * .62, y + (1 - Math.abs(u)) * h * .07, h * (1 - Math.abs(u) * .55) * (.8 + t * .3), u * .32) })).sort((a, b) => b.d - a.d).map((c) => c.s).join('');
}

/** Un tonneau debout, ou `couche`, son pied au milieu en `(x, y)`, haut de `h`. */
export function tonneau(x: number, y: number, h: number, couche = false): string {
  const l = h * .38;
  const s = cerne(`M${n(-l * .8)} 0Q${n(-l * 1.25)} ${n(-h / 2)} ${n(-l * .8)} ${n(-h)}H${n(l * .8)}Q${n(l * 1.25)} ${n(-h / 2)} ${n(l * .8)} 0Z`, 'gravure-bois')
    + plein(`M${n(-l * .8)} 0Q${n(-l * 1.25)} ${n(-h / 2)} ${n(-l * .8)} ${n(-h)}H${n(-l * .1)}Q${n(-l * .35)} ${n(-h / 2)} ${n(-l * .1)} 0Z`, 'gravure-bois-clair', .55)
    + trait(`M${n(-l * .35)} ${n(-h)}Q${n(-l * .6)} ${n(-h / 2)} ${n(-l * .35)} 0M${n(l * .35)} ${n(-h)}Q${n(l * .6)} ${n(-h / 2)} ${n(l * .35)} 0`, 'gravure-encre', 2.5, .7)
    + [.16, .84].map((t) => trait(`M${n(-l * .98)} ${n(-h * t)}Q0 ${n(-h * t + h * .05)} ${n(l * .98)} ${n(-h * t)}`, 'gravure-encre', 11) + trait(`M${n(-l * .98)} ${n(-h * t)}Q0 ${n(-h * t + h * .05)} ${n(l * .98)} ${n(-h * t)}`, 'gravure-fer', 6)).join('')
    + cerne(rond(0, -h, l * .8, l * .2), 'gravure-bois-ombre', 3.5);
  return `<g transform="translate(${n(x)} ${n(y)})${couche ? ` translate(${n(-h / 2)} ${n(-l)}) rotate(90)` : ''}">${s}</g>`;
}

/** Un coffre de `l` de large, son pied au milieu en `(x, y)` ; `plein` : ouvert sur son or, sinon ouvert et vide. */
export function coffre(x: number, y: number, l: number, or: boolean): string {
  const h = l * .42, r = seedStream(3), g = l / 2;
  const pieces = Array.from({ length: 26 }, () => { const u = r() * 2 - 1; return rond(u * g * .82, -h - (1 - u * u) * h * .34 * r(), l * .034, l * .02); });
  return `<g transform="translate(${n(x)} ${n(y)})">
    ${cerne(`M${n(-g)} ${n(-h)}L${n(-g * .92)} ${n(-h * 1.95)}Q0 ${n(-h * 2.35)} ${n(g * .92)} ${n(-h * 1.95)}L${n(g)} ${n(-h)}Z`, 'gravure-bois-ombre')}${trait(`M${n(-g * .5)} ${n(-h * 2.1)}L${n(-g * .55)} ${n(-h)}M${n(g * .5)} ${n(-h * 2.1)}L${n(g * .55)} ${n(-h)}`, 'gravure-laiton', 9)}
    ${plein(`M${n(-g * .94)} ${n(-h)}Q0 ${n(-h * 1.25)} ${n(g * .94)} ${n(-h)}Z`, 'gravure-encre')}
    ${or ? pieces.map((d, i) => cerne(d, i % 3 ? 'gravure-or' : 'gravure-or-clair', 2)).join('') : ''}
    ${cerne(rect(-g, -h, l, h), 'gravure-bois')}${plein(rect(-g + 3, -h + 3, l * .3, h - 6), 'gravure-bois-clair', .45)}${trait(`M${n(-g)} ${n(-h * .52)}H${n(g)}`, 'gravure-encre', 2.5, .7)}
    ${cerne(rect(-g * .62, -h, l * .07, h) + rect(g * .48, -h, l * .07, h), 'gravure-laiton', 3)}${cerne(rect(-l * .055, -h * 1.02, l * .11, h * .4), 'gravure-laiton', 3)}${plein(rond(0, -h * .84, l * .014), 'gravure-encre')}</g>`;
}

/** Une caisse, son pied au milieu en `(x, y)`, large de `l`. */
export const caisse = (x: number, y: number, l: number): string => cerne(rect(x - l / 2, y - l * .8, l, l * .8), 'gravure-bois') + plein(rect(x - l / 2 + 3, y - l * .8 + 3, l * .35, l * .8 - 6), 'gravure-bois-clair', .4)
  + poutre(x - l * .44, y - l * .7, x + l * .44, y - l * .1, l * .11) + cerne(rect(x - l / 2, y - l * .8, l, l * .12) + rect(x - l / 2, y - l * .12, l, l * .12), 'gravure-bois-clair', 3);

/** Une chandelle et sa flamme, sa cire posée en `(x, y)`, haute de `h`, son halo d'id `id`. */
export const chandelle = (id: string, x: number, y: number, h: number): string => halo(id, x, y - h * 1.35, h * 4.2, 'gravure-flamme', .5)
  + cerne(`M${n(x - h * .16)} ${n(y)}V${n(y - h)}Q${n(x)} ${n(y - h * 1.08)} ${n(x + h * .16)} ${n(y - h)}V${n(y)}Z`, 'gravure-os', 3) + flamme(x, y - h * 1.04, h * .62);
/** Une flamme, son pied en `(x, y)`, haute de `h`. */
export const flamme = (x: number, y: number, h: number): string => plein(`M${n(x)} ${n(y - h)}Q${n(x + h * .42)} ${n(y - h * .34)} ${n(x + h * .2)} ${n(y - h * .06)}Q${n(x)} ${n(y + h * .1)} ${n(x - h * .2)} ${n(y - h * .06)}Q${n(x - h * .36)} ${n(y - h * .4)} ${n(x)} ${n(y - h)}Z`, 'gravure-flamme')
  + plein(`M${n(x)} ${n(y - h * .62)}Q${n(x + h * .2)} ${n(y - h * .22)} ${n(x + h * .08)} ${n(y - h * .04)}Q${n(x)} ${n(y + h * .02)} ${n(x - h * .08)} ${n(y - h * .04)}Q${n(x - h * .18)} ${n(y - h * .25)} ${n(x)} ${n(y - h * .62)}Z`, 'gravure-or-clair');

/** Un crâne posé en `(x, y)`, large de `l`. */
export const crane = (x: number, y: number, l: number): string => cerne(`M${n(x - l * .5)} ${n(y - l * .5)}Q${n(x - l * .5)} ${n(y - l * 1.02)} ${n(x)} ${n(y - l * 1.02)}T${n(x + l * .5)} ${n(y - l * .5)}Q${n(x + l * .48)} ${n(y - l * .28)} ${n(x + l * .28)} ${n(y - l * .24)}V${n(y)}H${n(x - l * .28)}V${n(y - l * .24)}Q${n(x - l * .48)} ${n(y - l * .28)} ${n(x - l * .5)} ${n(y - l * .5)}Z`, 'gravure-os', 3)
  + plein(rond(x - l * .21, y - l * .5, l * .13, l * .15) + rond(x + l * .21, y - l * .5, l * .13, l * .15) + `M${n(x)} ${n(y - l * .38)}l${n(l * .06)} ${n(l * .12)}h${n(-l * .12)}Z`, 'gravure-encre') + trait(`M${n(x - l * .1)} ${n(y - l * .12)}v${n(l * .1)}M${n(x + l * .1)} ${n(y - l * .12)}v${n(l * .1)}`, 'gravure-encre', 2.5);

/** Un corbeau perché en `(x, y)`, long de `l`, tourné à `sens`. */
export const corbeau = (x: number, y: number, l: number, sens: 1 | -1 = 1): string => {
  const p = (u: number, v: number) => `${n(x + sens * u * l)} ${n(y + v * l)}`;
  return trait(`M${p(-.05, -.12)}L${p(-.05, .02)}M${p(.08, -.12)}L${p(.08, .02)}`, 'gravure-encre', 4)
    + `<path d="M${p(.62, -.52)}L${p(.44, -.6)}Q${p(.36, -.74)} ${p(.2, -.68)}Q${p(.1, -.62)} ${p(.08, -.5)}Q${p(-.22, -.44)} ${p(-.44, -.12)}L${p(-.72, .06)}L${p(-.4, .02)}Q${p(.02, 0)} ${p(.2, -.16)}Q${p(.36, -.32)} ${p(.4, -.48)}Z" fill="${ENCRE}" stroke="var(--gravure-pierre)" stroke-width="2.5" stroke-linejoin="round"/>${plein(rond(x + sens * .3 * l, y - .6 * l, l * .03), 'gravure-flamme')}`;
};

/** Une toile d'araignée dans le coin `(x, y)`, tendue de `l` vers `(sx, sy)`. */
export function toile(x: number, y: number, l: number, sx: 1 | -1, sy: 1 | -1): string {
  const rais = [0, .22, .5, .78, 1].map((t) => { const a = t * Math.PI / 2, u = l * (1 - .25 * Math.sin(2 * a)); return [sx * Math.cos(a) * u, sy * Math.sin(a) * u] as const; });
  let d = rais.map(([dx, dy]) => `M${n(x)} ${n(y)}L${n(x + dx)} ${n(y + dy)}`).join('');
  for (const k of [.3, .5, .72, .92]) rais.slice(1).forEach(([dx, dy], i) => { const [px, py] = rais[i]; d += `M${n(x + px * k)} ${n(y + py * k)}Q${n(x + (px + dx) * k * .42)} ${n(y + (py + dy) * k * .42)} ${n(x + dx * k)} ${n(y + dy * k)}`; });
  return trait(d, 'gravure-pierre-claire', 2, .4);
}

/** Un rai de lumière, de l'ouverture `(x1, x2)` en `y` à sa tache `(X1, X2)` en `Y`, par le dégradé `id`. */
export const rai = (id: string, x1: number, x2: number, y: number, X1: number, X2: number, Y: number, couleur: string, force: number): string =>
  `${degrade(id, [[0, couleur, force], [1, couleur, 0]])}<path d="${trace([[x1, y], [x2, y], [X2, Y], [X1, Y]])}" fill="url(#${id})"/>`;

/** Des poussières dans l'air, tirées à la `graine` autour de `(x, y)`. */
export const poussieres = (x: number, y: number, rx: number, ry: number, nombre: number, couleur: string, graine: number): string => {
  const r = seedStream(graine);
  return Array.from({ length: nombre }, () => plein(rond(x + (r() * 2 - 1) * rx, y + (r() * 2 - 1) * ry, 1.2 + r() * 2.6), couleur, .25 + r() * .6)).join('');
};

/** Les dégradés et les filtres d'une gravure. */
export const defs = (...d: string[]) => `<defs>${d.join('')}</defs>`;
/** Le ciel de la cité, sa teinte à l'horizon `bas`, ses étoiles. */
export const ciel = (id: string, bas: string, graine: number): string => {
  const r = seedStream(graine);
  return `${defs(degrade(`${id}-ciel`, [[0, 'gravure-encre'], [.45, 'gravure-nuit'], [.8, 'gravure-ciel'], [1, bas]]))}<path d="${rect(0, 0, 1600, 900)}" fill="url(#${id}-ciel)"/>`
    + Array.from({ length: 60 }, () => plein(rond(r() * 1600, r() * 380, .8 + r() * 1.5), 'gravure-os', .2 + r() * .6)).join('');
};
/** La ville au loin : ses pignons et ses tours crevées sur la ligne `base`. */
export const toits = (base: number, h: number, graine: number, couleur: string, opacite = 1): string => {
  const r = seedStream(graine);
  let d = '';
  for (let x = -40; x < 1640;) {
    const l = 50 + r() * 90, hh = h * (.4 + r() * .6), t = r();
    d += t < .55 ? trace([[x, 900], [x, base - hh * .55], [x + l * .5, base - hh], [x + l, base - hh * .55], [x + l, 900]])
      : t < .8 ? trace([[x, 900], [x, base - hh * .7], [x + l * .3, base - hh * .5], [x + l * .45, base - hh * .8], [x + l * .7, base - hh * .4], [x + l, base - hh * .6], [x + l, 900]])
        : trace([[x + l * .2, 900], [x + l * .2, base - hh], [x + l * .5, base - hh * 1.45], [x + l * .8, base - hh], [x + l * .8, 900]]);
    x += l * .92;
  }
  return plein(d, couleur, opacite);
};
/** La comète, son feu en `(x, y)`. */
export const comete = (id: string, x: number, y: number, l: number): string => `${halo(`${id}-comete`, x, y, l * .5, 'malepierre', .55)}${defs(degrade(`${id}-queue`, [[0, 'malepierre-claire', 0], [1, 'malepierre-claire', .85]], '1 0 0 1'))}
  <path d="${trace([[x - 6, y - 8], [x + l, y - l * .46], [x + 8, y + 8]])}" fill="url(#${id}-queue)"/><path d="${trace([[x, y - 6], [x + l * .7, y - l * .45], [x + 6, y + 6]])}" fill="url(#${id}-queue)"/>${plein(rond(x, y, l * .045), 'ruine-comete')}`;
/** Des pavés au sol, de l'horizon `y0` au pied du cadre, sur leur point de fuite `(fx)`. */
export const paves = (y0: number, fx: number, fond: string, joint: string, opacite = .5): string => {
  let d = '';
  for (let k = 0; k < 12; k++) d += `M0 ${n(y0 + (900 - y0) * (k / 12) ** 1.7)}H1600`;
  for (let k = -16; k <= 16; k++) d += `M${n(fx + k * 34)} ${y0}L${n(fx + k * 190)} 900`;
  return plein(rect(0, y0, 1600, 900 - y0), fond) + trait(d, joint, 2.5, opacite);
};

/** Un ciel de feu : sa teinte haute, son horizon, et les rais qui montent de `(x, y)`. */
export const embrase = (id: string, haut: string, milieu: string, bas: string, x: number, y: number, force: number, tour = 13): string => {
  const rais = Array.from({ length: tour }, (_, k) => { const a = Math.PI * (1 + (k + .5) / tour), e = Math.PI / tour * .28; return trace([[x, y], [x + Math.cos(a - e) * 1500, y + Math.sin(a - e) * 1500], [x + Math.cos(a + e) * 1500, y + Math.sin(a + e) * 1500]]); }).join('');
  return `${defs(degrade(`${id}-ciel`, [[0, haut], [.5, milieu], [.72, bas], [1, bas]]))}<path d="${rect(0, 0, 1600, 900)}" fill="url(#${id}-ciel)"/>${halo(`${id}-astre`, x, y, 900, bas, .9, 620)}${plein(rais, 'gravure-or-clair', force)}`;
};

/** La gravure `dessin`, d'id `id`, ses bords et son pied à l'ombre. */
export const gravure = (id: string, dessin: string): string => `${dessin}${ombreDesBords(id)}`;
