import type { FamilleDeCouches } from '../types';
import { seedStream } from '../../../../lib/hash';
import { n } from '../formes';
import {
  caisse,
  cerne,
  chandelle,
  corbeau,
  embrase,
  flamme,
  gravats,
  gravure,
  halo,
  mur,
  paves,
  planches,
  plein,
  poussieres,
  poutre,
  rai,
  rect,
  rond,
  tonneau,
  trace,
  trait,
} from '../gravure';
import { colonne, epee, lanterne, maison, rayonnage, table, verriere } from '../mobilier';

const vagues = (y: number, nombre: number, couleur: string): string => trait(Array.from({ length: nombre }, (_, k) => `M${(k * 397) % 1560} ${n(y + k * (880 - y) / nombre)}q${20 + k} -8 ${44 + k * 3} 0`).join(''), couleur, 4, .6);

function cour(): string {
  const id = 'classe-cour', x = 1050;
  const lustre = (a: number, b: number, l: number) => `${trait(`M${a} -10V${b}`, 'gravure-laiton', 7)}${halo(`${id}-lustre-${a}`, a, b + 20, l * 1.9, 'gravure-flamme', .7)}${cerne(`M${a - l} ${b}Q${a - l * .8} ${b + l * .5} ${a} ${b + l * .56}T${a + l} ${b}Q${a} ${b + l * .32} ${a - l} ${b}Z`, 'gravure-or', 5)}${[-1, -.6, -.2, .2, .6, 1].map((u) => cerne(rect(a + u * l - 6, b - 30 + (1 - Math.abs(u)) * l * .2, 12, 34), 'gravure-os', 3) + flamme(a + u * l, b - 30 + (1 - Math.abs(u)) * l * .2, 26)).join('')}`;
  const drap = (s: 1 | -1) => { const p = (u: number) => n(x + s * u); return cerne(`M${p(620)} -10H${p(360)}C${p(380)} 200 ${p(440)} 330 ${p(540)} 400C${p(510)} 480 ${p(520)} 600 ${p(530)} 690H${p(640)}Z`, 'gravure-sang', 7) + trait([440, 510, 570].map((u) => `M${p(u)} 0C${p(u + 6)} 200 ${p(u + 40)} 320 ${p(566)} 400V680`).join(''), 'gravure-sang-ombre', 12, .9) + cerne(rect(Math.min(x + s * 524, x + s * 640), 392, 116, 20), 'gravure-or', 4); };
  return `${plein(rect(0, 0, 1600, 900), 'gravure-sang-ombre')}${trait(Array.from({ length: 24 }, (_, k) => `M${k * 70} 0V660`).join(''), 'gravure-sang', 20, .35)}${verriere(`${id}-v1`, x - 250, 560, 190, 440, ['gravure-mer-claire', 'gravure-or', 'gravure-mauve-clair'], 1101)}${verriere(`${id}-v2`, x + 250, 560, 190, 440, ['gravure-or', 'gravure-mer-claire', 'gravure-sang'], 1103)}${rai(`${id}-r1`, x - 330, x - 170, 200, x - 200, x + 150, 760, 'gravure-or-clair', .25)}${rai(`${id}-r2`, x + 170, x + 330, 200, x - 100, x + 240, 760, 'gravure-or-clair', .25)}
    ${[-400, 400].map((d) => colonne(x + d, 60, 660, 70, 'gravure-pierre', 'gravure-os')).join('')}${drap(-1)}${drap(1)}${lustre(x, 130, 150)}
    ${cerne(rect(x - 200, 636, 400, 34), 'gravure-pierre', 5)}${cerne(rect(x - 250, 664, 500, 36), 'gravure-pierre', 5)}${halo(`${id}-trone`, x, 480, 300, 'gravure-or-clair', .55)}${cerne(`M${x - 84} 640V330Q${x - 90} 250 ${x - 50} 260Q${x} 180 ${x + 50} 260Q${x + 90} 250 ${x + 84} 330V640Z`, 'gravure-or', 7)}${cerne(`M${x - 56} 540V350Q${x} 270 ${x + 56} 350V540Z`, 'gravure-sang', 5)}${cerne(rect(x - 90, 536, 180, 40), 'gravure-sang', 5)}${[-92, 92].map((d) => cerne(rect(x + d - 14, 460, 28, 180), 'gravure-or', 5) + cerne(rond(x + d, 456, 20), 'gravure-or-clair', 4)).join('')}${cerne(trace([[x - 40, 246], [x - 46, 196], [x - 20, 218], [x, 180], [x + 20, 218], [x + 46, 196], [x + 40, 246]]), 'gravure-or-clair', 5)}
    ${paves(698, x, 'gravure-pierre-ombre', 'gravure-encre', .7)}${plein(`M${x - 100} 700H${x + 100}L${x + 300} 900H${x - 300}Z`, 'gravure-sang')}${trait(`M${x - 84} 700L${x - 262} 900M${x + 84} 700L${x + 262} 900`, 'gravure-or', 8)}${[[x - 330, 720], [x + 330, 720]].map(([a, b], k) => chandelle(`${id}-c${k}`, a, b, 90)).join('')}${poussieres(x, 380, 420, 240, 70, 'gravure-or-clair', 1105)}`;
}

