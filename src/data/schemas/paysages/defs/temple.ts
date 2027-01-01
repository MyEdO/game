import type { FamilleDeCouches } from '../types';
import { seedStream } from '../../../../lib/hash';
import { n, sapin } from '../formes';
import {
  cerne,
  chandelle,
  ciel,
  corbeau,
  crane,
  embrase,
  flamme,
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
  toile,
  toits,
  trace,
  trait,
} from '../gravure';
import { arbre, colonne, montagne, nappe, nef, ogive, pierreLevee, rayonnage, tenture, verriere } from '../mobilier';

const sol = (cle: string, y: number, x: number, lueur: string, force = .45) => `${paves(y, x, 'gravure-pierre-ombre', 'gravure-encre', .7)}${halo(`${cle}-sol`, x, y + 60, 620, lueur, force, 120)}`;
/** La comète à deux queues, son cœur en `(x, y)`. */
const cometeJumelle = (x: number, y: number, h: number) => cerne(`M${n(x)} ${n(y + h * .2)}L${n(x - h * .16)} ${n(y - h * .02)}C${n(x - h * .2)} ${n(y - h * .4)} ${n(x - h * .42)} ${n(y - h * .6)} ${n(x - h * .36)} ${n(y - h)}C${n(x - h * .2)} ${n(y - h * .7)} ${n(x - h * .04)} ${n(y - h * .5)} ${n(x)} ${n(y - h * .22)}C${n(x + h * .04)} ${n(y - h * .5)} ${n(x + h * .2)} ${n(y - h * .7)} ${n(x + h * .36)} ${n(y - h)}C${n(x + h * .42)} ${n(y - h * .6)} ${n(x + h * .2)} ${n(y - h * .4)} ${n(x + h * .16)} ${n(y - h * .02)}Z`, 'gravure-or', 4) + plein(rond(x, y, h * .09), 'gravure-or-clair');

function sigmar(): string {
  const id = 'temple-sigmar', x = 1040;
  return `${nef(id, x, 211)}${verriere(id, x, 500, 250, 470, ['gravure-or', 'gravure-sang', 'gravure-flamme', 'gravure-or-clair', 'gravure-ciel'], 5)}${plein(rond(x, 232, 84), 'gravure-encre', .8)}${cometeJumelle(x, 262, 120)}
    ${rai(`${id}-rai`, x - 110, x + 110, 300, x - 380, x + 380, 860, 'gravure-or-clair', .3)}${sol(id, 640, x, 'gravure-or')}
    ${[[-300, 1], [300, 1]].map(([d]) => tenture(x + d, 130, 120, 330, 'gravure-sang', cometeJumelle(0, 30, 90))).join('')}
    ${[0, 1, 2, 3].map((k) => cerne(rect(x - 260 + k * 26, 668 - k * 24, 520 - k * 52, 26), 'gravure-pierre', 4) + plein(rect(x - 70, 670 - k * 24, 140, 22), 'gravure-sang')).join('')}
    ${cerne(rect(x - 110, 500, 220, 96), 'gravure-pierre-claire', 5)}${plein(rect(x - 100, 506, 200, 10), 'gravure-os')}
    <g transform="translate(${x} 506)">${cerne(rect(-13, -250, 26, 250), 'gravure-bois')}${trait('M-13 -200L13 -180M-13 -150L13 -130M-13 -100L13 -80M-13 -50L13 -30', 'gravure-laiton', 7)}${cerne(trace([[-108, -330], [-78, -346], [78, -346], [108, -330], [108, -246], [78, -230], [-78, -230], [-108, -246]]), 'gravure-laiton', 5)}${plein(trace([[-100, -326], [-76, -338], [10, -338], [-8, -290], [-100, -290]]), 'gravure-or-clair', .8)}${trait('M-62 -346V-230M62 -346V-230', 'gravure-encre', 5)}${cerne(rond(0, -288, 26), 'gravure-sang', 4)}</g>
    ${[-200, -165, 165, 200].map((d, k) => chandelle(`${id}-${k}`, x + d, 640, 54 - (k % 2) * 14)).join('')}${poussieres(x, 360, 420, 300, 70, 'gravure-or-clair', 31)}`;
}

