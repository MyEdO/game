import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { VUES_DU_BATI } from '../../src/noyau/monde/bati/vues.ts'
import { deplierLzma } from './lzma.js'
import { arrondirLeModele, ensacher } from './ensacher-une-visite.mjs'

const dossier = mkdtempSync(join(tmpdir(), 'visite-')), page = join(dossier, 'page'), sortie = join(dossier, 'sortie')
const morceau = (x) => ({ portes: [{ emprise: `m${x}`, x, z: 0 }], batiments: [] })
/** Un triangle en glTF binaire, ses places puis ses normales. */
function modele(places, normales) {
  const tete = Buffer.from(JSON.stringify({
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 } }] }],
    accessors: [0, 1].map((bufferView) => ({ bufferView, componentType: 5126, count: 3 })), bufferViews: [{ byteOffset: 0 }, { byteOffset: 36 }],
  })), entete = Buffer.alloc(20), corps = Buffer.from(new Float32Array([...places, ...normales]).buffer)
  entete.writeUInt32LE(tete.length, 12)
  return Buffer.concat([entete, tete, Buffer.alloc(8), corps])
}
const TRIANGLE = modele([0, 0, 0, 1.23456789, 0, 0, 0, 0.98765432, 0], [0, 0.6012345, 0.7990735, 0, 0.6012345, 0.7990735, 0, 0.6012345, 0.7990735])
/** Le même contenu sous deux noms, neuf à chaque essai : il se comprime de front. */
const LONG = `${dossier} `.repeat(400)
const dessinsDe = (n) => tableTotale(VUES_DU_BATI, (vue) => `${vue}${n}.bin`)
const FICHIERS = {
  'index.html': '<html></html>', 'jeu.js': 'jeu', 'partieDeScenario-a.js': 'combat', 'assets/filDuBati-x.js': 'fil',
  'complements/regles.json': JSON.stringify(['Épée '.repeat(400)]),
  'complements/a.json': LONG, 'complements/b.json': LONG,
  'textures/mur.jpg': 'mur', 'textures/sol.jpg': 'sol', 'modeles/decor--tonneau.glb': TRIANGLE, 'vues/rue.json': '[{"case":{"x":0,"y":0}}]',
  'ville/ville.json': '{"scene":{"origineDuReleve":{"x":0,"z":0},"props":["tonneau"]}}',
  'ville/releve/bati.bin': gzipSync(JSON.stringify({ dessins: [dessinsDe(900), dessinsDe(5)], morceaux: [morceau(900), morceau(5)] })),
  ...Object.fromEntries([900, 5].flatMap((n) => Object.values(dessinsDe(n))).map((nom) => [`ville/releve/dessins/${nom}`, gzipSync(`dessin ${nom} `.repeat(300) + nom)])),
}
for (const [chemin, contenu] of Object.entries(FICHIERS)) {
  mkdirSync(dirname(join(page, chemin)), { recursive: true })
  writeFileSync(join(page, chemin), contenu)
}
test('une page ensachée rend chacun de ses fichiers depuis ses sacs, et ses images déposées à leur adresse', async () => {
  const mur = createHash('sha256').update('mur').digest('hex')
  const { sacs, dehors } = await ensacher(page, sortie, 'rue', 'La « rue »', { [mur]: '/_blob/mur' })
  assert.deepEqual([sacs, dehors], [3, 0])
  assert.deepEqual(readdirSync(sortie).sort(), ['assets', 'filDesSacs.js', 'index.html', 'jeu.js', 'lzma.js', 'sac.js', 'sacs'])
  const racine = 'https://visite.test/v/', natif = async (adresse, init) => {
    if (adresse.startsWith('/_blob/')) return new Response('déposée')
    const octets = readFileSync(join(sortie, adresse.slice(racine.length))), [, debut, fin] = /bytes=(\d+)-(\d+)/.exec(init?.headers?.Range ?? '') ?? []
    return debut === undefined ? new Response(octets) : new Response(octets.subarray(+debut, +fin + 1), { status: 206 })
  }
  /** Une demande qui fait attendre la page, servie en entier ou par part de sac. */
  class Demande {
    open(_methode, adresse) { this.adresse = adresse }
    setRequestHeader(_nom, valeur) { this.part = /bytes=(\d+)-(\d+)/.exec(valeur).slice(1).map(Number) }
    overrideMimeType() {}
    get status() { return Demande.parts ? 206 : 200 }
    get responseText() { return this.lu }
    send() {
      const octets = readFileSync(join(sortie, this.adresse.slice(racine.length)))
      this.lu = (Demande.parts ? octets.subarray(this.part[0], this.part[1] + 1) : octets).toString('latin1')
    }
  }
  const monde = { fetch: natif, URL: class extends URL {}, Response, Blob, XMLHttpRequest: Demande, location: { href: racine } }
  const sac = readFileSync(join(sortie, 'sac.js'), 'utf8').replace(/^import .*lzma.*$/m, '').replace('import.meta.url', JSON.stringify(`${racine}sac.js`))
  new Function('globalThis', 'URL', 'XMLHttpRequest', 'deplierLzma', 'setTimeout', sac)(monde, monde.URL, Demande, deplierLzma, () => 0)
  const lire = async (chemin) => {
    const reponse = await monde.fetch(racine + chemin)
    return (chemin.includes('/releve/') && !reponse.headers.get('X-Deplie') ? new Response(reponse.body.pipeThrough(new DecompressionStream('gzip'))) : reponse).text()
  }
  for (const nom of ['detail900.bin', 'ebauche5.bin']) assert.ok(await lire(`ville/releve/dessins/${nom}`) === `dessin ${nom} `.repeat(300) + nom, nom)
  assert.equal(await lire('textures/sol.jpg'), 'sol')
  for (const nom of ['a', 'b']) assert.equal(await lire(`complements/${nom}.json`), LONG)
  assert.deepEqual(Buffer.from(await (await monde.fetch(`${racine}modeles/decor--tonneau.glb`)).arrayBuffer()), arrondirLeModele(TRIANGLE))
  assert.equal(await lire('textures/mur.jpg'), 'déposée')
  for (const parts of [true, false]) {
    Demande.parts = parts
    const demande = new Demande()
    demande.open('GET', `${racine}complements/regles.json`, false)
    demande.send()
    assert.deepEqual([demande.status, demande.responseText], [200, FICHIERS['complements/regles.json']])
  }
  rmSync(dossier, { recursive: true })
})

test('un modèle arrondi garde ses places au huitième de millimètre près par mètre, et ses normales au demi-degré', () => {
  const valeurs = (glb) => Array.from({ length: 18 }, (_, i) => glb.readFloatLE(glb.length - 72 + 4 * i)), arrondi = valeurs(arrondirLeModele(TRIANGLE))
  valeurs(TRIANGLE).forEach((v, i) => assert.ok(Math.abs(v - arrondi[i]) <= (i < 9 ? 1 / 8192 : 1 / 256), `valeur ${i}`))
  assert.notDeepEqual(arrondi, valeurs(TRIANGLE))
})
