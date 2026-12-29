/**
 * « LE SAUVETAGE DU ROI NAIN » : Sigmar, quinze ans, délivre le haut roi Kurgan Barbe-de-Fer du chef orc Vagraz et en reçoit
 * Ghal-Maraz (LDB 53 l.71, AE1 04 l.15). La file enchaînée, la mêlée et le marteau pris sans demander sont d'adaptation.
 * MyEdO/game#7981
 */
import { armeEnMain, mainAuPoint, mainEnScene, peindreActeur, surLArme, type Lumiere, type Place } from '../../kit/animation/acteur';
import type { Corps } from '../../kit/animation/corps';
import { A_L_EPAULE as ARME_A_L_EPAULE, porter } from '../../kit/animation/gestes';
import { assaut, duel, type NomDAssaut } from '../../kit/animation/assauts';
import { torche } from '../../kit/animation/objets';
import { portee, type Allure, type Main, type Mimique, type Objet } from '../../kit/animation/pose';
import { auCadre, cadrer, ralentir, type Mots, type Scene } from '../../kit/animation/scene';
import { jouer, peindreLeSillage, saisir, type Temps } from '../../kit/animation/postures';
import { clignement, suivre, trajet, type Repere } from '../../kit/animation/temps';
import type { Point } from '../../kit/animation/trace';
import { adoucie, borne, cloche, etoile, fenetre, gerbe, hasard, placeDeLEclat } from '../../kit/peinture';
import { troupeDuRoi } from './troupeDuRoi';
import { A, AU_SOL, DE, MARTEAU, peindreLaRemise, POING } from './remiseDuMarteau';
import {
  ANNEAU,
  BUTIN,
  FEU,
  ghalMaraz,
  lueur,
  peindreLaChaine,
  peindreLeButin,
  peindreLeCamp,
  peindreLeChariot,
  peindreLeFer,
  peindreLeFeu,
  peindreLeFond,
  peindreLePieu,
  peindreLeSol,
  PIEU,
  SOLEIL,
  TETE,
} from './campOrc';

type Toile = CanvasRenderingContext2D;

// La troupe -------------------------------------------------------------------------------------------------------------
type Troupe = ReturnType<typeof troupeDuRoi>;
let laTroupe: Troupe | undefined;
const troupe = (): Troupe => (laTroupe ??= troupeDuRoi());

/** L'échelle des hommes et des nains, celle des orcs, celle de leur chef. */
const HOMME = 2.55, ORC = 2.7, CHEF = 3.5;

// Les instants ----------------------------------------------------------------------------------------------------------
const ENCHAINES = 4800, LANCE = 11000, CONTACT = 15250, BALAYE = 16300, CHAINE_ROMPUE = 18400, TERRE = 19500, EPEE_CASSEE = 21350, PRISE = 23700, HACHE_PERDUE = 25100, COUP = 26180, AUBE = [28800, 33600] as const;
const GENOU = 34200, VITE = 1.1, SEUL = GENOU + (A - DE) / VITE, LEVE = SEUL + 200, DUREE = LEVE + 3000;
/** L'instant du film où la remise du marteau en est à `t`. */
const remise = (t: number) => GENOU + (t - DE) / VITE;
const ALLIANCE = remise(13800);

