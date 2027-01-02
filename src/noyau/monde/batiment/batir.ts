/** Le dedans d'un bâtiment en trois dimensions, bâti sur son plan (`plan.ts`) : planchers percés, cloisons, garde-corps, volées et cave. MyEdO/game#7260 */
import earcut from 'earcut';
import {
  carreDeLaDistanceAuSegment,
  dansLeContour,
  resteSansConvexes,
  carreDeLEcart,
} from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import { enPierre, patine, type AtelierDeBati, type PointDeBati, type UsureDuBati, type UvDeBati } from '../bati/atelier';
import { battantDePorte } from '../bati/charniere';
import { CHENE, MAIN_COURANTE, NOYAU } from '../bati/escalierEnBois';
import { escaliersEnRuine } from '../bati/escaliersEnRuine';
import type { Delabrement } from '../bati/fenetresEnRuine';
import { friseDuDedans } from '../bati/pierreNaine';
import { panEnRuine, plancherEnRuine, soliver } from '../bati/plafondsEnRuine';
import type { PorteDuBati } from '../bati/portesDuBati';
import { RAYON_DE_L_OEIL_M } from '../relief';
import { vantailDerobe } from './porteDerobee';
import { vantailEnRuine } from './porteEnRuine';
import { revetirLaCave } from './appareilDeCave';
import { voute } from './voute';
import {
  boutsDeVolee,
  cotesDe,
  dansUn,
  entrePoints,
  estUneFosse,
  HAUTEUR_DE_GARDE_CORPS_M,
  HAUTEUR_DE_TETE_M,
  PLANCHER_M,
  tremiesDe,
  type Paroi,
  type PlancherDuPlan,
  type PlanDuBatiment,
  type Point,
  type VoleeDuPlan,
} from './plan';

/** Le parement d'un mur du dedans : sa matière du volume et sa teinte. */
export const PAREMENTS: Readonly<Record<PlanDuBatiment['matiere'], { mat: string; teinte: number }>> = {
  mortar: { mat: 'torchis', teinte: 0xe7d5b9 }, worn: { mat: 'worn', teinte: 0xa87f58 }, planchesClaires: { mat: 'planche', teinte: 0xf2d6a0 }, stone: { mat: 'stone', teinte: 0xb9afa1 },
  ashlar: { mat: 'ashlar', teinte: 0xaeb3b8 }, pierreNaine: { mat: 'pierreNaine', teinte: 0x565b61 }, platre: { mat: 'platre', teinte: 0xeadfc8 }, lambris: { mat: 'platre', teinte: 0xe3d6ba },
};
/** Le lambris d'un mur : sa hauteur, le pas de ses montants (m) et ses teintes de chêne. */
export const LAMBRIS = { hauteurM: 1.02, pasM: 0.62, montantM: 0.08, panneau: 0x7d5534, cadre: 0x64432a } as const;
/** Le revêtement d'un sol : sa matière, sa teinte, et les mètres que couvre une fois la matière sur chaque axe. */
interface Revetement { mat: string; teinte: number; pas: readonly [number, number] }
const PLANCHER_DE_BOIS: Revetement = { mat: 'worn', teinte: 0xb28b62, pas: [2.8, 2.8] };
/** De grandes dalles usées, de tailles mêlées. */
const SOL_DE_PIERRE: Revetement = { mat: 'dallage', teinte: 0xa39a88, pas: [3.4, 3.4] };
/** Les dalles sombres d'un ouvrage des Nains, lavées à grande eau. */
const SOL_DES_NAINS: Revetement = { mat: 'dalleMouillee', teinte: 0x5c5d5e, pas: [2.6, 2.6] };
/** Le plafond de pierre d'un ouvrage des Nains. */
const PLAFOND_DES_NAINS: Revetement = { mat: 'pierreNaine', teinte: 0x3d4146, pas: [3.6, 3.6] };
/** Ce qu'on foule et ce qu'on voit au-dessus de sa tête d'un plancher de `matiere`, au `niveau` donné ; le bois à défaut. */
export const revetementsDuPlancher = ({ matiere, dallage }: Pick<PlanDuBatiment, 'matiere' | 'dallage'>, niveau: number): { dessus?: Revetement; dessous?: Revetement } =>
  matiere === 'pierreNaine' ? { dessus: SOL_DES_NAINS, dessous: PLAFOND_DES_NAINS } : matiere === 'stone' || (dallage && !niveau) ? { dessus: SOL_DE_PIERRE } : {};
/** Les dalles d'une cave, noircies d'humidité. */
const SOL_DE_CAVE: Revetement = { ...SOL_DE_PIERRE, teinte: 0x857c70 };
const ECART_DES_BALUSTRES_M = 0.24;
/** Le jour (m) entre la tête d'une cloison et le plancher qui la couvre. */
const JOUR_DE_TETE_M = 0.02;
const POTEAU_M = 0.14;
/** L'écart (m) des poteaux d'une cloison de torchis. */
const ECART_DES_POTEAUX_M = 1.3;
/** Le giron (m) sous lequel une volée est une échelle de meunier : ni contremarche ni rampe. */
const GIRON_D_ECHELLE_M = 0.15;
/** Le dénivelé (m) sous lequel une volée n'a pas de rampe. */
const SANS_RAMPE_M = 0.8;
/** De combien (m) le plafond d'un étage passe sous le plancher qui le couvre. */
export const SOUS_FACE_M = 0.05;
const FER = 0x443d37;
/** Un arc de pierre : sa flèche par mètre de demi-portée, la largeur de ses piédroits, la hauteur de ses impostes et de ses claveaux, et leur saillie (m). */
const ARC_DE_PIERRE = { fleche: 0.42, piedroitM: 0.3, imposteM: 0.16, claveauM: 0.26, saillieM: 0.035 } as const;

