/**
 * LES POSTURES : ce que fait tout le corps, de profil, quand il se bat, encaisse, s'agenouille ou tombe, et comment il passe
 * de l'une à l'autre. Les pieds restent où ils sont posés, les hanches partent les premières, l'arme arrive la dernière.
 * MyEdO/game#7981
 */
import { adoucie, borne, fenetre } from '../peinture';
import { surLArme, type Place } from './acteur';
import { hautDuVisage, type Corps } from './corps';
import {
  angleDegage,
  angleSurLEpaule,
  appuisDe,
  bassinPose,
  epauleDeProfil, epauleLevee,
  hauteurDuCorps,
  longueurDuBras,
  piedDebout,
  portee,
  talonLeve,
  trapu,
  type Allure,
  type Doigts,
  type Main,
  type Mimique,
} from './pose';
import type { Point } from './trace';

/** Un pied : son avancée depuis sa place debout et ce dont il se lève, en hauteurs de hanche ; sa semelle, talon levé, en degrés. */
type Pied = readonly [x: number, leve?: number, angle?: number];
/** Une main : sa direction depuis l'épaule, en degrés, 0 vers le haut, 90 devant, 180 le long du corps, négatif derrière la
 *  tête ; son éloignement, en longueurs de bras ; l'angle de ce qu'elle tient, en degrés depuis la verticale du corps ; de combien elle le tient plus bas (`Main.plusBas`). */
