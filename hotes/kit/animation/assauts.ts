/**
 * LES ASSAUTS : ce que jouent l'un et l'autre quand un coup part, réglé sur l'instant où il touche. Une scène comme un combat
 * du jeu y prend ses coups. MyEdO/game#7981
 */
import { POSTURES, type NomDePosture, type Posture, type Rythme, type Temps } from './postures';

/** Un temps d'assaut : son instant depuis le choc, où il se tient depuis sa place, en unités de la figurine vers l'autre, sa
 *  posture, comment il y arrive. */
type Pas = readonly [ms: number, x: number, posture: NomDePosture, rythme?: Rythme, retouches?: Partial<Posture>];
/** Le pied avant part loin devant, l'autre ne quitte pas le sol. */
const UN_PAS_EN_AVANT = { fond: [0.92], pres: [-0.46, 0, 46], bassin: [0.46, 0.33] } as const;
/** Tout son poids suit le fer jusqu'en bas : le genou arrière touche presque le sol. */
const A_TERRE = { fond: [0.92], pres: [-0.46, 0, 70], bassin: [0.4, 0.44], penche: 46, hoche: -22, arme: [90, 1, 66] } as const;
/** Il se dresse sur ses jambes tendues, le talon arrière décollé : le coup vient du sol. */
const DRESSE = { fond: [0.44], pres: [-0.36, 0, 46] } as const;
/** Au bout de ce coup, il tient l'arme en l'air. */
const EN_HAUT = { ...DRESSE, arme: [84, 1.3, 14], torse: 1, bassin: [0.15, -0.1], penche: -20, hoche: 8 } as const;
/** En garde, les pieds plus près l'un de l'autre : il revient sans plonger à chaque pas. */
const PIEDS_SERRES = { fond: [0.24], pres: [-0.26, 0, 8] } as const;
/** Ramassé sur sa jambe arrière, l'arme couchée le long de lui ; puis fendu, le bras tendu dans son prolongement. */
const RECUEILLI = { fond: [0.34], pres: [-0.452], bassin: [-0.2, 0.16], penche: 2, hoche: 6, torse: -1.6, arme: [200, 0.76, 84], libre: [96, 0.8], quitte: 1, surLeFut: [26, 1] } as const;
const A_LA_POINTE = { ...UN_PAS_EN_AVANT, pres: [-0.572, 0, 46], bassin: [0.36, 0.2], penche: 6, hoche: -4, torse: 2, arme: [90, 1.12, 66], quitte: 1, surLeFut: [-20, 1] } as const;
interface Assaut { porte: readonly Pas[]; recoit: readonly Pas[] }
/** Il frappe de la tête, l'arme retenue derrière lui. */
const ARME_RETENUE = { fond: [0.62], pres: [-0.44, 0, 14], bassin: [0.3, 0.22], torse: 0.4, arme: [176, 0.74, 212], libre: [150, 0.8] } as const;
/** Un coup de haut en bas à bien plus petit que soi : il s'incline à peine, sa cible reste en vue. */
export const DE_HAUT = { fond: [0.62], pres: [-0.42, 0, 14], bassin: [0.2, 0.15], penche: 14, hoche: 14, arme: [122, 1, 98] } as const;
/** Avant de l'abattre, il bande tout le corps en arrière, et son arme avec lui. */
const TENDU = { penche: -25, bassin: [-0.3, 0.09], torse: -1.9 } as const;
export const ASSAUTS = {
  /** Un coup droit, paré. */
  taille: {
    porte: [[-620, 0, 'garde'], [-250, -1, 'elan'], [0, 2, 'fente', 'sec', UN_PAS_EN_AVANT], [130, 2, 'fente', 'doux', UN_PAS_EN_AVANT], [380, 2, 'suite', 'jete', UN_PAS_EN_AVANT], [760, 0, 'garde']],
    recoit: [[-220, 0, 'garde'], [-20, -1, 'pare', 'jete'], [130, -6, 'recule', 'jete'], [640, 0, 'garde']],
  },
  /** Un coup de pointe : la main de l'arme à la hanche, l'autre en avant sur la hampe, puis tout le corps derrière le fer. */
  estoc: {
    porte: [[-600, 0, 'garde'], [-270, -2, 'elan', 'doux', RECUEILLI], [-140, -2, 'elan', 'doux', RECUEILLI], [0, 3, 'fente', 'sec', A_LA_POINTE], [110, 3, 'fente', 'doux', A_LA_POINTE], [300, 3, 'fente', 'doux', { ...A_LA_POINTE, pres: [-0.572, 0, 34], bassin: [0.24, 0.16], arme: [100, 0.84, 66], penche: 6 }], [760, 0, 'garde']],
    recoit: [[-220, 0, 'garde'], [-20, -1, 'pare', 'jete'], [130, -6, 'recule', 'jete'], [640, 0, 'garde']],
  },
  /** Un grand coup de haut en bas, dont l'autre s'écarte. */
  grandCoup: {
    porte: [[-760, 0, 'garde'], [-620, 0, 'garde', 'doux', { arme: [98, 1, 30], bassin: [0.02, 0.12], penche: 12 }], [-480, -1, 'elanHaut', 'jete'], [-210, -2, 'elanHaut', 'doux', TENDU], [0, 3, 'abat', 'sec', { ...UN_PAS_EN_AVANT, arme: [60, 1, 40], penche: 34 }], [110, 3, 'abat', 'jete', A_TERRE], [330, 3, 'abat', 'doux', A_TERRE], [860, 0, 'garde']],
    recoit: [[-300, 0, 'garde'], [-60, -14, 'recule', 'jete'], [260, -14, 'garde'], [760, 0, 'garde']],
  },
  /** Un coup qui remonte et ouvre la garde. */
  remontant: {
    porte: [[-600, 0, 'garde'], [-260, 0, 'basse', 'doux', { fond: [0.44] }], [0, 8, 'remonte', 'sec', { ...DRESSE, bassin: [0.1, 0.04], penche: 8, arme: [104, 1.3, 52] }], [35, 8, 'remonte', 'doux', { ...DRESSE, bassin: [0.1, 0], penche: 4, arme: [100, 1.3, 40] }], [80, 9, 'remonte', 'jete', { ...DRESSE, arme: [90, 1.3, 26], torse: 1, bassin: [0.1, -0.1], penche: -12 }], [150, 9, 'remonte', 'jete', { ...DRESSE, arme: [82, 1.3, 6], bassin: [0.18, -0.15], penche: -24, hoche: 10, torse: 1 }], [270, 9, 'remonte', 'doux', EN_HAUT], [420, 9, 'remonte', 'doux', EN_HAUT], [700, 9, 'garde', 'doux', { ...DRESSE, pres: [-0.22, 0, 24] }], [1100, 0, 'garde']],
    recoit: [[-200, 0, 'garde'], [-20, 0, 'pare', 'jete'], [150, -8, 'ouvert', 'jete'], [340, -9, 'ouvert'], [780, 0, 'garde']],
  },
  /** Un coup à qui se tient derrière lui, plus loin que lui de qui regarde ; à qui se tient devant. */
  versLeFond: {
    porte: [[-600, 0, 'garde'], [-230, 0, 'elanHaut'], [0, 3, 'versLeFond', 'sec'], [170, 3, 'versLeFond'], [700, 0, 'garde']],
    recoit: [[-200, 0, 'garde'], [-20, 0, 'pare', 'jete'], [150, -5, 'plie', 'jete'], [340, -6, 'plie'], [780, 0, 'garde']],
  },
  versNous: {
    porte: [[-600, 0, 'garde'], [-230, 0, 'elanHaut'], [0, 3, 'versNous', 'sec'], [170, 3, 'versNous'], [700, 0, 'garde']],
    recoit: [[-200, 0, 'garde'], [-20, 0, 'pare', 'jete'], [150, -5, 'plie', 'jete'], [340, -6, 'plie'], [780, 0, 'garde']],
  },
  /** Un coup de pied au ventre, qui repousse. */
  pied: {
    porte: [[-720, 0, 'garde'], [-400, 5, 'garde', 'doux', { pres: [-0.14, 0, 6], bassin: [0.06, 0.08], penche: 12, torse: -0.4, arme: [196, 0.84, 206] }], [-190, 5, 'genouHaut', 'doux', { pres: [-0.14] }], [-120, 5, 'genouHaut', 'doux', { pres: [-0.14], penche: -14 }], [0, 5, 'coupDePied', 'sec', { pres: [-0.14, 0, 16], bassin: [0.16, 0.02] }], [90, 5, 'coupDePied', 'doux', { pres: [-0.14, 0, 16], bassin: [0.18, 0.03] }], [220, 5, 'genouHaut', 'vole', { pres: [-0.14, 0, 8], bassin: [0.08, 0.06], penche: -4 }], [390, 5, 'garde', 'jete', { fond: [0.6], pres: [-0.14, 0, 16], bassin: [0.24, 0.16], penche: 14, hoche: -6, arme: [184, 0.84, 176] }], [500, 5, 'garde', 'doux', { fond: [0.6], pres: [-0.14, 0, 14], bassin: [0.22, 0.14], penche: 12, arme: [184, 0.84, 176] }], [900, 0, 'garde']],
    recoit: [[-140, 0, 'garde'], [70, -3, 'plie', 'jete'], [330, -18, 'recule', 'jete'], [900, 0, 'garde']],
  },
  /** Il s'élance, quitte le sol et retombe avec son arme ; l'autre plie dessous. */
  bond: {
    porte: [[-840, -16, 'garde'], [-540, -16, 'ramasse'], [-420, -16, 'ramasse', 'doux', { bassin: [-0.06, 0.41] }], [-300, -12, 'bond', 'vole', { fond: [0.4, 0.1, -8], pres: [-0.6, 0, 62], bassin: [0.12, -0.06], penche: 14, arme: [268, 0.98, 238] }], [-190, -7, 'bond', 'vole', { arme: [324, 1, 254] }], [-90, -1, 'bond', 'vole', { fond: [0.6, 0.34, -10], pres: [-0.44, 0.36, 66], bassin: [0.12, -0.26], penche: -4, arme: [362, 1, 338] }], [0, 7, 'abat', 'sec', { bassin: [0.42, 0.24], penche: 30, arme: [430, 1, 426] }], [85, 7, 'abat', 'jete', { bassin: [0.44, 0.46], penche: 46, arme: [434, 1, 432] }], [279, 7, 'abat', 'doux', { arme: [430, 1, 426] }], [280, 7, 'abat'], [840, 0, 'garde']],
    recoit: [[-260, 0, 'garde'], [-30, 0, 'pare', 'jete'], [170, -4, 'genou', 'tombe'], [560, -4, 'genou'], [1000, 0, 'garde']],
  },
  /** Il le percute de l'épaule et l'enlève du sol. */
  epaule: {
    porte: [[-560, 0, 'garde'], [-210, -15, 'baisse', 'doux', { pres: [-0.54], fond: [0.3], bassin: [-0.28, 0.3], penche: 18, hoche: -4, torse: -1.4, arme: [206, 0.8, 232], libre: [120, 0.6] }], [-150, -15, 'baisse', 'doux', { pres: [-0.54, 0, 10], fond: [0.3], bassin: [-0.26, 0.34], penche: 24, hoche: -8, torse: -0.8, arme: [206, 0.8, 232], libre: [120, 0.6] }], [-70, -8, 'epaulee', 'vole', { fond: [0.44, 0.1, -10], pres: [-0.6, 0, 62], penche: 36, hoche: -30, torse: 1.5, bassin: [0.36, 0.24], arme: [184, 0.92, 224] }], [0, 18, 'epaulee', 'jete', { fond: [0.36], pres: [-0.86, 0, 60], penche: 45, hoche: -52, torse: 4.4, bassin: [0.86, 0.3], arme: [160, 0.96, 206] }], [55, 18.6, 'epaulee', 'jete', { fond: [0.345], pres: [-0.86, 0, 60], penche: 48, hoche: -56, torse: 4.6, bassin: [0.89, 0.37], arme: [160, 0.96, 206] }], [185, 17.2, 'epaulee', 'doux', { fond: [0.379], pres: [-0.83, 0, 58], penche: 30, hoche: -14, torse: 1.4, bassin: [0.62, 0.28], arme: [164, 0.9, 196] }], [400, 16, 'epaulee', 'sec', { fond: [0.408], pres: [-0.56, 0, 44], penche: 18, hoche: -8, torse: 1, bassin: [0.12, 0.1], arme: [146, 0.8, 138] }], [660, 6, 'garde', 'jete', { ...PIEDS_SERRES, bassin: [0, 0.1] }], [940, 0, 'garde']],
    recoit: [[-160, 0, 'garde'], [20, 0, 'plie', 'jete'], [230, -18, 'projete', 'vole'], [430, -28, 'cede', 'vole'], [700, -28, 'genou'], [1240, 0, 'garde']],
  },
  cornes: {
    porte: [
      [-560, 0, 'garde'],
      [-340, -3, 'baisse', 'doux', { ...ARME_RETENUE, bassin: [-0.22, 0.24], penche: 12, hoche: 28 }],
      [-190, -3, 'baisse', 'doux', { ...ARME_RETENUE, bassin: [-0.24, 0.34], penche: 28, hoche: 40 }],
      [0, 5, 'fente', 'sec', { ...ARME_RETENUE, ...UN_PAS_EN_AVANT, penche: 49, hoche: 32 }],
      [105, 5, 'fente', 'jete', { ...ARME_RETENUE, ...UN_PAS_EN_AVANT, penche: 46, hoche: 24 }],
      [245, 5, 'fente', 'jete', { ...ARME_RETENUE, ...UN_PAS_EN_AVANT, bassin: [0.36, 0.18], penche: 27, hoche: -12 }],
      [465, 2, 'baisse', 'doux', { ...ARME_RETENUE, bassin: [0.08, 0.16], penche: 16, hoche: -4 }],
      [780, 0, 'garde'],
    ],
    recoit: [[-160, 0, 'garde'], [35, 0, 'plie', 'jete'], [230, -8, 'recule', 'jete'], [780, 0, 'garde']],
  },
  /** Une morsure : la tête se rejette en arrière, plonge gueule ouverte, et secoue ce qu'elle tient. */
  gueule: {
    porte: [[-560, 0, 'garde'], [-330, -2, 'recule', 'doux', { ...ARME_RETENUE, bassin: [-0.26, 0.1], penche: -16, hoche: -22, pres: [-0.46] }], [-190, -2, 'recule', 'doux', { ...ARME_RETENUE, bassin: [-0.3, 0.12], penche: -20, hoche: -26, pres: [-0.46] }], [-80, 3, 'fente', 'doux', { ...ARME_RETENUE, penche: 16, hoche: -24 }], [0, 5, 'fente', 'sec', { ...ARME_RETENUE, penche: 40, hoche: 4 }], [90, 5, 'fente', 'jete', { ...ARME_RETENUE, penche: 44, hoche: 20 }], [190, 5, 'fente', 'doux', { ...ARME_RETENUE, penche: 38, hoche: -6 }], [290, 5, 'fente', 'doux', { ...ARME_RETENUE, penche: 42, hoche: 14 }], [760, 0, 'garde']],
    recoit: [[-160, 0, 'garde'], [20, 0, 'plie', 'jete'], [340, -4, 'plie'], [780, 0, 'garde']],
  },
} as const satisfies Record<string, Assaut>;
export type NomDAssaut = keyof typeof ASSAUTS;

