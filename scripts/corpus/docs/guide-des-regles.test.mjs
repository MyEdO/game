import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compendiumParEdition } from '../../docs/guide/compendium.mjs'
import { composerLeGuide } from '../../docs/guide/composer.mjs'
import { violationsDuLecteur } from '../../source/porteDuSource.mjs'

test('le guide se compose de l’Atlas et du Compendium du dépôt', async () => {
  const compendium = await compendiumParEdition()
  assert.deepEqual(violationsDuLecteur((lecteur) => {
    const { chapitres, listes } = composerLeGuide(compendium, lecteur)
    const maison = [...JSON.stringify([chapitres, listes]).matchAll(/.{0,80}(?:règle|valeur|lecture|arbitrage|adaptation) maison.{0,40}/gi)].map(([ou]) => `maison au guide : ${ou}`)
    return chapitres.length && listes.length ? maison : ['guide vide']
  }), [])
})
