// `publierLaPage` (construire-le-site.mjs) : une page construite part en document complet, sans sa page de recette. #5804
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { publierLaPage } from './construire-le-site.mjs'
import { enveloppe } from './construire-une-page.mjs'

test('la page publiée est son index enveloppé, sans recette, le reste intact', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'construire-le-site-'))
  try {
    const page = '<title>Page</title>\n<script type="module" src="jeu.js"></script>\n'
    writeFileSync(join(dossier, 'index.html'), page)
    writeFileSync(join(dossier, 'recette.html'), enveloppe(page))
    writeFileSync(join(dossier, 'jeu.js'), 'export {}')
    publierLaPage(dossier)
    assert.equal(readFileSync(join(dossier, 'index.html'), 'utf8'), enveloppe(page))
    assert.ok(readFileSync(join(dossier, 'index.html'), 'utf8').startsWith('<!doctype html>'))
    assert.equal(existsSync(join(dossier, 'recette.html')), false)
    assert.equal(readFileSync(join(dossier, 'jeu.js'), 'utf8'), 'export {}')
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})
