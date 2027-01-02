import type { FamilleDeCouches } from '../types';
import { seedStream } from '../../../../lib/hash';
import { n } from '../formes';
import {
  cerne,
  chandelle,
  ciel,
  corbeau,
  crane,
  embrase,
  flamme,
  gravats,
  gravure,
  halo,
  mur,
  paves,
  plein,
  poussieres,
  poutre,
  rai,
  rect,
  rond,
  toits,
  trace,
  trait,
  type P,
} from '../gravure';
import { arbre, lanterne, montagne, nappe, ogive, rayonnage, table, tenture } from '../mobilier';

const TAU = Math.PI * 2;
/** Un cercle de tracé en `(x, y)`, son étoile à `b` branches, vu couché. */
const pentacle = (x: number, y: number, r: number, b: number, couleur: string, force = .9): string => {
  const p = (k: number, q: number): P => [x + Math.cos(k / b * TAU - Math.PI / 2) * q, y + Math.sin(k / b * TAU - Math.PI / 2) * q * .3];
  return [r, r * .88].map((q, i) => `<path d="${rond(x, y, q, q * .3)}" fill="none" stroke="var(--${couleur})" stroke-width="${i ? 4 : 9}" opacity="${force}"/>`).join('') + trait(trace(Array.from({ length: b }, (_, k) => p(k * 2 % b, r * .88))), couleur, 6, force);
};

function feu(): string {
  const id = 'vent-feu', x = 1050, r = seedStream(301);
  return `${embrase(id, 'gravure-encre', 'gravure-sang-ombre', 'gravure-sang', x, 520, .1, 17)}${halo(`${id}-coeur`, x, 420, 620, 'gravure-flamme', .8)}${toits(620, 260, 303, 'gravure-encre')}
    ${[[440, 200, 70], [640, 120, 84], [1480, 140, 90], [1310, 230, 70]].map(([a, h, l]) => cerne(trace([[a - l, 700], [a - l * .7, h + 40], [a + l * .7, h + 40], [a + l, 700]]), 'gravure-nuit', 6) + cerne(trace([[a - l, h + 44], [a - l * .9, h], [a + l * .9, h], [a + l, h + 44]]), 'gravure-pierre-ombre', 5) + halo(`${id}-t${a}`, a, h - 30, 190, 'gravure-flamme', .8) + [-.5, 0, .5].map((u, k) => flamme(a + u * l, h + 4, 90 + (k % 2) * 50)).join('') + plein(ogive(a, 420, l * .5, 90), 'gravure-flamme')).join('')}
    ${cerne(`M${x - 230} 700Q${x - 150} 560 ${x - 120} 520H${x + 120}Q${x + 150} 560 ${x + 230} 700Z`, 'gravure-pierre-ombre', 6)}${trait(`M${x - 60} 560L${x - 90} 690M${x + 50} 550L${x + 80} 690M${x - 130} 620H${x + 140}`, 'gravure-flamme', 7, .9)}
    ${plein(`M${x} 90C${x + 50} 220 ${x + 190} 270 ${x + 150} 420Q${x + 120} 530 ${x} 534T${x - 150} 420C${x - 190} 320 ${x - 90} 280 ${x - 84} 190C${x - 50} 240 ${x - 30} 180 ${x} 90Z`, 'gravure-sang')}${plein(`M${x + 6} 190C${x + 40} 280 ${x + 140} 320 ${x + 108} 436Q${x + 84} 524 ${x} 526T${x - 108} 436C${x - 130} 360 ${x - 60} 330 ${x - 52} 270C${x - 26} 310 ${x - 14} 260 ${x + 6} 190Z`, 'gravure-flamme')}${plein(`M${x} 310C${x + 20} 370 ${x + 74} 390 ${x + 58} 460Q${x + 40} 520 ${x} 520T${x - 58} 460C${x - 66} 410 ${x - 16} 380 ${x} 310Z`, 'gravure-or-clair')}
    <g transform="translate(${x} 452)">${cerne('M0 -52a26 26 0 0 1 9 50V54H24V40H9V70H-9V-2A26 26 0 0 1 0 -52ZM0 -38a12 12 0 1 0 .1 0Z', 'gravure-sang-ombre', 4)}</g>${paves(690, x, 'gravure-nuit', 'gravure-encre', .8)}${halo(`${id}-sol`, x, 740, 560, 'gravure-flamme', .6, 120)}${gravats(x - 340, x + 340, () => 720, 46, 307, 'gravure-sang', 'gravure-nuit')}
    ${Array.from({ length: 90 }, () => { const a = x + (r() - .5) * 1100, b = 60 + r() * 600, q = 2 + r() * 5; return plein(trace([[a, b - q * 2], [a + q, b], [a, b + q], [a - q, b]]), r() < .5 ? 'gravure-or-clair' : 'gravure-flamme', .4 + r() * .6); }).join('')}`;
}

