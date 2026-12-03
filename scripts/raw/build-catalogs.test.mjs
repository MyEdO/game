// Un catalogue de l'Atlas est un PUR RENDU des chapitres qu'il concatène (#2203) : `rendre()` ne lit
// aucun catalogue existant, donc aucun texte manuscrit ne peut y survivre à la régénération. Le Source se lit dans la
// porte (`violationsDuLecteur`, `porteDuSource.mjs`), qui ne rend que les chemins rendus ; ses livres se lisent AVANT
// l'espion, qu'aucune lecture du Source ne traverse : sous armement, la serrure juge la lecture au module le plus proche
// de la pile, et l'enveloppe de l'espion n'est pas une passerelle du Source. Le rendu ne lisant alors plus rien hors de
// son lecteur, l'espion se prouve sur une lecture TÉMOIN d'une page de l'Atlas par `readText`, la voie qu'une lecture
// de catalogue prendrait.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CATALOGUES, RAWDIR, rendre } from './build-catalogs.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'
import { BOOKS, livreDuSigle, readText } from './_lib.mjs'

/** Les chemins que `fn` passe à `fs.readFileSync`, résolus. */
function lecturesDe(fn) {
  const lues = new Set()
  const readFileSync = fs.readFileSync
  fs.readFileSync = (chemin, ...reste) => {
    if (typeof chemin === 'string' || chemin instanceof URL) lues.add(resolve(chemin instanceof URL ? fileURLToPath(chemin) : chemin))
    return readFileSync(chemin, ...reste)
  }
  syncBuiltinESMExports()
  try {
    fn()
  } finally {
    fs.readFileSync = readFileSync
    syncBuiltinESMExports()
  }
  return lues
}

test('rendre() : chaque catalogue de CATALOGUES rendu, sans lire aucun catalogue', () => {
  let rendus
  const [lues] = violationsDuLecteur((lecteur) => {
    for (const [abbr] of BOOKS) lecteur.chapitres(livreDuSigle(abbr).id)
    return [lecturesDe(() => {
      readText(`${RAWDIR}/00-index.md`)
      rendus = [...rendre(lecteur).keys()]
    })]
  })
  assert.ok(lues.has(resolve(`${RAWDIR}/00-index.md`)), 'la lecture témoin n’est pas mesurée — l’espion ne voit rien')
  assert.equal(rendus.length, CATALOGUES.length)
  assert.deepEqual(rendus.filter((c) => lues.has(resolve(c))), [])
})
