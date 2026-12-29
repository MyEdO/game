/**
 * LES POSTURES : ce que fait tout le corps, de profil, quand il se bat, encaisse, s'agenouille ou tombe, et comment il passe
 * de l'une à l'autre. Les pieds restent où ils sont posés, les hanches partent les premières, l'arme arrive la dernière.
 * MyEdO/game#7981
 */
import { adoucie, borne, fenetre } from '../peinture';
import { surLArme, type Place } from './acteur';
import type { Corps } from './corps';
import {
  angleDegage,
  angleSurLEpaule,
  appuisDe,
  bassinPose,
  epauleDeProfil,
  hauteurDuCorps,
  longueurDuBras,
  piedDebout,
  portee,
  talonLeve,
  trapu,
  type Allure,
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
  /** Le tour sur lui-même où il en est quand il y arrive : une roulade part de 0 et finit à 1. */
  tour: number;
}
const DEBOUT: Posture = { tour: 0, fond: [0], pres: [0], bassin: [0, 0], penche: 0, hoche: 0, torse: 0, arme: [150, 0.85, 20], libre: [172, 0.95] };
export const POSTURES = {
  debout: {},
  /** En garde, les genoux souples, prêt à partir d'un côté ou de l'autre. */
  garde: { fond: [0.36], pres: [-0.4, 0, 14], bassin: [0, 0.08], penche: 9, hoche: -3, torse: 0.3, arme: [122, 0.7, 28], libre: [206, 0.8] },
  /** Le poids sur la jambe arrière, l'arme derrière la tête. */
  elan: { fond: [0.2, 0.09, -12], pres: [-0.42], bassin: [-0.22, 0.12], penche: -15, hoche: 8, torse: -1, arme: [-48, 0.8, -62], libre: [88, 0.86] },
  /** Le même, dressé, l'arme au-dessus de la tête. */
  elanHaut: { fond: [0.16, 0.05, -8], pres: [-0.4, 0, 16], bassin: [-0.12, 0], penche: -18, hoche: 10, torse: -0.7, arme: [-16, 0.96, -88], libre: [62, 0.9] },
  /** Le coup porté, dans une fente : la jambe avant plie, le talon arrière décolle. */
  fente: { fond: [0.86], pres: [-0.52, 0, 34], bassin: [0.3, 0.26], penche: 22, hoche: -10, torse: 1, arme: [70, 0.99, 66], libre: [222, 0.86] },
  /** Le coup abattu de haut en bas, tout le corps dessus. */
  abat: { fond: [0.8], pres: [-0.5, 0, 38], bassin: [0.3, 0.34], penche: 36, hoche: -14, torse: 1, arme: [76, 0.98, 72], libre: [226, 0.8] },
  /** Là où l'élan du coup l'emmène. */
  suite: { fond: [0.86], pres: [-0.5, 0, 40], bassin: [0.36, 0.32], penche: 34, hoche: -16, torse: 1.2, arme: [106, 0.96, 108], libre: [230, 0.9] },
  /** L'arme levée en travers d'un coup qui vient d'en haut. */
  pare: { fond: [0.3], pres: [-0.56, 0, 10], bassin: [-0.1, 0.2], penche: -4, hoche: 6, torse: 0.4, arme: [56, 0.94, 60], libre: [232, 0.82] },
  /** Le coup reçu : la tête et les bras partent après le corps. */
  recule: { fond: [0.34, 0.06, -20], pres: [-0.6], bassin: [-0.34, 0.12], penche: -26, hoche: 20, torse: -0.5, arme: [112, 0.86, 70], libre: [98, 0.9] },
  /** Plié sur un coup au ventre. */
  plie: { fond: [0.26], pres: [-0.42, 0, 8], bassin: [-0.2, 0.2], penche: 34, hoche: 22, torse: 0, arme: [150, 0.8, 80], libre: [128, 0.5] },
  /** Baissé sous une lame. */
  baisse: { fond: [0.42], pres: [-0.52, 0, 30], bassin: [-0.06, 0.46], penche: 42, hoche: -20, torse: 0, arme: [150, 0.8, 60], libre: [120, 0.6] },
  /** L'arme basse derrière lui, prête à remonter ; remontée, au bout du coup. */
  basse: { fond: [0.34], pres: [-0.42, 0, 14], bassin: [-0.08, 0.2], penche: 20, hoche: -8, torse: -0.8, arme: [204, 0.92, 168], libre: [110, 0.7] },
  remonte: { fond: [0.8], pres: [-0.5, 0, 30], bassin: [0.28, 0.16], penche: 2, hoche: -2, torse: 1, arme: [42, 1, 30], libre: [214, 0.86] },
  /** Sa garde ouverte par un coup, le buste offert. */
  ouvert: { fond: [0.3, 0.04, -14], pres: [-0.55], bassin: [-0.26, 0.1], penche: -24, hoche: 14, torse: -0.9, arme: [-24, 0.98, -44], libre: [70, 0.95] },
  /** Le genou qui monte, puis le pied qui frappe à la hauteur du ventre. */
  genouHaut: { fond: [0.32, 0.5, 20], pres: [-0.08], bassin: [-0.06, 0.05], penche: -4, hoche: 0, torse: -0.2, arme: [128, 0.7, 24], libre: [210, 0.8] },
  coupDePied: { fond: [0.98, 0.62, -50], pres: [-0.14], bassin: [-0.12, 0.06], penche: -26, hoche: 14, torse: -0.4, arme: [140, 0.8, 30], libre: [236, 0.9] },
  /** Campé, la poitrine en avant, les bras écartés vers le bas : il rugit. */
  rugit: { fond: [0.4], pres: [-0.5, 0, 12], bassin: [0.02, 0.2], penche: -12, hoche: -9, torse: 0.2, arme: [138, 0.96, 96], libre: [222, 0.95] },
  /** Ramassé sur ses jambes pour sauter, puis en l'air, l'arme au-dessus de lui. */
  ramasse: { fond: [0.32], pres: [-0.36, 0, 24], bassin: [-0.02, 0.34], penche: 28, hoche: -16, torse: -0.6, arme: [-64, 0.72, -52], libre: [196, 0.8] },
  bond: { fond: [0.42, 0.44, 20], pres: [-0.36, 0.42, 60], bassin: [0.06, -0.36], penche: -10, hoche: 4, torse: -0.8, arme: [-14, 1, -84], libre: [58, 0.95] },
  /** L'épaule en avant, de tout son poids. */
  epaulee: { fond: [0.72], pres: [-0.6, 0, 44], bassin: [0.34, 0.24], penche: 38, hoche: -26, torse: 1.3, arme: [164, 0.74, 24], libre: [150, 0.5] },
  /** Enlevé du sol par un choc, en arrière. */
  projete: { fond: [0.55, 0.32, -40], pres: [0.16, 0.44, -24], bassin: [-0.25, -0.1], penche: -44, hoche: 24, torse: -0.8, arme: [-12, 0.98, -14], libre: [34, 1] },
  /** Ramassé, la tête rentrée, pour rouler. */
  boule: { fond: [0.26], pres: [-0.06], bassin: [-0.1, 0.56], penche: 78, hoche: 40, torse: 0, arme: [140, 0.6, 196], libre: [128, 0.55] },
  /** Un genou à terre. */
  genou: { fond: [0.42], pres: [-0.6, 0, 90], bassin: [-0.04, 0.47], penche: 6, hoche: 4, torse: 0, arme: [112, 0.7, 20], libre: [150, 0.8] },
  /** Les genoux lâchent : le premier temps d'une chute. */
  cede: { fond: [0.16], pres: [-0.24, 0, 40], bassin: [-0.14, 0.38], penche: -8, hoche: 26, torse: 0, arme: [158, 0.9, 120], libre: [150, 0.9] },
  /** Sur ses deux genoux. */
  aGenoux: { fond: [-0.52, 0, 90], pres: [-0.64, 0, 90], bassin: [0, 0.5], penche: 8, hoche: 24, torse: 0, arme: [168, 0.92, 100], libre: [176, 0.95] },
  /** Couché sur le dos, une jambe repliée. */
  surLeDos: { fond: [0.44], pres: [0.74, 0, -30], bassin: [-0.2, 0.84], penche: -87, hoche: -8, torse: 0, arme: [16, 0.92, 20], libre: [188, 0.9] },
  /** Couché face contre terre. */
  surLeVentre: { fond: [-0.86, 0, 80], pres: [-0.7, 0, 80], bassin: [0, 0.84], penche: 86, hoche: -18, torse: 0, arme: [20, 0.9, 10], libre: [150, 0.8] },
} as const satisfies Record<string, Partial<Posture>>;
export type NomDePosture = keyof typeof POSTURES;
/** Où va la main de l'arme quand l'autre tient la hampe avec elle : jamais en travers du visage. */
const A_DEUX_MAINS: Partial<Record<NomDePosture, Prise>> = { garde: [128, 0.66, 32], elan: [-72, 0.6, -34], elanHaut: [16, 1, -78], pare: [34, 1, 62], genou: [118, 0.7, 24] };

