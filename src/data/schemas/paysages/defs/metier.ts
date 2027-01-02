import type { FamilleDeCouches } from '../types';
import { seedStream } from '../../../../lib/hash';
import { n, sapin } from '../formes';
import {
  caisse,
  cerne,
  chandelle,
  coffre,
  crane,
  embrase,
  flamme,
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
  toile,
  toits,
  tonneau,
  trace,
  trait,
} from '../gravure';
import { arbre, lanterne, maison, montagne, nappe, ogive, table } from '../mobilier';

const TAU = Math.PI * 2;
/** Une chope posée en `(x, y)`, haute de `h`, sa mousse. */
const chope = (x: number, y: number, h: number): string => `<path d="M${n(x + h * .36)} ${n(y - h * .72)}h${n(h * .26)}v${n(h * .44)}h${n(-h * .26)}" fill="none" stroke="var(--gravure-encre)" stroke-width="${n(h * .16)}"/>${cerne(rect(x - h * .38, y - h * .86, h * .76, h * .86), 'gravure-bois-clair', 3)}${trait(`M${n(x - h * .12)} ${n(y - h * .8)}V${n(y - 2)}M${n(x + h * .14)} ${n(y - h * .8)}V${n(y - 2)}`, 'gravure-encre', 2, .6)}${cerne(`M${n(x - h * .44)} ${n(y - h * .8)}q${n(h * .02)} ${n(-h * .26)} ${n(h * .24)} ${n(-h * .2)}q${n(h * .18)} ${n(-h * .16)} ${n(h * .34)} 0q${n(h * .3)} ${n(-h * .02)} ${n(h * .3)} ${n(h * .2)}Z`, 'gravure-os', 3)}`;

function taverne(): string {
  const id = 'metier-taverne', x = 1050;
  return `${planches(-10, -10, 1620, 680, 58, 501, true)}${[-10, 420, 760, 1340, 1600].map((a) => poutre(a, -10, a, 670, 30)).join('')}${poutre(-20, 60, 1620, 60, 44)}${halo(`${id}-salle`, x, 300, 800, 'gravure-flamme', .55)}
    ${cerne(rect(1180, 90, 330, 560), 'gravure-pierre', 6)}${mur(1186, 96, 318, 550, 42, 503)}${cerne(`M1220 650V430Q1220 350 1345 346T1470 430V650Z`, 'gravure-encre', 7)}${halo(`${id}-atre`, 1345, 560, 420, 'gravure-flamme', .95)}${[-62, 0, 58].map((d, k) => flamme(1345 + d, 640, 130 + (k % 2) * 60)).join('')}${poutre(1260, 640, 1430, 630, 26)}${cerne(rect(1160, 300, 370, 34), 'gravure-bois', 5)}${[1200, 1250, 1440].map((a) => chope(a, 300, 46)).join('')}${crane(1350, 298, 54)}${trait('M1320 240Q1260 210 1262 150M1380 240Q1440 210 1438 150M1290 206L1250 200M1410 206L1452 200', 'gravure-os', 12)}
    ${[820, 940, 1060].map((a) => tonneau(a, 300, 130, true)).join('')}${cerne(rect(770, 300, 360, 22), 'gravure-bois', 4)}${cerne(rect(780, 400, 340, 14), 'gravure-bois', 4)}${[800, 838, 880, 916, 964, 1000, 1046, 1090].map((a, k) => (k % 3 ? cerne(`M${a - 5} 346V362Q${a - 15} 370 ${a - 14} 400H${a + 14}Q${a + 15} 370 ${a + 5} 362V346Z`, k % 2 ? 'gravure-feuille' : 'gravure-sang', 3) : chope(a, 400, 44))).join('')}
    ${cerne(rect(700, 500, 450, 170), 'gravure-bois', 6)}${planches(706, 524, 438, 142, 46, 507, true, 'gravure-bois')}${cerne(rect(680, 482, 490, 30), 'gravure-bois-clair', 5)}${[740, 800, 1110].map((a) => chope(a, 482, 54)).join('')}${chandelle(`${id}-a`, 960, 482, 46)}${plein(rect(0, 660, 1600, 240), 'gravure-bois-ombre')}${planches(0, 660, 1600, 240, 44, 509)}${halo(`${id}-sol`, 1300, 700, 520, 'gravure-flamme', .6, 110)}
    ${cerne(rond(960, 190, 170, 26), 'gravure-bois', 5)}${trait('M960 0V166M800 186L960 60L1120 186', 'gravure-encre', 6)}${[-150, -80, 0, 80, 150].map((d, k) => halo(`${id}-l${k}`, 960 + d, 140, 90, 'gravure-flamme', .6) + cerne(rect(954 + d, 158 + (k % 2) * 12, 12, 30), 'gravure-os', 3) + flamme(960 + d, 158 + (k % 2) * 12, 32)).join('')}
    ${table(560, 700, 300, 120)}${chope(500, 682, 58)}${chope(620, 682, 58)}${chandelle(`${id}-b`, 560, 682, 46)}${table(1230, 760, 380, 130)}${chope(1120, 742, 66)}${chope(1330, 742, 66)}${cerne(`M1180 742q40 -60 90 0Z`, 'gravure-bois-clair', 4)}${poussieres(x, 360, 460, 240, 60, 'gravure-or-clair', 511)}`;
}

