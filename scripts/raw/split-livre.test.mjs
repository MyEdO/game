// Banc du refus de `split-livre.mjs` sur un dossier déjà découpé, joué dans une racine jetable au livre forgé :
// le module s'importe depuis elle (son `dir` est relatif), le `Source/` réel n'est ni lu ni écrit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listerDossier } from '../guards/lib/lister.mjs'
import { livreExtraitDe } from './_lib.mjs'
import { livresForges } from './lib/livreForge.testkit.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'

const LIVRE = 'rat-cornu-compagnon'
const SCRIPT = new URL('./split-livre.mjs', import.meta.url).href
const REFUS = /DOSSIER DÉJÀ DÉCOUPÉ/

/** Joue le découpeur sur le livre forgé de `fichiers` ; rend son issue et ce que porte ensuite le dossier. */
function decouper(fichiers, ...options) {
  const { dir } = livreExtraitDe(LIVRE)
  const { racine, effacer } = livresForges({ [dir]: fichiers })
  try {
    const issue = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(SCRIPT)})`, '--', 'banc', LIVRE, ...options], { cwd: racine, encoding: 'utf8', timeout: 60_000 })
    assert.ifError(issue.error)
    return { issue, apres: tableTotale(listerDossier(join(racine, dir)), (nom) => readFileSync(join(racine, dir, nom), 'utf8')) }
  } finally {
    effacer()
  }
}

test('un dossier qui porte un chapitre : le découpage réel refuse, nomme recouper-source.mjs et n’écrit rien', () => {
  const fichiers = { '00 - Index.md': '# Index\n', '01 - Garde.md': 'Un garde réparé.\n' }
  const { issue, apres } = decouper(fichiers)
  assert.equal(issue.status, 1, issue.stderr)
  assert.match(issue.stderr, REFUS)
  assert.match(issue.stderr, /node scripts\/raw\/recouper-source\.mjs rat-cornu-compagnon/)
  assert.equal(issue.stdout, '')
  assert.deepEqual(apres, fichiers)
})

test('`--dry`, ou un dossier sans chapitre, ne se refuse pas à ce titre', () => {
  assert.doesNotMatch(decouper({ '01 - Garde.md': 'Un garde.\n' }, '--dry').issue.stderr, REFUS)
  assert.doesNotMatch(decouper({ '00 - Index.md': '# Index\n' }).issue.stderr, REFUS)
})

test('un livre hors registre dont le `dir` n’est pas ASCII se refuse, plutôt que de s’écrire sous un autre nom', () => {
  const description = { id: 'hors-registre', titre: 'Forgé', pdf: 'absent', marker: 'marker', decoupe: 'liste.json', dir: 'forgé' }
  const { racine, effacer } = livresForges({ '.': { 'livre.json': JSON.stringify(description) } })
  try {
    const issue = spawnSync(process.execPath, [fileURLToPath(SCRIPT), join(racine, 'livre.json')], { cwd: fileURLToPath(new URL('../..', import.meta.url)), encoding: 'utf8', timeout: 60_000 })
    assert.equal(issue.status, 1)
    assert.match(issue.stderr, /DOSSIER NON ASCII/)
  } finally {
    effacer()
  }
})
