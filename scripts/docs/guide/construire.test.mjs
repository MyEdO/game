import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

test('le guide se construit depuis l’Atlas et le Compendium du dépôt', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('./construire.mjs', import.meta.url))], { stdio: ['ignore', 'ignore', 'inherit'] })
})