function atelier(): string {
  const id = 'metier-atelier', x = 1050;
  const outil = (a: number, k: number) => poutre(a, 210, a, 330, 10) + [cerne(rect(a - 30, 190, 60, 34), 'gravure-fer', 4), cerne(trace([[a - 8, 210], [a - 46, 180], [a - 40, 246], [a - 8, 236]]), 'gravure-pierre-claire', 4), cerne(`M${a - 24} 330L${a - 8} 200H${a + 8}L${a + 24} 330Z`, 'gravure-pierre-claire', 4), cerne(rond(a, 200, 26), 'gravure-fer', 4)][k % 4];
  return `${mur(-10, -10, 1620, 690, 54, 521)}${halo(`${id}-forge`, 1330, 440, 760, 'gravure-flamme', .8)}${poutre(-20, 40, 1620, 40, 40)}${poutre(700, 40, 620, 180, 24)}${poutre(1160, 40, 1240, 180, 24)}${cerne(rect(600, 170, 420, 20), 'gravure-bois', 4)}${[630, 700, 770, 840, 910, 980].map(outil).join('')}
    ${cerne(trace([[1160, 300], [1230, 110], [1260, -10], [1420, -10], [1450, 110], [1530, 300]]), 'gravure-pierre', 7)}${mur(1236, 0, 210, 290, 38, 523)}${cerne(rect(1150, 290, 390, 36), 'gravure-pierre-claire', 5)}${cerne(rect(1170, 500, 350, 170), 'gravure-pierre', 6)}${mur(1176, 506, 338, 160, 36, 527)}${plein(rect(1190, 326, 310, 174), 'gravure-encre', .85)}${[1230, 1290, 1350, 1410, 1460].map((a, k) => flamme(a, 506, 90 + (k % 2) * 60)).join('')}${cerne('M1190 510Q1345 470 1500 510Z', 'gravure-sang', 4)}
    ${plein(rect(0, 660, 1600, 240), 'gravure-pierre-ombre')}${paves(660, x, 'gravure-pierre-ombre', 'gravure-encre', .7)}${halo(`${id}-sol`, 1250, 720, 560, 'gravure-flamme', .7, 120)}
    ${cerne(`M${x - 88} 740L${x - 70} 620H${x + 70}L${x + 88} 740Z`, 'gravure-bois', 6)}${trait(`M${x - 84} 700H${x + 84}M${x - 76} 650H${x + 76}`, 'gravure-fer', 11)}${cerne(`M${x - 190} 520Q${x - 130} 516 ${x - 84} 508H${x + 126}V552Q${x + 60} 556 ${x + 46} 590L${x + 74} 622H${x - 74}L${x - 46} 590Q${x - 60} 560 ${x - 110} 560T${x - 190} 520Z`, 'gravure-fer', 6)}${plein(`M${x - 176} 522Q${x - 130} 520 ${x - 84} 513H${x + 120}V522H${x - 80}Z`, 'gravure-pierre-claire')}
    <g transform="translate(${x - 10} 504) rotate(-5)">${cerne(trace([[-130, -12], [110, -12], [140, 0], [110, 6], [-130, 6]]), 'gravure-flamme', 4)}${plein(rect(-20, -10, 110, 9), 'gravure-or-clair')}</g><g transform="translate(${x + 30} 490) rotate(28)">${poutre(0, 0, 0, -190, 15)}${cerne(rect(-46, -46, 92, 48), 'gravure-pierre-claire', 5)}</g>${Array.from({ length: 24 }, (_, k) => { const a = Math.PI * (1 + k / 23), q = 60 + (k * 37) % 130; return trait(`M${n(x + Math.cos(a) * q * .5)} ${n(496 + Math.sin(a) * q * .5)}L${n(x + Math.cos(a) * q)} ${n(496 + Math.sin(a) * q)}`, 'gravure-or-clair', 4, .9); }).join('')}
    ${table(640, 600, 360, 130)}${cerne('M520 582V500Q520 470 560 470T600 500V582ZM540 500h42', 'gravure-pierre-claire', 4)}${cerne(rond(690, 540, 42), 'gravure-bois', 5)}${cerne(rond(690, 540, 12), 'gravure-laiton', 4)}${caisse(480, 760, 130)}${tonneau(1540, 780, 150)}${cerne(rond(820, 720, 64), 'gravure-bois', 6)}<path d="${rond(820, 720, 52)}" fill="none" stroke="var(--gravure-encre)" stroke-width="5"/>${[0, 1, 2].map((k) => poutre(820 + Math.cos(k * TAU / 6) * 50, 720 + Math.sin(k * TAU / 6) * 50, 820 - Math.cos(k * TAU / 6) * 50, 720 - Math.sin(k * TAU / 6) * 50, 10)).join('')}${poussieres(1200, 420, 380, 240, 70, 'gravure-flamme', 529)}`;
}