function rempart(): string {
  const id = 'classe-rempart', x = 1050, r = seedStream(1111);
  const pavillon = (a: number, b: number, h: number, c: string) => poutre(a, b, a, b - h, 14) + cerne(trace([[a + 7, b - h], [a + h * .62, b - h * .92], [a + h * .46, b - h * .78], [a + h * .6, b - h * .6], [a + 7, b - h * .56]]), c, 5) + cerne(trace([[a - 9, b - h], [a, b - h - 34], [a + 9, b - h]]), 'gravure-fer', 4);
  return `${embrase(id, 'gravure-nuit', 'gravure-sang-ombre', 'gravure-flamme', x + 60, 500, .12, 17)}${plein(Array.from({ length: 11 }, () => { const a = r() * 1600, b = 90 + r() * 260, q = 60 + r() * 70; return rond(a, b, q * 2.4, q * .5); }).join(''), 'gravure-encre', .35)}${Array.from({ length: 40 }, (_, k) => trait(`M${380 + k * 31} 560V${400 + (k * 37) % 70}`, 'gravure-encre', 5)).join('')}${plein(Array.from({ length: 40 }, (_, k) => rond(380 + k * 31, 540 + (k % 3) * 8, 15, 22)).join(''), 'gravure-encre')}${[[560, 250], [1420, 280], [1220, 210]].map(([a, h], k) => pavillon(a, 560, h, ['gravure-sang', 'gravure-or', 'gravure-mer'][k])).join('')}
    ${mur(300, 560, 1400, 180, 42, 1113)}${Array.from({ length: 11 }, (_, k) => cerne(rect(310 + k * 130, 500, 74, 66), 'gravure-pierre', 6) + plein(rect(314 + k * 130, 504, 24, 58), 'gravure-pierre-claire', .6)).join('')}
    ${pavillon(x - 260, 740, 470, 'gravure-sang')}${pavillon(x + 210, 740, 430, 'gravure-sang')}${cerne(rond(x, 420, 120), 'gravure-bois', 9)}${cerne(rond(x, 420, 92), 'gravure-sang', 6)}${plein(`M${x} 328A92 92 0 0 1 ${x} 512Z`, 'gravure-os')}${cerne(rond(x, 420, 30), 'gravure-laiton', 5)}${[0, 1, 2, 3, 4, 5, 6, 7].map((k) => cerne(rond(x + Math.cos(k * Math.PI / 4) * 106, 420 + Math.sin(k * Math.PI / 4) * 106, 7), 'gravure-laiton', 3)).join('')}${epee(x - 20, 700, 430, 28)}${epee(x + 20, 700, 430, -28)}
    ${planches(-10, 740, 1620, 170, 44, 1115)}${[[x - 400, 760], [x + 420, 770]].map(([a, b], k) => `${cerne(trace([[a - 50, b], [a - 34, b - 90], [a + 34, b - 90], [a + 50, b]]), 'gravure-fer', 5)}${halo(`${id}-b${k}`, a, b - 120, 230, 'gravure-flamme', .8)}${flamme(a, b - 84, 100)}`).join('')}${tonneau(x + 300, 800, 120)}${Array.from({ length: 6 }, (_, k) => poutre(x + 270 + k * 12, 690, x + 250 + k * 20, 560, 5)).join('')}${gravats(300, 760, () => 890, 50, 1117)}${[[620, 150], [900, 100], [1340, 130]].map(([a, b]) => corbeau(a, b, 58)).join('')}${poussieres(x, 420, 520, 240, 70, 'gravure-flamme', 1119)}`;
}

