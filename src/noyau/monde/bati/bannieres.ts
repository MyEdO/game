import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import type { Emprise } from '../scene';
import type { AtelierDeBati, PointDeBati, UvDeBati } from './atelier';
import { couleur } from './lot';

type Banniere = Omit<Extract<NonNullable<Emprise['ajouts']>[number], { type: 'banniereMurale' }>, 'type' | 'cote'>;
type Point = [number, number];

const or = 0xe9bb59, ombre = 0x261e28;
/** L'orle d'or, en mètres : de chaque bord de l'étoffe, ou du seul bas. */
const ORLE_M: Record<NonNullable<Banniere['orle']>, number> = { complet: 0.0765, bas: 0.054 };
const EPS = 1e-6;
/** Le profil de la pomme : sa distance au bout de la hampe, son rayon. */
const POMME_M: readonly Point[] = [[-0.05, 0.058], [-0.03, 0.082], [-0.015, 0.06], [0.01, 0.052], [0.035, 0.083], [0.075, 0.095], [0.115, 0.078], [0.14, 0.036], [0.165, 0.022], [0.18, 0.001]];
/** Les lés d'une étoffe : assez pour que chaque pli se creuse rond. */
const LES = 72;

const pointe: Point[] = [[0, 83], [50, 100], [100, 83]];
const frange: Point[] = [[0, 99], [4, 94], [9, 96], [11, 89], [13, 98], [17, 95], [25, 100], [31, 98], [38, 99], [39, 94],
  [44, 99], [53, 96], [59, 98], [64, 97], [71, 99], [78, 95], [83, 96], [85, 85], [87, 96], [94, 98], [97, 92], [100, 95]];

// Guide d’Ubersreik p. 29
/** Par découpe, au repère 100 de l'étoffe (son haut à v = 0), par u croissant : le bas de l'étoffe, le bas du champ et
 *  les ombres de son bas d'or, convexes. */
const DECOUPES: Record<Banniere['decoupe'], { contour: Point[]; champ: Point[]; ombres: Point[][] }> = {
  pointe: { contour: pointe, champ: pointe, ombres: [] },
  queueDAronde: {
    contour: [[0, 100], [50, 86], [100, 100]],
    champ: [[0, 86], [100, 86]],
    ombres: [[[4, 87], [42, 87], [4, 97]], [[96, 87], [58, 87], [96, 97]]],
  },
  effrangee: { contour: frange, champ: frange, ombres: [] },
};

/** La ligne brisée `pts` à l'abscisse `u`. */
function lineaire(pts: readonly Point[], u: number) {
  const k = Math.max(1, pts.findIndex(([x]) => x >= u));
  const [a, b] = pts[k - 1], [c, d] = pts[k];
  return b + (d - b) * (u - a) / (c - a);
}

/** Les deux arêtes de l'ombre `o` que croise l'abscisse `u`, du haut au bas ; aucune hors de l'ombre. */
function sectionDeLOmbre(o: readonly Point[], u: number): [(u: number) => number, (u: number) => number] | null {
  const aretes = o.flatMap(([a, b], i) => {
    const [c, d] = o[(i + 1) % o.length];
    return Math.min(a, c) < u && u < Math.max(a, c) ? [(x: number) => b + (d - b) * (x - a) / (c - a)] : [];
  }).sort((p, q) => p(u) - q(u));
  return aretes.length < 2 ? null : [aretes[0], aretes[aretes.length - 1]];
}

