/** Le sol plat d'une ville hors de son volume : le terrain de la scène entre ses maisons, l'herbe au-delà. */
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { enveloppeConvexe } from '../../src/geometry/contour';

type Point = { x: number; z: number };
export interface Etendue { x0: number; z0: number; x1: number; z1: number }

/** La largeur (m) d'une colonne du sol, et la profondeur au plus d'un de ses rectangles : à l'échelle de la ville, la
 *  profondeur interpolée d'un plus grand triangle passe devant un plancher. */
const COLONNE_M = 8, PROFONDEUR_M = 100;
/** Ce que les rues débordent (m) des maisons du bord. */
const BORD_DES_RUES_M = 10;

/** Le nord et le sud de l'enveloppe convexe des `contours` à l'abscisse `x`, `null` hors d'elle. */
function traverseeDesRues(contours: readonly (readonly Point[])[]): (x: number) => [nord: number, sud: number] | null {
  const tour = enveloppeConvexe(contours.flat().map(({ x, z }) => ({ x, y: z })));
  const ouest = Math.min(...tour.map((p) => p.x)), est = Math.max(...tour.map((p) => p.x));
  return (x) => {
    if (!tour.length || x < ouest - BORD_DES_RUES_M || x > est + BORD_DES_RUES_M) return null;
    const u = Math.min(est, Math.max(ouest, x));
    const zs = tour.flatMap((a, i) => {
      const b = tour[(i + 1) % tour.length];
      return a.x !== b.x && (u - a.x) * (u - b.x) <= 0 ? [a.y + (b.y - a.y) * (u - a.x) / (b.x - a.x)] : [];
    });
    return [Math.min(...zs) - BORD_DES_RUES_M, Math.max(...zs) + BORD_DES_RUES_M];
  };
}

/**
 * Le sol d'`etendue` au plan zéro, en colonnes d'ouest en est : groupe 0 l'herbe, groupe 1 les rues, sur l'enveloppe des
 * `contours`. Rien entre les deux rives de `lit` (m, nord vers −Z). Coordonnées de texture en mètres, sommets à la teinte de
 * leur groupe, blancs à défaut.
 */
export function solDeLaVille({ x0, z0, x1, z1 }: Etendue, contours: readonly (readonly Point[])[], lit: readonly { x: number; nord: number; sud: number }[] = [], teintes: readonly Color[] = []): BufferGeometry {
  const rues = traverseeDesRues(contours);
  const xs = [x0, x1, ...lit.map((r) => r.x).filter((x) => x > x0 && x < x1)];
  for (let x = x0 + COLONNE_M; x < x1; x += COLONNE_M) xs.push(x);
  xs.sort((a, b) => a - b);
  const borne = (z: number) => Math.min(z1, Math.max(z0, z));
  const coupes = xs.map((x) => {
    const milieu = (z0 + z1) / 2, [haut, bas] = (rues(x) ?? [milieu, milieu]).map(borne);
    const k = lit.findIndex((r) => r.x >= x), b = lit[Math.max(k, 1)], a = lit[Math.max(k, 1) - 1];
    if (k < 0 || (k === 0 && lit[0].x > x)) return [z0, haut, bas, bas, bas, bas, bas, z1];
    const part = (x - a.x) / (b.x - a.x), nord = borne(a.nord + (b.nord - a.nord) * part), sud = borne(a.sud + (b.sud - a.sud) * part);
    return [z0, Math.min(haut, nord), Math.min(bas, nord), nord, sud, Math.max(haut, sud), Math.max(bas, sud), z1];
  });
  /** Les bandes d'une coupe, du nord au sud : herbe, rues, herbe, puis au-delà du lit herbe, rues, herbe. */
  const bandes = [[0, 1, 0], [1, 2, 1], [2, 3, 0], [4, 5, 0], [5, 6, 1], [6, 7, 0]];
  const geometrie = new BufferGeometry(), positions: number[] = [], couleurs: number[] = [];
  for (const groupe of [0, 1]) {
    const debut = positions.length / 3;
    for (const [de, vers, g] of bandes) if (g === groupe) for (let i = 1; i < xs.length; i++) {
      const [u, v] = [coupes[i - 1], coupes[i]], n = Math.ceil(Math.max(u[vers] - u[de], v[vers] - v[de]) / PROFONDEUR_M);
      const z = (c: number[], j: number) => c[de] + (c[vers] - c[de]) * j / n;
      for (let j = 0; j < n; j++) {
        const A = [xs[i - 1], 0, z(u, j)], B = [xs[i], 0, z(v, j)], C = [xs[i], 0, z(v, j + 1)], D = [xs[i - 1], 0, z(u, j + 1)];
        positions.push(...A, ...D, ...C, ...A, ...C, ...B);
      }
    }
    const n = positions.length / 3 - debut, { r, g, b } = teintes[groupe] ?? new Color(1, 1, 1);
    for (let i = 0; i < n; i++) couleurs.push(r, g, b);
    geometrie.addGroup(debut, n, groupe);
  }
  const n = positions.length / 3;
  geometrie.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometrie.setAttribute('normal', new BufferAttribute(new Float32Array(Array.from({ length: n }, () => [0, 1, 0]).flat()), 3));
  geometrie.setAttribute('uv', new BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [positions[3 * i], positions[3 * i + 2]]).flat()), 2));
  geometrie.setAttribute('color', new BufferAttribute(new Float32Array(couleurs), 3));
  return geometrie;
}