function ulric(): string {
  const id = 'temple-ulric', x = 1040, r = seedStream(41);
  const loup = (s: 1 | -1) => `<g transform="translate(${x + s * 300} 640) scale(${-s} 1)">${cerne('M-70 0L-76 -96Q-70 -150 -26 -184L-34 -236L2 -214L34 -240L40 -200L96 -168L92 -146L46 -138Q34 -96 52 -60L50 0Z', 'gravure-pierre', 5)}${plein('M-60 -6L-66 -96Q-58 -146 -14 -180L-20 -214L4 -200L10 -150Q-20 -110 -22 -6Z', 'gravure-pierre-claire', .7)}${plein(rond(34, -182, 6), 'gravure-lune')}${cerne(rect(-90, 0, 170, 40), 'gravure-pierre-ombre', 5)}</g>`;
  const neige = Array.from({ length: 130 }, () => plein(rond(r() * 1600, r() * 860, 1.5 + r() * 4), 'gravure-os', .3 + r() * .6)).join('');
  return `${ciel(id, 'gravure-pierre', 43)}${montagne(1330, 120, 620, 700, 'gravure-nuit', 'gravure-pierre', 'gravure-os')}${montagne(700, 190, 560, 700, 'gravure-pierre-ombre', 'gravure-pierre', 'gravure-os')}
    ${halo(`${id}-feu`, x, 360, 620, 'gravure-lune', .85)}${colonne(x - 190, 130, 640, 62)}${colonne(x + 190, 130, 640, 62)}${cerne(trace([[x - 270, 108], [x, 20], [x + 270, 108], [x + 270, 140], [x - 270, 140]]), 'gravure-pierre')}${trait(`M${x - 250} 126H${x + 250}`, 'gravure-pierre-claire', 7)}${cerne(`M${x - 34} 112L${x - 44} 62L${x - 18} 78L${x} 60L${x + 18} 78L${x + 44} 62L${x + 34} 112Z`, 'gravure-pierre-claire', 4)}
    ${plein(`M0 900V640Q400 606 800 632T1600 622V900Z`, 'gravure-pierre-claire')}${plein('M0 900V700Q420 650 860 690T1600 670V900Z', 'gravure-pierre', .9)}
    ${plein(`M${x} 170C${x + 40} 280 ${x + 130} 330 ${x + 96} 470Q${x + 70} 560 ${x} 562T${x - 96} 470C${x - 130} 370 ${x - 60} 350 ${x - 50} 260C${x - 26} 310 ${x - 20} 250 ${x} 170Z`, 'gravure-mer-claire', .95)}${plein(`M${x + 6} 300C${x + 26} 370 ${x + 76} 400 ${x + 56} 490Q${x + 40} 548 ${x} 550T${x - 56} 490C${x - 66} 430 ${x - 20} 410 ${x + 6} 300Z`, 'gravure-os')}
    ${cerne(`M${x - 130} 540H${x + 130}L${x + 84} 606H${x + 40}L${x + 54} 650H${x - 54}L${x - 40} 606H${x - 84}Z`, 'gravure-fer', 6)}${plein(`M${x - 120} 546H${x - 20}L${x - 30} 600H${x - 80}Z`, 'gravure-pierre-claire', .7)}${loup(-1)}${loup(1)}${neige}`;
}

function shallya(): string {
  const id = 'temple-shallya', x = 1040;
  const colombe = (a: number, b: number, l: number, s: 1 | -1) => `<g transform="translate(${a} ${b}) scale(${n(s * l / 10) } ${n(l / 10)})">${'<path d="M0 0C3 -2 5 -2 7 -4L10 -4.4L8 -2.6C7 1 4 3 0 3L-7 4L-3 1C-6 -1 -7 -5 -6 -10C-3 -8 -1 -5 0 0ZM0 0C2 -4 1 -8 3 -11C5 -8 5 -4 3.4 -1.4Z" fill="var(--gravure-os)" stroke="var(--gravure-encre)" stroke-width=".5" stroke-linejoin="round"/>'}</g>`;
  const baie = (a: number, k: number) => cerne(ogive(a, 560, 150, 330), 'gravure-pierre-claire', 6) + cerne(ogive(a, 560, 118, 296), 'gravure-mer', 5) + plein(ogive(a, 560, 110, 180), 'gravure-or-clair', .5) + trait(`M${a} 560V264M${a - 59} 430H${a + 59}`, 'gravure-pierre-claire', 6) + plein(rect(a - 92, 560, 184, 16), k % 2 ? 'gravure-pierre-claire' : 'gravure-pierre');
  const lit = (a: number, b: number, l: number) => cerne(rect(a, b - 50, 16, 86), 'gravure-bois', 3) + cerne(rect(a + l, b - 24, 14, 60), 'gravure-bois', 3) + cerne(rect(a + 12, b - 14, l, 30), 'gravure-os', 4) + cerne(`M${a + l * .3} ${b - 16}Q${a + l * .6} ${b - 44} ${a + l + 6} ${b - 18}V${b + 14}H${a + l * .3}Z`, 'gravure-mer-claire', 4) + cerne(`M${a + 18} ${b - 14}q10 -24 36 -18t28 18Z`, 'gravure-os', 3);
  return `${mur(-10, -10, 1620, 680, 58, 221, 'gravure-pierre')}${[640, 840, 1240, 1440].map(baie).join('')}${halo(`${id}-jour`, x, 260, 700, 'gravure-or-clair', .5)}
    ${cerne(ogive(x, 640, 220, 560), 'gravure-pierre-claire', 6)}${cerne(ogive(x, 640, 180, 512), 'gravure-mer-ombre', 5)}${halo(`${id}-niche`, x, 360, 260, 'gravure-or-clair', .8)}
    ${cerne(`M${x - 66} 640L${x - 48} 400Q${x - 74} 360 ${x - 40} 318L${x - 30} 290Q${x} 262 ${x + 30} 290L${x + 40} 318Q${x + 74} 360 ${x + 48} 400L${x + 66} 640Z`, 'gravure-os', 5)}${cerne(`M${x - 34} 290Q${x - 38} 216 ${x} 212T${x + 34} 290Q${x} 312 ${x - 34} 290Z`, 'gravure-pierre-claire', 5)}${plein(rond(x, 262, 20, 26), 'gravure-os')}${trait(`M${x - 20} 400L${x - 34} 636M${x + 6} 420V636M${x + 30} 400L${x + 42} 636`, 'gravure-pierre', 5)}${cerne(`M${x - 6} 372C${x - 40} 334 ${x - 30} 316 ${x} 340C${x + 30} 316 ${x + 40} 334 ${x + 6} 372L${x} 380Z`, 'gravure-sang', 3)}
    ${rai(`${id}-rai`, x - 90, x + 90, 120, x - 320, x + 320, 860, 'gravure-or-clair', .35)}${sol(id, 640, x, 'gravure-or-clair', .5)}${lit(560, 660, 190)}${lit(1290, 660, 190)}${lit(470, 760, 230)}${lit(1370, 770, 230)}
    ${colombe(900, 180, 62, 1)}${colombe(1190, 130, 74, -1)}${colombe(1310, 260, 44, -1)}${colombe(760, 130, 40, 1)}${poussieres(x, 320, 420, 280, 70, 'gravure-os', 47)}`;
}

