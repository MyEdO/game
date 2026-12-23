/**
 * Conversion px-iso → MÈTRES MONDE (dépend de `noyau/monde/relief` : `METRES_PER_LEVEL`) — seule partie de
 * la projection isométrique qui a besoin du MONDE plutôt que du seul écran. La géométrie de
 * projection elle-même (grille↔écran, centres/arêtes de tuile, tri de profondeur…) vit dans
 * `src/geometry/iso.ts` (#161 : le noyau en a besoin, ce n'est pas QUE du rendu) — ce module la
 * RÉ-IMPORTE pour ses propres besoins, il ne la redéfinit pas. Il porte aussi la hauteur de l'œil au-dessus du sol
 * d'une case : celle des regards à la première personne (`hauteurDeLOeil`), et l'œil de la case d'où l'on tire ou
 * regarde (`oeilDeLaCase`).
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { METRES_PER_LEVEL, EYE_H } from './relief';
import { LEVEL_H, WALL_H } from '../../geometry/iso';
import { heightAt, plafondDe, type Scene } from './scene';
import { walkNeighbors, type Pt } from './path';

/** Conversion px-iso → MÈTRES MONDE (SOURCE UNIQUE, POV compris) : `LEVEL_H` px (un étage écran)
 *  ⇔ `METRES_PER_LEVEL` m. Les hauteurs px des defs d'apparence (merlons, bandes, linteaux…) passent
 *  par ici pour devenir des hauteurs MONDE consommées par les builders puis les DEUX backends. */
export const isoPxToM = (px: number): number => (px / LEVEL_H) * METRES_PER_LEVEL;
/** Hauteur MÉTRIQUE d'une cloison d'arête — `WALL_H = LEVEL_H` (cf. `geometry/iso.ts`) ⇒ elle vaut
 *  exactement `METRES_PER_LEVEL` (4 m) : un mur atteint le plafond, UNE seule échelle de hauteur dans
 *  tout le monde. Vérité partagée builder/backends/POV. */
export const WALL_H_M = isoPxToM(WALL_H);
/** Ce que l'œil garde sous un plafond (m) : l'épaisseur du plancher du dessus (le bordé d'un pont de la caraque,
 *  0,1 m sous son sol) et le haut de la tête au-dessus de l'œil. */
export const MARGE_SOUS_PLAFOND_M = 0.3;

/** Ce que l'œil garde (m) au-dessus du sol `sol` sous le plafond (`plafondDe`) de la case `q`, de `MARGE_SOUS_PLAFOND_M`. */
function sousLePlafond(scene: Scene, q: Pt, sol: number, cat: Catalogue): number {
  return plafondDe(scene, q, cat) - MARGE_SOUS_PLAFOND_M - sol;
}

/** L'œil de la case `p` (m au-dessus de son sol) : debout (`EYE_H`), abaissé sous le plafond de cette seule case. Le
 *  tireur et le spectateur regardent de là (`lineOfSightCover`, `computeVisible`). Au déplacement libre un corps ne va que
 *  là où il tient debout. PUR. */
export function oeilDeLaCase(scene: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus()): number {
  if (scene.deplacement === 'libre') return EYE_H;
  return Math.min(EYE_H, sousLePlafond(scene, p, heightAt(scene, p.x, p.y, p.z ?? 0), cat));
}

/** La hauteur de l'œil (m) au-dessus du sol de la case `p` : l'œil de la case (`oeilDeLaCase`), abaissé encore sous le
 *  plafond de chaque case où un pas la mène (`walkNeighbors`). L'œil qui marche vers une case basse s'abaisse donc dès
 *  la case d'avant : il n'entre jamais dans un plafond, et le sol qu'il cherche sous lui devant ses pas est celui de la
 *  case basse, jamais le plancher qui la couvre. PUR. */
export function hauteurDeLOeil(scene: Scene, p: Pt, cat: Catalogue = catalogueDuProcessus()): number {
  if (scene.deplacement === 'libre') return oeilDeLaCase(scene, p, cat);
  const sol = heightAt(scene, p.x, p.y, p.z ?? 0);
  return Math.min(oeilDeLaCase(scene, p, cat), ...walkNeighbors(scene, p, cat).map((q) => sousLePlafond(scene, q, sol, cat)));
}