type Prise = readonly [direction: number, loin: number, angle?: number, plusBas?: number];
/** Une posture. Les angles sont en degrés, positifs vers l'avant ; ce qui manque est celui de `debout`. */
export interface Posture {
  /** Le pied du fond, du côté de l'arme, et celui du premier plan. */
  fond: Pied; pres: Pied;
  /** Ce dont le bassin avance et descend, en hauteurs de hanche. */
  bassin: Point;
  penche: number; hoche: number;
  /** L'épaule de l'arme, en arrière à -1, en avant à 1. */
  torse: number;
  arme: Prise; libre: Prise;
  /** De combien, de 0 à 1, sa main libre quitte ce qu'il tient à deux mains. */
  quitte: number;
  /** Vrai de qui vise : le bras de son arme passe devant sa barbe. */
  barre: number;
  /** À quelle distance de sa poignée sa main libre se pose sur le fût de ce qu'il tient, en unités, et de combien, de 0 à 1. */
  surLeFut: readonly [loin: number, part: number];
  /** Le tour sur lui-même où il en est quand il y arrive : une roulade part de 0 et finit à 1. */
  tour: number;
  /** Vraie de celle qu'a prise `saisir` : ses mains sont déjà à leur place. */
  saisie?: true;
}
const DEBOUT: Posture = { tour: 0, quitte: 0, barre: 0, surLeFut: [0, 0], fond: [0], pres: [0], bassin: [0, 0], penche: 0, hoche: 0, torse: 0, arme: [150, 0.85, 20], libre: [172, 0.95] };
export const POSTURES = {
  debout: {},
  /** En garde, les genoux souples, prêt à partir d'un côté ou de l'autre. */
  garde: { fond: [0.36], pres: [-0.4, 0, 14], bassin: [0, 0.08], penche: 9, hoche: -3, torse: 0.3, arme: [122, 0.7, 28], libre: [206, 0.8] },
  /** Le poids sur la jambe arrière, l'arme derrière la tête. */
  elan: { fond: [0.22, 0.04, -10], pres: [-0.44], bassin: [-0.24, 0.06], penche: -18, hoche: 12, torse: -1.6, arme: [-66, 0.9, -104], libre: [82, 0.92] },
  /** Le même, dressé, l'arme au-dessus de la tête. */
  elanHaut: { fond: [0.2, 0.08, -10], pres: [-0.42], bassin: [-0.24, 0.02], penche: -18, hoche: 12, torse: -1.4, arme: [-18, 1.16, -46], libre: [30, 1.02] },
  /** Le coup porté, dans une fente : la jambe avant plie, le talon arrière décolle. */
  fente: { fond: [0.84], pres: [-0.42, 0, 44], bassin: [0.42, 0.3], penche: 26, hoche: -14, torse: 1.4, arme: [74, 1, 70], libre: [236, 0.94] },
  /** Le coup abattu de haut en bas, tout le corps dessus. */
  abat: { fond: [0.86], pres: [-0.42, 0, 48], bassin: [0.44, 0.36], penche: 42, hoche: -18, torse: 1.4, arme: [70, 1, 66], libre: [240, 0.9] },
  /** Là où l'élan du coup l'emmène. */
  suite: { fond: [0.84], pres: [-0.42, 0, 46], bassin: [0.42, 0.28], penche: 30, hoche: -14, torse: 1.7, arme: [106, 0.98, 80], libre: [238, 0.94] },
  /** L'arme levée en travers d'un coup qui vient d'en haut. */
  pare: { fond: [0.34], pres: [-0.46, 0, 10], bassin: [-0.14, 0.16], penche: -6, hoche: 6, torse: 0.6, arme: [70, 0.96, -10], libre: [132, 0.62] },
  /** Le coup reçu : la tête et les bras partent après le corps. */
  recule: { fond: [0.36, 0.05, -20], pres: [-0.66], bassin: [-0.28, 0.13], penche: -28, hoche: 24, torse: -0.6, arme: [120, 0.92, 96], libre: [84, 0.96] },
  /** Pris de peur : le poids en arrière, la tête dans les épaules, l'arme serrée contre lui et l'autre main levée entre lui et l'autre. */
  effraye: { fond: [0.06], pres: [-0.5], bassin: [-0.34, 0.12], penche: -15, hoche: 6, torse: 0.5, arme: [150, 0.7, 118], libre: [66, 0.76] },
  /** Brisé : tombé à genoux, assis sur ses talons, voûté, la tête basse, les bras qui pendent et l'arme qui traîne. */
  prostre: { fond: [-0.64, 0, 90], pres: [-0.76, 0, 90], bassin: [-0.26, 0.5], penche: 40, hoche: 22, torse: 0.4, arme: [150, 0.7, 112], libre: [70, 0.62] },
  /** Plié sur un coup au ventre. */
  plie: { fond: [0.26], pres: [-0.42, 0, 8], bassin: [-0.2, 0.2], penche: 34, hoche: 22, torse: 0, arme: [150, 0.8, 80], libre: [128, 0.5] },
  /** Baissé sous une lame. */
  baisse: { fond: [0.42], pres: [-0.52, 0, 30], bassin: [-0.06, 0.46], penche: 42, hoche: -20, torse: 0, arme: [150, 0.8, 60], libre: [120, 0.6] },
  /** L'arme basse derrière lui, prête à remonter ; remontée, au bout du coup. */
  basse: { fond: [0.32], pres: [-0.46, 0, 24], bassin: [-0.14, 0.34], penche: 30, hoche: -14, torse: -1.2, arme: [226, 0.98, 226], libre: [100, 0.7] },
  remonte: { fond: [0.44], pres: [-0.52, 0, 34], bassin: [0.12, -0.04], penche: 0, hoche: 2, torse: 0.6, arme: [84, 1.3, 40], libre: [222, 0.95], barre: 1 },
  /** Campé, l'arme dressée vers le ciel à bout de bras, l'autre poing serré devant lui. */
  brandit: { fond: [0.3], pres: [-0.34], penche: -2, hoche: 8, torse: -1, arme: [-22, 1.26, 2], libre: [134, 0.7] },
  /** Le coup porté à qui se tient derrière lui, plus loin que lui de qui regarde ; à qui se tient devant. */
  versLeFond: { fond: [0.44], pres: [-0.36, 0, 26], bassin: [0.12, 0.16], penche: 20, hoche: -8, torse: 1, arme: [38, 0.9, -8], libre: [40, 0.9] },
  versNous: { fond: [0.44], pres: [-0.44, 0, 20], bassin: [0.02, 0.3], penche: 26, hoche: -16, torse: 0.8, arme: [150, 0.9, 176], libre: [160, 0.8] },
  /** Sa garde ouverte par un coup, le buste offert. */
  ouvert: { fond: [0.3, 0.04, -14], pres: [-0.55], bassin: [-0.26, 0.1], penche: -24, hoche: 14, torse: -0.9, arme: [-24, 0.98, -44], libre: [70, 0.95] },
  /** Le genou qui monte, puis le pied qui frappe à la hauteur du ventre. */
  genouHaut: { fond: [0.36, 0.56, 14], pres: [-0.1], bassin: [-0.1, 0.05], penche: -10, hoche: 4, torse: -0.4, arme: [212, 0.8, 226], libre: [104, 0.62] },
  coupDePied: { fond: [1.2, 0.48, -62], pres: [-0.1], bassin: [-0.06, 0.05], penche: -30, hoche: 18, torse: -0.8, arme: [222, 0.96, 236], libre: [74, 0.62] },
  /** Campé, la tête tendue en avant, l'arme basse et l'autre poing serré devant lui : il rugit. */
  rugit: { fond: [0.46], pres: [-0.44, 0, 22], bassin: [0.12, 0.2], penche: 4, hoche: -20, torse: -0.6, arme: [230, 0.98, 242], libre: [128, 0.86] },
  /** Ramassé sur ses jambes pour sauter, puis en l'air, l'arme au-dessus de lui. */
  ramasse: { fond: [0.3], pres: [-0.36, 0, 34], bassin: [-0.06, 0.38], penche: 42, hoche: -24, torse: -0.8, arme: [226, 0.94, 232], libre: [226, 0.9] },
  bond: { fond: [0.62, 0.62, 24], pres: [-0.42, 0.44, 74], bassin: [0.06, -0.46], penche: -16, hoche: 4, torse: -1.2, arme: [-46, 1, -112], libre: [100, 0.78] },
  /** L'épaule en avant, de tout son poids. */
  epaulee: { fond: [0.5], pres: [-0.7, 0, 54], bassin: [0.38, 0.2], penche: 40, hoche: -22, torse: 2.2, arme: [216, 0.92, 232], libre: [130, 0.5] },
  /** Enlevé du sol par un choc, en arrière. */
  projete: { fond: [0.55, 0.32, -40], pres: [0.16, 0.44, -24], bassin: [-0.25, -0.1], penche: -44, hoche: 24, torse: -0.8, arme: [86, 1.1, 84], libre: [52, 1.1] },
  /** Ramassé, la tête rentrée, pour rouler. */
  boule: { fond: [0.16], pres: [-0.02], bassin: [-0.1, 0.46], penche: 88, hoche: 88, torse: 0, arme: [150, 0.62, 175], libre: [128, 0.55] },
  /** À l'arc, `arme` est la main de l'arc et `libre` celle de la corde : la flèche prise au carquois, posée sur la corde, tirée jusqu'à la joue, partie. */
  puise: { fond: [0.36], pres: [-0.4, 0, 14], bassin: [0, 0.05], penche: 3, hoche: -2, torse: 0.2, arme: [126, 0.84, 16], libre: [193, 0.52, 200] },
  degaine: { fond: [0.36], pres: [-0.4, 0, 14], bassin: [0, 0.05], penche: 1, hoche: 2, torse: -0.2, arme: [120, 0.86, 12], libre: [112, 0.42, 214] },
  encoche: { fond: [0.36], pres: [-0.4, 0, 14], bassin: [0, 0.06], penche: 6, hoche: -4, torse: 0, arme: [108, 0.92, 8], libre: [106, 0.62, 98] },
  bande: { fond: [0.38], pres: [-0.42], bassin: [-0.05, 0.08], penche: -8, hoche: 6, torse: -1.2, arme: [87, 1, 2], libre: [26, 0.36] },
  lache: { fond: [0.38], pres: [-0.42], bassin: [-0.04, 0.08], penche: -10, hoche: 8, torse: -1.7, arme: [86, 1, 10], libre: [-16, 0.4] },
  /** L'arme épaulée, puis son recul. */
  epaule: { fond: [0.46], pres: [-0.5, 0, 16], bassin: [0.06, 0.12], penche: 8, hoche: 10, torse: -0.6, arme: [90, 0.74, 82], libre: [92, 0.9], barre: 1 },
  recul: { fond: [0.46], pres: [-0.5, 0, 8], bassin: [-0.12, 0.14], penche: -6, hoche: 6, torse: -0.9, arme: [88, 0.68, 78], libre: [89, 0.9], barre: 1 },
  /** L'arme baissée, sa main libre prend un carreau à sa ceinture. */
  recharge: { fond: [0.36], pres: [-0.4, 0, 14], bassin: [0, 0.1], penche: 12, hoche: 14, torse: -0.2, arme: [138, 0.62, 58], libre: [178, 0.66], quitte: 1 },
  /** L'arme de poing tendue vers sa cible, puis son recul. */
  vise: { fond: [0.46], pres: [-0.5, 0, 16], bassin: [0.04, 0.1], penche: 2, hoche: 2, torse: 1.2, arme: [87, 1, 87], libre: [156, 0.6], barre: 1 },
  releve: { fond: [0.46], pres: [-0.5, 0, 14], bassin: [-0.14, 0.12], penche: -13, hoche: 4, torse: 0.6, arme: [58, 0.92, 30], libre: [160, 0.62], barre: 1 },
  /** Le sort qu'il rassemble, l'arme basse et la main levée ; qu'il projette, la main tendue. */
  canalise: { fond: [0.4], pres: [-0.44], bassin: [-0.12, 0.08], penche: -12, hoche: 16, torse: 0.8, arme: [214, 0.8, 252], libre: [92, 0.62] },
  projette: { fond: [0.76], pres: [-0.5, 0, 42], bassin: [0.36, 0.26], penche: 20, hoche: -14, torse: -1.6, arme: [226, 0.96, 240], libre: [80, 1] },
  /** Un genou à terre. */
  genou: { fond: [0.42], pres: [-0.6, 0, 90], bassin: [-0.04, 0.47], penche: 6, hoche: 4, torse: 0, arme: [112, 0.7, 20], libre: [134, 0.8] },
  /** Les genoux lâchent : le premier temps d'une chute. */
  cede: { fond: [0.42, 0.06, -24], pres: [-0.08, 0, 6], bassin: [-0.44, 0.44], penche: -34, hoche: 24, torse: -0.4, arme: [84, 1, 50], libre: [58, 1] },
  /** Sur ses deux genoux. */
  aGenoux: { fond: [-0.52, 0, 90], pres: [-0.64, 0, 90], bassin: [0, 0.5], penche: 8, hoche: 24, torse: 0, arme: [168, 0.92, 100], libre: [176, 0.95] },
  /** Couché sur le dos, une jambe repliée. */
  surLeDos: { fond: [0.76, 0, -40], pres: [0.42], bassin: [-0.2, 0.83], penche: -85, hoche: 9, torse: 0, arme: [184, 0.98, 176], libre: [196, 0.94] },
  /** Assis par terre, la main libre derrière lui ; puis ramassé sur ses pieds, qui pousse du sol. */
  assis: { fond: [0.5], pres: [0.62], bassin: [-0.24, 0.77], penche: -8, hoche: 14, torse: -0.6, arme: [112, 0.8, 46], libre: [242, 1] },
  accroupi: { fond: [0.4], pres: [-0.36, 0, 62], bassin: [-0.02, 0.38], penche: 38, hoche: -8, torse: 0, arme: [118, 0.8, 52], libre: [146, 0.7] },
  /** Couché face contre terre. */
  surLeVentre: { fond: [-1.06, 0, 80], pres: [-1, 0, 80], bassin: [0, 0.84], penche: 86, hoche: -18, torse: 0, arme: [20, 0.9, 10], libre: [16, 0.97] },
} as const satisfies Record<string, Partial<Posture>>;
export type NomDePosture = keyof typeof POSTURES;
/** Où va la main de l'arme quand l'autre tient la hampe avec elle : jamais en travers du visage. */
const A_DEUX_MAINS: Partial<Record<NomDePosture, Prise>> = { garde: [128, 0.66, 32], elan: [-72, 0.6, -34], elanHaut: [-36, 1.1, -84], pare: [34, 1, 62], genou: [118, 0.7, 24] };

