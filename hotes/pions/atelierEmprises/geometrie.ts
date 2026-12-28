/** La géométrie des tracés sur le plan. */
import type { Habillage, Maison, Ouverture, Point } from './contrat';
import { abscisseSurLeSegment, carreDeLaDistanceAuSegment, pointDEcartNul } from '../../../src/geometry/contour';
import type { Emprise, SegmentTrace, TourelleDeToit } from '../documentEmprises';

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const xy = ({ x, y }: Point): Point => ({ x, y });
export const chemin = (points: Point[]) => points.map((p) => p.x + ',' + p.y).join(' ');
export const milieu = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export function projete(p: Point, a: Point, b: Point): Point {
  const t = abscisseSurLeSegment(p, a, b);
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}
/** Contours qui suivent le glisser de `tire` vers `vers` : un sommet confondu va à la même place ; de proche en proche,
 *  un sommet posé en T sur un mur dont un bout bouge se projette sur ce mur déplacé, jusqu'à stabilité. */
export function suivreLeGlisser(emprises: readonly Emprise[], tire: Point, vers: Point): Map<Emprise, Point[]> {
  const confondus = (a: Point, b: Point) => distance(a, b) < 1e-8;
  const sommets = emprises.flatMap((e) => e.contour.map((p, i, c) => ({ p, voisins: [c[(i + c.length - 1) % c.length], c[(i + 1) % c.length]] })));
  let suivis: [Point, Point][] = [[tire, vers]];
  const place = (p: Point) => suivis.find(([o]) => confondus(o, p))?.[1];
  for (let passe = 0; ; passe++) {
    const murs = sommets.flatMap(({ p, voisins }) => place(p) ? voisins.map((b) => [b, p] as const) : []);
    const suite: [Point, Point][] = [[tire, vers]];
    for (const { p } of sommets) {
      if (suite.some(([o]) => confondus(o, p))) continue;
      const mur = murs.find(([b, o]) => !confondus(p, b) && !confondus(p, o) && carreDeLaDistanceAuSegment(p, b, o) < 1e-16);
      if (mur) suite.push([p, projete(p, place(mur[0]) ?? mur[0], place(mur[1])!)]);
    }
    // Deux T posés chacun sur le mur de l'autre (murs colinéaires) ne s'approchent de leur place que de passe en passe.
    const stable = suite.length === suivis.length && suite.every(([o, n], i) => o === suivis[i][0] && distance(n, suivis[i][1]) < 1e-12);
    if (stable) break;
    if (passe > 1000) throw new Error('Les contacts en T de ce sommet se suivent en boucle sans se stabiliser.');
    suivis = suite;
  }
  return new Map(emprises.flatMap((e) => {
    const contour = e.contour.map((p) => place(p) ?? p);
    return contour.some((p, i) => p !== e.contour[i]) ? [[e, contour] as const] : [];
  }));
}
export function croisement([o, q]: SegmentTrace, a: Point, b: Point) {
  const ecart = (p: Point) => (q.x - o.x) * (p.y - o.y) - (q.y - o.y) * (p.x - o.x);
  const da = ecart(a), db = ecart(b);
  const parallele = Math.abs(da - db) < 1e-12 * distance(o, q) * distance(a, b);
  return da * db <= 0 && !parallele ? pointDEcartNul(a, da, b, db) : undefined;
}

export function planTourelle({ x, y }: Point, rayon: number, coiffe: TourelleDeToit['coiffe']) {
  const cercle = (r: number) => `M${x - r},${y}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0`;
  const cheminee = coiffe === 'cheminee', toit = (cheminee ? 1 : 1.2) * rayon, coupole = coiffe === 'coupole';
  const lanternon = coupole ? rayon * 0.3 : cheminee ? rayon * 0.6 : 0, meridiens = coupole ? 16 : 8;
  let d = cercle(rayon) + cercle(toit);
  if (lanternon) d += cercle(lanternon);
  for (let i = 0; i < meridiens; i++) {
    const angle = i * 2 * Math.PI / meridiens, u = Math.cos(angle), v = Math.sin(angle);
    d += `M${x + lanternon * u},${y + lanternon * v}L${x + toit * u},${y + toit * v}`;
  }
  return d;
}
export const demiOuverture = (a: Ouverture) => (a.type === 'fenetre' ? a.w : a.largeurM) / 2;
export const niveauDe = (a: Habillage, maison: Maison) =>
  'y' in a ? Math.max(0, Math.min(maison.floors - 1, Math.floor(a.y / maison.story))) : 0;
