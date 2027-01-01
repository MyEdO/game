/** Le tracé d'une ville au plan de son guide, depuis sa scène : ses eaux, ses quais, ses murs et ses maisons, en mètres du relevé. PUR. MyEdO/game#7261 */
import { sceneMetresPerTile, type Scene } from '../noyau/index';

type Point = { x: number; z: number };
/** Une part du plan : le coin nord-ouest `x,z` et l'étendue. */
export interface CadreDuPlan extends Point { largeur: number; hauteur: number }
/** Le tracé d'une ville : son étendue, et les chemins SVG de ses eaux, de ses quais, de ses murs et de ses maisons. */
export interface DessinDeVille { cadre: CadreDuPlan; eaux: string; quais: string; murs: string; maisons: string }
/** La marge (m) du plan autour de ce que la ville a de bâti. */
const MARGE_M = 20;
/** Un contour fermé, au demi-mètre près. */
const contour = (points: readonly Point[]): string => `M${points.map(({ x, z }) => `${Math.round(2 * x) / 2} ${Math.round(2 * z) / 2}`).join('L')}Z`;
const etendue = (points: readonly Point[]): CadreDuPlan => {
  const [x0, x1, z0, z1] = points.reduce(([a, b, c, d], { x, z }) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)], [Infinity, -Infinity, Infinity, -Infinity]);
  return { x: x0 - MARGE_M, z: z0 - MARGE_M, largeur: x1 - x0 + 2 * MARGE_M, hauteur: z1 - z0 + 2 * MARGE_M };
};

export function dessinDeVille(scene: Pick<Scene, 'emprises' | 'fleuve' | 'quais' | 'metresPerTile' | 'origineDuReleve'>, adresses: readonly { arrivee: Point }[]): DessinDeVille {
  const m = sceneMetresPerTile(scene), o = scene.origineDuReleve ?? { x: 0, z: 0 };
  const emprises = (scene.emprises ?? []).map(({ contour: c, batisseur }) => ({ points: c.map(({ x, y }) => ({ x: o.x + x * m, z: o.z + y * m })), mur: batisseur?.type === 'cloture' }));
  const chemin = (mur: boolean) => emprises.filter((e) => e.mur === mur).map(({ points }) => contour(points)).join('');
  const { fleuve = [], quais = [] } = scene;
  return {
    cadre: etendue([...emprises.flatMap(({ points }) => points), ...adresses.map(({ arrivee }) => arrivee)]),
    eaux: fleuve.length ? contour([...fleuve.map(({ x, nord }) => ({ x, z: nord })), ...[...fleuve].reverse().map(({ x, sud }) => ({ x, z: sud }))]) : '',
    quais: quais.map(({ bord, arriere }) => contour([...bord, ...[...arriere].reverse()])).join(''),
    murs: chemin(true), maisons: chemin(false),
  };
}
