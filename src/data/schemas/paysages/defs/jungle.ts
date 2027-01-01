import type { FamilleDeCouches } from '../types';
import { crete, feuille, fromager, massif, n, nappe, palme, palmier, rangee } from '../formes';
import { seedStream } from '../../../../lib/hash';
import { lueur } from '../lueur';

/** L'ordonnée où pose le campement. */
const SOL = 610;

/** La clairière d'une halte dans la jungle, la nuit : la canopée et ses brumes, les palmiers et les fromagers, le feu, la toile
 *  tendue et les dormeurs, puis les feuilles et les lianes du premier plan. */
function clairiere(): string {
  const id = 'halte-jungle';
  const r = seedStream(83);
  const [loin, mi, pres] = [crete(71, 470, 70, 260), crete(72, 540, 50, 220), crete(73, 590, 26, 300)];
  const brume = (y: number, h: number, o: number) => `<rect x="-20" y="${y}" width="1640" height="${h}" fill="var(--brume-nuit)" opacity="${o}" filter="url(#${id}-flou)"/>`;
  const lucioles = Array.from({ length: 46 }, () => `<circle cx="${n(r() * 1600)}" cy="${n(440 + r() * 260)}" r="${n(1 + r() * 1.6)}" fill="var(--gold2)" opacity="${n(0.25 + r() * 0.6)}"/>`).join('');
  const herbe = (x: number, y: number, h: number) => `M${n(x)} ${n(y)}q${n((r() - 0.5) * 8)} ${n(-h)} ${n((r() - 0.5) * 26)} ${n(-h * 1.15)}`;
  const herbes = Array.from({ length: 170 }, () => { const y = SOL + 10 + r() * 190; return herbe(r() * 1600, y, 8 + (y - SOL) * 0.09 + r() * 10); }).join('');
  const etincelles = Array.from({ length: 22 }, () => `<circle cx="${n(770 + r() * 80)}" cy="${n(600 - r() * 190)}" r="${n(0.9 + r() * 1.4)}" fill="var(--comete-lueur-or)" opacity="${n(0.3 + r() * 0.6)}"/>`).join('');
  const dormeur = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s} 1)"><path d="M-26 0C-26 -22 -20 -36 -6 -42C-14 -52 -8 -66 4 -66C17 -66 21 -52 13 -43C25 -37 29 -20 30 0Z" fill="var(--bg)"/><path d="M13 -43C25 -37 29 -20 30 0L22 0C21 -20 17 -34 8 -40Z" fill="var(--lueur-de-table)" opacity="0.6"/></g>`;
  const touffe = (x: number, y: number, k: number, l: number, sens: number) => Array.from({ length: k }, (_, i) => feuille(x + (r() - 0.5) * 60, y, sens - 0.95 + (1.9 * i) / (k - 1) + (r() - 0.5) * 0.16, l * (0.72 + r() * 0.5), l * (0.07 + r() * 0.05))).join('');
  const lianes = Array.from({ length: 9 }, (_, i) => { const x = i < 5 ? 20 + r() * 330 : 1290 + r() * 300; return `M${n(x)} -10q${n((r() - 0.5) * 60)} ${n(90 + r() * 90)} ${n((r() - 0.5) * 40)} ${n(180 + r() * 210)}`; }).join('');
  return `
    <defs><filter id="${id}-flou" x="-10%" y="-80%" width="120%" height="260%"><feGaussianBlur stdDeviation="16"/></filter>
    <linearGradient id="${id}-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--feuillu)"/><stop offset="0.35" stop-color="var(--sous-bois)"/><stop offset="1" stop-color="var(--bg)"/></linearGradient>
    <linearGradient id="${id}-toile" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--talus)"/><stop offset="1" stop-color="var(--route)"/></linearGradient></defs>
    <g opacity="0.62"><path d="${massif(loin)}" fill="var(--lisiere)"/><path d="${rangee(loin, 26, 70, 60, r, fromager)}${rangee(loin, 60, 50, 60, r, palmier)}" fill="var(--lisiere)"/></g>
    ${brume(500, 70, 0.3)}
    <path d="${massif(mi)}" fill="var(--lisiere)"/><path d="${rangee(mi, 11, 200, 120, r, fromager, [430, 900])}${rangee(mi, 46, 90, 90, r, palmier)}" fill="var(--lisiere)"/>
    ${brume(560, 60, 0.26)}
    <path d="${massif(pres)}" fill="url(#${id}-sol)"/>
    <path d="${Array.from({ length: 24 }, () => { const x = r() * 1600; return Math.abs(x - 800) < 330 ? '' : palmier(x, SOL + 4 + r() * 14, 150 + r() * 170, r); }).join('')}" fill="var(--sapin)"/>
    <g>${lueur(`${id}-clairiere`, 0, 0, 100, 0.36).replace('<circle', '<circle transform="translate(810 640) scale(6.4 2.1)"')}${lueur(`${id}-feu`, 810, 610, 210, 0.6)}</g>
    <path d="${herbes}" fill="none" stroke="var(--bg)" stroke-width="2.2" stroke-linecap="round" opacity="0.75"/>
    <ellipse cx="420" cy="690" rx="170" ry="12" fill="var(--bg)" opacity="0.55"/>
    <path d="M262 690L300 566L330 566L322 690Z" fill="var(--bg)" opacity="0.7"/>
    <path d="M250 556C330 574 470 560 566 512L600 600C500 640 360 640 236 606Z" fill="url(#${id}-toile)"/>
    <path d="M250 556C330 574 470 560 566 512" fill="none" stroke="var(--bg)" stroke-width="3"/>
    <path d="M250 556L246 692M566 512L572 688M600 600L640 684M236 606L204 690" fill="none" stroke="var(--bg)" stroke-width="5" stroke-linecap="round"/>
    <path d="M330 684q8 -24 40 -24h96q26 0 30 24z" fill="var(--bg)"/>
    ${dormeur(690, 688, 1)}${dormeur(944, 692, -1)}${dormeur(1010, 676, -0.86)}
    <path d="M764 668L856 648M768 646L852 670" fill="none" stroke="var(--bg)" stroke-width="12" stroke-linecap="round"/>
    <path d="M810 660C768 640 778 600 806 566C804 592 822 590 826 574C850 604 856 642 810 660Z" fill="var(--comete-lueur-braise)"/>
    <path d="M811 660C784 644 792 616 810 596C812 612 822 612 824 604C838 626 838 648 811 660Z" fill="var(--comete-lueur-or)"/>
    <path d="M812 660C800 650 802 634 812 622C822 636 824 650 812 660Z" fill="var(--comete-lueur)"/>
    ${etincelles}${lucioles}
    <g fill="var(--bg)"><path d="M-30 900L-30 -10L74 -10C58 160 66 360 52 560C62 700 110 800 190 900Z"/><path d="M1640 900L1640 -10L1552 -10C1562 180 1546 380 1560 560C1540 720 1490 820 1400 900Z"/>
    <path d="${nappe(120, 26, 330, 60, r)}${nappe(1500, 20, 300, 56, r)}${touffe(120, 930, 13, 330, -Math.PI / 2)}${touffe(1490, 930, 13, 350, -Math.PI / 2)}${touffe(520, 960, 9, 170, -Math.PI / 2)}${touffe(1120, 960, 9, 180, -Math.PI / 2)}${palme(40, 210, 300, -30, 130)}${palme(40, 330, 210, -20, 120)}${palme(1570, 170, -280, -30, 150)}${palme(1570, 330, -190, -10, 120)}"/></g>
    <path d="${lianes}" fill="none" stroke="var(--bg)" stroke-width="4" stroke-linecap="round"/>`;
}

/* Les haltes de la jungle. Lustria 83 l.76 */
export const couches: FamilleDeCouches = [
  {
    id: 'halte-jungle', label: 'Campement dans la jungle', svg: clairiere() },
];
