/** Ce qu'une ville montre à son œil : ses masses de partout, ses détails fins de près, ses dedans depuis leurs abords. Un
 *  maillage trop loin ne se dessine pas. MyEdO/game#7374 */
import type { Vector3 } from 'three';
import type { PorteeDeLot } from '../../src/noyau/index';
import type { LotVerse } from './bassins';

type PorteeProche = Exclude<PorteeDeLot, 'loin'>;
/** La distance (m) de l'œil à la sphère d'un lot sous laquelle il se dessine. */
export const PORTEES_M: Readonly<Record<PorteeProche, number>> = { pres: 60, dedans: 22 };

/** Suit les `lots` proches, cachés d'abord : `actualiser` montre ceux que l'œil `depuis` approche, les dedans jusqu'à `dedansM` quand la
 *  ville est coupée au-dessus d'eux, et dit si l'un d'eux a paru ou disparu. */
export function suivreLaPortee(lots: readonly { lot: LotVerse; portee: PorteeProche }[]) {
  return (depuis: Vector3, dedansM = 0): boolean => {
    let change = false;
    for (const { lot, portee } of lots) {
      const montre = lot.sphere.distanceToPoint(depuis) < (portee === 'dedans' ? Math.max(PORTEES_M.dedans, dedansM) : PORTEES_M.pres);
      if (montre !== lot.montre) { lot.montre = montre; change = true; }
    }
    return change;
  };
}