function verena(): string {
  const id = 'temple-verena', x = 1040;
  return `${planchesDeFond()}${rayonnage(430, 70, 200, 94, 6, 51)}${rayonnage(680, 70, 170, 94, 6, 53)}${rayonnage(1230, 70, 170, 94, 6, 57)}${rayonnage(1450, 70, 200, 94, 6, 59)}
    ${cerne(ogive(x, 640, 300, 620), 'gravure-pierre', 7)}${cerne(ogive(x, 640, 256, 570), 'gravure-nuit', 5)}${plein(rond(x, 210, 74), 'gravure-lune')}${halo(`${id}-lune`, x, 210, 430, 'gravure-lune', .75)}
    ${sol(id, 640, x, 'gravure-lune', .4)}${cerne(rect(x - 120, 600, 240, 70), 'gravure-pierre', 5)}${cerne(rect(x - 90, 570, 180, 34), 'gravure-pierre-claire', 5)}
    ${cerne(trace([[x - 11, 572], [x - 15, 290], [x, 262], [x + 15, 290], [x + 11, 572]]), 'gravure-pierre-claire', 4)}${trait(`M${x} 290V560`, 'gravure-fer', 4)}${cerne(rect(x - 54, 420, 108, 16), 'gravure-laiton', 4)}
    ${trait(`M${x - 170} 356Q${x} 300 ${x + 170} 356`, 'gravure-encre', 18)}${trait(`M${x - 170} 356Q${x} 300 ${x + 170} 356`, 'gravure-or', 10)}${[-1, 1].map((s) => trait(`M${x + s * 168} 356L${x + s * 218} 470M${x + s * 168} 356L${x + s * 118} 470`, 'gravure-laiton', 4) + cerne(`M${x + s * 168 - 62} 470H${x + s * 168 + 62}Q${x + s * 168 + 44} 512 ${x + s * 168} 512T${x + s * 168 - 62} 470Z`, 'gravure-or', 4)).join('')}
    <g transform="translate(${x} 282)">${cerne('M-46 0Q-62 -70 -40 -116L-50 -148L-20 -130H20L50 -148L40 -116Q62 -70 46 0Q0 22 -46 0Z', 'gravure-bois', 5)}${plein('M-28 -6Q-40 -60 0 -78Q40 -60 28 -6Q0 8 -28 -6Z', 'gravure-os', .85)}${trait('M-16 -52l8 8l8 -8l8 8l8 -8M-16 -32l8 8l8 -8l8 8l8 -8', 'gravure-bois', 4)}${cerne(rond(-20, -104, 18) + rond(20, -104, 18), 'gravure-or-clair', 4)}${plein(rond(-20, -104, 8) + rond(20, -104, 8), 'gravure-encre')}${cerne('M-7 -96L0 -80L7 -96Z', 'gravure-flamme', 3)}</g>
    ${chandelle(`${id}-a`, x - 210, 690, 60)}${chandelle(`${id}-b`, x + 214, 690, 50)}${poussieres(x, 340, 380, 260, 60, 'gravure-lune', 61)}`;
}
const planchesDeFond = () => mur(-10, -10, 1620, 680, 54, 229, 'gravure-pierre-ombre');

