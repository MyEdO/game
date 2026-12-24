/** Ce qu'une ville montre à son œil : ses masses de partout, ses détails fins de près, ses dedans depuis leurs abords. Un
 *  maillage trop loin ne se dessine pas, et rend sa place à la carte graphique. MyEdO/game#7374 */
import { type Mesh, Sphere, type Vector3 } from 'three';
import type { PorteeDeLot } from '../../src/noyau/index';

type PorteeProche = Exclude<PorteeDeLot, 'loin'>;
/** La distance (m) de l'œil à la sphère d'un lot sous laquelle il se dessine. */
export const PORTEES_M: Readonly<Record<PorteeProche, number>> = { pres: 60, dedans: 22 };
/** Au-delà de sa portée multipliée d'autant, un lot quitte la carte graphique. */
const RECUL = 1.6;

/** Suit les `maillages` proches : `actualiser` montre ceux que l'œil `depuis` approche, les dedans jusqu'à `dedansM` quand la
 *  ville est coupée au-dessus d'eux, et dit si l'un d'eux a paru ou disparu. */
export function suivreLaPortee(maillages: readonly { maillage: Mesh; portee: PorteeProche }[]) {
  const suivis = maillages.map((m) => ({ ...m, sphere: new Sphere(), charge: false }));
  for (const { maillage, sphere } of suivis) {
    maillage.updateWorldMatrix(true, false);
    sphere.copy(maillage.geometry.boundingSphere!).applyMatrix4(maillage.matrixWorld);
    maillage.visible = false;
  }
  return (depuis: Vector3, dedansM = 0): boolean => {
    let change = false;
    for (const s of suivis) {
      const portee = s.portee === 'dedans' ? Math.max(PORTEES_M.dedans, dedansM) : PORTEES_M.pres, d = s.sphere.distanceToPoint(depuis), visible = d < portee;
      if (visible !== s.maillage.visible) { s.maillage.visible = visible; change = true; }
      if (visible) s.charge = true;
      else if (s.charge && d > portee * RECUL) { s.maillage.geometry.dispose(); s.charge = false; }
    }
    return change;
  };
}