function bande(): string {
  const id = 'metier-bande', x = 1050, r = seedStream(541);
  const carte = (a: number, b: number, t: number, c: string) => `<g transform="translate(${a} ${b}) rotate(${t})">${cerne(rect(-20, -28, 40, 56), 'gravure-os', 3)}${plein(trace([[0, -13], [10, 0], [0, 13], [-10, 0]]), c)}</g>`;
  const dague = (a: number, b: number, t: number, h: number) => `<g transform="translate(${a} ${b}) rotate(${t})">${cerne(trace([[-7, -h * .62], [7, -h * .62], [0, 0]]), 'gravure-pierre-claire', 3)}${cerne(rect(-20, -h * .68, 40, 8), 'gravure-laiton', 3)}${cerne(rect(-5, -h, 10, h * .32), 'gravure-sang', 3)}</g>`;
  return `${mur(-10, -10, 1620, 690, 54, 543)}${cerne(`M${x - 600} 690V330Q${x - 600} 30 ${x - 60} 20H${x + 60}Q${x + 600} 30 ${x + 600} 330V690`, 'gravure-pierre-ombre', 7)}${mur(x - 590, 60, 1180, 620, 44, 547, 'gravure-nuit', (px, py) => Math.hypot((px - x) / 580, (py - 420) / 380) > 1 && py < 420)}${halo(`${id}-lampe`, x, 330, 620, 'gravure-flamme', .9)}
    ${cerne(rect(1310, 300, 170, 370), 'gravure-bois-ombre', 7)}${planches(1316, 306, 158, 360, 40, 551, true)}${trait('M1316 380H1474M1316 590H1474', 'gravure-fer', 14)}${cerne(rect(1356, 350, 78, 26), 'gravure-encre', 4)}${plein('M1372 363q10 -9 20 0q-10 8 -20 0ZM1402 363q10 -9 20 0q-10 8 -20 0Z', 'gravure-flamme')}${[0, 1, 2, 3].map((k) => cerne(rect(1480 + k * 34, 640 - k * 52, 160, 54), 'gravure-pierre', 4)).join('')}
    ${cerne(rect(620, 250, 250, 180), 'gravure-os', 5)}${trait('M650 290Q700 260 740 300T840 290M650 350H720L760 320L830 370M690 400H800', 'gravure-bois', 5)}${trait('M700 330l30 30m0 -30l-30 30', 'gravure-sang', 9)}${dague(640, 262, 190, 70)}${dague(852, 262, 170, 70)}${plein(rect(0, 670, 1600, 230), 'gravure-nuit')}${paves(670, x, 'gravure-nuit', 'gravure-encre', .9)}${halo(`${id}-sol`, x, 740, 560, 'gravure-flamme', .55, 120)}
    ${caisse(560, 700, 130)}${caisse(680, 706, 110)}${caisse(606, 598, 100)}${tonneau(470, 720, 150)}${coffre(800, 720, 180, true)}${lanterne(`${id}-pendue`, x, 190, 110, 200)}${cerne(rond(x, 590, 250, 52), 'gravure-bois', 6)}${plein(rond(x - 20, 580, 214, 36), 'gravure-bois-clair', .45)}${cerne(`M${x - 34} 640L${x - 26} 760H${x + 26}L${x + 34} 640Z`, 'gravure-bois-ombre', 5)}${cerne(rect(x - 90, 752, 180, 22), 'gravure-bois', 5)}
    ${carte(x - 130, 582, -24, 'gravure-sang')}${carte(x - 90, 570, -6, 'gravure-encre')}${carte(x - 52, 578, 14, 'gravure-sang')}${carte(x + 150, 590, 62, 'gravure-encre')}${Array.from({ length: 24 }, () => { const u = r() * TAU, q = Math.sqrt(r()); return cerne(rond(x + 50 + Math.cos(u) * 56 * q, 582 + Math.sin(u) * 16 * q - (1 - q) * 26, 9, 6), r() < .6 ? 'gravure-or' : 'gravure-or-clair', 2); }).join('')}${dague(x + 130, 560, 24, 120)}${chope(x - 180, 590, 54)}${crane(x - 10, 560, 46)}${toile(x - 590, 120, 200, 1, 1)}${nappe(x, 200, 700, 'gravure-os', .06, 557)}`;
}