/** Ce que font les doigts de sa main libre : le poing serré quand il se bat, ouverts quand il jette un sort. */
const DOIGTS: Partial<Record<NomDePosture, Doigts>> = { ...Object.fromEntries((['garde', 'elan', 'elanHaut', 'fente', 'abat', 'suite', 'brandit', 'pare', 'recule', 'plie', 'basse', 'remonte', 'genouHaut', 'coupDePied', 'rugit', 'ramasse', 'bond', 'epaulee', 'vise', 'releve'] as const).map((nom) => [nom, 'serres'])), effraye: 'ouverts', prostre: 'laches', canalise: 'ouverts', projette: 'ouverts' };

/** Ce que dit son visage à une posture : l'effort, la douleur, la peur, l'accablement. */
const EFFORT: Mimique = { colere: 0.8 }, DOULEUR: Mimique = { colere: 0.5, clos: 0.75, ouvre: 0.45 };
const VISAGES: Partial<Record<NomDePosture, Mimique>> = {
  fente: EFFORT, abat: EFFORT, remonte: EFFORT, epaulee: EFFORT, coupDePied: EFFORT, plie: DOULEUR, projete: DOULEUR, surLeDos: DOULEUR, cede: DOULEUR,
  effraye: { colere: -1, clos: -0.7, ouvre: 0.4 }, prostre: { colere: -1, clos: 0.8 },
};
/** Le visage à la part `u` du passage de la posture `de` à la posture `a` ; rien quand ni l'une ni l'autre ne l'émeut. */
function visageEntre(de: NomDePosture, a: NomDePosture, u: number): Mimique | undefined {
  const [v, w] = [VISAGES[de], VISAGES[a]];
  if (!v && !w) return undefined;
  const au = (cle: 'colere' | 'clos' | 'ouvre') => { const [p, q] = [v?.[cle] ?? 0, w?.[cle] ?? 0]; return p + (q - p) * borne(2 * u); };
  return { colere: au('colere'), clos: au('clos'), ouvre: au('ouvre') };
}

