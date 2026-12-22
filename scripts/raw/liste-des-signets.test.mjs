// Banc de la proposition de liste de découpe (#7482) : signets et pages forgés, aucun PDF lu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listeDesSignets, profondeurParDefaut } from './liste-des-signets.mjs'

const PAGES = new Map([
  [1, '\nCouverture forgée\n'],
  [2, '\n# **PREMIER**\n\ncorps\n'],
  [3, '\nsuite\n\n## Détail\n\n# SECOND : LA FIN ?\n'],
  [4, '\nsuite\n'],
  [5, '\n# Premier\n\ncorps\n'],
])

test('listeDesSignets : un fichier par signet retrouvé, les pages d’avant en couverture, plages closes', () => {
  const { fichiers, sansTitre, retenus } = listeDesSignets([[1, 'Premier ', 2], [2, 'Détail', 3], [1, 'Second :  la fin ?', 3]], PAGES, 1, 'Couverture')
  assert.deepEqual(fichiers, [
    { titre: 'Couverture', page: 1, pageFin: 1 },
    { titre: 'Premier', ouverture: 'Premier', page: 2, pageFin: 3 },
    { titre: 'Second - la fin', ouverture: 'Second : la fin ?', page: 3, pageFin: 5 },
  ])
  assert.deepEqual(sansTitre, [])
  assert.equal(retenus, 2, 'le signet de niveau 2 n’est pas retenu')
})

test('listeDesSignets : un signet sans titre se nomme et n’ouvre rien ; page voisine admise, page inconnue refusée', () => {
  const { fichiers, sansTitre } = listeDesSignets([[1, 'Premier', 1], [1, 'Détails', 3], [1, 'Second la fin', null]], PAGES, 1, 'Couverture')
  assert.deepEqual(fichiers.map((e) => [e.titre, e.page]), [['Couverture', 1], ['Premier', 2]])
  assert.deepEqual(sansTitre, [{ titre: 'Détails', page: 3 }, { titre: 'Second la fin', page: null }])
})

test('listeDesSignets : la recherche suit l’ordre du plan, un titre déjà passé ne se reprend pas', () => {
  const { fichiers, sansTitre } = listeDesSignets([[1, 'Second la fin', 3], [1, 'Détail', 3], [1, 'Premier', 5]], PAGES, 1, 'Couverture')
  assert.deepEqual(fichiers.map((e) => [e.titre, e.page]), [['Couverture', 1], ['Second la fin', 3], ['Premier', 5]])
  assert.deepEqual(sansTitre, [{ titre: 'Détail', page: 3 }])
})

test('listeDesSignets : un premier signet en tête de la première page n’ajoute aucune couverture', () => {
  const { fichiers } = listeDesSignets([[1, 'Premier', 2]], new Map([[2, PAGES.get(2)]]), 1, 'Couverture')
  assert.deepEqual(fichiers, [{ titre: 'Premier', ouverture: 'Premier', page: 2, pageFin: 2 }])
})

test('profondeurParDefaut : la plus grande part de titres retrouvés, la plus fine à part égale', () => {
  const mesure = (niveau, retenus, perdus) => ({ niveau, retenus, sansTitre: Array(perdus).fill('x') })
  assert.equal(profondeurParDefaut([mesure(1, 52, 0), mesure(2, 106, 1)]), 1)
  assert.equal(profondeurParDefaut([mesure(1, 2, 1), mesure(2, 9, 2), mesure(3, 27, 6)]), 3)
})

test('CLI : la `--sortie` d’un livre décrit sous le dépôt est refusée avant toute lecture du PDF', () => {
  const racine = mkdtempSync(join(tmpdir(), 'liste-des-signets-'))
  try {
    const cle = join(racine, 'livre.json')
    writeFileSync(cle, JSON.stringify({ id: 'hors-registre', titre: 'Forgé', pdf: 'absent', marker: 'marker', decoupe: 'liste.json', dir: 'livre' }))
    const lancer = (sortie) => spawnSync(process.execPath, [fileURLToPath(new URL('./liste-des-signets.mjs', import.meta.url)), cle, '--sortie', sortie], { encoding: 'utf8' })
    const sousDepot = fileURLToPath(new URL('./decoupes/forge.json', import.meta.url))
    const refus = lancer(sousDepot)
    assert.equal(refus.status, 1)
    assert.equal(refus.stderr, `\`--sortie\` est sous le dépôt (${sousDepot})\n`)
    assert.doesNotMatch(lancer(join(racine, 'neuve.json')).stderr, /sous le dépôt/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