function etal(): string {
  const id = 'metier-etal', x = 1050, r = seedStream(561);
  const stand = (a: number, b: number, l: number, c: string, k: number) => { const h = l * .7; return poutre(a - l * .46, b, a - l * .46, b - h, 12) + poutre(a + l * .46, b, a + l * .46, b - h, 12) + cerne(rect(a - l / 2, b - h * .42, l, h * .42), 'gravure-bois', 5) + planches(a - l / 2 + 4, b - h * .36, l - 8, h * .34, l * .14, 563 + k, true, 'gravure-bois')
    + Array.from({ length: 15 }, (_, j) => cerne(rond(a - l * .4 + (j % 8) * l * .114 + (j > 7 ? l * .05 : 0), b - h * (j > 7 ? .54 : .46), l * .05), ['gravure-sang', 'gravure-feuille-claire', 'gravure-flamme', 'gravure-os', 'gravure-mauve'][(j + k * 2 + (j > 7 ? 1 : 0)) % 5], 3)).join('')
    + Array.from({ length: 8 }, (_, j) => { const u = a - l * .6 + j * l * .15, v = a - l * .48 + j * l * .12; return cerne(`M${n(v)} ${n(b - h * 1.24)}h${n(l * .12)}L${n(u + l * .15)} ${n(b - h * .86)}q${n(-l * .075)} ${n(l * .09)} ${n(-l * .15)} 0Z`, j % 2 ? 'gravure-os' : c, 4); }).join(''); };
  const fanions = Array.from({ length: 15 }, (_, k) => { const a = 420 + k * 84, b = 176 + Math.sin(k / 14 * Math.PI) * 60; return cerne(trace([[a, b], [a + 44, b + 4], [a + 20, b + 52]]), ['gravure-sang', 'gravure-or', 'gravure-mer'][k % 3], 3); }).join('');
  return `${embrase(id, 'gravure-mer', 'gravure-mer-claire', 'gravure-or-clair', x, 520, .22, 15)}${toits(560, 260, 567, 'gravure-pierre', .5)}${maison(440, 640, 210, 250, 'gravure-sang', 0)}${maison(1390, 640, 230, 270, 'gravure-mer', 1)}${maison(680, 620, 170, 200, 'gravure-bois', 2)}${maison(1240, 620, 160, 210, 'gravure-sang', 1)}
    ${cerne(rect(x - 90, 250, 180, 390), 'gravure-pierre', 6)}${mur(x - 84, 256, 168, 380, 36, 569)}${cerne(trace([[x - 116, 256], [x, 40], [x + 116, 256]]), 'gravure-verre', 6)}${cerne(rond(x, 330, 50), 'gravure-os', 5)}${trait(`M${x} 330V296M${x} 330L${x + 24} 344`, 'gravure-encre', 7)}${cerne(ogive(x, 640, 100, 190), 'gravure-nuit', 6)}${trait('M400 170Q760 250 1050 232T1620 160', 'gravure-encre', 4)}${fanions}
    ${paves(630, x, 'gravure-pierre', 'gravure-encre', .55)}${halo(`${id}-sol`, x, 720, 700, 'gravure-or-clair', .6, 130)}${stand(560, 720, 250, 'gravure-mer', 1)}${stand(1500, 720, 260, 'gravure-feuille', 2)}${stand(x, 760, 380, 'gravure-sang', 0)}
    ${caisse(790, 780, 90)}${tonneau(1330, 790, 120)}${[1270, 1230].map((a, k) => cerne(`M${a - 34} 790Q${a - 44} 740 ${a - 14} 722L${a - 20} 708H${a + 20}L${a + 14} 722Q${a + 44} 740 ${a + 34} 790Z`, k ? 'gravure-os' : 'gravure-bois-clair', 4)).join('')}<g transform="translate(${x + 120} 590)">${trait('M0 20V-46M-52 -40H52', 'gravure-laiton', 7)}${trait('M-52 -40l-20 40M-52 -40l20 40M52 -40l-20 52M52 -40l20 52', 'gravure-laiton', 3)}${cerne('M-76 0h48q-6 18 -24 18t-24 -18ZM28 12h48q-6 18 -24 18t-24 -18Z', 'gravure-or', 3)}</g>${Array.from({ length: 5 }, () => { const a = 500 + r() * 1000, b = 60 + r() * 90; return trait(`M${n(a)} ${n(b)}q14 -14 26 0q12 -14 26 0`, 'gravure-encre', 4, .8); }).join('')}`;
}

