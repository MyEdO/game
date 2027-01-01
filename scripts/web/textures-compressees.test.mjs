import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createContext, runInContext } from 'node:vm'
import sharp from 'sharp'
import { read } from 'three/examples/jsm/libs/ktx-parse.module.js'
import { sansEvaluation } from './complements.mjs'
import { compresserLesTextures } from './textures-compressees.mjs'

const TRANSCODEUR = join(import.meta.dirname, '../../node_modules/three/examples/jsm/libs/basis/basis_transcoder')
/** BC7 opaque (`transcoder_texture_format`), en blocs de 16 octets. */
const BC7 = 6
/** Les fonctions de transfert d'un KTX2 (`khr_df_transfer_e`). */
const LINEAIRE = 1, SRGB = 2

test('chaque image d’une page reçoit sa texture compressée, que la provenance déposée nomme', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'textures-'))
  try {
    const grise = sharp({ create: { width: 64, height: 64, channels: 3, background: '#808080' } })
    for (const nom of ['mur.neutre.jpg', 'mur.normale.jpg']) await grise.clone().jpeg().toFile(join(dossier, nom))
    await grise.clone().jpeg().toFile(join(dossier, 'terrain--boue.jpg'))
    await grise.clone().webp().toFile(join(dossier, 'oakN.webp'))
    writeFileSync(join(dossier, 'provenance.json'), JSON.stringify({ 'mur.neutre.jpg': {}, 'mur.normale.jpg': {}, 'oakN.webp': {}, 'terrain--boue.jpg': {}, 'sky.png': {} }))
    assert.equal(await compresserLesTextures(dossier, join(dossier, 'cache')), 4)
    const provenance = JSON.parse(readFileSync(join(dossier, 'provenance.json'), 'utf8'))
    assert.deepEqual(Object.keys(provenance).filter((nom) => nom.endsWith('.ktx2')).sort(), ['mur.neutre.jpg.ktx2', 'mur.normale.jpg.ktx2', 'oakN.webp.ktx2', 'terrain--boue.jpg.ktx2'])
    assert.deepEqual([provenance['mur.neutre.jpg.ktx2'].moyenne, existsSync(join(dossier, 'mur.neutre.jpg'))], ['#808080', false])
    const lue = (nom) => read(readFileSync(join(dossier, `${nom}.ktx2`)))
    assert.deepEqual([lue('mur.neutre.jpg').pixelWidth, lue('mur.neutre.jpg').levels.length], [64, 7])
    assert.deepEqual(['terrain--boue.jpg', 'legeres/terrain--boue.jpg', 'legeres/mur.neutre.jpg'].map((nom) => lue(nom).pixelWidth), [1024, 512, 32])
    assert.deepEqual(['mur.neutre.jpg', 'mur.normale.jpg', 'oakN.webp'].map((nom) => lue(nom).dataFormatDescriptor[0].transferFunction), [SRGB, LINEAIRE, LINEAIRE])

    // Le transcodeur déposé la déplie là où l'évaluation de texte est refusée.
    const page = createContext({ console, performance, WebAssembly }, { codeGeneration: { strings: false, wasm: true } })
    runInContext(`${sansEvaluation(readFileSync(`${TRANSCODEUR}.js`, 'utf8'))};globalThis.BASIS = BASIS`, page)
    const basis = await page.BASIS({ wasmBinary: readFileSync(`${TRANSCODEUR}.wasm`) })
    basis.initializeBasis()
    const image = new basis.KTX2File(new Uint8Array(readFileSync(join(dossier, 'mur.neutre.jpg.ktx2'))))
    assert.ok(image.isValid() && image.startTranscoding())
    const octets = new Uint8Array(image.getImageTranscodedSizeInBytes(0, 0, 0, BC7))
    assert.equal(octets.length, 64 * 64)
    assert.ok(image.transcodeImage(octets, 0, 0, 0, BC7, 0, -1, -1))
    assert.ok(octets.some((o) => o))
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('une place comptée va aux sols, puis aux textures les plus légères pour leur taille ; les autres restent des images', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'textures-')), [dossier, autre, cache] = ['comptee', 'libre', 'cache'].map((nom) => join(racine, nom))
  try {
    mkdirSync(dossier)
    const unie = (cote) => sharp({ create: { width: cote, height: cote, channels: 3, background: '#808080' } }).jpeg()
    await unie(64).toFile(join(dossier, 'terrain--boue.jpg'))
    await unie(16).toFile(join(dossier, 'petite.jpg'))
    await unie(256).toFile(join(dossier, 'grande.jpg'))
    const liste = join(dossier, 'provenance.json')
    writeFileSync(liste, JSON.stringify({ 'petite.jpg': {}, 'grande.jpg': {}, 'terrain--boue.jpg': {} }))
    cpSync(dossier, autre, { recursive: true })
    await compresserLesTextures(autre, cache)
    const place = ['terrain--boue.jpg', 'grande.jpg'].reduce((somme, nom) => somme + statSync(join(autre, `${nom}.ktx2`)).size + statSync(join(autre, 'legeres', `${nom}.ktx2`)).size, 0)
    assert.equal(await compresserLesTextures(dossier, cache, place), 2)
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(liste, 'utf8'))).filter((nom) => nom.endsWith('.ktx2')).sort(), ['grande.jpg.ktx2', 'terrain--boue.jpg.ktx2'])
    assert.ok(existsSync(join(dossier, 'petite.jpg')))
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