function morr(): string {
  const id = 'temple-morr', x = 1050, r = seedStream(71);
  const roses = (x0: number, x1: number, y: number, k: number) => Array.from({ length: k }, () => { const a = x0 + r() * (x1 - x0), b = y + r() * 60, q = 9 + r() * 9; return trait(`M${n(a)} ${n(b)}q${n(r() * 16 - 8)} 30 ${n(r() * 20 - 10)} 64`, 'gravure-feuille-ombre', 5) + cerne(rond(a, b, q), 'gravure-mauve', 3) + trait(`M${n(a - q * .5)} ${n(b)}a${n(q * .5)} ${n(q * .5)} 0 1 1 ${n(q)} 0a${n(q * .3)} ${n(q * .3)} 0 1 1 ${n(-q * .6)} 0`, 'gravure-encre', 2.5); }).join('');
  const stele = (a: number, b: number, l: number, t: number) => `<g transform="translate(${a} ${b}) rotate(${t})">${cerne(ogive(0, 0, l, l * 1.6), 'gravure-pierre')}${plein(ogive(-l * .12, -4, l * .6, l * 1.4), 'gravure-pierre-claire', .4)}</g>`;
  return `${ciel(id, 'gravure-mauve', 73)}${halo(`${id}-lune`, x, 300, 560, 'gravure-mauve-clair', .7)}${plein(rond(x, 286, 128), 'gravure-lune')}${plein(rond(x - 40, 260, 20) + rond(x + 44, 320, 15), 'gravure-ciel', .25)}
    ${[520, 620, 1480, 1580, 410, 1390, 700].map((a, k) => plein(sapin(a, 640, 300 + (k % 3) * 70, r), 'gravure-nuit')).join('')}${plein('M0 900V640Q500 590 1050 632T1600 620V900Z', 'gravure-nuit')}
    ${plein(`M${x - 90} 640H${x + 90}L${x + 330} 900H${x - 330}Z`, 'gravure-pierre-ombre')}${trait(`M${x - 130} 690H${x + 130}M${x - 180} 740H${x + 180}M${x - 250} 810H${x + 250}M${x - 20} 640L${x - 60} 900M${x + 30} 640L${x + 90} 900`, 'gravure-encre', 4, .6)}
    ${colonne(x - 170, 150, 660, 78, 'gravure-nuit', 'gravure-pierre')}${colonne(x + 170, 150, 660, 78, 'gravure-pierre-ombre', 'gravure-pierre-claire')}${cerne(rect(x - 262, 74, 524, 56), 'gravure-pierre-ombre', 6)}${plein(rect(x - 254, 80, 508, 12), 'gravure-pierre', .9)}${trait(`M${x - 90} 104H${x + 90}M${x - 60} 104v14M${x} 104v14M${x + 60} 104v14`, 'gravure-pierre-claire', 4, .6)}
    ${corbeau(x + 30, 72, 84, -1)}${corbeau(x + 196, 72, 60, -1)}${stele(660, 660, 90, -6)}${stele(790, 690, 76, 5)}${stele(1340, 676, 96, 4)}${stele(1470, 700, 84, -5)}${stele(520, 700, 80, 7)}
    ${roses(430, x - 220, 690, 34)}${roses(x + 230, 1600, 690, 34)}${chandelle(`${id}-a`, x - 110, 690, 44)}${chandelle(`${id}-b`, x + 116, 690, 44)}${nappe(x, 640, 1100, 'gravure-mauve-clair', .1, 79)}`;
}

function taal(): string {
  const id = 'temple-taal', x = 1060, r = seedStream(83);
  const bois = (s: 1 | -1) => `M${x + s * 26} 300C${x + s * 70} 260 ${x + s * 100} 250 ${x + s * 130} 170M${x + s * 74} 262C${x + s * 110} 270 ${x + s * 170} 250 ${x + s * 200} 190M${x + s * 110} 236C${x + s * 96} 190 ${x + s * 90} 170 ${x + s * 70} 130M${x + s * 128} 180C${x + s * 150} 150 ${x + s * 150} 120 ${x + s * 146} 90`;
  return `${embrase(id, 'gravure-mer-ombre', 'gravure-feuille-ombre', 'gravure-feuille-claire', x, 380, .1, 15)}${montagne(1380, 130, 480, 680, 'gravure-mer-ombre', 'gravure-mer')}${montagne(720, 170, 460, 680, 'gravure-mer-ombre', 'gravure-mer')}
    ${Array.from({ length: 26 }, (_, k) => plein(sapin(380 + k * 52 + r() * 20, 640 + r() * 20, 190 + r() * 150, r), k % 2 ? 'gravure-feuille-ombre' : 'gravure-nuit', .95)).join('')}${halo(`${id}-clairiere`, x, 470, 420, 'gravure-or-clair', .7)}
    ${plein('M0 900V660Q480 610 1060 640T1600 640V900Z', 'gravure-feuille-ombre')}${plein('M500 900Q640 690 1060 672T1600 760V900Z', 'gravure-feuille', .8)}
    ${pierreLevee(x, 660, 190, 330)}${cerne(`M${x - 40} 300Q${x - 50} 380 ${x - 22} 430L${x} 452L${x + 22} 430Q${x + 50} 380 ${x + 40} 300Q${x} 272 ${x - 40} 300Z`, 'gravure-os', 5)}${plein(rond(x - 20, 350, 11, 14) + rond(x + 20, 350, 11, 14) + `M${x - 9} 436l9 -26l9 26Z`, 'gravure-encre')}
    ${trait(bois(-1) + bois(1), 'gravure-encre', 24)}${trait(bois(-1) + bois(1), 'gravure-os', 14)}${arbre(470, 720, 560, 89)}${arbre(1560, 730, 600, 97)}
    ${[[820, 700, 74], [920, 724, 50], [1240, 716, 84], [1350, 742, 54]].map(([a, b, h], k) => pierreLevee(a, b, h * .7, h, k % 2 ? 6 : -5)).join('')}${chandelle(`${id}-a`, x - 130, 690, 40)}${chandelle(`${id}-b`, x + 134, 690, 46)}${poussieres(x, 420, 460, 260, 80, 'gravure-or-clair', 101)}`;
}

