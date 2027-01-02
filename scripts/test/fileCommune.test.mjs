// La file commune des parties de la suite (#5041), sous le vrai Vitest et un service de réservation local.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { envDeDepotForge } from '../guards/lib/depotGabarit.mjs'
import { VARIABLE_JETON, VARIABLE_SERVICE, ouvrirLaFile, paquetsDe } from './fileCommune.mjs'
import { FICHIER_RENDU, VARIABLE_PARTIE } from './partition.mjs'

const SUITE = Array.from({ length: 50 }, (_, n) => `t${n}.test.ts`)

/** Le service de cache d'Actions : une clé ne se réserve qu'une fois, sous une `version` de 64 caractères, comme aux journaux des
 *  sondes du 2026-12-31 et du 2027-01-02. */
async function serviceLocal(t) {
  const cles = new Set()
  const serveur = createServer(async (requete, reponse) => {
    let corps = ''
    for await (const morceau of requete) corps += morceau
    const { key, version } = JSON.parse(corps)
    if (version.length !== 64) {
      reponse.writeHead(400, { 'content-type': 'application/json' })
      reponse.end(JSON.stringify({ code: 'invalid_argument', msg: 'version invalid length for cache entry version' }))
      return
    }
    const deja = cles.has(key + version)
    cles.add(key + version)
    reponse.writeHead(deja ? 409 : 200, { 'content-type': 'application/json' })
    reponse.end(JSON.stringify(deja ? { code: 'already_exists', msg: 'cache entry with the same key, version, and scope already exists' } : { ok: true }))
  })
  await new Promise((pret) => serveur.listen(0, '127.0.0.1', pret))
  t.after(() => serveur.close())
  return { url: `http://127.0.0.1:${serveur.address().port}/`, cles }
}

