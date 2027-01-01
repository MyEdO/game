import type { FamilleDeCouches } from '../types';
import { seedStream } from '../../../../lib/hash';
import { crete, feuille, hauteurEn, massif, n, sapin } from '../formes';
import {
  cerne,
  ciel,
  corbeau,
  crane,
  embrase,
  flamme,
  grappe,
  gravats,
  gravure,
  halo,
  mur,
  paves,
  plein,
  poussieres,
  poutre,
  rect,
  rond,
  trace,
  trait,
  type P,
} from '../gravure';
import { arbre, colonne, lanterne, maison, montagne, nappe, ogive, pierreLevee } from '../mobilier';

/** Une tour au toit pointu, son axe en `a`, large de `l`, de `haut` à `bas`. */
const tour = (a: number, l: number, haut: number, bas: number, corps: string, toit: string, lueur = 'gravure-flamme', fleche = 1.6): string =>
  cerne(rect(a - l / 2, haut, l, bas - haut), corps, 5) + plein(rect(a + l * .12, haut + 2, l * .36, bas - haut - 2), 'gravure-encre', .28) + cerne(trace([[a - l * .7, haut + 6], [a, haut - l * fleche], [a + l * .7, haut + 6]]), toit, 5)
  + [.12, .42].map((u) => cerne(ogive(a - l * .08, haut + (bas - haut) * u + l * .6, l * .28, l * .5), lueur, 3)).join('');
/** Une pente de terre de la hauteur `y0` à gauche à `y1` à droite, bombée en son milieu. */
const terre = (y0: number, creux: number, y1: number, couleur: string, opacite = 1): string => plein(`M-10 ${y0}Q800 ${creux} 1610 ${y1}V910H-10Z`, couleur, opacite);
const sapins = (graine: number, y: (x: number) => number, h: number, nombre: number, couleur: string): string => { const r = seedStream(graine); return plein(Array.from({ length: nombre }, () => { const x = r() * 1600; return sapin(x, y(x) + 8, h * (.6 + r() * .6), r); }).join(''), couleur); };

function reikland(): string {
  const id = 'contree-reikland', x = 1050, crete1 = crete(901, 520, 160, 300);
  return `${embrase(id, 'gravure-ciel', 'gravure-mauve', 'gravure-flamme', x - 60, 470, .12, 17)}${plein(rond(x - 60, 440, 70), 'gravure-or-clair')}${plein(massif(crete1), 'gravure-mauve', .8)}${sapins(903, (a) => hauteurEn(crete1, a), 60, 70, 'gravure-ciel')}
    ${plein('M640 600Q760 470 900 480H1240Q1400 480 1500 610Z', 'gravure-pierre-ombre')}${[[760, 60, 400, 'gravure-sang'], [860, 74, 330, 'gravure-mer'], [1000, 96, 230, 'gravure-sang'], [1110, 84, 190, 'gravure-mer'], [1240, 70, 310, 'gravure-sang'], [1350, 60, 400, 'gravure-mer']].map(([a, l, h, t]) => tour(Number(a), Number(l), Number(h), 560, 'gravure-pierre', String(t))).join('')}${mur(700, 470, 720, 100, 24, 905)}${Array.from({ length: 24 }, (_, k) => cerne(rect(700 + k * 30, 454, 18, 20), 'gravure-pierre', 3)).join('')}${cerne(ogive(x, 570, 90, 96), 'gravure-encre', 5)}${halo(`${id}-porte`, x, 540, 130, 'gravure-flamme', .9)}
    ${terre(610, 560, 640, 'gravure-feuille-ombre')}${plein(`M${x - 30} 570H${x + 30}Q${x + 60} 660 ${x + 210} 720T${x + 420} 900H${x - 260}Q${x - 90} 760 ${x - 40} 690T${x - 30} 570Z`, 'route')}${[[430, 690, 150, 130, 'gravure-sang', 0], [1400, 700, 160, 140, 'gravure-bois', 1], [560, 640, 110, 96, 'gravure-bois', 2], [1290, 640, 100, 90, 'gravure-sang', 0]].map(([a, b, l, h, t, k]) => maison(Number(a), Number(b), Number(l), Number(h), String(t), Number(k))).join('')}
    ${terre(740, 690, 760, 'gravure-feuille')}${plein(`M${x - 190} 720H${x + 250}L${x + 420} 900H${x - 260}Z`, 'route')}${nappe(360, 730, 300, 'gravure-feuille-claire', .35, 907)}${arbre(1560, 760, 300, 909)}${arbre(330, 750, 220, 911)}${poussieres(x, 420, 500, 200, 50, 'gravure-or-clair', 913)}`;
}