function domaine(): string {
  const id = 'metier-domaine', x = 1080, r = seedStream(571);
  const rangs = Array.from({ length: 9 }, (_, k) => `M${n(x + 60 + k * 20)} 560L${n(x + 20 + k * 130)} 900`).join('');
  const tour = (a: number, l: number, y: number, t: string) => cerne(rect(a - l / 2, y, l, 560 - y), 'gravure-os', 6) + plein(rect(a + l * .1, y + 3, l * .36, 554 - y), 'gravure-encre', .25) + cerne(trace([[a - l * .7, y + 6], [a, y - l * 1.5], [a + l * .7, y + 6]]), t, 6) + cerne(ogive(a, y + 110, l * .3, 70), 'gravure-flamme', 4) + trait(`M${a} ${n(y - l * 1.5)}v-54`, 'gravure-encre', 6) + cerne(`M${a} ${n(y - l * 1.5 - 54)}q28 -14 62 4l-14 14l14 16q-34 -14 -62 0Z`, 'gravure-sang', 4);
  return `${embrase(id, 'gravure-ciel', 'gravure-sang', 'gravure-flamme', 700, 500, .16, 17)}${plein(rond(700, 470, 84), 'gravure-or-clair')}${montagne(1480, 300, 420, 620, 'gravure-mauve', 'gravure-sang')}${montagne(520, 350, 420, 620, 'gravure-mauve', 'gravure-sang')}${plein('M0 900V590Q360 520 720 570T1600 530V900Z', 'gravure-feuille-ombre')}${Array.from({ length: 15 }, (_, k) => plein(sapin(390 + k * 26 + r() * 12, 600, 90 + r() * 60, r), 'gravure-nuit')).join('')}
    ${plein(`M500 900Q700 560 ${x} 540T1600 600V900Z`, 'gravure-feuille')}${halo(`${id}-manoir`, x, 450, 420, 'gravure-or-clair', .5)}${tour(x - 210, 110, 250, 'gravure-mer')}${tour(x + 230, 120, 210, 'gravure-mer')}${cerne(rect(x - 160, 310, 330, 250), 'gravure-os', 6)}${cerne(trace([[x - 186, 316], [x - 110, 190], [x + 120, 190], [x + 196, 316]]), 'gravure-sang', 6)}${trait(`M${x - 126} 220H${x + 138}M${x - 146} 252H${x + 158}M${x - 166} 284H${x + 176}`, 'gravure-encre', 3, .5)}${[-118, -50, 60, 128].map((d) => cerne(ogive(x + d, 420, 38, 70), 'gravure-flamme', 4)).join('')}${[-118, 128].map((d) => cerne(ogive(x + d, 520, 38, 70), 'gravure-flamme', 4)).join('')}${cerne(ogive(x + 5, 560, 90, 130), 'gravure-bois', 6)}${cerne(trace([[x - 48, 400], [x + 58, 400], [x + 48, 352], [x - 38, 352]]), 'gravure-sang', 4)}${cerne(rect(x + 30, 130, 34, 70), 'gravure-pierre', 5)}
    ${plein(`M${x - 46} 560H${x + 56}Q${x + 20} 660 ${x - 60} 720T${x - 200} 900H${x - 520}Q${x - 360} 760 ${x - 180} 690T${x - 46} 560Z`, 'route')}${trait(rangs, 'gravure-bois-ombre', 20)}${trait(rangs, 'gravure-feuille-claire', 9, .8)}${Array.from({ length: 60 }, () => { const u = r(), k = Math.floor(r() * 9), a = x + 60 + k * 20 + (110 * k - 40) * u, b = 560 + 340 * u; return plein(rond(a + 6, b, 3 + u * 9), 'gravure-mauve'); }).join('')}
    ${Array.from({ length: 9 }, (_, k) => cerne(`M${480 + k * 42} ${790 + (k % 3) * 22}l10 -44q12 -20 24 0l10 44Z`, 'gravure-or', 4)).join('')}${arbre(1560, 640, 260, 577)}${arbre(1440, 610, 170, 579)}${poussieres(x, 440, 520, 220, 60, 'gravure-or-clair', 587)}`;
}