/** Où va la main de la corde quand elle ne tire pas : le long du corps. */
const A_L_ARC: Partial<Record<NomDePosture, Prise>> = { garde: [168, 0.9] };

/** Où va la main du bouclier : devant lui, et entre lui et le coup quand il pare. */
const AU_BOUCLIER: Partial<Record<NomDePosture, Prise>> = { garde: [104, 0.66], pare: [74, 0.86], recule: [84, 0.7], plie: [104, 0.6], elan: [100, 0.7], elanHaut: [96, 0.7], fente: [120, 0.6], abat: [130, 0.6], genou: [84, 0.7] };

/** Comment on arrive à une posture : posément ; d'un coup sec, de plus en plus vite jusqu'au choc ; projeté, vite puis de
 *  moins en moins ; en tombant ; en l'air, sans que rien le freine. */
export type Rythme = 'doux' | 'sec' | 'jete' | 'tombe' | 'vole';
const RYTHMES: Record<Rythme, (u: number) => number> = { doux: adoucie, sec: (u) => u ** 2.4, jete: (u) => 1 - (1 - u) ** 3, tombe: (u) => u ** 1.8, vole: (u) => u };
/** Un temps du jeu d'un corps : son instant, où il se tient dans la scène, sa posture, comment il y arrive, et ses retouches. */
export type Temps = readonly [ms: number, x: number, posture: NomDePosture, rythme?: Rythme, retouches?: Partial<Posture>];

const ORDRE = ['fond', 'pres', 'bassin', 'penche', 'hoche', 'torse', 'arme', 'libre', 'quitte', 'surLeFut'] as const;
/** La part du temps d'un passage que chacun attend avant de partir, et celle où il est arrivé : des hanches au poignet. */
const RELAIS: Record<(typeof ORDRE)[number], readonly [part: number, arrive: number]> = { fond: [0, 0.8], pres: [0, 0.85], bassin: [0, 0.82], penche: [0.06, 0.92], torse: [0.08, 0.94], libre: [0.05, 1], quitte: [0, 0.7], surLeFut: [0.05, 1], hoche: [0.16, 1], arme: [0.14, 1] };
const enNombres = (v: number | readonly (number | undefined)[]): number[] => (typeof v === 'number' ? [v] : [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0]);
const RAD = Math.PI / 180;

/** La posture d'un `corps` pris au vol à l'`allure`, de profil : ce qu'il joue ensuite part de là sans saut. */
export function saisir(corps: Corps, allure: Allure): Partial<Posture> {
  const H = -corps.hanche, appuis = appuisDe(corps, allure), prise = (i: 0 | 1): Prise => {
    const [ex, ey] = epauleDeProfil(corps, i), { ou: [x, y], angle = 0, plusBas = 0 } = allure.mains![i];
    const direction = Math.atan2(x - ex, ey - y) / RAD;
    return [direction < -90 ? direction + 360 : direction, Math.hypot(x - ex, y - ey) / longueurDuBras(corps.bras![i]), angle / RAD, plusBas];
  };
  const arc = allure.mains?.[0].tient === 'arme' && corps.arme?.corde;
  const pied = (i: 0 | 1): Pied => (appuis ? [(appuis[i].x - piedDebout(corps, i)) / H / ecartDesPieds(corps), (appuis[i].leve ?? 0) / H, (appuis[i].angle ?? 0) / RAD] : [0]);
  return { saisie: true, fond: pied(corps.deCote ? 1 : 0), pres: pied(corps.deCote ? 0 : 1), bassin: [0, (bassinPose(corps, allure)[1] - hauteurDuCorps(corps, allure)) / H], penche: (allure.penche ?? 0) / RAD, hoche: (allure.hoche ?? 0) / RAD, ...(allure.mains ? { libre: prise(arc ? 1 : 0), arme: prise(arc ? 0 : 1) } : {}) };
}
/** Un corps large écarte moins les pieds. */
const ecartDesPieds = (corps: Corps): number => (trapu(corps) ? 0.78 : 1);

/** Une arme tenue au bout de son manche pose sur l'épaule ; une main tendue devant un visage de trois quarts passe dessous, ou au-dessus quand elle en est tout près, et ce qu'elle
 *  dresse passe devant lui sans le barrer : on lit toujours le visage. */
