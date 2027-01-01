/**
 * LES TIRS : ce que joue qui tire à l'arc, épaule, tend un pistolet, lance, souffle ou jette un sort, réglé sur l'instant où cela
 * part. Une scène comme un combat du jeu y prend ses tirs. MyEdO/game#7981
 */
import { carreauPris, flecheTiree, laCordeSeule } from './objets';
import { DEPIT } from './assauts';
import { boucheDuCanon, type Place } from './acteur';
import type { Point } from './trace';
import { adoucie, fenetre } from '../peinture';
import type { Corps } from './corps';
import { epauleDeProfil, type Allure, type Main } from './pose';
import type { NomDePosture, Posture, Rythme, Temps } from './postures';

/** Un temps d'un tir : son instant depuis le départ, où il se tient depuis sa place, sa posture, comment il y arrive. */
type Pas = readonly [ms: number, x: number, posture: NomDePosture, rythme?: Rythme, retouches?: Partial<Posture>];
/** Lancé par-dessus l'épaule. */
const JET = [[-800, 0, 'garde'], [-380, -3, 'elan'], [-160, -4, 'elan'], [0, 5, 'fente', 'sec'], [120, 7, 'suite', 'jete'], [380, 7, 'suite'], [860, 0, 'garde']] as const satisfies readonly Pas[];
/** Une fronde qui tourne au poing levé, de plus en plus vite, en degrés. */
const FRONDE = ([[-460, 200], [-320, 440], [-200, 700], [-90, 960]] as const).map(([t, angle], i): Pas => [t, -2, 'elanHaut', 'vole', { arme: [i % 2 ? -26 : -10, i % 2 ? 1 : 1.1, angle] }]);
/** Épaulé, parti, son recul encaissé. */
const EPAULE = [[-800, 0, 'garde'], [-400, 0, 'epaule'], [0, 0, 'epaule'], [80, 0, 'recul', 'jete'], [360, 0, 'epaule'], [800, 0, 'garde']] as const satisfies readonly Pas[];
/** Où sont la corde d'une arbalète, lâche puis bandée, et le milieu de son carreau, en avant de sa poignée. */
const CORDE_LACHE = 9.6, CORDE_BANDEE = 4.4, CARREAU = 13;
/** L'arbalète remontée devant lui, à plat, pour y poser le carreau. */
const A_HAUTEUR = { arme: [138, 0.66, 74] } as const;
/** L'arbalète debout, le nez à terre et le pied dans son étrier, lui plié dessus : il la bande en se redressant. */
const A_L_ETRIER = { etrier: 1, penche: 54, bassin: [0.04, 0.24], hoche: -14, arme: [122, 0.8, 115] } as const;
/** Le temps d'un tir avant qu'il parte. */
export const AVANT_LE_TIR_MS = 800;
const CANALISE = [[-AVANT_LE_TIR_MS, 0, 'garde'], [-460, 0, 'canalise'], [-140, 0, 'canalise']] as const;
const TIRS = {
  /** Une flèche prise au carquois, posée sur la corde, tirée jusqu'à la joue. */
  arc: [[-800, 0, 'garde'], [-650, 0, 'puise'], [-520, 0, 'degaine'], [-400, 0, 'encoche'], [-200, 0, 'bande'], [0, 0, 'bande'], [80, 0, 'lache', 'jete'], [150, 0, 'lache', 'doux', { penche: -9, libre: [-88, 0.5] }], [430, 0, 'lache', 'doux', { arme: [94, 0.97, 11], libre: [-160, 0.4], penche: -5, torse: -1 }], [560, 0, 'lache', 'vole', { arme: [98, 0.95, 11], libre: [160, 0.42], penche: -3, torse: -0.6 }], [760, 0, 'lache', 'vole', { arme: [112, 0.86, 11], libre: [146, 0.64], penche: 1, torse: 0 }], [960, 0, 'garde']],
  /** Un fusil. */
  epaule: EPAULE,
  /** Une arbalète, qu'il bande de nouveau, puis recharge : sa main libre tire la corde, prend un carreau dans son dos et le glisse sur le fût. */
  arbalete: [...EPAULE.slice(0, -1), [700, 0, 'recharge', 'doux', { ...A_L_ETRIER, surLeFut: [CORDE_LACHE, 1] }], [800, 0, 'recharge', 'doux', { ...A_L_ETRIER, surLeFut: [CORDE_LACHE, 1] }], [1100, 0, 'recharge', 'doux', { ...A_L_ETRIER, surLeFut: [CORDE_BANDEE, 1], penche: 34, bassin: [-0.04, 0.12], hoche: 6, arme: [136, 1, 136] }], [1440, 0, 'recharge', 'doux', { libre: [-12, 0.6] }], [1520, 0, 'recharge', 'doux', { libre: [-14, 0.6] }], [1620, 0, 'recharge', 'vole', { ...A_HAUTEUR, libre: [60, 0.86] }], [1780, 0, 'recharge', 'doux', { ...A_HAUTEUR, surLeFut: [24, 1] }], [1940, 0, 'recharge', 'doux', { ...A_HAUTEUR, surLeFut: [CARREAU, 1] }], [2000, 0, 'recharge', 'doux', { ...A_HAUTEUR, surLeFut: [CARREAU, 1] }], [2400, 0, 'garde']],
  /** Une arme de poing. */
  poing: [[-800, 0, 'garde'], [-420, 0, 'vise'], [0, 0, 'vise'], [55, 0, 'vise'], [110, -1, 'vise', 'jete', { arme: [84, 0.84, 72], bassin: [-0.04, 0.1] }], [220, -1, 'releve', 'jete'], [350, -1, 'releve'], [700, 0, 'vise'], [1040, 0, 'garde']],
  /** Ce qu'il a en main. */
  jet: JET,
  /** Une pierre de fronde : elle tourne au-dessus de sa tête, puis part. */
  fronde: [[-800, 0, 'garde'], [-640, 0, 'elanHaut', 'doux', { arme: [-30, 1.05, 0] }], ...FRONDE, [0, 5, 'fente', 'sec', { arme: [74, 1, 3 * 360 + 70] }], [120, 7, 'suite', 'jete', { arme: [106, 0.98, 3 * 360 + 80] }], [121, 7, 'suite'], [380, 7, 'suite'], [860, 0, 'garde']],
  sort: [...CANALISE, [0, 4, 'projette', 'sec'], [340, 4, 'projette'], [860, 0, 'garde']],
  echec: [...CANALISE, [0, 0, 'canalise'], ...DEPIT.slice(1).map(([t, x, nom, rythme, pose]): Pas => [t, x, nom, rythme, pose && { ...pose, quitte: 1 }])],
  /** Une haleine, prise courbé et crachée. */
  souffle: [[-800, 0, 'garde'], [-420, -2, 'baisse'], [-160, -2, 'baisse'], [0, 3, 'rugit', 'jete'], [420, 3, 'rugit'], [900, 0, 'garde']],
} as const satisfies Record<string, readonly Pas[]>;
export type NomDeTir = keyof typeof TIRS;