// Le jeu de chacun ------------------------------------------------------------------------------------------------------
/** Les bras d'un corps en armes qui part au pas ou en revient. */
const AU_PAS = { arme: [145, 0.76, 14], libre: [176, 0.93] } as const;
/** Debout, l'arme au repos sur l'épaule. */
const A_L_EPAULE = { arme: ARME_A_L_EPAULE, libre: [172, 0.94] } as const;
/** Son marteau posé devant lui, la masse au sol, la main au bout du manche. */
const POSE_AU_SOL = AU_SOL;
/** Son marteau à l'épaule, la masse derrière elle. */
const MARTEAU_A_L_EPAULE = { arme: [ARME_A_L_EPAULE[0], ARME_A_L_EPAULE[1], -44, 6], libre: [174, 0.94] } as const;
/** Quand et où il repart, passé le chef, et quand il s'arrête devant la file. */
const LOIN = [16700, 545] as const, DEVANT = [17320, 648] as const;
/** Ce que joue Sigmar : il abat un orc, roule sous la hache du chef et court à la file. */
const PERCEE: readonly Temps[] = [
  [CONTACT - 120, 46, 'elan'], [CONTACT, 78, 'fente', 'sec'], [CONTACT + 130, 82, 'fente'], [15700, 236, 'garde'], [15880, 252, 'garde', 'doux', { hoche: -14, penche: 2 }], [16000, 268, 'baisse', 'doux', { penche: 48, bassin: [0.06, 0.4] }],
  [16220, 364, 'boule', 'doux', { tour: 0.45 }], [16440, 452, 'boule', 'doux', { tour: 0.95 }], [16560, 494, 'baisse', 'doux', { tour: 1, penche: 40, bassin: [0, 0.4] }], [LOIN[0], LOIN[1], 'debout', 'doux', { ...AU_PAS, penche: 14 }],
];
/** Il rompt la chaîne, fait face au chef, y laisse son épée et prend le marteau. */
const DUEL: readonly Temps[] = [
  [18070, 652, 'elanHaut'], [18230, 654, 'elanHaut', 'doux', { arme: [-24, 0.96, -100] }], [CHAINE_ROMPUE, 664, 'abat', 'sec'], [18540, 664, 'abat'], [18600, 666, 'garde', 'doux', { arme: [140, 0.72, 74] }], [18800, 672, 'garde', 'doux', { arme: [140, 0.72, 74] }], [19130, 690, 'garde'],
  [TERRE - 80, 758, 'recule', 'jete'], [19860, 758, 'garde'], [20050, 726, 'elan'], [20220, 668, 'fente', 'sec', { arme: [72, 0.99, 66] }], [20340, 668, 'fente', 'doux', { arme: [74, 0.98, 72] }], [20700, 708, 'garde'],
  [21000, 713, 'garde'], [21230, 709, 'pare'], [EPEE_CASSEE, 713, 'pare'], [21560, 749, 'recule', 'jete'], [22050, 775, 'genou', 'tombe', { hoche: 14, penche: 18, arme: [140, 0.9, 60], libre: [160, 1] }],
  [22700, 775, 'genou', 'doux', { hoche: 18, penche: 14, arme: [112, 0.62, 30], libre: [160, 1] }], [23050, 775, 'genou', 'doux', { hoche: 2, penche: 12, arme: [130, 0.8, 120], libre: [160, 1] }], [PRISE, 773, 'genou', 'doux', { hoche: 8, penche: 22, arme: [98, 0.97, 166], libre: [170, 0.9] }],
  [24150, 773, 'genou', 'doux', { hoche: 6, penche: 20, arme: [98, 0.97, 166], libre: [170, 0.9] }], [24700, 777, 'genou', 'doux', { hoche: -16, penche: 14, arme: [106, 0.95, 176] }], [24890, 779, 'genou', 'doux', { hoche: -12, penche: 16, torse: -1, arme: [142, 0.96, 214] }], [24960, 779, 'genou', 'doux', { hoche: -12, penche: 16, torse: -1, arme: [144, 0.96, 216] }],
  [HACHE_PERDUE, 757, 'garde', 'sec', { bassin: [0.14, 0], penche: -8, torse: 1, arme: [46, 1, 42] }], [25220, 757, 'garde', 'doux', { bassin: [0.14, 0], penche: -10, torse: 0.8, arme: [36, 1, 30] }],
  [25660, 729, 'elanHaut'], [25960, 725, 'elanHaut', 'doux', { arme: [6, 1, -96], penche: -22 }], [COUP, 669, 'fente', 'sec', { arme: [60, 1, 56], penche: 26 }], [COUP + 170, 665, 'fente', 'doux', { arme: [62, 1, 58], penche: 28 }], [COUP + 480, 659, 'suite', 'jete', { arme: [96, 0.96, 100] }], [COUP + 1100, 659, 'suite', 'doux', { arme: [106, 0.94, 112], penche: 30 }],
  [COUP + 1700, 640, 'garde', 'doux', { arme: [112, 0.8, 40] }], [COUP + 2300, 628, 'debout', 'doux', MARTEAU_A_L_EPAULE], [30400, 628, 'debout', 'doux', MARTEAU_A_L_EPAULE],
];
/** Le chef mort : il se retourne vers le roi ; le marteau reçu, il le lève. */
const DON: readonly Temps[] = [
  [30500, 628, 'debout', 'doux', MARTEAU_A_L_EPAULE], [33000, 628, 'debout', 'doux', { ...MARTEAU_A_L_EPAULE, hoche: 16 }], [33800, 628, 'debout', 'doux', { ...POSE_AU_SOL, hoche: 16 }], [GENOU, 628, 'debout', 'doux', { ...POSE_AU_SOL, hoche: 16 }],
  [SEUL, 628, 'debout', 'doux', POSE_AU_SOL], [LEVE + 420, 632, 'debout', 'doux', { arme: [118, 0.5, 14], libre: [168, 0.94] }], [LEVE + 760, 632, 'debout', 'doux', { arme: [84, 0.5, 4], libre: [170, 0.95] }], [LEVE + 1250, 632, 'debout', 'doux', { penche: -5, hoche: -12, arme: [46, 1, 14], libre: [172, 0.96] }],
];
/** Vagraz s'acharne sur le marteau, qui ne bouge pas, puis lève sa hache sur le roi. */
const HACHE_DERRIERE = [214, 0.9, -128] as const, ARC_BOUTE = { fond: [0.44], pres: [-0.72, 0, 16], torse: 1.5 } as const;
/** Quand il lâche sa hache, plantée derrière lui, et quand il la reprend. */
const PLANTEE = [4780, 8430] as const, HACHE_AU_SOL = { fond: [0.2], pres: [-0.36], bassin: [-0.12, 0.1], penche: -4, hoche: 20, torse: -0.8, arme: [246, 0.62, 186] } as const;
const TIRE: readonly Temps[] = [
  [3900, 580, 'garde'], [4250, 580, 'garde', 'doux', { arme: [168, 0.6, 120] }], [PLANTEE[0] - 130, 584, 'debout', 'sec', HACHE_AU_SOL], [PLANTEE[0], 584, 'debout', 'doux', HACHE_AU_SOL], [5300, 646, 'baisse', 'doux', { ...ARC_BOUTE, penche: 40, bassin: [0.02, 0.42] }], [5700, 646, 'baisse', 'doux', { ...ARC_BOUTE, penche: 40, bassin: [0.02, 0.42] }], [6050, 652, 'baisse', 'jete', { ...ARC_BOUTE, penche: 24, bassin: [-0.2, 0.4], hoche: -26 }], [6700, 652, 'baisse', 'doux', { ...ARC_BOUTE, penche: 23, bassin: [-0.22, 0.41], hoche: -28 }],
  [6950, 646, 'baisse', 'doux', { ...ARC_BOUTE, penche: 38, bassin: [0, 0.43] }], [7250, 657, 'baisse', 'jete', { ...ARC_BOUTE, penche: 19, bassin: [-0.24, 0.42], hoche: -30 }], [7720, 657, 'baisse', 'doux', { ...ARC_BOUTE, penche: 17, bassin: [-0.26, 0.43], hoche: -32 }], [7880, 612, 'recule', 'doux', { arme: [76, 0.96], libre: [70, 0.96], penche: -4, hoche: 14 }], [8080, 590, 'recule', 'doux', { arme: [120, 0.9], libre: [110, 0.9] }], [PLANTEE[1] - 40, 584, 'debout', 'doux', HACHE_AU_SOL], [PLANTEE[1], 584, 'debout', 'doux', HACHE_AU_SOL], [8700, 572, 'debout', 'doux', AU_PAS],
];
const MENACE: readonly Temps[] = [[9800, 725, 'garde', 'doux', { penche: 18, arme: [96, 0.8, 60] }], [10250, 725, 'garde', 'doux', { penche: 22, arme: [98, 0.86, 66] }], [10800, 719, 'elanHaut'], [11150, 715, 'elanHaut', 'doux', { arme: [-20, 0.98, -96] }], [11480, 717, 'elanHaut', 'doux', { arme: [-14, 0.98, -88], penche: -8, hoche: 22 }], [11900, 719, 'elanHaut', 'doux', { penche: -4, hoche: 6 }], [12150, 719, 'elanHaut', 'doux', { hoche: -6 }], [12650, 716, 'elanHaut', 'doux', { hoche: -12, arme: [6, 1, -30] }], [13000, 740, 'fente', 'jete', { arme: [84, 0.98, 78] }], [13350, 740, 'fente', 'doux', { arme: [86, 0.98, 80] }], [13700, 719, 'debout', 'doux', AU_PAS]];
/** De combien sa main du fond tient la hampe plus bas que l'autre : elle glisse vers le fer quand la hache descend. */
const HAUT: readonly Repere[] = [[10250, -0.42], [10800, 0.3], [12650, 0.3], [13000, -0.42], [15500, -0.42], [15700, 0.3], [16130, 0.3], [BALAYE, -0.42], [18950, -0.42], [19200, 0.3], [19360, 0.3], [TERRE, -0.42], [20600, -0.42], [20850, 0.3], [21180, 0.3], [EPEE_CASSEE, -0.42], [23300, -0.42], [24000, 0.3], [24950, 0.3], [HACHE_PERDUE, -0.3]];
/** Il vise Sigmar et fend le sol où il était, revient sur lui, brise son épée et tombe. */
const JEU_DE_VAGRAZ: readonly Temps[] = [
  [15720, 516, 'elanHaut', 'doux', { hoche: -10 }], [16040, 520, 'elanHaut', 'doux', { hoche: -16, arme: [10, 1, -88] }], [BALAYE, 492, 'abat', 'sec', { arme: [92, 1, 108], bassin: [0.24, 0.24], penche: 30 }], [16700, 492, 'abat', 'doux', { arme: [94, 1, 112], bassin: [0.24, 0.26], penche: 32 }], [17060, 470, 'garde', 'jete', { penche: -8 }], [18100, 440, 'garde', 'doux', { hoche: -8 }], [18420, 434, 'garde'], [18700, 430, 'garde', 'jete', { penche: 14, hoche: -10, arme: HACHE_DERRIERE, libre: [98, 0.8] }],
  [19240, 456, 'elanHaut', 'doux', { hoche: -12 }], [TERRE, 488, 'abat', 'sec', { arme: [92, 1, 108], bassin: [0.24, 0.24], penche: 30 }], [19700, 488, 'abat', 'doux', { arme: [93, 1, 110], bassin: [0.24, 0.24], penche: 30 }], [19960, 462, 'garde', 'jete'], [20220, 462, 'garde'], [20360, 454, 'garde', 'jete', { penche: 2 }], [20600, 460, 'garde'],
  [20860, 442, 'elanHaut', 'doux', { hoche: -10 }], [21100, 446, 'elanHaut', 'doux', { hoche: -14, arme: [10, 1, -88] }], [EPEE_CASSEE, 420, 'abat', 'sec', { arme: [72, 1, 70], bassin: [0.24, 0.12], penche: 18 }], [21480, 420, 'abat', 'doux', { arme: [76, 1, 74], bassin: [0.24, 0.12], penche: 18 }], [21800, 434, 'suite', 'jete', { bassin: [0.3, 0.16], penche: 26, arme: [112, 0.92, 112] }],
  [22500, 470, 'garde', 'doux', { penche: -6, hoche: 10, arme: [104, 0.9, 56], libre: [96, 0.9] }], [23300, 490, 'garde', 'doux', { penche: -8, hoche: 12, arme: [98, 0.94, 58], libre: [92, 0.94] }], [24200, 527, 'elanHaut'], [24880, 531, 'elanHaut', 'doux', { arme: [-26, 0.98, -104] }], [HACHE_PERDUE, 553, 'abat', 'sec', { arme: [50, 1, 52], bassin: [0.2, 0.08], penche: 14 }],
  [25320, 527, 'recule', 'jete', { arme: [-20, 1, 0], libre: [60, 0.96] }], [25600, 520, 'garde', 'doux', { penche: 6, arme: [-130, 0.72], libre: [62, 0.8] }], [COUP - 40, 498, 'garde', 'doux', { penche: 14, bassin: [0.1, 0.1], hoche: -8, arme: [-140, 0.72], libre: [44, 0.8] }],
  [COUP + 140, 476, 'recule', 'jete', { penche: -30, hoche: 26, bassin: [-0.3, 0.12], arme: [-228, 0.96], libre: [112, 1] }], [COUP + 420, 440, 'recule', 'jete', { fond: [0.1], pres: [-0.4], penche: -22, hoche: 24, bassin: [-0.2, 0.16], arme: [-224, 0.96], libre: [118, 1] }], [COUP + 760, 416, 'cede', 'doux', { fond: [0.3], pres: [-0.3, 0, 44], bassin: [-0.1, 0.42], penche: 8, hoche: 30, arme: [-210, 0.94], libre: [160, 0.94] }],
  [COUP + 960, 412, 'genou', 'tombe', { penche: 10, hoche: 26, arme: [-200, 0.94], libre: [170, 0.94] }], [COUP + 1500, 410, 'genou', 'doux', { penche: -2, hoche: 34, arme: [-188, 0.94], libre: [178, 0.94] }], [COUP + 2000, 396, 'surLeDos', 'tombe', { fond: [0.5], pres: [0.62], arme: [-344, 0.94], libre: [186, 0.9] }], [COUP + 2100, 396, 'surLeDos', 'jete', { fond: [0.5], pres: [0.62], penche: -80, bassin: [-0.2, 0.8], arme: [-338, 0.94], libre: [180, 0.9] }], [COUP + 2240, 396, 'surLeDos', 'tombe', { fond: [0.5], pres: [0.62], arme: [-344, 0.94], libre: [186, 0.9] }],
];
/** Le roi délivré : il va vers son marteau, qu'un autre a déjà en main. */
const JEU_DU_ROI: readonly Temps[] = [
  [CHAINE_ROMPUE, 862, 'debout', 'doux', { penche: 4, arme: [104, 0.8], libre: [110, 0.8] }], [CHAINE_ROMPUE + 180, 878, 'recule', 'jete', { penche: -16 }], [19200, 876, 'debout', 'doux', { arme: [120, 0.6], libre: [126, 0.6], hoche: 14 }], [20100, 876, 'debout', 'doux', { arme: [120, 0.6], libre: [126, 0.6], hoche: 14 }], [20800, 876, 'garde'], [EPEE_CASSEE, 876, 'garde'], [21700, 888, 'pare', 'jete', { arme: [70, 0.7], libre: [80, 0.6] }], [22500, 880, 'garde'],
  [23300, 846, 'garde', 'doux', { penche: 20, bassin: [0.2, 0.14], arme: [86, 0.99], libre: [200, 0.8] }], [PRISE + 60, 842, 'garde', 'doux', { penche: 20, bassin: [0.2, 0.14], arme: [86, 0.99], libre: [200, 0.8] }], [24050, 852, 'recule', 'jete', { penche: -10, hoche: 4, arme: [98, 0.66], libre: [106, 0.66] }], [25000, 854, 'debout', 'doux', { arme: [106, 0.6], libre: [112, 0.6], penche: -4 }], [HACHE_PERDUE + 180, 870, 'recule', 'jete', { arme: [70, 0.7], libre: [80, 0.66] }], [25800, 868, 'garde', 'doux', { arme: [120, 0.6], libre: [130, 0.7] }],
  [COUP + 220, 876, 'pare', 'jete', { arme: [70, 0.6], libre: [90, 0.6] }], [COUP + 1500, 872, 'debout', 'doux', { arme: [150, 0.8], libre: [160, 0.84] }], [30000, 872, 'debout', 'doux', AU_PAS],
];
const REND: readonly Temps[] = [
  [32100, 764, 'debout', 'doux', AU_PAS], [32800, 764, 'debout', 'doux', { ...AU_PAS, hoche: 8 }], [GENOU, 764, 'debout', 'doux', { fond: [0.3], pres: [-0.3], bassin: [0, 0.03], hoche: 4, arme: [172, 0.92], libre: [166, 0.92] }],
  [SEUL, 748, 'debout', 'doux', { arme: [168, 0.92], libre: [172, 0.94], hoche: -8 }], [LEVE + 1000, 778, 'debout', 'doux', { arme: [168, 0.92], libre: [172, 0.94], hoche: -16 }],
];
/** Un mort : le coup l'enlève, ses genoux lâchent, il s'abat. */
const mourir = (mort: number, x: number, sens: -1 | 1): readonly Temps[] => [[mort - 600, x, 'garde'], [mort, x, 'garde'], [mort + 150, x + sens * 16, 'recule', 'jete'], [mort + 480, x + sens * 20, 'cede', 'tombe'], [mort + 860, x + sens * 26, 'surLeDos', 'tombe'], [mort + 950, x + sens * 26, 'surLeDos', 'jete', { bassin: [-0.2, 0.8], penche: -82 }], [mort + 1080, x + sens * 26, 'surLeDos', 'tombe']];
/** Un coup qui tue, porté à `mort` depuis `x`. */
const tuer = (mort: number, x: number, sens: -1 | 1): readonly Temps[] => [[mort - 700, x, 'garde'], [mort - 260, x - sens * 8, 'elanHaut'], [mort, x + sens * 20, 'abat', 'sec'], [mort + 180, x + sens * 20, 'abat'], [mort + 700, x, 'garde']];

