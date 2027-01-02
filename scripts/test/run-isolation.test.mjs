// ISOLATION entre arbres et entre sessions (#1679 L1c), et lancement de Vitest par `lancerTests`
// (`scripts/test/run.mjs`) :
//   · refus d'un outillage NON LOCAL (`scripts/test/run.mjs`, `scripts/typecheck-fast.mjs`) — la
//     vérification juge le FICHIER que l'appelant va jouer, jamais une résolution de module (qui,
//     elle, remonte les arbres) ;
//   · verrou machine de `scripts/test/run.mjs` (`verrou.mjs`, #2603) — tout run le prend, filtré
//     ou non, sauf emprunt explicite ;
//   · Vitest lancé en processus enfant direct : son code rendu, un arrêt relayé, atelier et verrou
//     rendus après le `close` de chaque enfant.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { refusOutillageLocal } from '../outillage-local.mjs'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { lancerTests } from './run.mjs'
import { prendreVerrou } from './verrou.mjs'
import { VARIABLE_ECARTES, VARIABLE_PARTIE, VARIABLE_ZONE, partieDuFichier } from './partition.mjs'
import { estPidVivantDepuis } from '../guards/lib/pid.mjs'
import { IDENTITE_MESUREE } from './identiteMesuree.mjs'
import { CODE_DIFFERE } from '../guards/lib/codesDeSortie.mjs'
import { envDeDepotForge } from '../guards/lib/depotGabarit.mjs'
import { gitDe } from './gitDeBanc.mjs'
import { PROLOGUE_DE_FAUX_VITEST, VITEST_DE_PARTIE } from './vitestDePartie.testkit.mjs'

/** Vitest de substitution : trace ses arguments dans `TRACE_DOSSIER` (`traceDuCote()`), puis sort sur
 *  `FAUX_VITEST_CODE`, ou attend indéfiniment sous `FAUX_VITEST_ATTENTE`. */
const FAUX_VITEST =
  PROLOGUE_DE_FAUX_VITEST +
  "if (process.env.TRACE_DOSSIER) ecrireTrace(traceDuCote(), JSON.stringify(process.argv.slice(2)))\n" +
  "if (process.env.FAUX_VITEST_ATTENTE) setInterval(() => {}, 1000)\n" +
  "else process.exit(Number(process.env.FAUX_VITEST_CODE ?? 0))\n"

const fixtureRun = (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'run-lancement-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  mkdirSync(join(racine, 'node_modules/vitest'), { recursive: true })
  writeFileSync(join(racine, 'node_modules/vitest/vitest.mjs'), FAUX_VITEST)
  const traces = join(racine, 'traces')
  mkdirSync(traces)
  const env = { ...process.env, GITHUB_RUN_ATTEMPT: '1', WFRP_TEST_COEURS: '4', WFRP_TEST_MEMOIRE_MO: '65536', TRACE_DOSSIER: traces }
  delete env[VARIABLE_PARTIE]
  delete env[VARIABLE_ZONE]
  delete env[VARIABLE_ECARTES]
  return { racine, traces, verrou: { chemin: join(racine, 'geste.verrou'), libelle: 'fixture' }, env }
}

const fixtureDeTranche = (t) => {
  const p = fixtureRun(t)
  const suite = ['moteur.test.ts', 'hote.test.ts']
  return { ...p, env: { ...p.env, [VARIABLE_PARTIE]: '1/1' }, enumerer: () => suite }
}

/** Les traces ÉCRITES du dossier : une trace en cours (`.part`, `ecrireTrace`) n'en est pas une. */
const tracesDe = (traces) => readdirSync(traces).filter((n) => n.endsWith('.json'))

/** Les lancements tracés par le faux Vitest, côté node d'abord : `[côté, pid, argv]`. */
const lancementsDe = (traces) => tracesDe(traces).sort((a, b) => (a.startsWith('node') ? 0 : 1) - (b.startsWith('node') ? 0 : 1))
  .map((n) => [n.split('-')[0], Number(n.split('-')[1].slice(0, -5)), JSON.parse(readFileSync(join(traces, n), 'utf8'))])

