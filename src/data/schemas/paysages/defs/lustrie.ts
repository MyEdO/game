import type { FamilleDeCouches } from '../types';
import { crete, feuille, fromager, hauteurEn, massif, n, nappe, palme, palmier, rangee } from '../formes';
import { seedStream } from '../../../../lib/hash';

/** L'image de l'accueil de Lustrie : un temple à degrés dans la jungle, le soleil derrière lui, un navire norse et le
 *  port de Skeggi au rivage. MyEdO/game#7883 */
const ID = 'accueil-lustrie';

type Arret = [number, string, number?];
const arrets = (liste: Arret[]) => liste.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="var(--${c})" stop-opacity="${op}"/>`).join('');
const degrade = (nom: string, liste: Arret[], [x1, y1, x2, y2] = [0, 0, 0, 1]) =>
  `<linearGradient id="${ID}-${nom}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${arrets(liste)}</linearGradient>`;
const halo = (nom: string, liste: Arret[]) => `<radialGradient id="${ID}-${nom}">${arrets(liste)}</radialGradient>`;
const flou = (nom: string, d: number) => `<filter id="${ID}-${nom}" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
const url = (nom: string) => `url(#${ID}-${nom})`;

/** L'ordonnée du rivage : où pose le temple, et d'où part la baie. */
const RIVE = 606;
/** L'axe du temple. */
const AXE = 1010;
const DEGRES = 7;
/** Le degré `k` du temple, de la base au sommet : son demi-large, son bas et son haut. */
const degre = (k: number) => ({ l: 296 - k * 34, bas: RIVE - k * 40, haut: RIVE - (k + 1) * 40 });

/** Le temple : ses degrés à la face d'ombre et à l'arête dorée, l'escalier et ses rampes, le sanctuaire et son disque. */
function temple(r: () => number): string {
  const degres = Array.from({ length: DEGRES }, (_, k) => {
    const { l, bas, haut } = degre(k);
    const joints = Array.from({ length: 5 + (DEGRES - k) * 2 }, () => { const x = AXE - l + 14 + r() * (2 * l - 28); return `M${n(x)} ${n(haut + 9 + r() * 6)}v${n(8 + r() * 14)}`; }).join('');
    return `<path d="M${AXE - l} ${bas}L${AXE - l + 9} ${haut}H${AXE + l - 9}L${AXE + l} ${bas}Z" fill="${url('pierre')}"/>
      <path d="M${AXE - l + 5} ${haut}h${2 * l - 10}v7h${10 - 2 * l}Z" fill="var(--lustrie-pierre-lit)" opacity="0.85"/>
      <path d="M${AXE - l + 9} ${haut + 20}h${2 * l - 18}${joints}" fill="none" stroke="var(--lustrie-pierre-ombre)" stroke-width="1.4" opacity="0.7"/>`;
  }).join('');
  const sommet = RIVE - DEGRES * 40;
  const marches = Array.from({ length: 34 }, (_, k) => { const t = k / 34; const w = 40 - t * 12; return `M${n(AXE - w)} ${n(RIVE - t * DEGRES * 40)}h${n(2 * w)}`; }).join('');
  const mousses = Array.from({ length: 34 }, () => {
    const { l, haut } = degre(Math.floor(r() * DEGRES)); const x = AXE + (r() < 0.5 ? -1 : 1) * (60 + r() * (l - 70));
    return nappe(x, haut + 3, 12 + r() * 26, 7 + r() * 6, r) + Array.from({ length: 3 }, () => feuille(x + (r() - 0.5) * 24, haut + 2, Math.PI / 2 + (r() - 0.5) * 0.3, 12 + r() * 24, 2)).join('');
  }).join('');
  return `${degres}
    <path d="M${AXE - 54} ${RIVE}L${AXE - 38} ${sommet}H${AXE + 38}L${AXE + 54} ${RIVE}Z" fill="var(--lustrie-pierre-ombre)"/>
    <path d="M${AXE - 40} ${RIVE}L${AXE - 28} ${sommet}H${AXE + 28}L${AXE + 40} ${RIVE}Z" fill="${url('escalier')}"/>
    <path d="${marches}" fill="none" stroke="var(--lustrie-pierre-ombre)" stroke-width="2.2" opacity="0.8"/>
    <path d="M${AXE - 58} ${sommet}V${sommet - 58}H${AXE + 58}V${sommet}Z" fill="${url('pierre')}"/>
    <path d="M${AXE - 70} ${sommet - 56}L${AXE - 60} ${sommet - 74}H${AXE + 60}L${AXE + 70} ${sommet - 56}Z" fill="var(--lustrie-pierre-lit)"/>
    <path d="M${AXE - 46} ${sommet - 74}L${AXE - 38} ${sommet - 118}H${AXE + 38}L${AXE + 46} ${sommet - 74}Z" fill="${url('pierre')}"/>
    <circle cx="${AXE}" cy="${sommet - 98}" r="26" fill="var(--lustrie-or)"/><circle cx="${AXE}" cy="${sommet - 98}" r="17" fill="none" stroke="var(--lustrie-pierre-ombre)" stroke-width="3"/><circle cx="${AXE}" cy="${sommet - 98}" r="6" fill="var(--lustrie-pierre-ombre)"/>
    <path d="${Array.from({ length: 12 }, (_, k) => { const a = (k * Math.PI) / 6; const p = (q: number, b: number) => `${n(AXE + q * Math.cos(b))} ${n(sommet - 98 + q * Math.sin(b))}`; return `M${p(25, a - 0.13)}L${p(38, a)}L${p(25, a + 0.13)}Z`; }).join('')}" fill="var(--lustrie-or)"/>
    <path d="M${AXE - 18} ${sommet}L${AXE - 14} ${sommet - 44}H${AXE + 14}L${AXE + 18} ${sommet}Z" fill="${url('porte')}"/>
    <path d="M${AXE - 44} ${sommet}v-42h12v42zM${AXE + 32} ${sommet}v-42h12v42z" fill="var(--lustrie-pierre-ombre)" opacity="0.8"/>
    <path d="${mousses}" fill="var(--lustrie-feuillage)"/>`;
}

/** Un reptile ailé de la jungle, au loin : ses ailes levées, sa crête et sa queue, large de `2 s`. */
const terradon = (x: number, y: number, s: number, a: number) =>
  `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M-1 -0.34C-0.7 -0.36 -0.36 -0.26 -0.12 -0.04L0.1 -0.05C0.3 -0.3 0.66 -0.46 1 -0.44C0.82 -0.32 0.74 -0.2 0.7 -0.06C0.56 -0.1 0.44 -0.04 0.38 0.08C0.28 0.04 0.2 0.06 0.14 0.12L0.1 0.34L0.03 0.14C-0.04 0.12 -0.1 0.1 -0.14 0.12C-0.22 0.06 -0.32 0.04 -0.4 0.1C-0.48 0 -0.6 -0.06 -0.72 -0.04C-0.76 -0.16 -0.86 -0.28 -1 -0.34ZM-0.04 0L0.02 -0.18L-0.12 -0.3L0.04 -0.25L0.26 -0.2L0.09 -0.13L0.08 0Z" fill="var(--lustrie-silhouette)"/>`;

/** Un navire norse de travers, sa flottaison en `(x, y)` : la proue au dragon, les boucliers, les rames et la voile rayée. */
function navire(x: number, y: number, e: number): string {
  const lisse = (t: number) => { const u = 2 * t - 1; return [u * 176, -36 - 30 * u * u * u * u - 8 * u * u] as const; };
  const boucliers = Array.from({ length: 11 }, (_, k) => {
    const [bx, by] = lisse(0.13 + (k * 0.74) / 10);
    return `<circle cx="${n(bx)}" cy="${n(by + 7)}" r="11.5" fill="var(--${['lustrie-voile-rouge', 'lustrie-voile', 'lustrie-bouclier'][k % 3]})" stroke="var(--lustrie-silhouette)" stroke-width="2"/><circle cx="${n(bx)}" cy="${n(by + 7)}" r="3.4" fill="var(--lustrie-or)"/>`;
  }).join('');
  const rames = Array.from({ length: 10 }, (_, k) => { const [bx, by] = lisse(0.17 + (k * 0.66) / 9); return `M${n(bx)} ${n(by + 14)}L${n(bx - 34)} ${n(14 + (k % 2) * 3)}`; }).join('');
  const tetes = [-128, -96, -52, -20, 34, 66, 100, 132].map((bx, k) => `<path d="M${bx - 9} -40v-10q0 -9 9 -9t9 9v10z"/><circle cx="${bx}" cy="${-65 - (k % 3) * 2}" r="6"/>`).join('');
  const bandes = 9;
  const bord = (t: number, bas: boolean) => { const u = 2 * t - 1; return bas ? `${n(u * 104 + 12)} ${n(-92 + 16 * (1 - u * u))}` : `${n(u * 96)} ${-246}`; };
  const voile = Array.from({ length: bandes }, (_, k) => {
    const [a, b] = [k / bandes, (k + 1) / bandes]; const v = (t: number) => `${n((2 * t - 1) * 116 + 16)} ${-164}`;
    return `<path d="M${bord(a, false)}L${bord(b, false)}Q${v(b)} ${bord(b, true)}L${bord(a, true)}Q${v(a)} ${bord(a, false)}Z" fill="var(--lustrie-voile${k % 2 ? '' : '-rouge'})"/>`;
  }).join('');
  return `<g transform="translate(${x} ${y}) scale(${e})">
    <path d="M-4 -30V-268h8V-30Z" fill="var(--lustrie-bois)"/>
    <path d="M0 -262L-170 -62M0 -262L170 -62M-96 -246L-140 -52M96 -246L138 -50" fill="none" stroke="var(--lustrie-silhouette)" stroke-width="1.6"/>
    ${voile}<path d="M${bord(0, false)}L${bord(1, false)}Q132 -164 ${bord(1, true)}Q12 -60 ${bord(0, true)}Q-100 -164 ${bord(0, false)}Z" fill="${url('voile')}"/>
    <path d="M-104 -249h208v7h-208z" fill="var(--lustrie-bois)"/><path d="M4 -266l44 8l-14 9l14 9l-44 -6z" fill="var(--lustrie-voile-rouge)"/>
    <g fill="var(--lustrie-silhouette)">${tetes}</g>
    <path d="M-212 -126C-198 -124 -190 -112 -192 -98C-194 -84 -188 -72 -176 -74C-110 -34 110 -34 176 -74C186 -80 188 -100 184 -122C180 -146 188 -166 206 -168C218 -170 228 -164 246 -156L252 -148L238 -147L226 -146L242 -140L238 -134L216 -134C204 -130 200 -116 202 -100C206 -60 176 -8 128 6H-128C-176 -8 -206 -58 -204 -92C-204 -104 -208 -112 -218 -112C-228 -112 -230 -124 -222 -128Z" fill="${url('coque')}"/>
    <path d="M206 -166C196 -170 184 -182 180 -194C194 -186 208 -182 218 -168ZM190 -156l-18 -8l12 16zM184 -138l-16 -2l14 14zM184 -116l-14 4l15 9z" fill="var(--lustrie-bois-clair)"/><circle cx="215" cy="-157" r="3.2" fill="var(--lustrie-or)"/>
    <path d="M-190 -52C-120 -18 120 -18 194 -52M-172 -28C-110 -4 110 -4 176 -28" fill="none" stroke="var(--lustrie-silhouette)" stroke-width="2" opacity="0.7"/>
    ${boucliers}<path d="${rames}" fill="none" stroke="var(--lustrie-bois)" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M-160 6Q0 18 160 6M-190 12Q-120 20 -60 14M70 14Q140 20 206 11" fill="none" stroke="var(--lustrie-ecume)" stroke-width="2.6" stroke-linecap="round" opacity="0.75"/></g>`;
}

/** Le port de Skeggi au bord droit : la maison longue sur ses pilotis, son ponton, ses torches et ceux qui guettent. */
function port(): string {
  const pilotis = [1268, 1322, 1384, 1446, 1508, 1570].map((x) => `M${x} 700v${n(74 + ((x * 7) % 22))}`).join('');
  const planches = Array.from({ length: 30 }, (_, k) => `M${1226 + k * 13} 692v9`).join('');
  const guetteur = (x: number, h: number, lance: boolean) => `<path d="M${x - h * 0.2} 692L${n(x - h * 0.15)} ${n(692 - h * 0.62)}Q${x} ${n(692 - h * 0.84)} ${n(x + h * 0.15)} ${n(692 - h * 0.62)}L${n(x + h * 0.2)} 692Z"/><circle cx="${x}" cy="${n(692 - h * 0.88)}" r="${n(h * 0.12)}"/>${lance ? `<path d="M${n(x + h * 0.24)} 692V${n(692 - h * 1.36)}l4 -10l4 10V692z"/>` : ''}`;
  const torche = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="64" fill="${url('feu')}"/><path d="M${x - 2} ${y + 6}h4v52h-4z" fill="var(--lustrie-bois)"/><path d="M${x} ${y + 8}c-11 -5 -8 -17 0 -28c8 11 11 23 0 28z" fill="var(--comete-lueur-braise)"/><path d="M${x} ${y + 7}c-5 -4 -4 -9 0 -16c4 7 5 12 0 16z" fill="var(--comete-lueur)"/>`;
  const pignon = (x: number, s: number) => `<path transform="translate(${x} 530) scale(${s} 1)" d="M-6 6L20 -34C24 -44 34 -46 42 -42L36 -38L44 -34L32 -32L6 14Z" fill="var(--lustrie-bois)"/>`;
  return `<path d="${pilotis}" fill="none" stroke="var(--lustrie-silhouette)" stroke-width="10" stroke-linecap="round"/>
    <path d="M1300 694V602H1610V694Z" fill="${url('mur')}"/>
    <path d="${Array.from({ length: 19 }, (_, k) => `M${1312 + k * 16} 604v90`).join('')}" stroke="var(--lustrie-silhouette)" stroke-width="2" opacity="0.55"/>
    <path d="M1376 694V636Q1396 618 1416 636V694Z" fill="${url('porte')}"/><path d="M1476 632h34v24h-34zM1548 632h34v24h-34z" fill="var(--altdorf-fenetre)" opacity="0.85"/>
    <path d="M1262 616C1290 588 1306 556 1318 524C1410 510 1520 508 1610 520V616Z" fill="${url('chaume')}"/>
    <path d="M1318 524C1410 510 1520 508 1610 520" fill="none" stroke="var(--lustrie-pierre-lit)" stroke-width="4"/>
    <path d="${Array.from({ length: 26 }, (_, k) => `M${1322 + k * 12} ${526 - Math.min(k, 8)}q-${n(14 - k * 0.5)} 46 -${n(30 - k)} 88`).join('')}" fill="none" stroke="var(--lustrie-silhouette)" stroke-width="1.6" opacity="0.4"/>
    ${pignon(1318, 1)}${pignon(1318, -1)}
    <path d="M1216 690H1610V704H1216Z" fill="var(--lustrie-bois)"/><path d="${planches}" stroke="var(--lustrie-silhouette)" stroke-width="2" opacity="0.6"/>
    <g fill="var(--lustrie-silhouette)">${guetteur(1250, 58, true)}${guetteur(1278, 52, false)}${guetteur(1348, 56, true)}</g>
    <path d="M1444 692v-24h28v24zM1474 692v-18h22v18z" fill="var(--lustrie-bois)" stroke="var(--lustrie-silhouette)" stroke-width="2"/>
    ${torche(1226, 636)}${torche(1434, 634)}`;
}

function accueil(): string {
  const r = seedStream(2107);
  const [montagnes, loin, mi, rive] = [crete(17, 500, 150, 330, true), crete(29, 560, 54, 240), crete(41, 600, 40, 200), crete(53, RIVE + 14, 22, 260)];
  const nuees = [[1180, 214, 300, 9, 0.55], [860, 262, 250, 7, 0.5], [1390, 300, 240, 8, 0.55], [640, 186, 260, 8, 0.35], [1250, 352, 210, 6, 0.6], [760, 350, 230, 6, 0.55]]
    .map(([x, y, rx, ry, o]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" opacity="${o}"/>`).join('');
  const eclats = Array.from({ length: 150 }, () => {
    const y = RIVE + 26 + r() ** 1.4 * 250; const ecart = (r() + r() - 1) * (70 + (y - RIVE) * 1.1); const l = 10 + r() * 30 + (y - RIVE) * 0.12;
    return `M${n(AXE + ecart - l / 2)} ${n(y)}h${n(l)}`;
  }).join('');
  const rides = Array.from({ length: 90 }, () => `M${n(r() * 1600)} ${n(RIVE + 30 + r() * 260)}h${n(20 + r() * 60)}`).join('');
  const touffe = (x: number, y: number, k: number, l: number) => Array.from({ length: k }, (_, i) => feuille(x + (r() - 0.5) * 60, y, -Math.PI / 2 - 0.95 + (1.9 * i) / (k - 1) + (r() - 0.5) * 0.16, l * (0.72 + r() * 0.5), l * (0.07 + r() * 0.05))).join('');
  const brume = (y: number, h: number, o: number) => `<rect x="-20" y="${y}" width="1640" height="${h}" fill="var(--lustrie-brume)" opacity="${o}" filter="${url('flou')}"/>`;
  return `
    <defs>${flou('flou', 14)}${flou('nuee', 5)}
    ${degrade('ciel', [[0, 'lustrie-ciel-haut'], [0.32, 'lustrie-ciel'], [0.58, 'lustrie-ciel-rose'], [0.8, 'couchant-orange'], [1, 'couchant-horizon']])}
    ${degrade('baie', [[0, 'lustrie-baie-or'], [0.22, 'lustrie-baie'], [1, 'lustrie-baie-ombre']])}
    ${degrade('pierre', [[0, 'lustrie-pierre'], [1, 'lustrie-pierre-ombre']])}
    ${degrade('escalier', [[0, 'lustrie-pierre-lit'], [1, 'lustrie-pierre']])}
    ${degrade('porte', [[0, 'couchant-soleil'], [1, 'comete-lueur-braise']])}
    ${degrade('coque', [[0, 'lustrie-bois-clair'], [1, 'lustrie-silhouette']])}
    ${degrade('mur', [[0, 'lustrie-silhouette'], [1, 'lustrie-bois']])}
    ${degrade('chaume', [[0, 'lustrie-bois-clair'], [1, 'lustrie-silhouette']])}
    ${degrade('voile', [[0, 'couchant-soleil-or', 0.28], [0.55, 'lustrie-silhouette', 0.05], [1, 'lustrie-silhouette', 0.42]])}
    ${degrade('marge', [[0, 'lustrie-silhouette', 0.9], [0.55, 'lustrie-silhouette', 0.62], [1, 'lustrie-silhouette', 0]], [0, 0, 1, 0])}
    ${degrade('pied', [[0, 'lustrie-silhouette', 0], [1, 'lustrie-silhouette', 0.85]])}
    ${halo('soleil', [[0, 'couchant-soleil'], [0.24, 'couchant-soleil-or', 0.85], [0.5, 'couchant-braise', 0.36], [1, 'couchant-braise', 0]])}
    ${halo('feu', [[0, 'comete-lueur-or', 0.6], [1, 'comete-lueur-braise', 0]])}</defs>
    <rect x="-10" y="-10" width="1620" height="${RIVE + 30}" fill="${url('ciel')}"/>
    <circle cx="${AXE + 96}" cy="372" r="430" fill="${url('soleil')}"/><circle cx="${AXE + 96}" cy="372" r="92" fill="var(--couchant-soleil)"/>
    <g fill="var(--lustrie-nuee)" filter="${url('nuee')}">${nuees}</g>
    <path d="${massif(montagnes)}" fill="var(--lustrie-montagne)" opacity="0.72"/>
    ${brume(440, 70, 0.4)}
    <path d="${massif(loin)}${rangee(loin, 34, 70, 60, r, fromager)}${rangee(loin, 30, 50, 50, r, palmier)}" fill="var(--lustrie-lointain)"/>
    ${brume(520, 60, 0.42)}
    ${temple(r)}
    ${brume(560, 40, 0.3)}
    <path d="${massif(mi)}${rangee(mi, 26, 120, 110, r, fromager, [660, 1330])}${rangee(mi, 48, 60, 74, r, palmier, [930, 1090])}" fill="var(--lustrie-feuillage)"/>
    <path d="${massif(rive)}${Array.from({ length: 34 }, () => { const x = r() * 1600; return Math.abs(x - AXE) < 80 ? '' : palmier(x, hauteurEn(rive, x) + 6, 56 + r() * 60, r); }).join('')}" fill="var(--lustrie-silhouette)"/>
    ${terradon(1196, 118, 44, -8)}${terradon(1120, 172, 24, 6)}${terradon(720, 214, 26, -4)}
    <rect x="-10" y="${RIVE + 18}" width="1620" height="320" fill="${url('baie')}"/>
    <path d="${rides}" stroke="var(--lustrie-ecume)" stroke-width="1.8" stroke-linecap="round" opacity="0.2"/>
    <path d="${eclats}" stroke="var(--couchant-soleil-or)" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
    <ellipse cx="858" cy="778" rx="250" ry="20" fill="var(--lustrie-silhouette)" opacity="0.5" filter="${url('nuee')}"/>
    ${port()}
    ${navire(850, 764, 1.05)}
    <rect x="-10" y="700" width="1620" height="210" fill="${url('pied')}"/>
    <rect x="-10" y="-10" width="800" height="920" fill="${url('marge')}"/>
    <g fill="var(--lustrie-silhouette)"><path d="M-30 900V-10H46C26 160 44 360 26 560C40 700 90 800 170 900Z"/>
    <path d="${nappe(70, 6, 300, 46, r)}${nappe(1520, 4, 240, 44, r)}${touffe(90, 940, 13, 300)}${touffe(1520, 950, 13, 240)}${touffe(560, 966, 9, 150)}${touffe(1180, 970, 9, 150)}${palme(30, 60, 330, -10, 90)}${palme(1590, 60, -300, -20, 150)}${palme(1600, 170, -210, -10, 130)}"/></g>`;
}

export const couches: FamilleDeCouches = [
  {
    id: 'accueil-lustrie',
    label: 'Le temple au-dessus de Skeggi',
    svg: accueil(),
  },
];
