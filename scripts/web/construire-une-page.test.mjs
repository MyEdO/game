// `construireUnePage` (construire-une-page.mjs) : un module que la page et la façade tirent toutes deux n'existe qu'une
// fois dans la page construite, son état de module compris ; seul le module d'entrée de la page en est le point
// d'entrée (`import.meta.main`). #5547 ; MyEdO/game#6695
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { construireUnePage } from './construire-une-page.mjs'

test('la page et la façade lisent le même état d’un module qu’elles tirent toutes deux', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    writeFileSync(join(racine, 'commun.ts'), 'let n = 0;\nexport const compter = (): number => ++n;\n')
    writeFileSync(join(racine, 'facade.ts'), "export { compter as compterParLaFacade } from './commun';\n")
    writeFileSync(join(racine, 'page.ts'), "import { compter } from './commun';\nimport { compterParLaFacade } from './facade';\nexport const compte = (): number[] => [compter(), compterParLaFacade()];\n")
    writeFileSync(join(racine, 'index.html'), '<script type="module" src="jeu.js"></script>\n')
    writeFileSync(join(racine, 'page.css'), '')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, facade: 'facade.ts', entree: 'page.ts', feuilles: ['page.css'] })
    const { compte } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(compte(), [1, 2])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('seul le module d’entrée de la page démarre, pas la page d’un autre projet qu’il tire', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'construire-une-page-'))
  try {
    writeFileSync(join(racine, 'autre.ts'), "export const demarres: string[] = [];\nif (import.meta.main) demarres.push('autre');\n")
    writeFileSync(join(racine, 'page.ts'), "import { demarres } from './autre';\nif (import.meta.main) demarres.push('page');\nexport { demarres };\n")
    writeFileSync(join(racine, 'index.html'), '<script type="module" src="jeu.js"></script>\n')
    writeFileSync(join(racine, 'page.css'), '')
    const sortie = join(racine, 'dist')
    await construireUnePage({ racine, sortie, entree: 'page.ts', feuilles: ['page.css'] })
    const { demarres } = await import(pathToFileURL(join(sortie, 'jeu.js')).href)
    assert.deepEqual(demarres, ['page'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
