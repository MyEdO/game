/** Les planchers et les cloisons d'une maison délabrée : des planches parties, le jour qui passe d'une pièce à l'autre, et ce qu'on a cloué dessus. MyEdO/game#7949 */
import { aireCommune, aireOrientee, cordesDuContour, coupeSelonLEcart, dansLeContour, resteSansConvexes } from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import { convexesDe, type Point } from '../batiment/plan';
import { patine, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';
import { poseDesPlaies } from './delabrement';
import { LINGES, poseDesLoques } from './loques';
import type { MaisonMarchande } from './comble';
import { graverUneNervure } from './pierreNaine';

const PLANCHE = 0x8a7357, { floor, hypot, max, min, round } = Math;
/** Un trou pour tant de m² de plancher. */
const AIRE_PAR_TROU = { legere: 26, forte: 9 };
/** Ce qu'un trou laisse au moins (m) entre lui et un mur. */
const MARGE_M = 0.5;
interface TrouDePlancher { centre: Point; long: number; large: number; graine: number }
type Degre = NonNullable<MaisonMarchande['delabrement']>;

/** Habille un trou de tour `tour`, long de `long`, large de `large` : ses chants, les planches clouées sur une face ou l'autre, une planche rompue
 *  sinon. `au` place un point du plan percé (`u`, `v`), sa cote `e` de zéro à sa face à moins `epaisseur` à l'autre. */
function habillerLeTrou(atelier: AtelierDeBati, { tour, long, large, graine }: { tour: readonly (readonly [number, number])[]; long: number; large: number; graine: number }, epaisseur: number, au: (u: number, v: number, e: number) => PointDeBati) {
  const de = seedStream(hash32('rebouche', graine)), sort = de();
  tour.forEach(([u, v], k) => { const [U, V] = tour[(k + 1) % 4]; atelier.face('worn', patine(PLANCHE, 0.45), [au(u, v, -epaisseur), au(U, V, -epaisseur), au(U, V, 0), au(u, v, 0)], hypot(U - u, V - v), epaisseur); });
  const planche = (p: PointDeBati, q: PointDeBati, ep: number, w: number) => atelier.rod(p, q, ep, w, patine(PLANCHE, 0.45 + 0.65 * de()), 'worn');
  // Rebouché sur une face, sur l'autre, ou pas du tout.
  for (const [e, vers] of sort < 0.35 ? [[0.016, 1]] : sort < 0.7 ? [[-epaisseur - 0.016, -1]] : []) for (let k = 0, n = 1 + floor(2.6 * de()); k < n; k++) {
    const u = long * ((k + 0.5) / n - 0.5) + 0.1 * (de() - 0.5), biais = (de() < 0.5 ? -1 : 1) * (0.03 + 0.07 * de()), l = large / 2 + 0.12 + 0.2 * de(), c = e + vers * 0.004 * k, w = 0.15 + 0.1 * de();
    const [p, q] = [au(u - biais, -l, c), au(u + biais, l, c)];
    if (p[1] === q[1]) planche(p, q, 0.028, w); else planche(p, q, w, 0.028);
  }
  return { sort, de, planche };
}

/** Une brèche pour tant de m² de cloison. */
const AIRE_PAR_BRECHE = { legere: 14, forte: 5 };
/** Le pan de cloison `u0`-`u1`, `y0`-`y1` d'une maison délabrée, épais de `ep`, défoncé de part en part : par la brèche, on voit la pièce voisine. */
export function panEnRuine(atelier: AtelierDeBati, degre: Degre, graine: number, [u0, u1, y0, y1]: readonly [number, number, number, number], ep: number, mat: string, teinte: number) {
  const de = seedStream(hash32('cloison', graine, Math.round(100 * u0), Math.round(100 * y0))), { face } = atelier, breches: { x: number; y: number; w: number; h: number; graine: number }[] = [];
  const { brecheDEnduit, brecheDePlanches, rapiecer } = poseDesPlaies(atelier), loque = poseDesLoques(atelier), planches = mat === 'worn', debout = u1 - u0 < y1 - y0;
  const n = floor(((u1 - u0) * (y1 - y0)) / AIRE_PAR_BRECHE[degre] + de());
  for (let essais = 0; breches.length < n && essais < 6 * n; essais++) {
    const long = 0.6 + 0.7 * de(), court = planches ? 0.22 + 0.3 * de() : 0.5 + 0.6 * de(), [w, h] = planches && !debout ? [long, court] : [court, long], m = 0.12;
    if (u1 - u0 < w + 2 * m || y1 - y0 < h + 2 * m) continue;
    const x = u0 + m + w / 2 + (u1 - u0 - w - 2 * m) * de(), y = y0 + m + h / 2 + (y1 - y0 - h - 2 * m) * de();
    if (breches.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 0.2 && Math.abs(b.y - y) < (b.h + h) / 2 + 0.2)) continue;
    breches.push({ x, y, w, h, graine: hash32('breche', graine, essais, Math.round(100 * u0)) });
  }
  const trous = breches.flatMap((b) => {
    const plaie = { ...b, z: ep / 2, teinte }, contours = planches ? brecheDePlanches(plaie, debout, ep) : brecheDEnduit(plaie, ep), d = seedStream(hash32('rebouche', b.graine)), sort = d();
    // Rebouchée sur une face, sur l'autre, d'un chiffon, ou pas du tout.
    if (sort < 0.2) rapiecer(plaie);
    else if (sort < 0.4) rapiecer({ ...plaie, z: -ep / 2 }, -1);
    else if (sort < 0.5) loque({ a: [b.x - b.w / 2 - 0.05, b.y + b.h / 2 + 0.05, ep / 2 + 0.03], b: [b.x + b.w / 2 + 0.05, b.y + b.h / 2 + 0.02, ep / 2 + 0.03], chute: b.h * (0.7 + 0.6 * d()), teinte: LINGES[b.graine % LINGES.length], graine: b.graine });
    return contours.map((c) => c.map(([u, v]) => ({ x: b.x + u, y: b.y + v })));
  });
  for (const s of [1, -1]) for (const reste of resteSansConvexes([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], trous)) {
    const pts = (s > 0 ? reste : [...reste].reverse()).map(([u, y]): PointDeBati => [u, y, (s * ep) / 2]);
    face(mat, teinte, pts, 1, 1, 0, 0, pts.map(([u, y]): UvDeBati => [u / 2.48, y / 2.48]), 'exacts');
  }
}

