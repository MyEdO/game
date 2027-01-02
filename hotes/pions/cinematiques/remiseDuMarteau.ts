/**
 * LA REMISE DU MARTEAU, dernier temps du « Sauvetage du roi nain » : le garçon rend Ghal-Maraz, le roi le lui redonne et ils
 * scellent l'alliance (LDB 53 l.71). Le marteau suit son chemin, et chaque main y va, le serre et le lâche.
 * MyEdO/game#7981
 */
import { mainAuPoint, mainEnScene, peindreActeur, peindreLaMain, regardVers, type Lumiere, type Place } from '../../kit/animation/acteur';
import type { Corps } from '../../kit/animation/corps';
import type { Allure, Doigts, Main, Mimique, Objet } from '../../kit/animation/pose';
import { jouer, type Temps } from '../../kit/animation/postures';
import { clignement, suivre, trajet, type Repere } from '../../kit/animation/temps';
import type { Point } from '../../kit/animation/trace';
import { fenetre } from '../../kit/peinture';

type Toile = CanvasRenderingContext2D;
/** Les deux qui se le remettent, et où leur scène, réglée autour de x 676 et du sol à 690, se pose dans le film. */
export interface Deux { sigmar: Corps; roi: Corps }
const ICI: Point = [22, 4], HOMME = 2.55, SOL = 690, RAD = Math.PI / 180;
/** La taille du marteau, et le point de son manche, sous la masse, que serre une main seule qui le porte. */
export const MARTEAU = 2.1, POING = 5.5;
/** Les deux bouts de la scène : il a le marteau au poing, debout, la masse au sol. */
export const DE = -1100, A = 17500;
export const AU_SOL = { penche: 8, arme: [143, 1, 181] } as const;

/** Le marteau : le point du manche sous sa masse, et l'angle de sa masse depuis la verticale. */
const CHEMIN: readonly Repere[] = [[0, 634, 653, 184], [350, 634, 653, 184], [1250, 646, 632, 272], [2900, 646, 632, 272], [3350, 650, 632, 274], [3600, 652, 632, 276], [3900, 664, 634, 286], [4600, 702, 622, 326], [5500, 702, 622, 327], [6100, 704, 632, 294], [8200, 704, 632, 294], [8750, 700, 632, 380], [9400, 690, 629, 448], [11300, 690, 629, 448], [11800, 683, 638, 452], [12400, 683, 638, 452], [13000, 600, 653, 530], [16300, 600, 653, 530]];
let chemin: readonly Repere[] | undefined;
/** Au poing de `sigmar` debout, le même point du marteau, à `tours` tours près. */
function auPoing(sigmar: Corps, ms: number, tours: number): Repere {
  const { x, allure } = jouer(sigmar, ms, JEUX.sigmar, { echelle: HOMME }), place = { x, y: SOL, echelle: HOMME }, a = (allure.mains![1].angle ?? 0) + allure.penche!, [mx, my] = mainEnScene(sigmar, place, allure, 1), v = (POING + 14) * MARTEAU;
  return [ms, mx + v * Math.sin(a), my - v * Math.cos(a), a / RAD + 360 * tours];
}
const marteauA = (ms: number) => { const [x, y, a] = suivre(ms, chemin!); return { x, y: y + 0.8 * Math.sin(ms / 520), a: a * RAD }; };
/** Le point de la scène à `u` du manche, vers le bas du dessin du marteau, `cote` à son flanc. */
const surLeManche = (ms: number, u: number): Point => { const { x, y, a } = marteauA(ms), v = (u + 14) * MARTEAU; return [x - v * Math.sin(a), y + v * Math.cos(a)]; };
/** Le dessous de la masse, qu'une paume soutient. */
const sousLaMasse = (ms: number): Point => { const [x, y] = surLeManche(ms, -24); return [x + 2, y + 25]; };
/** Une main au travail : ce qu'elle vise et de combien elle y est, instant par instant. */
interface Travail { part: readonly Repere[]; ou: (ms: number) => Point; doigts: (ms: number) => Doigts }
const POIGNEE: Point = [660, 622], secoue = (ms: number) => 3 * Math.sin(Math.PI * 3 * fenetre(ms, 14100, 15000)) * (1 - fenetre(ms, 14600, 15000));
const TRAVAUX: Record<keyof Deux, readonly [readonly Travail[], readonly Travail[]]> = {
  sigmar: [
    [ // la main du fond : au manche, puis à l'avant-bras du roi
      { part: [[500, 0], [1000, 1], [3350, 1], [3650, 0]], ou: (ms) => surLeManche(ms, -2), doigts: () => 'serres' },
      { part: [[10700, 0], [11000, 1], [12500, 1], [12900, 0]], ou: (ms) => surLeManche(ms, 3), doigts: () => 'serres' },
      { part: [[13200, 0], [13800, 1], [16000, 1], [16500, 0]], ou: (ms) => [POIGNEE[0] + 9, POIGNEE[1] + secoue(ms)], doigts: () => 'saisis' },
    ],
    [ // celle du devant
      { part: [[0, 1], [3400, 1], [3700, 0]], ou: (ms) => surLeManche(ms, suivre(ms, [[DE, POING], [0, -4], [350, -4], [1250, -9]])[0]), doigts: () => 'serres' },
      { part: [[9700, 0], [10000, 0.45], [10250, 0.4], [10750, 1]], ou: (ms) => surLeManche(ms, suivre(ms, [[12400, 10], [13000, -4], [16300, -4], [A, POING]])[0]), doigts: (ms) => (ms > 10700 ? 'serres' : 'ouverts') },
    ],
  ],
  roi: [
    [
      { part: [[2650, 0], [3000, 1], [11100, 1], [11350, 0]], ou: (ms) => surLeManche(ms, suivre(ms, [[3700, 3], [4500, -8]])[0]), doigts: () => 'serres' },
      { part: [[11300, 0], [11650, 1], [12400, 1], [12800, 0]], ou: (ms) => { const [x, y] = surLeManche(ms, 3); return [x + 2, y - 5]; }, doigts: () => 'saisis' }, // sa main se pose sur celle du garçon : il le garde
      { part: [[13200, 0], [13700, 1], [16000, 1], [16400, 0]], ou: (ms) => [POIGNEE[0] - 9, POIGNEE[1] + 1 + secoue(ms)], doigts: () => 'saisis' },
    ],
    [
      { part: [[2400, 0], [2800, 1], [8300, 1], [8600, 0]], ou: (ms) => surLeManche(ms, suivre(ms, [[3700, 10], [4500, 0]])[0]), doigts: () => 'serres' },
      { part: [[8600, 0], [9150, 1], [11500, 1], [11900, 0]], ou: sousLaMasse, doigts: () => 'ouverts' },
    ],
  ],
};

