/**
 * LES ASSAUTS : ce que jouent l'un et l'autre quand un coup part, réglé sur l'instant où il touche. Une scène comme un combat
 * du jeu y prend ses coups. MyEdO/game#7981
 */
import type { NomDePosture, Posture, Rythme, Temps } from './postures';

/** Un temps d'assaut : son instant depuis le choc, où il se tient depuis sa place, en unités de la figurine vers l'autre, sa
 *  posture, comment il y arrive. */
type Pas = readonly [ms: number, x: number, posture: NomDePosture, rythme?: Rythme, retouches?: Partial<Posture>];
/** Le pied avant part loin devant, l'autre ne quitte pas le sol. */
const UN_PAS_EN_AVANT = { fond: [0.92], pres: [-0.46, 0, 46], bassin: [0.46, 0.33] } as const;
/** Tout son poids suit le fer jusqu'en bas : le genou arrière touche presque le sol. */
const A_TERRE = { fond: [0.92], pres: [-0.46, 0, 70], bassin: [0.4, 0.44], penche: 46, hoche: -22, arme: [90, 1, 66] } as const;
interface Assaut { porte: readonly Pas[]; recoit: readonly Pas[] }
export const ASSAUTS = {
  /** Un coup droit, paré. */
  taille: {
    porte: [[-620, 0, 'garde'], [-250, -1, 'elan'], [0, 2, 'fente', 'sec', UN_PAS_EN_AVANT], [130, 2, 'fente', 'doux', UN_PAS_EN_AVANT], [380, 2, 'suite', 'jete', UN_PAS_EN_AVANT], [760, 0, 'garde']],
    recoit: [[-220, 0, 'garde'], [-20, -1, 'pare', 'jete'], [130, -6, 'recule', 'jete'], [640, 0, 'garde']],
  },
  /** Un grand coup de haut en bas, dont l'autre s'écarte. */
  grandCoup: {
    porte: [[-760, 0, 'garde'], [-430, -1, 'elanHaut'], [-210, -2, 'elanHaut'], [0, 3, 'abat', 'sec', { ...UN_PAS_EN_AVANT, arme: [60, 1, 40], penche: 34 }], [110, 3, 'abat', 'jete', A_TERRE], [330, 3, 'abat', 'doux', A_TERRE], [860, 0, 'garde']],
    recoit: [[-300, 0, 'garde'], [-60, -14, 'recule', 'jete'], [260, -14, 'garde'], [760, 0, 'garde']],
  },
  /** Un coup qui remonte et ouvre la garde. */
  remontant: {
    porte: [[-600, 0, 'garde'], [-260, 0, 'basse'], [0, 5, 'remonte', 'sec'], [90, 5, 'remonte', 'jete', { arme: [66, 1.3, 20], bassin: [0.16, -0.08], pres: [-0.52, 0, 48], penche: -2 }], [200, 5, 'remonte', 'jete', { arme: [-12, 1.28, 14], bassin: [0.16, -0.1], pres: [-0.52, 0, 50], penche: -5, torse: -0.6 }], [400, 5, 'remonte', 'doux', { arme: [-12, 1.24, 18], torse: -0.6, bassin: [0.15, -0.08], pres: [-0.52, 0, 46], penche: -3 }], [760, 0, 'garde']],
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
    porte: [[-620, 0, 'garde'], [-340, 5, 'garde', 'doux', { pres: [-0.14, 0, 6], bassin: [0.06, 0.06] }], [-170, 5, 'genouHaut', 'doux', { pres: [-0.14] }], [0, 5, 'coupDePied', 'sec', { pres: [-0.14] }], [150, 5, 'coupDePied', 'doux', { pres: [-0.14] }], [430, 5, 'garde', 'doux', { pres: [-0.14, 0, 8] }], [760, 0, 'garde']],
    recoit: [[-140, 0, 'garde'], [70, -3, 'plie', 'jete'], [330, -18, 'recule', 'jete'], [900, 0, 'garde']],
  },
  /** Il s'élance, quitte le sol et retombe avec son arme ; l'autre plie dessous. */
  bond: {
    porte: [[-720, -26, 'garde'], [-480, -24, 'ramasse'], [-370, -17, 'bond', 'sec', { fond: [0.4, 0.16, -8], pres: [-0.6, 0, 62], bassin: [0.12, -0.06], penche: 14 }], [-210, -8, 'bond', 'jete'], [-90, -1, 'bond', 'vole', { fond: [0.74, 0.32, -10], pres: [-0.44, 0.36, 66], bassin: [0.12, -0.26], penche: -4, arme: [-34, 1, -92] }], [0, 7, 'abat', 'sec'], [280, 7, 'abat'], [840, 0, 'garde']],
    recoit: [[-260, 0, 'garde'], [-30, 0, 'pare', 'jete'], [170, -4, 'genou', 'tombe'], [560, -4, 'genou'], [1000, 0, 'garde']],
  },
  /** Il le percute de l'épaule et l'enlève du sol. */
  epaule: {
    porte: [[-520, -14, 'garde'], [-210, -14, 'baisse', 'doux', { pres: [-0.4, 0, 30], fond: [0.36], bassin: [-0.12, 0.3], penche: 18, torse: 2, arme: [200, 0.8, 236], libre: [128, 0.6] }], [0, 4, 'epaulee', 'sec', { fond: [0.6], pres: [-0.8, 0, 58], bassin: [0.36, 0.16] }], [90, 5, 'epaulee', 'jete', { fond: [0.6], pres: [-0.8, 0, 58], penche: 22, hoche: -4, bassin: [0.24, 0.17] }], [230, 8, 'epaulee', 'jete', { fond: [0.5], pres: [-0.78, 0, 58], penche: 40, bassin: [0.48, 0.24] }], [420, 8, 'epaulee', 'doux', { fond: [0.5], pres: [-0.78, 0, 58], penche: 36, hoche: -18, bassin: [0.44, 0.22] }], [720, 2, 'garde', 'doux', { fond: [0.4], pres: [-0.64, 0, 34], bassin: [-0.04, 0.16], penche: 12, arme: [150, 0.8, 110] }], [1020, 0, 'garde', 'doux', { arme: [104, 0.66, 40] }]],
    recoit: [[-160, 0, 'garde'], [20, 0, 'plie', 'jete'], [230, -18, 'projete', 'vole'], [430, -28, 'cede', 'vole'], [700, -28, 'genou'], [1240, 0, 'garde']],
  },
} as const satisfies Record<string, Assaut>;
export type NomDAssaut = keyof typeof ASSAUTS;

