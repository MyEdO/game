// Les essais longs qu'un push écarte (`essaisEcartes`, #5041).
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TETE_DE_LA_SUITE } from './partition.mjs'
import { essaisEcartes, SUJETS, TEMOINS } from './essaisEcartes.mjs'

const TETE = {
  'src/data/structures-contrat.test.ts': 1, 'src/scenes/villes/interieurs-1.test.ts': 1, 'src/scenes/villes/interieurs-2.test.ts': 1, 'projets/malepierre/suites/page.test.ts': 1,
  'projets/malepierre/suites/campagne.test.ts': 1, 'projets/ubersreik/suites/visite.test.ts': 1, 'projets/ubersreik/suites/duche.test.ts': 1,
}

test('un push du noyau écarte les essais longs des projets, sauf leurs témoins, et les intérieurs des villes ; ceux du commun se jouent', () => {
  assert.deepEqual(essaisEcartes(['src/noyau/combat/etapes.ts'], TETE), [
    'projets/malepierre/suites/campagne.test.ts', 'projets/ubersreik/suites/duche.test.ts', 'projets/ubersreik/suites/visite.test.ts', 'src/scenes/villes/interieurs-1.test.ts', 'src/scenes/villes/interieurs-2.test.ts'])
})

test('le sujet touché rejoue ses essais : le dossier du projet, ou les sujets déclarés', () => {
  assert.deepEqual(essaisEcartes(['projets/malepierre/page.ts'], TETE).filter((t) => t.includes('malepierre')), [])
  const villes = (diff) => essaisEcartes([diff], TETE).filter((t) => t.includes('interieurs'))
  assert.deepEqual([villes('src/geometry/contour.ts'), villes('src/scenes/villes/ubersreik.json')], [['src/scenes/villes/interieurs-2.test.ts'], []])
  assert.deepEqual(essaisEcartes(['hotes/immersion/relief.ts'], TETE).filter((t) => t.includes('visite')), [])
})

test('un diff vide, l’outillage des essais ou les dépendances n’écartent rien', () => {
  for (const diff of [[], ['scripts/test/run.mjs'], ['package-lock.json'], ['vitest.config.ts', 'src/a.ts']]) assert.deepEqual(essaisEcartes(diff, TETE), [], diff.join())
})

test('un relevé de durées remis à jour écarte ce qu’écarte le reste du diff', () => {
  const noyau = ['src/noyau/combat/etapes.ts']
  assert.deepEqual(essaisEcartes(['scripts/test/durees-de-la-suite.json', ...noyau], TETE), essaisEcartes(noyau, TETE))
})

test('chaque témoin et chaque essai à sujet déclaré est un essai long du dépôt', () => {
  for (const t of [...TEMOINS, ...Object.keys(SUJETS)]) {
    assert.ok(TETE_DE_LA_SUITE[t], `${t} n’est pas dans TETE_DE_LA_SUITE`)
    assert.ok(existsSync(fileURLToPath(new URL(`../../${t}`, import.meta.url))), t)
  }
})