const SIGMAR = 606, PLANTE = { fond: [0.3], pres: [-0.3], bassin: [0, 0.03] } as const;
const JEUX: Record<keyof Deux, readonly Temps[]> = {
  sigmar: [
    [DE, SIGMAR, 'debout', 'doux', { ...AU_SOL, hoche: 16 }], [0, SIGMAR, 'genou', 'doux', { penche: 8, hoche: 14, libre: [150, 0.8] }], [350, SIGMAR, 'genou', 'doux', { penche: 8, hoche: 14, libre: [150, 0.8] }], [1250, SIGMAR, 'genou', 'doux', { penche: 24, torse: 0.8, hoche: -18 }], [3400, SIGMAR, 'genou', 'doux', { penche: 26, torse: 0.8, hoche: -18 }],
    [4150, SIGMAR, 'genou', 'doux', { penche: 4, hoche: 0, arme: [112, 0.62], libre: [108, 0.72] }], [4700, SIGMAR, 'genou', 'doux', { penche: 4, hoche: 0, arme: [114, 0.6], libre: [110, 0.7] }], [6200, SIGMAR, 'genou', 'doux', { penche: 10, hoche: 24, arme: [136, 0.72], libre: [150, 0.8] }],
    [8600, SIGMAR, 'genou', 'doux', { penche: 10, hoche: 24, arme: [136, 0.72], libre: [150, 0.8] }], [9200, SIGMAR, 'genou', 'doux', { penche: 3, hoche: -4, arme: [136, 0.7], libre: [150, 0.8] }], [9950, SIGMAR, 'genou', 'doux', { penche: 9, hoche: 2, arme: [124, 0.7], libre: [148, 0.8] }], [10400, SIGMAR, 'genou', 'doux', { penche: 5, hoche: -8, arme: [124, 0.7], libre: [146, 0.8] }],
    [11000, SIGMAR, 'genou', 'doux', { penche: 13, hoche: -4, libre: [130, 0.8] }], [13000, SIGMAR, 'genou', 'doux', { penche: 4, hoche: -4, libre: [140, 0.8] }], [13800, SIGMAR, 'genou', 'doux', { penche: 15, hoche: -16 }], [16100, SIGMAR, 'genou', 'doux', { penche: 15, hoche: -16 }], [A - 200, SIGMAR, 'debout', 'doux', AU_SOL], [A, SIGMAR, 'debout', 'doux', AU_SOL],
  ],
  roi: [
    [0, 742, 'debout', 'doux', { ...PLANTE, hoche: 4, arme: [172, 0.92], libre: [166, 0.92] }], [2100, 742, 'debout', 'doux', { ...PLANTE, hoche: 4, arme: [172, 0.92], libre: [166, 0.92] }], [2900, 736, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 12, hoche: 6, arme: [140, 0.8], libre: [130, 0.8] }], [3700, 736, 'debout', 'doux', { ...PLANTE, torse: 1.2, bassin: [0, 0.12], penche: 10, hoche: 8 }],
    [4500, 742, 'debout', 'doux', { ...PLANTE, torse: 1.2, bassin: [-0.06, 0.08], penche: -4, hoche: 14 }], [5500, 742, 'debout', 'doux', { ...PLANTE, torse: 1.2, bassin: [-0.06, 0.08], penche: -4, hoche: 16 }], [5900, 742, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 2, hoche: 18 }], [6800, 742, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 2, hoche: 18 }], [7300, 742, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 0, hoche: 4 }], [8200, 742, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 0, hoche: -5 }],
    [8750, 738, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: -4, hoche: 2 }], [9400, 722, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 8, hoche: 0 }], [10200, 722, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 8, hoche: 0 }], [10380, 722, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 9, hoche: 18 }], [10600, 722, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 8, hoche: -2 }], [11300, 722, 'debout', 'doux', { ...PLANTE, torse: 1.2, penche: 8, hoche: -2 }],
    [11700, 706, 'debout', 'doux', { ...PLANTE, penche: 14, hoche: -8, libre: [160, 0.9] }], [12400, 706, 'debout', 'doux', { ...PLANTE, penche: 14, hoche: -8, libre: [160, 0.9] }], [12900, 706, 'debout', 'doux', { ...PLANTE, penche: 2, hoche: 0, arme: [150, 0.9], libre: [168, 0.9] }], [13600, 708, 'debout', 'doux', { ...PLANTE, penche: 4, hoche: -6, libre: [172, 0.9] }], [16100, 708, 'debout', 'doux', { ...PLANTE, penche: 4, hoche: -6, libre: [172, 0.9] }], [A, 726, 'debout', 'doux', { arme: [168, 0.92], libre: [172, 0.94], hoche: -8 }],
  ],
};
const YEUX: Record<keyof Deux, Point> = { sigmar: [628, 590], roi: [724, 582] };
/** Ce que chacun regarde : la part du regard pour l'autre, puis pour le sol ; le reste va au marteau. */
const REGARDS: Record<keyof Deux, readonly Repere[]> = {
  sigmar: [[300, 0, 0], [1100, 0, 0], [1450, 1, 0], [4700, 1, 0], [5900, 0, 1], [8600, 0, 1], [9000, 1, 0], [9500, 1, 0], [9700, 0, 0], [10100, 0, 0], [10300, 1, 0], [10650, 1, 0], [10850, 0, 0], [13100, 0, 0], [13400, 1, 0]],
  roi: [[1300, 1, 0], [1600, 0, 0], [2000, 0, 0], [2200, 1, 0], [2500, 1, 0], [2700, 0, 0], [6800, 0, 0], [7150, 1, 0], [16100, 1, 0]],
};
const HUMEURS: Record<keyof Deux, (ms: number) => Mimique> = {
  sigmar: (ms) => { const [colere, clos, sourire, ouvre] = suivre(ms, [[5700, 0, 0, 0, 0], [6200, -0.5, 0.25, -0.2, 0], [8600, -0.5, 0.25, -0.2, 0], [9200, -0.8, -0.3, 0, 0.12], [10600, -0.8, -0.2, 0, 0.08], [12100, -0.4, 0, 0, 0], [13800, -0.3, 0, 0.5, 0], [16100, -0.5, 0, 1, 0.1]]); return { colere, clos, sourire, ouvre }; },
  roi: (ms) => { const [colere, clos, sourire, ouvre] = suivre(ms, [[0, 0.8, 0.3, 0, 0], [2300, 0.8, 0.3, 0, 0], [3300, 0.3, 0, 0, 0], [4200, 0, 0.1, 0, 0], [4600, -0.6, 1, 0.3, 0], [5500, -0.6, 1, 0.3, 0], [5900, -0.4, 0.15, 0, 0], [6800, -0.3, 0.1, 0, 0], [7100, 0.5, 0.25, 0, 0], [7600, 0.5, 0.25, 0, 0], [8100, -1, -0.45, 0.8, 0.1], [9300, -0.8, -0.3, 1.2, 0], [11900, -0.8, -0.2, 1.2, 0], [13800, -0.8, -0.25, 1.6, 0], [16100, -0.8, -0.2, 1.6, 0.25]]); return { colere, clos, sourire, ouvre }; },
};

