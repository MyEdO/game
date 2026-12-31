// `rangerLesCommuns` (communs.mjs) : ce que deux pages d'un site portent toutes deux n'y est qu'une fois, et chacune le lit où il est.
// MyEdO/game#8044
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { peserLeSite, rangerLesCommuns } from './communs.mjs'

function siteDe(t, fichiers) {
  const site = mkdtempSync(join(tmpdir(), 'communs-'))
  t.after(() => rmSync(site, { recursive: true, force: true }))
  for (const [nom, texte] of Object.entries(fichiers)) {
    mkdirSync(dirname(join(site, nom)), { recursive: true })
    writeFileSync(join(site, nom), texte)
  }
  return { site, lire: (nom) => readFileSync(join(site, nom), 'utf8') }
}
const page = (dossier, listage) => ({
  [`${dossier}/index.html`]: '<!doctype html><html lang="fr"><head><meta charset="utf-8"></head></html>',
  [`${dossier}/noyau.js`]: 'new URL(`complements/a-1.json`,import.meta.url)',
  [`${dossier}/jetons.css`]: '@font-face{src:url(polices/f.ttf)}',
  [`${dossier}/complements/a-1.json`]: '["texte"]',
  [`${dossier}/polices/f.ttf`]: 'police',
  [`${dossier}/textures/mur.jpg`]: 'mur',
  [`${dossier}/modeles/puits.glb`]: 'puits',
  [`${dossier}/modeles/listage.json`]: listage,
})

test('deux pages, dont une au fond d’un dossier, lisent les mêmes communs', (t) => {
  const { site, lire } = siteDe(t, { ...page('ville', '{"a":1}'), ...page('jeux/chasse', '{"b":2}') })
  rangerLesCommuns(site)
  for (const nom of ['complements/a-1.json', 'polices/f.ttf', 'textures/mur.jpg', 'modeles/puits.glb']) {
    assert.ok(existsSync(join(site, 'communs', nom)))
    for (const dossier of ['ville', 'jeux/chasse']) assert.ok(!existsSync(join(site, dossier, nom)))
  }
  for (const dossier of ['ville', 'jeux/chasse']) {
    const lu = (nom, motif) => resolve(site, dossier, motif.exec(lire(`${dossier}/${nom}`))[1])
    assert.equal(lu('noyau.js', /`([^`]+)`/), join(site, 'communs/complements/a-1.json'))
    assert.equal(lu('jetons.css', /url\(([^)]+)\)/), join(site, 'communs/polices/f.ttf'))
    assert.equal(lu('index.html', /<meta name="communs" content="([^"]+)">/), join(site, 'communs'))
  }
  assert.deepEqual(['ville', 'jeux/chasse'].map((dossier) => lire(`${dossier}/modeles/listage.json`)), ['{"a":1}', '{"b":2}'])
})

test('deux contenus sous un même nom refusent le site', (t) => {
  const { site } = siteDe(t, { ...page('ville', '{}'), ...page('chasse', '{}'), 'chasse/textures/mur.jpg': 'autre mur' })
  assert.throws(() => rangerLesCommuns(site), /mur\.jpg des contenus différents/)
})

test('le poids du site se lit par dossier de tête, le plus lourd d’abord', (t) => {
  const { site } = siteDe(t, { 'index.html': 'abc', 'ville/a': '12345', 'ville/b/c': '1' })
  assert.deepEqual(peserLeSite(site), [['ville', 6], ['.', 3]])
})
