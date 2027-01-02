import type { FamilleDeCouches } from '../types';
import { n } from '../formes';
import { seedStream } from '../../../../lib/hash';
import {
  caisse, cerne, chandelle, ciel, coffre, comete, corbeau, crane, cristal, defs, flamme, flou, grappe, gravats, gravure, halo, mur, paves, planches, plein, poussieres, poutre, rai, rect, rond, toile, toits, tonneau, trace, trait,
  type P,
} from '../gravure';

/** Ce que des ruines étaient devenues, une gravure par rangée de leur table. MyEdO/game#7875 */

function pierresNues(): string {
  const id = 'fouille-pierres-nues', r = seedStream(11);
  const pas = Array.from({ length: 13 }, (_, k) => { const t = k / 13, y = 860 - t * 268, x = 700 + t * 210 + (k % 2 ? 1 : -1) * (26 - 20 * t), e = 1.5 - t * 1.15; return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(28 + (k % 2 ? 8 : -6))}) scale(${e.toFixed(2)})">${plein(rond(0, -9, 7, 11) + rond(0, 9, 5, 6), 'gravure-encre', .75)}</g>`; }).join('');
  const arche = (px: number, py: number) => px > 610 && px < 1010 && (py > 330 || Math.hypot(px - 810, py - 330) < 200);
  return `${ciel(id, 'gravure-pierre', 4)}${defs(flou(`${id}-flou`, 16))}${halo(`${id}-lune`, 850, 300, 330, 'gravure-lune', .55)}${plein(rond(850, 268, 54), 'gravure-lune')}${plein(rond(832, 256, 10) + rond(868, 284, 7) + rond(858, 246, 5), 'gravure-ciel', .35)}
    ${toits(560, 190, 9, 'gravure-ciel', .8)}${toits(600, 130, 21, 'gravure-nuit')}
    ${mur(-20, 150, 630, 470, 44, 5, 'gravure-pierre-ombre', (px, py) => arche(px, py) || py < 150 + px * .28 + Math.sin(px / 40) * 18)}
    ${mur(1010, 120, 620, 500, 44, 8, 'gravure-pierre-ombre', (px, py) => arche(px, py) || py < 330 - (px - 1010) * .3 + Math.sin(px / 33) * 22)}
    ${Array.from({ length: 11 }, (_, k) => { const a = Math.PI * (1 + k / 11), b = a + Math.PI / 11 * .94, p = (g: number, q: number): P => [810 + Math.cos(g) * q, 330 + Math.sin(g) * q]; return k === 7 ? '' : cerne(trace([p(a, 200), p(b, 200), p(b, 262), p(a, 262)]), r() < .5 ? 'gravure-pierre' : 'gravure-pierre-ombre', 4); }).join('')}
    ${[0, 1, 2, 3, 4].map((k) => cerne(rect(548 + (k % 2) * 8, 332 + k * 56, 62 - (k % 2) * 8, 54) + rect(1010, 332 + k * 56, 62 - (k % 2) * 10, 54), k % 2 ? 'gravure-pierre' : 'gravure-pierre-ombre', 4)).join('')}
    ${paves(606, 810, 'gravure-pierre-ombre', 'gravure-encre', .7)}${rai(`${id}-rai`, 612, 1008, 606, 330, 1220, 900, 'gravure-lune', .5)}${pas}
    ${cerne(rond(388, 764, 96, 26), 'gravure-encre', 4)}${poutre(320, 768, 452, 738, 16)}${poutre(336, 736, 448, 776, 16)}${trait('M380 730Q360 690 386 652T374 570', 'gravure-pierre-claire', 9, .22)}
    ${coffre(1190, 748, 190, false)}${gravats(1290, 1620, () => 730, 62, 6)}${gravats(-20, 260, () => 716, 66, 3)}
    ${poutre(1090, 150, 1236, 250, 20)}${corbeau(1168, 196, 84, -1)}${toile(612, 336, 120, 1, 1)}`;
}

