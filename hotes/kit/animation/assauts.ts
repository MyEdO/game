/**
 * LES ASSAUTS : ce que jouent l'un et l'autre quand un coup part, réglé sur l'instant où il touche. Une scène comme un combat
 * du jeu y prend ses coups. MyEdO/game#7981
 */
import type { NomDePosture, Posture, Rythme, Temps } from './postures';

/** Un temps d'assaut : son instant depuis le choc, où il se tient depuis sa place, en unités de la figurine vers l'autre, sa
 *  posture, comment il y arrive. */
type Pas = readonly [ms: number, x: number, posture: NomDePosture, rythme?: Rythme, retouches?: Partial<Posture>];
interface Assaut { porte: readonly Pas[]; recoit: readonly Pas[] }
export const ASSAUTS = {
  /** Un coup droit, paré. */
  taille: {
    porte: [[-620, 0, 'garde'], [-250, -3, 'elan'], [0, 7, 'fente', 'sec'], [130, 7, 'fente'], [380, 5, 'suite', 'jete'], [760, 0, 'garde']],
    recoit: [[-220, 0, 'garde'], [-20, -1, 'pare', 'jete'], [130, -6, 'recule', 'jete'], [640, 0, 'garde']],
  },
  /** Un grand coup de haut en bas, dont l'autre s'écarte. */
  grandCoup: {
    porte: [[-760, 0, 'garde'], [-430, -3, 'elanHaut'], [-210, -4, 'elanHaut'], [0, 9, 'abat', 'sec'], [260, 9, 'abat'], [820, 0, 'garde']],
    recoit: [[-300, 0, 'garde'], [-60, -14, 'recule', 'jete'], [260, -14, 'garde'], [760, 0, 'garde']],
  },
  /** Un coup qui remonte et ouvre la garde. */
  remontant: {
    porte: [[-600, 0, 'garde'], [-260, 0, 'basse'], [0, 8, 'remonte', 'sec'], [210, 8, 'remonte'], [420, 6, 'garde', 'jete', { fond: [0.6], bassin: [0.12, 0.1], arme: [96, 0.8, 44] }], [800, 0, 'garde']],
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
    porte: [[-480, 0, 'garde'], [-200, 2, 'genouHaut'], [0, 9, 'coupDePied', 'sec'], [150, 9, 'coupDePied'], [600, 0, 'garde']],
    recoit: [[-140, 0, 'garde'], [70, -3, 'plie', 'jete'], [330, -18, 'recule', 'jete'], [900, 0, 'garde']],
  },
  /** Il s'élance, quitte le sol et retombe avec son arme ; l'autre plie dessous. */
  bond: {
    porte: [[-720, -26, 'garde'], [-480, -24, 'ramasse'], [-230, -10, 'bond', 'jete'], [0, 7, 'abat', 'sec'], [280, 7, 'abat'], [840, 0, 'garde']],
    recoit: [[-260, 0, 'garde'], [-30, 0, 'pare', 'jete'], [170, -4, 'genou', 'tombe'], [560, -4, 'genou'], [1000, 0, 'garde']],
  },
  /** Il le percute de l'épaule et l'enlève du sol. */
  epaule: {
    porte: [[-520, -14, 'garde'], [-190, -8, 'epaulee'], [0, 12, 'epaulee', 'sec'], [190, 17, 'epaulee', 'jete'], [760, 0, 'garde']],
    recoit: [[-160, 0, 'garde'], [20, 0, 'plie', 'jete'], [230, -18, 'projete', 'vole'], [430, -28, 'cede', 'vole'], [700, -28, 'genou'], [1240, 0, 'garde']],
  },
} as const satisfies Record<string, Assaut>;
export type NomDAssaut = keyof typeof ASSAUTS;

/** Une arme qui tombe au bout du bras, l'autre main au ventre. */
const LE_SOUFFLE_COUPE = { arme: [166, 0.86, 112], libre: [146, 0.46] } as const;
/** Ce que joue qui reçoit un coup, selon ce qu'il en advient, quel que soit l'assaut. */
export const RECEPTIONS = {
  /** Il plie dessous, recule courbé, son arme ramenée contre lui, et revient en garde. */
  touche: [[-200, 0, 'garde'], [0, 0, 'garde'], [80, -5, 'plie', 'jete', { ...LE_SOUFFLE_COUPE, penche: 42 }], [330, -15, 'plie', 'doux', { ...LE_SOUFFLE_COUPE, penche: 24, hoche: 12, pres: [-0.6, 0, 10] }], [480, -15, 'plie', 'doux', { ...LE_SOUFFLE_COUPE, penche: 28, hoche: 16 }], [820, -15, 'garde'], [1260, 0, 'garde']],
  /** Il décolle, retombe sur le dos, y glisse, se relève et revient. */
  critique: [[-160, 0, 'garde'], [0, 0, 'garde'], [70, -4, 'recule', 'jete'], [200, -12, 'projete', 'vole'], [420, -25, 'surLeDos', 'vole'], [510, -28, 'surLeDos', 'jete', { bassin: [-0.2, 0.74], penche: -80 }], [600, -31, 'surLeDos', 'tombe'], [760, -33, 'surLeDos', 'jete'], [1080, -33, 'assis'], [1360, -31, 'accroupi'], [1700, -24, 'garde'], [2200, 0, 'garde']],
  pare: [[-220, 0, 'garde'], [-40, 0, 'pare', 'jete'], [0, 0, 'pare'], [90, -7, 'pare', 'jete', { arme: [70, 0.6, -40], penche: -20, bassin: [-0.28, 0.32], hoche: 14, pres: [-0.62, 0, 6] }], [280, -8, 'pare', 'doux', { arme: [66, 0.72, -22] }], [760, 0, 'garde']],
  /** Il s'écarte du coup. */
  manque: [[-300, 0, 'garde'], [-50, -16, 'recule', 'jete'], [170, -18, 'recule', 'doux', { fond: [0.4, 0.02, -8], penche: -20, hoche: 16 }], [460, -16, 'garde'], [900, 0, 'garde']],
} as const satisfies Record<string, readonly Pas[]>;
/** Il prend son souffle, courbé, puis rugit deux fois ; la bouche ouverte pendant `RUGIT_MS`. */
export const RAGE = [[0, 0, 'garde'], [260, 0, 'baisse', 'doux', { bassin: [-0.04, 0.24], penche: 30, pres: [-0.46, 0, 24] }], [420, 0, 'rugit', 'jete'], [760, 1, 'rugit'], [860, 2, 'rugit', 'jete'], [1080, 0, 'rugit'], [1450, 0, 'garde']] as const satisfies readonly Temps[];
export const RUGIT_MS = [330, 1150] as const;
/** La peur le prend : il sursaute, recule tout le corps, puis se tient tremblant derrière son arme. Son courage se brise : frappé de stupeur,
 *  les bras ouverts, il tombe sur ses talons, se couvre la tête et y reste. */
export const EMOIS = {
  effroi: [[0, 0, 'garde'], [140, -4, 'recule', 'jete', { penche: -24, arme: [96, 0.9, 40], libre: [58, 1] }], [330, -6, 'recule', 'doux', { penche: -26, arme: [96, 0.8, 30], libre: [62, 0.9] }], [760, 0, 'effraye']],
  deroute: [[0, 0, 'garde'], [170, -3, 'ouvert', 'jete'], [430, -4, 'ouvert'], [700, -2, 'prostre', 'tombe'], [1300, 0, 'prostre']],
} as const satisfies Record<string, readonly Pas[]>;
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