function etude(): string {
  const id = 'classe-etude', x = 1050;
  const livre = (a: number, b: number, q: number) => `<g transform="translate(${a} ${b}) scale(${q})">${cerne('M0 20Q-70 -16 -150 4V-96Q-70 -116 0 -76Q70 -116 150 -96V4Q70 -16 0 20Z', 'gravure-os', 5)}${trait('M0 16V-76M-130 -76Q-70 -90 -20 -62M-130 -54Q-70 -68 -20 -40M-130 -32Q-70 -46 -20 -18M130 -76Q70 -90 20 -62M130 -54Q70 -68 20 -40M130 -32Q70 -46 20 -18', 'gravure-bois', 4, .8)}</g>`;
  return `${planches(-10, -10, 1620, 700, 70, 1131, true)}${rayonnage(430, 40, 330, 620, 7, 1133)}${rayonnage(1340, 40, 330, 620, 7, 1135)}${verriere(`${id}-vitre`, x, 470, 380, 440, ['gravure-mer', 'gravure-mer-claire', 'gravure-mauve', 'gravure-or-clair'], 1137)}${rai(`${id}-rai`, x - 160, x + 160, 110, x - 420, x + 260, 820, 'gravure-mer-claire', .32)}
    ${plein(rect(0, 680, 1600, 230), 'gravure-bois-ombre')}${paves(680, x, 'gravure-bois-ombre', 'gravure-encre', .6)}${plein(rond(x, 790, 480, 76), 'gravure-sang')}${plein(rond(x, 790, 420, 60), 'gravure-sang-ombre')}
    ${table(x, 600, 560, 160)}${livre(x - 20, 592, 1)}${[0, 1, 2, 3].map((k) => cerne(rect(x + 170 + (k % 2) * 8, 574 - k * 26, 130, 26), ['gravure-sang', 'gravure-mer', 'gravure-feuille', 'gravure-bois-clair'][k], 4) + plein(rect(x + 180 + (k % 2) * 8, 580 - k * 26, 6, 14), 'gravure-or')).join('')}${chandelle(`${id}-c1`, x - 230, 598, 74)}${chandelle(`${id}-c2`, x + 236, 472, 54)}
    <g transform="translate(${x - 330} 700)">${poutre(-50, 60, 0, -60, 12)}${poutre(50, 60, 0, -60, 12)}${cerne(rond(0, -130, 92), 'gravure-mer', 6)}${plein('M-60 -170Q-20 -210 20 -180T30 -120Q-10 -90 -40 -110T-60 -170ZM30 -90Q70 -110 76 -80Q50 -50 30 -60Z', 'gravure-feuille-claire', .85)}<path d="M-20 -236A110 110 0 1 1 20 -22" fill="none" stroke="var(--gravure-laiton)" stroke-width="11"/></g>${cerne(trace([[x + 350, 800], [x + 340, 690], [x + 430, 690], [x + 420, 800]]), 'gravure-bois', 5)}${[-26, -8, 12, 30].map((d, k) => `<g transform="translate(${x + 385 + d} 700) rotate(${(k - 1.5) * 9})">${cerne(rect(-11, -110, 22, 110), 'gravure-os', 4)}${trait('M-11 -88h22M-11 -70h22', 'gravure-sang', 5)}</g>`).join('')}
    ${lanterne(`${id}-l1`, x - 250, 120, 56, 140)}${lanterne(`${id}-l2`, x + 250, 120, 56, 140)}${poussieres(x, 420, 380, 240, 70, 'gravure-or-clair', 1139)}`;
}