function moot(): string {
  const id = 'contree-moot', x = 1050, r = seedStream(921);
  const terrier = (a: number, b: number, q: number, c: string) => `${plein(`M${a - 300 * q} ${b}Q${a - 220 * q} ${b - 230 * q} ${a} ${b - 240 * q}T${a + 300 * q} ${b}Z`, 'gravure-feuille')}${trait(`M${a - 300 * q} ${b}Q${a - 220 * q} ${b - 230 * q} ${a} ${b - 240 * q}T${a + 300 * q} ${b}`, 'gravure-feuille-claire', 7 * q, .8)}${halo(`${id}-${a}`, a, b - 76 * q, 210 * q, 'gravure-flamme', .8)}${cerne(rond(a, b - 78 * q, 78 * q), 'gravure-pierre', 6)}${cerne(rond(a, b - 76 * q, 62 * q), c, 5)}${trait([-30, 0, 30].map((u) => `M${a + u * q} ${b - 130 * q}V${b - 20 * q}`).join(''), 'gravure-encre', 3, .5)}${plein(rond(a + 34 * q, b - 74 * q, 7 * q), 'gravure-or')}${[-170, 170].map((u) => cerne(rond(a + u * q, b - 74 * q, 30 * q), 'gravure-flamme', 5) + trait(`M${a + u * q} ${b - 104 * q}v${60 * q}M${a + (u - 30) * q} ${b - 74 * q}h${60 * q}`, 'gravure-bois', 5 * q)).join('')}${cerne(rect(a + 84 * q, b - 286 * q, 34 * q, 74 * q), 'gravure-bois-clair', 4)}${Array.from({ length: 4 }, (_, k) => plein(rond(a + (102 + k * 20) * q, b - (316 + k * 38) * q, (16 + k * 7) * q), 'gravure-os', .34 - k * .07)).join('')}`;
  return `${embrase(id, 'gravure-mer', 'gravure-mer-claire', 'gravure-or-clair', 760, 380, .16, 17)}${plein(rond(760, 300, 60), 'gravure-os')}${terre(560, 430, 520, 'gravure-verre', .8)}${terrier(1420, 560, .5, 'gravure-mer')}${terrier(620, 590, .55, 'gravure-sang')}${terre(600, 540, 580, 'gravure-feuille-ombre')}
    ${terrier(x, 680, 1.05, 'gravure-verre')}${terre(700, 660, 690, 'gravure-feuille')}${plein(`M${x - 40} 678H${x + 40}Q${x + 90} 760 ${x + 180} 900H${x - 200}Q${x - 70} 760 ${x - 40} 678Z`, 'route')}
    ${trait(Array.from({ length: 9 }, (_, k) => `M${360 + k * 44} ${720 + k * 3}v46`).join('') + 'M350 736L730 764M350 754L730 782', 'gravure-bois-clair', 9)}${Array.from({ length: 7 }, (_, k) => cerne(rond(1290 + k * 46, 742 + (k % 2) * 20, 22 + r() * 10, 18 + r() * 6), 'gravure-flamme', 4) + trait(`M${1290 + k * 46} ${722 + (k % 2) * 20}v-10`, 'gravure-feuille-ombre', 6)).join('')}${Array.from({ length: 50 }, () => plein(rond(r() * 1600, 740 + r() * 150, 4 + r() * 5), ['gravure-os', 'gravure-or', 'gravure-sang', 'gravure-mauve-clair'][Math.floor(r() * 4)])).join('')}${arbre(1540, 690, 260, 923)}${poussieres(x, 460, 480, 200, 50, 'gravure-or-clair', 925)}`;
}

function karak(): string {
  const id = 'contree-karak', x = 1050;
  const statue = (a: number, s: 1 | -1) => `${cerne(rect(a - 86, 596, 172, 70), 'gravure-pierre', 6)}${cerne(trace([[a - 74, 600], [a - 82, 360], [a - 50, 300], [a + 50, 300], [a + 82, 360], [a + 74, 600]]), 'gravure-pierre-claire', 6)}${plein(trace([[a + s * 10, 598], [a + s * 10, 306], [a + s * 50, 304], [a + s * 78, 362], [a + s * 70, 598]]), 'gravure-pierre-ombre', .5)}${cerne(trace([[a - 46, 262], [a + 46, 262], [a + 40, 380], [a, 470], [a - 40, 380]]), 'gravure-pierre', 5)}${cerne(`M${a - 48} 268V230Q${a} 178 ${a + 48} 230V268Z`, 'gravure-laiton', 5)}${plein(trace([[a - 22, 290], [a - 6, 296], [a - 22, 300]]) + trace([[a + 22, 290], [a + 6, 296], [a + 22, 300]]), 'gravure-flamme')}${trait([-20, 0, 20].map((u) => `M${a + u} 350V${440 - Math.abs(u)}`).join(''), 'gravure-encre', 4, .6)}${poutre(a + s * 96, 620, a + s * 96, 250, 16)}${cerne(`M${a + s * 90} 250Q${a + s * 20} 250 ${a + s * 40} 340Q${a + s * 66} 320 ${a + s * 96} 326Q${a + s * 130} 320 ${a + s * 152} 340Q${a + s * 172} 250 ${a + s * 90} 250Z`, 'gravure-fer', 5)}`;
  return `${ciel(id, 'gravure-mauve', 941)}${montagne(1300, 30, 700, 720, 'gravure-ciel', 'gravure-pierre', 'gravure-os')}${montagne(560, 120, 560, 720, 'gravure-ciel', 'gravure-pierre', 'gravure-os')}${montagne(x, -60, 980, 760, 'gravure-pierre-ombre', 'gravure-pierre', 'gravure-os')}
    ${cerne(trace([[x - 330, 670], [x - 300, 190], [x, 90], [x + 300, 190], [x + 330, 670]]), 'gravure-pierre', 8)}${cerne(trace([[x - 250, 670], [x - 226, 250], [x, 172], [x + 226, 250], [x + 250, 670]]), 'gravure-encre', 7)}${halo(`${id}-salle`, x, 560, 330, 'gravure-flamme', 1)}${[200, 150, 104].map((l, k) => cerne(ogive(x, 668, l * 1.7, 380 - k * 74), ['gravure-sang-ombre', 'gravure-sang', 'gravure-flamme'][k], 5)).join('')}${cerne(ogive(x, 668, 110, 170), 'gravure-or-clair', 4)}
    ${trait(trace([[x - 286, 660], [x - 262, 220], [x, 130], [x + 262, 220], [x + 286, 660]], false), 'gravure-or', 7)}${[-1, 0, 1].map((k) => cerne(trace([[x + k * 90 - 22, 196 - (1 - Math.abs(k)) * 26], [x + k * 90, 170 - (1 - Math.abs(k)) * 26], [x + k * 90 + 22, 196 - (1 - Math.abs(k)) * 26], [x + k * 90, 222 - (1 - Math.abs(k)) * 26]]), 'gravure-or', 4)).join('')}${statue(x - 420, 1)}${statue(x + 420, -1)}
    ${paves(664, x, 'gravure-pierre-ombre', 'gravure-encre', .7)}${halo(`${id}-sol`, x, 720, 460, 'gravure-flamme', .8, 120)}${[-250, 250].map((d) => cerne(trace([[x + d - 34, 660], [x + d - 22, 620], [x + d + 22, 620], [x + d + 34, 660]]), 'gravure-fer', 4) + flamme(x + d, 622, 66)).join('')}${gravats(280, 700, () => 880, 50, 943)}${Array.from({ length: 60 }, (_, k) => plein(rond((k * 197) % 1600, (k * 83) % 640, 2 + k % 3), 'gravure-os', .7)).join('')}`;
}