function rhya(): string {
  const id = 'temple-rhya', x = 1060, r = seedStream(103);
  const epis = (y: number, h: number, pas: number, c: string) => trait(Array.from({ length: Math.ceil(1640 / pas) }, (_, k) => { const a = k * pas + r() * pas, hh = h * (.75 + r() * .4), p = r() * 16 - 8; return `M${n(a)} ${y + 70}Q${n(a + p * .3)} ${n(y - hh * .5)} ${n(a + p)} ${n(y - hh)}M${n(a + p - 5)} ${n(y - hh + 8)}l5 -14l5 14M${n(a + p - 6)} ${n(y - hh + 20)}l6 -10l6 10`; }).join(''), c, 4);
  const trilithe = (a: number, b: number, e: number) => pierreLevee(a - 62 * e, b, 52 * e, 210 * e) + pierreLevee(a + 62 * e, b, 52 * e, 206 * e) + cerne(trace([[a - 104 * e, b - 200 * e], [a - 90 * e, b - 242 * e], [a + 96 * e, b - 236 * e], [a + 104 * e, b - 200 * e]]), 'gravure-pierre', 5) + plein(trace([[a - 94 * e, b - 224 * e], [a - 88 * e, b - 236 * e], [a + 90 * e, b - 230 * e], [a + 94 * e, b - 222 * e]]), 'gravure-pierre-claire', .8);
  return `${embrase(id, 'gravure-ciel', 'gravure-sang', 'gravure-flamme', x, 500, .18, 17)}${plein(rond(x, 470, 130), 'gravure-or-clair')}${plein('M0 900V590Q300 520 640 560T1200 540T1600 560V900Z', 'gravure-feuille-ombre', .85)}${plein('M0 900V640Q400 590 900 612T1600 606V900Z', 'gravure-feuille')}
    ${trilithe(700, 640, .9)}${trilithe(1420, 640, .9)}${trilithe(x, 660, 1.5)}${pierreLevee(880, 650, 46, 120, -4)}${pierreLevee(1250, 650, 46, 130, 5)}
    ${cerne(rect(x - 74, 618, 148, 44), 'gravure-pierre-claire', 5)}${cerne(`M${x - 54} 620Q${x - 40} 584 ${x} 582T${x + 54} 620Z`, 'gravure-laiton', 4)}${[[-30, 592, 15, 'gravure-sang'], [2, 582, 17, 'gravure-feuille-claire'], [32, 594, 15, 'gravure-flamme'], [-12, 600, 12, 'gravure-mauve']].map(([a, b, q, c]) => cerne(rond(x + Number(a), Number(b), Number(q)), String(c), 3)).join('')}
    ${epis(700, 74, 17, 'gravure-laiton')}${epis(790, 92, 19, 'gravure-or')}${arbre(480, 690, 420, 107)}${poussieres(x, 420, 560, 240, 80, 'gravure-or-clair', 109)}`;
}

function manann(): string {
  const id = 'temple-manann', x = 1040, r = seedStream(113);
  const vague = (y: number, h: number, l: number, c: string, e: string) => {
    let d = `M-20 900V${y}`, m = '';
    for (let a = -20; a < 1620; a += l) { const q = h * (.7 + r() * .5); d += `C${n(a + l * .3)} ${n(y - q * .2)} ${n(a + l * .4)} ${n(y - q)} ${n(a + l * .66)} ${n(y - q)}C${n(a + l * .5)} ${n(y - q * .6)} ${n(a + l * .7)} ${n(y)} ${n(a + l)} ${y}`; m += `M${n(a + l * .18)} ${n(y - q * .22)}C${n(a + l * .34)} ${n(y - q * .4)} ${n(a + l * .42)} ${n(y - q)} ${n(a + l * .66)} ${n(y - q)}`; }
    return cerne(`${d}V900Z`, c, 5) + trait(m, e, 9);
  };
  return `${ciel(id, 'gravure-mer', 127)}${halo(`${id}-eclair`, 1330, 180, 420, 'gravure-mer-claire', .6)}${trait('M1400 0L1350 110L1390 120L1310 260L1340 268L1290 380', 'gravure-os', 8)}${trait('M1350 110L1290 170L1300 220M1310 260L1250 310', 'gravure-os', 4)}
    ${nappe(700, 130, 900, 'gravure-pierre', .5, 131)}${nappe(1300, 90, 800, 'gravure-pierre-ombre', .9, 137)}${vague(520, 60, 190, 'gravure-mer-ombre', 'gravure-mer')}
    ${cerne(trace([[x - 250, 700], [x - 220, 560], [x - 130, 520], [x - 60, 470], [x + 80, 476], [x + 150, 530], [x + 240, 570], [x + 270, 700]]), 'gravure-pierre-ombre', 6)}${plein(trace([[x - 210, 600], [x - 190, 566], [x - 120, 530], [x - 54, 480], [x + 10, 480], [x - 60, 560], [x - 90, 640]]), 'gravure-pierre', .8)}
    ${cerne(`M${x - 52} 480L${x - 44} 300Q${x - 84} 260 ${x - 54} 214L${x - 40} 180H${x + 40}L${x + 54} 214Q${x + 84} 260 ${x + 44} 300L${x + 52} 480Z`, 'gravure-pierre', 5)}${plein(`M${x - 42} 474L${x - 34} 300Q${x - 68} 258 ${x - 44} 218L${x - 30} 190H${x - 4}L${x - 8} 474Z`, 'gravure-pierre-claire', .6)}${cerne(`M${x - 34} 186Q${x - 40} 110 ${x} 106T${x + 34} 186Q${x + 24} 250 ${x} 262T${x - 34} 186Z`, 'gravure-pierre-claire', 5)}${trait(`M${x - 20} 196Q${x - 12} 240 ${x} 250M${x + 20} 196Q${x + 12} 240 ${x} 250M${x} 196V250`, 'gravure-pierre', 5)}${cerne(`M${x - 40} 126L${x - 52} 66L${x - 26} 92L${x - 16} 54L${x} 88L${x + 16} 54L${x + 26} 92L${x + 52} 66L${x + 40} 126Z`, 'gravure-or', 4)}
    ${trait(`M${x + 96} 470L${x + 104} 90`, 'gravure-encre', 20)}${trait(`M${x + 96} 470L${x + 104} 90`, 'gravure-laiton', 12)}${cerne(`M${x + 54} 130L${x + 50} 40L${x + 68} 74V112H${x + 96}V60L${x + 105} 14L${x + 114} 60V112H${x + 142}V74L${x + 160} 40L${x + 156} 130Z`, 'gravure-or', 4)}${trait(`M${x + 44} 262L${x + 98} 270`, 'gravure-pierre-claire', 26)}
    ${vague(640, 110, 290, 'gravure-mer', 'gravure-mer-claire')}${vague(760, 130, 370, 'gravure-mer-ombre', 'gravure-mer-claire')}${poussieres(x, 560, 560, 120, 90, 'gravure-os', 139)}`;
}