/** Le temps après le tir, jusqu'à la garde. */
export const apresLeTir = (nom: NomDeTir): number => TIRS[nom][TIRS[nom].length - 1][0] + 40;
/** Quand il bande la corde, quand son carreau est pris dans son dos, puis posé sur l'arme. */
const BANDE = [800, 1100] as const, CARREAU_PRIS = 1480, CARREAU_POSE = 1970;

/** Le jeu de qui se tient à `x`, tourné vers `sens`, et dont le tir `nom` part à `depart`. */
export function tir(nom: NomDeTir, depart: number, { x, sens, echelle }: { x: number; sens: -1 | 1; echelle: number }): Temps[] {
  return (TIRS[nom] as readonly Pas[]).map(([t, dx, ...reste]): Temps => [depart + t, x + sens * dx * echelle, ...reste]);
}

/** De combien on lève ou baisse son tir au plus, en radians. */
const PENTE_MAX = 0.7;
/** L'`allure` de qui vise à `ms` du départ du tir `nom`, la cible à `pente` au-dessus de l'horizon : ses bras et ce qu'ils tiennent
 *  tournent autour de ses épaules, son buste les suit un peu. */
export function viser(corps: Corps, allure: Allure, nom: NomDeTir, ms: number, pente: number): Allure {
  if (!allure.mains || allure.vue !== 'profil' || nom === 'jet' || nom === 'fronde' || nom === 'souffle' || nom === 'echec') return allure;
  const a = Math.max(-PENTE_MAX, Math.min(PENTE_MAX, pente)) * fenetre(ms, -480, -200) * (1 - fenetre(ms, 320, 700)), [c, s] = [Math.cos(-a), Math.sin(-a)];
  const [[x0, y0], [x1, y1]] = [epauleDeProfil(corps, 0), epauleDeProfil(corps, 1)], [X, Y] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const leve = (m: Main, i: number): Main => (nom === 'sort' && i ? m : { ...m, ou: [X + (m.ou[0] - X) * c - (m.ou[1] - Y) * s, Y + (m.ou[0] - X) * s + (m.ou[1] - Y) * c], ...(m.angle === undefined ? {} : { angle: m.angle - a }) });
  return { ...allure, penche: (allure.penche ?? 0) - 0.25 * a, hoche: (allure.hoche ?? 0) - 0.3 * a, mains: [leve(allure.mains[0], 0), leve(allure.mains[1], 1)] };
}