function lumiere(): string {
  const id = 'vent-lumiere', x = 1050, y = 200, bas = 680;
  const rang = (k: number) => { const u = k / 9, a = 440 * u; return `M${n(x - a)} ${n(y + (bas - y) * u)}H${n(x + a)}`; };
  return `${ciel(id, 'gravure-mer-claire', 311)}${halo(`${id}-astre`, x, y, 900, 'gravure-os', .8)}${Array.from({ length: 16 }, (_, k) => { const a = (k + .5) / 16 * TAU, e = .035; return plein(trace([[x, y], [x + Math.cos(a - e) * 1400, y + Math.sin(a - e) * 1400], [x + Math.cos(a + e) * 1400, y + Math.sin(a + e) * 1400]]), 'gravure-os', .2); }).join('')}${plein(rect(x - 34, -10, 68, y + 30), 'gravure-os', .8)}${plein(rect(x - 14, -10, 28, y + 30), 'couchant-soleil')}${toits(640, 200, 313, 'gravure-ciel', .9)}
    ${cerne(trace([[x, y], [x + 440, bas], [x - 440, bas]]), 'gravure-os', 7)}${plein(trace([[x, y], [x + 440, bas], [x + 120, bas]]), 'gravure-pierre', .75)}${trait(Array.from({ length: 8 }, (_, k) => rang(k + 1)).join(''), 'gravure-encre', 3, .45)}${trait(`M${x} ${y}L${x + 120} ${bas}`, 'gravure-pierre-claire', 6)}
    ${cerne(trace([[x, y - 20], [x + 92, y + 100], [x - 92, y + 100]]), 'gravure-or', 5)}${cerne(`M${x - 44} ${y + 66}Q${x} ${y + 26} ${x + 44} ${y + 66}Q${x} ${y + 98} ${x - 44} ${y + 66}Z`, 'gravure-os', 4)}${cerne(rond(x, y + 64, 15), 'gravure-mer', 4)}
    ${cerne(trace([[x - 100, bas], [x - 70, 470], [x + 50, 470], [x + 70, bas]]), 'gravure-pierre-claire', 5)}${plein(trace([[x - 76, bas], [x - 52, 492], [x + 32, 492], [x + 48, bas]]), 'couchant-soleil')}${halo(`${id}-porte`, x - 12, 590, 330, 'gravure-or-clair', .8)}
    ${paves(bas, x, 'gravure-pierre', 'gravure-encre', .5)}${rai(`${id}-tapis`, x - 76, x + 48, bas, x - 330, x + 290, 900, 'gravure-or-clair', .7)}${[-540, -350, 330, 520].map((d, k) => cerne(trace([[x + d - 24, 730], [x + d - 14, 400], [x + d, 366], [x + d + 14, 400], [x + d + 24, 730]]), 'gravure-os', 5) + plein(trace([[x + d + 2, 726], [x + d + 2, 380], [x + d + 12, 404], [x + d + 20, 726]]), 'gravure-pierre', .8) + trait(`M${x + d - 8} 470h14M${x + d - 9} 510l8 12l8 -12M${x + d - 8} 560h16M${x + d - 2} 590v24`, 'gravure-laiton', 5) + halo(`${id}-o${k}`, x + d, 366, 90, 'gravure-or-clair', .8)).join('')}${poussieres(x, 380, 560, 300, 90, 'couchant-soleil', 317)}`;
}