/** Une arme qui tombe au bout du bras, l'autre main au ventre. */
const LE_SOUFFLE_COUPE = { arme: [152, 0.84, 118], libre: [166, 0.56], bassin: [-0.34, 0.18] } as const;
/** Assis, appuyé sur sa main libre posée derrière lui. */
const ADOSSE = { bassin: [-0.22, 0.77], pres: [0.42], penche: -32, hoche: 32, arme: [118, 0.8, 122], libre: [240, 0.97] } as const;
/** Sur un coude, il cherche le sol de sa main. */
export const SUR_UN_COUDE = { bassin: [-0.22, 0.8], penche: -62, hoche: 40, fond: [0.52, 0, -30], pres: [0.34], arme: [150, 0.9, 152], libre: [255, 0.72] } as const;
/** Assis, sa main toujours au sol derrière lui, il ramène ses pieds sous lui. */
const SE_POUSSE = { ...ADOSSE, fond: [0.46], pres: [0.12, 0, 16], bassin: [-0.22, 0.75], penche: -29, hoche: 28 } as const;
/** Il prend son élan en arrière, puis son buste passe devant, sa main poussant encore du sol. */
const S_ELANCE = { ...SE_POUSSE, penche: -35, hoche: 32 } as const, PENCHE = { ...SE_POUSSE, bassin: [-0.2, 0.75], penche: 6, hoche: 12, arme: [116, 0.8, 84], libre: [214, 1.14] } as const, BASCULE = { fond: [0.45], pres: [0.12, 0, 16], bassin: [-0.02, 0.54], penche: 30, hoche: 4, arme: [116, 0.8, 70], libre: [196, 1.14] } as const;
/** Il jette son buste en avant : ses reins décollent, son genou arrière passe sous lui, sa main pousse sur son genou avant. */
const DECOLLE = { fond: [0.44], pres: [-0.24, 0.02, 60], bassin: [0.1, 0.34], penche: 36, hoche: 10, arme: [118, 0.8, 60], libre: [120, 0.92] } as const;
/** Un genou à terre, la tête basse, il reprend son souffle. */
const UN_GENOU = { fond: [0.44], pres: [-0.4, 0, 84], bassin: [0.08, 0.37], penche: 28, hoche: 12, arme: [122, 0.8, 60], libre: [108, 0.84] } as const;
/** Il se dresse sur sa jambe avant, son pied arrière encore en pointe. */
const SE_DRESSE = { fond: [0.42], pres: [-0.2, 0, 42], bassin: [0.14, 0.24], penche: 24, hoche: -8, arme: [118, 0.8, 54], libre: [112, 0.8] } as const;
/** Saisi, sa main libre ouverte devant son visage. */
const SE_COUVRE = { pres: [-0.598, 0, 30], libre: [72, 0.74], bassin: [-0.32, 0.22] } as const;
/** La tête dans les épaules, tassé derrière sa main. */
const TASSE = { ...SE_COUVRE, bassin: [-0.38, 0.35], penche: 8, hoche: 30, torse: 1.6, libre: [60, 0.74] } as const;
/** Ce dont le secoue chaque battement de 75 ms : deux accès, deux accalmies. */
const SECOUSSES = [1, -0.9, 0.7, -1, 0.5, -0.2, 0.1, 0.9, -1, 0.8, -0.5, 0.2] as const;
/** Il tremble depuis `t0` : son arme, sa main, ses épaules et sa tête. */
const tremble = (t0: number): Pas[] => SECOUSSES.map((a, i) => [t0 + 75 * (i + 1), -8, 'effraye', 'doux', { ...TASSE, bassin: [-0.38 + 0.02 * a, 0.35 + 0.02 * a], penche: 8 + 3.5 * a, hoche: 30 - 5 * a, torse: 1.6 + 0.9 * a, arme: [146 + 7 * a, 0.6, 112 + 10 * a], libre: [60 + 7 * a, 0.74] }]);
/** Un pas en arrière, dressé : ses jambes le repoussent, le talon arrière décollé, le ventre rentré, le bras libre qui le balance. */
const EN_RETRAIT = { fond: [0.26, 0, -9], pres: [-0.42], bassin: [-0.36, 0.09], torse: -0.6, arme: [116, 0.86, 84], libre: [74, 0.9] } as const;
/** Il voit venir le coup : les genoux qui plient, le poids sur le pied avant, prêt à se détendre. */
const AUX_AGUETS = { bassin: [0.1, 0.28], penche: 24, hoche: -14, pres: [-0.5, 0, 20], arme: [120, 0.76, 34], libre: [128, 0.7] } as const;
/** L'arme portée au-devant du coup, les semelles à plat. */
const TIENT_BON = { arme: [74, 1.06, 22], fond: [0.44], pres: [-0.5], bassin: [-0.06, 0.14] } as const;
/** Le coup le casse en arrière avant de l'enlever : la tête et le bras libre en retard, les pieds encore plantés. */
const PLIE_SOUS_LE_COUP = { fond: [0.44], pres: [-0.5, 0, 4], bassin: [-0.19, -0.02], penche: 18, hoche: 20, torse: -0.8, arme: [86, 0.98, 64], libre: [80, 1.04] } as const;
/** Ce que joue qui reçoit un coup, selon ce qu'il en advient, quel que soit l'assaut. */
export const RECEPTIONS = {
  /** Il plie dessous, recule courbé, son arme ramenée contre lui, et revient en garde. */
  touche: [
    [-200, 0, 'garde'], [0, 0, 'garde'],
    [65, 0, 'plie', 'jete', { fond: [0.44], pres: [-0.5], bassin: [-0.22, 0.23], penche: 19, hoche: -12, gardeDuBras: 0.88, arme: [108, 0.9, 35], libre: [135, 0.7] }],
    [145, 0, 'plie', 'vole', { fond: [0.44], pres: [-0.62, 0.11, 18], bassin: [-0.29, 0.32], penche: 36, hoche: 8, gardeDuBras: 0.62, arme: [124, 0.88, 72], libre: [148, 0.59] }],
    [235, 0, 'plie', 'vole', { ...LE_SOUFFLE_COUPE, gardeDuBras: 0.34, fond: [0.44], pres: [-0.79], bassin: [-0.42, 0.36], penche: 43, hoche: 24 }],
    [370, 0, 'plie', 'doux', { ...LE_SOUFFLE_COUPE, fond: [0.44], pres: [-0.79], bassin: [-0.38, 0.26], penche: 29, hoche: 20 }],
    [570, 0, 'plie', 'doux', { ...LE_SOUFFLE_COUPE, fond: [0.44], pres: [-0.79, 0, 12], bassin: [-0.12, 0.24], penche: 23, hoche: 6, arme: [140, 0.76, 91] }],
    [710, 0, 'garde', 'vole', { pres: [-0.63, 0.12, 19], bassin: [0.04, 0.17], penche: 19, hoche: -6, arme: [128, 0.75, 66] }],
    [840, 0, 'garde', 'vole', { bassin: [0.03, 0.14], penche: 14, arme: [116, 0.81, 40] }],
    [1040, 0, 'garde', 'doux', { bassin: [-0.02, 0.05], penche: 7 }], [1240, 0, 'garde'],
  ],
  /** Il plie sous le coup, décolle, rebondit sur le dos, y glisse et se relève où il est. */
  critique: [[-160, 0, 'garde'], [0, 0, 'garde'], [55, -1, 'plie', 'jete', { ...PLIE_SOUS_LE_COUP, bassin: [-0.19, 0.18] }], [100, -4, 'plie', 'doux', { ...PLIE_SOUS_LE_COUP, fond: [0.4, 0.03, -10], pres: [-0.45, 0, 4], bassin: [-0.27, 0.24], penche: 22 }], [220, -24, 'projete', 'vole', { bassin: [-0.42, -0.04], penche: 8, hoche: 36, fond: [0.5, 0.42, -20], pres: [0.22, 0.44, -10], arme: [92, 1.12, 84], libre: [86, 1.12] }], [290, -34.7, 'projete', 'vole', { bassin: [-0.41, 0], penche: -17, hoche: 36, fond: [0.6, 0.46, -31], pres: [0.31, 0.47, -18], arme: [87, 1.12, 76], libre: [79, 1.12] }], [370, -46.6, 'projete', 'vole', { bassin: [-0.4, 0.17], penche: -40, hoche: 36, fond: [0.72, 0.5, -44], pres: [0.42, 0.5, -28], arme: [80, 1.12, 66], libre: [70, 1.12] }], [440, -60.4, 'projete', 'vole', { bassin: [-0.3, 0.46], penche: -56, hoche: 30, fond: [0.69, 0.55, -47], pres: [0.39, 0.5, -20], arme: [80, 1.1, 59], libre: [68, 1.1] }], [500, -73, 'surLeDos', 'vole', { bassin: [-0.2, 0.8], penche: -70, hoche: 24, fond: [0.66, 0.6, -50], pres: [0.36, 0.5], arme: [80, 1.06, 50], libre: [66, 1.06] }], [540, -83.5, 'surLeDos', 'vole', { bassin: [-0.03, 0.85], penche: -86, hoche: 6, fond: [0.78, 0.46, -50], pres: [0.46, 0.36], arme: [112, 1, 92], libre: [108, 1] }], [595, -90, 'surLeDos', 'vole', { bassin: [-0.03, 0.62], penche: -92, hoche: 20, fond: [0.76, 0.34, -44], pres: [0.44, 0.26], arme: [142, 1, 134], libre: [140, 1] }], [625, -94, 'surLeDos', 'vole', { bassin: [-0.03, 0.62], penche: -90, hoche: 8, fond: [0.77, 0.44, -46], pres: [0.44, 0.36], arme: [156, 1, 148], libre: [156, 0.98] }], [680, -100, 'surLeDos', 'vole', { bassin: [-0.03, 0.85], penche: -80, hoche: -14, fond: [0.77, 0.4, -46], pres: [0.44, 0.32] }], [740, -107.5, 'surLeDos', 'vole', { bassin: [-0.03, 0.83], hoche: 12, fond: [0.71, 0.2, -42], pres: [0.42, 0.12] }], [810, -115, 'surLeDos', 'vole', { bassin: [-0.03, 0.78], penche: -81, hoche: -2, fond: [0.71, 0.1, -42] }], [880, -121, 'surLeDos', 'vole', { bassin: [-0.03, 0.83] }], [1010, -129, 'surLeDos', 'vole'], [1140, -133, 'surLeDos', 'vole'], [1260, -134, 'surLeDos', 'jete'], [1480, -134, 'surLeDos'], [1680, -134, 'surLeDos', 'doux', { hoche: 36, penche: -80, libre: [214, 0.76] }], [1960, -126, 'assis', 'doux', SUR_UN_COUDE], [2260, -126, 'assis', 'doux', ADOSSE], [2360, -126, 'assis', 'doux', SE_POUSSE], [2480, -126, 'assis', 'doux', S_ELANCE], [2690, -126, 'assis', 'tombe', PENCHE], [2870, -126, 'assis', 'vole', BASCULE], [3040, -126, 'accroupi', 'vole', DECOLLE], [3220, -126, 'genou', 'jete', UN_GENOU], [3380, -126, 'genou', 'doux', { ...UN_GENOU, penche: 33, hoche: 24 }], [3640, -125, 'accroupi', 'tombe', SE_DRESSE]],
  pare: [[-420, 0, 'garde'], [-190, 0, 'garde', 'doux', { arme: [140, 0.62, 58], penche: 16, hoche: -10, bassin: [-0.06, 0.2], torse: -0.4 }], [-90, 0, 'garde', 'doux', { arme: [142, 0.6, 60], penche: 17, hoche: -11, bassin: [-0.06, 0.22], torse: -0.5 }], [0, 0, 'pare', 'jete', TIENT_BON], [130, 0, 'pare', 'jete', { arme: [88, 0.76, 2], penche: -20, bassin: [-0.3, 0.16], hoche: 18, fond: [0.44], pres: [-0.5] }], [240, -4, 'pare', 'doux', { arme: [88, 0.8, 10], penche: -14, bassin: [-0.2, 0.1], hoche: 12, fond: [0.536], pres: [-0.5] }], [430, -3, 'pare', 'jete', { arme: [70, 1, 34], penche: 8, bassin: [-0.02, 0.1], hoche: -4, fond: [0.512], pres: [-0.524, 0, 8] }], [580, -2, 'garde', 'doux', { arme: [82, 0.92, 34], penche: 8, fond: [0.488], pres: [-0.548, 0, 10] }], [920, 0, 'garde']],
  /** Il s'écarte du coup. */
  manque: [[-440, 0, 'garde'], [-310, 0, 'garde', 'doux', AUX_AGUETS], [-210, 0, 'garde', 'doux', AUX_AGUETS], [-85, -22, 'recule', 'jete', { ...EN_RETRAIT, penche: -39 }], [170, -22, 'recule', 'doux', { ...EN_RETRAIT, penche: -24, hoche: 18 }], [300, -22, 'recule', 'doux', { ...EN_RETRAIT, penche: -12, hoche: 8 }], [480, -12, 'garde', 'doux', { fond: [0.43], pres: [-0.7, 0, 24], bassin: [0, 0.05] }], [650, -5, 'garde', 'doux', { fond: [0.263], pres: [-0.52, 0, 10], bassin: [0, 0.05] }], [860, 0, 'garde']],
} as const satisfies Record<string, readonly Pas[]>;
/** Le trait rejette sa tête, puis son épaule. Le fer retombe quand il se reprend sur la jambe arrière. */
export const TOUCHE_A_DISTANCE = [
  RECEPTIONS.touche[0], RECEPTIONS.touche[1],
  [52, 0, 'garde', 'vole', { hoche: -26, penche: 3, gardeDuBras: 1 }],
  [130, 0, 'garde', 'vole', { hoche: -12, penche: -21, torse: -0.85, bassin: [-0.11, 0.09], gardeDuBras: 0.82, arme: [96, 0.95, 48] }],
  [235, 0, 'garde', 'jete', { hoche: 9, penche: -26, torse: -1.1, bassin: [-0.24, 0.15], fond: [0.44, 0, -14], gardeDuBras: 0.46, arme: [106, 0.94, 76] }],
  [395, 0, 'garde', 'doux', { hoche: 19, penche: -9, torse: -0.62, bassin: [-0.18, 0.2], arme: [132, 0.91, 87] }],
  [620, 0, 'garde', 'doux', { hoche: 11, penche: 14, torse: 0.12, bassin: [-0.05, 0.15], arme: [124, 0.81, 57] }],
  [905, 0, 'garde', 'doux', { hoche: -6, penche: 6, bassin: [-0.03, 0.06] }],
  RECEPTIONS.touche[RECEPTIONS.touche.length - 1],
] as const satisfies readonly Pas[];
/** Relevé, il revient d'où le coup l'a enlevé, d'un pas lourd qui traîne d'abord, le fer bas, un pied toujours au sol. */
export const REVIENT = ([[240, -107, [-0.031], [-0.14, 0.05, 40], 0.08, 28], [510, -90, [-0.438, 0, 24], [0.335, 0, -6], 0.15, 27], [750, -70, [-0.05, 0.11, 30], [-0.144], 0.05, 20], [1000, -53, [0.407, 0, -5], [-0.551, 0, 32], 0.15, 23], [1230, -30, [-0.144], [-0.05, 0.11, 30], 0.05, 16], [1460, -14, [-0.527, 0, 26], [-0.165, 0, -4], 0.13, 18], [1660, -5, [0.06, 0.1, 14], [-0.381], 0.06, 12]] as const)
  .map(([t, x, fond, pres, bas, penche], i): Pas => [t, x, 'garde', 'vole', { fond, pres, bassin: [0.04, bas], penche, hoche: 12 - i, arme: [124 - 2 * i, 0.82, 66 - 3 * i], libre: [170 + (i % 2 ? 14 : -10), 0.84] }]).concat([[1890, 0, 'garde', 'jete']]);
