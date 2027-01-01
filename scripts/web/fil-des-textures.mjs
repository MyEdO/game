/** Un fil de `textures-compressees.mjs` : il compresse les images qu'on lui nomme, première ligne en bas comme une texture `three` lue
 *  d'une image, à `cote` au plus, ou juste pour un `sol`, puis à la `part` de ce côté. #7374 */
import { parentPort } from 'node:worker_threads'
import { encodeToKTX2 } from 'ktx2-encoder'
import sharp from 'sharp'

parentPort.on('message', async ({ source, tache: { mesure, cote, sol, part = 1, ...reglage } }) => {
  const { width, height } = await sharp(source).metadata(), [large, haut] = [width, height].map((c) => Math.max(1, part * (sol ? cote : Math.min(cote, c))))
  const { data, info } = await sharp(source).flip().resize({ width: large, height: haut, fit: 'fill' }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  parentPort.postMessage(await encodeToKTX2(new Uint8Array(data), {
    ...reglage, isUASTC: false, generateMipmap: true, isNormalMap: mesure, isPerceptual: !mesure, isSetKTX2SRGBTransferFunc: !mesure,
    imageDecoder: async () => ({ data: new Uint8Array(data), width: info.width, height: info.height }),
  }))
})