/** La largeur (m) d'une lame et le jour qu'elle laisse à sa voisine, la longueur d'un bout de lame et ce dont il gauchit au plus, l'écart (m) de deux solives et leurs côtés : ce qu'on y ajoute au hasard en second. */
const LAME_M = [0.15, 0.13], JOUR_M = [0.006, 0.022], LONGUEUR_M = [0.9, 1.7], GAUCHI_M = 0.045, ENTRE_SOLIVES_M = [0.62, 0.3], SOLIVE_M = { haut: 0.15, large: 0.1 };
/** Ce dont le bout d'une solive reste (m) en deçà du nu extérieur de son mur. */
const RETRAIT_DU_NU_M = 0.04;
/** L'écart (m) des solives d'une maison saine et leur teinte. */
const ENTRE_SOLIVES_SAINES_M = 0.8, CHENE_DE_SOLIVE = 0x6b4a30;
const tirer = ([m, d]: readonly number[], de: () => number) => m + d * de();
/** Ce que le tour convexe `tour` garde entre `bas` et `haut` de sa coordonnée `rang`. */
const bande = (tour: number[][], rang: 0 | 1, bas: number, haut: number) => {
  const auDessus = coupeSelonLEcart(tour, tour.map((q) => q[rang] - bas))[0];
  return auDessus.length < 3 ? [] : coupeSelonLEcart(auDessus, auDessus.map((q) => haut - q[rang]))[0];
};
/** La part de sa teinte que garde une lame, dessus puis dessous, et une solive. */
const TEINTES = { dessus: [0.3, 0.5], dessous: [0.16, 0.34], solive: [0.2, 0.2] };
/** Une solive de `p` à `q`, à la cote `axe` au fil de sa longueur, dans le `mur` et hors des `cages` (repère courant) ; rend les parts de sa longueur qu'elle garde. */
function poserUneSolive(atelier: AtelierDeBati, mur: readonly Point[], cages: readonly (readonly Point[])[], p: Point, q: Point, axe: (t: number) => number, large: number, teinte: number, mat: string, haut = SOLIVE_M.haut) {
  const l = hypot(q.x - p.x, q.y - p.y), [nx, ny] = [((p.y - q.y) * large) / (2 * l), ((q.x - p.x) * large) / (2 * l)], jeu = RETRAIT_DU_NU_M / l;
  const [gauche, droite] = [1, -1].map((s) => cordesDuContour(mur, { x: p.x + s * nx, y: p.y + s * ny }, { x: q.x + s * nx, y: q.y + s * ny }));
  let bouts = gauche.flatMap(([g0, g1]) => droite.map(([d0, d1]) => [max(g0, d0) + jeu, min(g1, d1) - jeu])).filter(([t0, t1]) => t1 - t0 > 0.01);
  for (const cage of cages) for (const [c0, c1] of cordesDuContour(cage, p, q)) bouts = bouts.flatMap(([t0, t1]) => [[t0, min(t1, c0)], [max(t0, c1), t1]]).filter(([t0, t1]) => t1 - t0 > 0.01);
  const au = (t: number): PointDeBati => [p.x + t * (q.x - p.x), axe(t), p.y + t * (q.y - p.y)];
  // `rod` pose à plat ce qui court droit sur le z du repère, sa première cote en largeur.
  const cotes: [number, number] = p.x === q.x ? [large, haut] : [haut, large];
  for (const [t0, t1] of bouts) atelier.rod(au(t0), au(t1), ...cotes, teinte, mat);
  return bouts;
}

