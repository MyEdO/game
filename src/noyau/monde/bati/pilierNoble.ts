/** Ce qui ennoblit le pilier d'une clôture : un écu sur ses faces, une boule ou un griffon doré sur un dé évasé ; au repère du sol, sans lacet. MyEdO/game#7264 */
import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { couleur } from './lot';

type Cloture = Extract<NonNullable<Emprise['batisseur']>, { type: 'cloture' }>;
type Point = Emprise['contour'][number];
const { PI, atan2, cos, hypot, max, min, sin } = Math;
const OR = 0xc89849, BRONZE = 0x996925, COTES = [-1, 1];
/** Le côté (m) d'un dé qui porte une figure à sa taille de dessin. */
const DE_M = 0.8;
/** La moitié droite d'un écu, de sa pointe à son chef, pour une largeur et une hauteur d'un mètre. */
const ECU: readonly (readonly [number, number])[] = [[0, -0.5], [0.3, -0.27], [0.46, 0], [0.5, 0.2], [0.5, 0.5]];
/** L'échine d'un griffon assis, sa tête comprise : hauteur, avancée, rayon (m). */
const ECHINE = [[0.02, -0.2, 0.17], [0.16, -0.17, 0.25], [0.4, -0.05, 0.22], [0.6, 0.05, 0.15], [0.74, 0.09, 0.11], [0.86, 0.13, 0.135], [0.95, 0.2, 0.1], [0.9, 0.32, 0.055], [0.8, 0.4, 0.01]] as const;
/** Les rémiges d'une aile dressée, de l'avant à l'arrière : écart, hauteur, avancée (m). */
const REMIGES = [[0.34, 1.16, -0.1], [0.55, 1.2, -0.24], [0.7, 1, -0.34], [0.66, 0.74, -0.36], [0.44, 0.5, -0.32]] as const;