/** Où va la main du bouclier : devant lui, et entre lui et le coup quand il pare. */
const AU_BOUCLIER: Partial<Record<NomDePosture, Prise>> = { garde: [104, 0.66], pare: [74, 0.86], recule: [84, 0.7], plie: [104, 0.6], elan: [100, 0.7], elanHaut: [96, 0.7], fente: [120, 0.6], abat: [130, 0.6], genou: [84, 0.7] };

/** Comment on arrive à une posture : posément ; d'un coup sec, de plus en plus vite jusqu'au choc ; projeté, vite puis de
 *  moins en moins ; en tombant. */
export type Rythme = 'doux' | 'sec' | 'jete' | 'tombe';
const RYTHMES: Record<Rythme, (u: number) => number> = { doux: adoucie, sec: (u) => u ** 2.4, jete: (u) => 1 - (1 - u) ** 3, tombe: (u) => u ** 1.8 };
/** Un temps du jeu d'un corps : son instant, où il se tient dans la scène, sa posture, comment il y arrive, et ses retouches. */
export type Temps = readonly [ms: number, x: number, posture: NomDePosture, rythme?: Rythme, retouches?: Partial<Posture>];

const ORDRE = ['fond', 'pres', 'bassin', 'penche', 'hoche', 'torse', 'arme', 'libre'] as const;
/** La part du temps d'un passage que chacun attend avant de partir, et celle où il est arrivé : des hanches au poignet. */
const RELAIS: Record<(typeof ORDRE)[number], readonly [part: number, arrive: number]> = { fond: [0, 0.8], pres: [0, 0.85], bassin: [0, 0.82], penche: [0.06, 0.92], torse: [0.08, 0.94], libre: [0.05, 1], hoche: [0.16, 1], arme: [0.14, 1] };
const enNombres = (v: number | readonly (number | undefined)[]): number[] => (typeof v === 'number' ? [v] : [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0]);
const RAD = Math.PI / 180;

