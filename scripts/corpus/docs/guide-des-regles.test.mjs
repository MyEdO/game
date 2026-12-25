import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

test('le guide se construit depuis l’Atlas et le Compendium du dépôt', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'guide-'))
  try {
    execFileSync(process.execPath, [fileURLToPath(new URL('../../docs/guide/construire.mjs', import.meta.url)), dossier], { stdio: ['ignore', 'ignore', 'inherit'] })
    assert.ok(existsSync(join(dossier, 'index.html')))
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})
