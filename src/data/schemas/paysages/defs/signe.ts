import type { FamilleDeCouches } from '../types';
import { seedStream } from '../../../../lib/hash';
import { crete, feuillu, hauteurEn, massif, n, sapin } from '../formes';
import { cerne, ciel, halo, plein, rond, trace, trait, type P } from '../gravure';

/** Le ciel d'une naissance : où se lève sa constellation, et l'ampleur de son dessin, tracé de -300 à 300. */
const X = 1050, Y = 370, AMPLEUR = .92;
type Ligne = readonly P[];
const au = ([x, y]: P): P => [X + x * AMPLEUR, Y + y * AMPLEUR];
const TAU = Math.PI * 2;
/** Les sommets d'un rond de `b` étoiles en `(x, y)`, refermé. */
const ronde = (x: number, y: number, r: number, b: number): Ligne => Array.from({ length: b + 1 }, (_, k): P => [x + Math.cos(k / b * TAU) * r, y + Math.sin(k / b * TAU) * r]);
const ajuste = (lignes: readonly Ligne[], dx: number, dy: number, sx: number, sy = Math.abs(sx)): Ligne[] => lignes.map((l) => l.map(([x, y]): P => [dx + x * sx, dy + y * sy]));

/** Une étoile à quatre pointes en `(x, y)`, de rayon `r`. */
const etoile = (x: number, y: number, r: number, couleur: string, force = 1): string =>
  plein(trace([[x, y - r], [x + r * .18, y - r * .18], [x + r, y], [x + r * .18, y + r * .18], [x, y + r], [x - r * .18, y + r * .18], [x - r, y], [x - r * .18, y - r * .18]]), couleur, force);

/** La constellation `lignes` : sa lueur, le trait d'une étoile à l'autre, et ses étoiles, les `vives` plus grandes. */
function constellation(signe: string, lignes: readonly Ligne[], vives: readonly P[]): string {
  const r = seedStream(signe.length * 97 + lignes.length), dites = new Map<string, P>();
  for (const p of lignes.flat()) dites.set(`${Math.round(p[0] / 6)}/${Math.round(p[1] / 6)}`, p);
  const ouvert = (l: Ligne) => `M${l.map(au).map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`;
  const d = lignes.filter((l) => l.length > 1).map(ouvert).join('');
  const fermee = (l: Ligne) => l.length > 3 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1];
  const corps = lignes.filter(fermee).map((l) => plein(trace(l.map(au)), 'gravure-mauve-clair', .13)).join('');
  return `${halo(`${signe}-lueur`, X, Y, 430, 'gravure-mauve', .55)}${corps}${trait(d, 'gravure-mauve-clair', 22, .1)}${trait(d, 'gravure-mer-claire', 4, .85)}${
    [...dites.values()].map((p) => { const [x, y] = au(p), q = 7 + r() * 4; return plein(rond(x, y, q * 2.2), 'gravure-mer-claire', .2) + plein(rond(x, y, q), 'gravure-os') + etoile(x, y, q * 2.6, 'gravure-os', .8); }).join('')}${
    vives.map(au).map(([x, y], k) => halo(`${signe}-vive-${k}`, x, y, 90, 'gravure-or-clair', .9) + etoile(x, y, 48, 'gravure-or-clair') + plein(rond(x, y, 11), 'gravure-os')).join('')}`;
}

/** La nuit où naît un personnage : la voie des astres, les collines, et la clairière d'où il la regarde. */
function nuit(): string {
  const id = 'signe-nuit', r = seedStream(811), loin = crete(813, 720, 110, 260), pres = crete(817, 800, 60, 420);
  const astre = (x: number, y: number) => plein(rond(x, y, .8 + r() * 2.2), r() < .8 ? 'gravure-os' : 'gravure-mer-claire', .25 + r() * .7);
  return `${ciel(id, 'gravure-ciel', 819)}<g transform="rotate(-24 1050 360)">${halo(`${id}-voie`, 1050, 330, 1100, 'gravure-mauve', .5, 170)}${halo(`${id}-coeur`, 1120, 330, 620, 'gravure-mauve-clair', .2, 70)}${
    Array.from({ length: 170 }, () => astre(r() * 2000 - 200, 330 + (r() + r() + r() - 1.5) * 190)).join('')}</g>${Array.from({ length: 170 }, () => astre(r() * 1600, r() * 700)).join('')}${
    plein(massif(loin), 'gravure-nuit')}${Array.from({ length: 46 }, () => { const x = r() * 1600; return plein(sapin(x, hauteurEn(loin, x) + 6, 40 + r() * 46, r), 'gravure-nuit'); }).join('')}${
    halo(`${id}-brume`, 1050, 760, 900, 'gravure-ciel', .8, 90)}${plein(massif(pres), 'gravure-encre')}${[[430, 300], [520, 210], [1540, 330], [1450, 220]].map(([x, h]) => plein(feuillu(x, hauteurEn(pres, x) + 10, h, r), 'gravure-encre')).join('')}`;
}