function ulthuan(): string {
  const id = 'contree-ulthuan', x = 1050;
  const fleche = (a: number, l: number, haut: number) => cerne(trace([[a - l * .6, 600], [a - l * .34, haut], [a + l * .34, haut], [a + l * .6, 600]]), 'gravure-os', 5) + plein(trace([[a + l * .1, 598], [a + l * .06, haut + 2], [a + l * .32, haut + 2], [a + l * .56, 598]]), 'gravure-mer', .3) + cerne(`M${n(a - l * .5)} ${haut + 6}Q${a - l * .46} ${n(haut - l * .7)} ${a} ${n(haut - l * 2)}Q${a + l * .46} ${n(haut - l * .7)} ${n(a + l * .5)} ${haut + 6}Z`, 'gravure-mer', 5) + trait(`M${a} ${n(haut - l * 2)}v-40`, 'gravure-or', 5) + [.16, .4, .64].map((u) => cerne(ogive(a, haut + (600 - haut) * u + 34, l * .2, 44), 'gravure-or-clair', 3)).join('') + cerne(rect(a - l * .52, haut + 4, l * 1.04, 12), 'gravure-or', 3);
  const cygne = (a: number, b: number, q: number) => `<g transform="translate(${a} ${b}) scale(${q})">${cerne('M-120 0Q-90 56 20 56T150 -4Q60 20 -20 6T-120 0Z', 'gravure-os', 5)}${cerne('M-118 2C-150 -40 -96 -70 -116 -112Q-124 -134 -148 -124L-172 -112Q-140 -106 -140 -94C-130 -60 -176 -40 -138 14Z', 'gravure-os', 5)}${cerne('M0 10V-210Q96 -150 90 -20Z', 'gravure-mer-claire', 4)}${cerne('M-10 4V-180Q-76 -130 -72 -14Z', 'gravure-os', 4)}${trait('M-5 20V-226', 'gravure-bois', 7)}</g>`;
  return `${embrase(id, 'gravure-mer', 'gravure-mer-claire', 'gravure-os', x + 150, 400, .22, 19)}${plein(rond(x + 150, 330, 74), 'gravure-os')}${montagne(600, 260, 460, 600, 'gravure-mer', 'gravure-mer-claire', 'gravure-os')}${montagne(1540, 220, 420, 600, 'gravure-mer', 'gravure-mer-claire', 'gravure-os')}
    ${plein('M640 620Q760 520 900 530H1260Q1420 540 1500 620Z', 'gravure-feuille')}${[[820, 54, 360], [1310, 58, 330], [910, 70, 260], [1200, 74, 230], [x, 100, 190]].map(([a, l, h]) => fleche(a, l, h)).join('')}${trait(`M820 470Q865 430 910 470M910 400Q980 340 ${x} 400M${x} 400Q1125 340 1200 400M1200 460Q1255 420 1310 460`, 'gravure-os', 16)}${trait(`M820 470Q865 430 910 470M910 400Q980 340 ${x} 400M${x} 400Q1125 340 1200 400M1200 460Q1255 420 1310 460`, 'gravure-or', 4)}${cerne('M700 620Q860 560 1060 570T1440 620Z', 'gravure-os', 5)}
    ${plein(rect(-10, 612, 1620, 300), 'gravure-mer')}${plein(`M${x - 130} 616H${x + 330}L${x + 220} 900H${x - 40}Z`, 'gravure-os', .28)}${trait(Array.from({ length: 34 }, (_, k) => { const b = 630 + k * 8, a = (k * 397) % 1560; return `M${a} ${b}q${20 + k} -7 ${40 + k * 3} 0`; }).join(''), 'gravure-mer-claire', 4, .7)}${cygne(560, 690, .62)}${cygne(1380, 700, .8)}
    ${cerne('M-10 820Q380 748 800 766T1610 800V910H-10Z', 'gravure-pierre-claire', 6)}${trait('M60 850Q500 790 900 800T1560 836M240 900Q640 840 1000 850T1560 890', 'gravure-pierre', 4, .7)}${[330, 1500].map((a) => colonne(a, 560, 800, 44, 'gravure-os', 'gravure-os')).join('')}${poussieres(x, 360, 520, 220, 60, 'gravure-os', 947)}`;
}