/** Le plancher `contour` à la cote `y`, moins ses `trous` ; le même fil pour toute la pièce. */
export function plancherPerce(a: AtelierDeBati, contour: readonly Point[], y: number, trous: readonly Point[][], { mat, teinte, pas }: Revetement = PLANCHER_DE_BOIS) {
  const { x: ox, y: oz } = contour[0], indices = earcut(contour.flatMap(({ x, y: z }) => [x, z]));
  a.base(ox, oz);
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = indices.slice(i, i + 3).map((k) => [contour[k].x, contour[k].y]);
    for (const reste of resteSansConvexes(triangle, trous)) {
      const pts = reste.map(([x, z]): PointDeBati => [x - ox, y, z - oz]);
      a.face(mat, teinte, pts, 1, 1, 0, 0, pts.map(([u, , v]): UvDeBati => [u / pas[0], v / pas[1]]), 'exacts');
    }
  }
}

/** Le repère de `a` posé en `p`, son premier axe vers `q` ; la distance de l'un à l'autre. */
function selon(a: AtelierDeBati, p: Point, q: Point) {
  a.base(p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x));
  return Math.hypot(q.x - p.x, q.y - p.y);
}

/** La baie sans vantail d'un mur de pierre, de `g` à `d` et de la cote `bas` à `haut` : un arc surbaissé à claveaux sur ses deux piédroits de `piedroitM` de large. */
function arcDePierre(a: AtelierDeBati, [g, d, bas, haut]: readonly [number, number, number, number], ep: number, piedroitM: number, mat: string, teinte: number) {
  const { fleche, imposteM, claveauM, saillieM } = ARC_DE_PIERRE, r = (d - g) / 2, f = Math.min(fleche * r, haut - bas - HAUTEUR_DE_TETE_M), naissance = haut - f, clair = patine(teinte, 1.1);
  for (const [u, s] of [[g, -1], [d, 1]]) {
    const n = Math.max(2, Math.round((naissance - bas) / 0.42)), h = (naissance - bas) / n;
    for (let i = 0; i < n; i++) a.box(u + s * (piedroitM / 2 - 0.02), bas + (i + 0.5) * h, 0, piedroitM - (i % 2) * 0.03, h - 0.012, ep + 2 * saillieM - (i % 2) * 0.02, 'ashlar', patine(clair, 0.95 + 0.05 * (i % 3)));
    for (const [y, l] of [[naissance - imposteM / 2, imposteM], [bas + 0.09, 0.18]]) a.box(u + s * (piedroitM / 2 - 0.02), y, 0, piedroitM + 0.08, l, ep + 2 * saillieM + 0.08, 'ashlar', clair);
  }
  const claveaux = 2 * Math.max(3, Math.round(r / 0.3)) + 1, au = (t: number): readonly [number, number] => [g + (d - g) * t, naissance + f * Math.sqrt(1 - (2 * t - 1) ** 2)];
  for (let i = 0; i < claveaux; i++) {
    const [x, y] = au(i / claveaux), [X, Y] = au((i + 1) / claveaux), cle = i === (claveaux - 1) / 2, e = claveauM + (cle ? 0.08 : 0), l = Math.hypot(X - x, Y - y), nx = -(Y - y) / l * e / 2, ny = (X - x) / l * e / 2;
    a.rod([x + nx, y + ny, 0], [X + nx, Y + ny, 0], e, ep + 2 * saillieM + (cle ? 0.06 : 0), patine(clair, 0.94 + 0.04 * (i % 3)), 'ashlar');
    for (const s of [-1, 1]) {
      const pts: PointDeBati[] = [[x, y, s * ep / 2], [X, Y, s * ep / 2], [X, haut + 0.01, s * ep / 2], [x, haut + 0.01, s * ep / 2]];
      a.face(mat, teinte, s > 0 ? pts : pts.reverse(), (X - x) / 1.5, (haut - y) / 1.5);
    }
  }
}

/** Les planches clouées d'un mur, à plat l'une sur l'autre : leur largeur, le jour qui les sépare, la longueur d'un aplomb à l'autre (m). */
const BARDEAU = { hauteurM: 0.21, jourM: 0.008, longM: 2.3 } as const;
/** Couvre de planches le mur de `debut` à `fin` et de la cote `bas` à `haut` : chacune à `poser`, d'où, jusqu'où, et sa teinte. */
export function planchesDuMur([debut, fin, bas, haut]: readonly [number, number, number, number], teinte: number, graine: number, poser: (de: readonly [number, number], a: readonly [number, number], teinte: number, rang: number) => void) {
  const n = Math.max(1, Math.round((haut - bas) / BARDEAU.hauteurM)), h = (haut - bas) / n, { jourM, longM } = BARDEAU, de = seedStream(hash32('planches du mur', graine));
  for (let i = 0; i < n; i++) for (let u = debut, l = longM * (0.35 + 0.65 * de()); u < fin - 1e-3; l = longM * (0.8 + 0.4 * de())) {
    const v = fin - u - l < 0.4 ? fin : u + l;
    poser([u, bas + i * h], [v - (v < fin ? jourM / 2 : 0), bas + (i + 1) * h - jourM], patine(teinte, 0.8 + 0.32 * de()), i);
    u = v;
  }
}
/** Ce que l'image d'une planche couvre (m). */
export const PLANCHE_IMAGEE_M = 1.7;