const relais = () => ['SIGINT', 'SIGTERM'].map((s) => process.listeners(s))

/** L'`enfant` de `lancerTests` : le vrai `spawn`, chaque lancement porté dans `vus` avec, à son `close`, l'état du
 *  verrou `chemin` (`verrouALaFermeture`). */
const espionDe = (vus, chemin) => (...a) => {
  const p = spawn(...a)
  const vu = { pid: p.pid, ferme: false, verrouALaFermeture: null }
  vus.push(vu)
  p.on('close', () => { vu.ferme = true; vu.verrouALaFermeture = existsSync(chemin) })
  return p
}

/** Dès que `attendus` Vitest sont tracés, `sig` passe aux seuls écouteurs que le lancement a posés depuis `avant`
 *  (`relais()`) ; au-delà de `echeanceMs` sans relais posé, les enfants de `vus` sont tués à la main et `etat.relaye`
 *  reste `false`. */
const signalerAuxRelais = ({ traces, attendus, sig, avant, vus, etat, echeanceMs = 10000 }) => {
  const debut = Date.now()
  const guet = setInterval(() => {
    if (tracesDe(traces).length !== attendus) return
    const poses = process.listeners(sig).filter((l) => !avant[sig === 'SIGINT' ? 0 : 1].includes(l))
    if (!poses.length && Date.now() - debut < echeanceMs) return
    clearInterval(guet)
    etat.nes = Date.now()
    if (!poses.length) { for (const { pid } of vus) process.kill(pid); return }
    etat.relaye = true
    for (const l of poses) l(sig)
  }, 10)
  return guet
}

test('lancerTests : le code de Vitest est rendu tel quel, verrou rendu, relais retirés', async (t) => {
  const p = fixtureRun(t)
  const avant = relais()
  assert.equal(await lancerTests({ ...p, argv: ['src/un.test.ts'], env: { ...p.env, FAUX_VITEST_CODE: '3' } }), 3)
  assert.deepEqual(lancementsDe(p.traces).map(([, , argv]) => argv[0]), ['run'])
  assert.equal(existsSync(p.verrou.chemin), false)
  assert.deepEqual(relais(), avant)
})

test('lancerTests : lancement de Vitest impossible rend 1 et rend le verrou', async (t) => {
  const p = fixtureRun(t)
  const code = await lancerTests({ ...p, argv: ['src/un.test.ts'], env: { ...p.env, VARIABLE_INVALIDE: 'nul\0' } })
  assert.equal(code, 1)
  assert.deepEqual(readdirSync(p.traces), [])
  assert.equal(existsSync(p.verrou.chemin), false)
})

test('lancerTests : annulation en cours relayée à Vitest, atelier et verrou rendus après son close', { timeout: 30000 }, async (t) => {
  const p = fixtureDeTranche(t)
  const controle = new AbortController()
  const avant = relais()
  let nes
  const guet = setInterval(() => {
    if (tracesDe(p.traces).length !== 1) return
    nes = Date.now()
    controle.abort()
  }, 10)
  let code
  try {
    code = await lancerTests({ ...p, argv: [], signal: controle.signal,
      env: { ...p.env, WFRP_TEST_COEURS: '16', FAUX_VITEST_ATTENTE: '1' } })
  } finally { clearInterval(guet) }
  assert.equal(code, 1)
  const lancements = lancementsDe(p.traces)
  assert.deepEqual(lancements.map(([cote]) => cote), ['node'])
  for (const [cote, pid] of lancements) assert.equal(estPidVivantDepuis(pid, nes, IDENTITE_MESUREE), false, cote)
  assert.deepEqual(readdirSync(join(p.racine, 'node_modules/.vitest-split')), [])
  assert.equal(existsSync(p.verrou.chemin), false)
  assert.deepEqual(relais(), avant)
})

