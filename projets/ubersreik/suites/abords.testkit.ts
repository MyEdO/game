/** La ville d'Ubersreik réduite aux abords de quelques points : ses suites ne bâtissent que ce qu'elles regardent. MyEdO/game#5041 */
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../src/geometry/contour';

/** Un point de la ville, en cases. */
export interface Case { x: number; y: number }
interface Secteur { emprises: { id: string; contour: Case[] }[]; batiments?: { emprises: string[] }[]; decors?: { pos: Case }[] }
/** De combien de cases les décors gardés débordent le bâti gardé. */
const DECORS_EN_PLUS = 2;

/** Réduit la ville `ville`, telle que son fichier l'écrit, au bâti qui vient à moins de `cases` cases de l'un des `points`, un bâtiment toujours entier, et aux décors des mêmes abords. */
export function reduireAuxAbords<V extends { secteurs: Secteur[] }>(ville: V, points: readonly Case[], cases: number): V {
  const pres = ({ contour }: Secteur['emprises'][number]) => points.some((p) =>
    dansLeContour(p, contour) || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < cases ** 2));
  for (const secteur of ville.secteurs) {
    const gardees = new Set(secteur.emprises.filter(pres).map(({ id }) => id));
    secteur.decors = secteur.decors?.filter(({ pos }) => points.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < cases + DECORS_EN_PLUS));
    secteur.batiments = secteur.batiments?.filter(({ emprises }) => emprises.some((id) => gardees.has(id)));
    for (const { emprises } of secteur.batiments ?? []) for (const id of emprises) gardees.add(id);
    secteur.emprises = secteur.emprises.filter(({ id }) => gardees.has(id));
  }
  return ville;
}