/** Chaque orc : où il festoie, où il se bat, sa rangée, l'instant de sa mort et d'où vient le coup ; `Infinity`, il fuit à la mort de son chef. */
const ORCS: readonly { feu: number; x: number; y: number; mort: number; sens: -1 | 1 }[] = [
  { feu: 150, x: 24, y: 672, mort: Infinity, sens: 1 }, { feu: 404, x: 404, y: 644, mort: LANCE, sens: 1 }, { feu: 262, x: 214, y: 668, mort: CONTACT, sens: 1 }, { feu: 340, x: 206, y: 640, mort: 26900, sens: 1 }, { feu: 470, x: 410, y: 636, mort: 26450, sens: -1 }, { feu: 556, x: 556, y: 628, mort: 25500, sens: -1 },
  { feu: 200, x: -90, y: 618, mort: 23400, sens: 1 }, { feu: 424, x: 130, y: 612, mort: 24500, sens: 1 }, { feu: 110, x: -215, y: 652, mort: 20800, sens: 1 }, { feu: 512, x: 280, y: 616, mort: 25900, sens: 1 },
];
/** Chaque Unberogen : où il court, quand il y est, sa rangée, l'orc qu'il affronte, d'un côté ou de l'autre, et sa place à l'aube. */
const HOMMES: readonly { x: number; arrive: number; y: number; orc: number; fin: number; aborde: NomDAssaut }[] = [
  { x: 90, arrive: 15600, y: 646, orc: 3, fin: 484, aborde: 'grandCoup' }, { x: -94, arrive: 15150, y: 674, orc: 0, fin: 236, aborde: 'bond' }, { x: 300, arrive: 16300, y: 638, orc: 4, fin: 398, aborde: 'taille' }, { x: -210, arrive: 15200, y: 622, orc: 6, fin: 300, aborde: 'epaule' },
  { x: 446, arrive: 16750, y: 630, orc: 5, fin: 440, aborde: 'pied' }, { x: 10, arrive: 15480, y: 616, orc: 7, fin: 226, aborde: 'epaule' }, { x: -330, arrive: 15260, y: 656, orc: 8, fin: 60, aborde: 'taille' }, { x: 170, arrive: 16080, y: 620, orc: 9, fin: 140, aborde: 'bond' },
];
/** Ceux qui tuent l'orc qu'ils affrontent ; ceux qui courent une torche à la main et la jettent au choc ; celui que son orc percute. */
const TUEURS = new Set([0, 3, 5, 6, 7]), PORTEURS = new Set([1, 5, 6]), PERCUTE = 5;
/** La vitesse d'une charge, en unités par milliseconde : celle des hommes, celle des orcs. */
const CHARGE = 0.42, COURSE_D_ORC = 0.36;
/** Ce que chaque duel enchaîne après le choc, chacun à partir d'un autre assaut. */
const ASSAUTS_DU_DUEL: readonly NomDAssaut[] = ['taille', 'pied', 'grandCoup', 'remontant', 'taille', 'epaule', 'remontant', 'bond'];
const suiteDe = (i: number) => ASSAUTS_DU_DUEL.map((_, n) => ASSAUTS_DU_DUEL[(n + 3 * i) % ASSAUTS_DU_DUEL.length]);
/** Quand reprend le duel après le choc de la charge. */
const REPREND = 1000;
/** Il court par `etapes` jusqu'à son premier temps du choc, puis enchaîne `suite` sans rompre son élan. */
function charger(corps: Corps, ms: number, court: (ms: number) => EnScene, choc: readonly Temps[], suite: readonly Temps[], y: number, options: Parameters<typeof jouer>[3]): EnScene {
  const [t, x, posture] = choc[0];
  return ms < t ? court(ms) : enJeu(corps, ms, [[t, x, posture, 'doux', saisir(corps, court(t - 1).allure)], ...choc.slice(1), ...suite], y, options);
}
/** Chaque captif : sa place dans la file, son arme prise au chariot, l'orc qu'il abat et sa place à l'aube. */
const CAPTIFS: readonly { x: number; arme: number; orc?: number; frappe: number; fin: number }[] = [{ x: 935, arme: 21900, orc: 5, frappe: 652, fin: 905 }, { x: 1005, arme: 22800, orc: 4, frappe: 488, fin: 980 }, { x: 1075, arme: 23200, frappe: 610, fin: 1052 }];

/** Ce que fait chacun quand la chaîne cède : le premier se rattrape sur le talon, le deuxième ramène ses poignets à lui, le troisième cherche déjà une arme. */
const REVEILS: readonly ((x: number) => readonly Temps[])[] = [
  (x) => [[CHAINE_ROMPUE + 170, x + 14, 'recule', 'jete', { penche: -20, arme: [70, 0.8], libre: [60, 0.9] }], [CHAINE_ROMPUE + 420, x + 12, 'garde']],
  (x) => [[CHAINE_ROMPUE + 200, x + 4, 'debout', 'jete', { penche: 10, hoche: 22, arme: [118, 0.42], libre: [122, 0.42] }], [CHAINE_ROMPUE + 480, x + 4, 'debout', 'doux', { penche: 10, hoche: 24, arme: [118, 0.38], libre: [122, 0.38] }]],
  (x) => [[CHAINE_ROMPUE + 180, x + 2, 'garde', 'jete', { penche: 16, hoche: -10, arme: [150, 0.9], libre: [200, 0.9] }]],
];

