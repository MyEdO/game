import { dansLeContour, RAYON_DE_L_OEIL_M, type atelierDuMonde } from '../../src/noyau/index';
import type { EauDuPanorama } from './eau';

type Point = { x: number; y: number };
type SolFluvial = ReturnType<typeof atelierDuMonde>['solsFluviaux'][number];
/** Rectangle `[x0, z0, x1, z1]` en mètres du relevé. */
type Limites = [number, number, number, number];

/** Plus haute marche (m) que l'œil franchit à pied sans escalier. */
const FRANCHISSEMENT_MAX_M = 0.43;
/** Seize points du pourtour de l'œil, à son rayon du pied. */
const BORD_DE_L_OEIL = Array.from({ length: 16 }, (_, i) => [RAYON_DE_L_OEIL_M * Math.cos(i * Math.PI / 8), RAYON_DE_L_OEIL_M * Math.sin(i * Math.PI / 8)] as const);

/** La marche hors du bâti : un sol plat dans `limites`, relevé par les sols fluviaux, sauf dans le lit de la rivière ;
 *  les courtines bloquent. Contours en cases ; la marge de chaque cellule inclut le départ du pas le plus long. */
export function marcheEnVille(limites: Limites, { river }: Pick<EauDuPanorama, 'river'>, origine: { x: number; z: number }, mpc: number, solsFluviaux: SolFluvial[] = [], courtines: Point[][] = []) {
  const cases = (x: number, z: number) => ({ x: (x - origine.x) / mpc, y: (z - origine.z) / mpc });
  const cellule = (metres: number) => Math.floor(metres / 16);
  const grille = new Map<string, Point[][]>();
  for (const mur of courtines) {
    const xs = mur.map((p) => p.x), zs = mur.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const r = Math.max(...mur.map((p) => Math.hypot(p.x - cx, p.y - cz))) + RAYON_DE_L_OEIL_M + 1;
    const contour = mur.map((p) => cases(p.x, p.y));
    for (let i = cellule(cx - r); i <= cellule(cx + r); i++) for (let j = cellule(cz - r); j <= cellule(cz + r); j++) {
      const cle = `${i},${j}`;
      (grille.get(cle) ?? grille.set(cle, []).get(cle)!).push(contour);
    }
  }
  const voisins = ({ x, y }: Point) => grille.get(`${cellule(x * mpc + origine.x)},${cellule(y * mpc + origine.z)}`) ?? [];
  const [x0, z0, x1, z1] = limites;
  function dansLeLit(x: number, z: number, marge: number) {
    if (!river.length || x < river[0][0]) return false;
    const i = river.findIndex(([u], j) => j > 0 && u >= x);
    if (i < 0) return false;
    const [u, nord, sud] = river[i - 1], [v, n, s] = river[i];
    const t = (x - u) / (v - u);
    return z > nord + (n - nord) * t - marge && z < sud + (s - sud) * t + marge;
  }
  const ouvrageSous = (x: number, z: number) => solsFluviaux.find(({ contour }) => dansLeContour({ x, y: z }, contour));
  /** Le sol au pied, en mètres du relevé, depuis la hauteur quittée `depart`. Un pied sur un sol fluvial en prend la
   *  hauteur jusqu'au bord de l'union des sols contigus : côté terre, on en descend au pas suivant ; côté lit, l'œil s'arrête
   *  à son rayon du bord. */
  function sol(x: number, z: number, depart?: number): number | null {
    if (x < x0 || z < z0 || x > x1 || z > z1) return null;
    const accessible = (h: number) => depart === undefined || Math.abs(h - depart) <= FRANCHISSEMENT_MAX_M;
    const ouvrage = ouvrageSous(x, z);
    if (ouvrage) {
      const surLeLit = BORD_DE_L_OEIL.some(([u, v]) => !ouvrageSous(x + u, z + v) && dansLeLit(x + u, z + v, 0));
      return !surLeLit && accessible(ouvrage.hauteur) ? ouvrage.hauteur : null;
    }
    if (dansLeLit(x, z, RAYON_DE_L_OEIL_M)) return null;
    return accessible(0) ? 0 : null;
  }
  return { cases, voisins, sol };
}
