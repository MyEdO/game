/** La réduction d'un maillage à quelques triangles, sur ses mêmes sommets. MyEdO/game#7264 */
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

/** `index` ramené vers `voulus` triangles, sans que la surface s'écarte de plus de `ecart` fois sa taille. */
export interface DemandeDeReduction { index: Uint32Array; sommets: Float32Array; voulus: number; ecart: number }

export async function reduire({ index, sommets, voulus, ecart }: DemandeDeReduction): Promise<Uint32Array> {
  await MeshoptSimplifier.ready;
  return MeshoptSimplifier.simplify(index, sommets, 3, 3 * voulus, ecart, ['Permissive', 'Prune'])[0];
}
