/** LA TÊTE D'UNE TOUR : chemin de ronde crénelé sur mâchicoulis, ou hourd de bois sous un toit évasé, en encorbellement du mur.
 *  Guide VF, vue générale d'Ubersreik. MyEdO/game#7264 */
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { MaisonMarchande } from './comble';
import { couleur, type Plan } from './lot';

/** L'encorbellement (m) d'un parapet de pierre et d'un hourd, et le débord du toit du hourd. */
const PARAPET_M = 0.55, HOURD_M = 0.8, EGOUT_M = 0.4;
/** Ce que le toit d'un hourd couvre (m) de la flèche, depuis le haut du mur. */
const EVASEMENT_M = 2.6;
const BOIS = 0x5b4634, JOUR = 0x17130f;

/** Le contour convexe `ring`, écarté de `d`. */
function ecarter(ring: readonly Plan[], d: number): Plan[] {
  const n = ring.length, sens = Math.sign(ring.reduce((s, [u, v], i) => { const [U, V] = ring[(i + 1) % n]; return s + u * V - U * v; }, 0));
  const dehors = (i: number): Plan => { const [u, v] = ring[i], [U, V] = ring[(i + 1) % n], l = Math.hypot(U - u, V - v); return [sens * (V - v) / l, -sens * (U - u) / l]; };
  return ring.map(([u, v], i) => {
    const p = dehors((i + n - 1) % n), q = dehors(i), f = d / (1 + p[0] * q[0] + p[1] * q[1]);
    return [u + (p[0] + q[0]) * f, v + (p[1] + q[1]) * f];
  });
}

/** Coiffe la tour de `maison`, de contour `ring` au repère (`x`, `z`, `a`). */
export function couronner(atelier: AtelierDeBati, maison: MaisonMarchande, { x, z, a }: { x: number; z: number; a: number }, ring: readonly Plan[]) {
  const { h, rise, couronne } = maison, pierre = couleur(maison.pierre), hourd = couronne === 'hourd', debord = hourd ? HOURD_M : PARAPET_M;
  const bord = ecarter(ring, debord), n = ring.length;
  const sommets = (maison.toit?.pans ?? []).flatMap((p) => p.sommets).filter((s) => s.t === 1);
  const cime = (sommets.length ? sommets.map((s): Plan => [s.u, s.v]) : ring).reduce((c, [u, v], _, { length }): Plan => [c[0] + u / length, c[1] + v / length], [0, 0]);
  const part = Math.min(0.6, EVASEMENT_M / rise), fleche = ring.map(([u, v]): Plan => [u + (cime[0] - u) * part, v + (cime[1] - v) * part]);
  const egout = ecarter(ring, debord + EGOUT_M);
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, longueur = Math.hypot(bord[k][0] - bord[j][0], bord[k][1] - bord[j][1]);
    /** Le pan du côté `j`, du contour `p` à la hauteur `y` au contour `q` à la hauteur `Y`. */
    const pan = (mat: string, c: number, p: readonly Plan[], y: number, q: readonly Plan[], Y: number, echelle = 3) => {
      const pts: PointDeBati[] = [[p[j][0], y, p[j][1]], [p[k][0], y, p[k][1]], [q[k][0], Y, q[k][1]], [q[j][0], Y, q[j][1]]];
      atelier.face(mat, c, pts, longueur / echelle, Math.hypot(Y - y, q[j][0] - p[j][0], q[j][1] - p[j][1]) / echelle);
    };
    atelier.base(x, z, a);
    if (hourd) {
      pan('oak', patine(BOIS, 0.6), ring, h - 0.35, bord, h - 0.35);
      pan('worn', BOIS, bord, h - 0.35, bord, h + 1.35, 2.4);
      pan('roof', couleur(maison.couleurDuToit), egout, h + 1.05, fleche, h + rise * part);
    } else {
      const nu = ecarter(ring, debord - 0.35);
      pan('stone', patine(pierre, 0.7), ring, h - 0.5, bord, h - 0.5);
      pan('stone', pierre, bord, h - 0.5, bord, h + 0.75);
      pan('stone', patine(pierre, 1.15), bord, h + 0.75, nu, h + 0.75);
      pan('stone', pierre, nu, h, nu, h + 0.75);
      pan('stone', patine(pierre, 0.8), ring, h, nu, h);
    }
    const [cx, , cz] = atelier.pt((ring[j][0] + ring[k][0]) / 2, 0, (ring[j][1] + ring[k][1]) / 2);
    atelier.base(cx, cz, a + Math.atan2(ring[j][1] - ring[k][1], ring[j][0] - ring[k][0]));
    /** Répète le geste le long du côté, au pas `pas`. */
    const semer = (pas: number, poser: (u: number, l: number) => void) => {
      const m = Math.max(2, Math.round(longueur / pas)), l = longueur / m;
      for (let i = 0; i < m; i++) poser((i + 0.5) * l - longueur / 2, l);
    };
    if (hourd) {
      semer(1.7, (u) => {
        atelier.rod([u, h - 1.6, 0], [u, h - 0.4, debord - 0.12], 0.15, 0.15, patine(BOIS, 0.75), 'oak');
        atelier.panel('flat', JOUR, u, h + 0.25, debord + 0.02, 0.36, 0.72);
      });
      for (const y of [h - 0.35, h + 1.3]) atelier.box(0, y, debord + 0.03, longueur + 0.16, 0.18, 0.16, 'oak', patine(BOIS, 0.75));
    } else {
      semer(1.05, (u) => atelier.box(u, h - 0.9, debord / 2, 0.34, 0.8, debord, 'stone', patine(pierre, 0.85)));
      semer(1.45, (u, l) => atelier.box(u, h + 1.15, debord - 0.175, l * 0.58, 0.8, 0.35, 'stone', patine(pierre, 1.1)));
    }
  }
  atelier.base(x, z, a);
}
