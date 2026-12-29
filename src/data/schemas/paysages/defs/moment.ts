import type { FamilleDeCouches } from '../types';
import { alea, n } from '../formes';
import {
  caisse, cerne, chandelle, ciel, comete, corbeau, crane, defs, embrase, flamme, flou, gravats, gravure, halo, mur, paves, plein, poussieres, poutre, rect, rond, toits, trace, trait,
  type P,
} from '../gravure';

/** Une épée plantée dans le sol en `(x, y)`, longue de `h`, penchée de `a` degrés. */
const epee = (x: number, y: number, h: number, a: number): string => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)})">${cerne(trace([[-h * .035, 0], [-h * .035, -h * .7], [h * .035, -h * .7], [h * .035, 0]]), 'gravure-pierre-claire', 3)}${trait(`M0 0V${n(-h * .66)}`, 'gravure-fer', 2.5)}${cerne(rect(-h * .15, -h * .74, h * .3, h * .05), 'gravure-laiton', 3)}${cerne(rect(-h * .028, -h * .93, h * .056, h * .19), 'gravure-bois', 3)}${cerne(rond(0, -h * .95, h * .04), 'gravure-laiton', 3)}</g>`;
/** Un casque posé en `(x, y)`, large de `l`. */
const casque = (x: number, y: number, l: number, a = 0): string => `<g transform="translate(${n(x)} ${n(y)}) rotate(${a})">${cerne(`M${n(-l * .5)} 0V${n(-l * .3)}Q${n(-l * .46)} ${n(-l * .84)} 0 ${n(-l * .84)}T${n(l * .5)} ${n(-l * .3)}V0H${n(l * .16)}V${n(-l * .2)}H${n(-l * .16)}V0Z`, 'gravure-fer', 4)}${plein(`M${n(-l * .43)} ${n(-l * .06)}V${n(-l * .3)}Q${n(-l * .4)} ${n(-l * .74)} ${n(-l * .06)} ${n(-l * .77)}Q${n(-l * .26)} ${n(-l * .6)} ${n(-l * .26)} ${n(-l * .06)}Z`, 'gravure-pierre-claire', .8)}${trait(`M${n(-l * .4)} ${n(-l * .36)}H${n(l * .4)}`, 'gravure-encre', 5)}${trait(`M0 ${n(-l * .84)}V${n(-l * .38)}`, 'gravure-laiton', 5)}</g>`;
/** Une bannière en `(x, y)`, sa hampe haute de `h`, son drap qui claque vers `s` ; `rompue` : en lambeaux. */
const banniere = (x: number, y: number, h: number, s: 1 | -1, drap: string, ombre: string, rompue = false): string => {
  const p = (u: number, v: number) => `${n(x + s * u * h)} ${n(y - v * h)}`;
  const d = rompue ? `M${p(.02, .94)}C${p(.16, .98)} ${p(.24, .86)} ${p(.38, .9)}L${p(.33, .82)}L${p(.42, .76)}L${p(.3, .72)}L${p(.34, .62)}L${p(.22, .66)}L${p(.2, .54)}L${p(.12, .62)}L${p(.02, .52)}Z`
    : `M${p(.02, .96)}C${p(.18, 1.04)} ${p(.32, .86)} ${p(.52, .95)}C${p(.6, .98)} ${p(.66, .94)} ${p(.72, .96)}L${p(.62, .8)}L${p(.7, .62)}C${p(.56, .64)} ${p(.48, .52)} ${p(.34, .56)}C${p(.2, .6)} ${p(.14, .64)} ${p(.02, .56)}Z`;
  const plis = rompue ? `M${p(.1, .94)}C${p(.12, .84)} ${p(.08, .74)} ${p(.1, .62)}M${p(.24, .88)}C${p(.25, .8)} ${p(.21, .74)} ${p(.22, .66)}` : `M${p(.17, .97)}C${p(.2, .86)} ${p(.15, .74)} ${p(.18, .62)}M${p(.36, .9)}C${p(.39, .8)} ${p(.33, .7)} ${p(.36, .58)}M${p(.53, .92)}C${p(.56, .84)} ${p(.5, .72)} ${p(.53, .62)}`;
  return `${cerne(d, drap, 5)}${trait(plis, ombre, h * .035, .8)}${rompue ? '' : trait(`M${p(.06, .86)}C${p(.2, .93)} ${p(.34, .77)} ${p(.6, .86)}M${p(.06, .67)}C${p(.2, .72)} ${p(.34, .6)} ${p(.6, .7)}`, 'gravure-or', h * .035)}${poutre(x, y, x, y - h, h * .032)}${cerne(trace([[x - h * .03, y - h], [x, y - h * 1.09], [x + h * .03, y - h]]), 'gravure-laiton', 3)}`;
};
/** Une butte de terre et de gravats, son sommet en `(x, y)`. */
const butte = (x: number, y: number, large: number, couleur: string): string => plein(`M${n(x - large)} 900Q${n(x - large * .5)} ${n(y + 40)} ${n(x - large * .16)} ${n(y + 6)}Q${n(x)} ${n(y - 10)} ${n(x + large * .16)} ${n(y + 6)}Q${n(x + large * .5)} ${n(y + 40)} ${n(x + large)} 900Z`, couleur);
/** Une façade à colombages qui file vers le fond d'une rue, du bord `xa` au bord `xb`. */
const facade = (xa: number, xb: number, [ya, yb]: P, [ba, bb]: P, corps: string, baie: string, graine: number): string => {
  const r = alea(graine), p = (t: number, v: number): P => [xa + (xb - xa) * t, (ya + (yb - ya) * t) * (1 - v) + (ba + (bb - ba) * t) * v];
  const l = (a: P, b: P) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`;
  return cerne(trace([p(0, -.02), p(.28, -.13 * r()), p(.5, .03), p(.72, -.16 * r()), p(1, 0), p(1, 1), p(0, 1)]), corps, 5)
    + trait([.24, .5, .76].map((v) => l(p(0, v), p(1, v))).join('') + l(p(.5, .05), p(.5, 1)) + l(p(0, .5), p(.5, .24)) + l(p(.5, .76), p(1, .5)), 'gravure-bois', 11, .75)
    + [.28, .54].flatMap((v) => [.14, .62].map((t) => cerne(trace([p(t, v), p(t + .22, v), p(t + .22, v + .15), p(t, v + .15)]), r() < .45 ? baie : 'gravure-encre', 4))).join('');
};

function rencontre(): string {
  const id = 'moment-rencontre';
  return `${embrase(id, 'gravure-encre', 'gravure-sang-ombre', 'gravure-sang', 800, 500, .05)}${plein(rond(800, 330, 150), 'gravure-flamme', .9)}${plein(rond(800, 330, 128), 'gravure-or-clair', .55)}
    ${toits(500, 190, 7, 'gravure-sang-ombre')}${toits(560, 130, 27, 'gravure-nuit')}
    ${facade(420, 590, [150, 260], [640, 580], 'gravure-nuit', 'gravure-flamme', 3)}${facade(1180, 1010, [130, 250], [640, 580], 'gravure-nuit', 'gravure-flamme', 5)}
    ${facade(190, 440, [40, 130], [720, 640], 'gravure-pierre-ombre', 'gravure-flamme', 11)}${facade(1410, 1160, [20, 120], [720, 640], 'gravure-pierre-ombre', 'gravure-flamme', 13)}
    ${facade(-120, 210, [-90, 20], [830, 716], 'gravure-nuit', 'gravure-encre', 17)}${facade(1720, 1390, [-90, 10], [830, 716], 'gravure-nuit', 'gravure-encre', 19)}
    ${paves(572, 800, 'gravure-pierre-ombre', 'gravure-encre', .75)}${halo(`${id}-sol`, 800, 640, 620, 'gravure-flamme', .5, 150)}
    ${gravats(-20, 330, (x) => 640 + x * .02, 50, 3)}${gravats(1270, 1640, () => 646, 50, 9)}${poutre(250, 640, 390, 470, 20)}${poutre(1230, 640, 1340, 450, 20, 1)}
    ${corbeau(590, 236, 60, 1)}${corbeau(1016, 230, 56, -1)}${corbeau(1370, 100, 66, -1)}${poussieres(800, 420, 620, 260, 70, 'gravure-flamme', 21)}`;
}

function victoire(): string {
  const id = 'moment-victoire';
  return `${embrase(id, 'gravure-nuit', 'gravure-sang', 'gravure-flamme', 800, 520, .2)}${plein(rond(800, 500, 120), 'gravure-or-clair')}
    ${toits(560, 210, 41, 'gravure-sang-ombre', .85)}${toits(600, 120, 47, 'gravure-nuit')}${butte(800, 560, 1050, 'gravure-pierre-ombre')}
    ${gravats(330, 1270, (x) => 590 + Math.abs(x - 800) * .24, 58, 51, 'gravure-pierre', 'gravure-pierre-ombre', 1.1)}${banniere(800, 600, 500, 1, 'gravure-sang', 'gravure-sang-ombre')}
    ${epee(640, 640, 210, -14)}${epee(985, 650, 230, 11)}${epee(520, 690, 170, 8)}${casque(706, 632, 92, -8)}${casque(1090, 706, 84, 12)}${crane(900, 640, 56)}
    <g transform="translate(400 720) rotate(-18)">${cerne(rond(0, 0, 74, 74), 'gravure-bois')}${trait('M-52 -50V50M-18 -70V70M18 -70V70M52 -50V50', 'gravure-encre', 3, .7)}${`<path d="${rond(0, 0, 70)}" fill="none" stroke="var(--gravure-fer)" stroke-width="10"/>`}${cerne(rond(0, 0, 20), 'gravure-laiton')}</g>
    ${corbeau(1200, 210, 60, -1)}${corbeau(1290, 160, 46, -1)}${poussieres(800, 380, 700, 300, 90, 'gravure-or-clair', 57)}`;
}

function defaite(): string {
  const id = 'moment-defaite', r = alea(83);
  const pluie = Array.from({ length: 150 }, () => { const x = r() * 1700, y = r() * 820, l = 26 + r() * 44; return `M${n(x)} ${n(y)}l${n(-l * .28)} ${n(l)}`; }).join('');
  return `${ciel(id, 'gravure-sang-ombre', 61)}${halo(`${id}-feu`, 1130, 560, 620, 'gravure-sang', .75, 330)}${toits(530, 200, 63, 'gravure-sang-ombre')}${toits(580, 130, 67, 'gravure-encre')}
    ${[960, 1130, 1290].map((x, k) => halo(`${id}-foyer-${k}`, x, 548, 110, 'gravure-flamme', .7) + flamme(x, 560, 60 + k * 16)).join('')}${butte(760, 610, 1250, 'gravure-nuit')}
    ${gravats(120, 1500, (x) => 660 + Math.abs(x - 760) * .1, 50, 71, 'gravure-pierre-ombre', 'gravure-nuit', 1.3)}
    <g transform="rotate(24 700 660)">${banniere(700, 680, 430, 1, 'gravure-sang-ombre', 'gravure-encre', true)}</g>${epee(500, 690, 200, -26)}${epee(1010, 700, 190, 20)}${epee(1180, 730, 170, -9)}${epee(330, 740, 180, 12)}
    ${casque(870, 700, 100, 104)}${casque(420, 742, 84, -20)}${crane(600, 716, 62)}${crane(1090, 736, 50)}${corbeau(1016, 520, 74, -1)}${corbeau(610, 660, 68, 1)}${corbeau(870, 628, 70, 1)}
    ${trait(pluie, 'gravure-lune', 2, .28)}`;
}

function mort(): string {
  const id = 'moment-mort';
  const stele = (x: number, y: number, l: number, a: number) => `<g transform="translate(${x} ${y}) rotate(${a})">${cerne(`M${n(-l * .5)} 0V${n(-l * .95)}Q${n(-l * .5)} ${n(-l * 1.45)} 0 ${n(-l * 1.45)}T${n(l * .5)} ${n(-l * .95)}V0Z`, 'gravure-pierre')}${plein(`M${n(-l * .43)} ${n(-4)}V${n(-l * .95)}Q${n(-l * .42)} ${n(-l * 1.34)} ${n(-l * .06)} ${n(-l * 1.38)}Q${n(-l * .28)} ${n(-l * 1.2)} ${n(-l * .28)} -4Z`, 'gravure-pierre-claire', .55)}${trait(`M0 ${n(-l * 1.12)}V${n(-l * .62)}M${n(-l * .17)} ${n(-l * .94)}H${n(l * .17)}`, 'gravure-encre', l * .07, .75)}</g>`;
  const arbre = 'M250 720C262 600 236 520 262 430C276 372 250 330 210 290M262 430C300 380 360 360 380 300M380 300C392 262 372 236 392 200M380 300C420 290 450 262 494 268M210 290C178 262 176 220 140 200M210 290C216 250 246 220 240 170M312 372C350 384 396 372 430 400M236 540C200 510 170 512 130 480';
  return `${ciel(id, 'gravure-pierre', 91)}${halo(`${id}-lune`, 1130, 210, 420, 'gravure-lune', .7)}${plein(rond(1130, 210, 92), 'gravure-lune')}${plein(rond(1100, 190, 16) + rond(1160, 236, 12) + rond(1146, 170, 9), 'gravure-ciel', .35)}
    ${toits(540, 170, 93, 'gravure-ciel', .7)}${plein(`M0 900V640Q400 560 820 590T1600 610V900Z`, 'gravure-nuit')}${stele(560, 610, 62, -7)}${stele(1080, 616, 66, 5)}${stele(1270, 640, 84, -4)}${stele(420, 640, 78, 9)}
    ${trait(arbre, 'gravure-encre', 34)}${trait(arbre, 'gravure-pierre-ombre', 14)}${corbeau(486, 262, 78, 1)}${corbeau(148, 196, 64, 1)}
    ${plein('M520 780Q560 660 800 650T1090 780Z', 'gravure-encre')}${plein('M548 776Q590 676 800 668T1062 776Z', 'gravure-bois-ombre')}${gravats(570, 1040, (x) => 756 - 74 * Math.sin((x - 560) / 490 * Math.PI), 30, 97, 'gravure-bois', 'gravure-bois-ombre', .9)}
    ${chandelle(`${id}-a`, 640, 752, 52)}${chandelle(`${id}-b`, 690, 772, 36)}${chandelle(`${id}-c`, 946, 766, 46)}${crane(1010, 786, 48)}${poussieres(800, 560, 420, 170, 34, 'gravure-or-clair', 99)}`;
}

function mutation(): string {
  const id = 'moment-mutation';
  const tentacule = (d: string, l: number) => trait(d, 'gravure-encre', l, .86);
  return `${mur(-10, -10, 1620, 660, 62, 103, 'gravure-pierre-ombre')}${halo(`${id}-lueur`, 800, 480, 900, 'malepierre', .62, 620)}${defs(flou(`${id}-flou`, 5))}
    <g filter="url(#${id}-flou)">${plein('M640 650C600 520 610 400 690 340C650 300 640 240 676 196C700 170 740 158 800 158S900 170 924 196C960 240 950 300 910 340C990 400 1000 520 960 650Z', 'gravure-encre', .86)}
    ${plein('M700 230C600 240 540 180 560 90C572 40 620 20 652 44C612 54 604 92 624 122C648 156 700 160 744 164ZM890 226C960 210 1010 160 996 70C1050 130 1040 250 930 270ZM930 380L1010 350L962 420L1040 430L966 470ZM640 410L586 372L650 360Z', 'gravure-encre', .86)}
    ${tentacule('M650 430C560 400 520 330 440 350S330 300 360 240', 44)}${tentacule('M360 240C376 214 410 224 402 252', 22)}${tentacule('M640 540C540 540 500 480 420 520S290 560 300 480', 36)}${tentacule('M940 420C1010 420 1060 380 1110 310', 62)}${plein('M1080 330C1060 250 1100 190 1170 150C1160 200 1170 230 1196 246C1200 190 1236 160 1290 160C1310 230 1260 330 1170 352C1130 362 1090 360 1080 330Z', 'gravure-encre', .86)}${tentacule('M960 540C1060 550 1100 500 1190 530S1310 550 1300 470', 36)}</g>
    ${plein('M716 262Q752 244 780 278Q744 286 716 262ZM872 284Q850 262 826 280Q846 304 872 284ZM902 240Q888 226 874 238Q888 252 902 240ZM784 216Q800 196 816 216Q800 232 784 216Z', 'malepierre-claire')}
    ${plein(rect(0, 650, 1600, 250), 'gravure-nuit')}${paves(650, 800, 'gravure-nuit', 'gravure-encre', .8)}${halo(`${id}-sol`, 800, 720, 620, 'malepierre', .7, 130)}
    ${[[210, 730, 58], [280, 760, 38], [1370, 736, 62], [1300, 768, 40], [1440, 772, 34]].map(([x, y, h], k) => chandelle(`${id}-${k}`, x, y, h)).join('')}${crane(140, 780, 64)}${crane(1510, 792, 60)}${trait('M560 740L610 716L640 748L690 726M1040 742L990 718L950 750L910 728', 'malepierre-claire', 6)}${poussieres(800, 420, 560, 300, 90, 'malepierre-claire', 107)}`;
}

function prise(): string {
  const id = 'moment-prise';
  const tour = (x: number, l: number, y: number, graine: number) => cerne(rect(x, y, l, 700 - y), 'gravure-pierre-ombre', 6) + mur(x + 4, y + 6, l - 8, 690 - y, 40, graine, 'gravure-pierre-ombre')
    + [...Array(5)].map((_, k) => cerne(rect(x - 14 + k * (l + 28 - (l + 28) / 6.4) / 4, y - 44, (l + 28) / 6.4, 46), 'gravure-pierre', 5)).join('') + cerne(rect(x - 18, y - 4, l + 36, 24), 'gravure-pierre', 5) + cerne(`M${x + l / 2 - 15} ${y + 150}V${y + 96}a15 18 0 0 1 30 0V${y + 150}Z`, 'gravure-flamme', 5);
  return `${embrase(id, 'gravure-ciel', 'gravure-laiton', 'gravure-or-clair', 800, 560, .22, 15)}${toits(560, 230, 111, 'gravure-bois', .7)}${toits(620, 150, 117, 'gravure-bois-ombre')}
    ${banniere(800, 246, 186, 1, 'gravure-sang', 'gravure-sang-ombre')}${tour(690, 220, 250, 5)}${cerne(rect(470, 400, 660, 300), 'gravure-pierre-ombre', 6)}${mur(474, 404, 652, 296, 42, 121, 'gravure-pierre-ombre')}${[...Array(9)].map((_, k) => cerne(rect(470 + k * 75, 362, 48, 42), 'gravure-pierre', 5)).join('')}
    ${tour(330, 170, 300, 7)}${tour(1100, 170, 300, 9)}${banniere(415, 262, 190, -1, 'gravure-sang', 'gravure-sang-ombre')}${banniere(1185, 262, 190, 1, 'gravure-sang', 'gravure-sang-ombre')}
    ${cerne('M676 706V546A124 124 0 0 1 924 546V706Z', 'gravure-pierre', 6)}${plein('M700 706V550A100 100 0 0 1 900 550V706Z', 'gravure-encre')}${halo(`${id}-porte`, 800, 640, 150, 'gravure-flamme', .8)}${trait('M734 452V560M768 440V566M800 438V568M832 440V566M866 452V560M704 500H896M704 540H896', 'gravure-fer', 9)}
    ${[646, 954].map((x) => cerne(rect(x - 6, 520, 12, 60), 'gravure-bois', 3) + halo(`${id}-t${x}`, x, 500, 120, 'gravure-flamme', .6) + flamme(x, 522, 58)).join('')}
    ${paves(700, 800, 'gravure-pierre-ombre', 'gravure-encre', .6)}${gravats(-20, 330, () => 712, 56, 127)}${gravats(1290, 1640, () => 712, 56, 131)}${corbeau(1390, 180, 54, -1)}${corbeau(1460, 130, 42, -1)}${poussieres(800, 360, 720, 300, 60, 'gravure-or-clair', 133)}`;
}

/** La cité en ruine sous la comète, la porte ouverte et la rue qui y mène. */
function cite(): string {
  const id = 'moment-cite';
  return `${ciel(id, 'gravure-sang-ombre', 141)}${comete(id, 1120, 170, 430)}${toits(520, 260, 143, 'gravure-ciel', .8)}${toits(580, 190, 147, 'gravure-pierre-ombre')}${halo(`${id}-coeur`, 800, 560, 560, 'malepierre', .55, 300)}${toits(640, 120, 149, 'gravure-nuit')}
    ${facade(190, 560, [60, 260], [820, 640], 'gravure-nuit', 'gravure-flamme', 151)}${facade(1410, 1040, [40, 250], [820, 640], 'gravure-nuit', 'gravure-flamme', 153)}${paves(640, 800, 'gravure-pierre-ombre', 'gravure-encre', .7)}
    ${gravats(520, 1090, (x) => 690 + Math.abs(x - 800) * .1, 44, 157)}${trait('M620 720L700 690L760 730L860 700L960 735', 'malepierre-claire', 9)}${corbeau(700, 330, 80, 1)}${poussieres(800, 480, 560, 260, 60, 'malepierre-claire', 159)}`;
}

/** Le feu du camp, une marmite dessus, les armes au râtelier et la toile tendue. */
function camp(): string {
  const id = 'moment-camp';
  return `${ciel(id, 'gravure-bois-ombre', 161)}${toits(520, 150, 163, 'gravure-nuit', .8)}${plein('M0 900V640Q800 590 1600 640V900Z', 'gravure-bois-ombre')}${halo(`${id}-feu`, 800, 640, 760, 'gravure-flamme', .75, 420)}
    ${cerne('M150 720L470 270L800 720Z', 'gravure-sang-ombre', 7)}${cerne('M470 270L560 720H380Z', 'gravure-encre', 5)}${trait('M470 270V210M150 720L110 750M800 720L840 750', 'gravure-bois-clair', 12)}
    ${poutre(1120, 720, 1120, 430, 20)}${poutre(1420, 720, 1420, 430, 20)}${poutre(1090, 500, 1450, 500, 16)}${epee(1180, 700, 260, 6)}${epee(1270, 700, 280, 0)}${epee(1360, 700, 250, -5)}
    ${poutre(660, 760, 800, 400, 16)}${poutre(940, 760, 800, 400, 16)}${trait('M800 410V520', 'gravure-fer', 6)}${cerne('M720 520H880Q900 640 800 646T720 520Z', 'gravure-fer', 6)}${[740, 800, 860].map((x, k) => flamme(x, 770, 120 + (k % 2) * 50)).join('')}${poutre(690, 780, 910, 756, 26)}${poutre(910, 784, 700, 758, 26)}
    ${caisse(1010, 780, 110)}${poussieres(800, 460, 260, 260, 60, 'gravure-flamme', 167)}`;
}

/** La route qui quitte la ville à l'aube et monte vers un château, sa borne au bord. */
function route(): string {
  const id = 'moment-route';
  const colline = (y: number, creux: number, couleur: string) => plein(`M0 900V${y}Q400 ${y - creux} 820 ${y - creux * .4}T1600 ${y - creux * .8}V900Z`, couleur);
  return `${embrase(id, 'gravure-ciel', 'gravure-laiton', 'gravure-or-clair', 1040, 420, .2, 171)}${plein(rond(1040, 430, 96), 'gravure-or-clair', .9)}${colline(520, 110, 'gravure-bois-ombre')}
    ${cerne('M1190 440V330H1216V350H1240V330H1266V270H1290V290H1316V270H1342V350H1366V330H1392V440Z', 'gravure-nuit', 5)}${plein('M1296 330H1312V356H1296Z', 'gravure-flamme')}${colline(600, 90, 'gravure-pierre-ombre')}${colline(690, 60, 'gravure-nuit')}
    ${cerne('M420 900C640 800 1010 770 900 690S690 610 1010 560C1100 540 1200 500 1270 440L1290 440C1230 520 1130 560 1060 580C880 630 1130 660 1120 730S980 830 960 900Z', 'gravure-laiton', 5)}${trait('M600 900C780 820 1060 790 1010 710S820 620 1040 570', 'gravure-bois-ombre', 7, .6)}
    ${cerne('M300 800V620Q300 566 350 566T400 620V800Z', 'gravure-pierre', 6)}${trait('M326 640H374M326 676H374M326 712H360', 'gravure-encre', 8, .75)}${gravats(180, 520, () => 800, 34, 173)}
    ${corbeau(350, 556, 74, 1)}${corbeau(690, 250, 52, 1)}${corbeau(780, 210, 40, 1)}${poussieres(900, 480, 640, 240, 50, 'gravure-or-clair', 175)}`;
}

/** La salle d'une auberge : l'âtre, la table et ce qu'on y a laissé. */
function auberge(): string {
  const id = 'moment-auberge';
  return `${mur(-10, -10, 1620, 700, 62, 181, 'gravure-bois-ombre')}${[0, 1, 2, 3].map((k) => poutre(-20 + k * 547, 720, -20 + k * 547, -20, 34)).join('')}${poutre(-20, 90, 1620, 90, 40)}
    ${cerne('M520 720V250L600 110H1000L1080 250V720Z', 'gravure-pierre-ombre', 7)}${mur(530, 256, 540, 460, 44, 183, 'gravure-pierre')}${cerne(rect(490, 300, 620, 44), 'gravure-bois', 6)}${plein('M620 720V500Q620 400 800 400T980 500V720Z', 'gravure-encre')}
    ${halo(`${id}-feu`, 800, 640, 780, 'gravure-flamme', .8, 440)}${[710, 770, 830, 890].map((x, k) => flamme(x, 716, 130 + (k % 2) * 60)).join('')}${poutre(680, 724, 920, 700, 26)}${poutre(920, 728, 680, 704, 26)}
    ${[570, 1030].map((x, k) => chandelle(`${id}-${k}`, x, 300, 46)).join('')}${plein(rect(0, 720, 1600, 180), 'gravure-nuit')}${paves(720, 800, 'gravure-bois-ombre', 'gravure-encre', .7)}
    ${cerne(rect(60, 640, 470, 34), 'gravure-bois', 6)}${poutre(110, 830, 130, 676, 24)}${poutre(480, 830, 460, 676, 24)}${cerne('M190 640V574H252V640Z', 'gravure-laiton', 5)}${trait('M252 590H276V624H252', 'gravure-laiton', 9)}${chandelle(`${id}-t`, 380, 640, 62)}
    ${caisse(1210, 800, 150)}${caisse(1370, 800, 120)}${poussieres(800, 440, 520, 260, 60, 'gravure-flamme', 187)}`;
}

/** Les moments d'une partie qui se montrent en plein écran : la rencontre, l'issue d'une bataille, un mort, une mutation, une prise, et ce que la bande fait de sa semaine. MyEdO/game#7875 */
export const couches: FamilleDeCouches = [
  {
    id: 'moment-cite',
    label: 'La rue qui mène à la cité maudite',
    svg: gravure('moment-cite', cite()),
  },
  {
    id: 'moment-camp',
    label: 'Le feu du camp',
    svg: gravure('moment-camp', camp()),
  },
  {
    id: 'moment-route',
    label: 'La route au sortir de la ville',
    svg: gravure('moment-route', route()),
  },
  {
    id: 'moment-auberge',
    label: 'L’âtre d’une auberge',
    svg: gravure('moment-auberge', auberge()),
  },
  {
    id: 'moment-rencontre',
    label: 'La rue où deux bandes se trouvent',
    svg: gravure('moment-rencontre', rencontre()),
  },
  {
    id: 'moment-victoire',
    label: 'La bannière plantée sur le champ de bataille',
    svg: gravure('moment-victoire', victoire()),
  },
  {
    id: 'moment-defaite',
    label: 'La bannière tombée sous la pluie',
    svg: gravure('moment-defaite', defaite()),
  },
  {
    id: 'moment-mort',
    label: 'Le cimetière où l’on veille les siens',
    svg: gravure('moment-mort', mort()),
  },
  {
    id: 'moment-mutation',
    label: 'L’ombre qui n’est plus la sienne',
    svg: gravure('moment-mutation', mutation()),
  },
  {
    id: 'moment-prise',
    label: 'Les bannières sur la porte prise',
    svg: gravure('moment-prise', prise()),
  },
];
