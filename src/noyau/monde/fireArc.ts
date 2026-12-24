/** Les arcs de tir d'un navire, par côté relatif à son cap. MDG 12 l.410, l.428 ; MDG 13 l.262-271 */
import { facingToward, rotateDir8, DIR8_ORDER, type Dir8 } from '../../geometry/dir8';
import type { FireArc } from '../../engine/types';
import { posteSideSchema } from '../../data/schemas/defs-scenes/scene';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';

/** Le libellé du bord `bord` d'un poste (`posteSideSchema`). */
export const libelleDuBord = (bord: FireArc): string => libelleDeValeur(posteSideSchema, bord);

type Pt = { x: number; y: number };

/** Octant RELATIF (0 = droit devant … 4 = droit derrière, sens horaire) de la cible vs le cap du navire. PUR. */
function relativeOctant(heading: Dir8, shipPos: Pt, targetPos: Pt): number {
  const bearing = facingToward(shipPos, targetPos);
  return (DIR8_ORDER.indexOf(bearing) - DIR8_ORDER.indexOf(heading) + 8) % 8;
}

/** Côté (arc de tir) du navire de cap `heading` vers lequel se trouve la cible — modèle BORDÉE. PUR. */
export function targetArc(heading: Dir8, shipPos: Pt, targetPos: Pt): FireArc {
  switch (relativeOctant(heading, shipPos, targetPos)) {
    case 0: return 'proue';
    case 4: return 'poupe';
    case 1:
    case 2:
    case 3: return 'tribord';
    default: return 'babord'; // 5, 6, 7
  }
}

/** La cible est-elle dans l'arc d'un poste monté sur `gunSide` ? (côté de montage, relatif au cap). PUR. */
export function inFireArc(gunSide: FireArc, heading: Dir8, shipPos: Pt, targetPos: Pt): boolean {
  return targetArc(heading, shipPos, targetPos) === gunSide;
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