function loren(): string {
  const id = 'contree-loren', x = 1050, r = seedStream(951);
  const fut = (a: number, l: number, c: string, clair: string) => cerne(`M${a - l * .5} -10Q${a - l * .3} 400 ${a - l * .6} 620Q${a - l * .9} 700 ${a - l * 1.5} 760H${a + l * 1.5}Q${a + l * .9} 700 ${a + l * .6} 620Q${a + l * .3} 400 ${a + l * .5} -10Z`, c, 6) + trait(`M${a - l * .2} -10Q${a - l * .05} 400 ${a - l * .3} 740M${a + l * .1} -10Q${a + l * .1} 380 ${a + l * .2} 740`, clair, 7, .6);
  const logis = (a: number, b: number, l: number) => `${cerne(`M${a - l * .6} ${b}Q${a} ${b + l * .3} ${a + l * .6} ${b}L${a + l * .5} ${b - 16}H${a - l * .5}Z`, 'gravure-bois', 5)}${halo(`${id}-${a}`, a, b - l * .3, l * 1.3, 'gravure-or-clair', .75)}${cerne(ogive(a, b - 12, l * .78, l * .8), 'gravure-bois-clair', 5)}${[-.22, 0, .22].map((u) => cerne(ogive(a + u * l, b - 18, l * .15, l * .44), 'gravure-or-clair', 3)).join('')}${cerne(`M${a - l * .52} ${b - l * .46}Q${a - l * .2} ${b - l * .7} ${a} ${b - l * 1.24}Q${a + l * .2} ${b - l * .7} ${a + l * .52} ${b - l * .46}Q${a} ${b - l * .7} ${a - l * .52} ${b - l * .46}Z`, 'gravure-feuille', 5)}`;
  return `${embrase(id, 'gravure-feuille-ombre', 'gravure-verre', 'gravure-feuille-claire', x, 430, .18, 13)}${[420, 560, 740, 900, 1180, 1330, 1460, 1570].map((a, k) => plein(rect(a - 18 - (k % 3) * 8, -10, 36 + (k % 3) * 16, 700), 'gravure-feuille', .55)).join('')}${fut(820, 90, 'gravure-bois-ombre', 'gravure-bois')}${fut(1300, 100, 'gravure-bois-ombre', 'gravure-bois')}
    ${trait('M820 348Q1060 420 1300 318M820 306Q1060 378 1300 276', 'gravure-bois', 10)}${trait(Array.from({ length: 13 }, (_, k) => { const u = (k + 1) / 14, a = 820 + 480 * u, b = 348 - 30 * u + 300 * u * (1 - u) * .8; return `M${n(a)} ${n(b)}v-42`; }).join(''), 'gravure-bois', 5)}${logis(820, 330, 170)}${logis(1300, 300, 190)}${lanterne(`${id}-l1`, 960, 430, 40, 70)}${lanterne(`${id}-l2`, 1150, 420, 40, 76)}
    ${fut(430, 170, 'gravure-encre', 'gravure-bois-ombre')}${fut(1610, 180, 'gravure-encre', 'gravure-bois-ombre')}${plein(rect(-10, 748, 1620, 160), 'gravure-feuille-ombre')}${halo(`${id}-clairiere`, x, 760, 460, 'gravure-feuille-claire', .6, 90)}${[-250, 250].map((d, k) => pierreLevee(x + d, 770, 60, 130, k ? 5 : -6)).join('')}
    ${Array.from({ length: 30 }, () => { const a = r() * 1600, q = 40 + r() * 60; return [-2.3, -1.9, -1.5, -1.1, -.8].map((u) => plein(feuille(a, 900, u + (r() - .5) * .2, q * 1.5, q * .2), r() < .5 ? 'gravure-feuille' : 'gravure-feuille-claire', .8)).join(''); }).join('')}${Array.from({ length: 16 }, () => plein(rond(r() * 1600, r() * 120 - 30, 90 + r() * 90, 50 + r() * 30), r() < .5 ? 'gravure-feuille-ombre' : 'gravure-feuille')).join('')}${poussieres(x, 520, 480, 220, 80, 'gravure-feuille-claire', 953)}`;
}