const COUPS: readonly (readonly [ms: number, force: number])[] = [[15150, 4], [15480, 5], [7250, 2], [CONTACT, 5], [BALAYE, 7], [CHAINE_ROMPUE, 5], [TERRE, 8], [20220, 3], [EPEE_CASSEE, 9], [HACHE_PERDUE, 8], [COUP, 16], [COUP + 2000, 8]];
/** De combien la caméra tremble à `ms`. */
const secousse = (ms: number): Point => COUPS.reduce(([x, y], [t, f]) => { const u = (ms - t) / 420; return u < 0 || u > 1 ? [x, y] : [x + f * (1 - u) ** 2 * Math.sin(ms / 11), y + f * (1 - u) ** 2 * Math.cos(ms / 9)]; }, [0, 0] as Point);
const CAMERA: readonly Repere[] = [
  [0, 1150, 612, 420], [1600, 1080, 606, 470], [4400, 850, 566, 760], [5600, 745, 572, 620], [8000, 745, 566, 640], [9800, 790, 556, 700], [10900, 720, 548, 800], [11700, 690, 550, 820], [12750, 60, 562, 1040], [13550, -470, 572, 780], [14300, -240, 574, 750], [14900, -20, 576, 750], [15300, 110, 576, 760], [15750, 270, 572, 780], [16500, 430, 566, 800],
  [17800, 660, 566, 720], [18600, 720, 572, 700], [19600, 610, 566, 860], [21100, 630, 560, 800], [22300, 690, 570, 720], [23700, 715, 566, 600], [24700, 690, 556, 700], [25800, 650, 552, 720], [27000, 560, 566, 860], [29200, 660, 556, 1100], [32200, 740, 548, 860], [remise(0), 698, 616, 430], [remise(4600), 706, 610, 390], [remise(5700), 708, 606, 330], [remise(8100), 706, 606, 320], [remise(9300), 700, 608, 360], [remise(12500), 692, 612, 390], [remise(13800), 686, 608, 370], [remise(16000), 684, 604, 340], [LEVE + 1100, 706, 538, 700], [DUREE, 706, 534, 740],
];

/** Une gerbe d'éclats nés à `quand` en (`x`, `y`) : des étincelles, ou la terre qui saute, sans étoile. */
const eclats = (graine: number, quand: number, [x, y]: Point, n: number, couleur: string, terre = false) => {
  const gerbes = gerbe(hasard(graine), n, { v: terre ? [120, 420] : [180, 620], t: terre ? [3, 9] : [2, 5] });
  return (ctx: Toile, ms: number) => {
    const s = (ms - quand) / 1000;
    if (s < 0 || s > 0.75) return;
    if (!terre && s < 0.13) etoile(ctx, x, y, Math.min(44, n * 1.3) * (1 - s * 3), [1, 0.6, 1.1, 0.7, 0.9, 0.65], couleur, graine);
    ctx.fillStyle = couleur; ctx.globalAlpha = 1 - s / 0.75;
    for (const e of gerbes) { const [X, Y] = placeDeLEclat(e, x, y, s, terre ? 900 : 420); if (!terre || Y < y + 6) ctx.fillRect(X, Y, e.t, e.t); }
    ctx.globalAlpha = 1;
  };
};

/** L'épée de Sigmar, coupée à `CASSURE` au-dessus de la main : ce qu'il en garde, ce qui s'envole. */
const CASSURE = 17;
const morceau = (epee: Objet, garde: boolean): Objet => (ctx) => { ctx.save(); ctx.beginPath(); ctx.moveTo(-40, garde ? 40 : -140); ctx.lineTo(40, garde ? 40 : -140); ctx.lineTo(40, -CASSURE - 3); ctx.lineTo(3, -CASSURE); ctx.lineTo(0, -CASSURE - 5); ctx.lineTo(-40, -CASSURE + 1); ctx.closePath(); ctx.clip(); epee(ctx); ctx.restore(); };

/** Une brume basse sur le sol, d'autant plus épaisse que `part` va vers 1. */
function peindreLaBrume(ctx: Toile, vue: ReturnType<typeof cadrer>, part: number): void {
  const haut = 500, bas = 700, d = ctx.createLinearGradient(0, haut, 0, bas);
  for (const [ou, force] of [[0, 0], [0.4, 0.62], [0.88, 0.62], [1, 0]] as const) d.addColorStop(ou, `rgba(222,180,136,${force * part})`);
  ctx.fillStyle = d; ctx.fillRect(vue.x - 20, haut, vue.largeur + 40, bas - haut);
}

const pose = (ctx: Toile, objet: Objet, [x, y]: Point, angle: number, echelle: number) => { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(echelle, echelle); objet(ctx); ctx.restore(); };

// Où est chacun ---------------------------------------------------------------------------------------------------------
interface EnScene { place: Place; allure: Allure }
/** Un corps qui marche ou court à travers `etapes`, tenant `objet` d'un `geste`, ou les mains libres. */
function enMarche(corps: Corps, ms: number, etapes: Parameters<typeof trajet>[1], [y, echelle]: readonly [y: number, echelle: number], objet: Main['tient'] | null, reste: Allure = {}, geste: 'garde' | 'brandit' | 'charge' | 'epaule' | 'aDeux' = 'garde', feu?: Objet): EnScene {
  const { x, marche, versLaGauche } = trajet(ms, etapes, echelle), a: Allure = { vue: 'profil', marche, versLaGauche, ...reste };
  return { place: { x, y, echelle }, allure: { ...a, mains: porter(corps, a, [geste === 'aDeux' ? 'hampe' : feu ? ['torche', feu] : null, objet ? [geste === 'aDeux' ? 'garde' : geste, objet] : null]) } };
}
/** Un jeu de postures, à sa place dans la scène. */
function enJeu(corps: Corps, ms: number, jeu: readonly Temps[], y: number, options: Parameters<typeof jouer>[3]): EnScene {
  const { x, allure } = jouer(corps, ms, jeu, options);
  return { place: { x, y, echelle: options.echelle }, allure };
}
/** `qui`, chaque main menée de sa posture au point `ou` de la scène à mesure que `part` va de 0 à 1, et fermée dessus. */
function mainsSur(corps: Corps, qui: EnScene, prises: readonly [Prise | null, Prise | null]): EnScene {
  const mains = qui.allure.mains!.map((m, i): Main => {
    const p = prises[i];
    if (!p || p.part <= 0) return m;
    const { ou, angle } = mainAuPoint(corps, qui.place, qui.allure, p.ou, p.angle);
    return { ou: [m.ou[0] + (ou[0] - m.ou[0]) * p.part, m.ou[1] + (ou[1] - m.ou[1]) * p.part], ...(p.part > 0.7 && p.angle !== undefined ? { tient: RIEN, angle } : {}) };
  }) as unknown as [Main, Main];
  return { ...qui, allure: { ...qui.allure, mains } };
}
interface Prise { ou: Point; angle?: number; part: number }
/** Le marteau dans la main qui le porte seule. */
const auPoing = (marteau: Objet): Objet => (ctx) => { ctx.save(); ctx.scale(MARTEAU / HOMME, MARTEAU / HOMME); ctx.translate(0, -POING); marteau(ctx); ctx.restore(); };
/** Ce que tient une main fermée sur un objet peint ailleurs. */
const RIEN: Objet = () => {};

/** Où est Sigmar à `ms` et ce qu'il fait, `objet` à la main. */
function sigmar(T: Troupe, ms: number, objet?: Main['tient']): EnScene {
  const corps = T.sigmar, y = 694, sol = [y, HOMME] as const;
  const crie = ms < 15400 || (ms > 25960 && ms < COUP + 700) ? 0.9 : ms > CHAINE_ROMPUE - 200 && ms < CHAINE_ROMPUE + 200 ? 0.7 : ms > EPEE_CASSEE && ms < 22100 ? 0.6 : ms > COUP + 900 && ms < 28400 ? 0.2 + 0.15 * Math.sin(ms / 210) : 0;
  const visage: Mimique = { colere: ms > COUP + 1500 ? suivre(ms, [[COUP + 1500, 0.7], [29600, -0.6], [GENOU, 0], [SEUL, -0.4]])[0] : ms > EPEE_CASSEE && ms < PRISE ? -0.5 : 0.8, ouvre: crie, regard: [0.8, suivre(ms, [[22100, 0.1], [22500, 0.8], [22900, 0.8], [23100, 0.3], [24800, -0.6], [25100, 0], [32800, 0], [33100, 0.8], [LEVE, -0.2], [LEVE + 1000, -0.9]])[0]], sourire: ms >= SEUL ? 0.7 : 0 };
  if (ms < CONTACT - 300) return enMarche(corps, ms, [[CONTACT - 300 - 1000 / CHARGE, -976], [CONTACT - 300, 24]], sol, objet, { penche: 0.52, hoche: -0.3, visage }, 'charge');
  const course = (t: number) => enMarche(corps, t, [LOIN, DEVANT], sol, objet, { penche: 0.36, hoche: -0.2, visage });
  if (ms >= LOIN[0] && ms < DEVANT[0]) return course(ms);
  const options = { echelle: HOMME, objet, visage };
  if (ms < LOIN[0]) return enJeu(corps, ms, [[CONTACT - 300, 24, 'debout', 'doux', { arme: [-18, 0.96, -74], libre: [120, 0.7], penche: 30, hoche: 17 }], ...PERCEE], y, options);
  if (ms < 30500) return enJeu(corps, ms, [[DEVANT[0], DEVANT[1], 'debout', 'doux', saisir(corps, course(DEVANT[0] - 1).allure)], [17650, 650, 'garde', 'doux', { penche: 4 }], ...DUEL], y, { ...options, demiTour: 18800, aDeux: adoucie(fenetre(ms, PRISE + 150, PRISE + 420)) * (1 - adoucie(fenetre(ms, COUP + 1200, COUP + 1900))) });
  return enJeu(corps, ms, DON, y, { ...options, versLaGauche: true, demiTour: 32400 });
}