/** De combien (m) le mur d'une cave s'arrête en deçà du nu de sa maison, que la pente peut mettre au jour. */
const RETRAIT_SOUS_TERRE_M = 0.02;
/** Le mur de pierre d'une cave que la terre touche au dos : sa seule moitié du côté `dedans`. */
function murDeTerre(a: AtelierDeBati, { a: p, b: q, epaisseur, bas, haut: plafond, matiere = 'mortar' }: Paroi, dedans: number) {
  const l = selon(a, p, q), haut = plafond - JOUR_DE_TETE_M, { mat, teinte } = PAREMENTS[matiere], ep = epaisseur / 2 - RETRAIT_SOUS_TERRE_M;
  a.box(l / 2, (bas + haut) / 2, dedans * (epaisseur / 2 - ep / 2), l, haut - bas, ep, mat, teinte);
}

/** Une cloison entre deux poteaux, qui ferment ses angles. */
function cloison(a: AtelierDeBati, { a: p, b: q, epaisseur: ep, bas, haut: plafond, baies, matiere = 'mortar' }: Paroi, delabrement?: Delabrement) {
  const l = selon(a, p, q), haut = plafond - JOUR_DE_TETE_M, { mat, teinte } = PAREMENTS[matiere], pierre = enPierre(matiere), bois = 'oak', brun = 0x6b4a30;
  const pan = (debut: number, fin: number, sol: number, tete: number) => {
    if (fin - debut <= 0.01 || tete - sol <= 0.01) return;
    if (delabrement && !pierre) panEnRuine(a, delabrement, graineDe(p, bas), [debut, fin, sol, tete], ep, mat, teinte);
    else if (mat === 'worn') {
      a.box((debut + fin) / 2, (sol + tete) / 2, 0, fin - debut, tete - sol, ep * 0.6, mat, patine(teinte, 0.35));
      planchesDuMur([debut, fin, sol, tete], teinte, graineDe(p, sol), ([u, v], [U, V], ton, i) => a.box((u + U) / 2, (v + V) / 2, 0, U - u, V - v, ep - (i % 2) * 0.01, mat, ton, PLANCHE_IMAGEE_M));
    } else a.box((debut + fin) / 2, (sol + tete) / 2, 0, fin - debut, tete - sol, ep, mat, teinte);
  };
  const lisse = (debut: number, fin: number, y: number, h: number) => {
    if (fin - debut > 0.01) a.box((debut + fin) / 2, y, 0, fin - debut, h, ep + 0.024, bois, brun);
  };
  /** Le lambris du mur plein de `debut` à `fin`, jusqu'à la cote `tete` au plus. */
  const lambrisser = (debut: number, fin: number, tete = haut) => {
    const cime = Math.min(tete, bas + LAMBRIS.hauteurM);
    if (matiere !== 'lambris' || fin - debut < 0.02) return;
    a.box((debut + fin) / 2, (bas + cime) / 2, 0, fin - debut, cime - bas, ep + 0.012, bois, LAMBRIS.panneau);
    const travees = Math.max(1, Math.round((fin - debut) / LAMBRIS.pasM)), pas = (fin - debut) / travees;
    for (let i = 1; i < travees; i++) a.box(debut + i * pas, (bas + cime) / 2, 0, LAMBRIS.montantM, cime - bas, ep + 0.024, bois, LAMBRIS.cadre);
    a.box((debut + fin) / 2, cime, 0, fin - debut, 0.06, ep + 0.05, bois, LAMBRIS.cadre);
  };
  /** Les poteaux et l'entretoise qui tiennent le torchis du mur plein de `debut` à `fin`. */
  const colombage = (debut: number, fin: number) => {
    if (matiere !== 'mortar' || fin - debut < ECART_DES_POTEAUX_M / 2) return;
    const travees = Math.max(1, Math.round((fin - debut) / ECART_DES_POTEAUX_M));
    for (let i = 1; i < travees; i++) a.box(debut + i * (fin - debut) / travees, (bas + haut) / 2, 0, 0.12, haut - bas, ep + 0.03, bois, brun);
    lisse(debut, fin, bas + (haut - bas) / 2, 0.11);
  };
  const percees = [...baies].sort((m, n) => m.debut - n.debut);
  let debut = 0;
  for (const { debut: g, fin: d, bas: seuil, haut: linteau, derobee, battant, travee } of percees) {
    pan(debut, g, bas, haut);
    lambrisser(debut, g - 0.09);
    if (!derobee) colombage(debut, g - 0.09);
    pan(g, d, bas, bas + seuil);
    lambrisser(g, d, bas + seuil);
    pan(g, d, bas + linteau, haut);
    if (!pierre) lisse(debut, g - (derobee ? 0 : 0.09), bas + 0.07, 0.14);
    debut = d;
    // Une porte dérobée n'a pas d'huisserie : rien ne la dit dans son mur.
    if (derobee) continue;
    if (pierre && !battant) { arcDePierre(a, [g, d, bas + seuil, bas + linteau], ep, travee ? Math.min(ARC_DE_PIERRE.piedroitM, ep / 2 + 0.015) : ARC_DE_PIERRE.piedroitM, mat, teinte); continue; }
    for (const u of [g - 0.045, d + 0.045]) a.box(u, bas + linteau / 2, 0, 0.09, linteau, ep + 0.03, bois, brun);
    a.box((g + d) / 2, bas + linteau + 0.05, 0, d - g + 0.18, 0.1, ep + 0.03, bois, brun);
  }
  pan(debut, l, bas, haut);
  lambrisser(debut ? debut + 0.09 : 0, l);
  colombage(debut ? debut + 0.09 : 0, l);
  const poteau = pierre ? { cote: ep, mat, teinte } : { cote: ep + 0.036, mat: bois, teinte: brun };
  for (const u of [0, l]) a.box(u, (bas + haut) / 2, 0, poteau.cote, haut - bas, poteau.cote, poteau.mat, poteau.teinte);
  if (matiere === 'pierreNaine') for (const s of [-1, 1]) friseDuDedans(a, [0, l], haut, s * ep / 2, s, teinte);
  if (pierre) return;
  lisse(debut ? debut + 0.09 : 0, l, bas + 0.07, 0.14);
  lisse(0, l, haut - 0.08, 0.16);
}