const BOEUF: readonly Ligne[] = [
  [[-220, -60], [-60, -130], [120, -90], [190, -10], [200, 200]], [[120, 60], [135, 210]], [[190, -10], [120, 60], [-90, 80], [-80, 210]], [[-90, 80], [-150, 60], [-165, 200]],
  [[-220, -60], [-300, 20], [-270, 80], [-200, 50], [-150, 60]], [[-220, -60], [-310, -110], [-290, -190]], [[190, -10], [260, 60], [250, 150]],
];
const LE_BUFFLE = ajuste(BOEUF, 15, 0, 1);

/** Les étoiles de chaque signe, d'un trait à l'autre, et ses `vives`. */
const LIGNES = {
  anachorete: { lignes: [[[-140, -200], [0, -270], [140, -200], [170, -40], [110, 130], [0, 280], [-110, 130], [-170, -40], [-140, -200]], [[-120, -110], [-30, -70]], [[120, -110], [30, -70]], [[0, -60], [-24, 50], [24, 54]], [[-62, 120], [62, 120]]], vives: [[-72, -50], [72, -50]] },
  croix: { lignes: [[[-240, -250], [-120, -125], [0, 0], [120, 125], [240, 250]], [[240, -250], [120, -125], [0, 0], [-120, 125], [-240, 250]]], vives: [[0, 0]] },
  archer: { lignes: [[[120, -270], [215, -130], [240, 0], [215, 130], [120, 270]], [[120, -270], [-50, 0], [120, 270]], [[-50, 0], [310, 0]], [[262, -34], [310, 0], [262, 34]], [[-190, -240], [-130, -240], [-130, -180], [-190, -180], [-190, -240]], [[-160, -180], [-170, 60], [-250, 280]], [[-170, 60], [-80, 280]], [[-50, 0], [-120, -60], [-160, -140]], [[-160, -140], [30, -80], [240, 0]]], vives: [[310, 0]] },
  buffle: { lignes: LE_BUFFLE, vives: [[-245, 0]] },
  dragon: { lignes: [[[-190, -220], [-60, -290], [30, -200], [-20, -80], [50, 40], [20, 160], [-100, 245], [-240, 225], [-300, 130]], [[-190, -220], [-90, -210], [30, -200]], [[-20, -80], [170, -280], [300, -90], [190, -70], [160, 50], [50, 40]], [[170, -280], [190, -70]], [[-20, -80], [-130, -70], [-170, 0]], [[20, 160], [130, 190], [110, 285]]], vives: [[-70, -250]] },
  fourreau: { lignes: [[[-70, -160], [-50, -250], [50, -250], [70, -160], [60, -30], [0, 70], [-60, -30], [-70, -160]], [[-70, -130], [-160, -90], [-130, 130], [130, 130], [160, -90], [70, -130]], [[-90, 130], [-100, 270], [-160, 270]], [[90, 130], [100, 270], [160, 270]], [[-250, 20], [250, 220]], [[-225, -20], [-195, 82]]], vives: [[-250, 20]] },
  chouette: { lignes: [[[-130, -250], [-60, -190], [60, -190], [130, -250], [160, -60], [125, 130], [0, 235], [-125, 130], [-160, -60], [-130, -250]], [[-24, -60], [0, -10], [24, -60], [-24, -60]], [[-90, 30], [-40, 120], [0, 40], [40, 120], [90, 30]], [[-240, 235], [0, 235], [240, 235]]], vives: [[-66, -110], [66, -110]] },
  fou: { lignes: [[[-170, -80], [-180, 60], [-110, 190], [0, 240], [110, 190], [180, 60], [170, -80]], [[-170, -80], [-280, -210], [-90, -180], [0, -300], [90, -180], [280, -210], [170, -80], [0, -110], [-170, -80]], [[-110, 80], [-60, 140], [0, 160], [60, 140], [110, 80]]], vives: [[-64, -10], [64, -10]] },
  boeufs: { lignes: [...ajuste(BOEUF, -185, 40, .62), ...ajuste(BOEUF, 185, 40, -.62), [[-150, -130], [0, -190], [150, -130]]], vives: [[0, -190]] },
  danseur: { lignes: [[[-20, -220], [0, -280], [40, -240], [-20, -220]], [[0, -210], [-130, -250], [-180, -330]], [[0, -210], [140, -160], [250, -220]], [[0, -210], [-20, -40]], [[-20, -40], [-210, 60], [-90, 110], [90, 120], [210, 30], [-20, -40]], [[-30, 110], [-40, 300]], [[60, 120], [180, 180], [280, 110]]], vives: [[10, -250]] },
  tambour: { lignes: [[[-190, -70], [-110, -120], [110, -120], [190, -70], [110, -20], [-110, -20], [-190, -70]], [[-190, -70], [-180, 170], [-100, 225], [100, 225], [180, 170], [190, -70]], [[-187, 0], [-140, 195], [-60, -20], [0, 225], [60, -20], [140, 195], [187, 0]], [[-210, -290], [20, -80]], [[210, -290], [-20, -80]]], vives: [[-210, -290], [210, -290]] },
  flutiste: { lignes: [[[-70, -250], [0, -270], [10, -200], [-50, -180], [-70, -250]], [[-70, -250], [-170, -310]], [[0, -215], [250, -130]], [[-30, -180], [-40, 20]], [[-35, -150], [70, -100], [100, -180]], [[-35, -150], [40, -50], [170, -155]], [[-40, 20], [-150, 130], [-70, 290]], [[-40, 20], [90, 110], [200, 260]]], vives: [[250, -130]] },
  charrette: { lignes: [[[-250, -60], [170, -60], [140, 60], [-215, 60], [-250, -60]], [[170, -10], [320, 70]], [[-250, -60], [-270, -150]], [[170, -60], [190, -150]], ronde(-110, 130, 90, 8), [[-200, 130], [-20, 130]], [[-110, 40], [-110, 220]], [[30, 90], [60, 150], [120, 190]], [[90, 60], [100, 130], [60, 150]], [[180, 230], [260, 200], [300, 240]]], vives: [[100, 130]] },
  chevre: { lignes: [[[-200, -150], [-290, -60], [-240, -30], [-160, -70], [-60, -50], [130, -60], [200, 10], [190, 250]], [[-240, -30], [-250, 40]], [[-200, -150], [-130, -280], [0, -260]], [[-170, -130], [-90, -210], [20, -180]], [[-200, -150], [-60, -50]], [[-160, -70], [-130, 80], [-150, 250]], [[-130, 80], [110, 70], [200, 10]], [[-130, 80], [-80, 240]], [[110, 70], [120, 250]], [[200, 10], [250, -50]]], vives: [[-215, -95]] },
  chaudron: { lignes: [[[-200, -50], [200, -50]], [[-200, -50], [-225, 70], [-140, 190], [140, 190], [225, 70], [200, -50]], [[-140, 190], [-170, 280]], [[140, 190], [170, 280]], [[-200, -50], [-130, -200], [0, -250], [130, -200], [200, -50]], [[-60, -80], [-30, -130], [-70, -180]], [[50, -80], [80, -130], [40, -180]]], vives: [[0, 70]] },
  coq: { lignes: [ronde(-110, -60, 165, 10), ronde(130, 90, 165, 10), [[-180, -60], [-110, -130], [-40, -60], [-110, 10], [-180, -60]], [[60, 90], [130, 20], [200, 90], [130, 160], [60, 90]]], vives: [[-110, -60], [130, 90]] },
  scie: { lignes: [[[-290, 170], [-230, 230], [-90, 110], [-140, 50], [-290, 170]], [[-170, 10], [-50, 150]], [[-115, 80], [60, -190], [290, -250], [180, -90], [-60, 125]], [[180, -90], [150, -30], [130, -50], [100, 10], [80, -10], [50, 50], [30, 30], [0, 80]]], vives: [[290, -250]] },
} as const satisfies Readonly<Record<string, { lignes: readonly Ligne[]; vives: readonly P[] }>>;
const signe = (nom: keyof typeof LIGNES): string => constellation(`signe-${nom}`, LIGNES[nom].lignes, LIGNES[nom].vives);