function aSaPlace(corps: Corps, [direction, loin, angle = 0, plusBas = 0]: Prise): Prise {
  if (plusBas > 0) { const [ex, ey] = epauleDeProfil(corps, 1), l = longueurDuBras(corps.bras![1]) * loin; return [direction, loin, angleSurLEpaule(corps, [ex + Math.sin(direction * RAD) * l, ey - Math.cos(direction * RAD) * l]) / RAD, plusBas]; }
  const de = corps.deCote, { yeux = [], bouche } = de?.visage ?? {};
  if (!de || !bouche || loin < 0.6) return [direction, loin, angle];
  const [ex, ey] = de.epaules[1], vers = (x: number, y: number) => Math.atan2(x - ex, ey - y) / RAD;
  const haut = Math.min(...hautDuVisage(yeux, bouche).map(([x, y]) => vers(x, y))) - 12, bas = vers(bouche[0] + bouche[2], bouche[1] + bouche[3]) + 14;
  const d = direction <= haut || direction >= bas ? direction : direction < haut + (bas - haut) * 0.3 ? haut : bas;
  if (d < bas || d > 180) return [d, loin, angle];
  const l = longueurDuBras(corps.bras![1]) * loin;
  return [d, loin, angleDegage(corps, [ex + Math.sin(d * RAD) * l, ey - Math.cos(d * RAD) * l], angle * RAD) / RAD];
}

/** Ce qui dure du choc du dernier temps où `jeu` s'est arrêté net avant `ms` : son poids, de 0 à 1, puis ce qu'il en balance, de -1 à 1. */
function secousse(jeu: readonly Temps[], ms: number): readonly [poids: number, ressort: number] {
  const secs = jeu.filter(([de, , , r, retouches]) => de <= ms && r && r !== 'doux' && !retouches?.saisie), [t, , , rythme] = secs[secs.length - 1] ?? [-Infinity], force = rythme === 'sec' ? 1 : rythme === 'vole' || rythme === 'tombe' ? 0.8 : 0.45, age = ms - t;
  return age > 700 ? [0, 0] : [force * Math.sin(Math.PI * borne(age / 190)) , force * Math.exp(-age / 150) * Math.sin(age / 42)];
}

export interface Joue { x: number; allure: Allure }
/** Ce que joue `corps` à `ms` en passant par chaque temps de `jeu` : sa place et son allure. `objet` : ce que tient sa main
 *  droite, ou l'autre s'il est un arc ; `corde` : ce que tient alors la droite ; `enLibre` : ce que tient sa main libre quand elle quitte une arme à deux mains ; `parti`, `lache` : le carreau de son arbalète est parti, sa corde n'est plus bandée ; `aDeux`, de 0 à 1 : l'autre la rejoint sur la hampe, `ecart` longueurs de bras plus bas ; `demiTour` : l'instant où il se retourne ;
 *  `plusBas` : de combien il le tient plus bas que sa prise, ou plus haut ; `traineDe` : sa cape traîne derrière lui. Entre deux temps qui se tiennent, il respire et se balance. */