interface EnScene { corps: Corps; place: Place; allure: Allure }
function enScene(T: Deux, qui: keyof Deux, ms: number): EnScene {
  const corps = T[qui], { x, allure } = jouer(corps, ms, JEUX[qui], { echelle: HOMME, versLaGauche: qui === 'roi', graine: qui === 'roi' ? 2 : 0 }), place = { x, y: SOL + (qui === 'roi' ? -4 : 0), echelle: HOMME };
  if (qui === 'roi') allure.marche = trajet(ms, [[8400, 742], [9400, 722], [11300, 722], [11700, 706], [12900, 706], [13600, 708]], HOMME).marche;
  const mains = allure.mains!.map((libre, i): Main => {
    let [ou, angle, doigts]: [Point, number | undefined, Doigts] = [libre.ou, undefined, qui === 'sigmar' && ms > 3500 && ms < 5000 ? 'offerts' : 'ouverts'];
    for (const t of TRAVAUX[qui][i]) {
      const part = suivre(ms, t.part)[0];
      if (part <= 0) continue;
      const m = mainAuPoint(corps, place, allure, t.ou(ms), marteauA(ms).a), fait = t.doigts(ms);
      ou = [ou[0] + (m.ou[0] - ou[0]) * part, ou[1] + (m.ou[1] - ou[1]) * part];
      if (part > 0.85) { doigts = fait; angle = fait === 'saisis' || fait === 'ouverts' ? undefined : m.angle; }
    }
    return { ou, ...(angle === undefined ? {} : { angle }), doigts };
  }) as [Main, Main];
  const [autre, sol] = suivre(ms, REGARDS[qui]), la = surLeManche(ms, -24), cible = [0, 1].map((k) => la[k] * (1 - autre - sol) + YEUX[qui === 'roi' ? 'sigmar' : 'roi'][k] * autre + [650, SOL][k] * sol) as unknown as Point;
  const humeur = HUMEURS[qui](ms), cligne = clignement(ms, qui === 'roi' ? 3 : 1);
  return { corps, place, allure: { ...allure, mains, visage: { ...humeur, clos: Math.max(humeur.clos!, cligne), regard: regardVers(corps, place, allure, cible) } } };
}

