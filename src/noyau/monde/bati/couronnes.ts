/** LA TÊTE D'UNE TOUR : chemin de ronde crénelé sur mâchicoulis, haut parapet à peine crénelé, hourd de bois ou tête de pierre sous un toit évasé, en encorbellement
 *  du mur ; et le TALUS de son pied. Guide VF, vue générale d'Ubersreik et porte de la ville. MyEdO/game#7264 */
import type { PlanDeCoupe } from './angles';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { MaisonMarchande } from './comble';
import { couleur, type Plan } from './lot';

/** L'encorbellement (m) d'une tête, et le débord du toit évasé. */
const DEBORD_M = { machicoulis: 0.55, hourd: 0.8, poivriere: 0.5, parapet: 0.18 } as const, EGOUT_M = 0.4;
/** La hauteur (m) du mur plein d'un parapet, sous ses créneaux. */
export const PARAPET_M = 0.75;
/** Ce que le toit évasé couvre (m) de la flèche, depuis le haut du mur. */
const EVASEMENT_M = 2.6;
const BOIS = 0x5b4634;
type Talus = NonNullable<MaisonMarchande['talus']>;

/** Le contour convexe `ring`, écarté de `d`. */
function ecarter(ring: readonly Plan[], d: number): Plan[] {
  const n = ring.length, sens = Math.sign(ring.reduce((s, [u, v], i) => { const [U, V] = ring[(i + 1) % n]; return s + u * V - U * v; }, 0));
  const dehors = (i: number): Plan => { const [u, v] = ring[i], [U, V] = ring[(i + 1) % n], l = Math.hypot(U - u, V - v); return [sens * (V - v) / l, -sens * (U - u) / l]; };
  return ring.map(([u, v], i) => {
    const p = dehors((i + n - 1) % n), q = dehors(i), f = d / (1 + p[0] * q[0] + p[1] * q[1]);
    return [u + (p[0] + q[0]) * f, v + (p[1] + q[1]) * f];
  });
}

/** Le pied du talus devant chacun de ses côtés, en contour fermé : le mur, puis le pied. D'équerre au bout libre, à l'onglet entre deux côtés. */
export function piedsDuTalus({ saillieM, cotes }: Talus, ring: readonly Plan[]): Plan[][] {
  const n = ring.length, onglets = ecarter(ring, saillieM);
  return cotes.map((j) => {
    const k = (j + 1) % n, l = Math.hypot(ring[k][0] - ring[j][0], ring[k][1] - ring[j][1]), t: Plan = [(ring[k][0] - ring[j][0]) / l, (ring[k][1] - ring[j][1]) / l];
    const pied = (sommet: number, voisin: number): Plan => {
      if (cotes.includes(voisin)) return onglets[sommet];
      const [du, dv] = [onglets[sommet][0] - ring[sommet][0], onglets[sommet][1] - ring[sommet][1]], le = du * t[0] + dv * t[1];
      return [onglets[sommet][0] - le * t[0], onglets[sommet][1] - le * t[1]];
    };
    return [ring[j], ring[k], pied(k, k), pied(j, (j + n - 1) % n)];
  });
}

