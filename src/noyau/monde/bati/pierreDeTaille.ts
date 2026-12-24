/** LA PIERRE DE TAILLE des monuments du Reikland, au repère d'un côté, la rue en +z : contreforts, colonnes, arcatures, frontons et
 *  comète de Sigmar (temple de Wallen, Bâtiments du Reikland 09 l.13-15). MyEdO/game#7264 */
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';

const { PI, sin, cos, max, round } = Math, DEUX = [-1, 1] as const;
const OR = 0xc89849, OR_CLAIR = 0xe6c06e, OR_SOMBRE = 0x7a5122;
/** Où se pose un ouvrage : son centre, son nu, sa largeur et sa hauteur. */
export interface PlaceAuMur { x: number; y: number; z: number; w: number; h: number }
/** Un ouvrage et la teinte de sa pierre. */
export interface OuvrageDePierre extends PlaceAuMur { pierre: number }
type Coin = readonly [number, number];

export function tailleDePierre({ box, cyl, face, rod, sculpture }: AtelierDeBati) {
  /** Le relief de `contour` (dans le sens direct), du nu `p` au nu `q`. */
  function relief(contour: readonly Coin[], p: number, q: number, mat: string, teinte: number, flanc = teinte) {
    face(mat, teinte, contour.map(([u, v]): PointDeBati => [u, v, q]), 1, 1, 0, 0, contour.map(([u, v]) => [u / 3, v / 3]));
    contour.forEach(([u, v], i) => {
      const [U, V] = contour[(i + 1) % contour.length];
      face(mat, flanc, [[u, v, p], [U, V, p], [U, V, q], [u, v, q]], Math.hypot(U - u, V - v) / 3, (q - p) / 3);
    });
  }
  /** Un pinacle de `h` posé en `y` : son dé, sa flèche et sa boule. */
  function pinacle(x: number, y: number, z: number, w: number, h: number, pierre: number) {
    box(x, y + h * 0.12, z, w, h * 0.24, w, 'ashlar', pierre);
    cyl(x, y + h * 0.24, z, w * 0.62, h * 0.06, 'ashlar', patine(pierre, 0.85), w * 0.62, 8);
    cyl(x, y + h * 0.3, z, w * 0.46, h * 0.55, 'ashlar', pierre, w * 0.08, 8);
    cyl(x, y + h * 0.85, z, w * 0.08, h * 0.08, 'ashlar', pierre, w * 0.2, 8);
    cyl(x, y + h * 0.93, z, w * 0.2, h * 0.07, 'ashlar', pierre, w * 0.04, 8);
  }

  /** La comète à deux queues, l'étoile en bas, sur un nu `z`. */
  function comete({ x, y, z, w, h }: PlaceAuMur) {
    const r = 0.2 * h, [cx, cy] = [x, y - h / 2 + r];
    sculpture(() => {
      for (const s of DEUX) {
        const N = 7, axe = (t: number): Coin => [cx + s * (0.05 * w + 0.4 * w * t ** 1.5), cy + r * 0.4 + (h - 1.5 * r) * t], demi = (t: number) => 0.09 * w * (1 - t) ** 0.7;
        for (let i = 0; i < N; i++) {
          const [a, b] = [axe(i / N), axe((i + 1) / N)], [m, n] = [demi(i / N), demi((i + 1) / N)];
          face('flat', OR_CLAIR, [[a[0], a[1], z + 0.09], [a[0] + m, a[1], z + 0.02], [b[0] + n, b[1], z + 0.02], [b[0], b[1], z + 0.09]]);
          face('flat', OR, [[a[0] - m, a[1], z + 0.02], [a[0], a[1], z + 0.09], [b[0], b[1], z + 0.09], [b[0] - n, b[1], z + 0.02]]);
        }
      }
      for (let i = 0; i < 16; i++) {
        const p = (k: number): PointDeBati => [cx + r * (k % 2 ? 0.45 : 1) * sin((k * PI) / 8), cy + r * (k % 2 ? 0.45 : 1) * cos((k * PI) / 8), z + 0.03];
        face('flat', i % 2 ? OR_CLAIR : OR, [[cx, cy, z + 0.16], p(i + 1), p(i)]);
        face('flat', OR_SOMBRE, [p(i), p(i + 1), [p(i + 1)[0], p(i + 1)[1], z], [p(i)[0], p(i)[1], z]]);
      }
    });
  }

  return {
    comete,
    /** Un contrefort à deux ressauts, sous son pignon. */
    contrefort({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const bas = y - h / 2, d = 1.1 * w, e = 0.6 * d, sombre = patine(pierre, 0.8), ressaut = bas + 0.58 * h, tete = bas + h - 0.75 * w;
      box(x, bas + 0.25, z + d / 2 + 0.045, w + 0.18, 0.5, d + 0.09, 'fieldstone', sombre);
      box(x, (bas + ressaut) / 2, z + d / 2, w, ressaut - bas, d, 'ashlar', pierre);
      const monte = 0.9 * (d - e);
      face('ashlar', sombre, [[x - w / 2, ressaut, z + d], [x + w / 2, ressaut, z + d], [x + w / 2, ressaut + monte, z + e], [x - w / 2, ressaut + monte, z + e]], w / 3, monte / 3);
      for (const s of DEUX) {
        const joue: PointDeBati[] = [[x + (s * w) / 2, ressaut, z + d], [x + (s * w) / 2, ressaut, z + e], [x + (s * w) / 2, ressaut + monte, z + e]];
        face('ashlar', pierre, s > 0 ? joue : joue.reverse());
      }
      box(x, (ressaut + tete) / 2, z + e / 2, w, tete - ressaut, e, 'ashlar', pierre);
      relief([[x - w / 2 - 0.05, tete], [x + w / 2 + 0.05, tete], [x, tete + 0.75 * w]], z, z + e + 0.07, 'ashlar', pierre, sombre);
    },
    /** Une colonne ronde devant le nu, de son dé à son tailloir. */
    colonne({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const bas = y - h / 2, r = 0.36 * w, c = z + w / 2 + 0.08, tore = patine(pierre, 0.9), N = 16;
      box(x, bas + 0.2, c, w, 0.4, w, 'ashlar', tore);
      cyl(x, bas + 0.4, c, r * 1.3, 0.14, 'ashlar', pierre, r * 1.3, N);
      cyl(x, bas + 0.54, c, r * 1.3, 0.12, 'ashlar', tore, r, N);
      const col = bas + h - 0.26 - 0.5 * w;
      cyl(x, bas + 0.66, c, r, col - bas - 0.66, 'ashlar', pierre, r * 0.86, N);
      cyl(x, col, c, r * 0.98, 0.08, 'ashlar', tore, r * 0.98, N);
      cyl(x, col + 0.08, c, r * 0.86, 0.5 * w - 0.08, 'ashlar', pierre, 0.52 * w, N);
      box(x, bas + h - 0.13, c, w * 1.08, 0.26, w * 1.08, 'ashlar', tore);
    },
    /** Une frise d'arcs sur corbeaux, sous son bandeau. */
    arcature({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const haut = y + h / 2, bande = 0.3 * h, n = max(1, round(w / (0.95 * h))), pas = w / n, r = 0.36 * pas, nu = z + 0.2, naissance = haut - bande - 0.08 * h - r, sombre = patine(pierre, 0.62), K = 6;
      box(x, haut - bande / 2, z + 0.15, w, bande, 0.3, 'ashlar', pierre);
      box(x, haut - bande * 0.9, z + 0.18, w, bande * 0.2, 0.36, 'ashlar', patine(pierre, 0.85));
      const dessus = haut - bande;
      for (let i = 0; i < n; i++) {
        const c = x - w / 2 + (i + 0.5) * pas, arc = (k: number): Coin => [c - r * cos((k * PI) / K), naissance + r * sin((k * PI) / K)];
        for (const s of DEUX) {
          const [g, d] = s < 0 ? [c - pas / 2, c - r] : [c + r, c + pas / 2];
          face('ashlar', pierre, [[g, naissance, nu], [d, naissance, nu], [d, dessus, nu], [g, dessus, nu]], (d - g) / 3, (dessus - naissance) / 3);
          face('ashlar', sombre, [[g, naissance, z], [d, naissance, z], [d, naissance, nu], [g, naissance, nu]]);
        }
        for (let k = 0; k < K; k++) {
          const [a, b] = [arc(k), arc(k + 1)];
          face('ashlar', pierre, [[a[0], a[1], nu], [b[0], b[1], nu], [b[0], dessus, nu], [a[0], dessus, nu]], (b[0] - a[0]) / 3, 0.1);
          face('ashlar', sombre, [[a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], nu], [a[0], a[1], nu]], 0.1, 0.07);
        }
      }
      for (let i = 0; i <= n; i++) {
        const c = Math.min(x + w / 2 - 0.1 * pas, max(x - w / 2 + 0.1 * pas, x - w / 2 + i * pas)), bas = haut - h;
        box(c, (naissance + bas) / 2 + 0.04, z + 0.08, 0.2 * pas, naissance - bas - 0.08, 0.16, 'ashlar', patine(pierre, 0.85));
      }
    },
    /** Un fronton sculpté : ses corniches, son tympan à la comète et ses pinacles. */
    fronton({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const bas = y - h / 2, sombre = patine(pierre, 0.82), e = 0.09 * h + 0.06, saillie = 0.86, nu = z + 0.52;
      const p = Math.min(0.9, 0.3 * h), pied = bas + e, faite = bas + h - p;
      relief([[x - w / 2, pied], [x + w / 2, pied], [x, faite]], z, nu, 'ashlar', patine(pierre, 0.92));
      box(x, bas + e / 2, z + saillie / 2, w + 0.3, e, saillie, 'ashlar', sombre);
      for (const s of DEUX) {
        rod([x + s * (w / 2 + 0.12), pied + e / 3, z + saillie / 2], [x, faite + e / 3, z + saillie / 2], e, saillie, pierre, 'ashlar');
        pinacle(x + s * (w / 2 - 0.1), pied + e * 0.6, z + saillie / 2, 0.34 * p, p, pierre);
      }
      pinacle(x, faite + e * 0.7, z + saillie / 2, 0.34 * p, p, pierre);
      const c = (faite - pied) * 0.6;
      comete({ x, y: pied + 0.1 * c + c / 2, z: nu, w: c * 0.8, h: c });
    },
  };
}
