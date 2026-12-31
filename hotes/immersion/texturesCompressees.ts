/** Les textures d'une ville lues compressées, comme la carte graphique les garde (`scripts/web/textures-compressees.mjs`) :
 *  quatre à huit fois moins de mémoire qu'une image décodée. MyEdO/game#7374 */
import {
  Color,
  type CompressedArrayTexture,
  type CompressedTexture,
  type DataTexture,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  type WebGLRenderer,
} from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

/** Les fils qui déplient les textures, chacun une instance du transcodeur. */
const FILS = 2;

/** Lit l'image à une adresse, compressée si la page la sert ainsi. */
export type LireUneImage = (adresse: string, fichier: string) => Promise<Texture>;

/** Les images décodées par le navigateur. */
export function imagesDecodees(): LireUneImage {
  const chargeur = new TextureLoader();
  return (adresse, fichier) => chargeur.loadAsync(`${adresse}/${fichier}`);
}

/** `texture` sans son niveau le plus fin : le quart de sa mémoire. */
export function sansSonPremierNiveau(texture: CompressedTexture): CompressedTexture {
  texture.mipmaps!.shift();
  const [{ width, height }] = texture.mipmaps!;
  Object.assign(texture.image, { width, height });
  return texture;
}

/** Les images que `rendu` montrera : celles des `compressees`, chacune avec sa couleur moyenne (`moyenneDe`), réduites sur un appareil `leger`, et les autres décodées ;
 *  `oublier` rend le transcodeur. */
export function imagesCompressees(rendu: WebGLRenderer, compressees: ReadonlyMap<string, string>, leger = false): { lire: LireUneImage; oublier: () => void } {
  const decodees = imagesDecodees(), chargeur = new KTX2Loader().setWorkerLimit(FILS).detectSupport(rendu);
  return {
    lire: async (adresse, fichier) => {
      const moyenne = compressees.get(fichier);
      if (moyenne === undefined) return decodees(adresse, fichier);
      const lue = await chargeur.loadAsync(`${adresse}/${fichier}.ktx2`), texture = rendreALEnvoi(leger ? sansSonPremierNiveau(lue) : lue);
      texture.userData.moyenne = moyenne;
      return texture;
    },
    oublier: () => chargeur.dispose(),
  };
}

/** Les octets de `texture`, envoyés à la carte graphique, ne se gardent pas. */
export function rendreALEnvoi<T extends CompressedTexture | CompressedArrayTexture | DataTexture>(texture: T): T {
  texture.onUpdate = () => { for (const niveau of [texture.image, ...texture.mipmaps ?? []]) (niveau as unknown as { data: unknown }).data = null; };
  return texture;
}

/** La même image que `texture` à un autre motif, `repetition` fois dans l'étendue d'une unité : une seule sur la carte graphique, déjà
 *  envoyée ou non. */
export function auMotif(texture: Texture, repetition: number): Texture {
  const { version } = texture.source, autre = texture.clone();
  Object.assign(texture.source, { version });
  autre.onUpdate = texture.onUpdate;
  autre.repeat.setScalar(repetition);
  return autre;
}

/** La couleur moyenne de l'image de `texture`, relue si elle est décodée. */
export function moyenneDe({ userData, image }: Texture): Color {
  if (typeof userData.moyenne === 'string') return new Color(userData.moyenne);
  const toile = document.createElement('canvas');
  toile.width = toile.height = 16;
  const c = toile.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image as CanvasImageSource, 0, 0, 16, 16);
  const { data } = c.getImageData(0, 0, 16, 16), somme = new Color(0, 0, 0), un = new Color();
  for (let i = 0; i < data.length; i += 4) somme.add(un.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, SRGBColorSpace));
  return somme.multiplyScalar(4 / data.length);
}
