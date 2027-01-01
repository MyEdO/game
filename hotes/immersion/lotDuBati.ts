import { BufferAttribute, BufferGeometry, type InterleavedBuffer, InterleavedBufferAttribute, type Material, Mesh } from 'three';
import { estUneVitre, type LotDeBati } from '../../src/noyau/index';

function rendreSonTableau(this: BufferAttribute | InterleavedBuffer) { (this as { array: unknown }).array = null; }

/** Envoyée à la carte graphique, `geometrie` rend ses tableaux : elle ne se garde jamais deux fois. Plus rien ne doit les lire. */
export function rendreSesTableaux(geometrie: BufferGeometry) {
  if (!geometrie.boundingSphere) geometrie.computeBoundingSphere();
  for (const a of [...Object.values(geometrie.attributes), geometrie.index]) if (a) (a instanceof InterleavedBufferAttribute ? a.data : a).onUpload(rendreSonTableau);
}

/** Des couleurs de trois canaux sur seize bits en quatre : aucune carte graphique ne lit six octets par sommet, le navigateur en
 *  garderait une copie convertie. */
function enQuatreCanaux(couleurs: Uint16Array): Uint16Array {
  const quatre = new Uint16Array(couleurs.length / 3 * 4).fill(0xffff);
  for (let i = 0, j = 0; i < couleurs.length; i += 3, j += 4) { quatre[j] = couleurs[i]; quatre[j + 1] = couleurs[i + 1]; quatre[j + 2] = couleurs[i + 2]; }
  return quatre;
}

/** Des couleurs de trois canaux sur seize bits, chacune en quatre octets : dix bits par canal. */
export function enDixBits(couleurs: Uint16Array): Uint32Array {
  const serrees = new Uint32Array(couleurs.length / 3), dix = (v: number) => Math.round(v * 1023 / 65535);
  for (let i = 0; i < serrees.length; i++) serrees[i] = dix(couleurs[3 * i]) | (dix(couleurs[3 * i + 1]) << 10) | (dix(couleurs[3 * i + 2]) << 20) | (3 << 30);
  return serrees;
}

/** Un lot de l'atelier a déjà ses couleurs linéaires et ses coordonnées dans son repère de pose. */
export async function maillageDuLot(lot: LotDeBati, matiere: (nom: string, dedans?: boolean) => Promise<Material>) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(lot.positions, 3));
  g.setAttribute('normal', new BufferAttribute(lot.normales, 4, true));
  g.setAttribute('uv', new BufferAttribute(lot.uv, 2));
  g.setAttribute('color', new BufferAttribute(enQuatreCanaux(lot.couleurs), 4, true));
  if (lot.usures) g.setAttribute('usure', new BufferAttribute(lot.usures, 4, true));
  g.setIndex(new BufferAttribute(lot.indices, 1));
  rendreSesTableaux(g);
  const o = new Mesh(g, await matiere(lot.mat, lot.portee === 'dedans'));
  o.castShadow = !estUneVitre(lot.mat) && lot.mat !== 'street';
  o.receiveShadow = true;
  return o;
}
