import { type BufferAttribute, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { enDixBits, maillageDuLot } from './lotDuBati';

it('un lot envoyé à la carte graphique rend sa mémoire, et garde ce que son dessin demande', async () => {
  const { geometry: g } = await maillageDuLot({
    tranche: 0, portee: 'loin', mat: 'oak', positions: Float32Array.of(0, 0, 0, 2, 0, 0, 0, 2, 0), normales: new Int8Array(12), couleurs: new Uint16Array(9),
    uv: new Float32Array(6), usures: new Uint8Array(12), indices: Uint16Array.of(0, 1, 2),
  }, () => Promise.resolve(new MeshBasicMaterial()));
  const attributs = [...Object.values(g.attributes) as BufferAttribute[], g.index!];
  expect(attributs).toHaveLength(6);
  for (const a of attributs) a.onUploadCallback();
  expect(attributs.map((a) => [a.array, a.count])).toEqual([3, 3, 3, 3, 3, 3].map((n) => [null, n]));
  expect(g.boundingSphere!.radius).toBeCloseTo(Math.SQRT2);
});

it('une couleur tient en quatre octets, le rouge aux dix bits de poids faible, opaque', () => {
  const [rouge, gris] = enDixBits(Uint16Array.of(65535, 0, 0, 32768, 32768, 32768));
  expect([rouge, gris].map((c) => [c & 1023, (c >>> 10) & 1023, (c >>> 20) & 1023, c >>> 30])).toEqual([[1023, 0, 0, 3], [512, 512, 512, 3]]);
});