function demeureEffondree(): string {
  const id = 'fouille-demeure-effondree';
  const marches = Array.from({ length: 13 }, (_, k) => {
    const x = 430 + k * 40, y = 640 - k * 34;
    return cerne(trace([[x, y], [x + 168, y - 26], [x + 210, y - 26], [x + 42, y]]), 'gravure-bois-clair', 3.5) + cerne(rect(x, y, 42, 34), 'gravure-bois', 3.5);
  });
  const barreaux = [0, 1, 2, 3, 5, 6, 7, 9, 10].map((k) => poutre(452 + k * 40, 640 - k * 34, 452 + k * 40, 556 - k * 34, 9)).join('');
  return `${ciel(id, 'malepierre-sombre', 7)}${comete(id, 1085, 150, 420)}${toits(540, 210, 31, 'gravure-ciel', .7)}${toits(590, 150, 12, 'gravure-nuit')}
    ${mur(-20, 60, 420, 590, 46, 14, 'gravure-pierre-ombre', (px, py) => py < 70 + Math.max(0, px - 150) * .9 + Math.sin(px / 28) * 24 || (px > 90 && px < 230 && py > 300 && py < 470))}
    ${mur(1210, 40, 420, 620, 46, 19, 'gravure-pierre-ombre', (px, py) => py < 460 - (px - 1210) * 1.05 + Math.sin(px / 26) * 26 || (px > 1400 && px < 1520 && py > 250 && py < 400))}
    ${cerne(rect(84, 292, 152, 14) + rect(84, 474, 152, 18), 'gravure-pierre', 4)}${poutre(160, 306, 160, 474, 10)}${poutre(92, 388, 228, 388, 10)}
    ${planches(-20, 640, 1640, 280, 40, 5)}${halo(`${id}-lueur`, 800, 640, 620, 'malepierre', .3, 150)}
    ${plein(trace([[430, 674], [972, 214], [972, 330], [560, 674]]), 'gravure-encre', .8)}${marches.reverse().join('')}${barreaux}${poutre(440, 566, 700, 344, 16)}${poutre(790, 270, 880, 192, 16)}
    ${poutre(930, 236, 1130, 206, 24)}${poutre(300, 120, 640, 40, 30)}${poutre(-30, 230, 400, 88, 34)}${poutre(1010, 640, 1330, 170, 36, 1)}${poutre(1150, 660, 1240, 330, 26, 1)}${poutre(870, 690, 1420, 520, 34)}
    ${cerne(trace([[1240, 520], [1420, 470], [1500, 610], [1290, 650]]), 'gravure-sang-ombre', 4)}${trait('M1284 508L1332 640M1330 496L1384 628M1376 484L1440 620M1262 560L1470 504M1278 606L1488 552', 'gravure-sang', 5, .8)}
    ${gravats(960, 1640, (x) => 716 - (x - 960) * .06, 92, 17)}${gravats(-30, 420, (x) => 690 + x * .06, 80, 23)}${gravats(420, 980, () => 770, 44, 29, 'gravure-pierre', 'gravure-pierre-ombre', 2.2)}
    <g transform="translate(356 742) rotate(-14)">${cerne(rect(-62, -92, 124, 92), 'gravure-laiton')}${cerne(rect(-46, -76, 92, 60), 'gravure-nuit', 3)}${plein(rond(0, -52, 14, 17) + 'M-28 -18Q0 -44 28 -18Z', 'gravure-pierre-claire', .7)}</g>${corbeau(1000, 208, 78, 1)}`;
}

