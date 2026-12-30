/** L'appareil d'une cave de pierre : ses murs et sa voûte en moellons bruts, et les arcs de ses couloirs. MyEdO/game#7949 */
import { abscisseSurLeSegment, carreDeLaDistanceAuSegment, contourRecule, croisement, dansLeContour } from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import { patine, type AtelierDeBati, type PointDeBati } from '../bati/atelier';
import { poserUnePierre } from '../bati/moellons';
import { cotesDe, entrePoints, type Paroi, type PlancherDuPlan, type Point } from './plan';

/** Une assise de moellons : sa hauteur, la longueur d'une pierre et sa saillie (m), avec son jeu. */
const ASSISE_M = 0.29, PIERRE_M = 0.52, SAILLIE_M = 0.04, JEU_M = 0.02;
/** Le jour (m) entre deux pierres, et ce que leur nez perd au plus sur chaque bord. */
const JOINT_M = 0.016, CHANFREIN_M = 0.05;
const jeu = JOINT_M / 2;
/** La plus petite pierre (m) qui garnit un bout d'assise. */
const ECLAT_M = 0.18;
/** Un arc : le plus large travers qu'il franchit, son pas le long du mur, sa largeur, son épaisseur (m), et les claveaux de sa courbe. */
const TRAVERS_M = 3, PAS_M = 2.8, LARGE_M = 0.36, EPAIS_M = 0.12, CLAVEAUX = 9;
/** Les parts d'une assise de voûte où sa pierre s'arrête, faute de place à la clé. */
const PARTS_D_ASSISE = [1, 0.75, 0.5, 0.25];
/** Le jeu de teinte d'une pierre à l'autre, de la plus sombre à la plus claire. */
const TEINTES = [0.6, 1.08] as const;

/** Une face de mur, de `p` à `q`, au sens unitaire `u`, vue de la pièce que `n` regarde, et ses baies. */
interface Mur { p: Point; q: Point; l: number; u: Point; n: Point; baies: { debut: number; fin: number; haut: number }[] }
type Cave = Pick<PlancherDuPlan, 'contour' | 'sol' | 'plafond'>;
/** Un point du plan d'une pierre : `s` le long du mur, `t` en montant, `e` en saillie. */
type Au = (s: number, t: number, e: number) => PointDeBati;

/** La face de `p` à `q`, à `nu` mètres de l'axe des `parois`, sur le sol `sol` ; aucune si elle est trop courte. */
function faceDeMur(p: Point, q: Point, nu: number, parois: readonly Paroi[], sol: number): Mur[] {
  const l = Math.hypot(q.x - p.x, q.y - p.y), u = { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
  if (l < 0.05) return [];
  const baies = parois.flatMap((m) => m.baies.flatMap((o) => {
    const c = entrePoints(m.a, m.b, (o.debut + o.fin) / 2 / Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y)), s = abscisseSurLeSegment(c, p, q) * l, demi = (o.fin - o.debut) / 2 + 0.04;
    return carreDeLaDistanceAuSegment(c, p, q) > (nu + 0.1) ** 2 ? [] : [{ debut: s - demi, fin: s + demi, haut: sol + o.haut }];
  }));
  return [{ p, q, l, u, n: { x: -u.y, y: u.x }, baies }];
}

/** Les faces du `contour` reculé de `d` mètres. */
const facesReculees = (contour: readonly Point[], d: number, nu = 0, parois: readonly Paroi[] = [], sol = 0) =>
  contourRecule(contour, d).flatMap((boucle) => cotesDe(boucle.map(({ debut }): Point => debut))).flatMap(({ a: p, b: q }) => faceDeMur(p, q, nu, parois, sol));

