/** La voûte de pierre d'une cave : elle naît au pied de ses murs, monte de chaque côté au quart d'ellipse et se ferme au milieu de la pièce,
 *  en berceau dans un couloir, en arc de cloître dans une salle. MyEdO/game#7949 */
import earcut from 'earcut';
import { carreDeLaDistanceAuSegment, contourRecule, dansLeContour, resteSansConvexes } from '../../../geometry/contour';
import type { AtelierDeBati, PointDeBati, UvDeBati } from '../bati/atelier';
import { appareillerLaCave } from './appareilDeCave';
import { cotesDe, entrePoints, type Paroi, type PlancherDuPlan, type Point } from './plan';

/** L'épaisseur (m) entre la clé d'une voûte et le plancher qu'elle porte. */
const CLE_M = 0.16;
/** La part de la hauteur d'une cave où sa voûte naît, au plus bas ; au-dessus des portes qui y donnent, de `JEU_M`. */
const NAISSANCE = 0.55, JEU_M = 0.06;
/** La plus petite flèche (m) d'une voûte sous la clé. */
const FLECHE_MINIMALE_M = 0.15;
/** Les assises d'un versant, de la naissance à la clé. */
const ASSISES = 9;
/** Les mètres que couvre une fois la pierre, sur chaque axe. */
const PAS_DE_LA_PIERRE_M = 3;
/** Le lit de mortier où posent les moellons. */
const mat = 'moellon', MORTIER = 0x5c5347;
/** Le pas (m) de la joue de pierre qui ferme une trémie sous le plancher. */
const PAS_DE_LA_JOUE_M = 0.25;

const ecartAuMur = (p: Point, contour: readonly Point[]) => Math.sqrt(Math.min(...cotesDe(contour).map(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b))));

/** Le plus grand recul que le contour supporte : le demi-travers de la pièce. */
function demiTravers(contour: readonly Point[]): number {
  let [reste, vide] = [0, Math.max(...contour.map((p) => Math.hypot(p.x - contour[0].x, p.y - contour[0].y)))];
  while (vide - reste > 0.005) {
    const milieu = (reste + vide) / 2;
    if (contourRecule(contour, milieu).length) reste = milieu;
    else vide = milieu;
  }
  return reste;
}

/** Le profil de la voûte du plancher de cave `cave` entre les `parois` : sa cote à `d` mètres de l'axe des murs. */
export function profilDeLaVoute({ contour, sol, plafond }: Pick<PlancherDuPlan, 'contour' | 'sol' | 'plafond'>, parois: readonly Paroi[]) {
  const siennes = parois.filter(({ a, b }) => ecartAuMur(entrePoints(a, b, 0.5), contour) < 0.01);
  const nu = Math.max(0, ...siennes.map((p) => p.epaisseur / 2)), portes = siennes.flatMap((p) => p.baies.map((o) => o.haut + JEU_M));
  const cle = plafond - CLE_M, naissance = Math.min(cle - FLECHE_MINIMALE_M, sol + Math.max(NAISSANCE * (plafond - sol), ...portes));
  const portee = demiTravers(contour), rayon = portee - nu;
  const cote = (d: number) => naissance + (cle - naissance) * Math.sqrt(1 - (1 - Math.min(1, Math.max(0, (d - nu) / rayon))) ** 2);
  return { nu, portee, naissance, cle, cote };
}

/** Bâtit la voûte du plancher de cave `cave` sur l'appareil de ses murs, percée des convexes `trous` que des volées ouvrent dans le plancher du dessus. */
export function voute(a: AtelierDeBati, cave: Pick<PlancherDuPlan, 'contour' | 'sol' | 'plafond'>, parois: readonly Paroi[], trous: readonly Point[][], teinte: number) {
  const { contour, plafond } = cave, profil = profilDeLaVoute(cave, parois), { nu, portee, cote } = profil, { x: ox, y: oz } = contour[0];
  appareillerLaCave(a, cave, parois, profil, trous, teinte);
  // Les assises, égales sur la courbe : la première est le lit de pose, du mur à son nu.
  const reculs = [0, ...Array.from({ length: ASSISES }, (_, i) => nu + (portee - nu) * (1 - Math.cos((Math.PI / 2) * i / ASSISES)))];
  const anneaux = reculs.map((d, i) => ({
    d, y: cote(d), boucles: i ? contourRecule(contour, Math.max(d, 0.001)).map((boucle) => boucle.map(({ debut }): Point => debut)) : [[...contour]],
  }));
  let montee = 0;
  a.sculpture(() => {
    a.base(ox, oz);
    anneaux.forEach(({ d, y, boucles }, i) => {
      const suivant = anneaux[i + 1], v0 = montee, v1 = suivant ? montee += Math.hypot(suivant.d - d, suivant.y - y) : montee;
      for (const boucle of boucles) {
        const dedans = suivant?.boucles.filter((q) => dansLeContour(q[0], boucle)) ?? [];
        const points = [...boucle.map((p) => ({ p, y, v: v0 })), ...dedans.flatMap((q) => q.map((p) => ({ p, y: suivant.y, v: v1 })))];
        let rang = boucle.length;
        const creux = dedans.map((q) => { const debut = rang; rang += q.length; return debut; });
        const indices = earcut(points.flatMap(({ p }) => [p.x, p.y]), creux);
        for (let k = 0; k < indices.length; k += 3) {
          const coin = indices.slice(k, k + 3).map((n) => points[n]);
          // Les assises courent le long du mur, le côté du triangle dont les deux bouts sont à la même cote ; la clé, plate, suit le plan.
          const [p, q] = coin[0].v === coin[1].v ? [coin[0], coin[1]] : coin[1].v === coin[2].v ? [coin[1], coin[2]] : [coin[2], coin[0]];
          const l = Math.hypot(q.p.x - p.p.x, q.p.y - p.p.y) || 1, sens = Math.sign((q.p.x - p.p.x) + 1e-3 * (q.p.y - p.p.y)) || 1, u = { x: sens * (q.p.x - p.p.x) / l, y: sens * (q.p.y - p.p.y) / l };
          for (const reste of resteSansConvexes(coin.map((c) => [c.p.x, c.p.y, c.y, ...(suivant ? [(c.p.x - ox) * u.x + (c.p.y - oz) * u.y, c.v] : [c.p.x - ox, c.p.y - oz])]), trous))
            a.face(mat, MORTIER, reste.map(([x, z, h]): PointDeBati => [x - ox, h, z - oz]), 1, 1, 0, 0, reste.map(([, , , s, v]): UvDeBati => [s / PAS_DE_LA_PIERRE_M, v / PAS_DE_LA_PIERRE_M]), 'exacts');
        }
      }
    });
    for (const trou of trous) for (const { a: p, b: q } of cotesDe(trou)) {
      const l = Math.hypot(q.x - p.x, q.y - p.y), n = Math.max(1, Math.ceil(l / PAS_DE_LA_JOUE_M));
      for (let i = 0; i < n; i++) {
        const [g, d] = [entrePoints(p, q, i / n), entrePoints(p, q, (i + 1) / n)];
        if (!dansLeContour(entrePoints(g, d, 0.5), contour)) continue;
        const [bas, haut] = [g, d].map((s) => cote(ecartAuMur(s, contour)));
        a.face(mat, MORTIER, [[g.x - ox, bas, g.y - oz], [d.x - ox, haut, d.y - oz], [d.x - ox, plafond, d.y - oz], [g.x - ox, plafond, g.y - oz]], l / n / PAS_DE_LA_PIERRE_M, (plafond - bas) / PAS_DE_LA_PIERRE_M);
      }
    }
  });
}
