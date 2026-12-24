/** Ce qu'on a bâti d'un terrain en pente : ses terrasses à niveau, les montées d'un niveau à l'autre, et les murs qui les
 *  tiennent. MyEdO/game#7264 */
import { aireOrientee, carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import type { Scene } from './scene';

type Point = { x: number; y: number };
/** L'altitude (m) au point `x`, `z` du relevé. */
type Altitude = (x: number, z: number) => number;
type Terrasse = Omit<NonNullable<Scene['terrasses']>[number], 'id'>;
type Montee = Omit<NonNullable<Scene['montees']>[number], 'id'>;

/** Un sol bâti au plan relevé : plat, ou incliné d'un bout à l'autre ; `marches` d'un escalier. */
export interface SolBati { contour: readonly Point[]; altitude: Altitude; marches?: true }

/** Ce qui sépare (m) d'un bord le point où se lit le niveau de l'autre côté. */
const AU_DELA_M = 0.12;
/** La longueur (m) au plus d'un pan de soutènement, et la différence de niveau (m) qui n'en demande pas. */
const PAN_M = 1.5, A_NIVEAU_M = 0.05;
/** À quelle distance (m) d'un bord un angle est dessus. */
const SUR_LE_BORD_M = 0.03;
/** Le côté (m) d'une cellule d'index. */
const CELLULE_M = 16;

const milieu = (p: Point, q: Point): Point => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
/** Les pieds et les têtes d'une montée : de son premier côté à celui d'en face. */
const boutsDe = ([a, b, c, d]: readonly Point[]) => [milieu(a, b), milieu(c, d)] as const;

/** Les sols bâtis sur `terrain`, celui qui couvre les autres en tête : les montées, puis les terrasses de la dernière tracée à
 *  la première. Une montée rejoint à chaque bout le niveau qu'elle y touche. */
export function solsBatis(terrasses: readonly Terrasse[], montees: readonly Montee[], terrain: Altitude): SolBati[] {
  const plates = terrasses.map(({ contour, altitudeM }): SolBati => ({ contour, altitude: () => altitudeM })).reverse();
  const surPlat = surLesSolsBatis(plates), dessous: Altitude = (x, z) => surPlat({ x, y: z })?.altitude(x, z) ?? terrain(x, z);
  return [...montees.map(({ contour, marches }): SolBati => {
    const [pied, tete] = boutsDe(contour), dx = tete.x - pied.x, dy = tete.y - pied.y, l = Math.hypot(dx, dy), u = dx / l, v = dy / l;
    const bout = (p: Point, sens: number) => dessous(p.x + sens * u * AU_DELA_M, p.y + sens * v * AU_DELA_M);
    const long = (x: number, z: number) => Math.min(1, Math.max(0, ((x - pied.x) * u + (z - pied.y) * v) / l));
    if (marches) {
      const bas = bout(pied, -1), haut = bout(tete, 1);
      return { contour, marches, altitude: (x, z) => bas + (haut - bas) * long(x, z) };
    }
    // Une rampe suit de travers le sol qu'elle quitte et celui qu'elle gagne.
    const [a, b, c, d] = contour, bords = [[a, d], [b, c]].map(([de, vers]) => ({ bas: bout(de, -1), haut: bout(vers, 1) }));
    const ecart = (p: Point) => (p.x - pied.x) * v - (p.y - pied.y) * u, [ea, eb] = [ecart(a), ecart(b)];
    return { contour, altitude: (x, z) => {
      const t = long(x, z), [g, h] = bords.map((s) => s.bas + (s.haut - s.bas) * t);
      return g + (h - g) * Math.min(1, Math.max(0, (ecart({ x, y: z }) - ea) / (eb - ea)));
    } };
  }), ...plates];
}

/** Le premier des `sols` sous un point, ou aucun. */
export function surLesSolsBatis(sols: readonly SolBati[]): (p: Point) => SolBati | undefined {
  const autour = indexDeBoites(sols.map((s, rang) => [boiteDe(s.contour), rang] as const), CELLULE_M);
  return (p) => {
    let premier = sols.length;
    autour(p, p, (rang) => { if (rang < premier && dansLeContour(p, sols[rang].contour)) premier = rang; return false; });
    return sols[premier];
  };
}

/** Un pan de mur de soutènement de `a` à `b`, le côté bas à sa droite, et ses niveaux (m) à chaque bout. */
export interface Soutenement { a: Point; b: Point; hauts: readonly [number, number]; bas: readonly [number, number] }

/** Les abscisses (m) où les `contours` coupent ou touchent le bord de `debut`, long de `l` m dans la direction `u`, `v`,
 *  ses deux bouts compris. */
function coupesDuBord(contours: readonly (readonly Point[])[], debut: Point, l: number, u: number, v: number): number[] {
  const coupes = [0, l];
  for (const contour of contours) contour.forEach((c, i) => {
    const d = contour[(i + 1) % contour.length], [ecartC, ecartD] = [c, d].map((p) => (p.x - debut.x) * v - (p.y - debut.y) * u);
    const le = (p: Point) => (p.x - debut.x) * u + (p.y - debut.y) * v;
    if (Math.abs(ecartC) < SUR_LE_BORD_M) coupes.push(le(c));
    else if (Math.abs(ecartD) >= SUR_LE_BORD_M && ecartC * ecartD < 0) coupes.push(le(c) + (le(d) - le(c)) * ecartC / (ecartC - ecartD));
  });
  return coupes.filter((t) => t >= 0 && t <= l).sort((a, b) => a - b).filter((t, i, tous) => !i || t - tous[i - 1] > SUR_LE_BORD_M);
}

/** Le point `p` est-il sur le tour de `contour` ? */
const surLeBord = (p: Point, contour: readonly Point[]) => contour.some((c, i) => carreDeLaDistanceAuSegment(p, c, contour[(i + 1) % contour.length]) < SUR_LE_BORD_M ** 2);

/** Le pan `pan`, en deux là où ses niveaux se croisent. */
function sansCroisement({ a, b, hauts, bas }: Soutenement): Soutenement[] {
  const [e0, e1] = [hauts[0] - bas[0], hauts[1] - bas[1]];
  if (e0 * e1 >= 0) return [{ a, b, hauts, bas }];
  const t = e0 / (e0 - e1), c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, niveau = hauts[0] + (hauts[1] - hauts[0]) * t;
  return [{ a, b: c, hauts: [hauts[0], niveau], bas: [bas[0], niveau] }, { a: c, b, hauts: [niveau, hauts[1]], bas: [niveau, bas[1]] }];
}

/** Les murs qui tiennent les `sols` bâtis sur le terrain `nue`, d'un niveau à l'autre, hors des `maisons`. */
export function soutenementsDe(sols: readonly SolBati[], nue: Altitude, maisons: readonly (readonly Point[])[] = []): Soutenement[] {
  const range = (contours: readonly (readonly Point[])[]) => indexDeBoites(contours.map((c) => [boiteDe(c), c] as const), CELLULE_M);
  const contoursAutour = range([...sols.map((s) => s.contour), ...maisons]), maisonsAutour = range(maisons);
  const dansUneMaison = (p: Point) => maisonsAutour(p, p, (c) => dansLeContour(p, c));
  const sousLesPieds = surLesSolsBatis(sols), pans: Soutenement[] = [];
  for (const sol of sols) {
    const contour = aireOrientee(sol.contour) > 0 ? sol.contour : [...sol.contour].reverse();
    const voisins: (readonly Point[])[] = [], boite = boiteDe(contour, SUR_LE_BORD_M);
    contoursAutour({ x: boite.x0, y: boite.y0 }, { x: boite.x1, y: boite.y1 }, (c) => { if (c !== sol.contour) voisins.push(c); return false; });
    contour.forEach((debut, i) => {
      const fin = contour[(i + 1) % contour.length], l = Math.hypot(fin.x - debut.x, fin.y - debut.y);
      const u = (fin.x - debut.x) / l, v = (fin.y - debut.y) / l;
      const place = (t: number, dehors: number): Point => ({ x: debut.x + u * t + v * dehors, y: debut.y + v * t - u * dehors });
      const coupes = coupesDuBord(voisins, debut, l, u, v);
      const pas = coupes.slice(1).flatMap((t1, i) => {
        const t0 = coupes[i], n = Math.ceil((t1 - t0) / PAN_M);
        return Array.from({ length: n }, (_, k) => [t0 + k * (t1 - t0) / n, t0 + (k + 1) * (t1 - t0) / n]);
      });
      for (const [t0, t1] of pas) {
        if (sousLesPieds(place((t0 + t1) / 2, -AU_DELA_M)) !== sol || [-1, 1].some((cote) => dansUneMaison(place((t0 + t1) / 2, cote * AU_DELA_M)))) continue;
        const [a, b] = [place(t0, 0), place(t1, 0)], voisin = sousLesPieds(place((t0 + t1) / 2, AU_DELA_M));
        const dehors = (voisin ? [voisin.altitude(a.x, a.y), voisin.altitude(b.x, b.y)] : [t0, t1].map((t) => place(t, AU_DELA_M)).map((p) => nue(p.x, p.y))) as [number, number];
        const siens = [sol.altitude(a.x, a.y), sol.altitude(b.x, b.y)] as [number, number];
        if (Math.max(Math.abs(siens[0] - dehors[0]), Math.abs(siens[1] - dehors[1])) < A_NIVEAU_M) continue;
        for (const pan of sansCroisement({ a, b, hauts: siens, bas: dehors })) {
          if (pan.hauts[0] + pan.hauts[1] > pan.bas[0] + pan.bas[1]) pans.push(pan);
          // Le sol bâti d'au-dessus tient son propre bord, et non celui d'une trouée.
          else if (!voisin || !surLeBord(milieu(pan.a, pan.b), voisin.contour)) pans.push({ a: pan.b, b: pan.a, hauts: [pan.bas[1], pan.bas[0]], bas: [pan.hauts[1], pan.hauts[0]] });
        }
      }
    });
  }
  return pans;
}
