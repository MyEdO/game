// Mesure des exports morts sur des dépôts forgés (le dépôt réel est mesuré par `npm run deps:exports`), et la config
// knip des bancs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { listerArbre } from '../guards/lib/lister.mjs'
import { join } from 'node:path'
import { mesurerExports, REPO, retenu } from './exports-morts.mjs'

const CONFIG = JSON.parse(readFileSync(join(REPO, 'knip.json'), 'utf8'))
test('bibliothèques de banc : toutes project/non-entry, CLI banc-pre-commit entry', () => {
  const bibliotheques = listerArbre(join(REPO, 'scripts/test/lib'), { filtre: (rel) => rel.endsWith('.mjs') })
  assert.ok(bibliotheques.length > 0)
  for (const rel of [...bibliotheques, 'bibliotheque-suivante.mjs']) {
    const file = `scripts/test/lib/${rel}`
    assert.equal(retenu(file, CONFIG.project), true, file)
    assert.equal(retenu(file, CONFIG.entry), false, file)
  }
  const cli = 'scripts/test/banc-pre-commit.mjs'
  assert.ok(existsSync(join(REPO, cli)), cli)
  assert.equal(retenu(cli, CONFIG.entry), true)
})
test('bibliothèque hors entry : export consommé vert, export mort nommé par deps:exports', () => {
  const racine = mkdtempSync(join(tmpdir(), 'knip-banc-'))
  try {
    mkdirSync(join(racine, 'scripts/test/lib'), { recursive: true })
    writeFileSync(join(racine, 'package.json'), JSON.stringify({ type: 'module' }))
    writeFileSync(join(racine, 'knip.json'), JSON.stringify({ entry: CONFIG.entry, project: CONFIG.project, ignoreExportsUsedInFile: true }))
    writeFileSync(join(racine, 'scripts/consommateur.mjs'), "import { vivant } from './test/lib/banc.mjs'; console.log(vivant)")
    const source = join(racine, 'scripts/test/lib/banc.mjs')
    writeFileSync(source, 'export const vivant = 1')
    assert.deepEqual(mesurerExports(racine).counts, {})
    writeFileSync(source, 'export const vivant = 1; export const mort = 2')
    assert.deepEqual(mesurerExports(racine).counts, { 'scripts/test/lib/banc.mjs': ['mort'] })
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('le graphe signale la lecture qui fait d’un module une entrée et accepte la commande déclarée', () => {
  const racine = mkdtempSync(join(tmpdir(), 'knip-lecture-'))
  try {
    mkdirSync(join(racine, 'src'))
    mkdirSync(join(racine, 'node_modules'))
    writeFileSync(join(racine, 'package.json'), JSON.stringify({ type: 'module' }))
    writeFileSync(join(racine, 'knip.json'), JSON.stringify({ entry: [...CONFIG.entry, 'src/commande.ts'], project: CONFIG.project }))
    writeFileSync(join(racine, 'src/module.ts'), 'export const vivant = 1; export const mort = 2; export type TypeMort = string')
    writeFileSync(join(racine, 'src/commande.ts'), 'console.log("commande")')
    const lecteur = join(racine, 'src/lecture.test.ts')
    const lire = (adresse) => [
      "import { readFileSync } from 'node:fs'",
      "import { resolve } from 'node:path'",
      "import { spawnSync } from 'node:child_process'",
      "import { vivant } from './module.ts'",
      "spawnSync(process.execPath, [new URL('./commande.ts', import.meta.url).pathname])",
      `console.log(vivant, readFileSync(${adresse}, 'utf8'))`,
    ].join('\n')

    writeFileSync(lecteur, lire("resolve(import.meta.dirname, 'module.ts')"))
    const { counts, entreesImplicites } = mesurerExports(racine)
    assert.deepEqual({ counts, entreesImplicites }, { counts: { 'src/module.ts': ['TypeMort', 'mort'] }, entreesImplicites: [] })

    writeFileSync(lecteur, lire("new URL('./module.ts', import.meta.url)"))
    const relu = mesurerExports(racine)
    assert.deepEqual(relu.counts, {})
    assert.deepEqual(relu.entreesImplicites, ['src/lecture.test.ts → src/module.ts'])
    assert.equal(existsSync(join(racine, 'node_modules', '.cache', 'jiti')), false)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('la production : un export ou un fichier que seuls des essais lisent se nomme ; `@internal` et la reprise par adresse passent', () => {
  const racine = mkdtempSync(join(tmpdir(), 'knip-production-'))
  try {
    mkdirSync(join(racine, 'src'))
    writeFileSync(join(racine, 'package.json'), JSON.stringify({ type: 'module' }))
    writeFileSync(join(racine, 'knip.json'), JSON.stringify({
      entry: ['src/commande.mjs!', 'src/**/*.test.ts'], project: ['src/**/*.{ts,mjs}!', '!src/**/*.testkit.ts!'],
    }))
    writeFileSync(join(racine, 'src/module.ts'), 'export const vivant = 1; export const essaye = 2; export const repris = 3; /** @internal */ export const prise = 4')
    writeFileSync(join(racine, 'src/isole.ts'), 'export const isole = 1')
    writeFileSync(join(racine, 'src/banc.testkit.ts'), 'export const banc = 1')
    writeFileSync(join(racine, 'src/commande.mjs'), "import { vivant } from './module.ts'; const atelier = `export { repris } from '/src/module.ts'`; console.log(vivant, atelier)")
    writeFileSync(join(racine, 'src/module.test.ts'), "import { essaye, repris, prise } from './module.ts'; import { isole } from './isole.ts'; import { banc } from './banc.testkit.ts'; console.log(essaye, repris, prise, isole, banc)")
    const { counts, lusParLesSeulsEssais, fichiersDEssais } = mesurerExports(racine)
    assert.deepEqual({ counts, lusParLesSeulsEssais, fichiersDEssais }, {
      counts: {}, lusParLesSeulsEssais: { 'src/module.ts': ['essaye'] }, fichiersDEssais: ['src/isole.ts'],
    })
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('knip.json ne recadre pas le graphe sur les anciens dossiers d’interface', () => {
  const knip = JSON.parse(readFileSync(join(REPO, 'knip.json'), 'utf8'))
  const motifs = [...(knip.ignore ?? []), ...(knip.entry ?? []), ...(knip.project ?? [])]
  for (const m of motifs) assert.ok(!m.includes('gameIso'), `knip.json cite gameIso (${m})`)
})
