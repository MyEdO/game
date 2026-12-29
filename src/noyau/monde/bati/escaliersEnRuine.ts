/** L'escalier, l'échelle et la rampe d'une maison délabrée, au repère de leur volée, qui monte vers +x : des planches de toutes les largeurs, des marches rompues qu'une autre rapièce, des limons éclissés, des perches et des cordes. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import { HAUTEUR_DE_GARDE_CORPS_M } from '../batiment/plan';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Delabrement } from './fenetresEnRuine';
import { poseDesPignons } from './pignonsEnRuine';

const PLANCHE = 0x8a7357, POUTRE = 0x54443a, PERCHE = 0x6f5b45, CORDE = 0xa08a66;
/** La part des marches rompues, et celle des lisses qu'une corde remplace. */
const ROMPUES = { legere: 0.08, forte: 0.24 }, CORDEES = { legere: 0.12, forte: 0.34 };
const PAS_DES_POTELETS_M = 1.05;
const { hypot, max, min, PI, round, sin } = Math;

export interface VoleeDeBois { longueur: number; marches: number; bas: number; haut: number; largeur: number }

export function escaliersEnRuine(a: AtelierDeBati, degre: Delabrement, graine: number) {
  const de = seedStream(hash32('escalier', graine)), { planche } = poseDesPignons(a), ecart = (m: number) => 2 * m * (de() - 0.5);
  const ton = (couleur: number) => patine(couleur, 0.5 + 0.55 * de());
  const perche = (p: PointDeBati, q: PointDeBati, cote: number, couleur = PERCHE) => a.rod(p, q, cote, cote * (0.8 + 0.3 * de()), ton(couleur), 'worn');
  /** Une corde de `p` à `q`, qui pend de `fleche`. */
  function corde(p: PointDeBati, q: PointDeBati, fleche: number) {
    const au = (t: number) => p.map((v, k) => v + (q[k] - v) * t - (k === 1 ? fleche * sin(PI * t) : 0)) as PointDeBati;
    for (let i = 0; i < 6; i++) a.rod(au(i / 6), au((i + 1) / 6), 0.028, 0.028, CORDE, 'worn');
  }
  const lien = ([x, y, z]: PointDeBati, cote: number) => { for (let k = 0; k < 3; k++) a.box(x, y - 0.03 + 0.03 * k, z, cote + 0.03, 0.024, cote + 0.03, 'worn', patine(CORDE, 0.7 + 0.3 * de())); };

  /** Une marche à plat, de `x0` à `x1` et de `z0` à `z1`, la cote `y` à son dessus. */
  const marche = (x0: number, x1: number, z0: number, z1: number, y: number, ep = 0.055 + 0.025 * de()) => {
    const biais = ecart(0.02), penche = ecart(0.012);
    planche([[x0 + biais, y, z1], [x1 + biais + ecart(0.012), y, z1], [x1 - biais, y + penche, z0], [x0 - biais + ecart(0.012), y + penche, z0]], [0, ep, 0], [0, 0, 1], ton(PLANCHE), round(1e4 * de()));
  };

  function marches({ longueur, marches: n, bas, haut, largeur }: VoleeDeBois) {
    const r = largeur / 2, giron = longueur / n, pas = (haut - bas) / n;
    let rompue = false;
    for (let i = 0; i < n; i++) {
      const x = i * giron, y = bas + (i + 1) * pas, z0 = -r - 0.02 - 0.08 * de(), z1 = r + 0.02 + 0.08 * de(), nez = 0.02 + 0.045 * de();
      rompue = !rompue && i > 0 && i < n - 1 && de() < ROMPUES[degre];
      if (!rompue) {
        const joint = de() < 0.35 ? giron * (0.4 + 0.2 * de()) : 0;
        if (joint) { marche(x - nez, x + joint - 0.012, z0, z1, y - 0.004); marche(x + joint, x + giron - 0.01, z0, z1 - 0.03 * de(), y); }
        else marche(x - nez, x + giron - 0.01 - 0.03 * de(), z0, z1, y);
      } else {
        // La marche s'est rompue : il en reste les bouts, une planche jetée dessus.
        const coupe = (de() - 0.5) * largeur * 0.4, jour = 0.1 + 0.12 * de();
        marche(x, x + giron - 0.02, z0, coupe - jour, y - 0.006);
        marche(x, x + giron - 0.02, coupe + jour, z1, y - 0.006);
        marche(x + 0.03, x + giron * 0.8, max(z0, coupe - jour - 0.17), min(z1, coupe + jour + 0.19), y + 0.026, 0.028);
      }
    }
  }

  /** Les limons d'une volée, chacun en deux bois éclissés. */
  function limons({ longueur: l, bas, haut, largeur, marches: n }: VoleeDeBois) {
    const pas = (haut - bas) / n, y = (x: number) => bas + 0.3 * pas + ((haut - bas - pas) * x) / l;
    for (const z of [-largeur / 2 + 0.03, largeur / 2 - 0.03]) {
      const joint = l * (0.35 + 0.3 * de()), h = 0.23 + 0.06 * de(), ep = 0.085 + 0.025 * de(), chute = 0.03 * de();
      a.rod([-0.02, y(0), z + ecart(0.02)], [joint + 0.12, y(joint + 0.12) - chute, z], h, ep, ton(POUTRE), 'worn');
      a.rod([joint - 0.12, y(joint - 0.12) - 0.4 * chute, z], [l, y(l), z + ecart(0.02)], h * (0.82 + 0.14 * de()), ep * 0.9, ton(POUTRE), 'worn');
      const dehors = z + (z > 0 ? 0.5 : -0.5) * (ep + 0.03);
      a.rod([joint - 0.34, y(joint - 0.34) + 0.03, dehors], [joint + 0.3, y(joint + 0.3) - 0.03, dehors], 0.13, 0.03, ton(PLANCHE), 'worn');
    }
  }

  /** L'échelle : des barreaux de toutes grosseurs, liés à la corde ou cloués, sur deux perches. */
  function echelle({ longueur: l, marches: n, bas, haut, largeur }: VoleeDeBois) {
    const giron = l / n, pas = (haut - bas) / n, r = largeur / 2 - 0.05;
    for (const s of [-1, 1]) perche([-giron / 2, bas, s * r], [l, haut + 0.18 + 0.2 * de(), s * (r - 0.02 * de())], 0.085 + 0.02 * de(), POUTRE);
    for (let i = 1; i <= n; i++) {
      const x = (i - 0.5) * giron, y = bas + i * pas - 0.03, penche = ecart(0.03), d = r + 0.04 + 0.06 * de();
      if (de() < 0.4) marche(x - 0.05, x + 0.06, -d, d, y + 0.02, 0.026);
      else perche([x, y - penche, -d], [x, y + penche, d], 0.042 + 0.014 * de());
      if (de() < 0.45) lien([x, y + (de() < 0.5 ? penche : -penche), (de() < 0.5 ? -1 : 1) * r], 0.09);
    }
  }

  /** La rampe de `p` à `q` au-dessus des cotes `y0` et `y1` : des potelets de travers, des perches et des planches de réemploi, une corde où la lisse manque. */
  function rampe(p: { x: number; y: number }, q: { x: number; y: number }, y0: number, y1: number) {
    const l = hypot(q.x - p.x, q.y - p.y), n = max(1, round(l / PAS_DES_POTELETS_M)), h = HAUTEUR_DE_GARDE_CORPS_M;
    if (l < 0.05) return;
    const u = [(q.x - p.x) / l, (q.y - p.y) / l], tetes = Array.from({ length: n + 1 }, (_, i): PointDeBati => {
      const t = i / n, x = p.x + (q.x - p.x) * t, z = p.y + (q.y - p.y) * t, pied = y0 + (y1 - y0) * t, bout = i === 0 || i === n, haut = pied + h + (bout ? 0.1 + 0.12 * de() : 0.05 * de()), cote = bout ? 0.115 + 0.035 * de() : 0.06 + 0.03 * de();
      const tete: PointDeBati = [x + ecart(0.045) * u[0], haut, z + ecart(0.045) * u[1]];
      perche([x, pied - 0.12, z], tete, cote, POUTRE);
      if (bout && de() < 0.4) lien([x, pied + h * (0.6 + 0.25 * de()), z], cote);
      return [tete[0], pied + h, tete[2]];
    });
    for (let i = 0; i < n; i++) {
      const [g, d] = [tetes[i], tetes[i + 1]], entre = (t: number, s: number): PointDeBati => [g[0] + (d[0] - g[0]) * t, g[1] + (d[1] - g[1]) * t - s, g[2] + (d[2] - g[2]) * t], sort = de(), long = hypot(d[0] - g[0], d[1] - g[1], d[2] - g[2]);
      const lisse = (s: number, S: number, w: number, ep: number) => a.rod(entre(-0.08, s), entre(1.08, S), w, ep, ton(PLANCHE), 'worn');
      if (sort < CORDEES[degre]) {
        corde(entre(0, 0.07), entre(1, 0.07), 0.09 * long);
        corde(entre(0, 0.42), entre(1, 0.46), 0.07 * long);
        lien(entre(0, 0.07), 0.07);
      } else {
        perche(entre(-0.05, 0.02 + 0.03 * de()), entre(1.05, 0.02 + 0.03 * de()), 0.07 + 0.025 * de());
        const milieu = 0.42 + ecart(0.12);
        if (de() < 0.75) lisse(milieu, milieu + ecart(0.16), 0.08 + 0.06 * de(), 0.024);
        // Une planche de travers ferme l'entre-deux.
        if (de() < 0.35) a.rod(entre(0.06, 0.12), entre(0.92, h - 0.1), 0.09, 0.024, ton(PLANCHE), 'worn');
      }
    }
  }

  /** Le palier de planches disjointes d'une volée tournante, sur ses traverses. */
  function palier(l: number, y: number, largeur: number) {
    const r = largeur / 2;
    for (let x = 0; x < l - 0.04;) { const X = min(l, x + 0.14 + 0.12 * de()); marche(x, X - 0.012, -r + 0.03 * de(), r - 0.03 * de(), y - 0.006 * de()); x = X; }
    for (const z of [-r + 0.08, r - 0.08]) a.rod([0.01, y - 0.13, z], [l - 0.01, y - 0.13, z], 0.15, 0.09, ton(POUTRE), 'worn');
  }
  return { marches, limons, echelle, rampe, palier };
}