function troupe(): string {
  const id = 'metier-troupe', x = 1050;
  const rideau = (s: 1 | -1) => { const p = (u: number) => n(x + s * u); return cerne(`M${p(560)} 60H${p(210)}C${p(230)} 250 ${p(330)} 380 ${p(430)} 440C${p(400)} 520 ${p(410)} 600 ${p(420)} 680H${p(560)}Z`, 'gravure-sang', 7) + trait([300, 380, 460, 520].map((u, k) => `M${p(u)} 90C${p(u + 10)} 260 ${p(u + 60 - k * 8)} 380 ${p(Math.min(545, 440 + k * 30))} 440V670`).join(''), 'gravure-sang-ombre', 12, .9) + trait(`M${p(210)} 74C${p(230)} 250 ${p(330)} 380 ${p(430)} 440`, 'gravure-or', 9) + cerne(rect(Math.min(x + s * 420, x + s * 560), 430, 140, 20), 'gravure-or', 4); };
  const masque = (a: number, b: number, q: number, rit: boolean, c: string) => `<g transform="translate(${a} ${b}) scale(${q})">${cerne('M-50 -56Q0 -76 50 -56Q58 30 0 74Q-58 30 -50 -56Z', c, 5)}${plein(rit ? 'M-34 -18Q-20 -36 -6 -18Q-20 -12 -34 -18ZM34 -18Q20 -36 6 -18Q20 -12 34 -18ZM-28 18Q0 56 28 18Q0 30 -28 18Z' : 'M-34 -26Q-20 -12 -6 -18Q-20 -32 -34 -26ZM34 -26Q20 -12 6 -18Q20 -32 34 -26ZM-26 42Q0 8 26 42Q0 26 -26 42Z', 'gravure-encre')}</g>`;
  return `${plein(rect(0, 0, 1600, 900), 'gravure-nuit')}${planches(-10, -10, 1620, 680, 62, 591, true)}${cerne(rect(x - 560, 50, 1120, 640), 'gravure-mer-ombre', 8)}${plein(rect(x - 552, 58, 1104, 400), 'gravure-mer')}${plein(rond(x + 120, 210, 80), 'gravure-or-clair')}${plein(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * TAU, e = .09; return trace([[x + 120 + Math.cos(a - e) * 92, 210 + Math.sin(a - e) * 92], [x + 120 + Math.cos(a) * 134, 210 + Math.sin(a) * 134], [x + 120 + Math.cos(a + e) * 92, 210 + Math.sin(a + e) * 92]]); }).join(''), 'gravure-or')}
    ${[[-240, 240], [-60, 150], [260, 300]].map(([d, y]) => cerne(`M${x + d - 60} ${y}q4 -36 44 -30q20 -34 58 -8q44 -4 40 38Z`, 'gravure-os', 4) + trait(`M${x + d} 50V${y - 30}`, 'gravure-encre', 3)).join('')}${cerne(`M${x - 420} 640V460L${x - 250} 340L${x - 120} 470L${x - 10} 400L${x + 140} 500L${x + 300} 380L${x + 430} 480V640Z`, 'gravure-feuille', 6)}
    ${cerne(`M${x - 130} 640V430h34v-28h30v28h32v-28h30v28h32v-28h30v28h34V640Z`, 'gravure-pierre', 6)}${cerne(ogive(x - 20, 640, 80, 130), 'gravure-encre', 5)}${rideau(1)}${rideau(-1)}${cerne(`M${x - 590} 20H${x + 590}V110${Array.from({ length: 8 }, () => 'q-73.75 70 -147.5 0').join('')}Z`, 'gravure-sang', 7)}${trait(`M${x + 590} 104${Array.from({ length: 8 }, () => 'q-73.75 70 -147.5 0').join('')}`, 'gravure-or', 10)}${masque(x - 52, 92, 1.1, true, 'gravure-or')}${masque(x + 56, 104, 1.05, false, 'gravure-os')}
    ${cerne(trace([[x - 620, 640], [x + 620, 640], [x + 720, 760], [x - 720, 760]]), 'gravure-bois', 7)}${trait(Array.from({ length: 13 }, (_, k) => `M${x - 560 + k * 93} 644L${n(x - 650 + k * 108)} 756`).join(''), 'gravure-encre', 4, .6)}${cerne(rect(x - 724, 758, 1448, 90), 'gravure-bois-ombre', 6)}${halo(`${id}-scene`, x, 640, 620, 'gravure-or-clair', .7, 150)}${rai(`${id}-g`, x - 430, x - 390, -10, x - 240, x + 90, 740, 'gravure-or-clair', .5)}${rai(`${id}-d`, x + 390, x + 430, -10, x - 90, x + 240, 740, 'gravure-or-clair', .5)}
    ${Array.from({ length: 9 }, (_, k) => { const a = x - 480 + k * 120; return halo(`${id}-r${k}`, a, 744, 74, 'gravure-flamme', .8) + cerne(`M${a - 24} 764Q${a - 24} 734 ${a} 734T${a + 24} 764Z`, 'gravure-laiton', 4); }).join('')}${poussieres(x, 400, 420, 260, 60, 'gravure-or-clair', 593)}`;
}