for (const [mode, sig] of [['normal', 'SIGINT'], ['normal', 'SIGTERM'], ['tranche', 'SIGINT'], ['tranche', 'SIGTERM']]) {
  test(`lancerTests : ${sig} du processus relayé à chaque Vitest (${mode}), verrou rendu après leur close, atelier et relais retirés`, { timeout: 30000 }, async (t) => {
    const p = fixtureDeTranche(t)
    const tranche = mode === 'tranche'
    if (!tranche) delete p.env[VARIABLE_PARTIE]
    const avant = relais()
    const vus = []
    const etat = { relaye: false, nes: 0 }
    const guet = signalerAuxRelais({ traces: p.traces, attendus: 1, sig, avant, vus, etat })
    let code
    try {
      code = await lancerTests({ ...p, argv: tranche ? [] : ['src/un.test.ts'], enfant: espionDe(vus, p.verrou.chemin),
        env: { ...p.env, WFRP_TEST_COEURS: '4', FAUX_VITEST_ATTENTE: '1' } })
    } finally { clearInterval(guet) }
    assert.equal(etat.relaye, true, `${sig} relayé par un écouteur du lancement`)
    assert.equal(code, 1)
    assert.deepEqual(lancementsDe(p.traces).map(([cote]) => cote), ['node'])
    for (const vu of vus) {
      assert.equal(estPidVivantDepuis(vu.pid, etat.nes, IDENTITE_MESUREE), false, `pid ${vu.pid}`)
      assert.deepEqual([vu.ferme, vu.verrouALaFermeture], [true, true], 'le verrou est encore tenu au close de chaque Vitest')
    }
    const ateliers = join(p.racine, 'node_modules/.vitest-split')
    assert.deepEqual(existsSync(ateliers) ? readdirSync(ateliers) : [], [])
    assert.equal(existsSync(p.verrou.chemin), false)
    assert.deepEqual(relais(), avant)
  })
}

test('lancerTests : sous PARTIE, un Vitest muet s’arrête en nommant ses fichiers sans verdict (#5041)', { timeout: 30000 }, async (t) => {
  const p = fixtureDeTranche(t)
  writeFileSync(join(p.racine, 'node_modules/vitest/vitest.mjs'),
    "process.stdout.write(' ✓ moteur.test.ts (3 tests) 12ms 245 MB heap used\\n')\nsetInterval(() => {}, 1000)\n")
  const code = await lancerTests({ ...p, argv: [], silenceMaxMs: 2000 })
  assert.equal(code, 1)
  const capture = readFileSync(join(p.racine, 'node_modules/.cache', `vitest-run-${process.pid}.txt`), 'utf8')
  assert.match(capture, /^\[partie\] Vitest muet depuis \d+ min, fichier\(s\) sans verdict : hote[^,\n]*$/m)
  assert.equal(existsSync(p.verrou.chemin), false)
})

test('lancerTests : sous PARTIE, un fichier trop long refuse une suite verte en le nommant (#5041)', async (t) => {
  const p = fixtureDeTranche(t)
  writeFileSync(join(p.racine, 'node_modules/vitest/vitest.mjs'), "process.stdout.write(' ✓ moteur.test.ts (3 tests) 900000ms 245 MB heap used\\n')\n")
  assert.equal(await lancerTests({ ...p, argv: [] }), 1)
  const capture = readFileSync(join(p.racine, 'node_modules/.cache', `vitest-run-${process.pid}.txt`), 'utf8')
  assert.ok(capture.split('\n').some((l) => l.startsWith('[travail] REFUS — moteur.test.ts : ')), capture)
})

