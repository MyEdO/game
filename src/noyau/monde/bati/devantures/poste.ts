/** Ce que tiennent les gestes d'une devanture : l'atelier du bâti, sa menuiserie et ses appliques. */
import type { Scene } from '../../scene';
import type { AtelierDeBati } from '../atelier';
import type { poseDesAppliques } from '../appliques';
import type { Menuiserie } from '../menuiserie';

export interface PosteDesDevantures {
  atelier: AtelierDeBati;
  menuiserie: Menuiserie;
  appliques: ReturnType<typeof poseDesAppliques>;
  /** Les barreaux du côté qu'on pose. */
  grilles: readonly { x: number; y: number; w: number; h: number }[];
}
export type SceneDuReleve = Pick<Scene, 'metresPerTile' | 'origineDuReleve'>;