function edition(): string {
  const id = 'metier-edition', x = 1050, r = seedStream(601);
  const feuille = (a: number, b: number, l: number, t: number) => { const lignes = Array.from({ length: 7 }, (_, k) => `M${n(-l * .36)} ${n(l * (.34 + k * .13))}h${n(l * (.5 + r() * .22))}`).join(''); return `<g transform="translate(${n(a)} ${n(b)}) rotate(${n(t)})">${cerne(rect(-l / 2, 0, l, l * 1.34), 'gravure-os', 3)}${plein(rect(-l * .36, l * .12, l * .3, l * .14), 'gravure-sang')}${trait(lignes, 'gravure-encre', 3, .7)}</g>`; };
  const corde = (y: number, k: number, l: number, x0: number) => trait(`M${x0} ${y}Q${x0 + 540} ${y + 50} ${x0 + 1160} ${y - 6}`, 'gravure-encre', 5) + Array.from({ length: k }, (_, j) => { const u = (j + .7) / (k + .4), a = x0 + u * 1160; return feuille(a, y + 4 + Math.sin(u * Math.PI) * 24, l, r() * 8 - 4) + cerne(rect(a - 5, y - 4 + Math.sin(u * Math.PI) * 24, 10, 22), 'gravure-bois-clair', 2.5); }).join('');
  const casse = (a: number, b: number, l: number) => cerne(trace([[a, b], [a + l, b], [a + l + 30, b + 110], [a - 30, b + 110]]), 'gravure-bois', 5) + trait(Array.from({ length: 6 }, (_, k) => `M${n(a + l * (k + 1) / 7)} ${b + 4}L${n(a - 30 + (l + 60) * (k + 1) / 7)} ${b + 106}`).join('') + `M${a - 9} ${b + 36}H${a + l + 9}M${a - 20} ${b + 72}H${a + l + 20}`, 'gravure-encre', 5) + Array.from({ length: 46 }, () => plein(rect(a + 6 + r() * (l - 16), b + 8 + r() * 94, 7, 7), r() < .5 ? 'gravure-pierre-claire' : 'gravure-fer')).join('') + poutre(a - 10, b + 110, a - 10, b + 240, 16) + poutre(a + l + 10, b + 110, a + l + 10, b + 240, 16);
  return `${mur(-10, -10, 1620, 690, 54, 603, 'gravure-bois-ombre')}${[430, 1600].map((a) => poutre(a, -10, a, 680, 34)).join('')}${poutre(-20, 30, 1620, 30, 40)}${halo(`${id}-salle`, x, 360, 760, 'gravure-flamme', .65)}${[560, 1400].map((a) => cerne(ogive(a, 420, 130, 250), 'gravure-nuit', 7) + trait(`M${a} 420V170M${a - 65} 310H${a + 65}`, 'gravure-bois', 9) + plein(rond(a + 24, 230, 17), 'gravure-lune')).join('')}${corde(74, 11, 76, 440)}
    ${plein(rect(0, 670, 1600, 230), 'gravure-bois-ombre')}${planches(0, 670, 1600, 230, 42, 607)}${halo(`${id}-sol`, x, 730, 600, 'gravure-flamme', .5, 120)}${casse(480, 500, 210)}${casse(1340, 500, 210)}
    ${[-150, 150].map((d) => poutre(x + d, 190, x + d, 760, 44)).join('')}${cerne(rect(x - 200, 170, 400, 60), 'gravure-bois', 6)}${plein(rect(x - 192, 176, 384, 14), 'gravure-bois-clair', .8)}${cerne(rect(x - 180, 560, 360, 46), 'gravure-bois', 6)}${cerne(rect(x - 28, 230, 56, 180), 'gravure-fer', 5)}${trait([250, 276, 302, 328, 354, 380].map((b) => `M${x - 28} ${b + 12}L${x + 28} ${b}`).join(''), 'gravure-encre', 6)}${poutre(x - 20, 330, x + 260, 290, 20)}${cerne(rond(x + 262, 290, 17), 'gravure-laiton', 4)}${cerne(rect(x - 120, 408, 240, 46), 'gravure-bois-clair', 6)}${cerne(rect(x - 104, 454, 208, 18), 'gravure-fer', 5)}
    ${cerne(trace([[x - 130, 530], [x + 130, 530], [x + 170, 562], [x - 170, 562]]), 'gravure-pierre-claire', 5)}${cerne(trace([[x - 84, 534], [x + 84, 534], [x + 108, 556], [x - 108, 556]]), 'gravure-os', 3)}${trait(`M${x - 74} 541H${x - 8}M${x - 80} 549H${x - 6}M${x + 10} 541H${x + 74}M${x + 8} 549H${x + 84}`, 'gravure-encre', 3)}${cerne(rect(x - 200, 740, 400, 30), 'gravure-bois', 6)}${Array.from({ length: 7 }, (_, k) => cerne(rect(x - 110 + (k % 2) * 8, 722 - k * 13, 190, 13), ['gravure-sang', 'gravure-mer', 'gravure-bois-clair', 'gravure-feuille'][k % 4], 3) + plein(rect(x + 50 + (k % 2) * 8, 725 - k * 13, 26, 7), 'gravure-os')).join('')}
    ${lanterne(`${id}-l`, x - 300, 250, 86, 220)}${lanterne(`${id}-m`, x + 330, 250, 86, 220)}${feuille(820, 730, 74, 64)}${feuille(1320, 790, 80, -72)}${tonneau(1290, 760, 110)}${plein(rond(1290, 652, 30, 7), 'gravure-encre')}`;
}