/** Une main courante de `p` à `q` (repère courant) sur ses balustres, au-dessus des cotes `y0` et `y1`. */
function rampe(a: AtelierDeBati, p: Point, q: Point, y0: number, y1: number) {
  const l = Math.hypot(q.x - p.x, q.y - p.y), n = Math.max(1, Math.round(l / ECART_DES_BALUSTRES_M)), h = HAUTEUR_DE_GARDE_CORPS_M;
  if (l < 0.05) return;
  a.rod([p.x, y0 + h, p.y], [q.x, y1 + h, q.y], 0.066, 0.062, MAIN_COURANTE, 'oak');
  a.rod([p.x, y0 + 0.1, p.y], [q.x, y1 + 0.1, q.y], 0.05, 0.05, NOYAU, 'oak');
  for (let i = 0; i <= n; i++) {
    const { x, y } = entrePoints(p, q, i / n), pied = y0 + (y1 - y0) * i / n, ep = i === 0 || i === n ? 0.075 : 0.036;
    a.box(x, pied + h / 2, y, ep, h, ep, 'oak', NOYAU);
  }
}

/** Deux lisses de fer de `p` à `q` sur leurs montants. */
function rampeDeFer(a: AtelierDeBati, p: Point, q: Point, y0: number, y1: number) {
  const n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 0.9)), h = HAUTEUR_DE_GARDE_CORPS_M;
  for (const k of [h, h / 2]) a.rod([p.x, y0 + k, p.y], [q.x, y1 + k, q.y], 0.055, 0.055, FER, 'iron');
  for (let i = 0; i <= n; i++) {
    const { x, y } = entrePoints(p, q, i / n), pied = y0 + (y1 - y0) * i / n;
    a.rod([x, pied - 0.06, y], [x, pied + h, y], 0.065, 0.065, FER, 'iron');
  }
}

function gardeCorps(a: AtelierDeBati, { a: p, b: q, bas, baies }: Paroi, lisse = rampe) {
  const l = selon(a, p, q);
  let debut = 0;
  const jusqua = (fin: number) => { if (fin - debut > 0.08) lisse(a, { x: debut, y: 0 }, { x: fin, y: 0 }, bas, bas); };
  for (const { debut: g, fin: d } of [...baies].sort((m, n) => m.debut - n.debut)) {
    jusqua(Math.min(l, g));
    debut = Math.max(debut, d);
  }
  jusqua(l);
}

/** Le bord d'un plancher crevé : ses planches cassées pendent `vers` le vide, le plafond de dessous en lambeaux. */
function bordCreve(a: AtelierDeBati, { a: p, b: q, bas }: Paroi, vers: Point) {
  const l = Math.hypot(q.x - p.x, q.y - p.y), n = Math.max(1, Math.round(l / 0.17)), de = seedStream(hash32('bord crevé', Math.round(p.x * 100), Math.round(p.y * 100)));
  a.base(0, 0);
  for (let i = 0; i < n; i++) {
    const m = entrePoints(p, q, (i + 0.5) / n);
    for (const y of [bas - 0.02, bas - 0.15]) {
      const long = 0.06 + 0.42 * de() ** 2, chute = long * (0.1 + 0.9 * de());
      a.rod([m.x - 0.1 * vers.x, y, m.y - 0.1 * vers.y], [m.x + long * vers.x, y - chute, m.y + long * vers.y], (l / n) * (0.6 + 0.35 * de()), 0.028, patine(PLANCHER_DE_BOIS.teinte, 0.6 + 0.4 * de()), 'worn');
    }
  }
}

const longeUnMur = (murs: readonly Paroi[], p: Point, y: number) =>
  murs.some((m) => m.bas <= y && m.haut > y && Math.sqrt(carreDeLaDistanceAuSegment(p, m.a, m.b)) < m.epaisseur / 2 + 0.2);

/** La graine des ouvrages d'une volée ou d'un garde-corps qui part de `p` à la cote `y`. */
const graineDe = (p: Point, y: number) => hash32(Math.round(100 * p.x), Math.round(100 * p.y), Math.round(100 * y));

/** L'épaisseur (m) de la voûte qui porte une volée de pierre sous laquelle on monte. */
const VOUTE_M = 0.22;

