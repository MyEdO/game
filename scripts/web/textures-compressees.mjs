// Les textures d'une page construite, compressées pour la carte graphique (KTX2, ETC1S) : chacune déposée à la place de son image sous
// `<fichier>.ktx2`, que la `provenance.json` déposée nomme avec sa couleur moyenne (`hotes/immersion/texturesCompressees.ts`), et de
// moitié moins de côté sous `legeres/`, pour un appareil à court de mémoire graphique.
// Une image décodée occupe quatre à huit fois plus de mémoire. Chacune se garde sous `node_modules/.cache/textures-compressees/`, au
// nom de ses octets et du réglage qui la compresse. MyEdO/game#7374
// Une page au poids compté (`ensacher-une-visite.mjs`) dit combien de Mo ses textures compressées y prennent au plus : celles des sols,
// qui s'empilent toutes ensemble, puis celles qui soulagent le plus la carte graphique à poids égal ; les autres restent des images.
// Usage : node scripts/web/textures-compressees.mjs dist/<page>/textures [Mo]
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { Color, SRGBColorSpace } from 'three'
import { repartir } from './fils.mjs'

const CACHE = fileURLToPath(new URL('../../node_modules/.cache/textures-compressees', import.meta.url))
const FIL = new URL('./fil-des-textures.mjs', import.meta.url)

/** Les images qui portent une direction ou une mesure, et non une couleur : reliefs et cartes ARM (`hotes/immersion/matieres.ts`). */
const DE_MESURE = /\.(?:normale|arm)\.jpg$|[NA]\.webp$/
/** Ce que dépose la compression : un changement de ce réglage la refait. */
const REGLAGE = { qualityLevel: 200, compressionLevel: 1 }
/** Le dossier des mêmes textures, de moitié moins de côté. */
const LEGERES = 'legeres'
/** Le côté (px) le plus grand d'une image, et celui de tout sol : la page les empile (`hotes/immersion/matiereDuSol.ts`). */
const COTE = 1024

/** La couleur moyenne de l'image `source`, que la page ne peut plus lire d'une texture compressée. */
async function moyenneDe(source) {
  const pixels = await sharp(source).resize({ width: 16, height: 16, fit: 'fill' }).toColourspace('srgb').removeAlpha().raw().toBuffer()
  const somme = new Color(0, 0, 0), un = new Color()
  for (let i = 0; i < pixels.length; i += 3) somme.add(un.setRGB(pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255, SRGBColorSpace))
  return `#${somme.multiplyScalar(3 / pixels.length).getHexString()}`
}

/** Ce qui nomme l'image `source` compressée selon `tache`. */
const sommeDe = (tache, source) => createHash('sha256').update(JSON.stringify(tache)).update(readFileSync(source)).digest('hex')

/** Les `images` qui tiennent, compressées, en `place` octets. */
async function choisir(images, place) {
  const pesees = await Promise.all(images.map(async (image) => {
    const poids = statSync(image.range).size + statSync(image.legere).size, { width, height } = await sharp(image.source).metadata()
    return { image, poids, rang: image.sol ? Infinity : (width * height) / poids }
  }))
  let reste = place
  return pesees.sort((a, b) => (a.rang === b.rang ? 0 : b.rang - a.rang)).filter(({ poids }) => reste >= 0 && (reste -= poids) >= 0).map(({ image }) => image)
}

/** Compresse les textures du dossier `dossier`, gardées sous `cache`, et les nomme à sa `provenance.json` ; celles qui ne tiennent pas en
 *  `place` octets restent des images. */
export async function compresserLesTextures(dossier, cache = CACHE, place = Infinity) {
  const liste = join(dossier, 'provenance.json'), provenance = JSON.parse(readFileSync(liste, 'utf8'))
  const images = Object.keys(provenance).filter((nom) => /\.(?:jpg|webp)$/.test(nom)).map((nom) => {
    const source = join(dossier, nom), entiere = { ...REGLAGE, mesure: DE_MESURE.test(nom), cote: COTE, sol: nom.startsWith('terrain--') }, reduite = { ...entiere, part: 1 / 2 }
    const range = join(cache, `${sommeDe(entiere, source)}.ktx2`), legere = join(cache, `${sommeDe(reduite, source)}.ktx2`)
    return { nom, source, range, legere, sol: entiere.sol, taches: [{ source, range, tache: entiere }, { source, range: legere, tache: reduite }] }
  })
  mkdirSync(cache, { recursive: true })
  const gardees = new Set(images.flatMap(({ range, legere }) => [basename(range), basename(legere)]))
  for (const f of readdirSync(cache)) if (!gardees.has(f)) rmSync(join(cache, f), { force: true })
  await repartir({
    module: FIL, nombre: availableParallelism(), options: { stdout: true }, taches: images.flatMap(({ taches }) => taches).filter(({ range }) => !existsSync(range)),
    recevoir: ({ range }, octets) => {
      writeFileSync(`${range}.${process.pid}`, octets)
      renameSync(`${range}.${process.pid}`, range)
    },
  })
  const choisies = await choisir(images, place)
  mkdirSync(join(dossier, LEGERES), { recursive: true })
  for (const { nom, source, range, legere } of choisies) {
    provenance[`${nom}.ktx2`] = { ...provenance[nom], sha256: createHash('sha256').update(readFileSync(range)).digest('hex'), moyenne: await moyenneDe(source) }
    copyFileSync(range, `${source}.ktx2`)
    copyFileSync(legere, join(dossier, LEGERES, `${nom}.ktx2`))
    rmSync(source)
  }
  writeFileSync(liste, JSON.stringify(provenance))
  return choisies.length
}

if (import.meta.main) {
  const dossier = process.argv[2] && resolve(process.argv[2])
  if (!dossier) {
    console.error('Usage : node scripts/web/textures-compressees.mjs dist/<page>/textures [Mo]')
    process.exit(2)
  }
  console.log(`[textures] ${await compresserLesTextures(dossier, CACHE, process.argv[3] ? 1e6 * Number(process.argv[3]) : undefined)} texture(s) compressée(s) dans ${dossier}`)
}