/** Le ciel où Vobist se tient : aucune étoile, une nuit plus noire que la nuit, cernée de ce qu'elle a mangé. */
function vide(): string {
  const r = seedStream(857);
  return `${halo('signe-vide-trou', X, Y, 420, 'gravure-encre', 1)}${halo('signe-vide-fond', X, Y, 300, 'gravure-encre', 1)}${plein(rond(X, Y, 190), 'gravure-encre')}${halo('signe-vide-oeil', X, Y + 10, 130, 'gravure-mauve', .35)}${
    Array.from({ length: 64 }, (_, k) => { const a = k / 64 * TAU + r() * .1, q = 236 + r() * 110; return etoile(X + Math.cos(a) * q, Y + Math.sin(a) * q * .9, 5 + r() * 9, 'gravure-mauve-clair', .2 + r() * .5); }).join('')}`;
}

/** L'amas du Crépuscule, rouge et bleu, sur un horizon qui brûle encore. */
function crepuscule(): string {
  const r = seedStream(863);
  return `${halo('signe-crepuscule-feu', X, 720, 1100, 'gravure-sang', .6, 190)}${halo('signe-crepuscule-or', X, 740, 700, 'gravure-flamme', .55, 90)}${halo('signe-crepuscule-bleu', X - 90, Y - 40, 300, 'gravure-mer-claire', .5)}${halo('signe-crepuscule-rouge', X + 100, Y + 30, 300, 'gravure-flamme', .45)}${
    Array.from({ length: 44 }, (_, k) => { const a = r() * TAU, q = Math.sqrt(r()) * 270, x = X + Math.cos(a) * q * 1.15, y = Y + Math.sin(a) * q * .8, t = 11 + r() * (k < 7 ? 44 : 20), c = k % 2 ? 'gravure-flamme' : 'gravure-mer-claire'; return plein(rond(x, y, t * .7), c, .25) + etoile(x, y, t, c) + plein(rond(x, y, t * .2), 'gravure-os'); }).join('')}`;
}