/** Quand le marteau passe de l'un à l'autre. */
const seDonne = (ms: number) => ms >= GENOU && ms < SEUL;
/** Où est Vagraz à `ms` et ce qu'il fait. */
function vagraz(T: Troupe, ms: number): EnScene {
  /** Au début, il est en avant du marteau ; il recule au rang des siens quand il court au combat. */
  const corps = T.vagraz, y = 714 - 18 * adoucie(fenetre(ms, 13700, 15200)), objet = ms < HACHE_PERDUE && (ms < PLANTEE[0] || ms >= PLANTEE[1]) ? 'arme' as const : undefined, sol = [y, CHEF] as const;
  const rage = suivre(ms, [[5700, 0.1], [6000, 0.6], [6700, 0.2], [7250, 0.9], [7850, 0.9], [8000, 0.3], [8300, 1], [9000, 0.1], [9900, 0.1], [10250, 0.8], [10800, 0.15], [11150, 0.5], [11500, 0.1], [12000, 0.6], [12600, 1], [13400, 0.9], [13900, 0.3], [16100, 0.1], [BALAYE, 1], [16800, 0.2], [18300, 0.2], [18600, 1], [19100, 0.3], [TERRE, 0.9], [20100, 0.1], [21100, 0.2], [EPEE_CASSEE, 1], [22000, 0.2], [22600, 0.8], [23400, 0.7], [23800, 0.2], [25000, 1], [25300, 0.5], [COUP + 100, 1], [COUP + 900, 0.4], [COUP + 1700, 0.05]])[0];
  const visage: Mimique = { colere: ms > COUP ? -1 : ms > HACHE_PERDUE && ms < 25600 ? -0.8 : 1, ouvre: rage, regard: [0.8, ms > 9800 && ms < 11300 ? 0.5 : ms > 15400 && ms < 16700 || ms > 18950 && ms < 25000 ? 0.7 : 0], clos: ms > COUP + 1300 ? 1 : ms > COUP ? 0.5 * fenetre(ms, COUP + 400, COUP + 900) : ms > HACHE_PERDUE && ms < 25600 ? -0.4 : 0 };
  /** Sa hache se tient à deux mains ; il n'en lâche une que pour la planter, la reprendre et défier. */
  const aDeux = suivre(ms, [[4250, 1], [4600, 0], [PLANTEE[1], 0], [8700, 1], [13700, 1], [18440, 1], [18600, 0], [18950, 0], [19200, 1]])[0], options = { echelle: CHEF, objet, visage, graine: 1, aDeux: objet ? aDeux : 0, ecart: suivre(ms, HAUT)[0] };
  if (ms < 8700) {
    const qui = enJeu(corps, ms, TIRE, y, options);
    const { ou: [px, py], angle } = leRepos(T), part = adoucie(fenetre(ms, 4900, 5350)) * (1 - fenetre(ms, 7740, 7800)), prise = (loin: number): Prise => ({ ou: [px + loin * Math.sin(angle), py - loin * Math.cos(angle)], angle, part });
    return mainsSur(corps, qui, [prise(24), prise(-14)]);
  }
  if (ms < 9500) return enMarche(corps, ms, [[8700, 572], [9500, 719]], sol, objet, { visage }, 'aDeux');
  if (ms < 13700) return enJeu(corps, ms, [[9500, 719, 'debout', 'doux', AU_PAS], ...MENACE], y, { ...options, demiTour: 11650 });
  const court = (t: number) => enMarche(corps, t, [[13700, 719], [15200, 524]], sol, objet, { visage }, 'aDeux');
  return ms < 15500 ? court(ms) : enJeu(corps, ms, [[15500, 524, 'debout', 'doux', saisir(corps, court(15499).allure)], ...JEU_DE_VAGRAZ], y, { ...options, versLaGauche: true, demiTour: 18400 });
}

/** Où le marteau repose contre le butin, là même où Sigmar le prend : sa prise et son angle. */
let repos: { ou: Point; angle: number } | undefined;
const leRepos = (T: Troupe) => (repos ??= (() => { const { place, allure } = sigmar(T, PRISE); return { ou: mainEnScene(T.sigmar, place, allure, 1), angle: -((allure.mains![1].angle ?? 0) + allure.penche!) }; })());

/** Les poignets joints d'un captif enchaîné, tirés vers l'avant. */
const lies = (corps: Corps, tire: number): Allure['mains'] => [{ ou: portee(corps, 0, 0.62 + 0.2 * tire, 0.52 - 0.12 * tire, 1) }, { ou: portee(corps, 1, 0.34 + 0.2 * tire, 0.52 - 0.12 * tire, 1) }];
/** Où est un nain de la file à `ms`, tiré jusqu'à sa place `x` puis tenu là. */
function enFile(ms: number, x: number, allure: Allure): EnScene {
  const { x: X, marche } = trajet(ms, [[-900, x + 366], [4600, x]], HOMME);
  return { place: { x: X, y: 668, echelle: HOMME }, allure: { vue: 'profil', versLaGauche: true, marche, ...allure } };
}
/** Où est le roi à `ms` et ce qu'il fait. */
function roi(T: Troupe, ms: number): EnScene {
  const corps = T.roi, etonne = ms > PRISE + 80 && ms < 27600;
  const visage: Mimique = {
    colere: etonne ? -1 : suivre(ms, [[8000, 0.7], [CHAINE_ROMPUE, 0.8], [27600, -0.4], [31800, -0.4], [GENOU, 0.8], [SEUL, -1.6]])[0], clos: etonne ? -1 : ms >= SEUL ? 0.1 : 0.3 * fenetre(ms, 32800, GENOU),
    ouvre: etonne ? suivre(ms, [[PRISE + 80, 0], [24000, 0.7], [25000, 0.35], [HACHE_PERDUE + 150, 0.8], [27600, 0.2]])[0] : 0,
    sourire: Math.max(0.8 * cloche(fenetre(ms, 7900, 9300)), ms >= SEUL ? 1 : 0), regard: [0.9, suivre(ms, [[7000, 0], [9800, 0], [10300, -0.8], [11500, -0.4], [18700, 0.6], [20300, 0.5], [20700, 0], [23200, 0.6], [24800, 0], [32800, 0.4], [LEVE, 0], [LEVE + 900, -0.8]])[0]],
  };
  if (ms < CHAINE_ROMPUE) {
    const tire = suivre(ms, [[5000, 0], [6000, 0.3], [9800, 0.3], [10400, 1], [11600, 1], [14000, 0.4], [18200, 0.6]])[0];
    return enFile(ms, 862, { penche: ms < 4600 ? 0.12 : 0.06 - 0.14 * fenetre(ms, 9900, 10500), hoche: suivre(ms, [[4600, 0.1], [7000, 0.04], [8000, -0.12], [9500, -0.12], [10300, -0.24], [11700, -0.1]])[0], mains: lies(corps, tire + (ms > 10300 && ms < 11500 ? 0.12 * Math.sin(ms / 60) : 0)), souffle: 0.5 + 0.5 * Math.sin(ms / 560), visage });
  }
  const options = { echelle: HOMME, versLaGauche: true, visage, graine: 4 };
  if (ms < 30000) return enJeu(corps, ms, JEU_DU_ROI, 668, options);
  if (ms < 32100) { const q = enMarche(corps, ms, [[30000, 872], [31700, 764]], [668, HOMME], null, { visage }); return { ...q, place: { ...q.place, y: 668 + 22 * adoucie(fenetre(ms, 30000, 31700)) } }; }
  return enJeu(corps, ms, REND, 690, options);
}