function metal(): string {
  const id = 'vent-metal', x = 1050;
  const roue = (a: number, b: number, q: number, dents: number, c: string, t: number) => cerne(trace(Array.from({ length: dents * 4 }, (_, k): P => { const u = (k + t) / (dents * 4) * TAU, e = k % 4 < 2 ? q : q * .84; return [a + Math.cos(u) * e, b + Math.sin(u) * e]; })), c, 5) + cerne(rond(a, b, q * .58), 'gravure-encre', 4) + [0, 1, 2].map((k) => poutre(a + Math.cos(k * TAU / 6) * q * .6, b + Math.sin(k * TAU / 6) * q * .6, a - Math.cos(k * TAU / 6) * q * .6, b - Math.sin(k * TAU / 6) * q * .6, q * .13, -1, c)).join('') + cerne(rond(a, b, q * .18), 'gravure-or-clair', 4);
  const alambic = (a: number, b: number, h: number, c: string, s: 1 | -1) => trait(`M${a} ${b - h * .8}C${a + s * h * .1} ${b - h * 1.2} ${a + s * h * .8} ${b - h * 1.1} ${a + s * h * .9} ${b - h * .24}`, 'gravure-encre', 15) + trait(`M${a} ${b - h * .8}C${a + s * h * .1} ${b - h * 1.2} ${a + s * h * .8} ${b - h * 1.1} ${a + s * h * .9} ${b - h * .24}`, 'gravure-mer-claire', 8, .8) + cerne(`M${a - h * .08} ${b - h * .84}V${b - h * .6}A${h * .3} ${h * .3} 0 1 0 ${a + h * .08} ${b - h * .6}V${b - h * .84}Z`, 'gravure-verre', 4) + plein(`M${a - h * .27} ${b - h * .3}A${h * .27} ${h * .27} 0 0 0 ${a + h * .27} ${b - h * .3}Z`, c) + plein(rond(a - h * .12, b - h * .42, h * .04, h * .08), 'gravure-os', .8);
  return `${mur(-10, -10, 1620, 680, 54, 331)}${halo(`${id}-four`, x, 430, 720, 'gravure-or', .85)}${roue(x - 300, 180, 150, 14, 'gravure-laiton', 0)}${roue(x - 92, 92, 100, 10, 'gravure-fer', 1.4)}${roue(x + 330, 170, 130, 12, 'gravure-laiton', 1)}${roue(x + 500, 310, 88, 10, 'gravure-fer', 0)}
    ${cerne(`M${x - 190} 650V330Q${x - 180} 190 ${x - 70} 170V-10H${x + 70}V170Q${x + 180} 190 ${x + 190} 330V650Z`, 'gravure-pierre', 7)}${mur(x - 180, 200, 360, 440, 38, 337, 'gravure-pierre-ombre', (px, py) => Math.hypot((px - x) / 130, (py - 440) / 160) < 1 || (py < 330 && Math.abs(px - x) > 120))}
    ${cerne(ogive(x, 600, 230, 320), 'gravure-sang', 7)}${plein(ogive(x, 594, 190, 270), 'gravure-flamme')}${plein(ogive(x, 594, 130, 190), 'gravure-or-clair')}${cerne(`M${x - 74} 470H${x + 74}L${x + 54} 560Q${x} 590 ${x - 54} 560Z`, 'gravure-fer', 6)}${plein(rond(x, 470, 72, 15), 'gravure-or-clair')}${trait(`M${x - 74} 470Q${x - 120} 400 ${x - 70} 350M${x + 74} 470Q${x + 120} 400 ${x + 70} 350`, 'gravure-encre', 9)}
    ${plein(rect(0, 640, 1600, 260), 'gravure-pierre-ombre')}${paves(640, x, 'gravure-pierre-ombre', 'gravure-encre', .7)}${halo(`${id}-sol`, x, 690, 560, 'gravure-flamme', .8, 110)}${table(x - 380, 620, 380, 110)}${table(x + 380, 620, 340, 110)}
    ${alambic(x - 470, 602, 170, 'gravure-sang', 1)}${alambic(x + 460, 602, 180, 'gravure-feuille-claire', -1)}${[[x - 250, 'gravure-or'], [x - 212, 'gravure-verre'], [x + 240, 'gravure-mauve']].map(([a, c]) => cerne(`M${Number(a) - 7} 556V576Q${Number(a) - 20} 584 ${Number(a) - 17} 602H${Number(a) + 17}Q${Number(a) + 20} 584 ${Number(a) + 7} 576V556Z`, String(c), 3)).join('')}
    ${[0, 1, 2, 3, 4, 5].map((k) => { const a = x - 90 + (k % 3) * 64 + (k > 2 ? 32 : 0), b = 740 - (k > 2 ? 26 : 0); return k === 5 ? '' : cerne(trace([[a - 34, b], [a - 24, b - 26], [a + 24, b - 26], [a + 34, b]]), 'gravure-or', 4) + plein(trace([[a - 22, b - 6], [a - 16, b - 21], [a + 14, b - 21], [a + 6, b - 6]]), 'gravure-or-clair', .8); }).join('')}${poussieres(x, 380, 420, 270, 90, 'gravure-or-clair', 347)}`;
}