function echoppeAbandonnee(): string {
  const id = 'fouille-echoppe-abandonnee', r = seedStream(41);
  const etagere = (x: number, y: number, l: number) => {
    let s = '';
    for (let px = x + 22; px < x + l - 20; px += 34 + r() * 30) {
      const t = r(), h = 38 + r() * 34;
      if (t < .24) continue;
      if (t < .55) s += cerne(`M${n(px - 13)} ${y}V${n(y - h * .55)}Q${n(px - 13)} ${n(y - h * .72)} ${n(px - 5)} ${n(y - h * .76)}V${n(y - h)}H${n(px + 5)}V${n(y - h * .76)}Q${n(px + 13)} ${n(y - h * .72)} ${n(px + 13)} ${n(y - h * .55)}V${y}Z`, r() < .5 ? 'gravure-verre' : 'gravure-sang', 3) + trait(`M${n(px - 7)} ${n(y - h * .5)}V${n(y - 8)}`, 'gravure-lune', 3, .5);
      else if (t < .78) s += cerne(`M${n(px - 18)} ${y}Q${n(px - 24)} ${n(y - h * .5)} ${n(px - 12)} ${n(y - h * .66)}H${n(px + 12)}Q${n(px + 24)} ${n(y - h * .5)} ${n(px + 18)} ${y}Z`, 'gravure-os', 3) + cerne(rect(px - 14, y - h * .78, 28, h * .14), 'gravure-bois-clair', 3);
      else s += [0, 1, 2].map((k) => cerne(rect(px - 20 + k * 2, y - 12 - k * 12, 42 - k * 4, 12), ['gravure-sang', 'gravure-ciel', 'gravure-laiton'][k], 3)).join('');
    }
    return cerne(rect(x, y, l, 14), 'gravure-bois-clair', 3.5) + s;
  };
  return `${planches(0, 0, 1600, 620, 74, 6, true)}${halo(`${id}-ambiance`, 660, 330, 760, 'gravure-flamme', .34)}
    ${cerne(rect(1140, 90, 260, 540), 'gravure-nuit', 5)}${plein(rect(1146, 96, 248, 530), 'gravure-ciel')}${plein(rond(1300, 190, 40), 'gravure-lune')}${toits(470, 160, 77, 'gravure-nuit').replace('<path', `<path clip-path="url(#${id}-porte)"`)}<clipPath id="${id}-porte"><path d="${rect(1146, 96, 248, 530)}"/></clipPath>
    ${plein(trace([[1146, 640], [1394, 640], [1250, 900], [840, 900]]), 'gravure-lune', .12)}
    ${cerne(trace([[1400, 84], [1560, 40], [1560, 690], [1400, 632]]), 'gravure-bois', 5)}${trait('M1440 76V646M1480 64V660M1520 52V675', 'gravure-encre', 3, .7)}${cerne(trace([[1400, 190], [1560, 158], [1560, 192], [1400, 220]]) + trace([[1400, 500], [1560, 524], [1560, 558], [1400, 530]]), 'gravure-fer', 3)}
    ${cerne(rect(1118, 70, 26, 566) + rect(1118, 70, 300, 24), 'gravure-bois-clair', 4)}
    ${cerne(rect(150, 70, 800, 20) + rect(140, 70, 20, 430) + rect(940, 70, 20, 430) + rect(540, 90, 16, 400), 'gravure-bois', 4)}${plein(rect(160, 90, 380, 400) + rect(556, 90, 384, 400), 'gravure-encre', .45)}
    ${etagere(158, 210, 384)}${etagere(556, 210, 384)}${etagere(158, 330, 384)}${cerne(trace([[556, 330], [930, 392], [928, 406], [554, 344]]), 'gravure-bois-clair', 3.5)}${etagere(158, 450, 384)}${etagere(556, 480, 384)}
    ${planches(0, 620, 1600, 290, 46, 8)}${plein(trace([[1146, 622], [1394, 622], [1330, 900], [820, 900]]), 'gravure-lune', .13)}
    ${cerne(rect(90, 512, 860, 30), 'gravure-bois-clair', 4.5)}${planches(110, 542, 820, 190, 82, 12, true, 'gravure-bois')}${trait('M110 542H930V732H110Z', 'gravure-encre', 4.5)}
    <g transform="translate(330 512)">${cerne(rect(-5, -120, 10, 120), 'gravure-laiton', 3)}${cerne(rond(0, -4, 40, 9), 'gravure-laiton', 3)}${trait('M-84 -96L84 -128M-84 -96L-112 -44M-84 -96L-56 -44M84 -128L56 -70M84 -128L112 -70', 'gravure-laiton', 5)}${cerne('M-120 -44H-48Q-60 -14 -84 -14T-120 -44Z', 'gravure-or', 3)}${cerne('M48 -70H120Q108 -40 84 -40T48 -70Z', 'gravure-or', 3)}</g>
    ${chandelle(`${id}-chandelle`, 640, 512, 46)}${chandelle(`${id}-bougie`, 690, 512, 28)}<g transform="translate(790 508)">${cerne(trace([[-60, 0], [-46, -18], [50, -24], [64, -4]]), 'gravure-os', 3)}${trait('M-34 -8L40 -14M-30 -14L36 -19', 'gravure-encre', 2, .7)}</g>
    ${tonneau(1010, 700, 170)}${tonneau(1100, 764, 130, true)}${caisse(60, 790, 170)}<g transform="translate(560 800)">${cerne('M-90 0Q-110 -56 -60 -86Q-40 -104 -20 -92Q40 -108 66 -60Q96 -30 80 0Z', 'gravure-os', 4)}${trait('M-58 -84Q-40 -64 -14 -90M-30 -60Q0 -30 -10 -6', 'gravure-bois', 4)}</g>
    ${[...Array(9)].map((_, k) => cerne(rond(700 + r() * 300, 800 + r() * 50, 11, 7), k % 2 ? 'gravure-or' : 'gravure-laiton', 2.5)).join('')}${toile(162, 92, 150, 1, 1)}${toile(1116, 0, 190, -1, 1)}${poussieres(700, 330, 520, 250, 46, 'gravure-or-clair', 5)}`;
}