/** La posture d'un `corps` pris au vol à l'`allure`, de profil : ce qu'il joue ensuite part de là sans saut. */
export function saisir(corps: Corps, allure: Allure): Partial<Posture> {
  const H = -corps.hanche, appuis = appuisDe(corps, allure), prise = (i: 0 | 1): Prise => {
    const [ex, ey] = epauleDeProfil(corps, i), { ou: [x, y], angle = 0, plusBas = 0 } = allure.mains![i];
    const direction = Math.atan2(x - ex, ey - y) / RAD;
    return [direction < -90 ? direction + 360 : direction, Math.hypot(x - ex, y - ey) / longueurDuBras(corps.bras![i]), angle / RAD, plusBas];
  };
  const pied = (i: 0 | 1): Pied => (appuis ? [(appuis[i].x - piedDebout(corps, i)) / H / ecartDesPieds(corps), (appuis[i].leve ?? 0) / H, (appuis[i].angle ?? 0) / RAD] : [0]);
  return { fond: pied(corps.deCote ? 1 : 0), pres: pied(corps.deCote ? 0 : 1), bassin: [0, (bassinPose(corps, allure)[1] - hauteurDuCorps(corps, allure)) / H], penche: (allure.penche ?? 0) / RAD, hoche: (allure.hoche ?? 0) / RAD, ...(allure.mains ? { libre: prise(0), arme: prise(1) } : {}) };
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
  const haut = Math.min(...yeux.map(([x, y]) => vers(x, y))) - 12, bas = vers(bouche[0] + bouche[2], bouche[1] + bouche[3]) + 14;
  const d = direction <= haut || direction >= bas ? direction : direction < haut + (bas - haut) * 0.3 ? haut : bas;
  if (d < bas || d > 180) return [d, loin, angle];
  const l = longueurDuBras(corps.bras![1]) * loin;
  return [d, loin, angleDegage(corps, [ex + Math.sin(d * RAD) * l, ey - Math.cos(d * RAD) * l], angle * RAD) / RAD];
}

export interface Joue { x: number; allure: Allure }
/** Ce que joue `corps` à `ms` en passant par chaque temps de `jeu` : sa place et son allure. `objet` : ce que tient sa main
 *  droite ; `aDeux`, de 0 à 1 : l'autre la rejoint sur la hampe, `ecart` longueurs de bras plus bas ; `demiTour` : l'instant où il se retourne ;
 *  `traineDe` : sa cape traîne derrière lui. Entre deux temps qui se tiennent, il respire et se balance. */
