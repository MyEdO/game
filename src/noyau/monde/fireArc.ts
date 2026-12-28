/** Les arcs de tir d'un navire, par côté relatif à son cap. MDG 12 l.412, l.430 ; MDG 13 l.262-271 */
import { rotateDir8, secteurDe, DIR8_ORDER, type Dir8 } from '../../geometry/dir8';
import type { FireArc } from '../../engine/types';
import { posteSideSchema } from '../../data/schemas/grammaire/valeurs/plan';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';

/** Le libellé du bord `bord` d'un poste (`posteSideSchema`). */
export const libelleDuBord = (bord: FireArc): string => libelleDeValeur(posteSideSchema, bord);

type Pt = { x: number; y: number };

/** Octant RELATIF (0 = droit devant … 4 = droit derrière, sens horaire) de la direction `vers` au cap du navire. PUR. */
function relativeOctant(heading: Dir8, vers: Pt): number {
  return (DIR8_ORDER.indexOf(secteurDe(vers)) - DIR8_ORDER.indexOf(heading) + 8) % 8;
}

/** Côté (arc de tir) du navire de cap `heading` où se trouve la cible, dans la direction `vers` (`directionDesCorps`) —
 *  modèle BORDÉE. PUR. */
export function targetArc(heading: Dir8, vers: Pt): FireArc {
  switch (relativeOctant(heading, vers)) {
    case 0: return 'proue';
    case 4: return 'poupe';
    case 1:
    case 2:
    case 3: return 'tribord';
    default: return 'babord'; // 5, 6, 7
  }
}

/** La cible, dans la direction `vers`, est-elle dans l'arc d'un poste monté sur `gunSide` ? (côté de montage, relatif au cap). PUR. */
export function inFireArc(gunSide: FireArc, heading: Dir8, vers: Pt): boolean {
  return targetArc(heading, vers) === gunSide;
}

/** Cap qui met le bord `side` EN BATTERIE sur une cible de relèvement `bearing` (INVERSE de `targetArc` pour un bord
 *  donné) : travers droit = tribord (relèvement à l'octant +2 vs cap), travers gauche = bâbord (−2), proue = droit
 *  devant, poupe = droit derrière. Sert à l'IA/à la Surprise pour orienter une coque vers l'alignement d'une bordée. PUR. */
export function headingToBear(side: FireArc, bearing: Dir8): Dir8 {
  switch (side) {
    case 'tribord': return rotateDir8(bearing, -2);
    case 'babord': return rotateDir8(bearing, 2);
    case 'poupe': return rotateDir8(bearing, 4);
    default: return bearing;
  }
}