function caveMuree(): string {
  const id = 'fouille-cave-muree', r = seedStream(53);
  const bord = Array.from({ length: 30 }, (_, k) => { const a = k / 30 * Math.PI * 2, q = 1 + (r() - .5) * .2; return [800 + Math.cos(a) * 430 * q, 380 + Math.sin(a) * 300 * q] as P; });
  const dedans = (px: number, py: number) => { const [u, v] = [(px - 800) / 440, (py - 380) / 310]; return u * u + v * v < 1.02 + Math.sin(Math.atan2(v, u) * 9) * .08; };
  const voute = [0, 1, 2].map((k) => trait(`M${380 + k * 90} 640V${360 - k * 10}A${420 - k * 90} ${300 - k * 66} 0 0 1 ${1220 - k * 90} ${360 - k * 10}V640`, k ? 'gravure-bois-clair' : 'gravure-pierre', 26 - k * 6, .5 - k * .1)).join('');
  return `${plein(rect(0, 0, 1600, 900), 'gravure-bois-ombre')}${mur(340, 60, 920, 560, 38, 60, 'gravure-bois-ombre')}${halo(`${id}-torche`, 800, 330, 560, 'gravure-flamme', .8)}${voute}
    ${planches(300, 610, 1000, 160, 30, 9, false, 'gravure-bois-ombre')}
    ${tonneau(470, 632, 180)}${tonneau(590, 628, 180)}${tonneau(530, 470, 150)}${tonneau(1130, 640, 190)}${tonneau(1010, 632, 170)}${tonneau(1080, 466, 150)}${caisse(900, 622, 96)}
    <g transform="translate(800 252)">${cerne(rect(-9, 0, 18, 96), 'gravure-bois', 3)}${cerne(rect(-18, -8, 36, 22), 'gravure-fer', 3)}${flamme(0, 0, 92)}</g>
    ${coffre(770, 672, 240, true)}${halo(`${id}-or`, 770, 560, 210, 'gravure-or-clair', .55)}
    ${cerne(rect(640, 640, 20, 44) + rect(610, 676, 52, 10), 'gravure-laiton', 3)}
    ${mur(-20, -10, 1640, 930, 58, 71, 'gravure-pierre-ombre', dedans)}<path d="${trace(bord)}" fill="none" stroke="var(--gravure-encre)" stroke-width="16"/><path d="${trace(bord.map(([x, y]): P => [800 + (x - 800) * .972, 380 + (y - 380) * .968]))}" fill="none" stroke="var(--gravure-flamme)" stroke-width="5" opacity=".75"/>
    ${gravats(330, 1290, (x) => 760 - Math.abs(x - 800) * .06, 76, 33, 'gravure-pierre', 'gravure-pierre-ombre', .8)}
    <g transform="translate(1400 800) rotate(-24)">${poutre(0, 0, 0, -330, 18)}${cerne('M-92 -318Q0 -372 92 -318Q40 -338 12 -322H-12Q-40 -338 -92 -318Z', 'gravure-fer', 4)}</g>
    ${crane(262, 806, 74)}${trait('M150 812L330 836M170 838L320 806', 'gravure-os', 13)}${poussieres(800, 420, 430, 260, 60, 'gravure-or-clair', 12)}`;
}