function myrmidia(): string {
  const id = 'temple-myrmidia', x = 1050;
  const javelot = (a: number, b: number, t: number) => `<g transform="translate(${a} ${b}) rotate(${t})">${cerne(rect(-5, -330, 10, 330), 'gravure-bois-clair', 3)}${cerne(trace([[-17, -326], [0, -404], [17, -326]]), 'gravure-pierre-claire', 3)}</g>`;
  return `${embrase(id, 'gravure-mer', 'gravure-flamme', 'gravure-or-clair', x, 560, .22, 19)}${montagne(1400, 300, 420, 640, 'gravure-bois', 'gravure-bois-clair')}${montagne(620, 330, 420, 640, 'gravure-bois', 'gravure-bois-clair')}
    ${[-380, -230, 230, 380].map((d) => colonne(x + d, 190, 650, 58, 'gravure-os', 'gravure-os')).join('')}${cerne(trace([[x - 470, 168], [x, 20], [x + 470, 168]]), 'gravure-os', 6)}${cerne(trace([[x - 360, 152], [x, 44], [x + 360, 152]]), 'gravure-sang', 4)}${cerne(rect(x - 480, 160, 960, 30), 'gravure-pierre-claire', 5)}
    <g transform="translate(${x} 104)">${cerne('M0 34L-20 8L-96 18L-130 -14L-60 -14L-104 -34L-40 -30L-14 -40L0 -58L14 -40L40 -30L104 -34L60 -14L130 -14L96 18L20 8Z', 'gravure-or', 4)}</g>${sol(id, 650, x, 'gravure-or-clair', .6)}
    ${[0, 1, 2].map((k) => cerne(rect(x - 210 + k * 30, 690 - k * 26, 420 - k * 60, 28), 'gravure-os', 4)).join('')}${javelot(x - 40, 640, -22)}${javelot(x + 40, 640, 22)}
    ${cerne(rond(x, 480, 148), 'gravure-laiton', 6)}${cerne(rond(x, 480, 122), 'gravure-sang', 4)}<path d="${rond(x, 480, 104)}" fill="none" stroke="var(--gravure-or)" stroke-width="5"/>${Array.from({ length: 16 }, (_, k) => { const a = k / 16 * Math.PI * 2, e = .12; return plein(trace([[x + Math.cos(a - e) * 56, 480 + Math.sin(a - e) * 56], [x + Math.cos(a) * (k % 2 ? 84 : 100), 480 + Math.sin(a) * (k % 2 ? 84 : 100)], [x + Math.cos(a + e) * 56, 480 + Math.sin(a + e) * 56]]), 'gravure-or'); }).join('')}${cerne(rond(x, 480, 52), 'gravure-or-clair', 4)}
    ${tenture(x - 306, 215, 84, 300, 'gravure-mer')}${tenture(x + 306, 215, 84, 300, 'gravure-mer')}${[-170, 170].map((d, k) => cerne(`M${x + d - 34} 628H${x + d + 34}L${x + d + 18} 690H${x + d - 18}Z`, 'gravure-laiton', 4) + halo(`${id}-${k}`, x + d, 590, 120, 'gravure-flamme', .6) + flamme(x + d, 632, 90)).join('')}`;
}

