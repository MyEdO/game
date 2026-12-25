import type { SourceDeDes } from '../engine/dice';
import { sourceAuxFaces } from './rollSeam';

/** Ce que rend `naitre` quand chaque dé qu'il demande tombe sur `face` de ses faces. #7589 */
export function neAuxFaces<T>(face: (sides: number) => number, naitre: (des: SourceDeDes) => T): T {
  const { des, jets } = sourceAuxFaces(new Map());
  naitre(des);
  return naitre(sourceAuxFaces(new Map(jets().map(({ cle, spec: { n, sides } }) => [cle, n * face(sides)]))).des);
}