function maisonNoble(): string {
  const id = 'fouille-maison-noble', r = seedStream(61);
  const fenetre = (x: number) => `${cerne(`M${x} 470V190A62 74 0 0 1 ${x + 124} 190V470Z`, 'gravure-ciel', 6)}${plein(rond(x + 72, 216, 30), 'gravure-lune', .9)}${trait(`M${x + 62} 116V470M${x} 230H${x + 124}M${x} 320H${x + 124}M${x} 404H${x + 124}`, 'gravure-encre', 5)}${plein(trace([[x + 64, 322], [x + 90, 340], [x + 118, 324], [x + 104, 372], [x + 118, 400], [x + 78, 390]]), 'gravure-nuit')}`;
  const rideau = (x: number, s: 1 | -1) => cerne(`M${x} 92H${x + s * 78}C${x + s * 74} 210 ${x + s * 34} 280 ${x + s * 20} 356C${x + s * 34} 430 ${x + s * 54} 500 ${x + s * 48} 566L${x + s * 30} 548L${x + s * 18} 592L${x} 556L${x - s * 18} 584C${x - s * 26} 420 ${x - s * 20} 240 ${x} 92Z`, 'gravure-sang', 5) + trait(`M${x + s * 52} 104C${x + s * 48} 210 ${x + s * 18} 280 ${x + s * 8} 350C${x + s * 16} 430 ${x + s * 28} 490 ${x + s * 26} 540M${x + s * 24} 104C${x + s * 22} 210 ${x + s * 2} 290 ${x - s * 2} 350C${x} 430 ${x + s * 4} 490 ${x} 546`, 'gravure-sang-ombre', 8, .85) + cerne(rect(x + (s > 0 ? -14 : -30), 344, 44, 16), 'gravure-laiton', 3);
  const tapisserie = (x: number) => `${cerne(rect(x - 12, 110, 184, 12), 'gravure-laiton', 3)}${cerne(`M${x} 120H${x + 160}V470L${x + 140} 440L${x + 126} 500L${x + 100} 452L${x + 84} 524L${x + 56} 470L${x + 40} 506L${x + 18} 446L${x} 480Z`, 'gravure-sang-ombre', 4)}${trait(`M${x + 14} 132H${x + 146}V430M${x + 14} 132V430`, 'gravure-laiton', 4, .8)}${plein(`M${x + 80} 190L${x + 122} 214V270Q${x + 118} 316 ${x + 80} 338Q${x + 42} 316 ${x + 38} 270V214Z`, 'gravure-sang')}${trait(`M${x + 80} 214V316M${x + 50} 250H${x + 110}`, 'gravure-or', 9, .85)}`;
  const marches = Array.from({ length: 9 }, (_, k) => { const y = 640 - k * 21, d = 250 - k * 15; return cerne(rect(800 - d, y, d * 2, 21), 'gravure-pierre', 3) + plein(rect(800 - d * .46, y + 2, d * .92, 18), k % 2 ? 'gravure-sang' : 'gravure-sang-ombre'); }).join('');
  const lustre = [-150, -90, 0, 90, 150].map((x, k) => cerne(rect(x - 6, 226 + (k % 2) * 14, 12, 30), 'gravure-os', 2.5) + (k === 2 || k === 0 ? '' : flamme(x, 226 + (k % 2) * 14, 30))).join('');
  return `${plein(rect(0, 0, 1600, 900), 'gravure-nuit')}${mur(0, 0, 1600, 640, 70, 9, 'gravure-pierre-ombre')}${halo(`${id}-or`, 800, 250, 620, 'gravure-flamme', .42)}
    ${tapisserie(110)}${tapisserie(1330)}${fenetre(350)}${fenetre(1126)}${[350, 1126].map((x) => rideau(x - 14, 1) + rideau(x + 138, -1) + cerne(rect(x - 44, 80, 212, 14), 'gravure-laiton', 3)).join('')}
    ${cerne(rect(560, 0, 44, 640) + rect(996, 0, 44, 640), 'gravure-pierre', 5)}${plein(rect(566, 0, 12, 640) + rect(1002, 0, 12, 640), 'gravure-pierre-claire', .5)}${cerne(rect(546, 600, 72, 40) + rect(982, 600, 72, 40), 'gravure-pierre', 5)}
    <g transform="translate(800 316) rotate(-5)">${cerne(rect(-122, -160, 244, 290), 'gravure-laiton', 6)}${trait('M-108 -146H108V116H-108Z', 'gravure-or-clair', 4, .8)}${cerne(rect(-94, -132, 188, 234), 'gravure-bois-ombre', 4)}${plein('M-66 102Q-60 26 0 22T66 102Z', 'gravure-sang')}${plein('M-30 30L0 62L30 30L16 12H-16Z', 'gravure-os')}${plein(rond(0, -18, 33, 42), 'gravure-os')}${plein('M-38 -20Q-44 -74 0 -74T38 -20Q26 -52 0 -52T-38 -20Z', 'gravure-bois')}${plein(rond(-12, -20, 5) + rond(12, -20, 5), 'gravure-encre')}${trait('M-12 6Q0 0 12 6', 'gravure-encre', 3)}${trait('M-60 -110L44 88M-20 -120L78 40M30 -124L84 -30', 'gravure-encre', 7, .85)}</g>
    ${paves(640, 800, 'gravure-pierre-ombre', 'gravure-pierre', .5)}${rai(`${id}-raig`, 350, 474, 470, 520, 860, 900, 'gravure-lune', .34)}${rai(`${id}-raid`, 1126, 1250, 470, 760, 1090, 900, 'gravure-lune', .34)}${marches}
    ${[552, 1048].map((x) => cerne(rect(x - 20, 480, 40, 172), 'gravure-pierre', 4) + cerne(rond(x, 466, 26), 'gravure-laiton', 4)).join('')}
    <g transform="translate(800 -164)">${trait('M0 160V210M-150 256Q-140 292 -60 292H60Q140 292 150 256M-90 270Q-60 290 0 290T90 270', 'gravure-laiton', 9)}${lustre}${cerne(rond(0, 222, 20, 24), 'gravure-laiton', 4)}</g>
    <g transform="translate(470 790)">${cerne('M-96 0V-104Q-96 -124 -76 -124H-40V-60H52V0H34V-34H-78V0Z', 'gravure-bois-clair', 4)}${plein('M-40 -60H52V-46H-40Z', 'gravure-sang')}</g>${coffre(1120, 770, 200, true)}
    ${[...Array(12)].map(() => cerne(rond(980 + r() * 330, 790 + r() * 60, 11, 7), 'gravure-or', 2.5)).join('')}${toile(604, 0, 170, 1, 1)}${toile(1600, 0, 210, -1, 1)}${poussieres(800, 380, 600, 260, 50, 'gravure-or-clair', 15)}`;
}