/** Peint la remise à `ms`, entre `DE` et `A` : eux deux, `marteau` entre eux, puis les mains qui le serrent. `halo` : ce qui luit autour de sa masse. */
export function peindreLaRemise(ctx: Toile, T: Deux, ms: number, marteau: Objet, lumiere: Lumiere, halo: (masse: Point) => void): void {
  chemin ??= [auPoing(T.sigmar, DE, 0), ...CHEMIN, auPoing(T.sigmar, A, 1)];
  const roi = enScene(T, 'roi', ms), garcon = enScene(T, 'sigmar', ms), { x, y, a } = marteauA(ms);
  ctx.save(); ctx.translate(...ICI);
  for (const { corps, place, allure } of [roi, garcon]) peindreActeur(ctx, corps, place, allure, lumiere);
  halo(surLeManche(ms, -24.5));
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(MARTEAU, MARTEAU); ctx.translate(0, 14); marteau(ctx); ctx.restore();
  for (const i of [0, 1] as const) for (const { corps, place, allure } of i && ms > 9600 ? [garcon, roi] : [roi, garcon]) if (i || allure.mains![0].angle !== undefined || allure.mains![0].doigts === 'saisis') peindreLaMain(ctx, corps, place, allure, i, lumiere);
  if (garcon.allure.mains![0].doigts === 'saisis') peindreLaMain(ctx, garcon.corps, garcon.place, garcon.allure, 0, lumiere); // chacun sa main par-dessus l'avant-bras de l'autre
  ctx.restore();
}