/** Le maçon d'une cave, à la teinte `teinte` : ce qui pose une pierre, et ce qui garnit un mur d'assises. */
function macon(a: AtelierDeBati, { contour, sol }: Cave, teinte: number) {
  const { x: ox, y: oz } = contour[0], de = seedStream(hash32('cave', Math.round(ox * 100), Math.round(oz * 100)));
  a.base(ox, oz);
  /** Une pierre aux quatre `coins`, en saillie de `saillie` ; `pas`, les mètres d'une unité de `t`. */
  const pierre = (au: Au, coins: readonly (readonly [number, number])[], saillie: number, pas = 1) => {
    const c = [0, 1].map((k) => coins.reduce((n, p) => n + p[k], 0) / 4);
    const nez = coins.map(([s, t]) => [[s, c[0], 1], [t, c[1], pas]].map(([v, m, m1]) => v + Math.sign(m - v) * Math.min(CHANFREIN_M / m1, Math.abs(m - v) / 2) * (0.4 + 0.6 * de())));
    poserUnePierre(a, coins.map(([s, t]) => au(s, t, 0)), nez.map(([s, t]) => au(s, t, saillie)), patine(teinte, TEINTES[0] + (TEINTES[1] - TEINTES[0]) * de()), [de(), de()]);
  };
  const saillie = () => SAILLIE_M + JEU_M * (2 * de() - 1);
  /** Les joints d'une assise `k` de `l` mètres. */
  const joints = (l: number, k: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let s = 0; s < l;) {
      const vers = s + PIERRE_M * (0.6 + 0.8 * de()) * (s || k % 2 ? 1 : 0.5), fin = l - vers < ECLAT_M ? l : vers;
      out.push([s, fin]);
      s = fin;
    }
    return out;
  };
  const garnir = ({ p, l, u, n, baies }: Mur, tete: number) => {
    const au: Au = (s, y, e) => [p.x + u.x * s + n.x * e - ox, y, p.y + u.y * s + n.y * e - oz];
    const assises = Math.max(1, Math.round((tete - sol) / ASSISE_M)), h = (tete - sol) / assises;
    for (let k = 0; k < assises; k++) {
      const [y0, y1] = [sol + k * h + jeu, sol + (k + 1) * h - jeu], percees = baies.filter((o) => o.haut > y0);
      for (const joint of joints(l, k)) {
        // Une baie ouverte dans la pierre la taille.
        const restes = percees.reduce<[number, number][]>((r, o) => r.flatMap(([g, d]): [number, number][] => [[g, Math.min(d, o.debut)], [Math.max(g, o.fin), d]]), [joint]);
        for (const [g, d] of restes) if (d - g > 4 * JOINT_M) pierre(au, [[g + jeu, y0], [d - jeu, y0], [d - jeu, y1], [g + jeu, y1]], saillie());
      }
    }
  };
  return { ox, oz, de, pierre, saillie, joints, garnir };
}

/** Revêt de moellons les murs de pierre de la cave plate `cave`, que bordent des `parois`, jusqu'à la cote `tete`. */
export function revetirLaCave(a: AtelierDeBati, cave: Cave, parois: readonly Paroi[], tete: number, teinte: number) {
  const faces = parois.filter((p) => p.matiere === 'stone' && p.nature === 'cloison').flatMap((m) => {
    const milieu = entrePoints(m.a, m.b, 0.5), l = Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y), demi = m.epaisseur / 2;
    return [[m.a, m.b], [m.b, m.a]].flatMap(([p, q]) => {
      const n = { x: -(q.y - p.y) / l, y: (q.x - p.x) / l }, au = (c: Point, e: number): Point => ({ x: c.x + n.x * e, y: c.y + n.y * e });
      return dansLeContour(au(milieu, demi + 0.05), cave.contour) ? faceDeMur(au(p, demi), au(q, demi), demi, parois, cave.sol) : [];
    });
  });
  a.sculpture(() => { const { garnir } = macon(a, cave, teinte); for (const face of faces) garnir(face, tete); });
}

/** Dresse l'appareil de la cave voûtée `cave`, bordée des `parois` au nu `nu`, sous une voûte qui naît à la cote `naissance`, se
 *  ferme à `portee` mètres de l'axe des murs et passe à la cote `cote(d)` à `d` mètres de lui, hors des `trous` que des volées
 *  y ouvrent, à la teinte `teinte`. */
