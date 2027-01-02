/** LES LANTERNES QUI BRÛLENT : une carte de la ville, lue des matières comme des lampes, dit où une lanterne du dehors est allumée. MyEdO/game#8168 */
import { DataTexture, NearestFilter, RedFormat, RepeatWrapping } from 'three';

/** Le côté (m) de la carte, qui se répète au-delà ; une case fait un mètre. */
const COTE_M = 1024;
/** Le rayon (m) du verre d'une lanterne. */
const VERRE_M = 0.35;
const ALLUMEE = 255;

/** Un point de la scène (m). */
interface Lieu { x: number; z: number }

const carte = (cote: number, valeur: number) => {
  const texture = new DataTexture(new Uint8Array(cote * cote).fill(valeur), cote, cote, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
};
/** La carte où chaque lanterne brûle : nul n'en répond. */
export const toutesAllumees = () => carte(1, ALLUMEE);

const caseDe = (v: number, cote: number) => ((Math.floor(v) % cote) + cote) % cote;
const donnees = ({ image }: DataTexture) => ({ octets: image.data as Uint8Array, cote: image.width });

/** La carte où ne brûlent pas les lanternes des `lieux`. */
export function carteDesLanternes(lieux: readonly Lieu[]): DataTexture {
  const neuve = carte(COTE_M, ALLUMEE), { octets } = donnees(neuve);
  for (const { x, z } of lieux) for (const dx of [-VERRE_M, VERRE_M]) for (const dz of [-VERRE_M, VERRE_M]) octets[caseDe(z + dz, COTE_M) * COTE_M + caseDe(x + dx, COTE_M)] = 0;
  return neuve;
}
/** Ce qui luit dehors au point donné brûle-t-il, selon la carte ? */
export function brule(texture: DataTexture, { x, z }: Lieu): boolean {
  const { octets, cote } = donnees(texture);
  return octets[caseDe(z, cote) * cote + caseDe(x, cote)] > 0;
}
/** La même question en GLSL, au point `lieu` de la scène (m). */
export const LANTERNES = `uniform sampler2D lanternes;float lanterneAllumee(vec2 lieu){return texture2D(lanternes,lieu/${COTE_M}.).r;}`;