function peindre(ctx: Toile, ms: number, vue: ReturnType<typeof cadrer>): void {
  const T = troupe(), aube = adoucie(fenetre(ms, AUBE[0], AUBE[1])), feu = 1 - 0.94 * adoucie(fenetre(ms, AUBE[0] - 600, AUBE[0] + 3200));
  const nuit = ['#17123a', 0.4 * (1 - aube)] as const, souffle = (p: number) => 0.5 + 0.5 * Math.sin(ms / 560 + p);
  const eclaire = (x: number): Lumiere => ({ nuit, lisere: aube > 0.5 ? ['#ffe9c0', x < SOLEIL ? 1 : -1] : ['#ff9d52', x > FEU[0] ? -1 : 1] });
  const joue = (corps: Corps, { place, allure }: EnScene, part = 1) => peindreActeur(ctx, corps, place, { ...allure, visage: { ...allure.visage, clos: allure.visage?.clos || clignement(ms, corps.largeur * 7) } }, { ...eclaire(place.x), nuit: [nuit[0], nuit[1] * part] });
  const runes = Math.max(0.12 * (0.5 + 0.5 * Math.sin(ms / 400)), cloche(fenetre(ms, PRISE - 60, PRISE + 1000)), 0.5 * fenetre(ms, PRISE, PRISE + 300) * (1 - fenetre(ms, 26600, 28000)), cloche(fenetre(ms, COUP - 120, COUP + 500)), 0.7 * adoucie(fenetre(ms, remise(10700), remise(12000))) * (1 - fenetre(ms, remise(12800), remise(13500))), 0.75 * adoucie(fenetre(ms, LEVE + 200, LEVE + 900)));
  const entier = ghalMaraz(aube, borne(runes)), marteau = auPoing(entier), epee = armeEnMain(T.sigmar, { nuit });
  const plans: [y: number, () => void][] = [];
  const au = (y: number, f: () => void) => plans.push([y, f]);

  au(FEU[1], () => peindreLeFeu(ctx, feu, ms, aube));
  au(626, () => peindreLeChariot(ctx, aube));
  au(BUTIN[1], () => peindreLeButin(ctx, aube));
  au(PIEU[1] - 1, () => peindreLePieu(ctx, aube));

  // La file des captifs, puis les captifs délivrés : ils courent au chariot, y prennent leurs armes et se jettent dans la mêlée.
  const roi_ = roi(T, ms), file: { corps: Corps; qui: EnScene }[] = [{ corps: T.roi, qui: roi_ }], libres = ms >= CHAINE_ROMPUE;
  T.captifs.forEach((corps, i) => {
    const { x, arme, orc, frappe, fin } = CAPTIFS[i], peur = ms > 10200 && ms < 11700, arrive = [24000, 24950, 25300][i], coup = orc === undefined ? Infinity : ORCS[orc].mort, rangee = orc === undefined ? 640 : ORCS[orc].y + 4;
    const sursaut = Math.max(...[LANCE, CONTACT, BALAYE, CHAINE_ROMPUE].map((t) => { const u = fenetre(ms, t + 60 + i * 50, t + 700); return u > 0 && u < 1 ? (1 - u) ** 2 * Math.min(1, u * 8) : 0; }));
    const visage: Mimique = libres ? { colere: ms < COUP + 1500 ? 0.9 : 0, ouvre: (ms > arme + 300 && ms < arrive) || (ms > COUP + 400 && ms < 28300) || ms > LEVE + 400 ? 0.6 : 0, sourire: 0.6 * fenetre(ms, ALLIANCE, ALLIANCE + 900), regard: [0.8, 0] } : { colere: peur ? -1 : -0.3, clos: peur || sursaut > 0.2 ? -0.3 : 0, regard: [0.8, peur ? -0.7 : ms < 4600 ? 0.7 : 0], ouvre: peur ? 0.35 : 0 };
    let qui: EnScene;
    if (!libres) qui = enFile(ms, x, { penche: (ms < 4600 ? 0.16 : 0.08) - 0.1 * sursaut + (peur ? 0.03 * Math.sin(ms / 60) : 0), hoche: (ms < 4600 ? 0.16 : 0.06) - 0.16 * sursaut + 0.03 * Math.sin(ms / 640 + i * 2), souffle: souffle(i), mains: lies(corps, peur ? 0.5 : 0.1), visage });
    else {
      const options = { echelle: HOMME, visage, graine: i + 6 }, auChariot = 1118 + i * 16, enBas = { penche: 30, arme: [128, 0.9, 70], libre: [140, 0.8] } as const;
      if (ms < arme) {
        qui = ms < CHAINE_ROMPUE + 700 ? enJeu(corps, ms, [[CHAINE_ROMPUE, x, 'debout', 'doux', { penche: 5, arme: [118, 0.7], libre: [124, 0.7] }], ...REVEILS[i](x), [CHAINE_ROMPUE + 700, x + 8, 'debout', 'doux', { arme: [168, 0.93], libre: [176, 0.93] }]], 668, { ...options, versLaGauche: true, demiTour: CHAINE_ROMPUE + [560, 620, 300][i] }) : enMarche(corps, ms, [[CHAINE_ROMPUE + 700, x + 8], [arme - 100, auChariot]], [668, HOMME], null, { visage, penche: 0.14 });
      } else if (ms < arme + 700) qui = enJeu(corps, ms, [[arme, auChariot, 'debout', 'doux', { arme: [168, 0.93], libre: [176, 0.93] }], [arme + 240, auChariot, 'baisse', 'doux', enBas], [arme + 330, auChariot, 'baisse', 'doux', enBas], [arme + 700, auChariot, 'debout', 'doux', AU_PAS]], 668, { ...options, objet: ms > arme + 270 ? 'arme' : undefined, demiTour: arme + 560 });
      else if (ms < arrive) qui = enMarche(corps, ms, [[arme + 700, auChariot], [arrive, frappe]], [668, HOMME], 'arme', { visage, penche: 0.2 });
      else if (ms < 29200 + i * 200) {
        const jeu: readonly Temps[] = [[arrive, frappe, 'debout', 'doux', { ...AU_PAS, penche: 11 }], ...(orc === undefined ? [[arrive + 300, frappe, 'garde'], [COUP + 300, frappe, 'garde']] as const : tuer(coup, frappe, -1)), [COUP + 320, frappe, 'garde'], [COUP + 900, frappe, 'debout', 'doux', { arme: [10, 0.94, 6], hoche: -8 }], [28300, frappe, 'debout', 'doux', { arme: [12, 0.94, 6], hoche: -8 }], [29000, frappe, 'debout', 'doux', A_L_EPAULE]];
        qui = enJeu(corps, ms, jeu, rangee, { ...options, versLaGauche: true, objet: 'arme', aDeux: orc === undefined ? 0 : fenetre(ms, arrive + 200, arrive + 500) * (1 - fenetre(ms, coup + 500, coup + 900)) });
      } else {
        const retour = [29200 + i * 200, 32800 + i * 250] as const, leve: Temps[1] = fin;
        qui = ms < retour[1] + 300 ? enMarche(corps, ms, [[retour[0], frappe], [retour[1], fin]], [rangee, HOMME], 'arme', { visage }, 'epaule') : enJeu(corps, ms, [[retour[1] + 300, fin, 'debout', 'doux', A_L_EPAULE], [LEVE + i * 160, leve, 'debout', 'doux', A_L_EPAULE], [LEVE + 800 + i * 160, leve, 'debout', 'doux', { arme: [48, 0.98, 12], hoche: -10 }]], 646, { ...options, objet: 'arme', demiTour: retour[1] + 420 });
        if (ms < retour[1] + 300) qui.place.y = rangee + (646 - rangee) * fenetre(ms, ...retour);
      }
      if (ms >= arme + 700 && ms < arrive) qui.place.y = 668 + (rangee - 668) * adoucie(fenetre(ms, arme + 700, arme + 1700));
    }
    file.push({ corps, qui });
    au(qui.place.y, () => joue(corps, qui));
  });
  if (!seDonne(ms)) au(roi_.place.y, () => joue(T.roi, roi_));

  // La chaîne, de l'anneau du pieu au premier, puis de l'un à l'autre ; rompue, elle tombe.
  {
    const poignets = (t: number) => file.map(({ corps }, i) => { const q = t === ms ? file[i].qui : i ? enFile(t, CAPTIFS[i - 1].x, { mains: lies(corps, 0.1), penche: 0.08 }) : roi(T, t), [a, b] = [mainEnScene(corps, q.place, q.allure, 0), mainEnScene(corps, q.place, q.allure, 1)]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point; });
    const p = poignets(libres ? CHAINE_ROMPUE - 1 : ms), tombe = fenetre(ms, CHAINE_ROMPUE, CHAINE_ROMPUE + 380), tete: Point = ms < ENCHAINES ? meneur(T, ms).main : ANNEAU;
    au(libres ? 641 : 669, () => {
      if (libres) { peindreLaChaine(ctx, ANNEAU, [ANNEAU[0] + 6, ANNEAU[1] + 40], 0, aube); peindreLaChaine(ctx, [p[0][0] - 22 * tombe, p[0][1]], p[0], tombe, aube); } else peindreLaChaine(ctx, tete, p[0], 0, aube);
      for (let i = 1; i < p.length; i++) peindreLaChaine(ctx, p[i - 1], p[i], tombe, aube);
      const bas = fenetre(ms, CHAINE_ROMPUE + 60, CHAINE_ROMPUE + 420) ** 2;
      for (const [x, y] of p) peindreLeFer(ctx, [x, y + (672 - y) * bas], aube);
    });
  }

  // La brume du matin, qui détache les deux qui s'allient de ceux qui les regardent ; Sigmar, et le marteau là où il est.
  const brume = adoucie(fenetre(ms, GENOU - 1200, GENOU + 1200)) * (1 - 0.7 * adoucie(fenetre(ms, SEUL - 600, LEVE + 1000)));
  if (brume > 0) au(669.5, () => peindreLaBrume(ctx, vue, brume));
  if (seDonne(ms)) au(694, () => peindreLaRemise(ctx, T, DE + (ms - GENOU) * VITE, entier, { ...eclaire(700), lisere: ['#ffe9c0', 1] }, ([x, y]) => lueur(ctx, x, y, 60, '#8fd4ff', 0.3 * runes)));
  else {
    const corps = T.sigmar, aLui = ms >= PRISE, long = ms >= PRISE ? TETE : corps.arme!.auDessus;
    const objet = aLui ? marteau : ms < EPEE_CASSEE ? 'arme' as const : ms < LACHE ? morceau(epee, true) : undefined, qui = sigmar(T, ms, objet);
    const { ou, angle } = aLui ? { ou: mainEnScene(corps, qui.place, qui.allure, 1), angle: 0 } : leRepos(T);
    const tete: Point = aLui ? surLArme(corps, qui.place, qui.allure, 25) : [ou[0] + Math.sin(angle) * 25 * HOMME, ou[1] - Math.cos(angle) * 25 * HOMME];
    /** Au sol, il est couché en avant de Sigmar, comme quand il le prend : il ne passe pas d'un côté à l'autre de ses jambes. */
    if (!aLui) au(695, () => { lueur(ctx, ...tete, 96, '#8fd4ff', 0.55 * runes); pose(ctx, marteau, ou, angle, HOMME); });
    au(694, () => {
      if (aLui) lueur(ctx, ...tete, 130, '#8fd4ff', 0.8 * runes);
      if (ms > CONTACT - 200 && ms < COUP + 900 && (ms < EPEE_CASSEE || aLui)) peindreLeSillage(ctx, corps, ms, (t) => sigmar(T, t), long, aLui ? '#a9e0ff' : '#dfe6f2');
      joue(corps, qui, 0.5);
      if (aLui) lueur(ctx, ...tete, 46, '#c9ecff', 0.6 * runes);
    });
    /** Le bout de sa lame s'envole ; plus tard, il lâche ce qu'il en a gardé. */
    const volent = [[EPEE_CASSEE, CASSURE, 270, 560, morceau(epee, false), 9.4], [LACHE, 0, 130, 40, morceau(epee, true), 2.6 + 2 * Math.PI]] as const;
    for (const [quand, loin, dx, haut, bout, tours] of volent) if (ms >= quand) {
      const s = fenetre(ms, quand, quand + (haut > 200 ? 750 : 420)), a = sigmar(T, quand - 1), [x, y] = surLArme(corps, a.place, a.allure, loin);
      au(s === 1 ? 700 : quand === LACHE ? 640 : 720, () => pose(ctx, bout, [x + dx * s, y + (700 - y) * s ** 1.4 - haut * s * (1 - s)], -1.2 + s * tours, HOMME));
    }
  }

  // Vagraz.
  {
    const corps = T.vagraz, qui = vagraz(T, ms);
    au(ms < 18800 && ms > 14800 || ms > HACHE_PERDUE + 200 ? 690 : qui.place.y, () => {
      if (ms < HACHE_PERDUE && ms > 15700) peindreLeSillage(ctx, corps, ms, (t) => vagraz(T, t), corps.arme!.auDessus, '#e8d9c4');
      joue(corps, qui, 0.55);
    });
    if (ms >= PLANTEE[0] && ms < PLANTEE[1]) {
      const { place, allure } = vagraz(T, PLANTEE[0] - 1);
      au(705, () => { ctx.save(); ctx.beginPath(); ctx.rect(300, 300, 600, 432); ctx.clip(); pose(ctx, armeEnMain(corps, { nuit: [nuit[0], nuit[1] * 0.55] }), mainEnScene(corps, place, allure, 1), (allure.mains![1].angle ?? 0) + allure.penche!, CHEF); ctx.restore(); });
    }
    if (ms >= HACHE_PERDUE) {
      const s = fenetre(ms, HACHE_PERDUE, HACHE_PERDUE + 900), objet = armeEnMain(corps, { nuit }), a = vagraz(T, HACHE_PERDUE - 1), [x, y] = mainEnScene(corps, a.place, a.allure, 1);
      au(s < 1 ? 720 : 634, () => pose(ctx, objet, [x - 420 * s, y + (640 - y) * s - 1150 * s * (1 - s)], 0.7 - s * 9.5, CHEF));
    }
  }

  /** La charge se lit : ceux qui courent sont moins pris dans la nuit, puis la mêlée y retourne derrière le duel. */
  const melee = 1 - 0.55 * fenetre(ms, 12600, 13400) * (1 - fenetre(ms, 16000, 17400));

  // Les Unberogens : ils chargent derrière Sigmar, chacun son orc ; devant le chef, il est seul.
  T.unberogens.forEach((corps, i) => {
    const { x, arrive, y, orc, fin, aborde } = HOMMES[i], options = { echelle: HOMME, graine: i + 2, objet: 'arme' as const, visage: { colere: aube > 0.5 ? 0 : 0.9, ouvre: ms < arrive + 300 || ms > LEVE + 400 ? 0.8 : ms > COUP + 500 && ms < 28300 ? 0.6 : 0.1, sourire: 0.6 * fenetre(ms, ALLIANCE, ALLIANCE + 900) } as Mimique };
    /** Sa torche éclaire sa course ; jetée à `t`, elle brûle au sol devant lui jusqu'à l'aube. */
    const feuDe = (court: (ms: number) => EnScene, t: number) => {
      const { place, allure } = court(Math.min(ms, t)), s = fenetre(ms, t, t + 480), [x0, y0] = mainEnScene(corps, place, allure, 0), force = 1 - fenetre(ms, AUBE[0], AUBE[0] + 1500), X = x0 + 130 * s;
      if (force <= 0) return;
      au(600, () => { ctx.save(); ctx.translate(X, y); ctx.scale(1, 0.3); lueur(ctx, 0, 0, 230, '#ff9d52', 0.5 * force); ctx.restore(); });
      if (s > 0) au(s < 1 ? 700 : y + 6, () => { ctx.save(); ctx.globalAlpha = force; pose(ctx, torche(ms + 400 * i), [X, y0 + (y - y0) * s ** 1.6 - 160 * s * (1 - s)], 0.3 + 1.15 * s, HOMME); ctx.restore(); });
    };
    let qui: EnScene;
    if (ms < 29600) {
      const { mort } = ORCS[orc], vainqueur = Math.max(COUP + 300, mort < Infinity ? mort + 750 : COUP + 1000), ou = { x, sens: 1, echelle: HOMME } as const, role = i === PERCUTE ? 'recoit' : 'porte', court = (t: number) => enMarche(corps, t, [[arrive - 1300 / CHARGE, x - 1300], [arrive, x]], [y, HOMME], 'arme', { penche: 0.36 + 0.08 * (i % 3), hoche: -0.2, traine: 0.6, visage: options.visage }, i % 2 ? 'brandit' : 'charge', PORTEURS.has(i) ? torche(t + 400 * i) : undefined), choc = assaut(aborde, role, arrive, { ...ou, elan: CHARGE }).slice(1);
      qui = charger(corps, ms, court, choc, [...duel(suiteDe(i), true, [arrive + REPREND, Math.min(mort - 700, COUP + 700)], ou), ...(TUEURS.has(i) ? tuer(mort, x, 1) : []),
        [vainqueur, x, 'garde'], [vainqueur + 600, x, 'debout', 'doux', { arme: [12, 0.94, 8], hoche: -8 }], [28300, x, 'debout', 'doux', { arme: [12, 0.94, 8], hoche: -8 }], [29000, x, 'debout', 'doux', A_L_EPAULE]], y, { ...options, aDeux: i ? 0 : fenetre(ms, arrive - 500, arrive - 300) * (1 - fenetre(ms, COUP + 500, COUP + 900)) });
      if (PORTEURS.has(i)) feuDe(court, choc[0][0]);
    } else qui = ms < 33500 ? enMarche(corps, ms, [[29600, x], [33200, fin]], [y, HOMME], 'arme', { visage: options.visage }, 'epaule') : enJeu(corps, ms, [[33500, fin, 'debout', 'doux', A_L_EPAULE], [LEVE + (i % 4) * 130, fin, 'debout', 'doux', A_L_EPAULE], [LEVE + 700 + (i % 4) * 130, fin, 'debout', 'doux', { arme: [52, 0.98, 12], hoche: -10 }]], y, options);
    au(y, () => joue(corps, qui, melee));
  });

  // Les orcs : ils festoient, se battent, tombent ; le dernier fuit à la mort de son chef.
  T.orcs.forEach((corps, i) => {
    const { feu, x, y, mort, sens } = ORCS[i], fuit = i === 0 && ms > COUP + 1000;
    if (i === 5 && ms < 7300) { const { qui } = meneur(T, ms); au(qui.place.y, () => joue(corps, qui)); return; }
    if (fuit && ms > 29400) return;
    const joie = (ms > 5400 && ms < 10700 || ms > 12200) && i !== 5, visage: Mimique = ms > mort + 300 ? { clos: 1, ouvre: 0.05 } : fuit || ms > mort ? { colere: -1, ouvre: 0.6 } : { colere: 0.6, ouvre: joie ? 0.5 + 0.4 * Math.sin(ms / 150 + i) : ms > 11200 && ms < 15600 ? 0.8 : 0.2 };
    const options = { echelle: ORC, objet: ms < mort ? 'arme' as const : undefined, graine: i, visage }, face = LANCE + 420 + (i % 5) * 60, contre = HOMMES.findIndex((h) => h.orc === i), choc = contre < 0 ? CONTACT : HOMMES[contre].arrive, part = i === 1 ? LANCE - 300 : choc - 150 - (feu - x) / COURSE_D_ORC;
    let qui: EnScene;
    if (fuit) qui = enMarche(corps, ms, [[COUP + 1000, x], [29400, -330]], [y - 26, ORC], null, { penche: 0.2, visage });
    else if (i === 1 && ms > part) qui = enJeu(corps, ms, [[part, x, 'garde'], ...mourir(mort, x, sens)], y, { ...options, versLaGauche: true });
    else if (ms > part) {
      const ou = { x, sens: -1, echelle: ORC } as const, role = contre === PERCUTE ? 'porte' : 'recoit', court = (t: number) => enMarche(corps, t, [[part, feu], [choc - 150, x]], [y, ORC], 'arme', { versLaGauche: true, penche: 0.36, hoche: -0.2, visage }, i % 3 ? 'brandit' : 'charge');
      qui = charger(corps, ms, court, contre < 0 ? [[choc - 200, x + 18, 'garde']] : assaut(HOMMES[contre].aborde, role, choc, { ...ou, elan: COURSE_D_ORC }).slice(0), [...(contre < 0 ? [] : duel(suiteDe(contre), false, [choc + REPREND, Math.min(mort - 700, COUP + 700)], ou)), ...(mort < Infinity ? mourir(mort, x, sens) : [])], y, { ...options, versLaGauche: true });
    }else {
      const saute = joie ? Math.abs(Math.sin(ms / 240 + i)) : 0, garde = adoucie(fenetre(ms, face, face + 500));
      const a: Allure = { quart: 0.5 + 0.4 * garde, versLaGauche: feu > FEU[0] || ms > face + 100, souffle: souffle(i * 2), visage, penche: 0.03 * Math.sin(ms / 480 + i) + 0.1 * garde, plie: 0.12 * saute + 0.1 * garde };
      qui = { place: { x: feu, y, echelle: ORC }, allure: { ...a, mains: joie ? [{ ou: portee(corps, 0, -0.3, 0.7 - 0.2 * saute, 0.4) }, { ou: portee(corps, 1, 0.4, -0.45 - 0.2 * saute, 0.4), tient: 'arme', angle: 0.1 + 0.2 * saute }] : porter(corps, a, [null, ['garde', 'arme']]) } };
    }
    au(qui.place.y, () => {
      joue(corps, qui, melee);
      if (i !== 1 || ms < LANCE - 420) return;
      const { place, allure: a } = qui, [X, Y] = [place.x + (a.bassin?.[0] ?? 0) * -ORC, y + (corps.hanche + (a.bassin?.[1] ?? 0)) * ORC], penche = -(a.penche ?? 0), d = 9 * ORC, but: Point = [X + Math.sin(penche) * d, Y - Math.cos(penche) * d], u = fenetre(ms, LANCE - 420, LANCE);
      lance(ctx, [but[0] - 560 * (1 - u), but[1] - 40 * (1 - u)], 0.12 + (u < 1 ? 0 : penche), aube);
    });
  });

  peindreLeFond(ctx, vue, aube, ms);
  peindreLeSol(ctx, vue, aube, feu);
  peindreLeCamp(ctx, aube);
  for (const [, f] of plans.sort((a, b) => a[0] - b[0])) f();
  for (const e of (lesEclats ??= eclatsDe(T))) e(ctx, ms);
}
/** L'instant où Sigmar lâche ce qui lui reste d'épée. */
const LACHE = 23050;

