/** Ce qu'une ville montre à son œil : ses masses de partout, ses détails fins de près, ses dedans depuis leurs abords. Un
 *  maillage trop loin ne se dessine pas. MyEdO/game#7374 */
import { InstancedMesh, type Mesh, Sphere, type Vector3 } from 'three';
import type { PorteeDeLot } from '../../src/noyau/index';

type PorteeProche = Exclude<PorteeDeLot, 'loin'>;
/** La distance (m) de l'œil à la sphère d'un lot sous laquelle il se dessine. */
export const PORTEES_M: Readonly<Record<PorteeProche, number>> = { pres: 60, dedans: 22 };
/** Sous un toit, un décor se dessine à cette distance (m) au plus. L'œil avance d'un pas (m) avant que le tri se refasse. */
export const DECORS = { dedansM: 30, pasM: 3 };

/** Suit les `maillages` proches : `actualiser` montre ceux que l'œil `depuis` approche, les dedans jusqu'à `dedansM` quand la
 *  ville est coupée au-dessus d'eux, et dit si l'un d'eux a paru ou disparu. */
export function suivreLaPortee(maillages: readonly { maillage: Mesh; portee: PorteeProche }[]) {
  const suivis = maillages.map((m) => ({ ...m, sphere: new Sphere() }));
  for (const { maillage, sphere } of suivis) {
    maillage.updateWorldMatrix(true, false);
    sphere.copy(maillage.geometry.boundingSphere!).applyMatrix4(maillage.matrixWorld);
    maillage.visible = false;
  }
  return (depuis: Vector3, dedansM = 0): boolean => {
    let change = false;
    for (const s of suivis) {
      const portee = s.portee === 'dedans' ? Math.max(PORTEES_M.dedans, dedansM) : PORTEES_M.pres, visible = s.sphere.distanceToPoint(depuis) < portee;
      if (visible !== s.maillage.visible) { s.maillage.visible = visible; change = true; }
    }
    return change;
  };
}

/** Un dessin d'un décor instancié, de `deM` à `aM` mètres de l'œil. */
export interface DessinDuDecor { dessin: InstancedMesh; deM: number; aM: number }
/** Un décor instancié : ses dessins, tous aux poses du premier. */
export interface DecorSuivi { abrite: boolean; dessins: readonly DessinDuDecor[] }

/** Un décor dont les dessins lointains passent `trianglesAuPlus` se partage en carrés de `coteM` mètres : la carte ne reçoit que ceux que
 *  l'œil, ou l'ombre, a devant lui. */
export const VOISINAGE = { trianglesAuPlus: 40_000, coteM: 150 };

/** `decor` en un décor par carré de ville où il est posé, ou lui seul s'il pèse peu. */
export function parVoisinage(decor: DecorSuivi): DecorSuivi[] {
  const [{ dessin: { instanceMatrix: { array }, count } }] = decor.dessins, { geometry: lointaine } = decor.dessins.reduce((a, d) => (d.aM > a.aM ? d : a)).dessin;
  if (decor.abrite || (lointaine.index ?? lointaine.getAttribute('position')).count / 3 * count <= VOISINAGE.trianglesAuPlus) return [decor];
  const carres = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const cle = [12, 14].map((k) => Math.floor(array[16 * i + k] / VOISINAGE.coteM)).join();
    const rangs = carres.get(cle);
    if (rangs) rangs.push(i);
    else carres.set(cle, [i]);
  }
  return [...carres.values()].map((rangs) => ({
    abrite: false,
    dessins: decor.dessins.map((d) => {
      const { geometry, material, name, castShadow, receiveShadow, userData } = d.dessin, dessin = new InstancedMesh(geometry, material, rangs.length);
      Object.assign(dessin, { name, castShadow, receiveShadow, userData });
      rangs.forEach((i, rang) => dessin.instanceMatrix.array.set(array.subarray(16 * i, 16 * i + 16), 16 * rang));
      return { ...d, dessin };
    }),
  }));
}

/** Suit les instances des `decors` : `actualiser` ne garde de chaque dessin que celles qui sont à sa distance de l'œil `depuis`,
 *  `dedansM` comme `suivreLaPortee`, et dit si l'une d'elles a paru, changé de dessin ou disparu. */
export function suivreLesDecors(decors: readonly DecorSuivi[]) {
  const suivis = decors.map(({ abrite, dessins }) => {
    const { dessin } = dessins[0];
    dessin.updateWorldMatrix(true, false);
    return { abrite, dessins: dessins.map((d) => ({ ...d, vues: 'toutes' })), poses: dessin.instanceMatrix.array.slice(), versLeMonde: dessin.matrixWorld };
  });
  let oeil: Vector3 | undefined, coupe = 0;
  return (depuis: Vector3, dedansM = 0): boolean => {
    if (oeil && dedansM === coupe && oeil.distanceTo(depuis) < DECORS.pasM) return false;
    [oeil, coupe] = [depuis.clone(), dedansM];
    let change = false;
    for (const { abrite, dessins, poses, versLeMonde } of suivis) {
      const ici = depuis.clone().applyMatrix4(versLeMonde.clone().invert()), portee = abrite ? Math.max(DECORS.dedansM, dedansM) : Infinity;
      const ecarts = Array.from({ length: poses.length / 16 }, (_, i) => Math.hypot(poses[16 * i + 12] - ici.x, poses[16 * i + 13] - ici.y, poses[16 * i + 14] - ici.z));
      for (const s of dessins) {
        const { dessin } = s, vues = [...ecarts.keys()].filter((i) => ecarts[i] >= s.deM && ecarts[i] < Math.min(s.aM, portee));
        const cle = vues.join();
        if (cle === s.vues) continue;
        s.vues = cle;
        vues.forEach((i, rang) => dessin.instanceMatrix.array.set(poses.subarray(16 * i, 16 * i + 16), 16 * rang));
        dessin.count = vues.length;
        dessin.visible = vues.length > 0;
        dessin.instanceMatrix.needsUpdate = true;
        if (dessin.visible) dessin.computeBoundingSphere();
        change = true;
      }
    }
    return change;
  };
}
