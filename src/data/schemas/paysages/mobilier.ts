/** Ce qui meuble les gravures des lieux qui se choisissent (`defs/temple.ts`, `defs/vent.ts`, `defs/metier.ts`, `defs/classe.ts`, `defs/contree.ts`) : l'ogive, la colonne, la
 *  verrière, le rayonnage, la pierre levée, la lanterne, le feuillage, la maison à colombages. Mêmes jetons et même trait que `gravure.ts`. MyEdO/game#6587 */
import { seedStream } from '../../../lib/hash';
import { n } from './formes';
import { cerne, degrade, defs, flamme, halo, mur, plein, poutre, rect, rond, trace, trait, type P } from './gravure';

/** Le tracé d'une ogive : son pied au milieu en `(x, y)`, large de `l`, haute de `h`. */
export const ogive = (x: number, y: number, l: number, h: number): string =>
  `M${n(x - l / 2)} ${n(y)}V${n(y - h * .58)}Q${n(x - l * .46)} ${n(y - h * .86)} ${n(x)} ${n(y - h)}Q${n(x + l * .46)} ${n(y - h * .86)} ${n(x + l / 2)} ${n(y - h * .58)}V${n(y)}Z`;

/** Une colonne de `haut` à `bas`, large de `l`, sa base et son chapiteau. */
export const colonne = (x: number, haut: number, bas: number, l: number, corps = 'gravure-pierre', clair = 'gravure-pierre-claire'): string =>
  cerne(rect(x - l / 2, haut, l, bas - haut), corps) + plein(rect(x - l * .4, haut, l * .2, bas - haut), clair, .6) + trait(`M${n(x + l * .05)} ${n(haut)}V${n(bas)}M${n(x + l * .27)} ${n(haut)}V${n(bas)}`, 'gravure-encre', 3, .4)
  + cerne(trace([[x - l * .8, haut - l * .45], [x + l * .8, haut - l * .45], [x + l * .5, haut + l * .2], [x - l * .5, haut + l * .2]]), clair) + cerne(rect(x - l * .75, bas - l * .3, l * 1.5, l * .45), corps);

/** Une verrière en ogive, ses plombs, sa lumière : ses verres prennent tour à tour les teintes `verres`. */
export function verriere(id: string, x: number, y: number, l: number, h: number, verres: readonly string[], graine: number): string {
  const r = seedStream(graine), pas = l / 4, vitres: string[] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j * pas < h * (i === 0 || i === 3 ? .7 : .86); j++) {
    const [a, b] = [x - l / 2 + i * pas, y - (j + 1) * pas];
    vitres.push(plein(trace([[a + 2, b + pas / 2], [a + pas / 2, b + 2], [a + pas - 2, b + pas / 2], [a + pas / 2, b + pas - 2]]), verres[Math.floor(r() * verres.length)], .95));
  }
  return halo(`${id}-verriere`, x, y - h * .5, h * .9, verres[0], .5) + cerne(ogive(x, y, l + 26, h + 20), 'gravure-pierre', 5) + cerne(ogive(x, y, l, h), 'gravure-ciel', 5) + vitres.join('')
    + `<path d="${ogive(x, y, l, h)}M${n(x)} ${n(y)}V${n(y - h)}" fill="none" stroke="var(--gravure-encre)" stroke-width="7"/>`;
}

/** Un rayonnage de livres au coin `(x, y)`, large de `l`, de `rangs` rangs hauts de `h`. */
export function rayonnage(x: number, y: number, l: number, h: number, rangs: number, graine: number): string {
  const r = seedStream(graine), teintes = ['gravure-sang', 'gravure-bois-clair', 'gravure-verre', 'gravure-laiton', 'gravure-ciel', 'gravure-os'];
  let s = cerne(rect(x, y, l, h * rangs), 'gravure-encre', 6);
  for (let j = 0; j < rangs; j++) {
    const bas = y + (j + 1) * h - 8;
    for (let px = x + 8; px < x + l - 16;) {
      const e = 9 + r() * 15, hh = h * (.5 + r() * .3), t = teintes[Math.floor(r() * teintes.length)];
      if (r() < .1) { px += e * 1.5; continue; }
      s += cerne(rect(px, bas - hh, Math.min(e, x + l - 8 - px), hh), t, 2) + plein(rect(px + 2, bas - hh * .8, Math.max(1, e - 4), 3), 'gravure-or', .7);
      px += e;
    }
    s += cerne(rect(x - 4, bas, l + 8, 9), 'gravure-bois', 3);
  }
  return s + poutre(x - 6, y - 6, x - 6, y + h * rangs, 15) + poutre(x + l + 6, y - 6, x + l + 6, y + h * rangs, 15) + cerne(rect(x - 20, y - 20, l + 40, 18), 'gravure-bois', 4);
}

