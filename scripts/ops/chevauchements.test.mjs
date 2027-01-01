// Les PR ouvertes qui se recouvrent (#6602). Les fusions se jouent dans un dépôt forgé ; la liste REST est littérale.
//   node --test scripts/ops/chevauchements.test.mjs   (chaîné dans `npm run test:ops`)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { commitSansRef, ecrireArbre, ecrireBlob, poserDansIndex, reglerDepot } from '../guards/lib/git/ecriture.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { reussi } from '../guards/lib/git/verdict.mjs'
import { envDeDepotForge, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { courrierPour, marqueDuCourrier, prsAJuger, recouvrementsDe, releverChevauchements, texteDuReleve } from './chevauchements.mjs'

const LIGNES = 'un\ndeux\ntrois\nquatre\ncinq\n'
const FONDATION = { 'a.txt': LIGNES, 'b.txt': LIGNES, 'c.ts': 'import { x } from "x"\n', '.gitattributes': '*.ts merge=imports\n' }

/** Le commit sans ref de l'arbre `fichiers` (tout son contenu) sur `parents`, écrit par la plomberie dans un index jetable. */
function commitDeLArbre(depot, index, fichiers, parents) {
  const entrees = Object.entries(fichiers).map(([chemin, texte]) => {
    const blob = ecrireBlob(depot, texte)
    assert.ok(reussi(blob))
    return { chemin, mode: '100644', sha: blob.valeur.stdout.trim() }
  })
  assert.ok(reussi(poserDansIndex(depot, { index, entrees })))
  const arbre = ecrireArbre(depot, { index })
  assert.ok(reussi(arbre))
  const commit = commitSansRef(depot, { arbre: arbre.valeur.stdout.trim(), parents, message: 'banc' })
  assert.ok(reussi(commit))
  return commit.valeur.stdout.trim()
}

test('le relevé nomme les conflits avec main et entre PR, ignore une PR empilée sur une autre, et fusionne sans pilote local', () => {
  const { racine, sha: fondation } = instanceDeDepot({ fichiers: FONDATION })
  const indexes = mkdtempSync(join(tmpdir(), 'index-chevauchements-'))
  try {
    const depot = depotDe(racine, { env: envDeDepotForge() })
    assert.ok(reussi(reglerDepot(depot, 'merge.imports.driver', 'true')), 'un pilote local qui résoudrait tout')
    let n = 0
    const sur = (parent, base, changes) => commitDeLArbre(depot, join(indexes, `index-${n += 1}`), { ...base, ...changes }, [parent])
    const tronc = sur(fondation, FONDATION, { 'b.txt': LIGNES.replace('deux', 'DEUX-main') })
    const un = sur(fondation, FONDATION, { 'a.txt': LIGNES.replace('trois', 'TROIS-un') })
    const deux = sur(fondation, FONDATION, { 'a.txt': LIGNES.replace('trois', 'TROIS-deux') })
    const empilee = sur(un, FONDATION, { 'a.txt': LIGNES.replace('trois', 'TROIS-empilee') })
    const contreMain = sur(fondation, FONDATION, { 'b.txt': LIGNES.replace('deux', 'DEUX-pr') })
    const imports = [sur(fondation, FONDATION, { 'c.ts': 'import { y } from "y"\n' }), sur(fondation, FONDATION, { 'c.ts': 'import { z } from "z"\n' })]
    const pr = (numero, sha) => ({ numero, titre: `PR ${numero}`, branche: `chantier/${numero}`, sha, armee: numero === 2 })
    const prs = [pr(1, un), pr(2, deux), pr(3, empilee), pr(4, contreMain), pr(5, imports[0]), pr(6, imports[1])]
    const releve = releverChevauchements(depot, tronc, prs)
    assert.deepEqual(releve.avecMain, [{ numero: 4, conflits: ['b.txt'] }], 'la PR en conflit avec main est nommée, et sort des paires')
    assert.deepEqual(releve.paires, [
      { a: 1, b: 2, conflits: ['a.txt'] },
      { a: 2, b: 3, conflits: ['a.txt'] },
      { a: 5, b: 6, conflits: ['c.ts'] },
    ], 'la PR 3, empilée sur la PR 1, ne se juge pas contre elle ; le pilote `merge=imports` du dépôt ne joue pas, comme sur GitHub')
    assert.deepEqual(recouvrementsDe(releve, 2), [{ autre: 1, conflits: ['a.txt'] }, { autre: 3, conflits: ['a.txt'] }])
    assert.deepEqual(recouvrementsDe(releve, 4), [{ autre: null, conflits: ['b.txt'] }])
    assert.match(texteDuReleve(releve, tronc, prs), /- #4 contre main : b\.txt\n- #1 contre #2 : a\.txt/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(indexes, { recursive: true, force: true })
  }
})

test('seules les PR qui peuvent entrer en file se jugent : ouvertes, hors brouillon, vers main, d’une branche du dépôt', () => {
  const brute = (number, autres = {}) => ({
    number, title: `PR ${number}`, state: 'open', draft: false, auto_merge: null,
    base: { ref: 'main' }, head: { ref: `chantier/${number}`, sha: `${number}`.repeat(4), repo: { full_name: 'MyEdO/game' } }, ...autres,
  })
  const prs = prsAJuger([
    brute(9, { auto_merge: { merge_method: 'merge' } }),
    brute(2),
    brute(3, { draft: true }),
    brute(4, { base: { ref: 'chantier/2' } }),
    brute(5, { head: { ref: 'main', sha: 'aaaa', repo: { full_name: 'autre/fourche' } } }),
  ])
  assert.deepEqual(prs, [
    { numero: 2, titre: 'PR 2', branche: 'chantier/2', sha: '2222', armee: false },
    { numero: 9, titre: 'PR 9', branche: 'chantier/9', sha: '9999', armee: true },
  ])
})

test('le courrier nomme main et chaque PR recouverte avec son état, porte la marque de la tête, et manque sans recouvrement', () => {
  const prs = [
    { numero: 1, titre: 'un', branche: 'chantier/1', sha: 'a'.repeat(40), armee: false },
    { numero: 2, titre: 'deux', branche: 'chantier/2', sha: 'b'.repeat(40), armee: true },
  ]
  const contexte = { tronc: 'c'.repeat(40), prs, run: 'https://github.com/MyEdO/game/actions/runs/1' }
  assert.equal(courrierPour(prs[0], [], contexte), null)
  const corps = courrierPour(prs[0], [{ autre: null, conflits: ['x.ts'] }, { autre: 2, conflits: ['a.txt', 'b.txt'] }], contexte)
  const lignes = corps.split('\n')
  assert.match(lignes[0], /^\*\*Courrier\*\* pour le fil qui tient cette PR · de https:\/\/github\.com\/MyEdO\/game\/actions\/runs\/1 .* · réponse sur #6602$/)
  assert.ok(lignes.includes('- `main` : `x.ts`'))
  assert.ok(lignes.includes('- #2 (`chantier/2`, fusion automatique armée) : `a.txt`, `b.txt`'))
  assert.equal(lignes.at(-1), marqueDuCourrier('a'.repeat(40)))
})
