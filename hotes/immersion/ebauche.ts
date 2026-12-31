/** L'ÉBAUCHE d'un modèle : le même, réduit à quelques triangles, que l'œil voit au loin. MyEdO/game#7264 */
import { type BufferAttribute, BufferGeometry, type InterleavedBufferAttribute } from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { indexSerre } from './filDuDecor';

/** Un modèle garde cette part de ses triangles, et pas moins de `plancher`, sans que sa surface s'écarte de plus de `ecart` fois sa
 *  taille ; en deçà du double, il se dessine tel quel. */
export const EBAUCHE = { part: 0.12, plancher: 60, ecart: 0.03 };

const faites = new WeakMap<BufferGeometry, Map<number, Promise<BufferGeometry | null>>>();
/** L'ébauche de `geometrie`, à `ecart` au plus de sa taille, sur ses mêmes sommets, faite une fois ; aucune à un modèle déjà léger. */
export function ebaucheDe(geometrie: BufferGeometry, ecart = EBAUCHE.ecart): Promise<BufferGeometry | null> {
  const siennes = faites.get(geometrie) ?? faites.set(geometrie, new Map()).get(geometrie)!;
  return siennes.get(ecart) ?? siennes.set(ecart, reduire(geometrie, ecart)).get(ecart)!;
}
async function reduire(geometrie: BufferGeometry, ecart: number): Promise<BufferGeometry | null> {
  const index = geometrie.getIndex(), triangles = (index?.count ?? 0) / 3, voulus = Math.max(EBAUCHE.plancher, Math.ceil(triangles * EBAUCHE.part));
  if (!index || triangles < 2 * voulus) return null;
  await MeshoptSimplifier.ready;
  const position: BufferAttribute | InterleavedBufferAttribute = geometrie.getAttribute('position');
  const sommets = new Float32Array(3 * position.count);
  for (let i = 0; i < position.count; i++) sommets.set([position.getX(i), position.getY(i), position.getZ(i)], 3 * i);
  const [reduit] = MeshoptSimplifier.simplify(Uint32Array.from(index.array), sommets, 3, 3 * voulus, ecart, ['Permissive', 'Prune']);
  if (!reduit.length) return null;
  const ebauche = new BufferGeometry();
  for (const [nom, attribut] of Object.entries(geometrie.attributes)) ebauche.setAttribute(nom, attribut);
  ebauche.setIndex(indexSerre(reduit, position.count));
  return ebauche;
}
