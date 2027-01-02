// Une ville sans projet se relève dès qu'elle a son peuplement : ses gens y sont, sans fiche, sans adresse ni place. MyEdO/game#8171
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { estPeuplee, peuplementDe, villesDImmersion } from './construire-une-page.mjs'
import { deposerLesRelevesDuBati } from './releves-du-bati.mjs'

test('une ville sans projet publie les gens de son peuplement, et aucune ne se relève sans projet ni peuplement', async () => {
  const sortie = mkdtempSync(join(tmpdir(), 'releves-8171-')), villes = villesDImmersion().filter(({ source }) => !source)
  try {
    await deposerLesRelevesDuBati(sortie, villes)
    assert.ok(villes.some(({ document }) => estPeuplee(document)) && villes.some(({ document }) => !estPeuplee(document)))
    for (const { document, base } of villes) {
      const fichier = join(sortie, base, 'releve/gens.bin')
      assert.equal(existsSync(fichier), estPeuplee(document), document)
      if (!estPeuplee(document)) continue
      const { gens, locaux } = JSON.parse(gunzipSync(readFileSync(fichier))), { metiers, situations } = JSON.parse(readFileSync(peuplementDe(document), 'utf8')), loges = new Set(locaux.map(({ id }) => id))
      assert.equal(gens.length, [...metiers, ...situations].flatMap(({ habitants }) => habitants).reduce((n, { count }) => n + count, 0), document)
      assert.deepEqual(gens.filter(({ logis }) => !loges.has(logis.local)), [], document)
    }
  } finally {
    rmSync(sortie, { recursive: true, force: true })
  }
})