export function jouer(corps: Corps, ms: number, jeu: readonly Temps[], { echelle, versLaGauche = false, objet, corde, enLibre, parti, lache, aDeux: aDeuxMains = 0, ecart: ecartDesMains = corps.arme?.crosse ? ECART_SUR_LA_CROSSE : ECART_DES_MAINS, graine = 0, visage: impose, demiTour = Infinity, plusBas = 0, traineDe = true }: { echelle: number; versLaGauche?: boolean; objet?: Main['tient']; corde?: Main['tient']; enLibre?: Main['tient']; parti?: boolean; lache?: number; aDeux?: number; ecart?: number; graine?: number; visage?: Mimique; demiTour?: number; plusBas?: number; traineDe?: boolean }): Joue {
  const arc = objet === 'arme' && !!corps.arme?.corde;
  const suivant = jeu.findIndex(([t]) => t > ms), b = jeu[suivant < 0 ? jeu.length - 1 : suivant], a = suivant < 0 ? b : jeu[Math.max(0, suivant - 1)];
  const u = a === b ? 1 : fenetre(ms, a[0], b[0]), loi = RYTHMES[b[3] ?? 'doux'], aGauche = versLaGauche !== ms >= demiTour, sens = aGauche ? -1 : 1, H = -corps.hanche, visage = impose ?? visageEntre(a[2], b[2], u), ecart = ecartDesPieds(corps), aLEcu = !!corps.deCote?.pieces.some(({ nom }) => nom === 'bouclier');
  const [A, B] = [a, b].map(([, , nom, , retouches]): Posture => {
    const p: Posture = { ...DEBOUT, ...POSTURES[nom] }, deux = enNombres(A_DEUX_MAINS[nom] ?? p.arme);
    const q = { ...p, arme: enNombres(p.arme).map((v, i) => v + (deux[i] - v) * aDeuxMains) as unknown as Prise, ...(aLEcu ? { libre: AU_BOUCLIER[nom] ?? p.libre } : arc ? { libre: A_L_ARC[nom] ?? p.libre } : {}), ...retouches };
    if (!objet && !q.saisie) return { ...q, arme: retouches?.arme ?? q.libre };
    return arc || q.saisie || q.barre ? q : { ...q, arme: aSaPlace(corps, q.arme) };
  });
  /** Qui revient posément d'une fente ramène son poids d'abord : son pied ne se lève qu'ensuite. */
  const revient = loi === adoucie && Math.max(Math.abs(B.fond[0] - A.fond[0]), Math.abs(B.pres[0] - A.pres[0])) > 0.2;
  /** Une arme qui passe devant le visage, levée ou abattue, y passe d'un coup. */
  const [versLArme, deLArme] = [enNombres(A.arme)[0], enNombres(B.arme)[0]], croise = objet === 'arme' && !arc && !A.barre && !B.barre && (versLArme - LE_VISAGE) * (deLArme - LE_VISAGE) < 0 && Math.max(versLArme, deLArme) < 180 ? (LE_VISAGE - versLArme) / (deLArme - versLArme) : 0;
  const vite = (k: number) => (!croise ? k : k < croise ? croise * (k / croise) ** 2 : 1 - (1 - croise) * ((1 - k) / (1 - croise)) ** 2);
  const a_ = (cle: (typeof ORDRE)[number]) => { const [part, arrive] = revient && (cle === 'bassin' || cle === 'penche') ? [0, 0.62] : RELAIS[cle]; return loi(borne((u - part) / (arrive - part))); };
  const entre = (cle: (typeof ORDRE)[number]) => { const [v, w, k] = [enNombres(A[cle]), enNombres(B[cle]), cle === 'arme' ? vite(borne(a_(cle))) : a_(cle)]; return v.map((q, i) => q + (w[i] - q) * k); };
  const aDeux = aDeuxMains * (1 - entre('quitte')[0]), x = a[1] + (b[1] - a[1]) * a_('bassin'), [avant, encoreAvant] = traineDe ? [1, 2].map((n) => jouer(corps, ms - n * RETARD, jeu, { echelle, versLaGauche, traineDe: false })) : [];
  /** De combien ce qui pend de lui traîne derrière son élan, de l'instant `la` à l'instant `ici`. */
  const tire = (ici: Joue, la: Joue) => Math.max(-1, Math.min(1, ((sens * (ici.x - la.x)) / echelle + ici.allure.bassin![0] - la.allure.bassin![0]) / (0.32 * H) + (ici.allure.penche! - la.allure.penche!) * 0.9));
  /** Ce dont un pied change de place dans la scène, vers son côté. */
  const change = (cle: 'fond' | 'pres') => (sens * (b[1] - a[1])) / (H * echelle) + (B[cle][0] - A[cle][0]) * ecart;
  /** Qui change posément de place ne quitte pas le sol : ses pieds partent l'un après l'autre, le premier du côté où il va. */
  const lUnApresLAutre = loi === adoucie && Math.min(Math.abs(change('fond')), Math.abs(change('pres'))) > 0.015, premier = (change('fond') + change('pres') > 0) === (change('pres') - change('fond') > 0.02) ? 'pres' : 'fond';
  /** Un pied va de sa place posée à la suivante, au sol de la scène, et se lève s'il change de place. */
  const pied = (cle: 'fond' | 'pres', i: 0 | 1) => {
    const k = lUnApresLAutre ? adoucie(borne((u - (cle === premier ? 0.2 : 0.58)) / 0.4)) : a_(cle), [v, w] = [A[cle], B[cle]].map(enNombres), [x0, x1] = [a[1] + sens * v[0] * ecart * H * echelle, b[1] + sens * w[0] * ecart * H * echelle], pas = Math.abs(x1 - x0) / (H * echelle);
    return { x: piedDebout(corps, i) + (sens * (x0 + (x1 - x0) * k - x)) / echelle, leve: H * (v[1] + (w[1] - v[1]) * k + Math.min(loi === adoucie ? 0.11 : 0.14, 0.6 * Math.max(0, pas - 0.01)) * Math.sin(Math.PI * k)), angle: Math.min(talonLeve(corps, i), RAD * (v[2] + (w[2] - v[2]) * (lUnApresLAutre && cle !== premier || revient && pas < 0.2 ? adoucie(borne(u / 0.3)) : k))) };
  };
  const [bx, by] = entre('bassin'), [droit] = entre('penche'), penche = droit + sanglots(a[2], b[2], ms), [hoche] = entre('hoche'), [torse] = entre('torse'), couche = Math.min(1, Math.abs(penche) / 80);
  /** Le choc d'un coup porté ou d'une chute : tout son poids s'écrase, rebondit et se pose. */
  const [choc, ressort] = secousse(jeu, ms), enfonce = (B.fond[1] || B.pres[1] ? 0 : 1 - couche) * H * (0.05 * choc + 0.025 * ressort);
  /** Son balancement : un corps qui se tient ne se fige pas. */
  const vie = (1 - couche) * Math.sin(ms / 330 + graine), lent = (1 - couche) * Math.sin(ms / 710 + graine * 2.3);
  const au = (i: 0 | 1, [dir, loin]: readonly number[]): Point => { const [ex, ey] = epauleDeProfil(corps, i, torse), l = longueurDuBras(corps.bras![i]) * loin, d = RAD * (dir + 1.6 * vie); return [ex + Math.sin(d) * l, ey - Math.cos(d) * l - epauleLevee(corps, d)]; };
  /** À l'arc, la main de la corde va droit d'un point à l'autre, sans passer devant le visage. */
  const main = (i: 0 | 1): Point => {
    if (!arc || !i) return au(i, entre(!!i === arc ? 'libre' : 'arme'));
    const [[x0, y0], [x1, y1]] = [au(1, enNombres(A.libre)), au(1, enNombres(B.libre))], k = a_('libre');
    return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
  };
  /** À la corde, sa main la prend où elle est : au milieu de ses deux bouts. */
  const lArc = (): [Main, Main] => {
    const [X, Y] = main(0), angle = RAD * (entre('arme')[2] + 2.4 * lent), t = angle - corps.arme!.angle, [px, py] = corps.arme!.poing, [[x1, y1], [x2, y2]] = corps.arme!.corde!, [cx, cy] = [(x1 + x2) / 2 - px, (y1 + y2) / 2 - py], [mx, my] = main(1);
    const sur = (nom: NomDePosture) => +(nom === 'encoche'), part = sur(a[2]) + (sur(b[2]) - sur(a[2])) * a_('libre'), [ex, ey] = au(1, POSTURES.encoche.libre);
    return [{ ou: [X, Y], tient: 'arme', angle }, { ou: [mx + part * (X + cx * Math.cos(t) - cy * Math.sin(t) - ex), my + part * (Y + cx * Math.sin(t) + cy * Math.cos(t) - ey)], ...(corde ? { tient: corde, ...(corde === 'corde' ? {} : { angle: RAD * entre('libre')[2] }) } : {}) }];
  };
  /** L'angle de son arme tenue en `ou`, son bout au-dessus du sol ; quand elle passe d'un côté à l'autre par le bas, on la voit alors en raccourci. */
  const horsDuSol = ([X, Y]: Point): { angle: number; court?: number } => {
    const angle = RAD * (entre('arme')[2] + 2.4 * lent + 14 * ressort);
    if (objet !== 'arme' || arc || !corps.arme) return { angle };
    /** Dans une roulade, il la serre contre lui et l'écarte un peu vers nous : elle tourne avec lui, en raccourci. */
    const roule = B.tour ? A.tour + (B.tour - A.tour) * u : 0, enTour = adoucie(borne((0.5 - Math.abs(0.5 - roule)) / 0.05));
    if (enTour) return { angle: RAD * entre('arme')[2], court: 1 - 0.45 * enTour };
    const p = RAD * penche, long = corps.arme.auDessus, haut = Math.max(1, -(by * H + enfonce + corps.hanche + X * Math.sin(p) + (Y - corps.hanche) * Math.cos(p)) - AU_DESSUS_DU_SOL[0] - AU_DESSUS_DU_SOL[1] * borne(1.3 - 3 * by)), max = Math.acos(-Math.min(1, haut / long));
    const retenu = (v: number) => { const n = Math.atan2(Math.sin(v + p), Math.cos(v + p)); return v + Math.max(-max, Math.min(max, n)) - n; };
    const [de, a] = [A, B].map((q) => retenu(RAD * (enNombres(q.arme)[2] + 2.4 * lent + 14 * ressort))), passe = de + (a - de) * a_('arme'), bas = -Math.cos(passe + p) * long;
    return { angle: passe, ...(bas > haut + 0.5 ? { court: Math.max(0.3, haut / bas) } : {}) };
  };
  const poing = main(1), { angle: penchee, court } = horsDuSol(poing), droite: Main = { ou: poing, angle: penchee, ...(court ? { court } : {}), plusBas: entre('arme')[3] + plusBas, ...(objet ? { tient: objet } : {}), ...(parti ? { parti, lache } : {}) }, k = ecartDesMains * longueurDuBras(corps.bras![1]), sousLeFut = corps.arme?.crosse ? SOUS_LE_FUT : 0;
  const [auFut, pose] = [A, B].map((p) => enNombres(p.surLeFut)).reduce(([d0, n0], [d1, n1]) => { const t = a_('surLeFut'); return [n0 === 0 ? d1 : n1 === 0 ? d0 : d0 + (d1 - d0) * t, n0 + (n1 - n0) * t]; }), [mx, my] = main(0), [gx, gy] = [mx + (droite.ou[0] + auFut * Math.sin(droite.angle!) - mx) * pose, my + (droite.ou[1] - auFut * Math.cos(droite.angle!) - my) * pose], gauche: Main = { ou: [gx + (droite.ou[0] - k * Math.sin(droite.angle!) - sousLeFut * Math.cos(droite.angle!) - gx) * aDeux, gy + (droite.ou[1] + k * Math.cos(droite.angle!) + sousLeFut * Math.sin(droite.angle!) - gy) * aDeux], ...(aDeux > 0.5 ? { tient: 'hampe', angle: droite.angle } as const : enLibre ? { tient: enLibre, angle: droite.angle } : objet === 'arme' && !arc && b[2] in DOIGTS ? { doigts: DOIGTS[b[2]] } : {}), ...(aDeuxMains > 0 && aDeux <= 0.5 ? { devant: true } : {}) };
  /** Au milieu d'un demi-tour, on le voit de face, et son arme passe devant lui d'une main dans l'autre, sous son visage ; ce qu'il tient la tête en bas y reste, ce qu'il lève reste levé, ce qu'il a à l'épaule y reste. */
  if (corps.deCote && Math.abs(ms - demiTour) < VOLTE) {
    const passe = (ms - demiTour) / VOLTE, [direction, , angle] = entre('arme'), basse = angle > 120, v = Math.abs(passe), haute = Math.abs(direction) < 60, L = longueurDuBras(corps.bras![1]), [, haut] = corps.bras![1].epaule;
    const auPoint: [Point, number] = basse ? [[-L * 0.3 * v, haut + L * 0.84], Math.sqrt(v) * (Math.PI - RAD * angle) - Math.PI] : haute ? [[-L * 0.3 * v, haut - L * 0.98], -RAD * angle * 0.6 * v] : angle < -20 ? [[corps.bras![1].epaule[0] + L * 0.1, haut + L * 0.5], 0.7] : [[-L * 0.3 * v, haut + L * 0.8], -0.32 * v];
    /** Une arme baissée se tourne aussi vers nous en passant devant lui : son bout reste au-dessus du sol. */
    const tenue: Main = { ou: auPoint[0], angle: auPoint[1], ...(basse ? { court: 0.72 + 0.28 * v } : {}), ...(objet ? { tient: objet } : {}) }, pend = portee(corps, 0, -0.1, 0.92), l_autre: Main = { ou: [pend[0] + (auPoint[0][0] - pend[0]) * (1 - v), pend[1] + (auPoint[0][1] - pend[1]) * (1 - v)] };
    return { x, allure: { vue: 'face', versLaGauche: versLaGauche !== passe < 0, bassin: [0, by * H], mains: [haute && aDeux > 0.5 ? { ou: [tenue.ou[0] - k * Math.sin(tenue.angle!), tenue.ou[1] + k * Math.cos(tenue.angle!)], tient: 'hampe', angle: tenue.angle! } : l_autre, tenue], ...(visage ? { visage } : {}) } };
  }
  return { x, allure: {
    ...(Math.abs(ms - demiTour) < VOLTE ? { vue: 'face', quart: Math.abs(ms - demiTour) / VOLTE * 0.8 } as const : { vue: 'profil' } as const), versLaGauche: aGauche, appuis: corps.deCote ? [pied('pres', 0), pied('fond', 1)] : [pied('fond', 0), pied('pres', 1)], ...(A.saisie || B.saisie ? { assise: A.saisie && B.saisie ? 0 : A.saisie ? u : 1 - u } : {}), bassin: [bx * H + 0.5 * lent, by * H + 0.45 * vie + enfonce], penche: RAD * (penche + 0.8 * lent + (1 - couche) * (5 * choc + 3 * ressort)), hoche: RAD * (hoche + 9 * ressort), torse,
    ...(avant && encoreAvant ? { traine: tire({ x, allure: { bassin: [bx * H, by * H], penche: RAD * penche } }, avant), ourlet: tire(avant, encoreAvant), souleve: borne((by * H - avant.allure.bassin![1]) / (0.3 * H)) } : {}),
    ...(B.tour ? { roule: 2 * Math.PI * (A.tour + (B.tour - A.tour) * u) } : {}), mains: arc ? lArc() : [gauche, droite], souffle: 0.5 + 0.5 * Math.sin(ms / 420 + graine), ...(visage ? { visage } : {}),
  } };
}
/** De combien son buste tremble de peur, ou se soulève quand il sanglote, en degrés. */
const sanglots = (de: NomDePosture, a: NomDePosture, ms: number): number => (de !== a ? 0 : a === 'effraye' ? 2.4 * Math.sin(ms / 34) : a === 'prostre' ? 6 * Math.max(0, Math.sin(ms / 210)) ** 2 : 0);
/** À quelle hauteur du sol reste le bout d'une arme, et de combien plus haut quand il se tient debout, le bout loin de ses bottes, en unités. */
const AU_DESSUS_DU_SOL = [2.4, 8] as const;
/** De combien une cape suit en retard, en millisecondes. */
const RETARD = 130;
/** Le temps d'un demi-tour, de part et d'autre de son milieu, où l'on voit le corps de face, en millisecondes. */
const VOLTE = 120;
/** De combien les deux mains s'écartent sur une hampe que l'on frappe, en longueurs de bras. */
const ECART_DES_MAINS = 0.42;
/** Et sur ce qui s'épaule : la main libre soutient le fût, devant l'autre. */
const ECART_SUR_LA_CROSSE = -0.4;
/** De combien la main qui soutient une arme épaulée passe sous son fût, en unités. */
const SOUS_LE_FUT = 3.6;