/** Un bloc du massif d'un escalier de pierre, de `x0` à `x1` et de `y0` à `y1` : ses joints suivent ceux du bloc voisin. */
function blocDuMassif(a: AtelierDeBati, x0: number, x1: number, y0: number, y1: number, largeur: number) {
  const r = largeur / 2, pan = (pts: PointDeBati[], uv: (p: PointDeBati) => UvDeBati) => a.face('stone', PAREMENTS.stone.teinte, pts, 1, 1, 0, 0, pts.map(uv), 'exacts');
  a.sculpture(() => {
    for (const s of [1, -1]) {
      const [g, d] = s > 0 ? [x0, x1] : [x1, x0];
      pan([[g, y0, s * r], [d, y0, s * r], [d, y1, s * r], [g, y1, s * r]], ([x, y]) => [s * x / 3, y / 3]);
    }
    for (const [x, s] of [[x1, 1], [x0, -1]]) pan([[x, y0, s * r], [x, y0, -s * r], [x, y1, -s * r], [x, y1, s * r]], ([, y, z]) => [-s * z / 3, y / 3]);
    pan([[x0, y1, r], [x1, y1, r], [x1, y1, -r], [x0, y1, -r]], ([x, , z]) => [x / 3, z / 3]);
  });
}

/** Marches, limons et rampes ; une rive longée d'un mur n'a pas de rampe. */
function volee(a: AtelierDeBati, { troncons, largeur, pierre }: VoleeDuPlan, murs: readonly Paroi[], delabrement?: Delabrement) {
  const r = largeur / 2;
  // Quelques marches n'ont pas de rampe.
  const basse = troncons[troncons.length - 1].haut - troncons[0].bas < SANS_RAMPE_M, longe = (p: Point, y: number) => basse || longeUnMur(murs, p, y);
  const voisin = (p: Point) => troncons.filter((t) => carreDeLaDistanceAuSegment(p, t.a, t.b) < (r + 0.04) ** 2).length > 1;
  for (const { a: p, b: q, bas, haut, marches, massif } of troncons) {
    const l = selon(a, p, q), u = { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
    const auPlan = (x: number, z: number) => ({ x: p.x + u.x * x - u.y * z, y: p.y + u.y * x + u.x * z });
    const ruine = !pierre && delabrement ? escaliersEnRuine(a, delabrement, graineDe(p, bas)) : undefined, garde = ruine?.rampe ?? ((...bouts: [Point, Point, number, number]) => (pierre ? rampeDeFer : rampe)(a, ...bouts));
    if (!marches) {
      if (ruine) ruine.palier(l, bas, largeur);
      else if (pierre) {
        const dessous = massif ?? bas - VOUTE_M;
        if (bas > dessous) blocDuMassif(a, 0, l, dessous, bas, largeur);
        a.box(l / 2, bas - 0.06, 0, l, 0.12, largeur + 0.05, 'stone', PAREMENTS.stone.teinte);
      } else {
        a.box(l / 2, bas - 0.035, 0, l, 0.07, largeur, 'oak', CHENE);
        a.box(l / 2, bas - 0.13, 0, l, 0.12, largeur - 0.06, 'oak', NOYAU);
      }
      const coins = [{ x: 0, y: -r }, { x: l, y: -r }, { x: l, y: r }, { x: 0, y: r }];
      coins.forEach((c, i) => {
        const d = coins[(i + 1) % 4], milieu = auPlan((c.x + d.x) / 2, (c.y + d.y) / 2);
        const dedans = (s: Point) => ({ x: s.x + (s.x ? -0.04 : 0.04), y: s.y + (s.y > 0 ? -0.04 : 0.04) });
        if (!longe(milieu, bas) && !voisin(milieu)) garde(dedans(c), dedans(d), bas, bas);
      });
      continue;
    }
    const giron = l / marches, pas = (haut - bas) / marches, pente = (x: number) => bas + x * pas / giron;
    if (pierre) {
      for (let i = 0; i < marches; i++) {
        const y = bas + (i + 1) * pas, dessous = massif ?? Math.max(bas, y - pas - 0.08);
        blocDuMassif(a, i * giron, (i + 1) * giron, dessous, y, largeur);
        a.box((i + 0.5) * giron - 0.015, y - 0.025, 0, giron + 0.03, 0.05, largeur + 0.04, 'stone', PAREMENTS.stone.teinte);
      }
      if (massif === undefined) a.rod([0, bas - 0.04, 0], [l, haut - pas - 0.04, 0], VOUTE_M, largeur - 0.02, PAREMENTS.stone.teinte, 'stone');
      for (const z of [-r + 0.05, r - 0.05]) {
        if (massif === undefined) a.rod([0, bas, z], [l, haut - pas, z], 0.19, 0.16, PAREMENTS.stone.teinte, 'stone');
        if (!longe(auPlan(l / 2, z), pente(l / 2) + 1)) rampeDeFer(a, { x: 0, y: z }, { x: l, y: z }, bas, haut);
      }
      continue;
    }
    const bois = { longueur: l, marches, bas, haut, largeur };
    if (giron < GIRON_D_ECHELLE_M) {
      if (ruine) { ruine.echelle(bois); continue; }
      for (let i = 1; i <= marches; i++) a.box((i - 0.5) * giron, bas + i * pas - 0.02, 0, Math.max(0.1, giron), 0.04, largeur - 0.08, 'oak', i % 2 ? 0xbb8556 : 0xb47c4c);
      for (const z of [-r + 0.03, r - 0.03]) a.rod([-giron / 2, bas, z], [l, haut + 0.25, z], 0.13, 0.055, NOYAU, 'oak');
      continue;
    }
    if (ruine) { ruine.limons(bois); ruine.marches(bois); }
    else for (let i = 0; i < marches; i++) {
      const x = (i + 0.5) * giron, y = bas + (i + 1) * pas;
      a.box(x, y - 0.025, 0, giron + 0.025, 0.05, largeur - 0.08, 'oak', i % 2 ? 0xbb8556 : 0xb47c4c);
      a.box(x - giron / 2 + 0.012, y - pas / 2 - 0.02, 0, 0.024, pas - 0.04, largeur - 0.1, 'oak', CHENE);
    }
    for (const z of [-r + 0.03, r - 0.03]) {
      if (!ruine) a.rod([0, bas + pas * 0.3, z], [l, haut - pas * 0.7, z], 0.26, 0.06, NOYAU, 'oak');
      if (!longe(auPlan(l / 2, z), pente(l / 2) + 1)) garde({ x: 0.05, y: z }, { x: l - 0.02, y: z }, pente(0.05) + pas / 2, haut);
    }
  }
}

/** Le panneau d'une trappe, levé contre le côté de sa baie le plus proche d'un mur. */
function panneauDeTrappe(a: AtelierDeBati, v: VoleeDuPlan, murs: readonly Paroi[]) {
  const auMur = (p: Point) => Math.min(...murs.filter((m) => m.bas <= v.haut && m.haut > v.haut).map((m) => carreDeLaDistanceAuSegment(p, m.a, m.b)));
  for (const [g, h, d, e] of tremiesDe(v, v.haut)) {
    const [p, q] = [[h, g], [e, d]].sort(([p, q], [r, s]) => auMur(entrePoints(p, q, 0.5)) - auMur(entrePoints(r, s, 0.5)))[0];
    const l = selon(a, p, q);
    a.box(l / 2, v.haut + v.largeur / 2, -0.03, l, v.largeur, 0.05, 'worn', 0x8a6746);
    for (const u of [l * 0.2, l * 0.8]) a.box(u, v.haut + v.largeur / 2, 0.01, 0.1, v.largeur - 0.1, 0.03, 'oak', NOYAU);
  }
}

/** Les poteaux des paliers que nul mur ne porte, du sol d'où part l'escalier à leur plancher. */
function poteauxDesPaliers(a: AtelierDeBati, { planchers, volees }: PlanDuBatiment, murs: readonly Paroi[]) {
  const poses = new Map<string, { p: Point; bas: number; haut: number }>();
  const porter = (contour: readonly Point[], haut: number, bas: number) => {
    const centre = { x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length };
    for (const coin of contour) {
      if (longeUnMur(murs, coin, haut)) continue;
      const p = entrePoints(coin, centre, POTEAU_M / 2 / Math.hypot(centre.x - coin.x, centre.y - coin.y)), cle = `${p.x.toFixed(1)}|${p.y.toFixed(1)}`;
      const pose = poses.get(cle);
      poses.set(cle, { p, bas: Math.min(bas, pose?.bas ?? bas), haut: Math.max(haut, pose?.haut ?? haut) });
    }
  };
  for (const c of planchers) if (!c.emprise && !c.balcon && !c.releve && c.niveau > 0) porter(c.contour, c.sol, 0);
  const etages = planchers.filter((c) => c.emprise).map((c) => c.contour);
  for (const { troncons, bas, pierre } of volees) for (const t of troncons) if (!pierre && !t.marches && t.bas > bas) porter(t.contour, t.bas, dansUn(t.a, etages) ? bas : 0);
  for (const { p, bas, haut } of poses.values()) {
    a.base(p.x, p.y);
    a.box(0, (bas + haut) / 2 - 0.05, 0, POTEAU_M, haut - bas - 0.1, POTEAU_M, 'oak', NOYAU);
  }
}

/** Le plancher d'une pièce relevée, son dessous à l'étage, et les planches qui ferment son bord jusqu'au plancher de l'étage, à la cote `etage`. */
function estrade(a: AtelierDeBati, { contour, niveau, sol, trous }: PlanDuBatiment['planchers'][number], etage: number, delabrement?: Delabrement) {
  if (delabrement) plancherEnRuine(a, contour, sol, niveau ? SOUS_FACE_M : 0, trous, [], graineDe(contour[0], sol));
  else for (const y of niveau ? [sol, sol - SOUS_FACE_M] : [sol]) plancherPerce(a, contour, y, trous);
  const dessous = niveau ? SOUS_FACE_M : 0, [bas, haut] = [Math.min(sol, etage) - dessous, Math.max(sol, etage)], de = seedStream(graineDe(contour[0], etage));
  for (const { a: p, b: q } of cotesDe(contour)) {
    const l = selon(a, p, q);
    if (l < 0.05) continue;
    if (!delabrement) { a.box(l / 2, (bas + haut) / 2 - 0.01, 0, l, haut - bas - 0.02, 0.05, 'worn', PLANCHER_DE_BOIS.teinte); continue; }
    for (let y = bas; y < haut - 0.05;) {
      const tete = Math.min(haut - 0.02, y + 0.13 + 0.09 * de()), biais = 0.02 * (de() - 0.5);
      a.rod([-0.03 * de(), (y + tete) / 2 - biais, 0], [l + 0.03 * de(), (y + tete) / 2 + biais, 0], tete - y - 0.012, 0.03 + 0.02 * de(), patine(PLANCHER_DE_BOIS.teinte, 0.5 + 0.35 * de()), 'worn');
      y = tete;
    }
  }
}

/** Les madriers qui bordent une fosse au ras de la rue, sous le garde-corps `p`. */
function margelle(a: AtelierDeBati, { a: p, b: q }: Paroi) {
  const l = selon(a, p, q), n = Math.max(1, Math.round(l / 2.4));
  for (let k = 0; k < n; k++) a.box((l * (k + 0.5)) / n, 0, 0, l / n - 0.02, 0.12, 0.44, 'worn', 0x7d6a55);
}

/** Les fosses creusées au dehors, qu'on voit de loin : leur sol, leurs murs, leur margelle et leurs garde-corps. */
export function batirLesFosses(a: AtelierDeBati, plan: PlanDuBatiment, emprise: string, delabrement?: Delabrement) {
  a.rattacher(emprise, null, 'habillage');
  batirLesPlanchers(a, plan, plan.planchers.filter(estUneFosse), delabrement);
}

/** Les ouvrages du dedans que les emprises ne portent pas, percés comme leur maison est délabrée : cloisons, garde-corps, volées, cave et plateformes du dehors. */
export function batirLeDedans(a: AtelierDeBati, plan: PlanDuBatiment, emprise: string, delabrement?: Delabrement) {
  a.rattacher(emprise, null, 'habillage');
  const murs = plan.planchers.flatMap((c) => c.parois).filter((p) => p.nature !== 'gardeCorps');
  for (const c of plan.planchers) if (c.releve) estrade(a, c, c.sol - c.pieces[0].releveM!, delabrement);
  batirLesPlanchers(a, plan, plan.planchers.filter((c) => !c.releve && !estUneFosse(c)), delabrement);
  for (const v of plan.volees) {
    if (!v.bois) volee(a, v, murs, delabrement);
    if (v.trappe) panneauDeTrappe(a, v, murs);
  }
  poteauxDesPaliers(a, plan, murs);
}

function batirLesPlanchers(a: AtelierDeBati, plan: PlanDuBatiment, planchers: readonly PlancherDuPlan[], delabrement?: Delabrement) {
  const volees = new Set(plan.volees.map((v) => v.passage));
  const caves = plan.planchers.filter((c) => c.niveau < 0);
  /** Le côté de la seule cave que borde la paroi, 0 entre deux caves ; son premier axe va de `a` à `b`. */
  const coteDeLaCave = ({ a: p, b: q, epaisseur }: Paroi) => {
    const l = Math.hypot(q.x - p.x, q.y - p.y), m = entrePoints(p, q, 0.5), e = epaisseur / 2 + 0.05;
    const [d, g] = [1, -1].map((s) => caves.some((c) => dansLeContour({ x: m.x - s * e * (q.y - p.y) / l, y: m.y + s * e * (q.x - p.x) / l }, c.contour)));
    return d === g ? 0 : d ? 1 : -1;
  };
  for (const { niveau, sol, plafond, contour, trous, parois, emprise: portee, balcon, bois, voute: voutee, aCiel } of planchers) {
    // Les ajouts de l'emprise gardent son balcon, sauf où une volée y monte.
    if (balcon) {
      if (!bois && parois.some((p) => p.baies.some((o) => volees.has(o.passage)))) for (const p of parois) gardeCorps(a, p, rampeDeFer);
      continue;
    }
    for (const p of parois) {
      const dedans = niveau < 0 && p.nature === 'cloison' && !p.baies.length && enPierre(p.matiere ?? 'mortar') ? coteDeLaCave(p) : 0;
      if (dedans) murDeTerre(a, p, dedans);
      else if (p.nature === 'cloison') cloison(a, p, delabrement);
      if (p.creve) bordCreve(a, p, p.creve);
      else if (p.nature === 'gardeCorps') gardeCorps(a, p, delabrement ? (b, ...bouts) => escaliersEnRuine(b, delabrement, graineDe(p.a, p.bas)).rampe(...bouts) : undefined);
    }
    if (niveau < 0) {
      const percent = plan.planchers.filter((c) => c.niveau === 0).flatMap((c) => c.trous), autour = plan.planchers.filter((c) => c.niveau < 0).flatMap((c) => c.parois);
      plancherPerce(a, contour, sol, [], SOL_DE_CAVE);
      if (aCiel) {
        for (const p of parois) if (p.nature === 'gardeCorps') margelle(a, p);
        revetirLaCave(a, { contour, sol, plafond }, autour, plafond, PAREMENTS.stone.teinte);
      }
      else if (voutee) voute(a, { contour, sol, plafond }, autour, percent, PAREMENTS.stone.teinte);
      else {
        if (delabrement) plancherEnRuine(a, contour, plafond - PLANCHER_M + SOUS_FACE_M, SOUS_FACE_M, percent, [], graineDe(contour[0], sol), true);
        else {
          plancherPerce(a, contour, plafond - PLANCHER_M, percent);
          soliver(a, contour, plafond - PLANCHER_M, percent);
        }
        revetirLaCave(a, { contour, sol, plafond }, autour, plafond - PLANCHER_M, PAREMENTS.stone.teinte);
      }
    }
    else if (!portee && niveau > 0) for (const y of [sol, sol - PLANCHER_M]) plancherPerce(a, contour, y, trous);
  }
}

/** Les baies d'un niveau, une par face de mur, et les pièces qu'elles joignent. */
function baiesDuNiveau(plan: PlanDuBatiment, niveau: number) {
  const etage = plan.planchers.filter((c) => c.niveau === niveau), pieces = etage.flatMap((c) => c.pieces);
  return etage.flatMap(({ contour, sol, parois }) => parois.flatMap(({ nature, a, b, epaisseur, baies }) => nature === 'gardeCorps' ? [] : baies.map((o) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y), { x, y: z } = entrePoints(a, b, (o.debut + o.fin) / 2 / l), n = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l };
    const cotes = [1, -1].map((s) => ({ x: x + s * n.x * epaisseur, y: z + s * n.y * epaisseur }));
    return { o, nature, contour, sol, epaisseur, x, z, n, cotes, pieces: cotes.map((q) => pieces.find((p) => dansLeContour(q, p.contour))) };
  })));
}

