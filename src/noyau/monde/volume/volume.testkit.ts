/**
 * Les triangles du volume du monde (`volumeDuMonde`) tels qu'un hôte les lit, morceau par morceau, et ceux qu'un
 * couvercle (`couvercleDuGroupe`) laisse montrés.
 */
import type { MorceauDuMonde, VolumeDuMonde } from './volume';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { Scene } from '../scene';
import { buildRoofs } from './geometrieDuToit';
import { nappeKey } from './toits';

type Geometrie = Pick<MorceauDuMonde, 'positions' | 'normales' | 'couleurs' | 'uv' | 'cases' | 'surfaces'>;

/** Les triangles d'une géométrie du monde : les hauteurs, les abscisses et les profondeurs (Z, au sud) de ses sommets, la
 *  normale et la couleur de son premier sommet, les UV de ses sommets, sa case, et la surface qui le porte. */
export function triangles(g: Geometrie) {
  return Array.from({ length: g.positions.length / 9 }, (_, t) => {
    const surface = g.surfaces.find((m) => m.debut <= t * 3 && t * 3 < m.fin)!;
    return {
      ys: [1, 4, 7].map((k) => g.positions[t * 9 + k]),
      xs: [0, 3, 6].map((k) => g.positions[t * 9 + k]),
      zs: [2, 5, 8].map((k) => g.positions[t * 9 + k]),
      normale: g.normales.slice(t * 9, t * 9 + 3),
      couleur: g.couleurs.slice(t * 12, t * 12 + 4),
      uvs: [0, 2, 4].map((k) => g.uv.slice(t * 6 + k, t * 6 + k + 2)),
      case: g.cases.slice(t * 3, t * 3 + 3),
      matiere: surface.matiere,
      surface,
    };
  });
}

/** Les triangles de tous les morceaux du volume `v`, chacun avec son morceau. */
export const trianglesDuVolume = (v: VolumeDuMonde) => v.morceaux.flatMap((m) => triangles(m).map((t) => ({ ...t, morceau: m })));

/** Les cases `x,y,z` des triangles du volume `v` hors de `couvercle`. */
export const casesMontrees = (v: VolumeDuMonde, couvercle: ReadonlySet<string>): Set<string> => new Set(trianglesDuVolume(v).map((t) => t.case.join(',')).filter((cle) => !couvercle.has(cle)));

/** Les nappes de toit que le groupe dégage, posé sur `allies` (`clearedSpace`, `cutawayForSection`) : celles qui
 *  couvrent l'espace où il se tient. PUR. */
export function toitsLeves(scene: Scene, allies: readonly { x: number; y: number; z?: number }[], cat: Catalogue = catalogueDuProcessus()): string[] {
  return [...new Set(buildRoofs(scene, { allies: [...allies] }, cat).filter((el) => el.roofOccupied).map((el) => nappeKey(el.bodyId!, el.sectionId!)))];
}