function quai(): string {
  const id = 'classe-quai', x = 1050;
  const barge = `${cerne(`M${x - 330} 560H${x + 330}Q${x + 320} 690 ${x + 190} 700H${x - 220}Q${x - 310} 680 ${x - 330} 560Z`, 'gravure-bois', 8)}${trait(`M${x - 320} 596H${x + 322}M${x - 308} 636H${x + 306}`, 'gravure-encre', 5, .6)}${cerne(rect(x - 340, 546, 680, 24), 'gravure-bois-clair', 5)}${poutre(x - 20, 556, x - 20, 90, 24)}${poutre(x - 260, 170, x + 220, 130, 15)}${cerne(`M${x - 250} 176Q${x - 290} 330 ${x - 230} 460Q${x - 20} 500 ${x + 200} 430Q${x + 250} 280 ${x + 212} 138Q${x - 20} 210 ${x - 250} 176Z`, 'gravure-os', 7)}${plein(`M${x - 60} 190Q${x - 90} 330 ${x - 50} 482L${x + 60} 474Q${x + 30} 330 ${x + 56} 184Z`, 'gravure-sang')}${cerne(rect(x + 170, 470, 130, 84), 'gravure-bois-clair', 6)}${cerne(trace([[x + 156, 474], [x + 180, 430], [x + 290, 430], [x + 314, 474]]), 'gravure-sang', 5)}${cerne(rect(x + 210, 492, 44, 34), 'gravure-flamme', 4)}${caisse(x - 250, 552, 70)}${caisse(x - 170, 552, 56)}${tonneau(x - 90, 552, 76)}`;
  return `${embrase(id, 'gravure-mauve', 'gravure-sang', 'gravure-flamme', 700, 430, .13, 17)}${plein(rond(700, 410, 66), 'gravure-or-clair')}${[[380, 560, 130, 150, 'gravure-sang', 0], [520, 556, 110, 180, 'gravure-mer', 1], [1400, 560, 140, 190, 'gravure-sang', 2], [1540, 560, 130, 150, 'gravure-bois', 0], [1260, 552, 110, 140, 'gravure-mer', 1]].map(([a, b, l, h, t, k]) => maison(Number(a), Number(b), Number(l), Number(h), String(t), Number(k))).join('')}
    ${plein(rect(-10, 548, 1620, 360), 'gravure-mer-ombre')}${plein('M560 556H850L960 900H430Z', 'gravure-flamme', .28)}${vagues(566, 34, 'gravure-mer-claire')}${barge}${plein(`M${x - 300} 690Q${x} 730 ${x + 290} 690L${x + 250} 740H${x - 260}Z`, 'gravure-encre', .4)}
    ${planches(-10, 780, 1620, 130, 40, 1151)}${[360, 620, 880, 1250, 1540].map((a) => cerne(rect(a - 20, 720, 40, 120), 'gravure-bois-ombre', 6) + cerne(rond(a, 720, 24, 10), 'gravure-bois', 4)).join('')}<path d="M360 748Q490 810 620 748T880 748" fill="none" stroke="var(--gravure-bois-clair)" stroke-width="10"/>${trait(`M1250 740Q1200 690 ${x + 190} 664`, 'gravure-bois-clair', 9)}${lanterne(`${id}-l`, 1400, 640, 60)}${poutre(1400, 840, 1400, 630, 15)}${caisse(440, 830, 110)}${tonneau(540, 836, 110)}${poussieres(x, 430, 480, 220, 50, 'gravure-or-clair', 1153)}`;
}