function ranald(): string {
  const id = 'temple-ranald', x = 1060;
  const pignon = (a: number, l: number, y: number, h: number, c: string, t: string, k: number) => cerne(rect(a, y, l, 900 - y), c, 5) + cerne(trace([[a - 22, y + 6], [a + l / 2, y - h], [a + l + 22, y + 6]]), t, 5) + trait(Array.from({ length: 5 }, (_, j) => `M${n(a + l / 2 - (l / 2 + 18) * (j + 1) / 5.5)} ${n(y - h + h * (j + 1) / 5.5)}H${n(a + l / 2 + (l / 2 + 18) * (j + 1) / 5.5)}`).join(''), 'gravure-encre', 3, .55) + poutre(a + 6, y + 30, a + l - 6, y + 30, 12) + [.2, .6].map((u, j) => cerne(rect(a + l * u, y + 60, l * .2, 66), (j + k) % 2 ? 'gravure-flamme' : 'gravure-encre', 4) + trait(`M${n(a + l * (u + .1))} ${y + 60}v66`, 'gravure-bois', 4)).join('');
  const piece = (a: number, b: number, q: number) => cerne(rond(a, b, q, q * .9), 'gravure-or', 3) + trait(`M${n(a - q * .4)} ${n(b + q * .4)}L${n(a + q * .4)} ${n(b - q * .4)}M${n(a - q * .4)} ${n(b - q * .4)}L${n(a + q * .4)} ${n(b + q * .4)}`, 'gravure-bois', q * .2);
  return `${ciel(id, 'gravure-pierre', 151)}${halo(`${id}-lune`, x, 270, 620, 'gravure-lune', .8)}${plein(rond(x, 260, 190), 'gravure-lune')}${plein(rond(x - 70, 200, 28) + rond(x + 60, 300, 36) + rond(x + 10, 130, 16), 'gravure-ciel', .22)}${toits(600, 230, 153, 'gravure-ciel', .8)}
    ${pignon(440, 230, 520, 170, 'gravure-pierre-ombre', 'gravure-sang-ombre', 0)}${pignon(1390, 240, 470, 190, 'gravure-pierre-ombre', 'gravure-sang-ombre', 1)}${pignon(700, 210, 610, 150, 'gravure-pierre-ombre', 'gravure-nuit', 1)}
    ${cerne(trace([[x - 300, 900], [x - 240, 560], [x + 240, 560], [x + 300, 900]]), 'gravure-nuit', 6)}${trait(Array.from({ length: 8 }, (_, j) => `M${n(x - 244 - j * 8)} ${586 + j * 40}H${n(x + 244 + j * 8)}`).join(''), 'gravure-pierre', 4, .5)}${cerne(rect(x - 250, 544, 500, 20), 'gravure-pierre', 5)}${cerne(rect(x + 120, 440, 66, 110), 'gravure-pierre', 5)}${cerne(rect(x + 110, 428, 86, 16), 'gravure-pierre-claire', 4)}
    <g transform="translate(${x - 30} 546)">${cerne('M-62 0Q-84 -66 -46 -126Q-34 -148 -42 -186L-52 -238L-24 -214H10L36 -240L34 -186Q34 -160 20 -146Q56 -96 54 0Z', 'gravure-encre', 5)}${trait('M50 -6Q110 -8 104 -70T140 -130', 'gravure-encre', 22)}${trait('M-54 -10Q-72 -66 -38 -122', 'gravure-pierre', 4, .9)}${plein('M-30 -190q11 -12 22 0q-11 12 -22 0ZM6 -190q11 -12 22 0q-11 12 -22 0Z', 'gravure-or-clair')}${plein(rond(-19, -190, 3, 6) + rond(17, -190, 3, 6), 'gravure-encre')}</g>
    ${[[780, 640, 20], [830, 700, 24], [900, 620, 16], [1290, 650, 22], [1240, 720, 26], [1340, 740, 18], [1180, 640, 15]].map(([a, b, q]) => piece(a, b, q)).join('')}${poussieres(x, 300, 420, 220, 50, 'gravure-or-clair', 157)}`;
}

function araignee(): string {
  const id = 'temple-araignee', x = 1050, r = seedStream(163);
  const patte = (s: 1 | -1, k: number) => `M${x + s * 60} ${330 + k * 22}Q${x + s * (190 + k * 20)} ${130 + k * 76} ${x + s * (270 + k * 30)} ${240 + k * 84}T${x + s * (330 - k * 6)} ${470 + k * 66}`;
  const pattes = [0, 1, 2, 3].flatMap((k) => [patte(1, k), patte(-1, k)]).join('');
  return `${plein(rect(0, 0, 1600, 900), 'gravure-encre')}${halo(`${id}-fond`, x, 340, 800, 'gravure-mauve', .8)}${Array.from({ length: 30 }, () => { const a = r() * 1640, l = 30 + r() * 60, h = 90 + r() * 240; return cerne(trace([[a - l, -10], [a + l, -10], [a, h]]), r() < .5 ? 'gravure-nuit' : 'gravure-pierre-ombre', 4); }).join('')}
    ${[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => toile(x, 330, 620, a as 1, b as 1)).join('')}${toile(1600, 0, 420, -1, 1)}${trait(pattes, 'gravure-encre', 34)}${trait(pattes, 'gravure-pierre', 7, .7)}
    ${cerne(rond(x, 230, 130, 150), 'gravure-nuit', 7)}${plein(rond(x - 34, 186, 64, 84), 'gravure-mauve', .55)}${cerne(`M${x} 120L${x + 34} 180L${x} 240L${x - 34} 180Z`, 'gravure-sang', 4)}${cerne(rond(x, 400, 84, 74), 'gravure-nuit', 7)}${[[-44, 392, 11], [-20, 410, 15], [20, 410, 15], [44, 392, 11], [-26, 376, 8], [26, 376, 8]].map(([a, b, q]) => plein(rond(x + a, b, q), 'gravure-flamme') + plein(rond(x + a - q * .3, b - q * .3, q * .35), 'gravure-or-clair')).join('')}${cerne(`M${x - 30} 462Q${x - 44} 520 ${x - 12} 536L${x - 10} 470ZM${x + 30} 462Q${x + 44} 520 ${x + 12} 536L${x + 10} 470Z`, 'gravure-os', 4)}
    ${plein('M0 900V700Q500 640 1050 670T1600 660V900Z', 'gravure-nuit')}${[[820, 690, 60], [1270, 700, 66], [930, 730, 44], [1180, 740, 48]].map(([a, b, l]) => crane(a, b, l)).join('')}${[[700, 690, 90], [1400, 690, 100]].map(([a, b, h]) => cerne(rond(a, b - h, h * .42, h), 'gravure-pierre-claire', 5) + trait(`M${a - h * .4} ${b - h * 1.3}L${a + h * .36} ${b - h * .9}M${a - h * .4} ${b - h * .8}L${a + h * .36} ${b - h * .4}M${a + h * .3} ${b - h * 1.5}L${a - h * .4} ${b - h * 1.1}`, 'gravure-pierre', 5)).join('')}`;
}