/** L'orc qui tire la file : il marche en tête, passe la chaîne à l'anneau du pieu, puis rejoint les siens. */
function meneur(T: Troupe, ms: number): { qui: EnScene; main: Point } {
  const corps = T.orcs[5], y = 652, tend = { ...AU_PAS, libre: [206, 0.94] } as const, visage: Mimique = { colere: 0.7, ouvre: ms < 4300 ? 0.3 : 0 };
  const traine = (q: EnScene): EnScene => ({ ...q, allure: { ...q.allure, mains: [{ ou: portee(corps, 0, -0.5, 0.78, 1) }, q.allure.mains![1]] } });
  const qui = ms < 4300 ? traine(enMarche(corps, ms, [[-900, 1132], [4000, 772]], [y, ORC], 'arme', { versLaGauche: true, visage, penche: 0.12 }))
    : ms < 5400 ? mainsSur(corps, enJeu(corps, ms, [[4300, 772, 'debout', 'doux', tend], [ENCHAINES - 100, 772, 'baisse', 'doux', { penche: 24, bassin: [0, 0.3] }], [ENCHAINES + 100, 772, 'baisse', 'doux', { penche: 24, bassin: [0, 0.3] }], [5400, 772, 'debout', 'doux', AU_PAS]], y, { echelle: ORC, versLaGauche: true, demiTour: 4460, objet: 'arme', visage }), [{ ou: ANNEAU, angle: 0, part: adoucie(fenetre(ms, 4500, ENCHAINES - 60)) * (1 - adoucie(fenetre(ms, ENCHAINES + 60, 5200))) }, null])
    : enMarche(corps, ms, [[5400, 772], [7100, ORCS[5].feu]], [y, ORC], 'arme', { visage });
  if (ms > 5400) qui.place.y = y + (ORCS[5].y - y) * fenetre(ms, 5400, 7100);
  return { qui, main: mainEnScene(corps, qui.place, qui.allure, 0) };
}