/** La porte `p` du niveau `niveau` pend au montant d'où, ouverte, elle s'écarte des volées et des autres passages, sinon à celui qui
 *  la range contre un mur de la pièce où elle s'ouvre. */
function pendre(plan: PlanDuBatiment, niveau: number, p: PorteDuBati, baies = baiesDuNiveau(plan, niveau)): PorteDuBati {
  const etage = plan.planchers.filter((c) => c.niveau === niveau), auNiveau = (h: number) => etage.some((c) => c.sol === h);
  const bouts = plan.volees.flatMap((v) => (auNiveau(v.bas) ? [{ a: boutsDeVolee(v).pied, b: v.troncons[0].b }] : auNiveau(v.haut) ? [{ a: boutsDeVolee(v).tete, b: v.troncons[v.troncons.length - 1].b }] : []));
  const seuils = baies.filter((v) => v.o.passage !== p.id).map(({ x, z, n }) => ({ a: { x: x - 0.6 * n.x, y: z - 0.6 * n.y }, b: { x: x + 0.6 * n.x, y: z + 0.6 * n.y } }));
  const duCoteOuvert = (q: Point) => (q.x - p.x) * p.nx + (q.y - p.z) * p.nz < -RAYON_DE_L_OEIL_M;
  const cotes = etage.flatMap((c) => c.parois).filter(({ a, b }) => (duCoteOuvert(a) || duCoteOuvert(b)) && Math.abs((b.x - a.x) * p.nx + (b.y - a.y) * p.nz) > 0.5 * Math.hypot(b.x - a.x, b.y - a.y));
  const range = (porte: PorteDuBati) => {
    const [a, b] = battantDePorte(porte, 1).map((q) => ({ x: q.x, y: q.z })), milieu = entrePoints(a, b, 0.5);
    return {
      gene: [...bouts, ...seuils].filter((s) => carreDeLEcart(s, { a, b }) < (1.2 * RAYON_DE_L_OEIL_M) ** 2).length,
      mur: Math.min(...cotes.map((s) => carreDeLaDistanceAuSegment(milieu, s.a, s.b))),
    };
  };
  const { gondADroite: _, ...gauche } = p, droite: PorteDuBati = { ...gauche, gondADroite: true }, g = range(gauche), d = range(droite);
  return d.gene < g.gene || (d.gene === g.gene && d.mur < g.mur - 0.01) ? droite : gauche;
}