test('lancerTests : une suite qu’on ne peut énumérer, VIDE comprise, est un REFUS (code 1) sans aucun Vitest lancé (#2651)', async (t) => {
  const p = fixtureRun(t)
  const git = gitDe(p.racine)
  git('init', '-q', '-b', 'main')
  writeFileSync(join(p.racine, 'moteur.ts'), 'export {}\n')
  git('add', '--', 'moteur.ts')
  git('-c', 'user.email=run@example.test', '-c', 'user.name=Run', 'commit', '-q', '-m', 'base')
  const vus = []
  const ecrits = []
  t.mock.method(process.stderr, 'write', (texte) => { ecrits.push(String(texte)); return true })
  const code = await lancerTests({ ...p, argv: [], enfant: espionDe(vus, p.verrou.chemin),
    env: { ...envDeDepotForge(), [VARIABLE_PARTIE]: '1/1', WFRP_TEST_COEURS: '16', WFRP_TEST_MEMOIRE_MO: '65536', TRACE_DOSSIER: p.traces } })
  t.mock.restoreAll()
  assert.equal(code, 1)
  assert.ok(ecrits.some((e) => e.startsWith('[test] REFUS — énumération de la suite impossible : suiteVitest : aucune suite Vitest sous ')), ecrits.join(''))
  const capture = readFileSync(join(p.racine, 'node_modules/.cache', `vitest-run-${process.pid}.txt`), 'utf8')
  assert.match(capture, /^\[test\] REFUS — énumération de la suite impossible : /m, 'la capture porte le refus')
  assert.deepEqual(vus, [])
  assert.equal(existsSync(p.verrou.chemin), false)
})

test('lancerTests : sous PARTIE, Vitest joue EXACTEMENT la tranche — les K parties partitionnent la suite (#2651)', async (t) => {
  const suite = Array.from({ length: 8 }, (_, n) => `moteur${n}.test.ts`)
  const K = 2
  const joues = []
  for (let i = 1; i <= K; i += 1) {
    const p = fixtureRun(t)
    writeFileSync(join(p.racine, 'node_modules/vitest/vitest.mjs'), VITEST_DE_PARTIE)
    for (const n of suite) writeFileSync(join(p.racine, n), 'export {}\n')
    const code = await lancerTests({ ...p, argv: [], enumerer: () => suite,
      env: { ...p.env, WFRP_TEST_COEURS: '16', [VARIABLE_PARTIE]: `${i}/${K}` } })
    assert.equal(code, 0, `partie ${i}`)
    const lancements = lancementsDe(p.traces)
    assert.deepEqual(lancements.map(([cote]) => cote), ['node'], `partie ${i} : nombre de lancements inattendu`)
    const inclus = lancements.flatMap(([, , include]) => include)
    assert.equal(new Set(inclus).size, inclus.length, `partie ${i} : un fichier joué des deux côtés`)
    joues.push(...inclus)
  }
  assert.deepEqual(joues.sort(), [...suite].sort(), 'les parties jouées ne partitionnent pas la suite')
})

test('lancerTests : sous PARTIE et ZONE, Vitest joue la sélection de la zone ; une sélection en échec joue la suite (#5037 L2)', async (t) => {
  const suite = Array.from({ length: 6 }, (_, n) => `moteur${n}.test.ts`)
  const cas = [
    ['sélection', () => ({ fichiers: suite.slice(0, 2), entiere: null, motifs: { lecteur: 2 } }), suite.slice(0, 2)],
    ['échec', () => { throw new Error('graphe illisible') }, suite],
  ]
  for (const [nom, selectionner, attendus] of cas) {
    const p = fixtureRun(t)
    writeFileSync(join(p.racine, 'node_modules/vitest/vitest.mjs'), VITEST_DE_PARTIE)
    for (const n of suite) writeFileSync(join(p.racine, n), 'export {}\n')
    const demandes = []
    const code = await lancerTests({ ...p, argv: [], enumerer: () => suite,
      selectionner: (entree) => { demandes.push(entree); return selectionner() },
      env: { ...p.env, WFRP_TEST_COEURS: '16', [VARIABLE_PARTIE]: '1/1', [VARIABLE_ZONE]: 'roguelite' } })
    assert.equal(code, 0, nom)
    assert.deepEqual(demandes.map(({ suite: s, zone }) => [s, zone]), [[suite, 'roguelite']], nom)
    assert.deepEqual(lancementsDe(p.traces).flatMap(([, , include]) => include).sort(), [...attendus].sort(), nom)
  }
})

