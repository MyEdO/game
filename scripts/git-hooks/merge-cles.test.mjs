// Garde du pilote de fusion des listes de mots (scripts/git-hooks/merge-cles.mjs). `npm run test:hooks`.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { fusionnerCles } from './merge-cles.mjs'
import { fusionnerImports } from './merge-imports.mjs'

const CHEMIN = 'src/i18n/messages/fr/combat.ts'
const liste = (...lignes) => `export const combat = {\n${lignes.map((l) => `  ${l}\n`).join('')}} as const;\n`
const [A, B, C, D] = ["'a.a': 'A',", "'a.b': 'B',", "'a.c': 'C',", "'a.d': 'D',"]
const fusion = (base, ours, theirs) => fusionnerCles({ base, ours, theirs, chemin: CHEMIN })
const ordinaire = (base, ours, theirs) => fusionnerImports({ base, ours, theirs, chemin: CHEMIN })
const rend = async (base, ours, theirs, attendu) => {
  assert.equal((await ordinaire(base, ours, theirs)).conflict, true, 'sans le pilote, un conflit')
  assert.deepEqual(await fusion(base, ours, theirs), { text: attendu, conflict: false })
}
const reste = async (base, ours, theirs) => {
  const vu = await fusion(base, ours, theirs)
  assert.equal(vu.conflict, true)
  assert.deepEqual(vu, await ordinaire(base, ours, theirs))
}

test('deux ajouts au même endroit → les deux, le courant d’abord', () => rend(liste(A), liste(A, B), liste(A, C), liste(A, B, C)))

test('un ajout suit l’entrée qu’il suit dans sa version', () =>
  rend(liste(A, B), liste("'a.a': 'A2',", B), liste(A, C, "'a.b': 'B2',"), liste("'a.a': 'A2',", C, "'a.b': 'B2',")))

test('un texte changé d’un côté, sa voisine de l’autre → les deux', () =>
  rend(liste(A, B), liste("'a.a': 'A2',", B), liste(A, "'a.b': 'B2',"), liste("'a.a': 'A2',", "'a.b': 'B2',")))

test('un retrait d’un côté, un ajout de l’autre', () => rend(liste(A, B), liste(A), liste(A, "'a.b': 'B',", D), liste(A, D)))

test('chaque entrée garde ses commentaires', () =>
  rend(liste(A), liste(A, '// LDB 12', B), liste(A, '// LDB 13', C), liste(A, '// LDB 12', B, '// LDB 13', C)))

test('le même ajout des deux côtés, parmi d’autres → une fois', () => rend(liste(A), liste(A, B, C), liste(A, B, D), liste(A, B, C, D)))

test('repli : une clé changée différemment des deux côtés', () => reste(liste(A), liste("'a.a': 'x',"), liste("'a.a': 'y',")))

test('repli : une clé retirée d’un côté et changée de l’autre', () => reste(liste(A, B), liste(A), liste(A, "'a.b': 'y',")))

test('repli : une clé que l’autre côté ajoute ailleurs dans le fichier', () => {
  const milieu = ["'m.a': 'M',", "'m.b': 'M',", "'m.c': 'M',", "'m.d': 'M',"]
  return reste(liste(A, ...milieu, B), liste(A, D, ...milieu, "'a.b': 'x',", C), liste(A, ...milieu, B, D))
})

test('repli : une ligne d’une autre forme dans le bloc', () => reste(liste(A), liste(A, 'autre: f(1),'), liste(A, B)))

test('un bloc se résout, l’autre reste en conflit', async () => {
  const milieu = ["'m.a': 'M',", "'m.b': 'M',", "'m.c': 'M',", "'m.d': 'M',"]
  const vu = await fusion(liste(A, ...milieu), liste("'a.a': 'x',", ...milieu, B), liste("'a.a': 'y',", ...milieu, C))
  assert.equal(vu.conflict, true)
  assert.equal(vu.text.split('<<<<<<<').length - 1, 1)
  assert.ok(vu.text.includes(`  ${B}\n  ${C}\n`))
})

test('les imports en conflit se fusionnent aussi', () => {
  const avec = (noms, ...l) => `import type { ${noms} } from './domaines';\n\n${liste(...l)}`
  return rend(avec('X', A), avec('X, Y', A, B), avec('X, Z', A, C), `import type {\n  X,\n  Y,\n  Z,\n} from './domaines';\n\n${liste(A, B, C)}`)
})

test('le pilote lancé par git : %A écrit, sortie 0 résolu, 1 en conflit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'merge-cles-test-'))
  try {
    const lancer = (...versions) => {
      const chemins = ['O', 'A', 'B'].map((n) => join(dir, n))
      versions.forEach((texte, i) => writeFileSync(chemins[i], texte))
      const r = spawnSync(process.execPath, ['scripts/git-hooks/merge-cles.mjs', ...chemins, CHEMIN], { encoding: 'utf8' })
      return { status: r.status, texte: readFileSync(chemins[1], 'utf8') }
    }
    assert.deepEqual(lancer(liste(A), liste(A, B), liste(A, C)), { status: 0, texte: liste(A, B, C) })
    const conflit = lancer(liste(A), liste("'a.a': 'x',"), liste("'a.a': 'y',"))
    assert.equal(conflit.status, 1)
    assert.ok(conflit.texte.includes(`<<<<<<< ${CHEMIN} (courant)`))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