/** Son cri poussé : les épaules tombent, l'arme pend au bout du bras. */
const A_BOUT_DE_SOUFFLE = { bassin: [-0.05, 0.16], penche: 21, hoche: 12, torse: 0.4, arme: [160, 0.92, 136], libre: [166, 0.9] } as const;
/** Il prend son souffle, courbé, rugit deux fois, la bouche ouverte pendant `RUGIT_MS`, puis respire. */
export const RAGE = [[0, 0, 'garde'], [260, 0, 'baisse', 'doux', { bassin: [-0.04, 0.24], penche: 30, fond: [0.4], pres: [-0.4, 0, 24] }], [330, 0, 'garde', 'doux', { fond: [0.4], pres: [-0.4, 0, 14], bassin: [-0.12, -0.02], penche: -16, hoche: 14, arme: [200, 0.86, 212], libre: [160, 0.7] }], [450, 0, 'rugit', 'jete'], ...[530, 580, 670, 735, 830, 900, 990, 1060].map((t, i): Pas => [t, 0, 'rugit', 'jete', i % 2 ? { penche: 8, hoche: -15, libre: [66, 0.6] } : { penche: -1, hoche: -24, bassin: [0.15, 0.18], libre: [60, 0.68] }]), [1330, 0, 'garde', 'doux', { ...A_BOUT_DE_SOUFFLE, bassin: [-0.04, 0.2], penche: 26, hoche: 16 }], [1540, 0, 'garde', 'doux', A_BOUT_DE_SOUFFLE], [1770, 0, 'garde', 'doux', { bassin: [-0.08, 0], penche: -5, hoche: 6, torse: -0.2, arme: [146, 0.86, 100], libre: [152, 0.8] }], [2120, 0, 'garde']] as const satisfies readonly Temps[];
/** Comment il se ramasse, son cri poussé, pour s'élancer. */
export const RAMASSE = ['garde', 'doux', { bassin: [0.12, 0.2], penche: 30, hoche: -14, fond: [0.42], pres: [-0.42, 0, 26], arme: [190, 0.9, 200], libre: [120, 0.7] }] as const;
export const RUGIT_MS = [330, 1150] as const;
/** Il encourage les siens : l'arme dressée d'un élan, puis secouée deux fois au-dessus de lui, la bouche ouverte comme quand il rugit. */
export const HARANGUE = [[0, 0, 'garde'], [220, 0, 'garde', 'doux', { bassin: [-0.04, 0.18], penche: 14, arme: [140, 0.76, 40] }], [400, 0, 'brandit', 'jete'], [560, 0, 'brandit', 'doux', { bassin: [0.06, 0.06], arme: [-4, 1.04, 8] }], [680, 0, 'brandit', 'jete'], [860, 0, 'brandit', 'doux', { bassin: [0.06, 0.06], arme: [-4, 1.04, 8] }], [980, 0, 'brandit', 'jete'], [1160, 0, 'brandit'], [1500, 0, 'garde']] as const satisfies readonly Temps[];
/** Son geste n'a rien donné : il baisse la tête et l'arme, soupire et se reprend. */
export const DEPIT = [[0, 0, 'garde'], [220, 0, 'garde', 'doux', { bassin: [-0.1, 0.06], penche: 12, hoche: 26, torse: 0.4, arme: [168, 0.9, 146], libre: [172, 0.86] }], [420, 0, 'garde', 'doux', { bassin: [-0.1, 0.09], penche: 14, hoche: 30, torse: 0.4, arme: [168, 0.92, 148], libre: [172, 0.88] }], [780, 0, 'garde']] as const satisfies readonly Temps[];
/** Penché sur une plaie, l'arme basse derrière lui, la main libre qui appuie ; la sienne, il la presse contre son ventre. */
const PANSE = { bassin: [0.06, 0.26], penche: 34, hoche: 14, fond: [0.42], pres: [-0.42, 0, 28], arme: [196, 0.8, 214], libre: [104, 0.98] } as const, SE_PANSE = { bassin: [-0.06, 0.2], penche: 22, hoche: 32, torse: 0.6, arme: [186, 0.82, 196], libre: [158, 0.5] } as const;
/** Il se penche et presse deux fois la plaie d'un autre, ou la sienne, puis se redresse. */
const presse = ({ bassin: [bx, by], ...q }: typeof PANSE | typeof SE_PANSE): Temps[] => [[0, 0, 'garde'], [220, 0, 'garde', 'doux', { ...q, bassin: [bx, by - 0.05], penche: q.penche - 6, libre: [q.libre[0] - 6, q.libre[1] * 0.86] }], [320, 0, 'garde', 'jete', { ...q, bassin: [bx, by] }], [430, 0, 'garde', 'doux', { ...q, bassin: [bx, by - 0.04], penche: q.penche - 4, libre: [q.libre[0] - 4, q.libre[1] * 0.92] }], [540, 0, 'garde', 'jete', { ...q, bassin: [bx, by] }], [780, 0, 'garde', 'doux', { ...q, bassin: [bx, by], hoche: q.hoche - 12 }], [1080, 0, 'garde']];
export const SOIGNE = { autre: presse(PANSE), soi: presse(SE_PANSE) } as const;
/** Il rompt : un pas en arrière, l'arme dressée entre lui et l'autre. */
export const ROMPT = [[0, 0, 'garde'], [90, 1, 'garde', 'doux', { bassin: [0.04, 0.2], penche: 14, arme: [112, 0.8, 34] }], [230, -5, 'pare', 'jete', { fond: [0.34, 0.08, -8], pres: [-0.6, 0, 24], bassin: [-0.2, 0.1], penche: -10, hoche: 6, arme: [84, 1, 14] }], [300, -5, 'pare', 'doux', { fond: [0.4], pres: [-0.56, 0, 16], bassin: [-0.18, 0.16], penche: -6, hoche: 4, arme: [84, 1, 14] }]] as const satisfies readonly Temps[];
/** Il plonge, roule sur lui-même et se relève en garde. */
export const ROULADE: readonly Temps[] = [
  [0, 0, 'garde'],
  [310, 0, 'baisse', 'doux', { fond: [0.44], pres: [-0.5, 0, 6], penche: 34, hoche: -10, bassin: [-0.14, 0.32], arme: [160, 0.7, 128], libre: [112, 0.7] }],
  [580, 4, 'baisse', 'tombe', { fond: [0.34], pres: [-0.5, 0, 46], penche: 98, hoche: 60, bassin: [0.3, 0.26], arme: [132, 0.62, 96], libre: [54, 0.78] }],
  [650, 4, 'baisse', 'vole', { fond: [0.34, 0, 26], pres: [-0.3, 0.05, 70], penche: 128, hoche: 114, bassin: [0.5, -0.1], arme: [112, 0.5, 134], libre: [26, 0.66] }],
  [780, 52, 'boule', 'vole', { tour: 0.17, bassin: [-0.1, 0.28], arme: [104, 0.42, 172] }],
  [845, 63, 'boule', 'vole', { tour: 0.32, arme: [104, 0.42, 172] }],
  [910, 75, 'boule', 'vole', { tour: 0.48, arme: [104, 0.42, 172] }],
  [990, 90, 'boule', 'vole', { tour: 0.68, hoche: 100, fond: [0.12], pres: [0.02], arme: [136, 0.6, 94] }],
  [1055, 99, 'baisse', 'vole', { tour: 0.85, fond: [0.24], pres: [0.04], penche: 78, hoche: 66, bassin: [-0.1, 0.46], arme: [146, 0.7, 34] }],
  [1150, 107.8, 'baisse', 'vole', { tour: 1, fond: [0.34], pres: [0.04, 0, 6], penche: 58, hoche: 16, bassin: [0, 0.38], arme: [150, 0.76, 40] }],
  [1220, 111.6, 'baisse', 'jete', { fond: [0.24], pres: [-0.06, 0, 14], penche: 46, bassin: [0.02, 0.3], arme: [150, 0.8, 44] }],
  [1590, 130, 'garde', 'doux'],
];
/** Le buste rejeté par la peur, l'arme qui baisse. */
const SURSAUT = { bassin: [-0.36, 0.08], hoche: 13, arme: [146, 0.8, 116] } as const;
/** Un instant figé : il a sauté sur ses pointes, les épaules hautes. */
const SAISI = { fond: [0.483, 0.03, 14], pres: [-0.425, 0.03, 24], bassin: [-0.05, -0.08], penche: -6, hoche: -8, torse: -1.4, arme: [112, 0.78, 58], libre: [70, 0.86] } as const;
/** La peur le prend : il sursaute, le buste rejeté en arrière sur ses pieds qui ne bougent pas, puis tremble derrière son
 *  arme. Son courage se brise : un sursaut, son arme lui tombe du bras, il s'effondre sur ses talons, se couvre la tête et y reste. */