function lueurVerte(): string {
  const id = 'fouille-lueur-verte';
  const fente = 'M560 610L640 588L700 612L770 566L812 590L870 556L930 598L1000 582L1060 616';
  return `${ciel(id, 'ruine-horizon', 71)}${defs(flou(`${id}-flou`, 14))}${toits(520, 230, 81, 'gravure-ciel', .75)}${toits(570, 180, 91, 'gravure-nuit')}
    ${mur(-20, 20, 380, 640, 48, 101, 'gravure-pierre-ombre', (px, py) => py < 80 + Math.max(0, px - 120) * 1.3 + Math.sin(px / 24) * 22 || (px > 110 && px < 240 && py > 280 && py < 460))}
    ${mur(1240, 10, 400, 660, 48, 107, 'gravure-pierre-ombre', (px, py) => py < 440 - (px - 1240) * 1.2 + Math.sin(px / 21) * 24)}${poutre(1230, 470, 1440, 210, 30, 1)}${poutre(60, 90, 420, 250, 30)}
    ${halo(`${id}-halo`, 810, 520, 640, 'malepierre', .85)}<g filter="url(#${id}-flou)" opacity=".5">${plein(trace([[740, 560], [560, 0], [690, 0]]) + trace([[800, 550], [770, 0], [880, 0]]) + trace([[850, 560], [980, 0], [1130, 0]]), 'malepierre-claire', .7)}</g>
    ${plein(rect(0, 640, 1600, 260), 'ruine-sol-nuit')}${gravats(330, 1290, (x) => 700 - 110 * Math.exp(-(((x - 810) / 330) ** 2)), 84, 113, 'gravure-pierre', 'gravure-pierre-ombre', .62)}
    <g filter="url(#${id}-flou)">${trait(fente, 'malepierre', 42, .85)}</g>${plein('M560 610L640 588L700 612L770 566L812 590L870 556L930 598L1000 582L1060 616L990 624L930 640L866 606L806 644L752 612L696 646L636 616Z', 'malepierre-claire')}
    ${grappe(812, 612, 130, 5, 7)}${gravats(440, 1180, (x) => 712 - 40 * Math.exp(-(((x - 810) / 260) ** 2)), 70, 127, 'gravure-pierre', 'gravure-pierre-ombre', .8)}
    ${trait('M700 730L640 770L660 812L590 850M940 726L1010 762L990 806L1070 846M820 736L812 790L850 830', 'malepierre', 12, .4)}${trait('M700 730L640 770L660 812L590 850M940 726L1010 762L990 806L1070 846M820 736L812 790L850 830', 'malepierre-claire', 4)}
    ${gravats(-20, 380, (x) => 760 + x * .1, 96, 131)}${gravats(1230, 1640, (x) => 800 - (x - 1230) * .1, 96, 137)}${crane(1150, 770, 58)}${corbeau(392, 238, 74, 1)}${poussieres(810, 360, 430, 290, 70, 'malepierre-claire', 19)}`;
}