/** L'Étoile du Sorcier, seule, qui éclaire la vallée. */
function astreDuSorcier(): string {
  const pointe = (a: number, l: number, e: number, c: string) => plein(trace([[X + Math.cos(a) * l, Y + Math.sin(a) * l], [X + Math.cos(a + Math.PI / 2) * e, Y + Math.sin(a + Math.PI / 2) * e], [X + Math.cos(a - Math.PI / 2) * e, Y + Math.sin(a - Math.PI / 2) * e]]), c);
  return `${halo('signe-sorcier-large', X, Y, 640, 'gravure-mer-claire', .6)}${halo('signe-sorcier-pres', X, Y, 300, 'gravure-os', .9)}${Array.from({ length: 16 }, (_, k) => pointe(k / 16 * TAU, k % 4 ? (k % 2 ? 150 : 210) : 310, k % 4 ? 16 : 30, k % 4 ? 'gravure-mer-claire' : 'gravure-os')).join('')}${
    cerne(rond(X, Y, 46), 'gravure-or-clair', 4)}${plein(rond(X, Y, 30), 'gravure-os')}${halo('signe-sorcier-sol', X, 800, 560, 'gravure-mer-claire', .4, 90)}`;
}

export const couches: FamilleDeCouches = [
  {
    id: 'signe-nuit',
    label: 'La nuit d’une naissance',
    svg: nuit(),
  },
  {
    id: 'signe-anachorete',
    label: 'L’Anachorète, un visage sévère',
    svg: signe('anachorete'),
  },
  {
    id: 'signe-croix',
    label: 'La Grande Croix',
    svg: signe('croix'),
  },
  {
    id: 'signe-archer',
    label: 'Un archer bandant son arc',
    svg: signe('archer'),
  },
  {
    id: 'signe-buffle',
    label: 'Le Buffle',
    svg: signe('buffle'),
  },
  {
    id: 'signe-dragon',
    label: 'Un dragon cabré',
    svg: signe('dragon'),
  },
  {
    id: 'signe-fourreau',
    label: 'Un nain et son fourreau',
    svg: signe('fourreau'),
  },
  {
    id: 'signe-chouette',
    label: 'Une chouette',
    svg: signe('chouette'),
  },
  {
    id: 'signe-fou',
    label: 'Un visage souriant',
    svg: signe('fou'),
  },
  {
    id: 'signe-boeufs',
    label: 'Deux bœufs',
    svg: signe('boeufs'),
  },
  {
    id: 'signe-danseur',
    label: 'Un danseur tourbillonnant',
    svg: signe('danseur'),
  },
  {
    id: 'signe-tambour',
    label: 'Un tambour',
    svg: signe('tambour'),
  },
  {
    id: 'signe-flutiste',
    label: 'Un flûtiste',
    svg: signe('flutiste'),
  },
  {
    id: 'signe-charrette',
    label: 'Une charrette à la roue cassée',
    svg: signe('charrette'),
  },
  {
    id: 'signe-chevre',
    label: 'Une chèvre',
    svg: signe('chevre'),
  },
  {
    id: 'signe-chaudron',
    label: 'Un chaudron',
    svg: signe('chaudron'),
  },
  {
    id: 'signe-coq',
    label: 'Deux pièces',
    svg: signe('coq'),
  },
  {
    id: 'signe-scie',
    label: 'Un couteau',
    svg: signe('scie'),
  },
  {
    id: 'signe-crepuscule',
    label: 'L’amas du Crépuscule',
    svg: crepuscule(),
  },
  {
    id: 'signe-vide',
    label: 'Un ciel sans étoiles',
    svg: vide(),
  },
  {
    id: 'signe-sorcier',
    label: 'L’Étoile du Sorcier',
    svg: astreDuSorcier(),
  },
];
