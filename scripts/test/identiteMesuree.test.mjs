// Contrat de l'identité de création mesurée (#2603).
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { creationMesuree, processusMesure } from './identiteMesuree.mjs'
import { toleranceDeMesure } from '../guards/lib/processusWorktrees.mjs'
import { clotureDImports } from '../guards/lib/importGraph.mjs'

const RACINE = fileURLToPath(new URL('../..', import.meta.url))

test('#2603 — creationMesuree : la création RÉELLE du processus courant, à `performance.timeOrigin` près', () => {
  const creation = creationMesuree(process.pid)
  assert.equal(typeof creation, 'number')
  assert.ok(Math.abs(creation - performance.timeOrigin) <= toleranceDeMesure() + 1_000, `écart ${creation - performance.timeOrigin} ms`)
})

test('#2603 — creationMesuree : mesure indéterminée, en erreur, ou processus absent = `null`', () => {
  const vue = (processus, extra = {}) => () => ({ processus, ...extra })
  assert.equal(creationMesuree(7, { mesurer: vue([{ pid: 7, creation: '2026-01-01T00:00:00.000Z' }], { indeterminee: 'échéance' }) }), null)
  assert.equal(creationMesuree(7, { mesurer: () => { throw new Error('ps absent') } }), null)
  assert.equal(creationMesuree(7, { mesurer: vue([{ pid: 8, creation: '2026-01-01T00:00:00.000Z' }]) }), null)
  assert.equal(creationMesuree(7, { mesurer: vue([{ pid: 7, creation: null }]) }), null)
  assert.equal(creationMesuree(7, { mesurer: vue([{ pid: 7, creation: '2026-01-01T00:00:00.000Z' }]) }), Date.parse('2026-01-01T00:00:00.000Z'))
  let options
  creationMesuree(7, { mesurer: (o) => { options = o; return { processus: [] } } })
  assert.deepEqual(options, { pids: [7], timeout: 10_000 })
})

test('#5573 — processusMesure : la commande et le cwd lus sur le PID, `null` illisibles ; la mesure inspecte ce seul PID', () => {
  const vue = (processus, extra = {}) => () => ({ processus, ...extra })
  assert.deepEqual(processusMesure(7, { mesurer: vue([{ pid: 7, commande: 'node marker-lot.mjs', cwd: '/arbres/.wt-5362' }]) }), { commande: 'node marker-lot.mjs', cwd: '/arbres/.wt-5362' })
  assert.deepEqual(processusMesure(7, { mesurer: vue([{ pid: 7, commande: null, cwd: '/arbres/.wt-5362' }]) }), { commande: undefined, cwd: '/arbres/.wt-5362' })
  assert.equal(processusMesure(7, { mesurer: vue([{ pid: 7, commande: null, cwd: null }]) }), null)
  assert.equal(processusMesure(7, { mesurer: vue([{ pid: 8, commande: 'node autre.mjs', cwd: '/' }]) }), null)
  assert.equal(processusMesure(7, { mesurer: vue([{ pid: 7, commande: 'node marker-lot.mjs' }], { indeterminee: 'échéance' }) }), null)
  assert.equal(processusMesure(7, { mesurer: () => { throw new Error('ps absent') } }), null)
  let options
  processusMesure(7, { mesurer: (o) => { options = o; return { processus: [] } } })
  assert.deepEqual(options, { pids: [7], pidsAInspecter: [7], timeout: 10_000 })
  assert.match(processusMesure(process.pid)?.commande ?? '', /identiteMesuree\.test\.mjs|--test/)
})

test('#5573 — collecteur Windows illisible : création et processus `null`, rien sur le stderr de l\'appelant', { skip: process.platform !== 'win32' }, (t) => {
  const implantation = mkdtempSync(join(tmpdir(), 'identite-sans-collecteur-'))
  t.after(() => rmSync(implantation, { recursive: true, force: true }))
  for (const rel of clotureDImports(['scripts/test/identiteMesuree.mjs'], { racine: RACINE, typesEffaces: true })) {
    mkdirSync(dirname(join(implantation, rel)), { recursive: true })
    copyFileSync(join(RACINE, rel), join(implantation, rel))
  }
  const module = pathToFileURL(join(implantation, 'scripts/test/identiteMesuree.mjs')).href
  const vu = spawnSync(process.execPath, ['--input-type=module', '-e',
    `const { creationMesuree, processusMesure } = await import(${JSON.stringify(module)}); process.stdout.write(JSON.stringify([creationMesuree(process.pid), processusMesure(process.pid)]))`,
  ], { cwd: implantation, encoding: 'utf8', timeout: 60_000 })
  assert.ifError(vu.error)
  assert.equal(vu.status, 0, vu.stderr)
  assert.equal(vu.stdout, '[null,null]')
  assert.equal(vu.stderr, '')
})