export function jouer(corps: Corps, ms: number, jeu: readonly Temps[], { echelle, versLaGauche = false, objet, aDeux = 0, ecart: ecartDesMains = ECART_DES_MAINS, graine = 0, visage, demiTour = Infinity, traineDe = true }: { echelle: number; versLaGauche?: boolean; objet?: Main['tient']; aDeux?: number; ecart?: number; graine?: number; visage?: Mimique; demiTour?: number; traineDe?: boolean }): Joue {
  const suivant = jeu.findIndex(([t]) => t > ms), b = jeu[suivant < 0 ? jeu.length - 1 : suivant], a = suivant < 0 ? b : jeu[Math.max(0, suivant - 1)];
  const u = a === b ? 1 : fenetre(ms, a[0], b[0]), loi = RYTHMES[b[3] ?? 'doux'], aGauche = versLaGauche !== ms >= demiTour, sens = aGauche ? -1 : 1, H = -corps.hanche, ecart = ecartDesPieds(corps), aLEcu = !!corps.deCote?.pieces.some(({ nom }) => nom === 'bouclier');
  const [A, B] = [a, b].map(([, , nom, , retouches]): Posture => {
    const p: Posture = { ...DEBOUT, ...POSTURES[nom] }, deux = enNombres(A_DEUX_MAINS[nom] ?? p.arme);
    const q = { ...p, arme: enNombres(p.arme).map((v, i) => v + (deux[i] - v) * aDeux) as unknown as Prise, ...(aLEcu ? { libre: AU_BOUCLIER[nom] ?? p.libre } : {}), ...retouches };
    return { ...q, arme: aSaPlace(corps, q.arme) };
  });
  const a_ = (cle: (typeof ORDRE)[number]) => { const [part, arrive] = RELAIS[cle]; return loi(borne((u - part) / (arrive - part))); };
  const entre = (cle: (typeof ORDRE)[number]) => { const [v, w, k] = [enNombres(A[cle]), enNombres(B[cle]), a_(cle)]; return v.map((q, i) => q + (w[i] - q) * k); };
  const x = a[1] + (b[1] - a[1]) * a_('bassin'), avant = traineDe ? jouer(corps, ms - RETARD, jeu, { echelle, versLaGauche, traineDe: false }) : null;
  /** Un pied va de sa place posée à la suivante, au sol de la scène, et se lève s'il change de place. */
  const pied = (cle: 'fond' | 'pres', i: 0 | 1) => {
    const k = a_(cle), [v, w] = [A[cle], B[cle]].map(enNombres), [x0, x1] = [a[1] + sens * v[0] * ecart * H * echelle, b[1] + sens * w[0] * ecart * H * echelle], pas = Math.abs(x1 - x0) / (H * echelle);
    return { x: piedDebout(corps, i) + (sens * (x0 + (x1 - x0) * k - x)) / echelle, leve: H * (v[1] + (w[1] - v[1]) * k + Math.min(0.14, 0.34 * Math.max(0, pas - 0.04)) * Math.sin(Math.PI * k)), angle: Math.min(talonLeve(corps, i), RAD * (v[2] + (w[2] - v[2]) * k)) };
  };
  const [bx, by] = entre('bassin'), [penche] = entre('penche'), [hoche] = entre('hoche'), [torse] = entre('torse'), couche = Math.min(1, Math.abs(penche) / 80);
  /** Son balancement : un corps qui se tient ne se fige pas. */
  const vie = (1 - couche) * Math.sin(ms / 330 + graine), lent = (1 - couche) * Math.sin(ms / 710 + graine * 2.3);
  const main = (i: 0 | 1): Point => { const [dir, loin] = entre(i ? 'arme' : 'libre'), [ex, ey] = epauleDeProfil(corps, i, torse), l = longueurDuBras(corps.bras![i]) * loin, d = RAD * (dir + 1.6 * vie); return [ex + Math.sin(d) * l, ey - Math.cos(d) * l]; };
  const droite: Main = { ou: main(1), angle: RAD * (entre('arme')[2] + 2.4 * lent), plusBas: entre('arme')[3], ...(objet ? { tient: objet } : {}) }, k = ecartDesMains * longueurDuBras(corps.bras![1]);
  const [gx, gy] = main(0), gauche: Main = { ou: [gx + (droite.ou[0] - k * Math.sin(droite.angle!) - gx) * aDeux, gy + (droite.ou[1] + k * Math.cos(droite.angle!) - gy) * aDeux], ...(aDeux > 0.5 ? { tient: 'hampe', angle: droite.angle } as const : {}) };
  /** Au milieu d'un demi-tour, on le voit de face, et son arme passe devant lui d'un côté à l'autre, sous son visage ; ce qu'il tient la tête en bas y reste, ce qu'il lève reste levé, ce qu'il a à l'épaule y reste. */
  if (corps.deCote && Math.abs(ms - demiTour) < VOLTE) {
    const v = (ms - demiTour) / VOLTE, [direction, , angle] = entre('arme'), basse = angle > 120, haute = Math.abs(direction) < 60, L = longueurDuBras(corps.bras![1]), [, haut] = corps.bras![1].epaule;
    const auPoint: [Point, number] = basse ? [[L * 0.3 * v, haut + L * 0.92], Math.PI] : haute ? [[L * 0.3 * v, haut - L * 0.98], RAD * angle * 0.6 * v] : angle < -20 ? [[corps.bras![1].epaule[0] + L * 0.1, haut + L * 0.5], 0.7] : [[L * 0.3 * v, haut + L * 0.8], 0.32 * v];
    const tenue: Main = { ou: auPoint[0], angle: auPoint[1], ...(objet ? { tient: objet } : {}) };
    return { x, allure: { vue: 'face', versLaGauche: !versLaGauche, bassin: [0, by * H], mains: [haute && aDeux > 0.5 ? { ou: [tenue.ou[0] - k * Math.sin(tenue.angle!), tenue.ou[1] + k * Math.cos(tenue.angle!)], tient: 'hampe', angle: tenue.angle! } : { ou: portee(corps, 0, -0.1, 0.92) }, tenue], ...(visage ? { visage } : {}) } };
  }
  return { x, allure: {
    ...(Math.abs(ms - demiTour) < VOLTE ? { vue: 'face', quart: Math.abs(ms - demiTour) / VOLTE * 0.8 } as const : { vue: 'profil' } as const), versLaGauche: aGauche, appuis: corps.deCote ? [pied('pres', 0), pied('fond', 1)] : [pied('fond', 0), pied('pres', 1)], bassin: [bx * H + 0.5 * lent, by * H + 0.45 * vie], penche: RAD * (penche + 0.8 * lent), hoche: RAD * hoche, torse,
    ...(avant ? { traine: Math.max(-1, Math.min(1, (sens * (x - avant.x)) / echelle / (0.32 * H) + (bx * H - avant.allure.bassin![0]) / (0.32 * H) + (RAD * penche - avant.allure.penche!) * 0.9)) } : {}),
    ...(B.tour ? { roule: 2 * Math.PI * (A.tour + (B.tour - A.tour) * u) } : {}), mains: [gauche, droite], souffle: 0.5 + 0.5 * Math.sin(ms / 420 + graine), ...(visage ? { visage } : {}),
  } };
}
/** De combien une cape suit en retard, en millisecondes. */
const RETARD = 130;
/** Le temps d'un demi-tour, de part et d'autre de son milieu, où l'on voit le corps de face, en millisecondes. */
const VOLTE = 110;
/** De combien les deux mains s'écartent sur une hampe que l'on frappe, en longueurs de bras. */
const ECART_DES_MAINS = 0.3;