function brumes(): string {
  const id = 'contree-brumes', x = 1050, r = seedStream(961);
  const racines = [-1, 1].flatMap((s) => [120, 220, 330, 430].map((u, k) => `M${x + s * 70} ${300 + k * 30}C${x + s * u} ${340 + k * 30} ${x + s * (u + 20)} 560 ${x + s * (u + 60)} 720`)).join('');
  return `${ciel(id, 'gravure-verre', 963)}${halo(`${id}-lune`, 700, 170, 420, 'gravure-lune', .6)}${plein(rond(700, 170, 66), 'gravure-lune')}${[560, 720, 1380, 1520].map((a, k) => arbre(a, 640, 420 + (k % 2) * 60, 965 + k, 'gravure-encre', 'gravure-nuit', 'gravure-ciel')).join('')}${halo(`${id}-brume`, x, 560, 900, 'gravure-lune', .45, 130)}
    ${cerne(`M${x - 520} 760Q${x - 420} 420 ${x - 120} 320Q${x} 270 ${x + 120} 320Q${x + 420} 420 ${x + 520} 760Z`, 'gravure-bois-ombre', 7)}${trait(racines, 'gravure-encre', 34)}${trait(racines, 'gravure-bois', 20)}${halo(`${id}-antre`, x, 620, 360, 'gravure-mauve-clair', .9)}${cerne(ogive(x, 750, 200, 290), 'gravure-encre', 7)}${cerne(ogive(x, 750, 150, 236), 'gravure-mauve', 5)}${cerne(ogive(x, 750, 90, 170), 'gravure-mauve-clair', 4)}${[-190, 190].map((d) => cerne(rond(x + d, 620, 30), 'gravure-or-clair', 5) + trait(`M${x + d} 590v60M${x + d - 30} 620h60`, 'gravure-bois', 6)).join('')}
    ${[[x - 330, 740, 120], [x - 250, 760, 70], [x + 300, 750, 140], [x + 390, 770, 80], [520, 800, 110], [1560, 800, 120]].map(([a, b, h]) => cerne(`M${a - h * .12} ${b}Q${a - h * .06} ${b - h * .5} ${a - h * .1} ${b - h * .7}H${a + h * .1}Q${a + h * .06} ${b - h * .5} ${a + h * .12} ${b}Z`, 'gravure-os', 4) + cerne(`M${a - h * .5} ${b - h * .6}Q${a - h * .4} ${b - h * 1.06} ${a} ${b - h * 1.1}T${a + h * .5} ${b - h * .6}Q${a} ${b - h * .5} ${a - h * .5} ${b - h * .6}Z`, 'gravure-sang', 5) + [-.24, .02, .26].map((u, k) => plein(rond(a + u * h, b - h * (.76 + (k % 2) * .12), h * .06), 'gravure-os')).join('')).join('')}
    ${terre(770, 750, 770, 'gravure-nuit')}${[640, 1450].map((a, k) => grappe(a, 830, 90, 5, 965 + k)).join('')}${nappe(700, 690, 420, 'gravure-lune', .3, 967)}${nappe(1400, 730, 420, 'gravure-lune', .3, 969)}${Array.from({ length: 40 }, () => { const a = 500 + r() * 1100, b = 320 + r() * 440; return plein(rond(a, b, 9), 'gravure-mauve-clair', .25) + plein(rond(a, b, 3), 'gravure-os'); }).join('')}`;
}

function steppe(): string {
  const id = 'contree-steppe', x = 1050;
  const crocs = (a: number, h: number, s: 1 | -1) => cerne(`M${a} 700Q${a + s * h * .5} ${700 - h * .5} ${a + s * h * .1} ${700 - h}Q${a + s * h * .8} ${700 - h * .6} ${a + s * h * .34} 700Z`, 'gravure-os', 5);
  const tente = (a: number, b: number, l: number, c: string) => cerne(trace([[a - l, b], [a - l * .1, b - l * 1.1], [a + l * .1, b - l * 1.1], [a + l, b]]), c, 6) + plein(trace([[a + l * .1, b], [a + l * .06, b - l * 1.08], [a + l * .96, b]]), 'gravure-encre', .3) + cerne(trace([[a - l * .24, b], [a, b - l * .66], [a + l * .24, b]]), 'gravure-encre', 4) + trait(`M${a - l * .24} ${b - l * 1.3}L${a + l * .1} ${b - l * 1.08}M${a + l * .24} ${b - l * 1.3}L${a - l * .1} ${b - l * 1.08}`, 'gravure-bois', 9);
  return `${embrase(id, 'gravure-nuit', 'gravure-sang-ombre', 'gravure-sang', x, 520, .1, 15)}${montagne(560, 250, 520, 640, 'gravure-sang-ombre', 'gravure-sang')}${montagne(1460, 200, 560, 640, 'gravure-sang-ombre', 'gravure-sang')}${montagne(x, 330, 460, 640, 'gravure-sang-ombre', 'gravure-sang')}${terre(620, 590, 630, 'gravure-bois-ombre')}
    ${tente(640, 660, 130, 'gravure-bois')}${tente(1440, 650, 150, 'gravure-bois-clair')}${tente(820, 640, 90, 'gravure-sang')}${[[x - 190, 1], [x + 190, -1]].map(([a, s]) => poutre(a, 700, a, 230, 22) + crane(a, 240, 110) + crane(a, 350, 70) + cerne(`M${a - 40} 210Q${a - 110} 190 ${a - 120} 110Q${a - 70} 160 ${a - 20} 170ZM${a + 40} 210Q${a + 110} 190 ${a + 120} 110Q${a + 70} 160 ${a + 20} 170Z`, 'gravure-os', 4) + cerne(trace([[a + s * 11, 400], [a + s * 150, 430], [a + s * 118, 480], [a + s * 140, 540], [a + s * 11, 520]]), 'gravure-sang', 5)).join('')}
    ${halo(`${id}-feu`, x, 620, 480, 'gravure-flamme', 1)}${plein(rect(0, 690, 1600, 220), 'gravure-bois-ombre')}${halo(`${id}-sol`, x, 730, 520, 'gravure-flamme', .8, 90)}${[-90, -45, 0, 45, 90].map((d, k) => flamme(x + d, 706, 130 + (k % 2) * 70)).join('')}${[[-110, 30], [110, -30], [0, 4]].map(([d, a]) => `<g transform="translate(${x + d * .4} 706) rotate(${a})">${poutre(-130, 0, 130, 0, 26)}</g>`).join('')}${crocs(500, 190, 1)}${crocs(1580, 210, -1)}${gravats(300, 1600, () => 890, 60, 971)}${[[470, 120, 60], [900, 90, 44], [1330, 130, 56]].map(([a, b, l]) => corbeau(a, b, l)).join('')}${poussieres(x, 420, 420, 280, 80, 'gravure-flamme', 973)}`;
}