function falaise(): string {
  const id = 'classe-falaise', x = 1050;
  const mouette = (a: number, b: number, l: number) => trait(`M${a - l} ${b - l * .3}Q${a - l * .4} ${b - l * .7} ${a} ${b}Q${a + l * .4} ${b - l * .7} ${a + l} ${b - l * .3}`, 'gravure-os', l * .16);
  return `${embrase(id, 'gravure-nuit', 'gravure-mer', 'gravure-mer-claire', x + 130, 300, .1, 13)}${plein([[500, 190, 210], [760, 130, 260], [1500, 170, 240], [1300, 90, 200]].map(([a, b, l]) => rond(a, b, l, l * .24) + rond(a + l * .4, b + 34, l * .7, l * .2)).join(''), 'gravure-ciel', .6)}${plein(rect(-10, 520, 1620, 390), 'gravure-mer-ombre')}${vagues(536, 46, 'gravure-mer-claire')}
    ${cerne(trace([[x + 20, 660], [x + 10, 540], [x + 60, 470], [x + 50, 420], [x + 110, 396], [x + 330, 400], [x + 380, 470], [x + 430, 500], [x + 440, 590], [x + 510, 680]]), 'gravure-pierre', 7)}${trait(`M${x + 60} 470l60 50 -20 70M${x + 330} 400l-30 90 40 60 -10 90M${x + 200} 420l20 80`, 'gravure-encre', 5, .5)}${halo(`${id}-feu`, x + 210, 130, 420, 'gravure-flamme', .8)}${plein(trace([[x + 210, 118], [-40, -110], [-40, 260], [x + 210, 142]]) + trace([[x + 210, 118], [1640, 20], [1640, 210], [x + 210, 142]]), 'gravure-or-clair', .3)}${cerne(trace([[x + 150, 404], [x + 168, 170], [x + 252, 170], [x + 270, 404]]), 'gravure-os', 7)}${plein(trace([[x + 164, 236], [x + 168, 190], [x + 252, 190], [x + 256, 236]]) + trace([[x + 157, 320], [x + 161, 278], [x + 259, 278], [x + 263, 320]]), 'gravure-sang')}${cerne(rect(x + 156, 154, 108, 18), 'gravure-fer', 5)}${cerne(rect(x + 176, 98, 68, 58), 'gravure-flamme', 5)}${cerne(`M${x + 164} 100Q${x + 210} 40 ${x + 256} 100Z`, 'gravure-sang', 5)}
    <g transform="translate(700 560) rotate(-5)">${cerne('M-150 0H150Q130 74 70 78H-70Q-130 70 -150 0Z', 'gravure-bois', 7)}${poutre(0, 4, 0, -260, 13)}${cerne('M8 -250Q150 -150 140 -24L8 -14Z', 'gravure-sang', 6)}${cerne('M-8 -240Q-90 -150 -96 -24L-8 -14Z', 'gravure-os', 6)}</g>${plein('M520 640Q600 590 700 626T900 620L880 660H540Z', 'gravure-mer')}${trait('M520 640Q600 590 700 626T900 620', 'gravure-os', 7, .8)}
    ${trait(`M${x} 664Q${x + 120} 620 ${x + 250} 664T${x + 540} 660`, 'gravure-os', 12, .8)}${cerne('M-10 800Q300 730 640 760T1610 740V910H-10Z', 'gravure-pierre-ombre', 7)}${gravats(300, 1600, () => 890, 60, 1161)}${trait('M420 776L560 700M450 780L590 712M420 776L450 780M560 700L590 712M455 758L485 764M500 734L528 742', 'gravure-bois-clair', 6)}${tonneau(1420, 820, 110)}${caisse(1530, 830, 90)}${cerne('M1230 820a70 30 0 1 0 140 0a70 30 0 1 0 -140 0ZM1262 820a38 14 0 1 1 76 0a38 14 0 1 1 -76 0Z', 'gravure-bois-clair', 5)}${[[620, 210, 42], [820, 170, 34], [1480, 330, 40], [940, 320, 28]].map(([a, b, l]) => mouette(a, b, l)).join('')}${poussieres(820, 620, 460, 80, 60, 'gravure-os', 1163)}`;
}

export const couches: FamilleDeCouches = [
  {
    id: 'classe-cour',
    label: 'La salle d’audience',
    svg: gravure('classe-cour', cour()),
  },
  {
    id: 'classe-rempart',
    label: 'Le rempart avant l’assaut',
    svg: gravure('classe-rempart', rempart()),
  },
  {
    id: 'classe-etude',
    label: 'Le cabinet d’étude',
    svg: gravure('classe-etude', etude()),
  },
  {
    id: 'classe-quai',
    label: 'Le quai du Reik',
    svg: gravure('classe-quai', quai()),
  },
  {
    id: 'classe-falaise',
    label: 'Le phare et la tempête',
    svg: gravure('classe-falaise', falaise()),
  },
];
