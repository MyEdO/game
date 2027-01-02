/** L'ÉBAUCHE d'un modèle : le même, réduit à quelques triangles, que l'œil voit au loin. MyEdO/game#7264 */
import { BufferAttribute, BufferGeometry, type InterleavedBufferAttribute } from 'three';
import { aTourDeRole, filsDeFront, interroger } from '../kit/filDeTravail';
import { indexSerre } from './filDuDecor';
import { type DemandeDeReduction, reduire } from './reduction';

/** Un modèle garde cette part de ses triangles, et pas moins de `plancher`, sans que sa surface s'écarte de plus de `ecart` fois sa
 *  taille ; en deçà du double, il se dessine tel quel. */
export const EBAUCHE = { part: 0.12, plancher: 60, ecart: 0.03 };

/** Les fils qui réduisent, au plus. */
const FILS = 2;
let ailleurs: ((demande: DemandeDeReduction) => Promise<Uint32Array>) | undefined;
/** `reduire`, dans l'un des fils de la page. */
function reduireAilleurs(demande: DemandeDeReduction): Promise<Uint32Array> {
  if (typeof Worker === 'undefined') return reduire(demande);
  ailleurs ??= aTourDeRole(Array.from({ length: filsDeFront(FILS) }, () => interroger<DemandeDeReduction, Uint32Array>(new Worker(new URL('./filDesEbauches.ts', import.meta.url), { type: 'module' }), 'Un modèle n’a pas pu se réduire.',
    undefined, ({ index, sommets }) => [index.buffer as ArrayBuffer, sommets.buffer as ArrayBuffer])));
  return ailleurs(demande);
}

const faites = new WeakMap<BufferGeometry, Map<number, Promise<BufferGeometry | null>>>();
/** L'ébauche de `geometrie`, à `ecart` au plus de sa taille, sur ses mêmes sommets, faite une fois ; aucune à un modèle déjà léger. */
export function ebaucheDe(geometrie: BufferGeometry, ecart = EBAUCHE.ecart): Promise<BufferGeometry | null> {
  const siennes = faites.get(geometrie) ?? faites.set(geometrie, new Map()).get(geometrie)!;
  return siennes.get(ecart) ?? siennes.set(ecart, ebaucher(geometrie, ecart)).get(ecart)!;
}
async function ebaucher(geometrie: BufferGeometry, ecart: number): Promise<BufferGeometry | null> {
  const index = geometrie.getIndex(), triangles = (index?.count ?? 0) / 3, voulus = Math.max(EBAUCHE.plancher, Math.ceil(triangles * EBAUCHE.part));
  if (!index || triangles < 2 * voulus) return null;
  const position: BufferAttribute | InterleavedBufferAttribute = geometrie.getAttribute('position');
  const sommets = new Float32Array(3 * position.count);
  if (position instanceof BufferAttribute && position.itemSize === 3 && !position.normalized && position.array instanceof Float32Array) sommets.set(position.array);
  else for (let i = 0; i < position.count; i++) {
    sommets[3 * i] = position.getX(i);
    sommets[3 * i + 1] = position.getY(i);
    sommets[3 * i + 2] = position.getZ(i);
  }
  const reduit = await reduireAilleurs({ index: Uint32Array.from(index.array), sommets, voulus, ecart });
  if (!reduit.length) return null;
  const ebauche = new BufferGeometry();
  for (const [nom, attribut] of Object.entries(geometrie.attributes)) ebauche.setAttribute(nom, attribut);
  ebauche.setIndex(indexSerre(reduit, position.count));
  return ebauche;
}