/** Une lance dont la pointe est en `ou`, penchée de `angle` sous l'horizontale. */
function lance(ctx: Toile, [x, y]: Point, angle: number, aube: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  for (const [l, t] of [[8, '#1b120a'], [4.6, aube > 0.5 ? '#8a6440' : '#5b4038']] as const) { ctx.beginPath(); ctx.moveTo(-190, 0); ctx.lineTo(-20, 0); ctx.lineWidth = l; ctx.strokeStyle = t; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-22, -7); ctx.lineTo(-28, 0); ctx.lineTo(-22, 7); ctx.closePath(); ctx.fillStyle = '#b9bfca'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b120a'; ctx.stroke();
  ctx.restore();
}

type Eclats = ReturnType<typeof eclats>;
let lesEclats: readonly Eclats[] | undefined;
/** Les éclats de chaque choc, nés là où l'arme touche. */
const eclatsDe = (T: Troupe): readonly Eclats[] => {
  const pointe = (qui: EnScene, corps: Corps, loin: number) => surLArme(corps, qui.place, qui.allure, loin), epee = T.sigmar.arme!.auDessus, hache = T.vagraz.arme!.auDessus;
  return [
    ...HOMMES.filter(({ x, orc }) => x < ORCS[orc].x && x < 300).flatMap(({ x, y, arrive }, i) => [eclats(40 + i, arrive, [x + 52, y - 92], 12, '#ffe39a'), eclats(50 + i, arrive, [x + 40, y + 2], 16, '#4a3a36', true)]),
    eclats(3, CONTACT, pointe(sigmar(T, CONTACT), T.sigmar, epee * 0.7), 10, '#ffe39a'), eclats(7, CHAINE_ROMPUE, pointe(sigmar(T, CHAINE_ROMPUE), T.sigmar, epee * 0.8), 26, '#ffe39a'),
    eclats(31, BALAYE, [pointe(vagraz(T, BALAYE), T.vagraz, hache * 0.9)[0], 700], 26, '#4a3a36', true), eclats(23, TERRE, [pointe(vagraz(T, TERRE), T.vagraz, hache * 0.9)[0], 700], 26, '#4a3a36', true), eclats(5, 20220, pointe(sigmar(T, 20220), T.sigmar, epee), 14, '#ffe39a'),
    eclats(11, EPEE_CASSEE, pointe(sigmar(T, EPEE_CASSEE), T.sigmar, CASSURE), 34, '#fff2c0'), eclats(13, PRISE, pointe(sigmar(T, PRISE), T.sigmar, 0), 14, '#a9e0ff'),
    eclats(17, HACHE_PERDUE, pointe(sigmar(T, HACHE_PERDUE), T.sigmar, TETE * 0.8), 34, '#c9ecff'), eclats(19, COUP, pointe(sigmar(T, COUP), T.sigmar, TETE * 0.9), 44, '#c9ecff'), eclats(29, COUP + 2000, [300, 700], 18, '#4a3a36', true),
  ];
};

/** Au-dessus de qui tient sa place à `ms`, à `haut` unités de sa figurine. */
const auDessusDe = (qui: (ms: number) => EnScene, haut: number): Mots['sur'] => (ms, cadre) => { const { x, y, echelle } = qui(ms).place; return auCadre(cadre, suivre(ms, CAMERA), [x, y - haut * echelle]); };

/** La charge se joue au ralenti : on y suit Sigmar, de sa course à la hache du chef. */
const RALENTI = ralentir([[13000, 1], [13300, 0.62], [15000, 0.62], [15250, 0.5], [15600, 0.7], [16500, 0.78], [16900, 1]], DUREE);
export const SAUVETAGE_DU_ROI: Scene = RALENTI({
  dureeMs: DUREE, fixe: remise(9000),
  mots: [{ de: 500, a: 4200, texte: 'Quinze ans avant l’Empire.' }, { de: 5600, a: 9000, texte: 'Kurgan, haut roi des nains.', sur: auDessusDe((ms) => roi(troupe(), ms), 78) }, { de: 30400, a: 33800, texte: 'Sigmar avait quinze ans.', sur: auDessusDe((ms) => sigmar(troupe(), ms), 84) }, { de: ALLIANCE + 200, a: DUREE - 800, texte: 'Ainsi naquit l’alliance des hommes et des nains.' }],
  peindre(ctx, ms, cadre) {
    const [cx, cy, large] = suivre(ms, CAMERA), [dx, dy] = secousse(ms);
    peindre(ctx, ms, cadrer(ctx, cadre, [cx + dx, cy + dy, large]));
  },
});
