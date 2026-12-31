/** LA PIERRE DE TAILLE des grands bâtiments du Reikland, au repère d'un côté, la rue en +z : chaînes d'angle, soubassements, contreforts, colonnes, arcatures, grandes arcades,
 *  frontons, échauguettes et comète de Sigmar (temple de Wallen, Bâtiments du Reikland 09 l.13-15). MyEdO/game#7264 */
import { corpsDEchauguette } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { FENTE, patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { hash32, seedStream } from '../../../lib/hash';
import { poserUnPan } from './guerite';
import { poserUnePierre } from './moellons';
import { maconnerieNaine } from './pierreNaine';

const { PI, sin, cos, max, min, round } = Math, DEUX = [-1, 1] as const;
const OR = 0xc89849, OR_CLAIR = 0xe6c06e, OR_SOMBRE = 0x7a5122;
/** Où se pose un ouvrage : son centre, son nu, sa largeur et sa hauteur. */
export interface PlaceAuMur { x: number; y: number; z: number; w: number; h: number }
/** Un ouvrage, la teinte de sa pierre, celle du toit de la maison et celle de son enduit. */
export interface OuvrageDePierre extends PlaceAuMur { pierre: number; toit: number; enduit: number }
/** Les champs des écus, sous leur pièce d'or. */
const CHAMPS_D_ECU = [0x2f4a72, 0x7a2a26, 0x35543c, 0x2b2a2e, 0x5a3560] as const;
type Coin = readonly [number, number];
/** Une assise de pierre de taille : sa hauteur, la moitié de son joint, sa saillie sur le mur, son arête rabattue (m) ; la part de la largeur que
 *  gardent les pierres courtes d'une chaîne, et la longueur d'une pierre de soubassement (m). */
const ASSISE = { hauteurM: 0.34, joint: 0.009, saillieM: 0.055, chanfreinM: 0.018, courte: 0.6, pierreM: 0.78 } as const;

export function tailleDePierre(atelier: AtelierDeBati) {
  const { box, cyl, face, rod, sculpture } = atelier;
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
          face('iron', OR_CLAIR, [[a[0], a[1], z + 0.09], [a[0] + m, a[1], z + 0.02], [b[0] + n, b[1], z + 0.02], [b[0], b[1], z + 0.09]]);
          face('iron', OR, [[a[0] - m, a[1], z + 0.02], [a[0], a[1], z + 0.09], [b[0], b[1], z + 0.09], [b[0] - n, b[1], z + 0.02]]);
        }
      }
      for (let i = 0; i < 16; i++) {
        const p = (k: number): PointDeBati => [cx + r * (k % 2 ? 0.45 : 1) * sin((k * PI) / 8), cy + r * (k % 2 ? 0.45 : 1) * cos((k * PI) / 8), z + 0.03];
        face('iron', i % 2 ? OR_CLAIR : OR, [[cx, cy, z + 0.16], p(i + 1), p(i)]);
        face('iron', OR_SOMBRE, [p(i), p(i + 1), [p(i + 1)[0], p(i + 1)[1], z], [p(i)[0], p(i)[1], z]]);
      }
    });
  }

  /** Un médaillon rond : son cercle de pierre à claveaux, son champ de bronze verdi à rinceaux, une hache et un marteau croisés dessus. */
  function medaillon({ x, y, z, w, h, pierre }: OuvrageDePierre) {
    const R = Math.min(w, h) / 2, N = 28, champ = 0.8 * R, bronze = 0x3f5a4c, au = (r: number, i: number, s: number, n = N): PointDeBati => [x + r * sin((2 * i * PI) / n), y + r * cos((2 * i * PI) / n), z + s];
    const bande = (r: number, s: number, q: number, t: number, i: number, mat: string, teinte: number, n = N) => face(mat, teinte, [au(r, i + 1, s, n), au(r, i, s, n), au(q, i, t, n), au(q, i + 1, t, n)], 0.2, 0.2);
    sculpture(() => {
      for (let i = 0; i < N; i++) {
        const ton = patine(pierre, 0.88 + 0.2 * (((i * 5) % 7) / 7));
        bande(R, 0, R, 0.09, i, 'ashlar', patine(ton, 0.8));
        bande(R, 0.09, 0.96 * R, 0.13, i, 'ashlar', ton);
        bande(0.96 * R, 0.13, 0.86 * R, 0.13, i, 'ashlar', ton);
        bande(0.86 * R, 0.13, champ, 0.05, i, 'ashlar', patine(ton, 0.7));
        face('iron', bronze, [au(0, 0, 0.05), au(champ, i + 1, 0.05), au(champ, i, 0.05)], 0.2, 0.2);
        for (const [r, q] of [[0.96, 0.99], [0.83, 0.86]] as const) bande(q * champ, 0.05, r * champ, 0.066, i, 'iron', patine(OR_SOMBRE, 0.9));
        const [a, b, c] = [au(0.865 * champ, i, 0.058), au(0.95 * champ, i + 0.5, 0.058), au(0.865 * champ, i + 1, 0.058)];
        rod(a, b, 0.018 * R, 0.014, patine(bronze, 1.7), 'iron');
        rod(b, c, 0.018 * R, 0.014, patine(bronze, 1.7), 'iron');
      }
      for (let k = 0; k < 8; k++) {
        const t = (k * PI) / 4, centre: Coin = [x + 0.6 * champ * sin(t + 0.39), y + 0.6 * champ * cos(t + 0.39)];
        for (let i = 0; i < 7; i++) {
          const p = (j: number): PointDeBati => { const u = t + j * 0.75, r = (0.17 - 0.018 * j) * champ; return [centre[0] + r * sin(u), centre[1] + r * cos(u), z + 0.056]; };
          rod(p(i), p(i + 1), 0.024 * R, 0.016, patine(bronze, 1.6), 'iron');
        }
      }
      for (const s of DEUX) {
        const [c, d] = [Math.SQRT1_2, s * Math.SQRT1_2], pose = ([u, v]: Coin): Coin => [x + champ * (u * c + v * d), y + champ * (v * c - u * d)];
        const plaque = (contour: readonly Coin[], p: number, q: number, teinte: number) => relief(contour.map(pose), z + p, z + q, 'iron', teinte, patine(teinte, 0.6));
        const creux = s > 0 ? 0.075 : 0.1;
        plaque([[-0.045, -0.78], [0.045, -0.78], [0.045, 0.66], [-0.045, 0.66]], 0.05, creux + 0.02, OR_SOMBRE);
        for (const v of [-0.72, -0.36, -0.28]) plaque([[-0.065, v - 0.025], [0.065, v - 0.025], [0.065, v + 0.025], [-0.065, v + 0.025]], 0.05, creux + 0.035, OR_CLAIR);
        if (s > 0) {
          plaque([[-0.3, 0.3], [0.3, 0.3], [0.3, 0.62], [-0.3, 0.62]], 0.05, creux + 0.07, OR);
          for (const u of [-0.27, 0.27]) plaque([[u - 0.05, 0.27], [u + 0.05, 0.27], [u + 0.05, 0.65], [u - 0.05, 0.65]], 0.05, creux + 0.09, OR_CLAIR);
        } else for (const g of DEUX) {
          const lame: Coin[] = [[0.03, 0.36], [0.13, 0.34], [0.28, 0.16], [0.36, 0.3], [0.385, 0.46], [0.36, 0.62], [0.28, 0.76], [0.13, 0.58], [0.03, 0.56]];
          const deCote = lame.map(([u, v]): Coin => [g * u, v]);
          plaque(g > 0 ? deCote : deCote.reverse(), 0.05, creux + 0.05, OR);
        }
      }
    });
  }

  /** Une pierre de taille de `g` à `d` et de `bas` à `haut`, en saillie sur le nu `z`. */
  function pierreDeTaille(g: number, d: number, bas: number, haut: number, z: number, teinte: number, de: () => number) {
    const { joint, saillieM, chanfreinM: c } = ASSISE, coins = (r: number, q: number): PointDeBati[] => [[g + r, bas + r, q], [d - r, bas + r, q], [d - r, haut - r, q], [g + r, haut - r, q]];
    poserUnePierre(atelier, coins(joint, z), coins(joint + c, z + saillieM), patine(teinte, 0.86 + 0.24 * de()), [de(), de()]);
  }

  /** Un contrefort à deux ressauts, sous son pignon. */
  function contrefort({ x, y, z, w, h, pierre }: OuvrageDePierre) {
    const bas = y - h / 2, d = 1.1 * w, e = 0.6 * d, sombre = patine(pierre, 0.8), ressaut = bas + 0.58 * h, tete = bas + h - 0.75 * w;
    box(x, bas + 0.25, z + d / 2 + 0.045, w + 0.18, 0.5, d + 0.09, 'ashlar', patine(pierre, 0.92));
    box(x, (bas + ressaut) / 2, z + d / 2, w, ressaut - bas, d, 'ashlar', pierre);
    const monte = 0.9 * (d - e);
    face('ashlar', sombre, [[x - w / 2, ressaut, z + d], [x + w / 2, ressaut, z + d], [x + w / 2, ressaut + monte, z + e], [x - w / 2, ressaut + monte, z + e]], w / 3, monte / 3);
    for (const s of DEUX) {
      const joue: PointDeBati[] = [[x + (s * w) / 2, ressaut, z + d], [x + (s * w) / 2, ressaut, z + e], [x + (s * w) / 2, ressaut + monte, z + e]];
      face('ashlar', pierre, s > 0 ? joue : joue.reverse());
    }
    box(x, (ressaut + tete) / 2, z + e / 2, w, tete - ressaut, e, 'ashlar', pierre);
    relief([[x - w / 2 - 0.05, tete], [x + w / 2 + 0.05, tete], [x, tete + 0.75 * w]], z, z + e + 0.07, 'ashlar', pierre, sombre);
  }

  return {
    comete, medaillon,
    contrefort,
    /** Une chaîne d'angle : ses pierres longues et courtes, en besace d'un côté à l'autre du coin où elle touche. */
    chaine({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const s = x < 0 ? -1 : 1, coin = x + s * (w / 2 + (s > 0 ? ASSISE.saillieM : 0)), bas = y - h / 2, n = max(1, round(h / ASSISE.hauteurM)), de = seedStream(hash32('chaine', round(100 * h), round(100 * w)));
      sculpture(() => {
        for (let i = 0; i < n; i++) {
          const fin = x + (s * w) / 2 - s * w * (i % 2 === (s > 0 ? 0 : 1) ? 1 : ASSISE.courte);
          pierreDeTaille(min(coin, fin), max(coin, fin), bas + (i * h) / n, bas + ((i + 1) * h) / n, z, pierre, de);
        }
      });
    },
    /** Un soubassement : ses assises à joints rompus, sous un glacis. */
    soubassement({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const g = x - w / 2, d = x + w / 2, bas = y - h / 2, glacis = min(0.09, h / 4), haut = bas + h - glacis, n = max(1, round((haut - bas) / ASSISE.hauteurM)), e = z + ASSISE.saillieM + 0.03, de = seedStream(hash32('soubassement', round(100 * w), round(100 * x)));
      sculpture(() => {
        for (let i = 0; i < n; i++) {
          const nombre = max(1, round(w / ASSISE.pierreM)), joints = Array.from({ length: nombre }, (_, k) => g + (w * (k + (i % 2 ? 0.5 : 0) + (k || i % 2 ? 0.2 * (de() - 0.5) : 0))) / nombre), bords = [...(i % 2 ? [g] : []), ...joints, d];
          for (let k = 1; k < bords.length; k++) pierreDeTaille(bords[k - 1], bords[k], bas + ((haut - bas) * i) / n, bas + ((haut - bas) * (i + 1)) / n, z, pierre, de);
        }
        face('ashlar', patine(pierre, 0.94), [[g, haut, e], [d, haut, e], [d, haut + 0.03, e], [g, haut + 0.03, e]], w / 3, 0.02);
        face('ashlar', patine(pierre, 1.06), [[g, haut + 0.03, e], [d, haut + 0.03, e], [d, haut + glacis, z], [g, haut + glacis, z]], w / 3, 0.04);
        for (const [u, sens] of [[g, 1], [d, -1]] as const) {
          const joue: PointDeBati[] = [[u, haut, z], [u, haut, e], [u, haut + 0.03, e], [u, haut + glacis, z]];
          face('ashlar', patine(pierre, 0.85), sens > 0 ? joue : joue.reverse());
        }
      });
    },
    /** Un contrefort que son pinacle monte au-dessus de l'égout. */
    pinacle(o: OuvrageDePierre) {
      const { x, y, z, w, h, pierre } = o, corps = 0.66 * h, bas = y - h / 2;
      contrefort({ ...o, y: bas + corps / 2, h: corps });
      pinacle(x, bas + corps - 0.6 * w, z + 0.4 * w, 0.62 * w, h - corps + 0.6 * w, pierre);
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
    /** Une grande arcade en ogive devant le mur, haute de plusieurs étages : ses deux piles, son arc et sa corniche ; le mur se voit dessous. */
    arcade({ x, y, z, w, h, pierre }: OuvrageDePierre) {
      const bas = y - h / 2, p = Math.min(1.4, 0.2 * w), pile = Math.min(1.5, 0.22 * w), r = w / 2 - pile, corniche = Math.min(0.45, 0.05 * h), haut = bas + h - corniche;
      const naissance = max(bas + 0.35 * h, haut - 1.35 * r - 0.6), f = haut - 0.6 - naissance, moulure = 0.16 * r, sombre = patine(pierre, 0.7), claire = patine(pierre, 1.15), K = 7;
      for (const s of DEUX) {
        const c = x + s * (w / 2 - pile / 2), arc = (t: number, m: number, d: number): PointDeBati => [x + s * (r + m) * (1 - t ** 1.84), naissance + (f + m) * t, d], ecoincon = (t: number): PointDeBati => [arc(t, moulure, 0)[0], haut, z + p];
        const face2 = (mat: string, teinte: number, pts: PointDeBati[], u: number, v: number) => face(mat, teinte, s > 0 ? pts : [...pts].reverse(), u, v);
        box(c, (bas + haut) / 2, z + p / 2, pile, haut - bas, p, 'ashlar', pierre);
        box(c, bas + 0.42 * h, z + p + 0.06, 0.44 * pile, 0.84 * h, 0.24, 'ashlar', claire);
        for (const [v, e] of [[bas + 0.5, 1], [bas + 0.2 * h, 0.35], [naissance, 0.4]]) box(c, v, z + p / 2 + 0.07, pile + 0.12, e, p + 0.18, 'ashlar', claire);
        for (let k = 0; k < K; k++) {
          const [t, u] = [k / K, (k + 1) / K];
          face2('ashlar', sombre, [arc(t, 0, z), arc(u, 0, z), arc(u, 0, z + p), arc(t, 0, z + p)], 0.4, p / 3);
          face2('ashlar', pierre, [arc(t, moulure, z + p), arc(u, moulure, z + p), ecoincon(u), ecoincon(t)].reverse(), 0.3, 0.8);
          face2('ashlar', claire, [arc(t, 0, z + p + 0.1), arc(u, 0, z + p + 0.1), arc(u, moulure, z + p + 0.1), arc(t, moulure, z + p + 0.1)].reverse(), 0.5, 0.2);
          face2('ashlar', sombre, [arc(t, 0, z + p), arc(u, 0, z + p), arc(u, 0, z + p + 0.1), arc(t, 0, z + p + 0.1)], 0.4, 0.05);
        }
      }
      box(x, haut + corniche / 2, z + p / 2 + 0.1, w, corniche, p + 0.2, 'ashlar', claire);
    },
    /** Une meurtrière, que `ouvrirLeBati` perce. */
    meurtriere({ x, y, z, w, h }: OuvrageDePierre) {
      face(FENTE, 0, [[x - w / 2, y - h / 2, z + 0.02], [x + w / 2, y - h / 2, z + 0.02], [x + w / 2, y + h / 2, z + 0.02], [x - w / 2, y + h / 2, z + 0.02]]);
    },
    /** Une échauguette : son cul-de-lampe, sa ronde percée de meurtrières, ses corbeaux et sa flèche. */
    echauguette({ x, y, z, w, h, pierre, toit }: OuvrageDePierre) {
      const { bas, pied, tete, rayon: r, dedans, ...corps } = corpsDEchauguette({ y, w, h }), axe = z + corps.axe, claire = patine(pierre, 1.15), N = 8;
      const coin = (i: number, rayon: number, v: number): PointDeBati => [x + rayon * sin(((2 * i + 1) * PI) / N), v, max(z, axe + rayon * cos(((2 * i + 1) * PI) / N))];
      const auSol = (i: number, rayon: number): Coin => [coin(i, rayon, 0)[0], coin(i, rayon, 0)[2]];
      /** Un tronçon à pans, du rayon `a` en `v` au rayon `b` en `V`. */
      const pans = (v: number, a: number, V: number, b: number, mat: string, teinte: number) => {
        for (let i = -3; i < 2; i++) face(mat, teinte, [coin(i, a, v), coin(i + 1, a, v), coin(i + 1, b, V), coin(i, b, V)], (0.77 * r) / 3, (V - v) / 3);
      };
      const plein = (v: number, teinte: number) => face('ashlar', teinte, [-3, -2, -1, 0, 1, 2].map((i) => coin(i, r, v)), 1, 1, 0, 0, [-3, -2, -1, 0, 1, 2].map((i) => [coin(i, r, v)[0] / 3, coin(i, r, v)[2] / 3]));
      pans(bas, 0.12 * r, bas + 0.09 * h, 0.62 * r, 'ashlar', patine(pierre, 0.7));
      pans(bas + 0.09 * h, 0.62 * r, pied, r, 'ashlar', patine(pierre, 0.85));
      plein(pied, patine(pierre, 0.85));
      plein(tete, pierre);
      const fente = { seuil: pied + Math.min(0.9, 0.2 * (tete - pied)), linteau: pied + Math.min(2.1, 0.6 * (tete - pied)), dehorsM: 0.09 * r, dedansM: 0.24 * r };
      for (let i = -3; i < 2; i++) {
        const cote = (rayon: number): [Coin, Coin] => [auSol(i, rayon), auSol(i + 1, rayon)];
        poserUnPan(atelier, { dehors: cote(r), dedans: cote(dedans), bas: pied, haut: tete, ...(i > -3 && i < 1 && { fente }) }, 'ashlar', pierre, claire);
      }
      for (const v of [pied, tete - 0.02 * h]) {
        pans(v, 1.08 * r, v + 0.025 * h, 1.08 * r, 'ashlar', claire);
        pans(v + 0.025 * h, 1.08 * r, v + 0.025 * h, r, 'ashlar', claire);
      }
      pans(tete, 1.2 * r, tete + 0.09 * h, 0.72 * r, 'roof', toit);
      pans(tete + 0.09 * h, 0.72 * r, bas + 0.95 * h, 0.05 * r, 'roof', toit);
      cyl(x, bas + 0.94 * h, axe, 0.05 * r, 0.06 * h, 'iron', 0x343336, 0.02 * r, N);
    },
    /** Un pignon de maçonnerie naine autour d'une porte, son médaillon dans le haut. */
    pignonNain({ graine, ...o }: OuvrageDePierre & { graine: number }) {
      const { x, y, z, w, h } = o;
      const [bas, haut] = [y - h / 2, y + h / 2 - 0.46], naissance = min(bas + 2.15, haut - 0.45 * h), d = min(0.52 * w, 0.92 * (haut - naissance));
      maconnerieNaine(atelier).pignon(x, z, w, [bas, haut], naissance, o.pierre, graine);
      medaillon({ ...o, y: (naissance + haut) / 2 - 0.02 * h, z: z + 0.47, w: d, h: d });
    },
    /** Un fronton de porte : ses deux consoles, sa corniche, ses rampants, et un écu doré dont le champ et la pièce changent avec `graine`. */
    frontonAuBlason({ x, y, z, w, h, pierre, graine }: OuvrageDePierre & { graine: number }) {
      const bas = y - h / 2, haut = bas + h, ombre = patine(pierre, 0.8), saillie = 0.36, console = 0.26 * h, dalle = 0.09 * h, pied = bas + console + dalle, faite = haut - 0.16 * h;
      for (const s of DEUX) {
        const u = x + s * (w / 2 - 0.2);
        box(u, bas + 0.72 * console, z + 0.4 * saillie, 0.19, 0.56 * console, 0.8 * saillie, 'ashlar', pierre);
        box(u, bas + 0.22 * console, z + 0.22 * saillie, 0.15, 0.44 * console, 0.44 * saillie, 'ashlar', ombre);
      }
      box(x, pied - dalle / 2, z + saillie / 2, w - 0.02, dalle, saillie, 'ashlar', pierre);
      relief([[x - w / 2 + 0.06, pied], [x + w / 2 - 0.06, pied], [x, faite - 0.05]], z, z + 0.13, 'ashlar', patine(pierre, 0.94));
      for (const s of DEUX) rod([x + s * (w / 2 - 0.08), pied + 0.04, z + 0.42 * saillie], [x, faite, z + 0.42 * saillie], 0.09, 0.8 * saillie, pierre, 'ashlar');
      const c = 0.33 * h, milieu = haut - c - 0.01, au = (k: number) => (u: number, v: number): Coin => [x + k * c * u, milieu + k * c * v];
      const ecu = (k: number): Coin[] => { const p = au(k); return [p(0, -1), p(0.5, -0.62), p(0.8, -0.05), p(0.82, 0.86), p(0, 0.98), p(-0.82, 0.86), p(-0.8, -0.05), p(-0.5, -0.62)]; };
      const champ = CHAMPS_D_ECU[graine % CHAMPS_D_ECU.length], p = au(1), nu = z + saillie + 0.06;
      sculpture(() => {
        relief(ecu(1), z + 0.1, nu, 'iron', OR, OR_SOMBRE);
        relief(ecu(0.84), nu, nu + 0.012, 'iron', champ, OR_SOMBRE);
        const piece = (contour: Coin[]) => relief(contour, nu + 0.012, nu + 0.035, 'iron', OR_CLAIR, OR_SOMBRE);
        const bande = () => piece([p(-0.6, 0.38), p(0.42, -0.5), p(0.58, -0.22), p(-0.44, 0.68)]);
        const chevron = () => { piece([p(-0.62, -0.3), p(-0.62, -0.02), p(0, 0.5), p(0, 0.22)].reverse()); piece([p(0.62, -0.3), p(0.62, -0.02), p(0, 0.5), p(0, 0.22)]); };
        const croix = () => { piece([p(-0.12, -0.66), p(0.12, -0.66), p(0.12, 0.76), p(-0.12, 0.76)]); piece([p(-0.62, 0.16), p(0.62, 0.16), p(0.62, 0.4), p(-0.62, 0.4)]); };
        const pal = () => { for (const s of DEUX) piece([p(s * 0.36 - 0.13, -0.5), p(s * 0.36 + 0.13, -0.5), p(s * 0.36 + 0.13, 0.72), p(s * 0.36 - 0.13, 0.72)]); };
        [bande, chevron, croix, pal][Math.floor(graine / CHAMPS_D_ECU.length) % 4]();
      });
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