function filon(): string {
  const id = 'fouille-filon', r = seedStream(141);
  const faille = 'M640 900L700 800L668 742L740 676L716 622L790 566L770 520L812 470L850 520L836 566L900 622L872 680L950 742L910 800L1000 900Z';
  const facade = (s: 1 | -1, k: number, graine: number) => {
    const [xa, xb] = [800 + s * (820 - k * 170), 800 + s * (660 - k * 158)], [ya, yb] = [-40 + k * 100, 40 + k * 92], [ba, bb] = [870 - k * 92, 800 - k * 82];
    const q = seedStream(graine), p = (t: number, v: number): P => [xa + (xb - xa) * t, (ya + (yb - ya) * t) * (1 - v) + (ba + (bb - ba) * t) * v];
    const baies = [.2, .45, .7].flatMap((v) => [.18, .6].map((t) => cerne(trace([p(t, v), p(t + .24, v), p(t + .24, v + .14), p(t, v + .14)]), q() < .5 ? 'malepierre' : 'gravure-encre', 4))).join('');
    return cerne(trace([p(0, 0), p(.3, -.1 * q()), p(.5, .04), p(.75, -.08 * q()), p(1, 0), p(1, 1), p(0, 1)]), k % 2 ? 'gravure-pierre-ombre' : 'gravure-nuit', 5) + trait([.17, .42, .67].map((v) => `M${p(0, v).map(n).join(' ')}L${p(1, v).map(n).join(' ')}`).join('') + `M${p(.5, .05).map(n).join(' ')}L${p(.5, 1).map(n).join(' ')}`, 'gravure-bois', 11, .8) + baies + trait(`M${p(1, 0).map(n).join(' ')}L${p(1, 1).map(n).join(' ')}`, 'malepierre-claire', 5, .75);
  };
  return `${ciel(id, 'malepierre-sombre', 151)}${defs(flou(`${id}-flou`, 18))}${comete(id, 960, 96, 330)}${toits(470, 150, 161, 'gravure-nuit')}${halo(`${id}-halo`, 805, 480, 760, 'malepierre', .95)}
    <g filter="url(#${id}-flou)" opacity=".55">${plein([-3, -2, -1, 0, 1, 2, 3].map((k) => trace([[805 + k * 14, 500], [805 + k * 210 - 46, -40], [805 + k * 210 + 60, -40]])).join(''), 'malepierre-claire', .6)}</g>
    ${[3, 2, 1, 0].map((k) => facade(-1, k, 170 + k) + facade(1, k, 180 + k)).join('')}
    ${plein(trace([[0, 830], [500, 600], [740, 500], [870, 500], [1110, 600], [1600, 830], [1600, 900], [0, 900]]), 'ruine-sol-nuit')}${trait('M740 500L300 900M770 500L520 900M840 500L1090 900M870 500L1300 900M640 548H970M540 596H1070M400 660H1210M230 740H1370M60 830H1540', 'malepierre-sombre', 3, .6)}
    <g filter="url(#${id}-flou)">${plein(faille, 'malepierre')}</g>${plein(faille, 'malepierre-claire')}${plein(faille.replace(/900/g, '910'), 'ruine-comete', .35)}
    ${trait('M740 676L640 690L560 660L470 690M716 622L640 612L590 626M872 680L980 700L1060 668L1160 706M900 622L980 610L1040 630M668 742L560 760L480 740L380 790M950 742L1080 770L1180 750', 'malepierre-claire', 7)}
    ${grappe(800, 540, 190, 5, 201)}${grappe(560, 700, 130, 4, 207)}${grappe(1080, 712, 150, 5, 211)}${grappe(690, 640, 90, 3, 217)}${grappe(930, 646, 100, 3, 223)}
    ${grappe(240, 850, 260, 5, 227)}${grappe(1400, 860, 290, 5, 229)}${[...Array(10)].map(() => cristal(300 + r() * 1000, 790 + r() * 70, 26 + r() * 34, r() - .5)).join('')}${poussieres(805, 360, 640, 330, 110, 'malepierre-claire', 23)}`;
}

export const couches: FamilleDeCouches = [
  {
    id: 'fouille-pierres-nues',
    label: 'Des pierres nues, déjà fouillées',
    svg: gravure('fouille-pierres-nues', pierresNues()),
  },
  {
    id: 'fouille-demeure-effondree',
    label: 'La demeure effondrée et son escalier',
    svg: gravure('fouille-demeure-effondree', demeureEffondree()),
  },
  {
    id: 'fouille-echoppe-abandonnee',
    label: 'L’échoppe abandonnée',
    svg: gravure('fouille-echoppe-abandonnee', echoppeAbandonnee()),
  },
  {
    id: 'fouille-cave-muree',
    label: 'La cave murée, son mur percé',
    svg: gravure('fouille-cave-muree', caveMuree()),
  },
  {
    id: 'fouille-maison-noble',
    label: 'La maison noble et ses tapisseries',
    svg: gravure('fouille-maison-noble', maisonNoble()),
  },
  {
    id: 'fouille-lueur-verte',
    label: 'La lueur verte sous les gravats',
    svg: gravure('fouille-lueur-verte', lueurVerte()),
  },
  {
    id: 'fouille-filon',
    label: 'Le filon dans la rue',
    svg: gravure('fouille-filon', filon()),
  },
];