export const EMOIS = {
  effroi: [[0, 0, 'garde'], [70, 0, 'effraye', 'jete', SAISI], [140, 0, 'effraye', 'doux', SAISI], [230, -1, 'effraye', 'jete', { ...SURSAUT, fond: [0.465], pres: [-0.537, 0.1, 10], bassin: [-0.05, 0.08], penche: -20, libre: [98, 0.96] }], [330, -3, 'effraye', 'vole', { ...SURSAUT, fond: [0.512], pres: [-0.693, 0.08, 6], bassin: [-0.05, 0.14], penche: -24, libre: [98, 0.96] }], [430, -5, 'effraye', 'vole', { ...SURSAUT, fond: [0.56], pres: [-0.713, 0, 20], bassin: [-0.05, 0.2], penche: -20, hoche: 16, libre: [96, 0.94] }], [530, -7, 'effraye', 'vole', { ...SURSAUT, fond: [0.357, 0.11, -6], pres: [-0.641, 0, 26], bassin: [-0.16, 0.24], penche: -14, hoche: 20, libre: [88, 0.88] }], [640, -8, 'effraye', 'vole', { ...SURSAUT, pres: SE_COUVRE.pres, bassin: [-0.3, 0.29], penche: -6, hoche: 26, libre: [74, 0.8] }], [860, -8, 'effraye', 'doux', TASSE], ...tremble(860), [1840, -8, 'effraye', 'doux', TASSE], [1960, -8, 'effraye', 'doux', { ...SE_COUVRE, bassin: [-0.36, 0.35], penche: 10, hoche: 24, libre: [150, 0.56] }], [2060, -8, 'effraye', 'doux', { ...SE_COUVRE, bassin: [-0.34, 0.33], penche: 8, hoche: 2, libre: [150, 0.6] }], [2180, -6, 'effraye', 'vole', { fond: [0.237, 0.11, 6], pres: [-0.616, 0, 36], bassin: [-0.12, 0.29], penche: 12, hoche: 0, torse: 0.6, arme: [146, 0.7, 104], libre: [150, 0.6] }], [2320, -3, 'garde', 'vole', { fond: [0.512], pres: [-0.649, 0, 44], bassin: [0, 0.25], penche: 14, arme: [128, 0.79, 70] }], [2430, -1, 'garde', 'vole', { fond: [0.465], pres: [-0.529, 0.09, 40], bassin: [0.04, 0.19], penche: 12, arme: [120, 0.82, 48] }], [2560, 0, 'garde', 'vole', { pres: [-0.471, 0, 10], bassin: [0.03, 0.12], arme: [112, 0.84, 34] }], [2660, 0, 'garde', 'jete', { arme: [102, 0.94, 18], penche: 12, bassin: [0.02, 0.11] }], [2860, 0, 'garde']],
  deroute: [[0, 0, 'garde'], [130, 0, 'effraye', 'jete', { ...SURSAUT, penche: -22, libre: [98, 0.96] }], [340, -9, 'effraye', 'doux', { ...SURSAUT, fond: [0.3], pres: [-0.62], penche: -14 }], [560, -14, 'effraye', 'doux', { penche: -10, hoche: 14, bassin: [-0.3, 0.2], arme: [158, 0.94, 104], libre: [110, 0.8] }], [760, -14, 'genou', 'tombe', { penche: -4, hoche: 20, bassin: [-0.2, 0.47], arme: [160, 0.9, 108], libre: [96, 0.6] }], [900, -14, 'prostre', 'doux', { penche: 22, hoche: 4, libre: [104, 0.7] }], [1080, -14, 'prostre', 'doux', { penche: 26, hoche: 8, libre: [100, 0.68] }], [1500, -8, 'prostre'], [1700, 0, 'prostre']],
} as const satisfies Record<string, readonly Pas[]>;
/** Un cri le secoue sans que la peur le tienne : il en a le sursaut, puis se remet en garde. */
export const TRESSAILLE = [...EMOIS.effroi.filter(([t]) => t <= 640), [980, 0, 'garde']] as const satisfies readonly Temps[];
/** Un cri passe sur lui sans l'ébranler : il rentre la tête et s'arc-boute, puis relève le menton, les bras ouverts, et se remet en garde. */
const FACE_AU_CRI = { fond: [0.5], pres: [-0.6, 0, 14], bassin: [0.02, 0.16], penche: 18, hoche: 18, arme: [116, 0.62, 34], libre: [84, 0.62] } as const, MENTON_HAUT = { fond: [0.34], pres: [-0.36], bassin: [0.04, -0.01], penche: -8, hoche: -14, arme: [148, 0.98, 116], libre: [132, 0.98] } as const;
export const BRAVE = [[0, 0, 'garde'], [110, 0, 'garde', 'jete', FACE_AU_CRI], [260, -2, 'garde', 'doux', { ...FACE_AU_CRI, penche: 13 }], [520, -1, 'garde', 'doux', FACE_AU_CRI], [740, 1, 'garde', 'jete', MENTON_HAUT], [1240, 1, 'garde', 'doux', { ...MENTON_HAUT, hoche: -10 }], [1560, 0, 'garde']] as const satisfies readonly Temps[];
/** Frappé alors qu'il gît : tout son corps sursaute et retombe. */
export const SOUBRESAUT = [[0, 0, 'surLeDos'], [70, 0, 'surLeDos', 'jete', { bassin: [-0.2, 0.7], penche: -64, hoche: -16, fond: [0.74, 0.16, -44], pres: [0.42, 0.12], arme: [150, 1, 150], libre: [160, 0.96] }], [230, 0, 'surLeDos', 'tombe'], [310, 0, 'surLeDos', 'jete', { bassin: [-0.2, 0.79], penche: -80 }], [440, 0, 'surLeDos', 'tombe'], [900, 0, 'surLeDos']] as const satisfies readonly Pas[];
/** Ce que devient sa garde tant que dure cet émoi : sa peur prise, il se bat ; brisé, il ne se relève pas. */
export const GARDE_DE: Record<keyof typeof EMOIS, NomDePosture> = { effroi: 'garde', deroute: 'prostre' };
/** L'instant où l'arme qu'il sort prend la place de celle qu'il range. */
export const CHANGE_MS = 290;
const A_LA_CEINTURE = { arme: [186, 0.6, 204], libre: [152, 0.56], hoche: 14, penche: 14, torse: -0.5 } as const;
const CHANGER = [[0, 0, 'garde'], [230, 0, 'garde', 'doux', A_LA_CEINTURE], [CHANGE_MS + 50, 0, 'garde', 'doux', A_LA_CEINTURE], [520, 0, 'garde', 'jete', { arme: [84, 0.98, 22], penche: 4 }], [760, 0, 'garde']] as const satisfies readonly Pas[];
const AU_DOS = { arme: [202, 0.18, -30], libre: [152, 0.56], quitte: 1, barre: 1, hoche: 10, penche: 7, torse: -0.5 } as const;
const HAMPE_LEVEE = { ...AU_DOS, arme: [108, 0.32, -24], penche: 2, hoche: 4, torse: 0.4 } as const;
const PRES_DE_LA_TAILLE = { ...A_LA_CEINTURE, arme: [186, 0.6, 48] } as const;
/** La main retrouve le manche derrière l'épaule, l'autre le rejoint devant lui. */
export function changerArme(rangeUneHampe: boolean, sortUneHampe: boolean): readonly Temps[] {
  if (!rangeUneHampe && !sortUneHampe) return CHANGER;
  return [
    CHANGER[0],
    [150, 0, 'garde', 'doux', rangeUneHampe ? HAMPE_LEVEE : PRES_DE_LA_TAILLE],
    [CHANGE_MS, 0, 'garde', 'doux', AU_DOS],
    [490, 0, 'garde', 'doux', sortUneHampe ? HAMPE_LEVEE : PRES_DE_LA_TAILLE],
    CHANGER[4],
  ];
}
export const CHUTE = [[0, 0, 'garde'], [60, 0, 'garde', 'vole', { fond: [0.54, 0.002, -3], pres: [-0.5, 0, 14], bassin: [0.05, 0.17], penche: 7, hoche: 0 }], [130, 0, 'garde', 'vole', { fond: [0.66, 0.004, -8], pres: [-0.5, 0, 38], bassin: [-0.01, 0.23], penche: 0, hoche: 8, libre: [124, 0.8] }], [200, -2, 'recule', 'vole', { fond: [0.6, 0.24, -26], pres: [-0.452, 0, 36], bassin: [-0.13, 0.25], penche: -13, hoche: 5 }], [270, -4.5, 'recule', 'vole', { fond: [0.48, 0.42, -36], pres: [-0.392, 0, 24], bassin: [-0.27, 0.27], penche: -25, hoche: 5, libre: [80, 1] }], [340, -7, 'recule', 'vole', { fond: [0.44, 0.49, -42], pres: [-0.333, 0, -2], bassin: [-0.39, 0.3], penche: -34, libre: [66, 1.04] }], [405, -10.5, 'cede', 'vole', { fond: [0.45, 0.46, -42], pres: [-0.18, 0, -6], bassin: [-0.45, 0.48], penche: -40, hoche: 14, libre: [72, 1.04] }], [460, -15, 'cede', 'vole', { fond: [0.46, 0.4, -42], pres: [0, 0, -4], bassin: [-0.4, 0.77], penche: -46, hoche: 26, arme: [96, 1, 56], libre: [96, 1.02] }], [530, -26, 'surLeDos', 'vole', { bassin: [-0.2, 0.83], penche: -82, hoche: 26, fond: [0.72, 0.26, -46], pres: [0.24, 0.03], arme: [120, 1, 110], libre: [130, 1] }], [590, -26, 'surLeDos', 'vole', { hoche: 2, fond: [0.74, 0.28, -46], pres: [0.3, 0.05], arme: [148, 1, 141] }], [690, -26, 'surLeDos', 'jete', { bassin: [-0.2, 0.75], penche: -72, hoche: -18, fond: [0.76, 0.2, -46], pres: [0.4, 0.1], libre: [168, 0.98] }], [810, -26, 'surLeDos', 'tombe', { hoche: 12 }], [890, -26, 'surLeDos', 'jete', { hoche: 4, pres: [0.42, 0.03] }], [990, -26, 'surLeDos', 'tombe']] as const satisfies readonly Pas[];
export const RELEVE = [[0, -26, 'surLeDos'], [160, -26, 'surLeDos', 'doux', { hoche: 36, penche: -80, libre: [214, 0.76] }], [370, -12, 'assis', 'doux', SUR_UN_COUDE], [610, -12, 'assis', 'doux', ADOSSE], [830, -12, 'assis', 'doux', SE_POUSSE], [930, -12, 'assis', 'doux', S_ELANCE], [1120, -12, 'assis', 'tombe', PENCHE], [1290, -12, 'assis', 'vole', BASCULE], [1450, -12, 'accroupi', 'vole', DECOLLE], [1620, -12, 'genou', 'jete', UN_GENOU], [1720, -12, 'genou', 'doux', { ...UN_GENOU, penche: 33, hoche: 20 }], [1900, -11.5, 'accroupi', 'tombe', SE_DRESSE], [2140, -6, 'garde', 'jete', PIEDS_SERRES], [2250, -6, 'garde', 'doux', { ...PIEDS_SERRES, bassin: [-0.08, 0.13], penche: 10 }], [2420, -2, 'garde', 'tombe', { fond: [0.488], pres: [-0.339, 0, 14], bassin: [0.03, 0.11], penche: 12 }], [2560, 0, 'garde', 'vole', { pres: [-0.486, 0, 6], bassin: [0.02, 0.1] }], [2740, 0, 'garde', 'jete']] as const satisfies readonly Pas[];
/** Assis à terre, il ramène ses talons, puis pousse dessus et glisse sur son séant, dos en avant, sa main libre plantée derrière lui. */
const TALONS = { ...ADOSSE, penche: -24, hoche: 22, fond: [0.3, 0, 12], pres: [0.06, 0, 18], libre: [246, 1.06], arme: [100, 0.86, 84] } as const, POUSSE = { ...ADOSSE, bassin: [-0.26, 0.73], penche: -40, hoche: 34, fond: [0.72, 0, -24], pres: [0.56, 0, -16], libre: [222, 0.78], arme: [92, 0.9, 72] } as const;
/** Le temps d'une de ses poussées, puis ce qu'il met à s'asseoir avant la première. */
const POUSSEE_MS = 460;
export const S_ASSOIT_MS = 300;
/** Il se traîne à terre pendant `duree` : dos en avant, poussée après poussée, puis il se recouche. */
export const seTraine = (duree: number): Temps[] => {
  const n = Math.max(1, Math.round(duree / POUSSEE_MS)), pas = duree / n;
  return [[0, -26, 'surLeDos'], [140, -18, 'assis', 'doux', SUR_UN_COUDE], [S_ASSOIT_MS, -12, 'assis', 'doux', TALONS],
    ...Array.from({ length: n }, (_, i): Temps[] => [[S_ASSOIT_MS + (i + 0.5) * pas, -12, 'assis', 'jete', POUSSE], [S_ASSOIT_MS + (i + 1) * pas, -12, 'assis', 'doux', TALONS]]).flat(),
    [S_ASSOIT_MS + duree + 260, -18, 'assis', 'doux', SUR_UN_COUDE], [S_ASSOIT_MS + duree + 480, -26, 'surLeDos', 'tombe']];
};
/** À terre, il se redresse sur son séant et brandit son arme en criant, puis retombe. */
const TIENT_TETE = { ...ADOSSE, penche: -6, hoche: -14, fond: [0.5, 0, -10], pres: [0.24, 0, 10], arme: [66, 1.02, 14], libre: [232, 1.04] } as const;
export const RAGE_A_TERRE = [[0, -26, 'surLeDos'], [180, -18, 'assis', 'doux', SUR_UN_COUDE], [RUGIT_MS[0], -12, 'assis', 'doux', { ...ADOSSE, penche: -30, hoche: 16, arme: [70, 0.7, 60] }], [450, -12, 'assis', 'jete', TIENT_TETE], ...[560, 670, 780, 890, 1000, 1100].map((t, i): Pas => [t, -12, 'assis', 'jete', i % 2 ? TIENT_TETE : { ...TIENT_TETE, penche: 2, hoche: -20, arme: [74, 1.04, 40] }]), [1380, -12, 'assis', 'doux', ADOSSE], [1620, -18, 'assis', 'doux', SUR_UN_COUDE], [1860, -26, 'surLeDos', 'tombe']] as const satisfies readonly Temps[];