function boisNoir(): string {
  const id = 'contree-bois-noir', x = 1050, r = seedStream(981);
  const mort = (a: number, h: number, s: number) => { const b = 760; return trait(`M${a} ${b}C${a + s * 20} ${b - h * .4} ${a - s * 20} ${b - h * .6} ${a + s * 10} ${b - h}M${a} ${b - h * .5}Q${a + s * 90} ${b - h * .6} ${a + s * 130} ${b - h * .86}M${a + s * 80} ${b - h * .62}l${s * 70} -10M${a - s * 2} ${b - h * .68}Q${a - s * 90} ${b - h * .76} ${a - s * 110} ${b - h * .98}M${a - s * 70} ${b - h * .76}l${-s * 60} 6`, 'gravure-encre', 26) ; };
  return `${embrase(id, 'gravure-encre', 'gravure-feuille-ombre', 'gravure-verre', x, 470, .08, 13)}${halo(`${id}-lune`, x, 210, 300, 'gravure-feuille-claire', .7)}${plein(rond(x, 210, 92), 'gravure-feuille-claire')}${plein(rond(x - 24, 190, 20) + rond(x + 30, 236, 14), 'gravure-feuille', .5)}${sapins(983, () => 640, 300, 40, 'gravure-feuille-ombre')}${[440, 700, 1380, 1560].map((a, k) => mort(a, 480 + (k % 2) * 90, k % 2 ? 1 : -1)).join('')}
    ${plein(rect(0, 690, 1600, 220), 'gravure-encre')}${halo(`${id}-harde`, x, 720, 460, 'gravure-sang', .8, 110)}${[-330, -220, 220, 330].map((d, k) => pierreLevee(x + d, 730, 74, 210 + (k % 2) * 50, (k - 1.5) * 4)).join('')}${cerne(trace([[x - 110, 740], [x - 90, 420], [x - 30, 330], [x + 50, 340], [x + 100, 430], [x + 120, 740]]), 'gravure-pierre-ombre', 8)}${crane(x, 560, 150)}${cerne(`M${x - 60} 470C${x - 170} 440 ${x - 190} 350 ${x - 150} 270C${x - 150} 350 ${x - 110} 400 ${x - 30} 420ZM${x + 60} 470C${x + 170} 440 ${x + 190} 350 ${x + 150} 270C${x + 150} 350 ${x + 110} 400 ${x + 30} 420Z`, 'gravure-os', 5)}${trait(`M${x - 40} 620q20 50 0 100M${x + 30} 610q-16 70 6 120M${x} 640v90`, 'gravure-sang', 11)}
    ${Array.from({ length: 18 }, () => { const a = 400 + r() * 1180, b = 560 + r() * 130; return Math.abs(a - x) < 380 ? '' : plein(rond(a, b, 6, 4) + rond(a + 22, b, 6, 4), 'gravure-flamme'); }).join('')}${nappe(600, 760, 420, 'gravure-feuille-claire', .2, 985)}${nappe(1450, 770, 400, 'gravure-feuille-claire', .2, 987)}${[[x - 330, 500], [1380, 300]].map(([a, b]) => corbeau(a, b, 64)).join('')}`;
}