function vie(): string {
  const id = 'vent-vie', x = 1050, r = seedStream(351);
  const fleurs = Array.from({ length: 46 }, () => { const a = r() * 1600, b = 720 + r() * 150, q = 7 + r() * 8, c = ['gravure-os', 'gravure-sang', 'gravure-or', 'gravure-mauve-clair'][Math.floor(r() * 4)]; return trait(`M${n(a)} ${n(b)}v${n(q * 3)}`, 'gravure-feuille-ombre', 4) + [0, 1, 2, 3, 4].map((k) => plein(rond(a + Math.cos(k / 5 * TAU) * q * .7, b + Math.sin(k / 5 * TAU) * q * .7, q * .5), c)).join('') + plein(rond(a, b, q * .4), 'gravure-or-clair'); }).join('');
  const racine = (s: 1 | -1, d: number) => `M${x + s * 60} 600C${x + s * d * .5} 620 ${x + s * d * .6} 690 ${x + s * d} ${n(700 + d * .12)}`;
  return `${embrase(id, 'gravure-mer', 'gravure-verre', 'gravure-or-clair', x, 420, .2, 17)}${montagne(1420, 260, 420, 640, 'gravure-mer', 'gravure-mer-claire')}${montagne(600, 290, 480, 640, 'gravure-mer', 'gravure-mer-claire')}${plein('M0 900V600Q400 540 860 590T1600 570V900Z', 'gravure-feuille')}${halo(`${id}-coeur`, x, 380, 560, 'gravure-or-clair', .7)}
    ${arbre(450, 660, 380, 353)}${arbre(1570, 660, 420, 359)}${trait([-1, 1].flatMap((s) => [160, 260, 350].map((d) => racine(s as 1, d))).join(''), 'gravure-encre', 44)}${trait([-1, 1].flatMap((s) => [160, 260, 350].map((d) => racine(s as 1, d))).join(''), 'gravure-bois', 30)}
    ${Array.from({ length: 17 }, (_, k) => { const a = k / 17 * TAU, q = k % 2 ? 300 : 190, px = x + Math.cos(a) * q * 1.15, py = 230 + Math.sin(a) * q * .58, e = 92 + r() * 40; return [px, py, e] as const; }).map(([a, b, e]) => cerne(rond(a, b, e), 'gravure-feuille-ombre', 6)).join('')}
    ${cerne(`M${x - 130} 660Q${x - 76} 560 ${x - 84} 430L${x - 190} 290L${x - 120} 330L${x - 60} 350L${x - 70} 200L${x - 10} 330L${x + 50} 190L${x + 60} 350L${x + 190} 270L${x + 92} 420Q${x + 76} 560 ${x + 140} 660Z`, 'gravure-bois', 7)}${plein(`M${x - 100} 650Q${x - 56} 560 ${x - 64} 420L${x - 40} 380L${x - 20} 650Z`, 'gravure-bois-clair', .6)}
    ${Array.from({ length: 26 }, () => { const a = r() * TAU, q = .3 + r() * .7, px = x + Math.cos(a) * 340 * q, py = 190 + Math.sin(a) * 160 * q, e = 46 + r() * 44; return plein(rond(px, py, e), r() < .5 ? 'gravure-feuille' : 'gravure-feuille-claire', .55); }).join('')}
    ${cerne(`M${x - 46} 560Q${x - 50} 470 ${x} 460T${x + 46} 560Q${x} 590 ${x - 46} 560Z`, 'gravure-bois-ombre', 5)}${halo(`${id}-noeud`, x, 520, 110, 'gravure-feuille-claire', 1)}${trait(`M${x} 552V500M${x} 526q-22 -2 -24 -22M${x} 516q20 -2 24 -24`, 'gravure-or-clair', 7)}
    ${cerne(`M${x - 40} 660C${x - 120} 720 ${x + 60} 760 ${x - 60} 900H${x + 260}C${x + 260} 780 ${x + 60} 730 ${x + 44} 660Z`, 'gravure-mer', 5)}${trait(`M${x - 6} 690C${x - 40} 740 ${x + 90} 770 ${x + 60} 880M${x + 20} 700C${x + 20} 750 ${x + 150} 780 ${x + 150} 880`, 'gravure-mer-claire', 7)}${fleurs}${poussieres(x, 420, 520, 280, 100, 'gravure-or-clair', 367)}`;
}