/** Ce que change son `poids`, de 0 à 1 : une lame part tard et revient aussitôt ; une masse se lève tôt, attend au-dessus de lui, l'entraîne plus bas et le retient avant qu'il la relève. */
const pesee = (poids: number) => ([t, dx, posture, rythme, retouches]: Pas): Pas => {
  const de = (leger: number, lourd: number) => leger + (lourd - leger) * poids;
  if (t < -120) return [Math.round(t * (posture === 'garde' ? 1 : de(0.86, 1.22))), dx, posture, rythme, retouches];
  if (posture === 'garde') return [Math.round(t * de(0.74, 1.36)), dx, posture, rythme, retouches];
  const { bassin, penche } = { bassin: [0, 0] as const, penche: 0, ...(POSTURES[posture] as Partial<Posture>), ...retouches };
  return [t && Math.round(t * de(0.7, 1.5)), dx, posture, rythme, t > 0 ? { ...retouches, bassin: [bassin[0], Math.min(0.46, bassin[1] + 0.07 * poids)], penche: penche + 7 * poids } : retouches];
};
/** Le jeu de qui se tient à `x`, tourné vers `sens`, et porte ou reçoit l'assaut `nom` qui touche à `choc`. `elan` : la vitesse
 *  dont il arrive en courant, en unités de la scène par milliseconde ; son premier temps est alors à prendre à sa course ; `poids` : ce que pèse son arme (`poidsDe`). */
