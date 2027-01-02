/** Les gestes sur la fermeture d'une arête de la scène : une porte et ses verrous, une croisée et ses volets. */
import { aDesVolets, croiseeOuverte, doorKey, verrouKey, verrousDeLArete, voletsKey, type Scene, type WallSeg, type WallSide } from './scene';
import { aretesA } from './wallIndex';
import { doorAt } from './gestesDePorte';

/** Ferme la porte de cette arête et remet ses verrous : une NOUVELLE Scène, la même sans porte. PUR. */
export function verrouillerLaPorte<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number): S {
  const seg = doorAt(scene, x, y, side, z);
  if (!seg) return scene;
  const { cle, verrous } = verrousDeLArete(seg);
  return { ...scene, flags: { ...scene.flags, [doorKey(x, y, side, z)]: false, ...Object.fromEntries(verrous.map((_, rang) => [verrouKey(cle, rang), true])) } };
}

/** Pose l'état des volets de l'arête (`aDesVolets`) : une NOUVELLE Scène, la même sans volets. PUR. */
export function poserLesVolets<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, ouverts: boolean): S {
  const seg = aretesA(scene, x, y, side, z).find(aDesVolets);
  return seg ? { ...scene, flags: { ...scene.flags, [voletsKey(seg.x, seg.y, seg.side, seg.z)]: ouverts } } : scene;
}

/** Ouvre ou ferme les volets de l'arête `seg` (`aDesVolets`). PUR (nouvelle Scène). MDG 56 l.168 */
export const basculerLesVolets = <S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, seg: WallSeg): S =>
  poserLesVolets(scene, seg.x, seg.y, seg.side, seg.z ?? 0, !croiseeOuverte(scene, seg));