/** La pente qui met la cible dans l’axe du canon, dont la bouche se déplace avec les bras et le buste. */
export function pointerLeCanon(corps: Corps, place: Place, allure: Allure, nom: NomDeTir, [x, y]: Point): { pente: number; bouche: Point } {
  const sens = allure.versLaGauche ? -1 : 1;
  let bas = -PENTE_MAX, haut = PENTE_MAX;
  for (;;) {
    const pente = (bas + haut) / 2, vise = viser(corps, allure, nom, 0, pente), bouche = boucheDuCanon(corps, place, vise);
    const a = (vise.mains![1].angle ?? 0) + (vise.penche ?? 0);
    const ecart = sens * (x - bouche[0]) * Math.cos(a) + (y - bouche[1]) * Math.sin(a);
    if (Math.abs(ecart) < 0.05 || haut - bas < 0.001) return { pente, bouche };
    if (ecart > 0) haut = pente;
    else bas = pente;
  }
}

/** Ce que tiennent ses mains à `ms` du départ du tir `nom`, l'arme au poing s'il en a une : la `corde` de son arc, le carreau qu'il recharge, et l'arme
 *  qu'il lance, partie avec le coup. */
export function enMainAuTir(nom: NomDeTir, ms: number): { objet?: Main['tient']; corde?: Main['tient']; enLibre?: Main['tient']; parti?: boolean; lache?: number } {
  if (nom === 'arc') return { objet: 'arme', corde: ms < -650 || ms >= 0 ? undefined : ms < -400 ? flecheTiree(3 + 12 * adoucie(fenetre(ms, -640, -530)) + 26 * fenetre(ms, -530, -450)) : 'corde' };
  if (nom === 'arbalete') return { objet: 'arme', parti: ms >= 0 && ms < CARREAU_POSE, lache: ms < 0 ? 0 : 1 - adoucie(fenetre(ms, ...BANDE)), ...(ms >= CARREAU_PRIS && ms < CARREAU_POSE ? { enLibre: carreauPris(fenetre(ms, CARREAU_PRIS, CARREAU_PRIS + 130)) } : ms > 360 && ms < 2400 ? { enLibre: laCordeSeule } : {}) };
  return nom === 'jet' && ms >= 0 && ms < 620 ? {} : { objet: 'arme' };
}