/** Le talus au pied d'une tour, sous son cordon. */
export function taluter(atelier: AtelierDeBati, maison: MaisonMarchande, { x, z, a }: { x: number; z: number; a: number }, ring: readonly Plan[]) {
  const talus = maison.talus!, { hauteurM: h, saillieM } = talus, pierre = couleur(maison.pierre);
  atelier.base(x, z, a);
  const face = (c: number, pts: PointDeBati[], u: number, v: number) => atelier.face('stone', c, pts, u / 3, v / 3);
  for (const [p, q, Q, P] of piedsDuTalus(talus, ring)) {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    face(patine(pierre, 1.06), [[P[0], 0, P[1]], [Q[0], 0, Q[1]], [q[0], h, q[1]], [p[0], h, p[1]]], l, Math.hypot(h, saillieM));
    face(patine(pierre, 0.85), [[p[0], 0, p[1]], [P[0], 0, P[1]], [p[0], h, p[1]]], saillieM, h);
    face(patine(pierre, 0.85), [[Q[0], 0, Q[1]], [q[0], 0, q[1]], [q[0], h, q[1]]], saillieM, h);
  }
  const cordon = ecarter(ring, 0.14);
  for (const j of talus.cotes) {
    const k = (j + 1) % ring.length, l = Math.hypot(ring[k][0] - ring[j][0], ring[k][1] - ring[j][1]), bas = h - 0.1, haut = h + 0.2;
    face(patine(pierre, 1.15), [[cordon[j][0], bas, cordon[j][1]], [cordon[k][0], bas, cordon[k][1]], [cordon[k][0], haut, cordon[k][1]], [cordon[j][0], haut, cordon[j][1]]], l, 0.3);
    face(patine(pierre, 1.15), [[cordon[j][0], haut, cordon[j][1]], [cordon[k][0], haut, cordon[k][1]], [ring[k][0], haut, ring[k][1]], [ring[j][0], haut, ring[j][1]]], l, 0.14);
  }
}

/** La part de la montée du toit que couvre son évasement. */
const partEvasee = (rise: number) => Math.min(0.6, EVASEMENT_M / rise);
/** Le pied de la flèche, que remplace le toit évasé d'un hourd ou d'une poivrière. */
export const piedDeFleche = ({ couronne, h, rise }: MaisonMarchande): { oter: PlanDeCoupe[] }[] =>
  couronne === 'hourd' || couronne === 'poivriere' ? [{ oter: [[0, 1, 0, h + rise * partEvasee(rise)]] }] : [];