/** Ce qui porte un plafond sain : des solives de chêne, ou les nervures des dalles d'une maison naine. */
const PORTEURS = {
  chene: { entre: ENTRE_SOLIVES_SAINES_M, haut: SOLIVE_M.haut, large: SOLIVE_M.large, teinte: CHENE_DE_SOLIVE, mat: 'oak' },
  pierreNaine: { entre: 2.3, haut: 0.26, large: 0.42, teinte: 0x565b61, mat: 'pierreNaine' },
} as const;
/** Les solives d'une maison saine, ou ses nervures de pierre, en travers du plus long côté du plancher `contour`, sous sa face basse de cote `y`, hors de ses `tremies`. */
export function soliver(atelier: AtelierDeBati, contour: readonly Point[], y: number, tremies: readonly (readonly Point[])[], porteur: keyof typeof PORTEURS = 'chene') {
  const { entre, haut, large, teinte, mat } = PORTEURS[porteur];
  const cotes = contour.map((a, i) => { const b = contour[(i + 1) % contour.length]; return { a, x: b.x - a.x, y: b.y - a.y, l: hypot(b.x - a.x, b.y - a.y) }; });
  const { a, x, y: z, l } = cotes.reduce((m, c) => (c.l > m.l ? c : m)), [ux, uy] = [x / l, z / l];
  const enPoints = (c: readonly Point[]) => c.map((p) => ({ x: (p.x - a.x) * ux + (p.y - a.y) * uy, y: (p.y - a.y) * ux - (p.x - a.x) * uy }));
  const mur = enPoints(contour), cages = tremies.map(enPoints), [us, vs] = [mur.map((p) => p.x), mur.map((p) => p.y)], [u0, u1, v0, v1] = [min(...us), max(...us), min(...vs), max(...vs)];
  const n = max(1, round((u1 - u0) / entre));
  const sens = Math.atan2(uy, ux), axe = y - haut * 0.4;
  for (let i = 0; i < n; i++) {
    const u = u0 + ((i + 0.5) * (u1 - u0)) / n;
    atelier.base(a.x, a.y, sens);
    const bouts = poserUneSolive(atelier, mur, cages, { x: u, y: v0 }, { x: u, y: v1 }, () => axe, large, teinte, mat, haut);
    if (mat !== 'pierreNaine') continue;
    atelier.base(a.x + u * ux, a.y + u * uy, sens + Math.PI / 2);
    for (const [t0, t1] of bouts) graverUneNervure(atelier, [v0 + t0 * (v1 - v0), v0 + t1 * (v1 - v0)], axe, large, teinte);
  }
}

