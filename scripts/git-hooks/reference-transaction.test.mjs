// Porte de RÉÉCRITURE (#5396 B) — fixture : un VRAI dépôt jetable. Un amend qui retire la ligne `CLIQUET:` d'un
// commit dont le stock grandit est refusé par le juge et le texte du pre-push ; un amend qui la garde, un commit
// enfant et une transaction hors `git commit` passent.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { envDeDepotForge, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { lancerGit } from '../test/gitDeBanc.mjs'
import { PORTE_DE_PLAGE, croissancesDeLaPlage, raisonDeRefusDePlage } from '../guards/lib/plageStock.mjs'
import { fermetureSurDisque } from '../guards/lib/porteDEre.mjs'
import { commitsFreres, jugerLaTransaction } from './reference-transaction.mjs'

const PORTEUR = 'scripts/guards/lib/exemptions.mjs'
const sourceStock = (entrees) => `export const STOCK = [\n${entrees.join('\n')}\n]\n`
const CLIQUET = `CLIQUET: ${PORTEUR} +1 — une exemption de plus, déclarée au banc`
const git = (cwd) => (...args) => lancerGit(args, { cwd }).trim()

/** Socle (stock vide) puis un commit qui fait grandir le stock en le déclarant. */
function depotAvecUnCliquet() {
  const racine = instanceDeDepot({ fichiers: { ...Object.fromEntries(fermetureSurDisque(PORTE_DE_PLAGE.module)), [PORTEUR]: sourceStock([]) } }).racine
  writeFileSync(join(racine, PORTEUR), sourceStock(["  'src/a.ts',"]))
  git(racine)('add', '--', PORTEUR)
  git(racine)('commit', '-m', `chore: une exemption\n\n${CLIQUET}`)
  return racine
}

/** Un frère de HEAD (même arbre, même parent) sous `message`. */
const frere = (racine, message) => git(racine)('commit-tree', 'HEAD^{tree}', '-p', 'HEAD^', '-m', message)
const transaction = (ancien, nouveau) => `${ancien} ${nouveau} HEAD\n${ancien} ${nouveau} refs/heads/main\n`

test('commitsFreres : seule une tête remplacée par un frère à parent unique est rendue, une fois', () => {
  const parents = { a: ['p'], b: ['p'], c: ['a'], m: ['p', 'q'], n: ['p', 'q'] }
  const lire = (sha) => parents[sha] ?? null
  const zero = '0'.repeat(40)
  assert.deepEqual(commitsFreres('a b HEAD\na b refs/heads/main\n', lire), [{ commit: 'b', parent: 'p' }])
  assert.deepEqual(commitsFreres('a c refs/heads/main\nm n HEAD\na b ORIG_HEAD\na b refs/remotes/origin/main\n', lire), [])
  assert.deepEqual(commitsFreres(`${zero} a refs/heads/main\na ${zero} refs/heads/x\n`, lire), [])
})

test('#5396 B : un amend qui retire le `CLIQUET:` est refusé, avec le texte du pre-push', async () => {
  const racine = depotAvecUnCliquet()
  try {
    const tete = git(racine)('rev-parse', 'HEAD')
    const amende = frere(racine, 'chore: une exemption, message réécrit sans la ligne')
    const refus = await jugerLaTransaction({ cwd: racine, stdin: transaction(tete, amende) })
    const pousse = await croissancesDeLaPlage({ cwd: racine, debut: git(racine)('rev-parse', 'HEAD^'), fin: amende })
    assert.deepEqual(refus, [raisonDeRefusDePlage(pousse.refus)])
    assert.match(refus[0], new RegExp(`${amende.slice(0, 9)}.*${PORTEUR.replace(/[/.]/g, '\\$&')} \\+1`))
    assert.deepEqual(await jugerLaTransaction({ cwd: racine, stdin: transaction(tete, frere(racine, `chore: réécrit\n\n${CLIQUET}`)) }), [])
    const enfant = git(racine)('commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'chore: enfant sans ligne')
    assert.deepEqual(await jugerLaTransaction({ cwd: racine, stdin: transaction(tete, enfant) }), [])
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#5396 B : sous les hooks, `git commit --amend` sans la ligne ne bouge pas la tête ; un `reset` vers le frère passe', () => {
  const racine = depotAvecUnCliquet()
  const hooks = mkdtempSync(join(tmpdir(), 'hooks-5396-'))
  try {
    const stub = fileURLToPath(new URL('./reference-transaction', import.meta.url))
    writeFileSync(join(hooks, 'reference-transaction'), `#!/bin/sh\nnpm_node_execpath='${process.execPath}' exec sh '${stub}' "$@"\n`)
    chmodSync(join(hooks, 'reference-transaction'), 0o755)
    const avecHooks = (...args) => lancerGit(['-c', `core.hooksPath=${hooks}`, ...args], { cwd: racine, env: envDeDepotForge() })
    const tete = git(racine)('rev-parse', 'HEAD')
    assert.throws(() => avecHooks('commit', '--amend', '-m', 'chore: une exemption, sans la ligne'), /reference-transaction REFUSÉ/)
    assert.equal(git(racine)('rev-parse', 'HEAD'), tete)
    avecHooks('commit', '--amend', '-m', `chore: une exemption, réécrite\n\n${CLIQUET}`)
    assert.notEqual(git(racine)('rev-parse', 'HEAD'), tete)
    avecHooks('reset', '-q', '--soft', frere(racine, 'chore: frère sans la ligne'))
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(hooks, { recursive: true, force: true })
  }
})
