// Banc du reporter des durées Vitest (#2400) : la somme des phases de `diagnostic()` de chaque module.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dureesDesModules, testsAuBord } from './dureesVitest.mjs'

const module = (moduleId, phases) => ({ moduleId, diagnostic: () => phases })

test('dureesVitest : environnement + préparation + collecte + setup + exécution, par chemin absolu', () => {
  assert.deepEqual(dureesDesModules([
    module('/r/a.test.ts', { environmentSetupDuration: 1, prepareDuration: 20, collectDuration: 300, setupDuration: 4000, duration: 50000, heap: 9 }),
    module('/r/b.test.ts', { environmentSetupDuration: 0, prepareDuration: 0, collectDuration: 0, setupDuration: 0, duration: 7 }),
  ]), { '/r/a.test.ts': 54321, '/r/b.test.ts': 7 })
})

test('testsAuBord : la durée qui atteint la moitié du délai, chemin relatif POSIX, du plus proche au plus loin de son délai', () => {
  const cas = (fullName, duration, timeout) => ({ fullName, options: { timeout }, diagnostic: () => ({ duration }) })
  const modules = [{ moduleId: '/r/src/a.test.ts', children: { allTests: () => [cas('loin', 7499, 15000), cas('moitié', 7500, 15000), cas('sans délai', 9, 0)] } },
    { moduleId: '/r/src/b.test.ts', children: { allTests: () => [cas('presque', 29000, 30000), { fullName: 'jamais joué', options: { timeout: 1 }, diagnostic: () => undefined }] } }]
  assert.deepEqual(Object.entries(testsAuBord(modules, '/r')), [
    ['src/b.test.ts > presque', [29000, 30000]],
    ['src/a.test.ts > moitié', [7500, 15000]],
  ])
})