/** Le plancher `contour` d'une maison délabrée à la cote `y`, moins ses `tremies` et ses `trous` : des bouts de lames dépareillés et gauchis dessus et, s'il est épais, d'autres
 *  dessous, sur des solives tordues qui passent devant les trous et s'arrêtent aux trémies ; d'un `plafond`, le dessous seul. */
export function plancherEnRuine(atelier: AtelierDeBati, contour: readonly Point[], y: number, epaisseur: number, tremies: readonly Point[][], trous: readonly Point[][], graine: number, plafond = false) {
  const de = seedStream(hash32('lames', graine)), tire = (t: readonly number[]) => tirer(t, de), [a, b] = contour, l = hypot(b.x - a.x, b.y - a.y), [ux, uy] = [(b.x - a.x) / l, (b.y - a.y) / l];
  const local = (p: Point): [number, number] => [(p.x - a.x) * ux + (p.y - a.y) * uy, (p.y - a.y) * ux - (p.x - a.x) * uy], enPoints = (c: readonly Point[]) => c.map(local).map(([x, z]) => ({ x, y: z }));
  const tour = contour.map(local), [us, vs] = [tour.map(([u]) => u), tour.map(([, v]) => v)], perces = [...tremies, ...trous].map(enPoints), convexes = convexesDe(tour.map(([x, z]) => ({ x, y: z }))).map((c) => c.map((p) => [p.x, p.y]));
  atelier.base(a.x, a.y, Math.atan2(uy, ux));
  const faces = [...(plafond ? [] : [{ cote: y, teintes: TEINTES.dessus, creux: 0.006, dessus: true }]), ...(epaisseur ? [{ cote: y - epaisseur, teintes: TEINTES.dessous, creux: 0.024, dessus: false }] : [])];
  for (const { cote, teintes, creux, dessus } of faces) for (let v = min(...vs); v < max(...vs);) {
    const large = tire(LAME_M);
    for (let u = min(...us), bout = 0; u < max(...us); u += bout) {
      bout = dessus ? tire(LONGUEUR_M) : max(...us) - u;
      const fin = v + large - tire(JOUR_M) * (dessus && de() < 0.2 ? 2.2 : 1), teinte = patine(PLANCHE, tire(teintes)), bas = cote - creux * de(), [du, dv] = [de(), de()], releve = dessus ? GAUCHI_M * (de() - 0.5) * de() : 0, devers = dessus ? 0.07 * (de() - 0.5) : 0, milieu = u + bout / 2, debut = u;
      for (const convexe of convexes) {
        const lame = bande(bande(convexe, 1, v, fin), 0, debut, debut + bout - (dessus ? 0.008 : 0));
        if (lame.length >= 3) for (const reste of resteSansConvexes(lame, perces)) {
          const pts = reste.map(([p, q]): PointDeBati => [p, bas + releve * (p - milieu) / bout + devers * (q - v - large / 2), q]);
          atelier.face('worn', teinte, pts, 1, 1, 0, 0, pts.map(([p, , q]): UvDeBati => [p / 2.8 + du, q / 2.8 + dv]), 'exacts');
        }
      }
    }
    v += large;
  }
  if (!epaisseur) return;
  const mur = enPoints(contour), cages = tremies.map(enPoints);
  for (let u = min(...us) + 0.3 * de(); u < max(...us); u += tire(ENTRE_SOLIVES_M)) {
    const [p, q] = [{ x: u, y: min(...vs) }, { x: u + 0.12 * (de() - 0.5), y: max(...vs) }], bas = y - epaisseur - SOLIVE_M.haut * (0.32 + 0.2 * de()), penche = 0.05 * (de() - 0.5), teinte = patine(PLANCHE, tire(TEINTES.solive));
    poserUneSolive(atelier, mur, cages, p, q, (t) => bas + penche * (t - 0.5), SOLIVE_M.large * (0.8 + 0.5 * de()), teinte, 'worn');
  }
}