export function poserBanniere(atelier: AtelierDeBati, b: Banniere) {
  const { x, y, z, w, h } = b;
  const fer = 0x463b32, bronze = 0xbc8b48;
  const sens = z < 0 ? -1 : 1, mur = z < 0 ? -RETOUR_DE_POSE_M : 0;
  atelier.rod([x - w / 2 - .23, y, z], [x + w / 2 + .23, y, z], .105, .11, bronze, 'iron');
  /** La pomme tournée qui arrête l'étoffe au bout `u` de la hampe. */
  const pomme = (u: number, signe: number) => atelier.sculpture(() => {
    const au = ([l, r]: Point, i: number): PointDeBati => [u + signe * l, y + r * Math.cos((i * Math.PI) / 5), z + r * Math.sin((i * Math.PI) / 5)];
    for (let k = 1; k < POMME_M.length; k++) for (let i = 0; i < 10; i++) atelier.face('iron', or, [au(POMME_M[k - 1], i), au(POMME_M[k - 1], i + signe), au(POMME_M[k], i + signe), au(POMME_M[k], i)]);
  });
  for (const signe of [-1, 1]) {
    const u = x + signe * (w / 2 + .09);
    atelier.box(u, y - .16, mur, .13, .52, .09, 'iron', fer);
    atelier.rod([u, y, mur], [u, y, z], .082, .082, fer, 'iron');
    atelier.rod([u, y - .34, mur], [u, y, z], .064, .064, fer, 'iron');
    pomme(u + signe * .1, signe);
  }

  const point = (u: number, v: number, decalage = 0): PointDeBati => {
    const a = u / 100, b = v / 100, angle = Math.PI * a;
    const pli = Math.sin(8 * angle + .45 * Math.sin(3 * angle)) + .38 * Math.sin(14 * angle);
    return [x + w * (a - .5) + .036 * b, y - h * b - .038 * Math.sin(angle), z + sens * (.02 + .013 * pli + b * (.075 + .022 * pli) + decalage)];
  };
  const { contour, champ, ombres } = DECOUPES[b.decoupe];
  const e = b.orle ? ORLE_M[b.orle] : 0, tour = b.orle === 'complet' ? e : 0;
  const eu = 100 * tour / w, eh = 100 * tour / h, ev = 100 * e / h;
  const bas = (u: number) => lineaire(contour, u), fond = (u: number) => lineaire(champ, u) - ev;
  const c = b.tailleDeLEmbleme;
  const u0 = 50 - 50 * c / w, u1 = 50 + 50 * c / w, v0 = 45 - 50 * c / h, v1 = 45 + 50 * c / h;
  const debut = Math.max(u0, eu), fin = Math.min(u1, 100 - eu), haut = Math.max(v0, eh);

  const coupes = new Set([
    ...Array.from({ length: LES + 1 }, (_, i) => 100 * i / LES),
    ...[contour, champ, ...ombres].flat().map(([u]) => u),
    eu, 100 - eu,
    ...[debut, fin].filter((u) => u > 0 && u < 100),
  ]);
  for (let k = 1; k < champ.length; k++) {
    const [a, p] = champ[k - 1], [d, q] = champ[k];
    for (const v of [v0, v1]) {
      if ((p - ev - v) * (q - ev - v) >= 0) continue;
      const u = a + (d - a) * (v - p + ev) / (q - p);
      if (u > debut && u < fin) coupes.add(u);
    }
  }

  const triees = [...coupes].sort((p, q) => p - q);
  for (let i = 1; i < triees.length; i++) {
    const a = triees[i - 1], d = triees[i], m = (a + d) / 2;
    if (d - a < EPS) continue;
    // la bande de `de` à `jusqua`, deux bornes linéaires en u sur [a, d], du haut au bas
    const bande = (mat: string, couleur: number, de: (u: number) => number, jusqua: (u: number) => number, decalage = 0, uv?: (u: number, v: number) => UvDeBati) => {
      if (jusqua(m) - de(m) < EPS) return;
      const coins: Point[] = [[a, jusqua(a)], [d, jusqua(d)]];
      if (jusqua(d) - de(d) > EPS) coins.push([d, de(d)]);
      if (jusqua(a) - de(a) > EPS) coins.push([a, de(a)]);
      const pts = coins.map(([u, v]) => point(u, v, decalage));
      if (uv) atelier.face(mat, couleur, pts, 1, 1, 0, 0, coins.map(([u, v]) => uv(u, v)), 'exacts');
      else atelier.face(mat, couleur, pts);
    };
    const zero = () => 0, orle = () => eh;
    if (m < eu || m > 100 - eu) {
      bande('linge', or, zero, bas);
      continue;
    }
    bande('linge', or, zero, orle);
    bande('linge', couleur(m > 50 && b.parti || b.couleur), orle, fond);
    const section = ombres.map((o) => sectionDeLOmbre(o, m)).find((s) => s !== null);
    if (section) {
      const [o1, o2] = section;
      bande('linge', or, fond, o1);
      bande('linge', ombre, o1, o2);
      bande('linge', or, o2, bas);
    } else bande('linge', or, fond, bas);
    if (m > debut && m < fin) {
      bande(`embleme:${b.embleme.id}`, 0xffffff, () => haut, (u) => Math.min(v1, fond(u)), .012,
        (u, v) => [sens > 0 ? (u - u0) / (u1 - u0) : (u1 - u) / (u1 - u0), 1 - (v - v0) / (v1 - v0)]);
    }
  }
}