/** Une pierre levée, son pied au milieu en `(x, y)`, sa spirale gravée. */
export const pierreLevee = (x: number, y: number, l: number, h: number, a = 0): string => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})">${
  cerne(trace([[-l * .5, 0], [-l * .46, -h * .6], [-l * .3, -h * .94], [l * .08, -h], [l * .4, -h * .88], [l * .5, -h * .4], [l * .48, 0]]), 'gravure-pierre-ombre', 5)}${
  plein(trace([[-l * .42, -4], [-l * .38, -h * .6], [-l * .24, -h * .9], [l * .02, -h * .95], [-l * .06, -h * .5], [-l * .02, -4]]), 'gravure-pierre', .9)}${
  trait(`M${n(l * .04)} ${n(-h * .56)}a${n(l * .07)} ${n(l * .07)} 0 1 1 ${n(-l * .13)} 0a${n(l * .13)} ${n(l * .13)} 0 1 1 ${n(l * .25)} 0a${n(l * .19)} ${n(l * .19)} 0 1 1 ${n(-l * .37)} 0`, 'gravure-pierre-claire', 4, .7)}</g>`;

/** Une lanterne pendue en `(x, y)` à sa chaîne longue de `chaine`. */
export const lanterne = (id: string, x: number, y: number, h: number, chaine = 0): string => `${chaine ? trait(`M${n(x)} ${n(y - chaine)}V${n(y)}`, 'gravure-encre', 5) : ''}${halo(id, x, y + h * .6, h * 4, 'gravure-flamme', .55)}${
  cerne(trace([[x - h * .34, y + h * .22], [x, y], [x + h * .34, y + h * .22]]), 'gravure-fer', 3)}${cerne(rect(x - h * .28, y + h * .22, h * .56, h * .68), 'gravure-bois-ombre', 3)}${flamme(x, y + h * .84, h * .5)}${
  trait(`M${n(x - h * .28)} ${n(y + h * .22)}v${n(h * .68)}M${n(x + h * .28)} ${n(y + h * .22)}v${n(h * .68)}`, 'gravure-fer', 5)}${cerne(rect(x - h * .36, y + h * .88, h * .72, h * .12), 'gravure-fer', 3)}`;

/** Un arbre feuillu, son pied en `(x, y)`, haut de `h` : son tronc, puis ses masses de feuilles, éclairées du haut. */
export function arbre(x: number, y: number, h: number, graine: number, ombre = 'gravure-feuille-ombre', corps = 'gravure-feuille', clair = 'gravure-feuille-claire'): string {
  const r = seedStream(graine), t = h * .06;
  const masses = Array.from({ length: 11 }, (_, k) => { const a = k / 11 * Math.PI * 2, q = k % 3 ? .27 : .12; return [x + Math.cos(a) * h * q * (1 + r() * .3), y - h * .68 + Math.sin(a) * h * q * .78, h * (.13 + r() * .06)] as const; });
  return cerne(`M${n(x - t * 1.6)} ${n(y)}Q${n(x - t * .6)} ${n(y - h * .2)} ${n(x - t * .7)} ${n(y - h * .5)}L${n(x - h * .16)} ${n(y - h * .68)}L${n(x)} ${n(y - h * .56)}L${n(x + h * .15)} ${n(y - h * .7)}L${n(x + t * .7)} ${n(y - h * .46)}Q${n(x + t * .7)} ${n(y - h * .2)} ${n(x + t * 1.7)} ${n(y)}Z`, 'gravure-bois-ombre')
    + masses.map(([a, b, q]) => cerne(rond(a, b, q), ombre, 5)).join('') + masses.map(([a, b, q]) => plein(rond(a - q * .08, b - q * .12, q * .84), corps)).join('') + masses.map(([a, b, q]) => plein(rond(a - q * .16, b - q * .3, q * .6, q * .42), clair, .3)).join('');
}

/** Une nef : son mur du fond, percé d'une ogive en `(x, y)`, ses piliers qui s'avancent, ses arcs. */
export const nef = (id: string, x: number, graine: number): string => `${mur(-10, -10, 1620, 680, 54, graine)}${defs(degrade(`${id}-voute`, [[0, 'gravure-encre', .96], [1, 'gravure-encre', 0]]))}<path d="${rect(0, 0, 1600, 420)}" fill="url(#${id}-voute)"/>${
  [[330, 30, 44], [520, 90, 58], [720, 170, 74]].map(([d, haut, l], k) => [-1, 1].map((s) => `<g opacity="${n(1 - k * .06)}">${colonne(x + s * (d + 60), haut + 70, 640 + k * 24, l)}</g>`).join('')).join('')}${
  [[390, 100], [580, 160]].map(([d, y]) => trait(`M${n(x - d)} ${y}Q${n(x - d * .5)} ${n(y - 190)} ${n(x)} ${n(y - 230)}Q${n(x + d * .5)} ${n(y - 190)} ${n(x + d)} ${y}`, 'gravure-pierre', 22, .8)).join('')}`;

/** Une table à tréteaux, son plateau au milieu en `(x, y)`, large de `l`. */
export const table = (x: number, y: number, l: number, h: number): string => [-1, 1].map((s) => poutre(x + s * l * .36, y, x + s * l * .44, y + h, 16) + poutre(x + s * l * .36, y, x + s * l * .28, y + h, 16)).join('') + cerne(rect(x - l / 2, y - 18, l, 22), 'gravure-bois') + plein(rect(x - l / 2 + 4, y - 15, l - 8, 6), 'gravure-bois-clair', .8);

/** Une épée plantée dans le sol en `(x, y)`, longue de `h`, penchée de `a` degrés. */
export const epee = (x: number, y: number, h: number, a: number): string => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})">${cerne(trace([[-h * .035, 0], [-h * .035, -h * .7], [h * .035, -h * .7], [h * .035, 0]]), 'gravure-pierre-claire', 3)}${trait(`M0 0V${n(-h * .66)}`, 'gravure-fer', 2.5)}${cerne(rect(-h * .15, -h * .74, h * .3, h * .05), 'gravure-laiton', 3)}${cerne(rect(-h * .028, -h * .93, h * .056, h * .19), 'gravure-bois', 3)}${cerne(rond(0, -h * .95, h * .04), 'gravure-laiton', 3)}</g>`;