function sousTerre(): string {
  const id = 'contree-sous-terre', x = 1050, r = seedStream(991);
  const arc = (a: number, b: number, q: number) => plein(`M${a - 170 * q} ${b}V${b - 190 * q}Q${a} ${b - 420 * q} ${a + 170 * q} ${b - 190 * q}V${b}H${a + 120 * q}V${b - 170 * q}Q${a} ${b - 330 * q} ${a - 120 * q} ${b - 170 * q}V${b}Z`, 'gravure-pierre-ombre');
  return `${plein(rect(0, 0, 1600, 900), 'gravure-encre')}${halo(`${id}-fond`, x, 430, 800, 'gravure-verre', .7)}${mur(-10, -10, 1620, 400, 50, 993, 'gravure-pierre-ombre', (a, b) => b > 200 + Math.abs(a - x) * .35)}${arc(x - 420, 690, 1.5)}${arc(x + 420, 690, 1.5)}${arc(x, 690, 1.9)}
    ${poutre(560, 300, 1560, 260, 20)}${poutre(660, 430, 1470, 470, 18)}${[620, 760, 1340, 1480].map((a, k) => poutre(a, 690, a + (k % 2 ? 26 : -20), 250, 20)).join('')}${[[700, 400], [1390, 440], [900, 280]].map(([a, b], k) => lanterne(`${id}-l${k}`, a, b, 44, 60)).join('')}
    ${cerne(rond(x, 330, 130), 'gravure-laiton', 8)}${trait(trace([[x, 226], [x + 94, 388], [x - 94, 388]]), 'malepierre-claire', 16)}${halo(`${id}-cloche`, x, 330, 260, 'malepierre', .7)}${plein(rect(0, 680, 1600, 220), 'gravure-nuit')}${plein(`M${x - 90} 690H${x + 90}L${x + 330} 900H${x - 330}Z`, 'malepierre', .75)}${trait(`M${x - 40} 740h90M${x - 120} 800h130M${x + 40} 850h170`, 'malepierre-claire', 8, .8)}${halo(`${id}-eau`, x, 760, 560, 'malepierre', .6, 120)}
    ${[[620, 780, 130], [1430, 770, 140], [500, 830, 80]].map(([a, b, h], k) => grappe(a, b, h, 6, 992 + k)).join('')}${Array.from({ length: 16 }, () => { const a = 380 + r() * 1200, b = 560 + r() * 110; return plein(rond(a, b, 5) + rond(a + 17, b + 1, 5), 'gravure-sang') + plein(rond(a, b, 2) + rond(a + 17, b + 1, 2), 'gravure-flamme'); }).join('')}${gravats(300, 720, () => 880, 70, 995)}${gravats(1350, 1600, () => 880, 80, 997)}${poussieres(x, 420, 500, 260, 60, 'malepierre-claire', 999)}`;
}

function ossuaire(): string {
  const id = 'contree-ossuaire', x = 1050, r = seedStream(1001);
  const croix = (a: number, b: number, h: number, u: number) => `<g transform="translate(${a} ${b}) rotate(${u})">${cerne(trace([[-h * .1, 0], [-h * .1, -h * .58], [-h * .34, -h * .58], [-h * .34, -h * .78], [-h * .1, -h * .78], [-h * .1, -h], [h * .1, -h], [h * .1, -h * .78], [h * .34, -h * .78], [h * .34, -h * .58], [h * .1, -h * .58], [h * .1, 0]]), 'gravure-pierre', 5)}</g>`;
  return `${ciel(id, 'gravure-pierre', 1003)}${halo(`${id}-lune`, 720, 180, 380, 'gravure-lune', .6)}${plein(rond(720, 180, 78), 'gravure-lune')}${terre(600, 540, 590, 'gravure-pierre-ombre')}${sapins(1005, () => 590, 160, 24, 'gravure-nuit')}
    ${cerne(rect(x - 230, 360, 460, 340), 'gravure-pierre', 8)}${mur(x - 224, 366, 448, 330, 40, 1007, 'gravure-pierre')}${cerne(trace([[x - 280, 364], [x, 220], [x + 280, 364]]), 'gravure-pierre-claire', 7)}${crane(x, 340, 84)}${[-170, 170].map((d) => colonne(x + d, 390, 700, 50)).join('')}${cerne(ogive(x, 700, 180, 280), 'gravure-encre', 7)}${halo(`${id}-fosse`, x, 620, 190, 'gravure-verre', .9)}${trait(`M${x - 44} 690V470M${x} 690V440M${x + 44} 690V470M${x - 80} 560H${x + 80}`, 'gravure-fer', 9)}
    ${plein(rect(0, 690, 1600, 220), 'gravure-nuit')}${[[520, 760, 150, -8], [660, 720, 120, 5], [800, 760, 130, -3], [1340, 740, 150, 8], [1480, 780, 170, -6]].map(([a, b, h, u]) => croix(a, b, h, u)).join('')}${[[600, 820], [900, 840], [1230, 800], [1400, 850], [1000, 800]].map(([a, b], k) => crane(a, b, 46 + k * 4)).join('')}${Array.from({ length: 22 }, () => { const a = 380 + r() * 1200, b = 790 + r() * 90, u = r() * 180; return `<g transform="translate(${n(a)} ${n(b)}) rotate(${n(u)})">${cerne('M-30 -4a8 8 0 1 1 8 -6H22a8 8 0 1 1 8 10a8 8 0 1 1 -8 6H-22a8 8 0 1 1 -8 -10Z', 'gravure-os', 3)}</g>`; }).join('')}${nappe(620, 700, 440, 'gravure-lune', .28, 1009)}${nappe(1460, 720, 420, 'gravure-lune', .28, 1011)}${[[430, 230], [1390, 200], [x + 190, 280]].map(([a, b]) => corbeau(a, b, 62)).join('')}`;
}