/** Les portes du rez d'un bâtiment dont on dit les pièces, pendues comme celles de son dedans (`pendre`). */
export function pendreLesPortesDuRez(plan: PlanDuBatiment, portes: readonly PorteDuBati[]) {
  for (const p of portes) {
    if (p.leveeM || p.versDehors || p.seuil?.deuxVantaux) continue;
    if (pendre(plan, 0, p).gondADroite) p.gondADroite = true;
    else delete p.gondADroite;
  }
}

/** Les portes que le plan pose hors des façades du rez, seuil au milieu du mur, double entre deux maisons mitoyennes. Une porte sur le dehors s'ouvre vers le dedans, une porte
 *  entre deux pièces dans celle qui a le moins de passages et de bords ouverts, la chambre et pas le couloir, et une porte dérobée hors de la pièce qui ne la voit pas. */
export function portesDuDedans(plan: PlanDuBatiment, emprise: string, usure?: UsureDuBati): PorteDuBati[] {
  const vues = new Set<string>();
  return [...new Set(plan.planchers.map((c) => c.niveau))].flatMap((niveau) => {
    const baies = baiesDuNiveau(plan, niveau);
    const passages = (piece?: PlanDuBatiment['planchers'][number]['pieces'][number]) => piece ? new Set(baies.filter((v) => v.pieces.includes(piece)).map((v) => v.o.passage)).size + plan.sansMur.filter((entre) => entre.includes(piece.id)).length : Infinity;
    return baies.flatMap(({ o, nature, contour, x, z, n, cotes, pieces: [devant, derriere] }): PorteDuBati[] => {
      if (!o.battant || !o.passage.startsWith(`${plan.id}|`) || vues.has(o.passage)) return [];
      vues.add(o.passage);
      const sens = o.derobee ? (devant?.id === o.derobee ? 1 : -1) : (nature === 'facade' && !(devant && derriere) ? dansLeContour(cotes[0], contour) : passages(devant) < passages(derriere)) ? -1 : 1;
      const percees = baies.filter((v) => v.o.passage === o.passage), faces = percees.flatMap((v) => [-0.5, 0.5].map((s) => (v.x - x) * n.x + (v.z - z) * n.y + s * v.epaisseur));
      const de = Math.min(...faces), a = Math.max(...faces), milieu = (de + a) / 2;
      return [pendre(plan, niveau, { id: o.passage, emprise, cote: -1, x: x + milieu * n.x, z: z + milieu * n.y, nx: sens * n.x, nz: sens * n.y, largeur: o.fin - o.debut, hauteur: o.haut - o.bas,
        baseM: Math.max(...percees.map((v) => v.sol + v.o.bas)), epaisseurM: a - de, ...(o.battant === 'ouvert' && { ouverteAuDepart: true as const }), ...(o.derobee ? { vantail: vantailDerobe(o.fin - o.debut, o.haut - o.bas, a - de) } : usure?.delabrement && { vantail: vantailEnRuine(o.fin - o.debut, o.haut - o.bas, { ...usure, suie: 0, mousse: 0 }, hash32(o.passage)) }) }, baies)];
    });
  });
}