/** L'écart (m) de deux chevrons, leur équarrissage, et la longueur (m) d'une volige. */
const ENTRE_CHEVRONS_M = 0.72, CHEVRON_M = { haut: 0.13, large: 0.1 }, VOLIGE_M = 1.7;
/** Le dessous du morceau convexe `pts` d'un versant délabré : des voliges noircies qui laissent passer le jour, dont l'une ou l'autre manque, sur leurs
 *  chevrons. Au repère du monde moins `origine` : deux morceaux d'un même versant gardent les mêmes voliges. Rend faux d'un morceau presque plat, laissé tel quel. */
export function sousPenteEnRuine(atelier: AtelierDeBati, pts: readonly PointDeBati[], origine: readonly [number, number], graine: number) {
  const n = [0, 0, 0];
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; for (const k of [0, 1, 2]) n[k] += (p[(k + 1) % 3] - q[(k + 1) % 3]) * (p[(k + 2) % 3] + q[(k + 2) % 3]); });
  const plat = hypot(n[0], n[2]), g = plat / Math.abs(n[1]);
  if (!(g > 0.15 && Number.isFinite(g))) return false;
  const [ux, uz] = [-n[2] / plat, n[0] / plat], sensDuHaut = Math.sign(n[1]), [mx, mz] = [(-n[0] / plat) * sensDuHaut, (-n[2] / plat) * sensDuHaut], sinus = g / hypot(1, g);
  const plans = pts.map(([x, y, z]) => [(x + origine[0]) * ux + (z + origine[1]) * uz, y / sinus]), [x0, y0, z0] = pts[0], [u0, v0] = plans[0];
  const au = (u: number, v: number, dessous: number): PointDeBati => {
    const du = u - u0, dv = (v - v0) / hypot(1, g);
    return [x0 + ux * du + mx * dv, y0 + (v - v0) * sinus - dessous, z0 + uz * du + mz * dv];
  };
  const hasard = (...cle: (string | number)[]) => seedStream(hash32('volige', graine, round(100 * ux), round(100 * uz), ...cle));
  const [us, vs] = [plans.map(([u]) => u), plans.map(([, v]) => v)], pas = 0.2;
  for (let i = floor(min(...vs) / pas); i * pas < max(...vs); i++) {
    const de = hasard(i), rive = (k: number) => k * pas + 0.05 * hasard('rive', k)(), decalage = VOLIGE_M * de();
    const rang = bande(plans, 1, rive(i), rive(i + 1) - tirer(JOUR_M, de));
    if (rang.length < 3) continue;
    for (let j = floor((min(...us) - decalage) / VOLIGE_M); j * VOLIGE_M + decalage < max(...us); j++) {
      const sort = hasard(i, j), manque = sort() < 0.05, creux = 0.02 * sort(), teinte = patine(PLANCHE, tirer(TEINTES.dessous, sort)), [du, dv] = [sort(), sort()];
      const volige = manque ? [] : bande(rang, 0, j * VOLIGE_M + decalage, (j + 1) * VOLIGE_M + decalage - 0.012);
      if (volige.length < 3) continue;
      const face = volige.map(([u, v]) => ({ p: au(u, v, creux), uv: [u / 2.8 + du, v / 2.8 + dv] as UvDeBati }));
      atelier.face('worn', teinte, face.map(({ p }) => p), 1, 1, 0, 0, face.map(({ uv }) => uv), 'exacts');
    }
  }
  for (let k = floor(min(...us) / ENTRE_CHEVRONS_M); k * ENTRE_CHEVRONS_M < max(...us); k++) {
    const de = hasard('chevron', k), u = k * ENTRE_CHEVRONS_M + 0.2 * de(), bas = 0.05 + 0.03 * de(), teinte = patine(PLANCHE, tirer(TEINTES.solive, de)), large = CHEVRON_M.large * (0.8 + 0.5 * de());
    const croise = plans.flatMap(([a, b], i) => { const [c, d] = plans[(i + 1) % plans.length]; return (a < u) === (c < u) ? [] : [b + ((d - b) * (u - a)) / (c - a)]; });
    if (croise.length >= 2) atelier.rod(au(u, min(...croise), bas), au(u, max(...croise), bas), CHEVRON_M.haut, large, teinte, 'worn');
  }
  return true;
}

