/** Ce qu'une ville montre à son œil : ses masses de partout, ses détails fins de près, ses dedans depuis leurs abords. Un
 *  maillage trop loin ne se dessine pas, et rend sa place à la carte graphique. MyEdO/game#7374 */
import { type InstancedMesh, type Mesh, Sphere, type Vector3 } from 'three';
import type { PorteeDeLot } from '../../src/noyau/index';

type PorteeProche = Exclude<PorteeDeLot, 'loin'>;
/** La distance (m) de l'œil à la sphère d'un lot sous laquelle il se dessine. */
export const PORTEES_M: Readonly<Record<PorteeProche, number>> = { pres: 60, dedans: 22 };
/** Au-delà de sa portée multipliée d'autant, un lot quitte la carte graphique. */
const RECUL = 1.6;
/** Un décor se dessine jusqu'à ce multiple du rayon de son modèle, soit deux pixels et demi de rayon au champ de la marche ; sous un
 *  toit, à cette distance (m) au plus. L'œil avance d'un pas avant que le tri se refasse. */
export const DECORS = { rayons: 300, dedansM: 30, pasM: 3 };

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

/** Suit les instances des `decors` : `actualiser` ne garde de chacun que celles que l'œil `depuis` distingue, `dedansM` comme
 *  `suivreLaPortee`, et dit si l'une d'elles a paru ou disparu. */
export function suivreLesDecors(decors: readonly { maillage: InstancedMesh; abrite: boolean }[]) {
  const suivis = decors.map(({ maillage, abrite }) => {
    maillage.updateWorldMatrix(true, false);
    if (!maillage.geometry.boundingSphere) maillage.geometry.computeBoundingSphere();
    return { maillage, abrite, rayon: maillage.geometry.boundingSphere!.radius, poses: maillage.instanceMatrix.array.slice(), vues: 'toutes' };
  });
  let oeil: Vector3 | undefined, coupe = 0;
  return (depuis: Vector3, dedansM = 0): boolean => {
    if (oeil && dedansM === coupe && oeil.distanceTo(depuis) < DECORS.pasM) return false;
    [oeil, coupe] = [depuis.clone(), dedansM];
    let change = false;
    for (const s of suivis) {
      const { maillage, poses, rayon } = s, { instanceMatrix, matrixWorld } = maillage, ici = depuis.clone().applyMatrix4(matrixWorld.clone().invert());
      const portee = s.abrite ? Math.min(DECORS.rayons * rayon, Math.max(DECORS.dedansM, dedansM)) : DECORS.rayons * rayon;
      const vues: number[] = [];
      for (let i = 0; i < poses.length; i += 16) if (Math.hypot(poses[i + 12] - ici.x, poses[i + 13] - ici.y, poses[i + 14] - ici.z) < portee) vues.push(i);
      const cle = vues.join();
      if (cle === s.vues) continue;
      s.vues = cle;
      vues.forEach((i, rang) => instanceMatrix.array.set(poses.subarray(i, i + 16), 16 * rang));
      maillage.count = vues.length;
      maillage.visible = vues.length > 0;
      instanceMatrix.needsUpdate = true;
      if (maillage.visible) maillage.computeBoundingSphere();
      change = true;
    }
    return change;
  };
}