/** Un drap pendu à sa tringle, large de `l` et long de `h`, sa pointe en bas, son signe `signe` dessiné autour de l'origine. */
export const tenture = (x: number, y: number, l: number, h: number, drap: string, signe = ''): string => `${cerne(rect(x - l * .62, y - 10, l * 1.24, 12), 'gravure-laiton', 3)}${cerne(trace([[x - l / 2, y], [x + l / 2, y], [x + l / 2, y + h * .82], [x, y + h], [x - l / 2, y + h * .82]]), drap)}${
  plein(trace([[x + l * .2, y], [x + l / 2, y], [x + l / 2, y + h * .82], [x + l * .2, y + h * .93]]), 'gravure-encre', .28)}${trait(`M${n(x - l * .4)} ${n(y + 6)}V${n(y + h * .8)}L${n(x)} ${n(y + h * .93)}L${n(x + l * .4)} ${n(y + h * .8)}V${n(y + 6)}`, 'gravure-or', 5)}<g transform="translate(${n(x)} ${n(y + h * .42)})">${signe}</g>`;

/** Une fumée ou une brume qui traîne en `(x, y)`, large de `l`. */
export const nappe = (x: number, y: number, l: number, couleur: string, force: number, graine: number): string => {
  const r = seedStream(graine);
  return Array.from({ length: 7 }, (_, k) => plein(rond(x + (k / 6 - .5) * l, y + (r() - .5) * l * .05, l * (.13 + r() * .09), l * (.018 + r() * .02)), couleur, force)).join('');
};

/** Une montagne, son sommet en `(x, y)`, sa base `large`, son versant éclairé, sa neige. */
export const montagne = (x: number, y: number, large: number, bas: number, corps: string, clair: string, neige?: string): string => {
  const p = (t: number, u: number): P => [x + t * large, y + (bas - y) * u];
  return plein(trace([p(-1, 1), p(-.55, .58), p(-.4, .5), p(-.16, .16), p(0, 0), p(.2, .2), p(.36, .44), p(.62, .6), p(1, 1)]), corps) + plein(trace([p(-1, 1), p(-.55, .58), p(-.4, .5), p(-.16, .16), p(0, 0), p(-.04, .22), p(-.2, .46), p(-.14, .66), p(-.4, 1)]), clair, .55)
    + (neige ? plein(trace([p(-.16, .16), p(0, 0), p(.2, .2), p(.12, .24), p(.07, .18), p(0, .3), p(-.06, .2), p(-.1, .26)]), neige) : '');
};
/** Une maison à colombages : son coin bas à gauche en `(x, y)`, large de `l`, haute de `h` sous son toit. */
export const maison = (x: number, y: number, l: number, h: number, toit: string, k: number, mural = 'gravure-os'): string => cerne(rect(x, y - h, l, h), mural, 5) + plein(rect(x + l * .7, y - h, l * .3, h), 'gravure-encre', .25) + [0, .5, 1].map((u) => poutre(x + u * l, y - h, x + u * l, y, 13)).join('') + [0, .5].map((u) => poutre(x - 6, y - h * (1 - u) + 6, x + l + 6, y - h * (1 - u) + 6, 14)).join('') + poutre(x + 6, y - h * .5, x + l * .5, y - h + 8, 9) + poutre(x + l - 6, y - h * .5, x + l * .5, y - h + 8, 9)
  + cerne(trace([[x - l * .12, y - h + 6], [x + l / 2, y - h - l * .62], [x + l * 1.12, y - h + 6]]), toit, 5) + trait([1, 2, 3, 4].map((j) => `M${n(x + l / 2 - l * .62 * j / 5)} ${n(y - h - l * .62 + l * .62 * j / 5)}H${n(x + l / 2 + l * .62 * j / 5)}`).join(''), 'gravure-encre', 3, .5) + [.14, .62].map((u, j) => cerne(rect(x + l * u, y - h * .88, l * .22, h * .26), (j + k) % 3 ? 'gravure-flamme' : 'gravure-nuit', 4) + trait(`M${n(x + l * (u + .11))} ${n(y - h * .88)}v${n(h * .26)}`, 'gravure-bois', 4)).join('');
