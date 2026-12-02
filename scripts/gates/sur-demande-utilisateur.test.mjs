import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { parse } from 'node:path'
import { demandeDe, rejouer } from './sur-demande-utilisateur.mjs'

test('ANNONCE : raison publiée avant délégation, code et gates transmis', async () => {
  const lignes = []
  const code = await rejouer({
    argv: ['--raison', 'demande du 6 octobre', '--gates', 'lint,typecheck'],
    journal: t => lignes.push(t),
    deleguer: ({ argv }) => {
      assert.match(lignes.join(''), /Rejeu local exceptionnel.*demande du 6 octobre/)
      assert.deepEqual(argv.slice(2), ['--gates', 'lint,typecheck'])
      return 7
    },
  })
  assert.equal(code, 7)
})

test('aucune délégation sur une demande invalide', async () => {
  for (const argv of [[], ['--gates','lint'], ['--raison',' ','--gates','lint'], ['--raison','$x','--gates','lint'], ['--raison','oui','--gates','x'], ['--raison','oui','--gates','lint','--root','.']]) {
    assert.equal(demandeDe(argv), null)
    assert.equal(await rejouer({ argv, journal: () => {}, deleguer: () => { throw new Error('gate lancée') } }), 1)
  }
})

test('RACINE #5508 : le rejeu lit les gates de l\'arbre du lanceur, pas du répertoire courant', () => {
  const script = `import { rejouer } from ${JSON.stringify(new URL('./sur-demande-utilisateur.mjs', import.meta.url).href)}
import { principal } from ${JSON.stringify(new URL('./toutes.mjs', import.meta.url).href)}
process.exitCode = await rejouer({ argv: ['--raison', 'banc', '--gates', 'lint'], deleguer: (o) => principal({ ...o, argv: [...o.argv, '--liste'] }) })`
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: parse(tmpdir()).root, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stderr, /\[gates\] lint — à jouer : /)
})