function naggaroth(): string {
  const id = 'contree-naggaroth', x = 1050;
  const lame = (a: number, l: number, h: number): P[] => [[a - l, 640], [a - l * .5, 640 - h * .6], [a - l * .9, 640 - h * .72], [a - l * .2, 640 - h * .8], [a, 640 - h], [a + l * .2, 640 - h * .8], [a + l * .9, 640 - h * .72], [a + l * .5, 640 - h * .6], [a + l, 640]];
  return `${ciel(id, 'gravure-mauve', 1021)}${halo(`${id}-aurore`, 1200, 180, 900, 'gravure-mauve', .8, 130)}${trait('M500 210C760 60 1000 300 1620 90', 'gravure-mauve-clair', 46, .2)}${trait('M460 150C800 20 1100 220 1620 30', 'gravure-verre', 34, .35)}${montagne(620, 260, 480, 650, 'gravure-nuit', 'gravure-ciel', 'gravure-pierre-claire')}${montagne(1520, 230, 460, 650, 'gravure-nuit', 'gravure-ciel', 'gravure-pierre-claire')}
    ${[[820, 52, 300], [1290, 56, 330], [920, 66, 410], [1180, 66, 440], [x, 92, 590]].map(([a, l, h]) => cerne(trace(lame(a, l, h)), 'gravure-encre', 5) + plein(trace([[a, 640 - h], [a + l * .2, 640 - h * .8], [a + l * .5, 640 - h * .6], [a + l, 640], [a, 640]]), 'gravure-nuit') + trait(trace(lame(a, l, h), false), 'gravure-mauve', 3, .8) + [.16, .32, .5].map((u) => plein(ogive(a, 640 - h * u, l * .24, 32), 'gravure-sang')).join('')).join('')}${halo(`${id}-porte`, x, 620, 200, 'gravure-sang', .9)}${cerne(ogive(x, 640, 90, 130), 'gravure-sang', 5)}
    ${plein(rect(0, 636, 1600, 270), 'gravure-mer-ombre')}${plein(`M${x - 80} 640H${x + 80}L${x + 190} 900H${x - 190}Z`, 'gravure-sang', .35)}${trait(Array.from({ length: 30 }, (_, k) => `M${(k * 431) % 1560} ${650 + k * 8}q${22 + k} -6 ${46 + k * 3} 0`).join(''), 'gravure-mauve-clair', 3, .4)}${cerne(trace([[420, 760], [560, 690], [720, 700], [770, 780], [600, 820]]), 'gravure-os', 5)}${cerne(trace([[1300, 740], [1420, 680], [1560, 700], [1610, 790], [1380, 800]]), 'gravure-os', 5)}${plein(trace([[600, 820], [620, 740], [720, 700], [770, 780]]) + trace([[1380, 800], [1440, 720], [1560, 700], [1610, 790]]), 'gravure-mer', .5)}
    ${plein('M-10 850Q500 790 1000 810T1610 830V910H-10Z', 'gravure-encre')}${Array.from({ length: 70 }, (_, k) => plein(rond((k * 211) % 1600, (k * 89) % 800, 2 + k % 3), 'gravure-os', .7)).join('')}`;
}

export const couches: FamilleDeCouches = [
  {
    id: 'contree-reikland',
    label: 'Une ville de l’Empire au couchant',
    svg: gravure('contree-reikland', reikland()),
  },
  {
    id: 'contree-moot',
    label: 'Les terriers du Moot',
    svg: gravure('contree-moot', moot()),
  },
  {
    id: 'contree-karak',
    label: 'La porte d’une forteresse naine',
    svg: gravure('contree-karak', karak()),
  },
  {
    id: 'contree-ulthuan',
    label: 'Les tours blanches d’Ulthuan',
    svg: gravure('contree-ulthuan', ulthuan()),
  },
  {
    id: 'contree-loren',
    label: 'Les logis des hautes branches',
    svg: gravure('contree-loren', loren()),
  },
  {
    id: 'contree-brumes',
    label: 'Un terrier sous les brumes',
    svg: gravure('contree-brumes', brumes()),
  },
  {
    id: 'contree-steppe',
    label: 'Le camp d’une horde',
    svg: gravure('contree-steppe', steppe()),
  },
  {
    id: 'contree-bois-noir',
    label: 'La pierre des hardes',
    svg: gravure('contree-bois-noir', boisNoir()),
  },
  {
    id: 'contree-sous-terre',
    label: 'Un nid sous la ville',
    svg: gravure('contree-sous-terre', sousTerre()),
  },
  {
    id: 'contree-ossuaire',
    label: 'Un cimetière rongé',
    svg: gravure('contree-ossuaire', ossuaire()),
  },
  {
    id: 'contree-naggaroth',
    label: 'Une cité du Pays des Glaces',
    svg: gravure('contree-naggaroth', naggaroth()),
  },
];
