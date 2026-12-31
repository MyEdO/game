import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
    assert.deepEqual(Object.keys(provenance).filter((nom) => nom.endsWith('.ktx2')), ['mur.neutre.jpg.ktx2', 'mur.normale.jpg.ktx2', 'oakN.webp.ktx2', 'terrain--boue.jpg.ktx2'])
    assert.deepEqual([provenance['mur.neutre.jpg.ktx2'].moyenne, existsSync(join(dossier, 'mur.neutre.jpg'))], ['#808080', false])
    const lue = (nom) => read(readFileSync(join(dossier, `${nom}.ktx2`)))
    assert.deepEqual([lue('mur.neutre.jpg').pixelWidth, lue('mur.neutre.jpg').levels.length], [64, 7])
    assert.equal(lue('terrain--boue.jpg').pixelWidth, 1024)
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