test('lancerTests : sous PARTIE, les essais écartés ne se jouent pas ; un écarté absent de la suite ne change rien (#5041)', async (t) => {
  const suite = Array.from({ length: 4 }, (_, n) => `moteur${n}.test.ts`)
  const p = fixtureRun(t)
  writeFileSync(join(p.racine, 'node_modules/vitest/vitest.mjs'), VITEST_DE_PARTIE)
  for (const n of suite) writeFileSync(join(p.racine, n), 'export {}\n')
  const code = await lancerTests({ ...p, argv: [], enumerer: () => suite,
    env: { ...p.env, WFRP_TEST_COEURS: '16', [VARIABLE_PARTIE]: '1/1', [VARIABLE_ECARTES]: 'moteur1.test.ts supprime.test.ts' } })
  assert.equal(code, 0)
  assert.deepEqual(lancementsDe(p.traces).flatMap(([, , include]) => include).sort(), suite.filter((f) => f !== 'moteur1.test.ts'))
})

test('lancerTests : sous ZONE, une tranche vide rend 0 sans lancer Vitest ; sans ZONE, la sélection n’est pas consultée (#5037 L2)', async (t) => {
  const p = fixtureDeTranche(t)
  const vus = []
  let selections = 0
  const code = await lancerTests({ ...p, argv: [], enfant: espionDe(vus, p.verrou.chemin),
    selectionner: () => { selections++; return { fichiers: ['moteur.test.ts'], entiere: null, motifs: { lecteur: 1 } } },
    env: { ...p.env, [VARIABLE_PARTIE]: `${3 - partieDuFichier('moteur.test.ts', 2)}/2`, [VARIABLE_ZONE]: 'roguelite' } })
  assert.equal(code, 0)
  assert.equal(selections, 1)
  assert.deepEqual(vus, [])
  const sans = fixtureDeTranche(t)
  await lancerTests({ ...sans, argv: [], selectionner: () => { selections++; return { fichiers: [], entiere: null, motifs: {} } } })
  assert.equal(selections, 1)
})

test('lancerTests : annulation avant principal interdit aussi énumération PARTIE', async (t) => {
  const p = fixtureRun(t)
  const controle = new AbortController()
  const env = { ...p.env, WFRP_TEST_PARTIE: '1/2' }
  let lectures = 0
  Object.defineProperty(env, 'WFRP_TEST_COEURS', { enumerable: true, get() { if (++lectures === 2) controle.abort(); return '4' } })
  let enumerations = 0
  const code = await lancerTests({ ...p, env, signal: controle.signal, argv: [],
    enumerer: () => { enumerations++; return [] } })
  assert.equal(code, 1)
  assert.equal(enumerations, 0)
  assert.deepEqual(readdirSync(p.traces), [])
  assert.equal(existsSync(p.verrou.chemin), false)
})