export function assaut(nom: NomDAssaut, role: keyof Assaut, choc: number, { x, sens, echelle, elan = 0, poids }: { x: number; sens: -1 | 1; echelle: number; elan?: number; poids?: number }): Temps[] {
  const pas: readonly Pas[] = ASSAUTS[nom][role];
  return (poids === undefined ? pas : pas.map(pesee(poids))).map(([t, dx, posture, rythme, retouches]): Temps => [choc + t, x + sens * (dx * echelle + (elan && t < 0 ? t * elan : 0)), posture, rythme, retouches]);
}

/** De combien les assauts d'un duel s'espacent. */
const REPRISE = 1800;
/** Un duel de `de` à `jusqua` : les assauts de `suite` l'un après l'autre, chacun son tour, le `premier` d'abord ; un assaut qui
 *  ne finit pas à temps ne part pas. */
export function duel(suite: readonly NomDAssaut[], premier: boolean, [de, jusqua]: readonly [number, number], ou: { x: number; sens: -1 | 1; echelle: number }): Temps[] {
  return Array.from({ length: Math.max(0, Math.floor((jusqua - de) / REPRISE)) }, (_, n) => assaut(suite[n % suite.length], (n % 2 === 0) === premier ? 'porte' : 'recoit', de + 760 + n * REPRISE, ou)).flat().filter(([t], i, tous) => !tous[i + 1] || tous[i + 1][0] > t);
}