function coursiers(): string {
  const id = 'metier-coursiers', x = 1060, r = seedStream(611);
  const roue = (a: number, b: number, q: number) => `<path d="${rond(a, b, q)}" fill="none" stroke="var(--gravure-encre)" stroke-width="22"/><path d="${rond(a, b, q)}" fill="none" stroke="var(--gravure-laiton)" stroke-width="11"/>${[0, 1, 2, 3].map((k) => poutre(a + Math.cos(k * TAU / 8) * q * .94, b + Math.sin(k * TAU / 8) * q * .94, a - Math.cos(k * TAU / 8) * q * .94, b - Math.sin(k * TAU / 8) * q * .94, 10)).join('')}${cerne(rond(a, b, q * .2), 'gravure-laiton', 4)}`;
  const malle = (a: number, b: number, l: number, h: number, c: string) => cerne(rect(a, b - h, l, h), c, 4) + trait(`M${a + l * .25} ${b - h}v${h}M${a + l * .75} ${b - h}v${h}`, 'gravure-laiton', 7);
  return `${embrase(id, 'gravure-mer-ombre', 'gravure-mauve', 'gravure-flamme', 660, 500, .18, 17)}${plein(rond(660, 490, 96), 'gravure-or-clair')}${montagne(1400, 210, 520, 640, 'gravure-mauve', 'gravure-sang', 'gravure-os')}${montagne(960, 300, 380, 640, 'gravure-mauve', 'gravure-sang')}${plein('M0 900V580Q400 540 800 580T1600 560V900Z', 'gravure-feuille-ombre')}${Array.from({ length: 20 }, (_, k) => plein(sapin(900 + k * 38 + r() * 14, 620, 130 + r() * 110, r), 'gravure-nuit')).join('')}
    ${plein('M600 560H690Q760 640 900 690T1600 780V900H300Q470 700 600 560Z', 'route')}${trait('M646 566Q700 680 1000 780M632 570Q600 700 700 880', 'gravure-bois-ombre', 7, .6)}${plein('M0 900V700Q240 640 430 740T560 900ZM1100 900Q1300 830 1600 840V900Z', 'gravure-feuille')}
    ${poutre(500, 800, 500, 400, 22)}${[[460, -6, 'gravure-bois'], [520, 7, 'gravure-bois-clair']].map(([b, t, c], k) => `<g transform="translate(500 ${b}) rotate(${t})">${cerne(k ? 'M30 -24H-130L-162 0L-130 24H30Z' : 'M-30 -24H130L162 0L130 24H-30Z', String(c), 5)}${trait(k ? 'M-110 -4H4M-90 10H-20' : 'M-6 -4H112M-2 10H70', 'gravure-encre', 5)}</g>`).join('')}${lanterne(`${id}-p`, 548, 560, 50)}
    ${malle(x - 130, 330, 140, 60, 'gravure-bois')}${malle(x + 20, 330, 110, 44, 'gravure-sang')}${malle(x - 80, 270, 130, 50, 'gravure-feuille')}${cerne(`M${x - 190} 330H${x + 190}L${x + 210} 350H${x - 210}Z`, 'gravure-laiton', 5)}${cerne(`M${x - 196} 350H${x + 196}Q${x + 210} 470 ${x + 170} 590H${x - 170}Q${x - 210} 470 ${x - 196} 350Z`, 'gravure-sang', 7)}${plein(`M${x - 184} 358H${x - 60}V584H${x - 160}Q${x - 196} 470 ${x - 184} 358Z`, 'gravure-sang-ombre', .55)}
    ${cerne(rect(x - 64, 366, 128, 216), 'gravure-sang-ombre', 5)}${[-160, -46, 82].map((d, k) => cerne(rect(x + d, 384, k === 1 ? 92 : 76, 84), 'gravure-or-clair', 5) + trait(`M${x + d + (k === 1 ? 46 : 38)} 384v84`, 'gravure-laiton', 5)).join('')}${halo(`${id}-c`, x, 426, 190, 'gravure-flamme', .5)}${cerne(`M${x - 24} 500C${x - 40} 500 ${x - 40} 536 ${x - 14} 536H${x + 14}C${x + 40} 536 ${x + 40} 500 ${x + 24} 500M${x - 14} 536a16 16 0 0 0 28 0`, 'gravure-or', 4)}
    ${cerne(`M${x - 196} 380H${x - 300}L${x - 320} 470H${x - 196}Z`, 'gravure-bois', 6)}${cerne(rect(x - 330, 466, 140, 18), 'gravure-bois-clair', 5)}${poutre(x - 340, 600, x + 230, 600, 24)}${trait(`M${x - 340} 600L${x - 520} 640`, 'gravure-encre', 20)}${trait(`M${x - 340} 600L${x - 520} 640`, 'gravure-bois-clair', 11)}${roue(x - 220, 650, 80)}${roue(x + 150, 630, 104)}${lanterne(`${id}-g`, x - 214, 388, 60)}${lanterne(`${id}-h`, x + 218, 388, 60)}
    ${nappe(x + 260, 750, 640, 'gravure-or-clair', .16, 613)}${cerne(rect(1380, 720, 90, 120), 'gravure-pierre', 5)}${trait('M1400 752H1450M1410 780H1440', 'gravure-encre', 6)}${poussieres(700, 480, 460, 200, 60, 'gravure-or-clair', 617)}`;
}

/** La famille « métier » : ce qu'un héros peut fonder ou tenir. */
export const couches: FamilleDeCouches = [
  {
    id: 'metier-taverne',
    label: 'La salle et son âtre',
    svg: gravure('metier-taverne', taverne()),
  },
  {
    id: 'metier-atelier',
    label: 'L’enclume et la forge',
    svg: gravure('metier-atelier', atelier()),
  },
  {
    id: 'metier-bande',
    label: 'La cave aux cartes',
    svg: gravure('metier-bande', bande()),
  },
  {
    id: 'metier-etal',
    label: 'La place du marché',
    svg: gravure('metier-etal', etal()),
  },
  {
    id: 'metier-domaine',
    label: 'Le manoir et ses vignes',
    svg: gravure('metier-domaine', domaine()),
  },
  {
    id: 'metier-troupe',
    label: 'La scène, rideau levé',
    svg: gravure('metier-troupe', troupe()),
  },
  {
    id: 'metier-edition',
    label: 'La presse et ses feuilles',
    svg: gravure('metier-edition', edition()),
  },
  {
    id: 'metier-coursiers',
    label: 'La diligence sur la route',
    svg: gravure('metier-coursiers', coursiers()),
  },
];
