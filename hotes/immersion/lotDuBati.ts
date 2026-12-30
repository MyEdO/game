import { BufferAttribute, BufferGeometry, type Material, Mesh } from 'three';
import { estUneVitre, type LotDeBati } from '../../src/noyau/index';

function rendreSonTableau(this: BufferAttribute) { (this as { array: unknown }).array = null; }

/** Un lot de l'atelier a déjà ses couleurs linéaires et ses coordonnées dans son repère de pose. Envoyé à la carte graphique, il rend
 *  les siennes : un lot ne se garde jamais deux fois. */
export async function maillageDuLot(lot: LotDeBati, matiere: (nom: string, dedans?: boolean) => Promise<Material>) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(lot.positions, 3));
  g.setAttribute('normal', new BufferAttribute(lot.normales, 4, true));
  g.setAttribute('uv', new BufferAttribute(lot.uv, 2));
  g.setAttribute('color', new BufferAttribute(lot.couleurs, 3, true));
  if (lot.usures) g.setAttribute('usure', new BufferAttribute(lot.usures, 4, true));
  g.setIndex(new BufferAttribute(lot.indices, 1));
  g.computeBoundingSphere();
  for (const a of [...Object.values(g.attributes) as BufferAttribute[], g.index!]) a.onUpload(rendreSonTableau);
  const o = new Mesh(g, await matiere(lot.mat, lot.portee === 'dedans'));
  o.castShadow = !estUneVitre(lot.mat) && lot.mat !== 'street';
  o.receiveShadow = true;
  return o;
}