/** Le temps que laisse derrière elle une arme lancée, en millisecondes, et la vitesse où on la voit, en unités par milliseconde. */
const SILLAGE = 90, VIVE = 0.22;
/** Le sillage de l'arme de `corps`, longue de `long`, dont `a` donne la place et l'allure à chaque instant : visible quand elle
 *  frappe, jamais quand elle se balance ou qu'il se retourne. */
export function peindreLeSillage(ctx: CanvasRenderingContext2D, corps: Corps, ms: number, a: (ms: number) => { place: Place; allure: Allure }, long: number, couleur: string): void {
  if (a(ms).allure.roule || a(ms).allure.vue !== 'profil' || a(ms - SILLAGE).allure.vue !== 'profil') return;
  const points = Array.from({ length: 10 }, (_, i) => { const { place, allure } = a(ms - SILLAGE + (SILLAGE * i) / 9); return [surLArme(corps, place, allure, long * 0.35), surLArme(corps, place, allure, long)] as const; });
  const { echelle } = a(ms).place, vitesse = points.slice(1).reduce((d, [, q], i) => d + Math.hypot(q[0] - points[i][1][0], q[1] - points[i][1][1]), 0) / SILLAGE / echelle;
  if (vitesse < VIVE) return;
  ctx.save(); ctx.fillStyle = couleur;
  for (let i = 1; i < points.length; i++) {
    const [[a0, b0], [a1, b1]] = [points[i - 1], points[i]];
    ctx.globalAlpha = 0.42 * Math.min(1, (vitesse - VIVE) / VIVE) * (i / points.length) ** 1.6;
    ctx.beginPath(); ctx.moveTo(...a0); ctx.lineTo(...b0); ctx.lineTo(...b1); ctx.lineTo(...a1); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