/** Une arme qui tombe au bout du bras, l'autre main au ventre. */
const LE_SOUFFLE_COUPE = { arme: [150, 0.8, 78], libre: [120, 0.5] } as const;
/** En garde, les pieds plus près l'un de l'autre : il revient sans plonger à chaque pas. */
const PIEDS_SERRES = { fond: [0.24], pres: [-0.26, 0, 8] } as const;
/** Ce que joue qui reçoit un coup, selon ce qu'il en advient, quel que soit l'assaut. */
export const RECEPTIONS = {
  /** Il plie dessous, recule courbé, son arme ramenée contre lui, et revient en garde. */
  touche: [[-200, 0, 'garde'], [0, 0, 'garde'], [80, -5, 'plie', 'jete', { ...LE_SOUFFLE_COUPE, penche: 42 }], [330, -12, 'plie', 'doux', { ...LE_SOUFFLE_COUPE, penche: 24, hoche: 12, pres: [-0.6, 0, 10] }], [560, -12, 'plie', 'doux', { ...LE_SOUFFLE_COUPE, penche: 28, hoche: 16, pres: [-0.6, 0, 10] }], [900, -5, 'garde'], [1240, 0, 'garde']],
  /** Il décolle, retombe sur le dos, y glisse, se relève et revient. */
  critique: [[-160, 0, 'garde'], [0, 0, 'garde'], [70, -4, 'recule', 'jete'], [200, -12, 'projete', 'vole'], [420, -25, 'surLeDos', 'vole'], [510, -28, 'surLeDos', 'jete', { bassin: [-0.2, 0.74], penche: -80 }], [600, -31, 'surLeDos', 'tombe'], [760, -33, 'surLeDos', 'jete'], [1080, -33, 'assis'], [1360, -31, 'accroupi'], [1700, -26, 'garde', 'doux', PIEDS_SERRES], [2000, -17, 'garde', 'doux', PIEDS_SERRES], [2300, -8, 'garde', 'doux', PIEDS_SERRES], [2600, 0, 'garde']],
  pare: [[-220, 0, 'garde'], [-40, 0, 'pare', 'jete'], [0, 0, 'pare'], [90, -5, 'pare', 'jete', { arme: [84, 0.74, 4], penche: -16, bassin: [-0.24, 0.24], hoche: 14, pres: [-0.6, 0, 8] }], [260, -5, 'pare', 'jete', { arme: [70, 1, 34], penche: 8, bassin: [0.04, 0.16], hoche: -4, pres: [-0.6, 0, 26] }], [420, -5, 'pare', 'doux', { arme: [82, 0.92, 34], penche: 6, bassin: [0, 0.14], pres: [-0.6, 0, 22] }], [820, 0, 'garde']],
  /** Il s'écarte du coup. */
  manque: [[-300, 0, 'garde'], [-50, -16, 'recule', 'jete', { libre: [66, 0.98] }], [170, -18, 'recule', 'doux', { fond: [0.4, 0.02, -8], penche: -20, hoche: 16 }], [520, -8, 'garde'], [860, 0, 'garde']],
} as const satisfies Record<string, readonly Pas[]>;
/** Il prend son souffle, courbé, puis rugit deux fois ; la bouche ouverte pendant `RUGIT_MS`. */
export const RAGE = [[0, 0, 'garde'], [260, 0, 'baisse', 'doux', { bassin: [-0.04, 0.24], penche: 30, fond: [0.4], pres: [-0.4, 0, 24] }], [420, 0, 'rugit', 'jete'], ...[510, 580, 670, 735, 830, 900, 990, 1060].map((t, i): Pas => [t, 0, 'rugit', 'jete', i % 2 ? { penche: 8, hoche: -15, libre: [130, 0.8] } : { penche: -1, hoche: -24, bassin: [0.15, 0.18], libre: [120, 0.92] }]), [1450, 0, 'garde']] as const satisfies readonly Temps[];
export const RUGIT_MS = [330, 1150] as const;
/** Le buste rejeté par la peur, l'arme qui baisse. */
const SURSAUT = { bassin: [-0.42, 0.08], hoche: 13, arme: [146, 0.8, 116] } as const;
/** La peur le prend : il sursaute, le buste rejeté en arrière sur ses pieds qui ne bougent pas, puis se tient tremblant derrière son
 *  arme. Son courage se brise : un sursaut, son arme lui tombe du bras, il s'effondre sur ses talons, se couvre la tête et y reste. */
