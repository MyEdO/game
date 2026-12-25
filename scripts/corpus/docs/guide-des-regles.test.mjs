import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compendiumParEdition } from '../../docs/guide/compendium.mjs'
import { composerLeGuide } from '../../docs/guide/composer.mjs'
import { violationsDuLecteur } from '../../source/porteDuSource.mjs'

test('le guide se compose de l’Atlas et du Compendium du dépôt', async () => {
  const compendium = await compendiumParEdition()
  assert.deepEqual(violationsDuLecteur((lecteur) => {
    const { chapitres, listes } = composerLeGuide(compendium, lecteur)
    return chapitres.length && listes.length ? [] : ['guide vide']
  }), [])
})
