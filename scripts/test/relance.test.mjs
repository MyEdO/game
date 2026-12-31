// Ce qu'une partie relancée tient pour déjà vert (#5041).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vertsDesEssaisPrecedents, vertsDuJournal } from './relance.mjs'

const journalDe = (parties) => Object.entries(parties)
  .flatMap(([job, lignes]) => lignes.map((l) => `${job}\tUNKNOWN STEP\t2026-12-31T18:00:00.0000000Z ${l}`)).join('\n')
const vert = (f) => ` ✓ ${f} (3 tests) 12ms 245 MB heap used`
const job = (name, ...rouges) => ({ name, steps: ['Run npm test', 'Arbre inchangé'].map((s) => ({ name: s, conclusion: rouges.includes(s) ? 'failure' : 'success' })) })

test('vertsDuJournal : les verts d’une partie qui a soldé, le rouge de ses fichiers compris', () => {
  const journal = journalDe({
    'suite 1/3': [vert('a.test.ts'), ' ❯ b.test.ts (3 tests | 1 failed) 12ms', '   ✓ un test qui nomme c.test.ts (1) 3ms', '[verts] 1'],
    'filet 2/3': [vert('d.test.ts'), ' ↓ e.test.ts (2 tests | 2 skipped) 1ms', '[verts] 2'],
  })
  assert.deepEqual(vertsDuJournal(journal, [job('suite 1/3', 'Run npm test'), job('filet 2/3')]), ['a.test.ts', 'd.test.ts', 'e.test.ts'])
})

test('vertsDuJournal : rien d’une partie sans solde, au solde faux, ou rouge hors de ses essais', () => {
  const journal = journalDe({
    'suite 1/3': [vert('a.test.ts')],
    'suite 2/3': [vert('b.test.ts'), '[verts] 2'],
    'suite 3/3': [vert('c.test.ts'), '[verts] 1'],
    branche: [vert('d.test.ts'), '[verts] 1'],
  })
  assert.deepEqual(vertsDuJournal(journal, [job('suite 1/3', 'Run npm test'), job('suite 2/3'), job('suite 3/3', 'Arbre inchangé'), job('branche')]), [])
})

test('vertsDesEssaisPrecedents : l’union des essais lisibles avant celui-ci, aucun au premier', () => {
  const demandes = []
  const essai = ({ id, attempt }) => {
    demandes.push([id, attempt])
    return attempt === 2 ? { disponible: false } : { disponible: true, valeur: { jobs: [job('suite 1/3')],
      journal: () => ({ disponible: true, valeur: journalDe({ 'suite 1/3': [vert(`${attempt}.test.ts`), '[verts] 1'] }) }) } }
  }
  assert.deepEqual([...vertsDesEssaisPrecedents({ GITHUB_RUN_ID: '7', GITHUB_RUN_ATTEMPT: '4' }, '.', essai)], ['1.test.ts', '3.test.ts'])
  assert.deepEqual(demandes, [[7, 1], [7, 2], [7, 3]])
  assert.equal(vertsDesEssaisPrecedents({ GITHUB_RUN_ID: '7', GITHUB_RUN_ATTEMPT: '1' }, '.', essai).size, 0)
  assert.equal(vertsDesEssaisPrecedents({}, '.', essai).size, 0)
})