/** La direction d'une main, depuis l'épaule de l'arme, au milieu du visage, en degrés. */
const LE_VISAGE = 48;

/** Le temps que laisse derrière elle une arme lancée, en millisecondes, et la vitesse où on la voit, en unités par milliseconde. */
const SILLAGE = 90, VIVE = 0.22;
/** Le sillage de l'arme de `corps`, longue de `long`, dont `a` donne la place et l'allure à chaque instant : visible quand elle
 *  frappe devant lui, jamais quand il l'arme, qu'elle se balance ou qu'il se retourne ; pointu où il naît, large au fer. */
export function peindreLeSillage(ctx: CanvasRenderingContext2D, corps: Corps, ms: number, a: (ms: number) => { place: Place; allure: Allure }, long: number, couleur: string): void {
  if (a(ms).allure.roule || a(ms).allure.vue !== 'profil' || a(ms - SILLAGE).allure.vue !== 'profil') return;
  const { place: { echelle }, allure: { versLaGauche } } = a(ms), bout = (t: number) => { const { place, allure } = a(t); return surLArme(corps, place, allure, long); };
  const [avant, ici] = [bout(ms - SILLAGE), bout(ms)], elan = (ici[0] - avant[0]) * (versLaGauche ? -1 : 1), vitesse = Math.hypot(ici[0] - avant[0], ici[1] - avant[1]) / SILLAGE / echelle;
  if (vitesse < VIVE || elan <= 0) return;
  const N = 24, points = Array.from({ length: N + 1 }, (_, i) => { const u = i / N, { place, allure } = a(ms - SILLAGE * (1 - u)); return [surLArme(corps, place, allure, long * (0.96 - 0.5 * u ** 1.5)), surLArme(corps, place, allure, long)] as const; });
  ctx.save(); ctx.fillStyle = couleur;
  for (let i = 1; i <= N; i++) {
    const [[a0, b0], [a1, b1]] = [points[i - 1], points[i]];
    ctx.globalAlpha = 0.5 * Math.min(1, (vitesse - VIVE) / VIVE) * (i / N) ** 1.4;
    ctx.beginPath(); ctx.moveTo(...a0); ctx.lineTo(...b0); ctx.lineTo(...b1); ctx.lineTo(...a1); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
