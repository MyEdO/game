import { sceneMetresPerTile } from '../../geometry/grid';
import type { Scene } from './scene';

type Point = { x: number; y: number };

/** Le passage du plan de la scène (cases) au plan relevé (mètres, `y` pour la profondeur `z`), et retour. */
export function reperesDuReleve(scene: Pick<Scene, 'metresPerTile' | 'origineDuReleve'>) {
  const mpc = sceneMetresPerTile(scene), { x: ox, z: oz } = scene.origineDuReleve ?? { x: 0, z: 0 };
  return {
    enReleve: ({ x, y }: Point): Point => ({ x: ox + x * mpc, y: oz + y * mpc }),
    enScene: ({ x, y }: Point): Point => ({ x: (x - ox) / mpc, y: (y - oz) / mpc }),
  };
}