function marais(): string {
  const id = 'temple-marais', x = 1050, r = seedStream(173);
  const mort = (a: number, b: number, h: number, s: 1 | -1) => { const d = `M${a} ${b}C${a + s * h * .06} ${n(b - h * .3)} ${a - s * h * .04} ${n(b - h * .5)} ${a + s * h * .05} ${n(b - h * .7)}M${n(a + s * h * .02)} ${n(b - h * .5)}C${n(a + s * h * .2)} ${n(b - h * .6)} ${n(a + s * h * .25)} ${n(b - h * .8)} ${n(a + s * h * .42)} ${n(b - h * .84)}M${n(a + s * h * .05)} ${n(b - h * .68)}C${n(a - s * h * .06)} ${n(b - h * .8)} ${n(a - s * h * .2)} ${n(b - h * .82)} ${n(a - s * h * .26)} ${n(b - h * .98)}M${n(a + s * h * .05)} ${n(b - h * .68)}L${n(a + s * h * .1)} ${n(b - h)}`; return trait(d, 'gravure-encre', h * .07) + trait(d, 'gravure-bois-ombre', h * .03); };
  const joncs = (y: number, k: number, h: number) => trait(Array.from({ length: k }, () => { const a = r() * 1600, hh = h * (.6 + r() * .6); return `M${n(a)} ${y}q${n(r() * 30 - 15)} ${n(-hh * .6)} ${n(r() * 40 - 20)} ${n(-hh)}`; }).join(''), 'gravure-feuille-ombre', 7);
  return `${ciel(id, 'gravure-feuille', 179)}${halo(`${id}-lueur`, x, 480, 620, 'gravure-feuille-claire', .6)}${[500, 640, 1420, 1540, 760, 1310].map((a, k) => mort(a, 600, 360 + (k % 3) * 60, k % 2 ? 1 : -1)).join('')}
    ${plein(rect(0, 590, 1600, 310), 'gravure-mer-ombre')}${plein(rect(0, 590, 1600, 310), 'gravure-feuille-ombre', .6)}${trait(Array.from({ length: 34 }, () => { const a = r() * 1600, b = 610 + r() * 260; return `M${n(a)} ${n(b)}h${n(40 + r() * 120)}`; }).join(''), 'gravure-feuille-claire', 4, .4)}
    ${cerne(`M${x - 190} 640Q${x - 100} 590 ${x} 590T${x + 200} 640Q${x} 690 ${x - 190} 640Z`, 'gravure-feuille-ombre', 5)}${pierreLevee(x, 640, 150, 330, 2)}${cerne(`M${x - 46} 400Q${x - 54} 340 ${x} 334T${x + 48} 400Q${x + 40} 444 ${x} 452T${x - 46} 400Z`, 'gravure-pierre', 4)}${plein(rond(x - 20, 388, 11) + rond(x + 20, 388, 11), 'gravure-feuille-claire')}${trait(`M${x - 24} 424Q${x} 438 ${x + 24} 424`, 'gravure-encre', 6)}
    ${[[860, 520], [930, 440], [1210, 500], [1270, 410], [760, 450], [1350, 540]].map(([a, b], k) => halo(`${id}-feu-${k}`, a, b, 80, 'gravure-mer-claire', .8) + plein(rond(a, b, 7), 'gravure-os')).join('')}${joncs(700, 50, 120)}${joncs(860, 60, 190)}${nappe(x, 590, 1500, 'gravure-os', .1, 181)}${nappe(x, 680, 1700, 'gravure-os', .08, 191)}`;
}

/** La famille « temple » : où se sert chaque dieu. */
export const couches: FamilleDeCouches = [
  {
    id: 'temple-sigmar',
    label: 'La nef au marteau',
    svg: gravure('temple-sigmar', sigmar()),
  },
  {
    id: 'temple-ulric',
    label: 'Le feu d’hiver entre les loups',
    svg: gravure('temple-ulric', ulric()),
  },
  {
    id: 'temple-shallya',
    label: 'L’hospice aux colombes',
    svg: gravure('temple-shallya', shallya()),
  },
  {
    id: 'temple-verena',
    label: 'La bibliothèque à la balance',
    svg: gravure('temple-verena', verena()),
  },
  {
    id: 'temple-morr',
    label: 'Le jardin des roses noires',
    svg: gravure('temple-morr', morr()),
  },
  {
    id: 'temple-taal',
    label: 'La clairière au cerf',
    svg: gravure('temple-taal', taal()),
  },
  {
    id: 'temple-rhya',
    label: 'Les pierres levées dans les blés',
    svg: gravure('temple-rhya', rhya()),
  },
  {
    id: 'temple-manann',
    label: 'Le roi des mers dans la tempête',
    svg: gravure('temple-manann', manann()),
  },
  {
    id: 'temple-myrmidia',
    label: 'Le fronton du Sud',
    svg: gravure('temple-myrmidia', myrmidia()),
  },
  {
    id: 'temple-ranald',
    label: 'Le chat sur les toits',
    svg: gravure('temple-ranald', ranald()),
  },
  {
    id: 'temple-araignee',
    label: 'La grotte aux toiles',
    svg: gravure('temple-araignee', araignee()),
  },
  {
    id: 'temple-marais',
    label: 'Les feux follets du marais',
    svg: gravure('temple-marais', marais()),
  },
];