function cieux(): string {
  const id = 'vent-cieux', x = 1050, r = seedStream(371);
  const astres: P[] = [[620, 130], [700, 220], [820, 190], [900, 90], [1250, 90], [1350, 170], [1460, 120], [1500, 250], [1390, 300], [560, 300]];
  const tour = (a: number, l: number, y: number, c: string, clair: string) => cerne(rect(a - l / 2, y, l, 900 - y), c, 6) + plein(rect(a - l * .42, y + 4, l * .2, 896 - y), clair, .5) + cerne(rect(a - l * .62, y - 10, l * 1.24, 24), clair, 5) + [120, 250].map((d) => cerne(ogive(a, y + d, l * .24, 70), 'gravure-flamme', 4)).join('');
  return `${ciel(id, 'gravure-mer', 373)}${halo(`${id}-nuee`, 1100, 200, 760, 'gravure-mer-claire', .4, 340)}${Array.from({ length: 150 }, () => plein(rond(r() * 1600, r() * 560, 1 + r() * 2.4), 'gravure-os', .3 + r() * .7)).join('')}
    ${trait(`M${[0, 1, 2, 3].map((k) => astres[k].join(' ')).join('L')}M${[4, 5, 6, 7, 8, 5].map((k) => astres[k].join(' ')).join('L')}M${astres[9].join(' ')}L${astres[1].join(' ')}`, 'gravure-mer-claire', 3, .7)}${astres.map(([a, b], k) => halo(`${id}-a${k}`, a, b, 46, 'gravure-mer-claire', .9) + plein(trace(Array.from({ length: 8 }, (_, j): P => [a + Math.cos(j / 8 * TAU) * (j % 2 ? 5 : 17), b + Math.sin(j / 8 * TAU) * (j % 2 ? 5 : 17)])), 'gravure-os')).join('')}
    ${[[x + 30, 96, 1]].map(([a, b]) => plein(`M${a} ${b - 66}a66 66 0 1 0 56 100a54 54 0 1 1 -56 -100Z`, 'gravure-lune')).join('')}${toits(700, 200, 377, 'gravure-ciel', .9)}${tour(620, 90, 440, 'gravure-nuit', 'gravure-pierre')}${cerne(trace([[556, 434], [620, 300], [684, 434]]), 'gravure-mer', 5)}${tour(1440, 100, 400, 'gravure-nuit', 'gravure-pierre')}${cerne(trace([[1370, 394], [1440, 240], [1510, 394]]), 'gravure-mer', 5)}
    ${cerne(rect(x - 240, 640, 480, 260), 'gravure-pierre-ombre', 6)}${mur(x - 232, 648, 464, 250, 40, 379)}${cerne(rect(x - 280, 618, 560, 32), 'gravure-pierre', 5)}${cerne(`M${x - 210} 618V560A210 200 0 0 1 ${x + 210} 560V618Z`, 'gravure-mer', 7)}${plein(`M${x - 196} 610V560A196 186 0 0 1 ${x - 60} 384V610Z`, 'gravure-mer-claire', .35)}${trait(`M${x - 130} 618V450M${x + 130} 618V450M${x - 210} 540H${x + 210}`, 'gravure-laiton', 7)}
    ${cerne(trace([[x - 56, 618], [x - 50, 350], [x + 50, 350], [x + 56, 618]]), 'gravure-encre', 5)}${halo(`${id}-coupole`, x, 520, 220, 'gravure-flamme', .8)}<g transform="translate(${x - 10} 500) rotate(-52)">${cerne(rect(-90, -30, 180, 60), 'gravure-laiton', 5)}${cerne(rect(80, -38, 150, 76), 'gravure-or', 5)}${cerne(rect(222, -48, 24, 96), 'gravure-laiton', 5)}${cerne(rect(-140, -19, 56, 38), 'gravure-bois', 5)}${plein(rect(90, -30, 130, 14), 'gravure-or-clair')}</g>${poutre(x - 20, 520, x - 76, 618, 16)}${poutre(x - 20, 520, x + 40, 618, 16)}`;
}

function ombres(): string {
  const id = 'vent-ombres', x = 1050;
  const maison = (a: number, l: number, y: number, c: string) => cerne(trace([[a, 900], [a, y], [a + l / 2, y - l * .5], [a + l, y], [a + l, 900]]), c, 5);
  const silhouette = (a: number, b: number, h: number, c: string, op: number) => plein(`M${n(a - h * .26)} ${b}Q${n(a - h * .2)} ${n(b - h * .5)} ${n(a - h * .13)} ${n(b - h * .74)}Q${n(a - h * .13)} ${n(b - h * 1.02)} ${a} ${n(b - h * 1.06)}T${n(a + h * .13)} ${n(b - h * .74)}Q${n(a + h * .22)} ${n(b - h * .5)} ${n(a + h * .28)} ${b}L${n(a + h * .14)} ${n(b - h * .05)}L${a} ${n(b + h * .02)}L${n(a - h * .12)} ${n(b - h * .06)}Z`, c, op);
  return `${ciel(id, 'gravure-pierre-claire', 391)}${halo(`${id}-lune`, x, 210, 560, 'gravure-lune', .6)}${toits(560, 300, 393, 'gravure-pierre', .55)}${nappe(x, 520, 1700, 'gravure-pierre-claire', .22, 397)}${maison(300, 250, 240, 'gravure-pierre-ombre')}${maison(1420, 260, 200, 'gravure-pierre-ombre')}${maison(520, 190, 360, 'gravure-pierre')}${maison(1260, 200, 340, 'gravure-pierre')}${nappe(x, 620, 1600, 'gravure-pierre-claire', .28, 401)}
    ${paves(660, x, 'gravure-pierre-ombre', 'gravure-encre', .6)}${silhouette(810, 680, 200, 'gravure-pierre', .8)}${silhouette(1290, 680, 210, 'gravure-pierre', .8)}${silhouette(900, 700, 250, 'gravure-pierre-ombre', .9)}${silhouette(1200, 700, 250, 'gravure-pierre-ombre', .9)}
    ${silhouette(x, 760, 460, 'gravure-encre', 1)}${trait(`M${x - 50} 420Q${x - 90} 560 ${x - 110} 740M${x + 50} 420Q${x + 90} 560 ${x + 116} 740M${x - 10} 470V750`, 'gravure-ciel', 5, .7)}${plein(`M${x - 34} 330Q${x - 40} 388 ${x} 410T${x + 34} 330Q${x} 290 ${x - 34} 330Z`, 'gravure-nuit')}${halo(`${id}-oeil`, x, 342, 70, 'gravure-lune', .7)}${plein(rond(x - 15, 342, 7, 4) + rond(x + 15, 342, 7, 4), 'gravure-os')}
    ${trait(`M${x + 62} 470Q${x + 120} 480 ${x + 150} 430`, 'gravure-encre', 34)}${lanterne(`${id}-lanterne`, x + 152, 440, 96)}${nappe(x, 760, 1700, 'gravure-pierre-claire', .3, 409)}${nappe(x - 200, 830, 1500, 'gravure-pierre-claire', .2, 419)}`;
}