export const EMOIS = {
  effroi: [[0, 0, 'garde'], [140, 0, 'effraye', 'jete', { ...SURSAUT, penche: -26, libre: [52, 0.98] }], [360, 0, 'effraye', 'doux', { ...SURSAUT, penche: -22, libre: [58, 0.9] }], [780, 0, 'effraye'], [1300, 0, 'effraye'], [1420, 0, 'effraye', 'jete', { penche: -25, hoche: 14, bassin: [-0.42, 0.14], libre: [54, 0.92] }], [1900, 0, 'effraye']],
  deroute: [[0, 0, 'garde'], [110, 0, 'garde', 'jete', { penche: -12, hoche: 18, bassin: [-0.12, 0.1], arme: [150, 0.92, 74], libre: [150, 0.95] }], [400, 0, 'garde', 'doux', { penche: -8, hoche: 14, bassin: [-0.08, 0.1], arme: [152, 0.92, 78], libre: [150, 0.95] }], [600, 0, 'plie', 'doux', { fond: [0.36], pres: [-0.46, 0, 40], arme: [156, 0.96, 104], libre: [96, 0.6] }], [880, 0, 'prostre', 'tombe'], [1500, 0, 'prostre']],
} as const satisfies Record<string, readonly Pas[]>;
/** Frappé alors qu'il gît : tout son corps sursaute et retombe. */
export const SOUBRESAUT = [[0, 0, 'surLeDos'], [70, 0, 'surLeDos', 'jete', { bassin: [-0.2, 0.7], penche: -64, hoche: -16, fond: [0.74, 0.16, -44], pres: [0.42, 0.12], arme: [150, 1, 150], libre: [160, 0.96] }], [230, 0, 'surLeDos', 'tombe'], [310, 0, 'surLeDos', 'jete', { bassin: [-0.2, 0.79], penche: -80 }], [440, 0, 'surLeDos', 'tombe'], [900, 0, 'surLeDos']] as const satisfies readonly Pas[];
/** Ce que devient sa garde tant que dure cet émoi. */
export const GARDE_DE: Record<keyof typeof EMOIS, NomDePosture> = { effroi: 'effraye', deroute: 'prostre' };
/** Il tombe sur le dos, depuis l'instant où ses jambes lâchent ; il se relève. */
export const CHUTE = [[0, 0, 'garde'], [150, -3, 'recule', 'jete'], [370, -8, 'cede', 'tombe'], [560, -12, 'surLeDos', 'tombe'], [640, -13, 'surLeDos', 'jete', { bassin: [-0.2, 0.78], penche: -82 }]] as const satisfies readonly Pas[];
export const RELEVE = [[0, -13, 'surLeDos'], [420, -12, 'assis'], [800, -9, 'accroupi'], [1200, 0, 'garde']] as const satisfies readonly Pas[];

/** Le jeu de qui se tient à `x`, tourné vers `sens`, et porte ou reçoit l'assaut `nom` qui touche à `choc`. `elan` : la vitesse
 *  dont il arrive en courant, en unités de la scène par milliseconde ; son premier temps est alors à prendre à sa course. */
export function assaut(nom: NomDAssaut, role: keyof Assaut, choc: number, { x, sens, echelle, elan = 0 }: { x: number; sens: -1 | 1; echelle: number; elan?: number }): Temps[] {
  return (ASSAUTS[nom][role] as readonly Pas[]).map(([t, dx, posture, rythme]): Temps => [choc + t, x + sens * (dx * echelle + (elan && t < 0 ? t * elan : 0)), posture, rythme]);
}

/** De combien les assauts d'un duel s'espacent. */
const REPRISE = 1800;
/** Un duel de `de` à `jusqua` : les assauts de `suite` l'un après l'autre, chacun son tour, le `premier` d'abord ; un assaut qui
 *  ne finit pas à temps ne part pas. */
export function duel(suite: readonly NomDAssaut[], premier: boolean, [de, jusqua]: readonly [number, number], ou: { x: number; sens: -1 | 1; echelle: number }): Temps[] {
  return Array.from({ length: Math.max(0, Math.floor((jusqua - de) / REPRISE)) }, (_, n) => assaut(suite[n % suite.length], (n % 2 === 0) === premier ? 'porte' : 'recoit', de + 760 + n * REPRISE, ou)).flat().filter(([t], i, tous) => !tous[i + 1] || tous[i + 1][0] > t);
}
