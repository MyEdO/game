// Le contrat de sortie de `pixels.mjs` devant celui de `rendre.mjs` (#5750) : l'outil est lancé pour de vrai, le rendu
// d'un écran remplacé par un module préchargé (`NODE_OPTIONS`) ; ses listes (`--ecrans`, `--formats`) restent les vraies.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CODE_RELEVE_NON_VIDE } from '../guards/lib/codesDeSortie.mjs'

const PIXELS = fileURLToPath(new URL('pixels.mjs', import.meta.url))
const ECRAN = 'butin'

/** `pixels.mjs <...args>` sur l'écran `ECRAN`, le rendu de `rendre.mjs` remplacé par `corps` (`sortie` : le PNG demandé). */
function pixels(corps, mode) {
  const dossier = mkdtempSync(join(tmpdir(), 'pixels-'))
  try {
    const module = join(dossier, 'rendu.mjs')
    writeFileSync(module, `import { writeFileSync } from 'node:fs'
const [, script, ecran, sortie] = process.argv
if (/rendre\\.mjs$/.test(script ?? '') && !ecran.startsWith('--')) { ${corps} }\n`)
    const rendu = join(dossier, 'rendu')
    const args = mode === '--reference' ? [mode, rendu] : [mode, join(dossier, 'reference'), '--sortie', rendu]
    const r = spawnSync(process.execPath, [PIXELS, ...args, '--ecran', ECRAN], { encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: `--import=${pathToFileURL(module)}` } })
    const releves = join(rendu, '16x9', 'releves.json')
    return { code: r.status, sortie: `${r.stdout}${r.stderr}`, releves: existsSync(releves) ? JSON.parse(readFileSync(releves, 'utf8')) : null }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}
const RELEVE = `console.log('ouvert erreurs 0 '); console.log('{"hors":["x"]}'); `
const PNG = `writeFileSync(sortie.replace(/\\.png$/, '-ouvert.png'), ''); `

for (const mode of ['--reference', '--comparer']) {
  test(`${mode} : un rendu qui lève sort en code non nul, avec son message`, () => {
    const { code, sortie, releves } = pixels("throw new Error('navigateur refusé')", mode)
    assert.notEqual(code, 0, sortie)
    assert.match(sortie, /butin 16:9 : code 1\n[\s\S]*navigateur refusé/)
    assert.equal(releves, null)
  })
}

test('un rendu qui lève après un relevé non vide reste un plantage', () => {
  const { code, sortie } = pixels(`${PNG}${RELEVE}process.exitCode = ${CODE_RELEVE_NON_VIDE}; throw new Error('second état')`, '--reference')
  assert.notEqual(code, 0, sortie)
  assert.match(sortie, /second état/)
})

test('un relevé non vide allé à son terme passe, son relevé gardé', () => {
  const { code, sortie, releves } = pixels(`${PNG}${RELEVE}process.exit(${CODE_RELEVE_NON_VIDE})`, '--reference')
  assert.equal(code, 0, sortie)
  assert.deepEqual(releves, { 'butin/ouvert': { hors: ['x'] } })
})

test('un rendu sans aucun état, ou un état relevé sans PNG, est refusé', () => {
  assert.match(pixels('process.exit(0)', '--reference').sortie, /butin 16:9 : aucun état rendu/)
  const { code, sortie } = pixels(`${RELEVE}process.exit(0)`, '--reference')
  assert.notEqual(code, 0, sortie)
  assert.match(sortie, /relevé sans PNG, butin-ouvert\.png/)
})