/** Les trous du plancher `contour`, le long du premier côté de la maison, hors de ses `vides`. */
export function trousDuPlancher(contour: readonly Point[], vides: readonly Point[][], degre: Degre, graine: number) {
  const de = seedStream(hash32('plancher', graine)), [a, b] = contour, l = hypot(b.x - a.x, b.y - a.y), [ux, uy] = [(b.x - a.x) / l, (b.y - a.y) / l];
  const au = ({ x, y }: Point, u: number, v: number): Point => ({ x: x + ux * u - uy * v, y: y + uy * u + ux * v });
  const [xs, ys] = [contour.map((p) => p.x), contour.map((p) => p.y)], n = floor(Math.abs(aireOrientee(contour)) / AIRE_PAR_TROU[degre] + de()), trous: TrouDePlancher[] = [];
  for (let essais = 0; trous.length < n && essais < 8 * n; essais++) {
    const centre = { x: min(...xs) + (max(...xs) - min(...xs)) * de(), y: min(...ys) + (max(...ys) - min(...ys)) * de() }, long = 0.45 + 0.75 * de(), large = 0.14 + 0.2 * de();
    const [r, t] = [long / 2 + MARGE_M, large / 2 + MARGE_M];
    const tour = [[-r, -t], [r, -t], [r, t], [-r, t]].map(([u, v]) => au(centre, u, v));
    if (tour.every((p) => dansLeContour(p, contour)) && !vides.some((vide) => aireCommune(vide, tour) > 0)) trous.push({ centre, long, large, graine: hash32('trou', graine, essais) });
  }
  return {
    /** Le tour de chaque trou, ses bouts cassés de biais. */
    contours: trous.map(({ centre, long, large, graine: g }) => {
      const d = seedStream(g), bout = () => (long / 2) * (0.72 + 0.28 * d());
      return ([[-bout(), -large / 2], [bout(), -large / 2], [bout(), large / 2], [-bout(), large / 2]] as const).map(([u, v]) => au(centre, u, v));
    }),
    /** Pose à la cote `y` du plancher, épais de `epaisseur`, les chants des trous, les planches clouées dessus et ce qui en pend. */
    habiller(atelier: AtelierDeBati, y: number, epaisseur: number) {
      for (const [i, { centre, long, large, graine: g }] of trous.entries()) {
        const tour = this.contours[i];
        atelier.base(centre.x, centre.y, Math.atan2(uy, ux));
        const local = tour.map((p): [number, number] => [(p.x - centre.x) * ux + (p.y - centre.y) * uy, (p.y - centre.y) * ux - (p.x - centre.x) * uy]);
        const { sort, de: d, planche } = habillerLeTrou(atelier, { tour: local, long, large, graine: g }, epaisseur, (u, v, e) => [u, y + e, v]);
        // Une planche rompue pend sous le plafond.
        if (sort >= 0.7 && d() < 0.7) { const s = d() < 0.5 ? 1 : -1; planche([s * long * 0.42, y - epaisseur, 0], [s * long * 0.2, y - epaisseur - 0.28 - 0.3 * d(), 0.03], 0.028, large * 0.7); }
      }
    },
  };
}