/** Un faux dépôt au vrai Vitest, dont le test `rouge` échoue. */
function depot(t, rouge) {
  const racine = mkdtempSync(join(tmpdir(), 'file-commune-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  mkdirSync(join(racine, 'node_modules'))
  symlinkSync(fileURLToPath(new URL('../../node_modules/vitest', import.meta.url)), join(racine, 'node_modules/vitest'))
  writeFileSync(join(racine, 'package.json'), '{"type":"module"}')
  writeFileSync(join(racine, 'vitest.config.ts'), `export default { cacheDir: ${JSON.stringify(join(racine, 'cache'))}, test: { globals: true, isolate: false, reporters: ['default'] } }`)
  for (const [n, f] of SUITE.entries())
    writeFileSync(join(racine, f), `${n % 7 ? '' : '// @vitest-environment jsdom\n'}test('${n}', () => { ${f === rouge ? "throw new Error('rouge')" : ''} })`)
  writeFileSync(join(racine, 'entree.mjs'), `import { lancerTests } from ${JSON.stringify(new URL('./run.mjs', import.meta.url).href)}
process.exitCode = await lancerTests({ argv: [], racine: ${JSON.stringify(racine)}, verrou: { chemin: ${JSON.stringify(join(racine, 'v.verrou'))}, libelle: 'banc' },
  enumerer: () => ${JSON.stringify(SUITE)}, dejaVerts: () => new Set(JSON.parse(process.env.DEJA_VERTS ?? '[]')) })`)
  return racine
}

/** Joue la partie `i` de deux dans `racine` : son code, sa sortie, ses fichiers rendus. */
async function jouer(racine, i, service, essai = 1, dejaVerts = []) {
  const env = { ...envDeDepotForge(), WFRP_TEST_COEURS: '3', WFRP_TEST_MEMOIRE_MO: '65536', NO_PROXY: '127.0.0.1', GITHUB_RUN_ID: '7' }
  env[VARIABLE_PARTIE] = `${i}/2`
  env[VARIABLE_SERVICE] = service
  env[VARIABLE_JETON] = 'jeton'
  env.GITHUB_RUN_ATTEMPT = String(essai)
  env.DEJA_VERTS = JSON.stringify(dejaVerts)
  const entree = join(racine, 'entree.mjs')
  const p = spawn(process.execPath, [entree], { cwd: racine, env })
  let sortie = ''
  p.stdout.on('data', (d) => { sortie += d })
  p.stderr.on('data', (d) => { sortie += d })
  const code = await new Promise((fin) => p.on('close', fin))
  return { code, sortie, rendus: sortie.split('\n').flatMap((ligne) => FICHIER_RENDU.exec(ligne)?.[2] ?? []) }
}

test('paquetsDe : deux minutes au plus par paquet, dans l’ordre, un fichier plus long seul au sien', () => {
  const tete = { long: 150_000, moyen: 110_000, petit: 10_000 }
  assert.deepEqual(paquetsDe(['long', 'moyen', 'petit', 'court'], tete), [['long'], ['moyen', 'petit'], ['court']])
  assert.deepEqual(paquetsDe(Array.from({ length: 41 }, (_, n) => `c${n}`), {}).map((p) => p.length), [40, 1])
})

test('deux parties se partagent la suite : chaque fichier joué une fois, le rouge rendu par la sienne', { timeout: 60_000 }, async (t) => {
  const { url } = await serviceLocal(t)
  const parties = await Promise.all([1, 2].map((i) => jouer(depot(t, 't3.test.ts'), i, url)))
  const rendus = parties.flatMap((p) => p.rendus)
  assert.deepEqual([...rendus].sort(), [...SUITE].sort(), parties.map((p) => p.sortie).join('\n'))
  for (const { code, rendus: siens, sortie } of parties) {
    const rouge = siens.includes('t3.test.ts')
    assert.equal(code, rouge ? 1 : 0, sortie)
    assert.match(sortie, new RegExp(`^\\[partie\\] [12]/2 : ${siens.length} fichier\\(s\\) sur ${SUITE.length}$`, 'm'))
    assert.match(sortie, new RegExp(`^\\[verts\\] ${siens.length - (rouge ? 1 : 0)}$`, 'm'))
  }
})

test('une partie arrivée quand tout est pris rend vert sans rien jouer ; un essai neuf rouvre la file aux fichiers qui restent', { timeout: 60_000 }, async (t) => {
  const { url } = await serviceLocal(t)
  const racine = depot(t)
  assert.equal((await jouer(racine, 1, url)).rendus.length, SUITE.length)
  const seconde = await jouer(racine, 2, url)
  assert.deepEqual([seconde.code, seconde.rendus], [0, []], seconde.sortie)
  const relance = await jouer(racine, 2, url, 2, SUITE.slice(2))
  assert.deepEqual([relance.code, relance.rendus.sort()], [0, SUITE.slice(0, 2)], relance.sortie)
  const vide = await jouer(racine, 1, url, 3, SUITE)
  assert.deepEqual([vide.code, vide.rendus], [0, []], vide.sortie)
})

test('une partie reprise dans le même essai rejoue tout : ce qu’elle tenait est perdu', { timeout: 60_000 }, async (t) => {
  const { url } = await serviceLocal(t)
  const racine = depot(t)
  await jouer(racine, 1, url)
  const reprise = await jouer(racine, 1, url)
  assert.deepEqual([reprise.code, reprise.rendus.length], [0, SUITE.length], reprise.sortie)
})

test('un fichier dont tout est sauté a son verdict : la partie rend vert', { timeout: 60_000 }, async (t) => {
  const { url } = await serviceLocal(t)
  const racine = depot(t)
  writeFileSync(join(racine, 't4.test.ts'), "test.skip('4', () => {})")
  const { code, sortie } = await jouer(racine, 1, url)
  assert.equal(code, 0, sortie)
  assert.match(sortie, new RegExp(`^\\[verts\\] ${SUITE.length}$`, 'm'))
})

test('service muet : la partie joue sa tranche ; relancée, tout ce qui n’est pas vert', { timeout: 60_000 }, async (t) => {
  const racine = depot(t)
  const muet = 'http://127.0.0.1:9/'
  const parties = [await jouer(racine, 1, muet), await jouer(racine, 2, muet)]
  for (const { sortie } of parties) assert.match(sortie, /^::warning title=File commune::réservation sans réponse : /m)
  assert.deepEqual(parties.flatMap((p) => p.rendus).sort(), [...SUITE].sort())
  assert.deepEqual((await jouer(racine, 1, muet, 2, SUITE.slice(5))).rendus.sort(), SUITE.slice(0, 5))
  assert.equal((await jouer(racine, 1, muet, 2)).rendus.length, SUITE.length, 'aucun essai précédent ne se lit')
})

test('ouvrirLaFile : deux listes différentes ne partagent aucune clé, un accès absent ne demande rien', async (t) => {
  const { url, cles } = await serviceLocal(t)
  const env = { [VARIABLE_SERVICE]: url, [VARIABLE_JETON]: 'jeton', GITHUB_RUN_ID: '7', GITHUB_RUN_ATTEMPT: '1' }
  assert.equal(await ouvrirLaFile(env, { i: 1 }, [['a', 'b']]), 'prise')
  assert.equal(await ouvrirLaFile(env, { i: 1 }, [['a', 'b']]), 'refusee')
  assert.equal(await ouvrirLaFile(env, { i: 1 }, [['a'], ['b']]), 'prise')
  assert.equal(await ouvrirLaFile({}, { i: 1 }, [['a']]), undefined)
  assert.equal(cles.size, 2)
})