test('lancerTests : bornes validées sur le mode réel et une seule option par enfant', async (t) => {
  for (const [nom, argv, memoire, attendu, bornes] of [
    ['camel séparé', ['--maxWorkers', '4'], '17000', 0, [4]],
    ['camel égal', ['--maxWorkers=4'], '17000', 0, [4]],
    ['tirets séparés', ['--max-workers', '4'], '17000', 0, [4]],
    ['tirets égal', ['--max-workers=4'], '17000', 0, [4]],
    ['inférieur', ['--maxWorkers=1'], '17000', 0, [1]],
    ['dépasse la borne', ['--maxWorkers=5'], '17000', 2, []],
    ['trop grand reporter', ['--reporter=json', '--maxWorkers=8'], '65536', 2, []],
    ['trop grand config', ['--config=autre.ts', '--maxWorkers=8'], '65536', 2, []],
    ['trop grand filtre', ['moteur.test.ts', '--maxWorkers=8'], '65536', 2, []],
    ['doublon camel', ['--maxWorkers', '4', '--maxWorkers=4'], '17000', 2, []],
    ['doublon mixte', ['--maxWorkers=4', '--max-workers=2'], '17000', 2, []],
    ['valeur absente', ['--maxWorkers'], '17000', 2, []],
    ['valeur invalide', ['--max-workers=0'], '17000', 2, []],
  ]) {
    const p = fixtureRun(t)
    const erreurs = []
    const error = console.error
    console.error = (...args) => erreurs.push(args.join(' '))
    let code
    try {
      code = await lancerTests({ ...p, argv, env: { ...p.env, WFRP_TEST_COEURS: '16', WFRP_TEST_MEMOIRE_MO: memoire } })
    } finally { console.error = error }
    assert.equal(code, attendu, nom)
    const lancements = lancementsDe(p.traces).map(([, , args]) => args)
    assert.deepEqual(lancements.map((a) => Number(a.find((arg) => arg.startsWith('--maxWorkers='))?.split('=')[1])), bornes, nom)
    for (const args of lancements) assert.equal(args.filter((a) => /^--max-?workers(?:=|$)/i.test(a)).length, 1, nom)
    if (attendu === 2) assert.match(erreurs.join('\n'), /CONCURRENCE_SUPERIEURE_CAPACITE|MAX_WORKERS_DUPLIQUE|MAX_WORKERS_INVALIDE/, nom)
    assert.equal(existsSync(p.verrou.chemin), false, nom)
  }
})

test('entrée absente de l’arbre : refus qui NOMME l’arbre, l’outil et la cause', () => {
  const refus = refusOutillageLocal('/arbres/.wt-42', 'vitest', '/arbres/.wt-42/node_modules/vitest/vitest.mjs', () => false)
  assert.ok(refus, 'une entrée absente doit être refusée')
  assert.match(refus, /vitest/)
  assert.match(refus, /\/arbres\/\.wt-42/)
  assert.match(refus, /AUTRE arbre/)
})

test('entrée présente : aucun refus, et la présence se juge sur CE fichier', () => {
  const entree = '/arbres/.wt-42/node_modules/typescript/bin/tsc'
  const vus = []
  const refus = refusOutillageLocal('/arbres/.wt-42', 'tsc', entree, (p) => {
    vus.push(p)
    return true
  })
  assert.equal(refus, null)
  assert.deepEqual(vus, [entree])
})

test('une entrée présente AILLEURS ne vaut pas présence dans l’arbre', () => {
  const entree = '/arbres/.wt-42/node_modules/vitest/vitest.mjs'
  const refus = refusOutillageLocal('/arbres/.wt-42', 'vitest', entree, (p) => p !== entree)
  assert.ok(refus, 'seul le fichier attendu compte')
})

test('lancerTests : tout filtre prend la même instance, refus sans spawn et emprunt explicite', async (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'run-isolation-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  mkdirSync(join(racine, 'node_modules/vitest'), { recursive: true })
  writeFileSync(join(racine, 'node_modules/vitest/vitest.mjs'), "process.stdout.write(' Test Files 1 passed (1)\\n')")
  const verrou = { chemin: join(racine, 'geste.verrou'), libelle: 'fixture', attente: { echeanceMs: 0, pasMs: 1 } }
  const owner = prendreVerrou(verrou)
  t.after(() => owner.liberer())
  const env = { WFRP_TEST_COEURS: '4', WFRP_TEST_MEMOIRE_MO: '65536' }
  assert.equal(await lancerTests({ racine, verrou, env, argv: ['src/un.test.ts'] }), CODE_DIFFERE)
  assert.equal(existsSync(join(racine, 'node_modules/.cache')), false)
  assert.equal(await lancerTests({ racine, verrou, env: { ...process.env, ...env, ...owner.env }, argv: ['src/un.test.ts'] }), 0)
  assert.equal(existsSync(verrou.chemin), true)
})