/** La figure `couronnement` posée en `sol` au repère courant, tournée vers +z ; `k` porte son dessin d'un mètre à sa taille, `socle` est la teinte de son pied. */
export function poserLaFigure({ box, cyl, face, rod }: AtelierDeBati, couronnement: NonNullable<Cloture['couronnement']>, sol: number, k: number, socle: number) {
  /** Un tuyau à `f` pans dont l'âme suit `ame` (hauteur, avancée, rayon), à l'écart `x`. */
  const tuyau = (ame: readonly (readonly [number, number, number])[], x: number, teinte: number, f = 7) => {
    const anneaux = ame.map(([y, z, r], i) => {
      const [a, b] = [ame[max(0, i - 1)], ame[min(ame.length - 1, i + 1)]], l = hypot(b[0] - a[0], b[1] - a[1]), [dy, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      return Array.from({ length: f }, (_, j): PointDeBati => { const t = (2 * PI * j) / f; return [k * (x + r * cos(t)), sol + k * (y - r * sin(t) * dz), k * (z + r * sin(t) * dy)]; });
    });
    for (let i = 1; i < anneaux.length; i++) for (let j = 0; j < f; j++) {
      const g = (j + 1) % f, vers = 0.78 + 0.3 * (0.5 + 0.5 * sin((2 * PI * (j + 0.5)) / f));
      face('flat', patine(teinte, vers), [anneaux[i - 1][g], anneaux[i - 1][j], anneaux[i][j], anneaux[i][g]]);
    }
  };
  if (couronnement === 'boule') {
    cyl(0, sol, 0, 0.13 * k, 0.1 * k, 'ashlar', socle, 0.09 * k, 8);
    tuyau(Array.from({ length: 7 }, (_, i) => { const t = (PI * i) / 6; return [0.36 - 0.28 * cos(t), 0, max(0.02, 0.28 * sin(t))] as const; }), 0, OR, 10);
    return;
  }
  tuyau(ECHINE, 0, OR);
  const q = (x: number, y: number, z: number): PointDeBati => [k * x, sol + k * y, k * z];
  for (const s of COTES) {
    tuyau([[0, -0.02, 0.05], [0.04, -0.08, 0.13], [0.2, -0.12, 0.15], [0.34, -0.1, 0.04]], s * 0.19, BRONZE, 6);
    rod(q(s * 0.13, 0.42, 0.06), q(s * 0.14, 0.02, 0.22), 0.1 * k, 0.1 * k, OR, 'flat');
    box(s * 0.14 * k, sol + 0.035 * k, 0.27 * k, 0.12 * k, 0.07 * k, 0.17 * k, 'flat', BRONZE);
    cyl(s * 0.07 * k, sol + 0.96 * k, 0.12 * k, 0.035 * k, 0.12 * k, 'flat', BRONZE, 0, 5);
    // L'aile, sur ses deux faces, une teinte par rémige.
    const epaule = q(s * 0.13, 0.5, -0.03), aisselle = q(s * 0.17, 0.3, -0.15), bouts = [q(s * 0.18, 0.78, 0), ...REMIGES.map(([x, y, z]) => q(s * x, y, z))];
    bouts.forEach((b, i) => {
      const suivant = bouts[i + 1];
      const plume: PointDeBati[] = suivant ? [epaule, b, suivant] : [epaule, b, aisselle], ton = patine(OR, i % 2 ? 0.82 : 1.04);
      face('flat', ton, plume);
      face('flat', patine(ton, 0.8), [...plume].reverse());
    });
  }
}

export function couronnerPilier(atelier: AtelierDeBati, points: readonly Point[], { h, pierre, couronnement, blason }: Cloture) {
  const { base, box, face, pt } = atelier;
  const n = points.length, centre = { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
  const cotes = points.map((p, i) => {
    const q = points[(i + 1) % n], [x, , z] = pt((p.x + q.x) / 2, 0, (p.y + q.y) / 2);
    return { x, z, angle: atan2(p.y - q.y, p.x - q.x), longueur: hypot(q.x - p.x, q.y - p.y) };
  });
  const [cx, , cz] = pt(centre.x, 0, centre.y);

  if (blason) for (const { x, z, angle, longueur } of cotes) {
    if (longueur < 0.45) continue;
    const l = min(0.72, longueur * 0.66), H = l * 1.18, y = h * 0.52;
    base(x, z, angle);
    const plaque = (k: number, d: number, teinte: number) => {
      const tour = [...ECU, ...ECU.slice(1).reverse().map(([u, v]) => [-u, v] as const)].map(([u, v]): PointDeBati => [u * l * k, y + v * H * k, d]);
      face('flat', teinte, tour);
      tour.forEach((p, i) => { const q = tour[(i + 1) % tour.length]; face('flat', patine(teinte, 0.7), [q, p, [p[0], p[1], 0], [q[0], q[1], 0]]); });
    };
    plaque(1, 0.05, OR);
    plaque(0.84, 0.065, couleur(blason));
    // L'aigle éployée.
    const a = (u: number, v: number): PointDeBati => [u * l, y + v * H, 0.075];
    face('flat', OR, [a(0, -0.26), a(0.09, -0.02), a(0.05, 0.2), a(0, 0.28), a(-0.05, 0.2), a(-0.09, -0.02)]);
    for (const s of COTES) {
      const aile = [a(s * 0.05, 0.14), a(s * 0.07, -0.02), a(s * 0.2, -0.13), a(s * 0.3, 0.02), a(s * 0.27, 0.22)];
      face('flat', patine(OR, 0.92), s > 0 ? aile : aile.reverse());
    }
  }
  if (!couronnement) return;

  base(cx, cz, cotes[0].angle);
  const cote = min(...cotes.map((c) => 2 * hypot(c.x - cx, c.z - cz))), clair = patine(couleur(pierre), 1.18), k = min(1, cote / DE_M);
  const [pied, tete, bas, haut] = [0.25 * k, 0.36 * k, h + 0.1, h + 0.1 + 0.34 * k];
  box(0, h + 0.05, 0, cote + 0.18, 0.1, cote + 0.18, 'ashlar', clair);
  for (let i = 0; i < 4; i++) {
    const [s, c] = [sin((i * PI) / 2), cos((i * PI) / 2)], p = (u: number, y: number, r: number): PointDeBati => [u * c + r * s, y, r * c - u * s];
    face('ashlar', couleur(pierre), [p(-pied, bas, pied), p(pied, bas, pied), p(tete, haut, tete), p(-tete, haut, tete)], k / 3, (haut - bas) / 2.4);
  }
  box(0, haut + 0.04, 0, 2 * tete + 0.08, 0.08, 2 * tete + 0.08, 'ashlar', clair);
  poserLaFigure(atelier, couronnement, haut + 0.08, k, clair);
}
