/** Le pignon d'une maison délabrée et la rive de son toit, au repère d'un côté, la rue en +z : des planches de toutes les largeurs, des manques et des trous, un voligeage inégal que portent des pannes, une planche de rive en morceaux. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import { patine, PERCEE, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';
import type { MaisonMarchande } from './comble';
import { poseDesPlaies } from './delabrement';
import type { Plan } from './lot';
import { poserLesBardeaux } from './tuilesBranlantes';

type Degre = NonNullable<MaisonMarchande['delabrement']>;
const { abs, hypot, max, min, round } = Math;
const PLANCHE = 0x7d6c5a, POUTRE = 0x54443a;
/** La part des planches parties, et ce qu'une volige perd au plus de sa longueur. */
const PARTIES = { legere: 0.04, forte: 0.17 }, USURE = { legere: 0.25, forte: 0.5 };
/** Le jour (m) entre deux planches, et leur épaisseur (m). */
const JOUR_M = 0.012, EPAISSEUR_M = 0.03;

export function poseDesPignons(atelier: AtelierDeBati) {
  const { face, rod } = atelier, { clouer } = poseDesPlaies(atelier);
  /** Une planche de `contour`, vu de dehors dans le sens direct, épaisse de `e` ; `fil`, le sens de son bois. */
  function planche(contour: readonly PointDeBati[], e: PointDeBati, fil: PointDeBati, ton: number, graine: number, mat = 'worn') {
    const dessous = contour.map(([x, y, z]): PointDeBati => [x - e[0], y - e[1], z - e[2]]), jeu = (graine % 97) / 9.7;
    const n: PointDeBati = [e[1] * fil[2] - e[2] * fil[1], e[2] * fil[0] - e[0] * fil[2], e[0] * fil[1] - e[1] * fil[0]], l = hypot(...n) || 1;
    const uv = contour.map(([x, y, z]): UvDeBati => [(x * fil[0] + y * fil[1] + z * fil[2]) / 2.48 + jeu, (x * n[0] + y * n[1] + z * n[2]) / l / 2.48 + 1.7 * jeu]);
    atelier.sculpture(() => {
      face(mat, ton, contour, 1, 1, 0, 0, uv, 'exacts');
      face('worn', patine(ton, 0.7), [...dessous].reverse(), 1, 1, 0, 0, [...uv].reverse(), 'exacts');
      contour.forEach((a, i) => {
        const k = (i + 1) % contour.length, b = contour[k];
        face('worn', patine(ton, 0.6), [b, a, dessous[i], dessous[k]], hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 1.4, 0.03);
      });
    });
  }

  /** Les planches du pignon de sommets `points`, de gauche à droite, au-dessus de `pied`, hors de sa `baie`. */
  function bardage(points: readonly Plan[], pied: number, degre: Degre, graine: number, baie?: { x: number; bas: number; largeur: number; hauteur: number }) {
    const de = seedStream(hash32('bardage', graine)), debout = de() < 0.65, [g0, d0] = [points[0][0], points[points.length - 1][0]];
    const toit = (x: number) => {
      const i = max(1, points.findIndex(([u]) => u >= x)), [[u, y], [U, Y]] = [points[i - 1], points[i]];
      return y + ((Y - y) * (x - u)) / (U - u || 1);
    };
    const faite = max(...points.map(([, y]) => y));
    /** Les abscisses entre lesquelles le toit passe au-dessus de `y`. */
    const etendue = (y: number): Plan | undefined => {
      const sous = points.slice(1).flatMap(([U, Y], i) => { const [u, v] = points[i]; return [...(v >= y ? [u] : []), ...((v < y) !== (Y < y) ? [u + ((U - u) * (y - v)) / (Y - v)] : []), ...(Y >= y ? [U] : [])]; });
      return sous.length ? [min(...sous), max(...sous)] : undefined;
    };
    const poser = (contour: readonly Plan[]) => {
      if (contour.length < 3) return;
      const z = 0.028 + 0.02 * de();
      planche(contour.map(([x, y]): PointDeBati => [x, y, z]), [0, 0, EPAISSEUR_M], debout ? [0, 1, 0] : [1, 0, 0], patine(PLANCHE, 0.55 + 0.5 * de()), round(1e4 * de()));
    };
    /** La lame de `t` à `T` en travers du fil, de `a` à `b` le long. */
    const lame = (t: number, T: number, a: number, b: number) => {
      const biais = 0.05 * (de() - 0.5);
      if (!debout) return poser([[a, t], [b, t], [b + biais, T], [a - biais, T]].map(([x, y]): Plan => { const e = etendue(y) ?? [0, 0]; return [min(max(x, e[0]), e[1]), y]; }));
      const crete = points.filter(([x]) => x > t + 0.01 && x < T - 0.01).map(([x, y]): Plan => [x, min(b, y - 0.01)]).reverse();
      poser([[t, a - biais], [T, a + biais], [T, min(b, toit(T) - 0.01)], ...crete, [t, min(b, toit(t) - 0.01)]]);
    };
    const [de0, a0] = debout ? [g0, d0] : [pied - 0.1, faite - 0.12];
    let manquait = false;
    for (let t = de0; t < a0 - 0.05;) {
      const T = min(a0, t + 0.15 + 0.13 * de()), fin = T - JOUR_M - 0.008 * de(), rang = debout ? undefined : etendue(min(faite - 0.02, max(pied, (t + T) / 2)));
      const [a, b] = debout ? [pied - 0.24 * de(), max(toit(t), toit(T)) + 0.1] : rang ?? [0, 0];
      const reserve = baie && (debout ? [baie.x - baie.largeur / 2, baie.x + baie.largeur / 2, baie.bas, baie.bas + baie.hauteur] : [baie.bas, baie.bas + baie.hauteur, baie.x - baie.largeur / 2, baie.x + baie.largeur / 2]);
      const morceaux: Plan[] = reserve && t < reserve[1] + 0.12 && T > reserve[0] - 0.12 ? [[a, reserve[2] - 0.16], [reserve[3] + 0.16, b]] : [[a, b]];
      const large = fin - t;
      for (const [c, d] of morceaux) {
        if (d - c < 0.12) continue;
        const partie: boolean = !manquait && d - c > 0.7 && de() < PARTIES[degre];
        manquait = partie;
        if (!partie) { lame(t, fin, c, d); continue; }
        // La planche s'est rompue : il en reste un bout, et le jour passe où le dedans a cédé aussi.
        const h = (d - c) * (0.35 + 0.45 * de()), bas = de() < 0.5, [m, n] = bas ? [c, c + h] : [d - h, d];
        if (bas) lame(t, fin, n, d); else lame(t, fin, c, m);
        const long = min(0.75, h * 0.7), milieu = m + h * (0.35 + 0.3 * de());
        const trou: Plan[] = [[milieu - long / 2, t + 0.01], [milieu + long * 0.42, t + 0.02], [milieu + long / 2, fin - 0.02], [milieu - long * 0.36, fin - 0.01]];
        const coins = trou.map(([l, u]): Plan => (debout ? [u, l] : [l, u]));
        if (de() < 0.6 && coins.every(([x, y]) => y > pied + 0.1 && y < toit(x) - 0.25)) face(PERCEE, 0, coins.map(([x, y]): PointDeBati => [x, y, 0.02]));
        if (de() < 0.45) {
          const v = milieu + 0.2 * (de() - 0.5), l = large / 2 + 0.18 + 0.2 * de(), u = (t + fin) / 2, p = 0.12 * (de() - 0.5);
          const [A, B]: [Plan, Plan] = debout ? [[u - l, v - p], [u + l, v + p]] : [[v - p, u - l], [v + p, u + l]];
          if ([A, B].every(([x, y]) => x > g0 && x < d0 && y < toit(x) - 0.1)) clouer([...A, 0.075], [...B, 0.075], 0.15 + 0.06 * de(), patine(PLANCHE, 0.6 + 0.6 * de()));
        }
      }
      t = T;
    }
  }

  /** La rive du toit au-dessus du profil `points`, en saillie de `avance` : ses pannes, son voligeage, sa planche ; `teinte`, la couleur de ses bardeaux. */
  function rive(points: readonly Plan[], avance: number, degre: Degre, graine: number, teinte: number) {
    const de = seedStream(hash32('rive', graine)), usure = USURE[degre];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [X, Y] = points[i], w = X - x, L = hypot(w, Y - y);
      if (w < 0.07) continue;
      const [cu, cy] = [w / L, (Y - y) / L];
      /** Le point à `s` le long du rampant, `n` au-dessus du toit et `z` devant le mur. */
      const au = (s: number, n: number, z: number): PointDeBati => [x + cu * s - cy * n, y + cy * s + cu * n, z];
      // Les pannes, qui dépassent toutes d'autre chose.
      const pannes = max(1, round(L / 1.35));
      for (let k = 0; k <= pannes; k++) {
        const s = min(L - 0.09, max(0.09, (L * k) / pannes)), cote = 0.13 + 0.05 * de(), long = avance * (0.74 + 0.36 * de());
        rod(au(s, -0.14, -0.2), au(s, -0.15 - 0.03 * de(), long), cote, cote, patine(POUTRE, 0.7 + 0.5 * de()), 'oak');
      }
      // Le voligeage : chaque planche s'arrête où elle a cassé.
      const voliges: [number, number, number][] = [];
      for (let s = 0; s < L - 0.02;) {
        const S = min(L, s + 0.15 + 0.1 * de()), fin = S - JOUR_M, ton = patine(PLANCHE, 0.5 + 0.45 * de());
        if (de() > 0.6 * PARTIES[degre]) {
          const long = avance * (1.04 - usure * de() ** 2), [z, Z] = [long, long + 0.09 * (de() - 0.5)], plie = 0.05 * de() * usure;
          planche([au(s, 0.012 - plie, z), au(fin, 0.012 - plie, Z), au(fin, 0.012, -0.03), au(s, 0.012, -0.03)], au(0, 0.024, 0).map((q, k) => q - [x, y, 0][k]) as PointDeBati, [0, 0, 1], ton, round(1e4 * de()));
          voliges.push([s, S, min(z, Z)]);
        }
        s = S;
      }
      const monte = Y > y, le = (t: number) => (monte ? t : L - t), cote = monte ? 1 : -1;
      poserLesBardeaux(atelier, (u, t, n) => au(le(t), 0.036 + n, cote * u), {
        s: monte ? [0, avance] : [-avance, 0], t: [0, L], contient: (u, t) => cote * u > 0 && voliges.some(([g, d, long]) => le(t) >= g && le(t) < d && cote * u < long - 0.04),
      }, teinte, degre, hash32(graine, 'couverture', i));
      // La planche de rive, en morceaux : l'un manque, l'autre ne tient que d'un bout.
      const haut = Y > y ? 1 : -1, z = avance * 0.84;
      rod(au(0.02, -0.075, z - 0.09), au(L - 0.02, -0.075, z - 0.09), 0.09, 0.09, patine(POUTRE, 0.8), 'oak');
      for (let s = -0.12 * de(); s < L - 0.1;) {
        const S = min(L + 0.02, s + 1 + 1.7 * de()), sort = de(), large = 0.17 + 0.07 * de(), ton = patine(PLANCHE, 0.45 + 0.45 * de());
        const pend = degre === 'forte' && sort > 0.86 ? 0.28 + 0.3 * de() : 0.03 * (de() - 0.5), coupe = () => 0.12 * (de() - 0.35);
        if (sort > 2 * PARTIES[degre]) {
          // Elle pivote sur son clou du haut.
          const clou = haut > 0 ? S : s, au2 = (t: number, n: number): PointDeBati => au(t, n - abs(t - clou) * pend, z + 0.012 * de());
          planche([au2(s + coupe(), -large), au2(S - 0.02 - coupe(), -large), au2(S - 0.02, 0), au2(s, 0)], [0, 0, 0.032], [cu, cy, 0], ton, round(1e4 * de()));
        }
        s = S;
      }
    }
  }
  return { bardage, rive, planche };
}