function mort(): string {
  const id = 'vent-mort', x = 1050;
  const niche = (a: number, b: number) => cerne(ogive(a, b, 96, 112), 'gravure-encre', 5) + crane(a, b - 6, 60);
  return `${mur(-10, -10, 1620, 680, 50, 431, 'gravure-nuit')}${halo(`${id}-fond`, x, 340, 760, 'gravure-mauve', .95)}${[500, 640, 1440, 1560].flatMap((a) => [200, 360, 520].map((b) => niche(a, b))).join('')}${cerne(ogive(x, 650, 520, 640), 'gravure-pierre-ombre', 7)}${cerne(ogive(x, 650, 450, 580), 'gravure-nuit', 6)}${halo(`${id}-arche`, x, 380, 420, 'gravure-mauve-clair', .8)}
    ${paves(650, x, 'gravure-nuit', 'gravure-encre', .9)}${halo(`${id}-sol`, x, 700, 560, 'gravure-mauve-clair', .6, 110)}${cerne(rect(x - 150, 640, 300, 34), 'gravure-pierre', 5)}${cerne(rect(x - 180, 672, 360, 34), 'gravure-pierre-ombre', 5)}
    ${[-112, 112].map((d) => poutre(x + d, 190, x + d, 612, 20)).join('')}${cerne(rect(x - 146, 160, 292, 36), 'gravure-laiton', 5)}${cerne(rect(x - 146, 606, 292, 36), 'gravure-laiton', 5)}${cerne(`M${x - 90} 200H${x + 90}Q${x + 92} 330 ${x + 14} 396V408Q${x + 92} 470 ${x + 90} 604H${x - 90}Q${x - 92} 470 ${x - 14} 408V396Q${x - 92} 330 ${x - 90} 200Z`, 'gravure-mer-ombre', 6)}
    ${plein(`M${x - 74} 290Q${x} 306 ${x + 74} 290Q${x + 60} 350 ${x} 396Q${x - 60} 350 ${x - 74} 290Z`, 'gravure-mauve-clair')}${trait(`M${x} 390V580`, 'gravure-mauve-clair', 6)}${plein(`M${x - 84} 600Q${x - 60} 530 ${x} 520T${x + 84} 600Z`, 'gravure-mauve-clair')}${trait(`M${x - 66} 220Q${x - 68} 300 ${x - 28} 352M${x - 66} 584Q${x - 68} 500 ${x - 30} 450`, 'gravure-os', 7, .7)}${crane(x, 158, 84)}${corbeau(x + 230, 560, 90, -1)}${cerne(rect(x + 170, 560, 120, 90), 'gravure-pierre-ombre', 5)}
    <g transform="translate(${x - 250} 690) rotate(-12)">${poutre(0, 0, 0, -520, 15)}${cerne('M-8 -500C60 -560 170 -540 220 -420C150 -480 70 -480 -4 -456Z', 'gravure-pierre-claire', 5)}</g>${[[-330, 720, 60], [-290, 744, 40], [320, 724, 56], [360, 748, 36], [-60, 760, 34], [70, 762, 40]].map(([d, b, h], k) => chandelle(`${id}-${k}`, x + d, b, h)).join('')}${poussieres(x, 380, 420, 280, 70, 'gravure-mauve-clair', 433)}`;
}

