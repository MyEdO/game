import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RACINE = fileURLToPath(new URL('../../', import.meta.url))
const CLI = join(RACINE, 'node_modules/vitest/vitest.mjs')

/** Processus de chacun des trois fichiers `node` (a, b, c) et du fichier `jsdom` (d), à deux workers sous `tasMo` : à un seul
 *  worker, Vitest lui remet tous les fichiers d'un coup. */
function processusSous(tasMo) {
  const racine = mkdtempSync(join(tmpdir(), 'ouvriers-'))
  try {
    const journal = join(racine, 'processus.txt')
    const importer = (chemin) => JSON.stringify(new URL(chemin, import.meta.url).href)
    writeFileSync(join(racine, 'vitest.config.mjs'), `import { forksRenouveles } from ${importer('./ouvriers.mjs')}
export default { cacheDir: ${JSON.stringify(join(racine, 'cache'))}, test: { globals: true, include: ['*.test.js'], pool: forksRenouveles(${tasMo}), maxWorkers: 2, isolate: false, fsModuleCache: false,
  sequence: { sequencer: class { shard(f) { return f } sort(f) { return [...f].sort((a, b) => (a.moduleId < b.moduleId ? -1 : 1)) } } } } }`)
    for (const [nom, entete] of [['a', ''], ['b', ''], ['c', ''], ['d', '// @vitest-environment jsdom\n']])
      writeFileSync(join(racine, `${nom}.test.js`), `${entete}import { appendFileSync } from 'node:fs'
test('${nom}', () => appendFileSync(${JSON.stringify(journal)}, '${nom} ' + process.pid + '\\n'))`)
    const env = { ...process.env }
    delete env.NODE_TEST_CONTEXT
    const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, 'run'], { cwd: racine, env, encoding: 'utf8' })
    assert.equal(status, 0, stdout + stderr)
    return Object.fromEntries(readFileSync(journal, 'utf8').trim().split('\n').map((ligne) => ligne.split(' ')))
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
}

test('forksRenouveles (#5041) : sous la borne, un worker sert tous les fichiers de son environnement et eux seuls', () => {
  const { a, b, c, d } = processusSous(3072)
  const noeuds = new Set([a, b, c])
  assert.ok(noeuds.size <= 2, [...noeuds].join(' '))
  assert.equal(noeuds.has(d), false)
})

test('forksRenouveles (#5041) : à la borne, chaque fichier a son worker', () => {
  assert.equal(new Set(Object.values(processusSous(1))).size, 4)
})
