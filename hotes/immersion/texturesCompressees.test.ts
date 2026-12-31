import { describe, expect, it } from 'vitest';
import { CompressedTexture, RGBA_BPTC_Format, Texture } from 'three';
import { pileCompressee } from './matiereDuSol';
import { auMotif, rendreALEnvoi, sansSonPremierNiveau } from './texturesCompressees';

/** Une image compressée de `cote` texels, chaque niveau empli de `valeur`. */
const compressee = (cote: number, valeur: number) => {
  const niveaux = Array.from({ length: Math.log2(cote) + 1 }, (_, i) => {
    const c = cote >> i, blocs = Math.ceil(c / 4) ** 2;
    return { data: new Uint8Array(16 * blocs).fill(valeur), width: c, height: c };
  });
  return new CompressedTexture(niveaux as unknown as ImageData[], cote, cote, RGBA_BPTC_Format);
};

describe('auMotif', () => {
  it('change le motif sans renvoyer l’image à la carte graphique', () => {
    const image = new Texture();
    image.needsUpdate = true;
    const { version } = image.source, autre = auMotif(image, 3);
    expect(autre.source).toBe(image.source);
    expect(image.source.version).toBe(version);
    expect(autre.version).toBeGreaterThan(0);
    expect([autre.repeat.x, autre.repeat.y, image.repeat.x]).toEqual([3, 3, 1]);
  });
  it('rend les octets, que l’image ou son autre motif soit envoyé le premier', () => {
    const image = rendreALEnvoi(compressee(8, 1)), autre = auMotif(image, 2);
    autre.onUpdate!(autre);
    expect(image.mipmaps!.map((n) => n.data)).toEqual([null, null, null, null]);
  });
});

describe('sansSonPremierNiveau', () => {
  it('laisse à un appareil léger une image de moitié moins de côté', () => {
    const image = sansSonPremierNiveau(compressee(8, 1));
    expect([image.image.width, image.image.height, image.mipmaps!.map((n) => n.width)]).toEqual([4, 4, [4, 2, 1]]);
  });
});

describe('pileCompressee', () => {
  it('range les images par couche, à chaque niveau', () => {
    const pile = pileCompressee([compressee(8, 1), compressee(8, 2)]);
    expect([pile.image.width, pile.image.height, pile.image.depth]).toEqual([8, 8, 2]);
    expect(pile.mipmaps!.map((n) => n.width)).toEqual([8, 4, 2, 1]);
    expect([...pile.mipmaps![1].data as unknown as Uint8Array]).toEqual([...Array(16).fill(1), ...Array(16).fill(2)]);
  });
  it('refuse des images de côtés différents', () => {
    expect(() => pileCompressee([compressee(16, 1), compressee(8, 2)])).toThrow('16, 8');
  });
});