function bete(): string {
  const id = 'vent-bete', x = 1050, r = seedStream(441);
  const yeux = (a: number, b: number, e: number) => plein(`M${a - 20 * e} ${b}q${9 * e} ${-10 * e} ${16 * e} ${3 * e}q${-9 * e} ${6 * e} ${-16 * e} ${-3 * e}ZM${a + 20 * e} ${b}q${-9 * e} ${-10 * e} ${-16 * e} ${3 * e}q${9 * e} ${6 * e} ${16 * e} ${-3 * e}Z`, 'gravure-flamme');
  const tronc = (a: number, l: number, c: string) => cerne(`M${a - l} 900Q${a - l * .5} 640 ${a - l * .55} 300T${a - l * .5} -10H${a + l * .5}Q${a + l * .4} 400 ${a + l * .6} 640T${a + l * 1.1} 900Z`, c, 6) + trait(`M${a - l * .2} 20V640M${a + l * .15} 100V700`, 'gravure-encre', 5, .5);
  return `${embrase(id, 'gravure-encre', 'gravure-bois-ombre', 'gravure-bois-clair', x, 520, .1, 13)}${plein(rond(x, 300, 190), 'gravure-flamme', .85)}${plein(rond(x, 300, 166), 'gravure-or-clair', .5)}${[460, 620, 760, 1320, 1400, 1560].map((a, k) => tronc(a, 34 + (k % 3) * 16, k % 2 ? 'gravure-bois-ombre' : 'gravure-nuit')).join('')}${plein('M0 900V680Q500 630 1050 660T1600 650V900Z', 'gravure-bois-ombre')}${halo(`${id}-clairiere`, x, 640, 460, 'gravure-flamme', .5, 120)}
    ${poutre(x, 900, x, 300, 92)}${cerne(`M${x - 120} 420L${x - 150} 250Q${x - 96} 290 ${x - 60} 260H${x + 60}Q${x + 96} 290 ${x + 150} 250L${x + 120} 420Q${x + 60} 520 ${x} 540Q${x - 60} 520 ${x - 120} 420Z`, 'gravure-bois', 6)}${plein(`M${x - 104} 410L${x - 128} 290Q${x - 92} 310 ${x - 50} 282H${x - 8}V522Q${x - 62} 500 ${x - 104} 410Z`, 'gravure-bois-clair', .55)}${plein(`M${x - 84} 352L${x - 24} 380L${x - 72} 392ZM${x + 84} 352L${x + 24} 380L${x + 72} 392Z`, 'gravure-or-clair')}${cerne(`M${x - 44} 436H${x + 44}L${x + 30} 480H${x - 30}Z`, 'gravure-encre', 4)}${cerne(`M${x - 40} 438l10 24l10 -24ZM${x + 40} 438l-10 24l-10 -24Z`, 'gravure-os', 3)}${trait(`M${x - 100} 330L${x - 30} 352M${x + 100} 330L${x + 30} 352M${x} 300V420`, 'gravure-sang', 8)}
    ${cerne(rect(x - 74, 560, 148, 100), 'gravure-bois', 6)}${plein(rond(x - 34, 600, 15) + rond(x + 34, 600, 15), 'gravure-sang')}${trait(`M${x - 44} 636h88`, 'gravure-encre', 10)}${trait(`M${x - 140} 250C${x - 210} 210 ${x - 220} 130 ${x - 190} 70M${x + 140} 250C${x + 210} 210 ${x + 220} 130 ${x + 190} 70`, 'gravure-encre', 42)}${trait(`M${x - 140} 250C${x - 210} 210 ${x - 220} 130 ${x - 190} 70M${x + 140} 250C${x + 210} 210 ${x + 220} 130 ${x + 190} 70`, 'gravure-os', 28)}
    ${corbeau(x + 10, 262, 100, 1)}${[[540, 560, 1], [700, 610, 1.3], [1370, 590, 1.2], [1490, 520, 1], [830, 640, .8], [1260, 648, .8]].map(([a, b, e]) => halo(`${id}-y${a}`, a, b, 50 * e, 'gravure-flamme', .5) + yeux(a, b, e)).join('')}${[[-210, 720, 66], [-150, 744, 48], [200, 726, 60]].map(([d, b, l]) => crane(x + d, b, l)).join('')}
    ${Array.from({ length: 40 }, () => { const a = r() * 1600, b = 690 + r() * 190, h = 26 + r() * 40; return trait(`M${n(a)} ${n(b)}l${n(r() * 20 - 10)} ${n(-h)}M${n(a + 10)} ${n(b)}l${n(r() * 24)} ${n(-h * .8)}`, 'gravure-laiton', 4, .6); }).join('')}${poussieres(x, 420, 460, 240, 70, 'gravure-flamme', 443)}`;
}