export function appareillerLaCave(a: AtelierDeBati, cave: Cave, parois: readonly Paroi[],
  { nu, portee, naissance, cote }: { nu: number; portee: number; naissance: number; cote: (d: number) => number }, trous: readonly Point[][], teinte: number) {
  const { contour, sol } = cave, murs = facesReculees(contour, nu, nu, parois, sol);
  a.sculpture(() => {
    const { ox, oz, de, pierre, saillie, joints, garnir } = macon(a, cave, teinte);
    /** Les moellons du berceau, d'une assise à l'autre de la courbe, taillés aux arêtes de ses versants. */
    const voiler = () => {
      const rayon = portee - nu, courbe = rayon + cote(portee) - naissance, assises = Math.max(2, Math.round(courbe * 0.8 / ASSISE_M));
      const reculs = Array.from({ length: assises + 1 }, (_, i) => nu + rayon * (1 - Math.cos((Math.PI / 2) * i / assises)));
      const anneaux = new Map<number, Mur[]>(), anneau = (d: number) => anneaux.get(d) ?? anneaux.set(d, facesReculees(contour, d)).get(d)!;
      for (let k = 0; k < assises; k++) for (const { p, l, u, n } of anneau(reculs[k])) for (const [g, d] of joints(l, k)) {
        // La pierre monte d'une assise, ou de la part que lui laisse le versant d'en face.
        for (const part of PARTS_D_ASSISE) {
          const d0 = reculs[k], d1 = d0 + part * (reculs[k + 1] - d0), [y0, y1] = [cote(d0), cote(d1)], pas = Math.hypot(d1 - d0, y1 - y0), marge = jeu / pas;
          const dessus = anneau(d1).flatMap((m) => {
            const v = { x: m.p.x - p.x, y: m.p.y - p.y }, s = v.x * u.x + v.y * u.y, [hg, hd] = [Math.max(g, s), Math.min(d, s + m.l)];
            return m.u.x * u.x + m.u.y * u.y > 0.999 && Math.abs(v.x * n.x + v.y * n.y - (d1 - d0)) < 0.01 && hd - hg > 4 * JOINT_M ? [[hg, hd]] : [];
          });
          if (!dessus.length) continue;
          const [ne, ny] = [(y1 - y0) / pas, -(d1 - d0) / pas];
          const au: Au = (s, t, e) => { const v = t * (d1 - d0) + e * ne; return [p.x + u.x * s + n.x * v - ox, y0 + t * (y1 - y0) + e * ny, p.y + u.y * s + n.y * v - oz]; };
          for (const [hg, hd] of dessus) {
            const coins = [[g + jeu, marge], [d - jeu, marge], [hd - jeu, 1 - marge], [hg + jeu, 1 - marge]] as const;
            if (!coins.some(([s, t]) => { const [x, , z] = au(s, t, 0); return trous.some((trou) => dansLeContour({ x: x + ox, y: z + oz }, trou)); })) pierre(au, coins, saillie(), pas);
          }
          break;
        }
      }
    };
    /** L'arc qui part du point `s` du mur `mur` vers celui d'en face, s'il est assez proche et si nulle baie ne s'ouvre dans l'un de ses pieds. */
    const bander = (mur: Mur, s: number) => {
      const pied = { x: mur.p.x + mur.u.x * s, y: mur.p.y + mur.u.y * s }, bout = { x: pied.x + mur.n.x * TRAVERS_M, y: pied.y + mur.n.y * TRAVERS_M };
      const [vis] = murs.flatMap((m) => { const t = m === mur ? undefined : croisement(pied, bout, m.p, m.q); return t ? [{ m, travers: t * TRAVERS_M }] : []; }).sort((x, y) => x.travers - y.travers);
      // Chaque arc se bande une fois, depuis le premier de ses deux murs, et ne franchit que des murs parallèles.
      if (!vis || murs.indexOf(vis.m) < murs.indexOf(mur) || vis.m.u.x * mur.u.x + vis.m.u.y * mur.u.y > -0.99) return;
      const { m, travers } = vis, enFace = abscisseSurLeSegment({ x: pied.x + mur.n.x * travers, y: pied.y + mur.n.y * travers }, m.p, m.q) * m.l;
      if ([[mur, s], [m, enFace]].some(([w, c]) => (w as Mur).baies.some((o) => o.debut < (c as number) + LARGE_M && o.fin > (c as number) - LARGE_M))) return;
      const large = () => LARGE_M / 2 * (0.88 + 0.24 * de());
      /** Le tour de l'arc, d'un pied à l'autre : en travers `e`, à la cote `y`, et le dehors de l'arc y pousse vers `[ne, ny]`. */
      const assises = Math.max(2, Math.round((naissance - sol) / 0.36)), montant = Array.from({ length: assises }, (_, k) => sol + (naissance - sol) * k / assises);
      const tour = [...montant.map((y) => [0, y]), ...Array.from({ length: CLAVEAUX + 1 }, (_, i) => { const e = travers * (1 - Math.cos(Math.PI * i / CLAVEAUX)) / 2; return [e, cote(nu + Math.min(e, travers - e))]; }), ...montant.map((y) => [travers, y]).reverse()];
      const vers = tour.map((_, i) => { const [p, q] = [tour[Math.max(0, i - 1)], tour[Math.min(tour.length - 1, i + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l]; });
      for (let i = 1; i < tour.length; i++) {
        const demi = large(), epais = EPAIS_M * (0.86 + 0.28 * de());
        const au: Au = (w, t, e) => {
          const [x, y] = [0, 1].map((c) => tour[i - 1][c] + (tour[i][c] - tour[i - 1][c]) * t + (vers[i - 1][c] + (vers[i][c] - vers[i - 1][c]) * t) * e);
          return [pied.x + mur.u.x * w + mur.n.x * x - ox, y, pied.y + mur.u.y * w + mur.n.y * x - oz];
        };
        const pas = Math.hypot(tour[i][0] - tour[i - 1][0], tour[i][1] - tour[i - 1][1]), joint = jeu / pas;
        pierre(au, [[-demi, joint], [demi, joint], [demi, 1 - joint], [-demi, 1 - joint]], epais, pas);
      }
    };
    voiler();
    for (const mur of murs) {
      garnir(mur, naissance);
      const arcs = Math.floor((mur.l - 2 * LARGE_M) / PAS_M);
      for (let i = 0; i < arcs; i++) bander(mur, mur.l / 2 + (i - (arcs - 1) / 2) * PAS_M);
    }
  });
}