/** Coiffe la tour `emprise` de `maison`, de contour `ring` au repère (`x`, `z`, `a`). */
export function couronner(atelier: AtelierDeBati, emprise: string, maison: MaisonMarchande, { x, z, a }: { x: number; z: number; a: number }, ring: readonly Plan[]) {
  const { h, rise } = maison, couronne = maison.couronne!, pierre = couleur(maison.pierre), hourd = couronne === 'hourd', debord = DEBORD_M[couronne];
  const bord = ecarter(ring, debord), n = ring.length;
  const sommets = (maison.toit?.pans ?? []).flatMap((p) => p.sommets).filter((s) => s.t === 1);
  const cime = (sommets.length ? sommets.map((s): Plan => [s.u, s.v]) : ring).reduce((c, [u, v], _, { length }): Plan => [c[0] + u / length, c[1] + v / length], [0, 0]);
  const part = partEvasee(rise), fleche = ring.map(([u, v]): Plan => [u + (cime[0] - u) * part, v + (cime[1] - v) * part]);
  const egout = ecarter(ring, debord + EGOUT_M);
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, longueur = Math.hypot(bord[k][0] - bord[j][0], bord[k][1] - bord[j][1]);
    /** Le pan du côté `j`, du contour `p` à la hauteur `y` au contour `q` à la hauteur `Y`. */
    const pan = (mat: string, c: number, p: readonly Plan[], y: number, q: readonly Plan[], Y: number, echelle = 3) => {
      const pts: PointDeBati[] = [[p[j][0], y, p[j][1]], [p[k][0], y, p[k][1]], [q[k][0], Y, q[k][1]], [q[j][0], Y, q[j][1]]];
      atelier.face(mat, c, pts, longueur / echelle, Math.hypot(Y - y, q[j][0] - p[j][0], q[j][1] - p[j][1]) / echelle);
    };
    atelier.rattacher(emprise, j, 'habillage');
    atelier.base(x, z, a);
    if (hourd) {
      pan('oak', patine(BOIS, 0.6), ring, h - 0.35, bord, h - 0.35);
      pan('roof', couleur(maison.couleurDuToit), egout, h + 1.05, fleche, h + rise * part);
    } else if (couronne === 'poivriere') {
      pan('stone', patine(pierre, 0.8), ring, h - 0.9, bord, h - 0.2);
      pan('roof', couleur(maison.couleurDuToit), egout, h + 1.05, fleche, h + rise * part);
    } else {
      const nu = ecarter(ring, debord - 0.35), pied = couronne === 'parapet' ? h - 0.75 : h - 0.5;
      pan('stone', patine(pierre, 0.7), ring, pied, bord, pied);
      pan('stone', pierre, bord, pied, bord, h + PARAPET_M);
      pan('stone', patine(pierre, 1.15), bord, h + PARAPET_M, nu, h + PARAPET_M);
      pan('stone', pierre, nu, h, nu, h + PARAPET_M);
      pan('stone', patine(pierre, 0.8), ring, h, nu, h);
    }
    const [cx, , cz] = atelier.pt((ring[j][0] + ring[k][0]) / 2, 0, (ring[j][1] + ring[k][1]) / 2);
    atelier.base(cx, cz, a + Math.atan2(ring[j][1] - ring[k][1], ring[j][0] - ring[k][0]));
    /** Répète le geste le long du côté, au pas `pas`. */
    const semer = (pas: number, poser: (u: number, l: number) => void) => {
      const m = Math.max(2, Math.round(longueur / pas)), l = longueur / m;
      for (let i = 0; i < m; i++) poser((i + 0.5) * l - longueur / 2, l);
    };
    /** Le mur du côté, de `y` à `Y`, percé au pas des tirs de fentes larges de `large`, de `bas` à `haut`. */
    const percer = (mat: string, c: number, [y, Y]: Plan, large: number, [bas, haut]: Plan, echelle: number) => semer(1.7, (u, l) => {
      const mur = (x0: number, x1: number, v: number, V: number) => atelier.panel(mat, c, (x0 + x1) / 2, v, debord, x1 - x0, V - v, (x1 - x0) / echelle, (V - v) / echelle, x0 / echelle, v / echelle);
      const [g, d] = [u - large / 2, u + large / 2];
      mur(u - l / 2, g, y, Y);
      mur(d, u + l / 2, y, Y);
      mur(g, d, y, bas);
      mur(g, d, haut, Y);
    });
    if (hourd) {
      percer('worn', BOIS, [h - 0.35, h + 1.35], 0.36, [h + 0.25, h + 0.97], 2.4);
      semer(1.7, (u) => {
        atelier.rod([u, h - 1.6, 0], [u, h - 0.4, debord - 0.12], 0.15, 0.15, patine(BOIS, 0.75), 'oak');
      });
      for (const y of [h - 0.35, h + 1.3]) atelier.box(0, y, debord + 0.03, longueur + 0.16, 0.18, 0.16, 'oak', patine(BOIS, 0.75));
    } else if (couronne === 'poivriere') {
      percer('stone', pierre, [h - 0.2, h + 1.35], 0.2, [h + 0.05, h + 0.95], 3);
      atelier.box(0, h - 0.2, debord + 0.03, longueur + 0.1, 0.2, 0.14, 'stone', patine(pierre, 1.15));
    } else if (couronne === 'parapet') {
      semer(1.7, (u, l) => atelier.box(u, h + 0.89, debord - 0.175, l * 0.74, 0.28, 0.35, 'stone', patine(pierre, 1.1)));
      atelier.box(0, h - 0.75, debord + 0.01, longueur + 0.06, 0.14, 0.1, 'stone', patine(pierre, 0.8));
    } else {
      semer(1.05, (u) => atelier.box(u, h - 0.9, debord / 2, 0.34, 0.8, debord, 'stone', patine(pierre, 0.85)));
      semer(1.45, (u, l) => atelier.box(u, h + 1.15, debord - 0.175, l * 0.58, 0.8, 0.35, 'stone', patine(pierre, 1.1)));
    }
  }
  atelier.base(x, z, a);
}