function interdit(): string {
  const id = 'vent-interdit', x = 1050;
  const main = (s: 1 | -1) => `M${x + s * 30} 690C${x + s * 60} 560 ${x + s * 170} 560 ${x + s * 150} 420S${x + s * 250} 250 ${x + s * 190} 190M${x + s * 190} 190C${x + s * 180} 140 ${x + s * 130} 150 ${x + s * 140} 190`;
  return `${mur(-10, -10, 1620, 680, 54, 451, 'gravure-nuit')}${halo(`${id}-fond`, x, 420, 800, 'gravure-sang', .9)}${rayonnage(430, 120, 200, 100, 5, 453)}${rayonnage(1430, 120, 220, 100, 5, 457)}${tenture(740, 90, 120, 420, 'gravure-sang-ombre', trait('M-34 -30L34 30M34 -30L-34 30M0 -50V50M-50 0H50', 'gravure-flamme', 7))}${tenture(1350, 90, 120, 420, 'gravure-sang-ombre', trait('M-34 -30L34 30M34 -30L-34 30M0 -50V50M-50 0H50', 'gravure-flamme', 7))}
    ${paves(650, x, 'gravure-nuit', 'gravure-encre', .9)}${halo(`${id}-sol`, x, 720, 620, 'gravure-mauve-clair', .9, 170)}${pentacle(x, 720, 400, 7, 'gravure-mauve-clair')}${rai(`${id}-colonne`, x - 300, x + 300, 720, x - 190, x + 190, 0, 'gravure-mauve-clair', .55)}
    ${trait(main(1) + main(-1), 'gravure-encre', 52)}${trait(main(1) + main(-1), 'gravure-mauve', 30, .8)}${cerne(`M${x - 120} 400Q${x - 130} 250 ${x - 70} 210L${x - 120} 90L${x - 20} 180H${x + 20}L${x + 120} 90L${x + 70} 210Q${x + 130} 250 ${x + 120} 400Q${x + 60} 480 ${x} 484T${x - 120} 400Z`, 'gravure-encre', 7)}${plein(`M${x - 84} 300L${x - 20} 330L${x - 66} 346ZM${x + 84} 300L${x + 20} 330L${x + 66} 346Z`, 'gravure-flamme')}${trait(`M${x - 56} 410Q${x} 450 ${x + 56} 410M${x - 36} 420v14M${x - 12} 428v16M${x + 12} 428v16M${x + 36} 420v14`, 'gravure-sang', 7)}
    ${cerne(trace([[x - 84, 700], [x - 60, 620], [x + 60, 620], [x + 84, 700]]), 'gravure-bois', 5)}${cerne(`M${x - 84} 622Q${x - 40} 590 ${x} 614Q${x + 40} 590 ${x + 84} 622L${x + 74} 634Q${x + 40} 608 ${x} 630Q${x - 40} 608 ${x - 74} 634Z`, 'gravure-os', 4)}${[[-400, 720, 62], [-290, 640, 44], [290, 640, 44], [400, 720, 62], [-200, 810, 70], [200, 810, 70]].map(([d, b, h], k) => chandelle(`${id}-${k}`, x + d, b, h)).join('')}${crane(x - 320, 800, 62)}${crane(x + 330, 804, 56)}${poussieres(x, 420, 380, 300, 90, 'gravure-mauve-clair', 461)}`;
}

/** La famille « vent » : où s'étudie chaque domaine de la magie. */
export const couches: FamilleDeCouches = [
  {
    id: 'vent-feu',
    label: 'Le brasier dans le quartier brûlé',
    svg: gravure('vent-feu', feu()),
  },
  {
    id: 'vent-lumiere',
    label: 'La pyramide et son rayon',
    svg: gravure('vent-lumiere', lumiere()),
  },
  {
    id: 'vent-metal',
    label: 'Le creuset d’or',
    svg: gravure('vent-metal', metal()),
  },
  {
    id: 'vent-vie',
    label: 'L’arbre à la source',
    svg: gravure('vent-vie', vie()),
  },
  {
    id: 'vent-cieux',
    label: 'L’observatoire sous les constellations',
    svg: gravure('vent-cieux', cieux()),
  },
  {
    id: 'vent-ombres',
    label: 'La silhouette dans la brume',
    svg: gravure('vent-ombres', ombres()),
  },
  {
    id: 'vent-mort',
    label: 'Le sablier des catacombes',
    svg: gravure('vent-mort', mort()),
  },
  {
    id: 'vent-bete',
    label: 'Le totem et les yeux du bois',
    svg: gravure('vent-bete', bete()),
  },
  {
    id: 'vent-interdit',
    label: 'Le cercle que l’on ne trace pas',
    svg: gravure('vent-interdit', interdit()),
  },
];
