/** Le plan d'exécution du périmètre : budget, mur simulé, surcoûts, mesures apprises. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gitDe } from './gitDeBanc.mjs'
import {
  REPLI_FACTEUR_CI,
  REPLI_SURCOUT_MS,
  SURCOUTS,
  apprendre,
  executerLancements,
  argumentsVitest,
  bilanDuLancement,
  paquetsDeLancement,
  ordreDuLanceur,
  planDuLancement,
  texteDuReel,
  ecrireLesMesures,
  entreeDuCli,
  estimationsDe,
  facteursCi,
  nomDuMemo,
  planDExecution,
  planDuPerimetre,
  rapportDuLancement,
  surcoutObserve,
  texteDeLEchec,
  texteDeLEstimation,
  texteDuMur,
} from './perimetre.mjs'
import { memoCiDe } from './dureesCi.mjs'
import { profilsDuLancement } from './memoire.mjs'
import { dossierDesMesures, mesuresDe } from './mesures.mjs'
import { PORTEE_LOT_S, regimeDeArgv } from './partition.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { bancDeCloture, deriver, forger, lancerVitest, lienDe, moduleVitest } from './perimetre.testkit.mjs'

/** Mesures d'un dossier temporaire où les tests `durees` (`{ [test]: ms }`) ont une durée apprise, surcoûts nuls. */
function mesuresDuLancement(t, durees) {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-regime-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  const mesures = mesuresDe(commun)
  mesures.ecrire('durees.json', durees)
  mesures.ecrire(SURCOUTS, { vitest: 0, node: 0 })
  return mesures
}
const lireNode = (rels) => new Map(rels.map((r) => [r, 'export {}\n']))
/** Workers vitest de chaque régime, distincts : le plan dit sous lesquels il a été calculé. */
const WORKERS_DU_REGIME = { lot: { vitest: 4, node: 1 }, suite: { vitest: 2, node: 1 } }
const workersDe = (regime) => WORKERS_DU_REGIME[regime]

test('régime du lancement : tout retenu (setup touché) mais le budget borne le lancement sous la portée ⇒ `lot`', (t) => {
  const tests = Array.from({ length: 40 }, (_, i) => `src/s${String(i).padStart(2, '0')}.test.ts`)
  const mesures = mesuresDuLancement(t, tableTotale(tests, () => 30000))
  const retenus = new Map(tests.map((f) => [f, { rang: 1_000_000 }]))
  const r = planDuLancement(retenus, { mesures, lire: lireNode, budget: 180, workersDe })
  assert.equal(r.regime, 'lot')
  assert.deepEqual(r.workers, WORKERS_DU_REGIME.lot)
  assert.deepEqual([r.plan.lances.length, r.plan.aLaCI.length, r.plan.murParFamille.vitest], [24, 16, 180000])
})

test('régime du lancement : un rang touché massif dont le mur sous `lot` dépasse la portée ⇒ `suite`, plan RECALCULÉ sous ses workers', (t) => {
  const tests = Array.from({ length: 10 }, (_, i) => `src/t${i}.test.ts`)
  const mesures = mesuresDuLancement(t, tableTotale(tests, () => 200000))
  const retenus = new Map(tests.map((f) => [f, { rang: 0 }]))
  const r = planDuLancement(retenus, { mesures, lire: lireNode, budget: 180, workersDe })
  // Sous lot, 4 workers : 3 × 200 s = 600 s > 294,4 s. Sous suite, 2 workers : 5 × 200 s.
  assert.equal(r.regime, 'suite')
  assert.deepEqual(r.workers, WORKERS_DU_REGIME.suite)
  assert.deepEqual([r.plan.lances.length, r.plan.murParFamille.vitest], [10, 1000000])
})

test('régime du lancement : un mur vitest ÉGAL à la portée reste `lot`', (t) => {
  const mesures = mesuresDuLancement(t, { 'src/a.test.ts': PORTEE_LOT_S * 1000 })
  const r = planDuLancement(new Map([['src/a.test.ts', { rang: 0 }]]), { mesures, lire: lireNode, budget: 180, workersDe })
  assert.deepEqual([r.regime, r.plan.murParFamille.vitest], ['lot', 294400])
})

test('régime du lancement : les workers d’un régime se mesurent UNE fois — les workers rendus sont ceux du plan', (t) => {
  const mesures = mesuresDuLancement(t, { 'src/a.test.ts': 100000, 'src/b.test.ts': 100000 })
  let appels = 0
  // Chaque mesure rend une autre valeur : 1 worker, puis 2.
  const changeant = () => ({ vitest: ++appels, node: 1 })
  const r = planDuLancement(new Map([['src/a.test.ts', { rang: 0 }], ['src/b.test.ts', { rang: 0 }]]), { mesures, lire: lireNode, budget: 180, workersDe: changeant })
  assert.deepEqual([r.regime, r.workers.vitest, r.plan.murParFamille.vitest, appels], ['lot', 1, 200000, 1])
})

test('lancement vitest : `run.mjs` reçoit `--regime=<r>`, que son lanceur lit et retire', () => {
  for (const regime of ['lot', 'suite']) {
    const args = argumentsVitest(['src/a.test.ts', 'src/b.test.ts'], 'rapport.json', regime)
    assert.deepEqual(args.slice(0, 4), ['scripts/test/run.mjs', `--regime=${regime}`, 'src/a.test.ts', 'src/b.test.ts'])
    const lu = regimeDeArgv(args.slice(1))
    assert.equal(lu.regime, regime)
    assert.deepEqual(lu.argv, args.slice(2))
  }
})

test('renommage : le chemin QUITTÉ reste touché sous la racine qui le balayait', async (t) => {
  const racine = forger(t, { 'scripts/i.test.mjs': "import { readdirSync } from 'node:fs'\nreaddirSync('anciens')\n", 'anciens/a.md': 'a\n', 'anciens/b.md': 'b\n' },
    { 'nouveaux/a.md': { de: 'anciens/a.md' } })
  const lien = lienDe((await deriver(racine)), 'scripts/i.test.mjs')
  assert.deepEqual([lien.nature, lien.racine, lien.touche], ['racine balayée', 'anciens', 'anciens/a.md'])
})

test('readFileSync d’un fichier EXACT : retenu quand ce fichier change, pas quand son voisin change', async (t) => {
  const base = { 'scripts/j.test.mjs': "import { readFileSync } from 'node:fs'\nreadFileSync('donnees/lu.json', 'utf8')\n", 'donnees/lu.json': '{}', 'donnees/voisin.json': '{}' }
  const lien = lienDe((await deriver(forger(t, base, { 'donnees/lu.json': '{"a":1}' }))), 'scripts/j.test.mjs')
  assert.deepEqual([lien.nature, lien.racine, lien.touche], ['racine balayée', 'donnees/lu.json', 'donnees/lu.json'])
  assert.equal((await deriver(forger(t, base, { 'donnees/voisin.json': '{"a":1}' }))).retenus.has('scripts/j.test.mjs'), false)
})

test('existsSync d’un fichier qui APPARAÎT : la sonde d’absence est une lecture', async (t) => {
  const racine = forger(t, { 'scripts/k.test.mjs': "import { existsSync } from 'node:fs'\nexistsSync('donnees/drapeau.json')\n" },
    { 'donnees/drapeau.json': '{}' })
  const lien = lienDe((await deriver(racine)), 'scripts/k.test.mjs')
  assert.deepEqual([lien.nature, lien.racine, lien.site], ['racine balayée', 'donnees/drapeau.json', 'scripts/k.test.mjs:2 existsSync'])
})

test('RELAIS inter-module : le site d’appel, ses arguments liés, déclare la racine', async (t) => {
  const racine = forger(t, {
    'scripts/lib/lister.mjs': "import { readdirSync } from 'node:fs'\nexport function listerTests(racine = process.cwd()) {\n  return readdirSync(racine)\n}\n",
    'scripts/l.test.mjs': "import { listerTests } from './lib/lister.mjs'\nlisterTests('donnees')\n",
    'donnees/a.json': '{}',
  }, { 'donnees/a.json': '{"a":1}' })
  const lien = lienDe((await deriver(racine)), 'scripts/l.test.mjs')
  assert.deepEqual([lien.nature, lien.racine, lien.site, lien.specificite], ['racine balayée', 'donnees', 'scripts/l.test.mjs:2 listerTests', 1])
})

test('deux racines balayées couvrent le fichier touché : la plus SPÉCIFIQUE est retenue', async (t) => {
  const racine = forger(t, {
    'scripts/s.test.mjs': "import { readdirSync } from 'node:fs'\nreaddirSync('.')\nreaddirSync('donnees')\n",
    'donnees/a.json': '{}',
  }, { 'donnees/a.json': '{"a":1}' })
  const lien = lienDe((await deriver(racine)), 'scripts/s.test.mjs')
  assert.deepEqual([lien.racine, lien.site, lien.specificite], ['donnees', 'scripts/s.test.mjs:3 readdirSync', 1])
})

/** Rangs : touché 0, racine balayée 1, import d=1 2, import d=2 3. */
const RETENUS = new Map([['t.test.mjs', { rang: 0 }], ['r.test.mjs', { rang: 1 }], ['b.test.mjs', { rang: 2 }], ['a.test.mjs', { rang: 2 }], ['z.test.mjs', { rang: 3 }]])

/** Estimations : 10 s chacun, sauf `b` (2 s). */
const ESTIMATIONS = new Map([...RETENUS.keys()].map((t) => [t, { ms: t === 'b.test.mjs' ? 2000 : 10_000 }]))

test('planDExecution : sous budget, tout est lancé ; seul le touché est hors budget', () => {
  const plan = planDExecution(RETENUS, { budget: 32, estimations: ESTIMATIONS })
  assert.deepEqual([plan.lances, plan.aLaCI, plan.murMs, plan.murBudgeteMs], [['t.test.mjs', 'r.test.mjs', 'b.test.mjs', 'a.test.mjs', 'z.test.mjs'], [], 42_000, 32_000])
  assert.deepEqual(planDExecution(RETENUS, { budget: 31, estimations: ESTIMATIONS }).aLaCI, ['z.test.mjs'], 'la racine balayée compte au budget')
})

test('planDExecution : la coupe passe À L’INTÉRIEUR d’un rang, le moins cher d’abord ; ce qui ne tient plus part à la CI', () => {
  const plan = planDExecution(RETENUS, { budget: 12, estimations: ESTIMATIONS })
  assert.deepEqual([plan.lances, plan.aLaCI], [['t.test.mjs', 'r.test.mjs', 'b.test.mjs'], ['a.test.mjs', 'z.test.mjs']])
  assert.deepEqual(plan.rangs.map((r) => [r.rang, r.murMs, r.lances, r.aLaCI]),
    [['touché', 10_000, 1, 0], ['racine balayée', 10_000, 1, 0], ['import d=1', 2000, 1, 1], ['import d=2', 0, 0, 1]])
})

test('planDExecution : budget 0 = touché seul, hors budget ; la racine balayée part à la CI', () => {
  assert.deepEqual(planDExecution(RETENUS, { budget: 0, estimations: ESTIMATIONS }).lances, ['t.test.mjs'])
  assert.deepEqual(planDExecution(RETENUS, { budget: 0 }).lances, ['t.test.mjs'])
  assert.deepEqual(planDExecution(RETENUS, { budget: 5, estimations: ESTIMATIONS }).aLaCI, ['r.test.mjs', 'a.test.mjs', 'z.test.mjs'])
})

test('planDExecution : le SAC se remplit — A tient, B déborde et part à la CI, C tient dans le reste et est lancé (#2474)', () => {
  const retenus = new Map([['a.test.mjs', { rang: 1, specificite: 1 }], ['b.test.mjs', { rang: 1, specificite: 2 }], ['c.test.mjs', { rang: 1, specificite: 3 }]])
  const estimations = new Map([['a.test.mjs', { ms: 4000 }], ['b.test.mjs', { ms: 9000 }], ['c.test.mjs', { ms: 2000 }]])
  const plan = planDExecution(retenus, { budget: 10, estimations, workers: { node: 1 } })
  assert.deepEqual([plan.lances, plan.aLaCI], [['a.test.mjs', 'c.test.mjs'], ['b.test.mjs']])
})

test('planDExecution : dans un rang, le SIGNAL passe avant le prix', () => {
  const signaux = new Map([['a.test.mjs', { signal: 'symbole' }], ['b.test.mjs', { signal: 'module' }]])
  const plan = planDExecution(RETENUS, { budget: 20, estimations: ESTIMATIONS, signaux })
  assert.deepEqual([plan.lances, plan.aLaCI], [['t.test.mjs', 'r.test.mjs', 'a.test.mjs'], ['b.test.mjs', 'z.test.mjs']])
})

test('planDExecution : la racine balayée s’ordonne par SPÉCIFICITÉ (fichier exact, `src/noyau`, `src`, `.`), puis par coût', () => {
  const retenus = new Map([['racine.test.ts', { rang: 1, specificite: 9000 }], ['src.test.ts', { rang: 1, specificite: 800 }],
    ['exact.test.ts', { rang: 1, specificite: 1 }], ['noyau.test.ts', { rang: 1, specificite: 60 }], ['noyau-bis.test.ts', { rang: 1, specificite: 60 }]])
  const estimations = new Map([['racine.test.ts', { ms: 1000 }], ['src.test.ts', { ms: 1000 }], ['exact.test.ts', { ms: 5000 }], ['noyau.test.ts', { ms: 3000 }], ['noyau-bis.test.ts', { ms: 1000 }]])
  const plan = planDExecution(retenus, { budget: 10, estimations })
  assert.deepEqual([plan.lances, plan.aLaCI], [['exact.test.ts', 'noyau-bis.test.ts', 'noyau.test.ts', 'src.test.ts'], ['racine.test.ts']])
})

test('planDExecution : le budget porte sur le MUR, la somme répartie sur les workers', () => {
  const retenus = new Map(['a', 'b', 'c', 'd'].map((n) => [`src/${n}.test.ts`, { rang: 2 }]))
  const estimations = new Map([...retenus.keys()].map((t) => [t, { ms: 4000 }]))
  assert.deepEqual(planDExecution(retenus, { budget: 5, estimations, workers: { vitest: 4 } }).aLaCI, [])
  assert.deepEqual(planDExecution(retenus, { budget: 5, estimations, workers: { vitest: 1 } }).lances, ['src/a.test.ts'])
  assert.deepEqual(planDExecution(retenus, { budget: 5, estimations, workers: { vitest: 4 }, surcouts: { vitest: 2000 } }).lances, [],
    'le surcoût de lancement compte au mur')
})

test('mur du plan : ordonnancement simulé sur les workers effectifs + surcoût, par famille lancée ; les familles s’additionnent', () => {
  const estimations = new Map([['src/a.test.ts', { ms: 4000 }], ['src/b.test.ts', { ms: 2000 }], ['scripts/n.test.mjs', { ms: 3000 }]])
  const workers = { vitest: 4, node: 8 }
  const plan = (tests, options) => planDExecution(new Map(tests.map((t) => [t, { rang: 0 }])), { estimations, ...options })
  assert.equal(plan(['src/a.test.ts', 'src/b.test.ts'], { workers }).murMs, 4000, 'le plus long fichier borne le mur')
  assert.equal(plan(['src/a.test.ts', 'src/b.test.ts'], { workers: { vitest: 1 } }).murMs, 6000)
  const deux = plan(['src/a.test.ts', 'src/b.test.ts', 'scripts/n.test.mjs'], { workers, surcouts: { vitest: 500, node: 700 } })
  assert.deepEqual([deux.murMs, deux.murParFamille], [4000 + 500 + 3000 + 700, { vitest: 4500, node: 3700 }])
  assert.deepEqual(plan(['scripts/n.test.mjs'], { workers, surcouts: { vitest: 500, node: 700 } }).murParFamille, { vitest: 0, node: 3700 }, 'une famille non lancée ne paie pas son surcoût')
  assert.equal(plan([], { workers, surcouts: { vitest: 500 } }).murMs, 0)
})

test('mur du plan : un surcoût par LANCEMENT — des chemins assez longs pour deux paquets d’argv en paient deux', () => {
  const tests = Array.from({ length: 160 }, (_, i) => `src/${'x'.repeat(200)}${String(i).padStart(3, '0')}.test.ts`)
  assert.equal(paquetsDeLancement(tests).length, 2)
  const estimations = new Map(tests.map((t) => [t, { ms: 1000 }]))
  const plan = planDExecution(new Map(tests.map((t) => [t, { rang: 0 }])), { estimations, workers: { vitest: 160 }, surcouts: { vitest: 500 } })
  assert.equal(plan.murParFamille.vitest, 2 * 1000 + 2 * 500)
  assert.equal(paquetsDeLancement(tests.slice(0, 2)).length, 1)
})

test('paquets utiles : plafond séquentiel, inconnues et longues isolées, union exacte puis plafond argv', () => {
  const tests = ['f', 'd', 'b', 'e', 'a', 'c']
  const estimations = new Map([['a', { ms: 2 }], ['b', { ms: 3 }], ['c', { ms: 0 }], ['e', { ms: 8 }], ['f', { ms: 2 }]])
  const paquets = paquetsDeLancement(tests, { estimations, plafondMs: 5 })
  assert.deepEqual(paquets, [['a', 'b'], ['c'], ['d'], ['e'], ['f']])
  assert.deepEqual(paquets.flat(), [...tests].sort())
  assert.equal(new Set(paquets.flat()).size, tests.length)
  assert.deepEqual(paquetsDeLancement([...tests, 'a'], { estimations, plafondMs: 5 }), paquets)
  const longs = Array.from({ length: 160 }, (_, i) => `${String(i).padStart(3, '0')}${'x'.repeat(200)}`)
  const groupes = paquetsDeLancement(longs, { estimations: new Map(longs.map((t) => [t, { ms: 1 }])), plafondMs: 100 })
  assert.deepEqual(groupes.map((p) => p.length), [100, 60])
  const argv = paquetsDeLancement(longs, { estimations: new Map(longs.map((t) => [t, { ms: 1 }])), plafondMs: 160 })
  assert.equal(argv.length, 2)
  assert.deepEqual(argv.flat(), longs)
  assert.equal(new Set(argv.map((_, i) => rapportDuLancement('/r', 42)('node', i))).size, argv.length)
})

test('plan Node : acquisition simulée sur un worker, paquets séquentiels sous le plafond de trente minutes, quel que soit le budget', () => {
  const tests = ['scripts/a.test.mjs', 'scripts/b.test.mjs', 'scripts/c.test.mjs']
  const retenus = new Map(tests.map((t) => [t, { rang: 0 }]))
  const estimations = new Map(tests.map((t) => [t, { ms: 1000 }]))
  for (const budget of [0, 2]) {
    const plan = planDExecution(retenus, { estimations, budget, workers: { node: 8 }, workersNode: () => 1, surcouts: { node: 10 } })
    assert.deepEqual(plan.paquets.node, [tests])
    assert.deepEqual(plan.concurrencesNode, [1])
    assert.equal(plan.murParFamille.node, 3010)
  }
  const grands = new Map(tests.map((t) => [t, { ms: 1_000_000 }]))
  assert.deepEqual(planDExecution(retenus, { estimations: grands, budget: 9000 }).paquets.node, tests.map((t) => [t]))
})

test('plan Node : profils de la configuration reporters effective, source modifiée et réacquisition', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-profils-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const tests = ['scripts/a.test.mjs', 'scripts/b.test.mjs']
  mkdirSync(join(racine, 'scripts'))
  for (const fichier of tests) writeFileSync(join(racine, fichier), 'export {}')
  const memos = { 'durees.json': tableTotale(tests, () => 1000) }
  const mesures = { lire: (nom, valider = (x) => x) => valider(memos[nom] ?? {}) }
  const configurationNode = { racine, env: {} }
  const p = { mesures, lire: () => new Map(), budget: 180, workers: { node: 8 }, configurationNode }
  const retenus = new Map(tests.map((f) => [f, { rang: 0 }]))
  const mur = () => planDuPerimetre(retenus, p).plan.murParFamille.node
  assert.equal(mur(), 2000 + REPLI_SURCOUT_MS.node)
  const argv = ['--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
    `--test-reporter=${new URL('./dureesNodeTest.mjs', import.meta.url).href}`, '--test-reporter-destination=ailleurs.json']
  const profils = profilsDuLancement({ racine, fichiers: tests, argv, mesures, env: {} })
  memos['memoire-node.json'] = Object.fromEntries(profils.entrees.map((e) => [e.cle, {
    fichier: e.fichier, blob: e.blob, picOctets: 100, parentOctets: 20, descendantsInclus: true, metrique: 'working-set',
  }]))
  assert.equal(mur(), 1000 + REPLI_SURCOUT_MS.node)
  configurationNode.forcer = true
  assert.equal(mur(), 2000 + REPLI_SURCOUT_MS.node)
  configurationNode.forcer = false
  writeFileSync(join(racine, tests[0]), 'export const modifie = 1')
  assert.equal(mur(), 2000 + REPLI_SURCOUT_MS.node)
})

test('paquet achevé : apprentissage visible avant le suivant interrompu, rouge agrégé sans rejeu', async (t) => {
  const b = bancDeCloture(t, 'scripts/a.test.mjs', ['node', 'node', 'node'])
  let appels = 0
  b.options.workers.node = 8
  const rendu = await executerLancements(b.options, { lancerNode: async () => {
    const lancement = b.options.lancements[appels++]
    writeFileSync(lancement.sortie, b.rapport)
    if (appels === 1) return { code: 1, concurrence: 1, arret: { etat: 'mort' } }
    assert.equal(b.ecritures.filter(([nom]) => nom === 'durees.json').length, 1)
    assert.ok(b.journal.some((s) => s.includes('servis 1, plan 8')))
    return { code: 0, concurrence: 1, annulee: true, arret: { etat: 'mort' } }
  } })
  assert.equal(appels, 2)
  assert.equal(rendu.code, 1)
  assert.equal(rendu.joues.length, 2)
  assert.equal(b.ecritures.filter(([nom]) => nom === 'durees.json').length, 1)
  assert.equal(existsSync(b.options.lancements[1].sortie), true)
})

/** Le mur du plan de `durees` (`{ [test]: ms }`), tous au rang touché, sur `workers`, sous `environnementDe`. */
const murDuPlan = (durees, workers, environnementDe) => planDExecution(new Map(Object.keys(durees).map((t) => [t, { rang: 0 }])),
  { estimations: new Map(Object.entries(durees).map(([t, ms]) => [t, { ms }])), workers, environnementDe }).murMs

/** Vitest mêlé (#3412) : durées décroissantes a, b, c, d, environnements jsdom, node, node, jsdom. */
const VITEST_MELE = { 'src/a.test.tsx': 3000, 'src/b.test.ts': 2000, 'src/c.test.ts': 2000, 'src/d.test.tsx': 1000 }
const environnementDuMele = (t) => (t.endsWith('.tsx') ? 'jsdom' : 'node')

test('ordreDuLanceur : vitest groupe l’ordre par durée décroissante par environnement, dans l’ordre de première apparition (#3412)', () => {
  const ordre = (environnementDe) => ordreDuLanceur('vitest', Object.entries(VITEST_MELE).reverse(), { environnementDe }).map(([t]) => t)
  assert.deepEqual(ordre(environnementDuMele), ['src/a.test.tsx', 'src/d.test.tsx', 'src/b.test.ts', 'src/c.test.ts'])
  assert.deepEqual(ordre(undefined), ['src/a.test.tsx', 'src/b.test.ts', 'src/c.test.ts', 'src/d.test.tsx'], 'environnement illisible : un seul groupe')
})

test('mur simulé (#3412) : le plan et le surcoût simulent l’ordre groupé par environnement — 5 s groupé contre 4 s sans environnement', () => {
  assert.equal(murDuPlan(VITEST_MELE, { vitest: 2 }, environnementDuMele), 5000)
  assert.equal(murDuPlan(VITEST_MELE, { vitest: 2 }), 4000)
  assert.equal(surcoutObserve('vitest', 6000, VITEST_MELE, { vitest: 2 }, environnementDuMele), 1000)
  assert.equal(bilanDuLancement('vitest', 6000, { appris: VITEST_MELE, workers: 2 }, 2, environnementDuMele).surcout, 1000)
})

test('plan du lancement (#3412) : le mur vitest simule l’ordre groupé par les environnements lus des docblocks, rendus pour l’apprentissage', (t) => {
  const mesures = mesuresDuLancement(t, VITEST_MELE)
  const lire = (rels) => new Map(rels.map((r) => [r, r.endsWith('.tsx') ? '// @vitest-environment jsdom\n' : 'export {}\n']))
  const r = planDuLancement(new Map(Object.keys(VITEST_MELE).map((f) => [f, { rang: 0 }])), { mesures, lire, budget: 180, workersDe: () => ({ vitest: 2, node: 1 }) })
  assert.equal(r.plan.murParFamille.vitest, 5000)
  assert.deepEqual(Object.keys(VITEST_MELE).map(r.environnementDe), ['jsdom', 'node', 'node', 'jsdom'])
})

test('mur simulé (sonde 1 #2474) : node démarre ses fichiers dans l’ordre LEXICAL — a, b à 1 s puis c à 3 s sur 2 workers : 4 s ; Vitest par durée décroissante : 3 s', () => {
  assert.equal(murDuPlan({ 'scripts/c.test.mjs': 3000, 'scripts/b.test.mjs': 1000, 'scripts/a.test.mjs': 1000 }, { node: 2 }), 4000)
  assert.equal(murDuPlan({ 'src/a.test.ts': 1000, 'src/b.test.ts': 1000, 'src/c.test.ts': 3000 }, { vitest: 2 }), 3000)
})

/** 30 fichiers de 10 s, puis le plus long (100 s) en FIN de lexique, sur 15 workers (sonde 3 #2474, durées synthétiques). */
const LONG_EN_FIN = { ...Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`scripts/a${String(i).padStart(2, '0')}.test.mjs`, 10_000])), 'scripts/z.test.mjs': 100_000 }

test('mur simulé : un parent Node sous le plafond de paquet, le long démarre au premier worker libre', () => {
  assert.equal(murDuPlan(LONG_EN_FIN, { node: 15 }), 20_000 + 100_000)
})

test('surcoutObserve : mur réel − mur simulé sur les workers effectifs, plancher 0 ; le démarrage tardif du plus long n’est pas du surcoût', () => {
  assert.equal(surcoutObserve('node', 120_300, LONG_EN_FIN, { node: 15 }), 300)
  assert.equal(surcoutObserve('node', 52_500, { 'scripts/a.test.mjs': 50_000, 'scripts/b.test.mjs': 500, 'scripts/c.test.mjs': 500 }, { node: 15 }), 2500, 'le plus long fichier n’est pas du surcoût')
  assert.equal(surcoutObserve('node', 10_000, { 'scripts/a.test.mjs': 4000, 'scripts/b.test.mjs': 4000 }, { node: 4 }), 6000)
  assert.equal(surcoutObserve('vitest', 10_000, { 'src/a.test.ts': 4000, 'src/b.test.ts': 4000 }, { vitest: 1, node: 4 }), 2000)
  assert.equal(surcoutObserve('vitest', 1000, { 'src/a.test.ts': 4000, 'src/b.test.ts': 4000 }, { vitest: 1 }), 0)
})

/** Les durées d'une course CI (`memoCiDe`) et l'environnement Vitest de chaque test (`null` : illisible). */
const CI = { run: 37724465833, vitest: { 'src/n.test.ts': 1000, 'src/j.test.tsx': 1000, 'src/l.test.ts': 9999, 'src/illisible.test.ts': 100 }, node: { 'scripts/c.test.mjs': 2000, 'scripts/l.test.mjs': 1 } }
const environnementDuTest = (t) => ({ 'src/n.test.ts': 'node', 'src/j.test.tsx': 'jsdom', 'src/l.test.ts': 'node' })[t] ?? null

test('estimationsDe : la durée apprise ICI prime, puis la durée CI × le facteur de sa population, sinon INCONNUE', () => {
  const locales = { 'src/l.test.ts': 500, 'scripts/l.test.mjs': 700 }
  const facteurs = facteursCi({ locales, ci: CI, environnementDe: environnementDuTest })
  const tests = ['src/l.test.ts', 'scripts/l.test.mjs', 'src/n.test.ts', 'src/j.test.tsx', 'scripts/c.test.mjs', 'src/illisible.test.ts', 'scripts/z.test.mjs']
  const estimations = estimationsDe(tests, { locales, ci: CI, facteurs, environnementDe: environnementDuTest })
  assert.deepEqual([...estimations].map(([t, { ms, source, population }]) => [t, ms, source, population ?? null]), [
    ['src/l.test.ts', 500, 'locale', null],
    ['scripts/l.test.mjs', 700, 'locale', null],
    ['src/n.test.ts', Math.round(1000 * REPLI_FACTEUR_CI['vitest-node']), 'ci', 'vitest-node'],
    ['src/j.test.tsx', Math.round(1000 * REPLI_FACTEUR_CI['vitest-jsdom']), 'ci', 'vitest-jsdom'],
    ['scripts/c.test.mjs', Math.round(2000 * REPLI_FACTEUR_CI.node), 'ci', 'node'],
    ['src/illisible.test.ts', null, 'inconnue', null],
    ['scripts/z.test.mjs', null, 'inconnue', null],
  ])
  assert.deepEqual([estimations.get('src/n.test.ts').run, estimations.get('src/n.test.ts').ciMs], [37724465833, 1000])
  assert.deepEqual([...estimationsDe(tests, { locales })].map(([, { source }]) => source), ['locale', 'locale', 'inconnue', 'inconnue', 'inconnue', 'inconnue', 'inconnue'], 'sans CI : apprise ou inconnue')
})

test('facteursCi : Σlocal/ΣCI des paires dès 10 ; dessous, le repli de banc, pour CHAQUE population', () => {
  for (const population of ['vitest-node', 'vitest-jsdom', 'node']) assert.ok(Number.isFinite(REPLI_FACTEUR_CI[population]) && REPLI_FACTEUR_CI[population] > 0, `repli de banc mesuré pour ${population}`)
  const noms = (n, prefixe, ext) => Array.from({ length: n }, (_, i) => `${prefixe}${i}.test.${ext}`)
  const [vitestNode, jsdom, node] = [noms(10, 'src/n', 'ts'), noms(9, 'src/j', 'tsx'), noms(3, 'scripts/m', 'mjs')]
  const ci = { vitest: tableTotale([...vitestNode, ...jsdom], () => 100), node: tableTotale(node, () => 100) }
  const locales = Object.fromEntries([...vitestNode.map((t, i) => [t, i < 5 ? 100 : 300]), ...jsdom.map((t) => [t, 1000]), ...node.map((t) => [t, 50])])
  const environnementDe = (t) => t.endsWith('.tsx') ? 'jsdom' : 'node'
  assert.deepEqual(facteursCi({ locales, ci, environnementDe }), {
    'vitest-node': { valeur: 2, paires: 10, origine: 'paires' },
    'vitest-jsdom': { valeur: REPLI_FACTEUR_CI['vitest-jsdom'], paires: 9, origine: 'repli' },
    node: { valeur: REPLI_FACTEUR_CI.node, paires: 3, origine: 'repli' },
  })
  const node10 = noms(10, 'scripts/p', 'mjs')
  assert.deepEqual(facteursCi({ locales: tableTotale(node10, () => 50), ci: { node: tableTotale(node10, () => 100) }, environnementDe }).node,
    { valeur: 0.5, paires: 10, origine: 'paires' }, 'node se calibre dès 10 paires')
})

test('texte d’une estimation et d’un mur : apprise ici, CI calibrée ou non, inconnue ; un mur qui ignore des tests sans durée est un MINORANT', () => {
  assert.equal(texteDeLEstimation({ ms: 2500, source: 'locale' }), ' ~2.5 s (apprise ici)')
  assert.equal(texteDeLEstimation({ ms: 900, source: 'ci', run: 37724465833, population: 'vitest-node', facteur: { valeur: 0.9, paires: 3, origine: 'repli' } }),
    ' ~0.9 s (CI 37724465833 × 0.90 repli de banc, vitest-node)')
  assert.equal(texteDeLEstimation({ ms: 2100, source: 'ci', run: 1, population: 'vitest-jsdom', facteur: { valeur: 2.1, paires: 40, origine: 'paires' } }), ' ~2.1 s (CI 1 × 2.10, vitest-jsdom)')
  assert.equal(texteDeLEstimation({ ms: 11_700, source: 'ci', run: 1, population: 'node', facteur: { valeur: 5.85, paires: 0, origine: 'repli' } }), ' ~11.7 s (CI 1 × 5.85 repli de banc, node)')
  assert.equal(texteDeLEstimation({ ms: null, source: 'inconnue' }), ' durée inconnue')
  assert.equal(texteDuMur(3000), '3.0 s')
  assert.equal(texteDuMur(1000, { sansDuree: 2 }), '≥ 1.0 s (minorant : 2 test(s) sans durée)')
})

test('mur : la part estimée depuis la CI se nomme — ABSORBÉE par le plus long quand il est appris ici (DoD 3 #2497)', () => {
  const retenus = new Map(['long', 'x1', 'x2'].map((n) => [`scripts/${n}.test.mjs`, { rang: 1 }]))
  const estimations = new Map([['scripts/long.test.mjs', { ms: 150_000, source: 'locale' }], ['scripts/x1.test.mjs', { ms: 1000, source: 'ci' }], ['scripts/x2.test.mjs', { ms: 1000, source: 'ci' }]])
  const plan = planDExecution(retenus, { budget: 300, estimations, workers: { node: 15 } })
  assert.deepEqual([plan.lances.length, plan.murMs, plan.murCiMs, plan.nCi], [3, 150_000, 0, 2])
  assert.equal(texteDuMur(plan.murMs, plan), '150.0 s, dont 0.0 s estimées depuis la CI (2 test(s), absorbées par le plus long)')
  assert.equal(texteDuMur(plan.rangs[0].murMs, plan.rangs[0]), '150.0 s, dont 0.0 s estimées depuis la CI (2 test(s), absorbées par le plus long)')
})

test('mur : quand les durées CI font le mur, toute sa part se dit estimée depuis la CI (DoD 3 #2497, cas opposé)', () => {
  const retenus = new Map(['long', 'x1', 'x2'].map((n) => [`scripts/${n}.test.mjs`, { rang: 1 }]))
  const estimations = new Map([['scripts/long.test.mjs', { ms: 150_000, source: 'ci' }], ['scripts/x1.test.mjs', { ms: 1000, source: 'ci' }], ['scripts/x2.test.mjs', { ms: 1000, source: 'ci' }]])
  const plan = planDExecution(retenus, { budget: 300, estimations, workers: { node: 15 } })
  assert.equal(texteDuMur(plan.murMs, plan), '150.0 s, dont 150.0 s estimées depuis la CI (3 test(s))')
})

test('planDExecution : une durée INCONNUE part à la CI hors du rang touché, sans couper les suivants ; touchée, elle est lancée et son mur se dit MINORANT', () => {
  const retenus = new Map([['scripts/t.test.mjs', { rang: 0 }], ['src/u.test.ts', { rang: 0 }], ['scripts/a.test.mjs', { rang: 1 }], ['src/i.test.ts', { rang: 1 }], ['scripts/b.test.mjs', { rang: 2 }]])
  const estimations = estimationsDe([...retenus.keys()], { locales: { 'scripts/t.test.mjs': 1000, 'scripts/a.test.mjs': 2000, 'scripts/b.test.mjs': 3000 } })
  const plan = planDExecution(retenus, { budget: 10, estimations })
  assert.deepEqual([plan.lances, plan.aLaCI], [['src/u.test.ts', 'scripts/t.test.mjs', 'scripts/a.test.mjs', 'scripts/b.test.mjs'], ['src/i.test.ts']])
  assert.deepEqual(plan.rangs.map((r) => [r.rang, r.lances, r.aLaCI, r.inconnues, r.sansDuree]),
    [['touché', 2, 0, 1, 1], ['racine balayée', 1, 1, 1, 0], ['import d=1', 1, 0, 0, 0]])
  assert.equal(plan.sansDuree, 1)
})

test('bilanDuLancement : le surcoût se simule sur les workers SERVIS, pas ceux du plan ; sans servis, aucun surcoût', () => {
  const appris = { 'src/a.test.ts': 4000, 'src/b.test.ts': 4000, 'src/c.test.ts': 4000, 'src/d.test.ts': 4000 }
  // Servis 4 : mur simulé 4 s, surcoût 10 − 4 = 6 s ; sur les 2 du plan, il serait de 10 − 8 = 2 s.
  assert.deepEqual(bilanDuLancement('vitest', 10_000, { appris, workers: 4 }, 2),
    { surcout: 6000, texte: 'vitest : 4 fichier(s), mur réel 10.0 s, servis 4, plan 2 ; surcoût observé 6.0 s' })
  assert.deepEqual(bilanDuLancement('vitest', 10_000, { appris, workers: 4 }, 4),
    { surcout: 6000, texte: 'vitest : 4 fichier(s), mur réel 10.0 s ; surcoût observé 6.0 s' })
  assert.deepEqual(bilanDuLancement('vitest', 10_000, { appris, workers: null }, 2),
    { surcout: null, texte: 'vitest : 4 fichier(s), mur réel 10.0 s ; workers servis non rapportés : aucun surcoût appris' })
})


test('apprendre : le rapport d’UN lancement (arrondi) se fusionne dans les mesures, chemins relatifs, puis s’efface ; celui d’un autre lancement reste', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const cache = join(racine, 'cache')
  const commun = join(racine, 'commun')
  mkdirSync(cache)
  const rapport = rapportDuLancement(cache, 1)
  mesuresDe(commun).ecrire('durees.json', { 'src/ancien.test.ts': 7, 'src/v.test.ts': 1 })
  writeFileSync(rapport('vitest', 0), JSON.stringify({ workers: 3, durees: { [join(racine, 'src', 'v.test.ts')]: 250.2 }, echecs: [join(racine, 'src', 'v.test.ts')] }))
  writeFileSync(rapport('node', 1), JSON.stringify({ durees: { [join(racine, 'scripts', 'n.test.mjs')]: 41.6 }, echecs: [] }))
  assert.deepEqual(apprendre(racine, rapport('vitest', 0), mesuresDe(commun), 'vitest', 4), { appris: { 'src/v.test.ts': 250 }, workers: 3, echecs: ['src/v.test.ts'] })
  assert.deepEqual([existsSync(rapport('vitest', 0)), existsSync(rapport('node', 1))], [false, true])
  assert.deepEqual(apprendre(racine, rapport('node', 1), mesuresDe(commun), 'node', 15), { appris: { 'scripts/n.test.mjs': 42 }, workers: 15, echecs: [] })
  assert.deepEqual(mesuresDe(commun).lire('durees.json'), { 'src/ancien.test.ts': 7, 'src/v.test.ts': 250, 'scripts/n.test.mjs': 42 })
  assert.equal(existsSync(rapport('node', 1)), false)
})

test('apprendre : le rapport du paquet 1 n’est JAMAIS attribué au paquet 2, même après un échec d’écriture (sonde C3 du juge, inversée)', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-c3-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  t.mock.method(console, 'log', () => {})
  const rapport = rapportDuLancement(racine, 4242)
  assert.notEqual(rapport('vitest', 0), rapport('vitest', 1), 'un rapport par lancement')
  let echecs = 1
  const ecrits = []
  const mesures = { lire: () => ({}), ecrire: (nom, e) => { if (echecs-- > 0) throw new Error('verrou tenu'); ecrits.push([nom, e]) } }
  lancerVitest(rapport('vitest', 0), [moduleVitest(join(racine, 'src', 'a.test.ts'), 60000)])
  assert.deepEqual(apprendre(racine, rapport('vitest', 0), mesures, 'vitest', 2), { appris: { 'src/a.test.ts': 60000 }, workers: 2, echecs: [] })
  lancerVitest(rapport('vitest', 1), [moduleVitest(join(racine, 'src', 'b.test.ts'), 1000)])
  assert.deepEqual(apprendre(racine, rapport('vitest', 1), mesures, 'vitest', 2), { appris: { 'src/b.test.ts': 1000 }, workers: 2, echecs: [] })
  assert.deepEqual(ecrits, [['durees.json', { 'src/b.test.ts': 1000 }]])
})

test('apprendre : un paquet SANS rapport apprend {} — le rapport du paquet précédent, écriture échouée, est effacé (sonde C3-bis du juge, inversée)', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-c3b-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  t.mock.method(console, 'log', () => {})
  const rapport = rapportDuLancement(racine, 4242)
  const mesures = { lire: () => ({}), ecrire: () => { throw new Error('verrou tenu') } }
  lancerVitest(rapport('vitest', 0), [moduleVitest(join(racine, 'src', 'a.test.ts'), 60000)])
  assert.deepEqual(apprendre(racine, rapport('vitest', 0), mesures, 'vitest', 2), { appris: { 'src/a.test.ts': 60000 }, workers: 2, echecs: [] })
  assert.equal(existsSync(rapport('vitest', 0)), false, 'le rapport ne survit pas à son lancement')
  assert.deepEqual(apprendre(racine, rapport('vitest', 1), mesures, 'vitest', 2), { appris: {}, workers: null, echecs: [] })
})

test('mesures : sous le répertoire git COMMUN, le même depuis un worktree lié', (t) => {
  const racine = forger(t, {}, {}, { commiter: false })
  const lie = mkdtempSync(join(tmpdir(), 'perimetre-lie-'))
  rmSync(lie, { recursive: true, force: true })
  t.after(() => rmSync(lie, { recursive: true, force: true }))
  gitDe(racine)('worktree', 'add', '-q', lie)
  assert.equal(dossierDesMesures(lie), dossierDesMesures(racine))
  assert.equal(dossierDesMesures(racine).split(/[\\/]/).slice(-2).join('/'), '.git/perimetre')
})

test('mesures : une durée qui n’est pas un nombre fini ≥ 0 ne se lit pas — le budget coupe toujours (sonde NaN du juge)', (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-memo-valeurs-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  writeFileSync(join(commun, 'durees.json'), JSON.stringify({ 'scripts/a.test.mjs': 'lent', 'scripts/b.test.mjs': 500000, 'scripts/c.test.mjs': 1000, 'scripts/d.test.mjs': -1, 'scripts/e.test.mjs': null }))
  const durees = mesuresDe(commun).lire('durees.json')
  assert.deepEqual(durees, { 'scripts/b.test.mjs': 500000, 'scripts/c.test.mjs': 1000 })
  const retenus = new Map([['scripts/a.test.mjs', { rang: 2 }], ['scripts/b.test.mjs', { rang: 2 }], ['scripts/c.test.mjs', { rang: 2 }]])
  const plan = planDExecution(retenus, { budget: 180, estimations: estimationsDe([...retenus.keys()], { locales: durees }), workers: { node: 1, vitest: 1 }, surcouts: { node: 0, vitest: 0 } })
  assert.deepEqual([plan.lances, plan.aLaCI, plan.murMs], [['scripts/c.test.mjs'], ['scripts/a.test.mjs', 'scripts/b.test.mjs'], 1000])
})

test('apprendre : une écriture des mesures qui échoue s’imprime avec sa cause, ne lève pas, et EFFACE le rapport de son lancement', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-echec-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const rapport = rapportDuLancement(racine, 1)
  writeFileSync(rapport('node', 0), JSON.stringify({ durees: { [join(racine, 'scripts', 'n.test.mjs')]: 41.6 }, echecs: [] }))
  const imprime = []
  t.mock.method(console, 'log', (texte) => { imprime.push(texte) })
  const enPanne = { lire: () => ({}), ecrire: () => { throw new Error('verrou tenu') } }
  assert.deepEqual(apprendre(racine, rapport('node', 0), enPanne, 'node', 15), { appris: { 'scripts/n.test.mjs': 42 }, workers: 15, echecs: [] })
  assert.deepEqual(imprime, ['[perimetre] mesures non écrites — verrou tenu'])
  assert.equal(existsSync(rapport('node', 0)), false, 'le rapport ne survit pas à son lancement')
  assert.equal(ecrireLesMesures(enPanne, 'surcouts.json', { node: 1 }), false)
})

test('mesures illisibles : le plan lève AVANT tout lancement, l’entrée et l’écriture impriment la cause (SyntaxError, EISDIR) (#2586)', (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-memo-illisible-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  const imprime = []
  t.mock.method(console, 'log', (texte) => { imprime.push(texte) })
  for (const [poser, cause] of [[(f) => writeFileSync(f, '{ tronqu'), 'SyntaxError'], [(f) => mkdirSync(f), 'EISDIR']]) {
    const dossier = mkdtempSync(join(commun, 'm-'))
    poser(join(dossier, 'durees.json'))
    const mesures = mesuresDe(dossier)
    assert.throws(() => planDuPerimetre(new Map(), { mesures, lire: () => new Map() }),
      (e) => new RegExp(`illisible — cause ${cause} : `).test(texteDeLEchec(e)))
    imprime.length = 0
    assert.equal(ecrireLesMesures(mesures, 'durees.json', { 'scripts/n.test.mjs': 1 }), false)
    assert.match(imprime.join('\n'), new RegExp(`^\\[perimetre\\] mesures non écrites — .*illisible — cause ${cause} : `))
  }
})

test('entrée du CLI : un mémo des mesures corrompu sort en 2 et imprime sa cause (#2586)', async (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'perimetre-entree-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  writeFileSync(join(dossier, 'durees.json'), '{ tronqu')
  const erreurs = []
  t.mock.method(console, 'error', (texte) => { erreurs.push(texte) })
  const executer = async (argv, racine) => planDuPerimetre(new Map(), { mesures: mesuresDe(racine), lire: () => new Map() })
  assert.equal(await entreeDuCli([], dossier, { executer }), 2)
  assert.match(erreurs.join('\n'), /^\[perimetre\] .*illisible — cause SyntaxError : /)
})

test('mesures : un mémo JSON valide qui n’est pas un objet (null, tableau, nombre) se lit vide et se fusionne sans lever', (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-memo-forme-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  for (const texte of ['null', '[1, 2]', '42']) {
    writeFileSync(join(commun, 'durees.json'), texte)
    assert.deepEqual(mesuresDe(commun).lire('durees.json'), {}, texte)
    mesuresDe(commun).ecrire('durees.json', { 'src/v.test.ts': 250 })
    assert.deepEqual(mesuresDe(commun).lire('durees.json'), { 'src/v.test.ts': 250 }, texte)
  }
})

test('mesures : des écrivains CONCURRENTS ne perdent aucune écriture', async (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-concurrents-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  const module = new URL('./mesures.mjs', import.meta.url).href
  const ecrivain = (i) => `const { mesuresDe } = await import(${JSON.stringify(module)})
const m = mesuresDe(${JSON.stringify(commun)})
for (let k = 0; k < 15; k += 1) m.ecrire('durees.json', { ['e${i}-' + k]: k })`
  const { spawn } = await import('node:child_process')
  const codes = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => new Promise((fini) =>
    spawn(process.execPath, ['--input-type=module', '-e', ecrivain(i)], { stdio: 'inherit' }).on('exit', fini))))
  assert.deepEqual(codes, [0, 0, 0, 0, 0, 0])
  assert.equal(Object.keys(mesuresDe(commun).lire('durees.json')).length, 6 * 15)
})

test('mesures : remplacer écrit la valeur ENTIÈRE, sans fusion ; le mémo CI se lit par son lecteur validé', (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-remplacer-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  const mesures = mesuresDe(commun)
  mesures.remplacer('durees-ci.json', { run: 1, attempt: 1, sha: 'a', date: 'd1', vitest: { 'src/a.test.ts': 5, 'src/x.test.ts': 6 }, node: {} })
  mesures.remplacer('durees-ci.json', { run: 2, attempt: null, sha: 'b', date: 'd2', vitest: { 'src/b.test.ts': 7 }, node: { 'scripts/n.test.mjs': 8 } })
  assert.deepEqual(mesures.lire('durees-ci.json', memoCiDe), { run: 2, attempt: null, sha: 'b', date: 'd2', vitest: { 'src/b.test.ts': 7 }, node: { 'scripts/n.test.mjs': 8 } })
  mesures.ecrire('durees.json', { 'src/a.test.ts': 1, 'src/b.test.ts': 2 })
  mesures.remplacer('durees.json', { 'src/b.test.ts': 3 })
  assert.deepEqual(mesures.lire('durees.json'), { 'src/b.test.ts': 3 }, 'l’entrée absente de la valeur sort du mémo')
})

test('planDuPerimetre : sur des mesures d’un dossier temporaire, la durée CI estime le test sans durée apprise, calibrée par l’environnement lu', (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-plan-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  mesuresDe(commun).ecrire('durees.json', { 'src/a.test.ts': 100 })
  mesuresDe(commun).remplacer('durees-ci.json', { run: 5, attempt: 1, sha: 'abc', date: 'd', vitest: { 'src/a.test.ts': 50, 'src/j.test.tsx': 1000 }, node: {} })
  const lus = []
  const lire = (rels) => { lus.push(...rels); return new Map(rels.map((r) => [r, r.endsWith('.tsx') ? '/** @vitest-environment jsdom */\n' : 'export {}\n'])) }
  const retenus = new Map([['src/a.test.ts', { rang: 1 }], ['src/j.test.tsx', { rang: 1 }]])
  const { ci, facteurs, estimations, plan } = planDuPerimetre(retenus, { mesures: mesuresDe(commun), lire, budget: 180, workers: { vitest: 1 } })
  assert.deepEqual([ci.run, [...lus].sort()], [5, ['src/a.test.ts', 'src/j.test.tsx']])
  assert.deepEqual([estimations.get('src/a.test.ts').source, estimations.get('src/j.test.tsx').ms, estimations.get('src/j.test.tsx').population], ['locale', Math.round(1000 * REPLI_FACTEUR_CI['vitest-jsdom']), 'vitest-jsdom'])
  assert.deepEqual([facteurs['vitest-node'].origine, facteurs['vitest-node'].paires], ['repli', 1])
  assert.deepEqual([plan.nCi, plan.murCiMs], [1, Math.round(1000 * REPLI_FACTEUR_CI['vitest-jsdom'])])
})

test('surcoûts : le mémo porte le MODÈLE du mur dans son nom — un surcoût écrit sous un autre modèle, ou dans l’ancien `surcouts.json`, n’est pas lu ; repli de banc', (t) => {
  const commun = mkdtempSync(join(tmpdir(), 'perimetre-surcouts-'))
  t.after(() => rmSync(commun, { recursive: true, force: true }))
  const mesures = mesuresDe(commun)
  const surcoutsLus = () => planDuPerimetre(new Map(), { mesures, lire: () => new Map(), workers: {} }).surcouts
  mesures.ecrire('surcouts.json', { vitest: 7077, node: 42170 })
  mesures.ecrire(nomDuMemo('surcouts', 'un-autre-modele'), { vitest: 1, node: 2 })
  assert.deepEqual(surcoutsLus(), { ...REPLI_SURCOUT_MS })
  mesures.ecrire(SURCOUTS, { node: 337 })
  assert.deepEqual(surcoutsLus(), { ...REPLI_SURCOUT_MS, node: 337 })
  assert.match(SURCOUTS, /^surcouts\.[^.]+\.json$/)
})

/** L'ordre de démarrage MESURÉ de `node --test` sous Windows (juge de diff #2497, node v22) sur ces fichiers. */
const ORDRE_WINDOWS = ['B2/x', 'Z', 'a-b/x', 'a.test', 'a2/x', 'aB/x', 'a/Y2', 'a/x', 'a/y', 'a_b/x', 'b', 'é/x'].map((n) => `${n}.test.mjs`)

test('ordreDuLanceur : node trie le chemin au séparateur NATIF — l’ordre mesuré sous Windows avec \\, l’ordre POSIX avec /', () => {
  const melange = [...ORDRE_WINDOWS].reverse().map((t) => [t, 1])
  assert.deepEqual(ordreDuLanceur('node', melange, { separateur: '\\' }).map(([t]) => t), ORDRE_WINDOWS)
  assert.deepEqual(ordreDuLanceur('node', melange, { separateur: '/' }).map(([t]) => t),
    ['B2/x', 'Z', 'a-b/x', 'a.test', 'a/Y2', 'a/x', 'a/y', 'a2/x', 'aB/x', 'a_b/x', 'b', 'é/x'].map((n) => `${n}.test.mjs`))
})

test('minorant PAR FAMILLE (sonde du juge de diff) : la famille qui porte un test sans durée dit « ≥ » et son écart un majorant', () => {
  const retenus = new Map([['scripts/neuf.test.mjs', { rang: 0 }], ['scripts/connu.test.mjs', { rang: 0 }]])
  const estimations = estimationsDe([...retenus.keys()], { locales: { 'scripts/connu.test.mjs': 1000 } })
  const plan = planDExecution(retenus, { budget: 180, estimations, workers: { node: 15 }, surcouts: { node: 2911 } })
  assert.deepEqual(plan.sansDureeParFamille, { vitest: 0, node: 1 })
  assert.equal(texteDuReel(5000, plan.murParFamille.node, plan.sansDureeParFamille.node),
    'mur réel 5.0 s pour ≥ 6.8 s estimés (écart ≤ −27 %, estimation minorante : 1 test(s) sans durée)')
  assert.equal(texteDuReel(5000, 4000, 0), 'mur réel 5.0 s pour 4.0 s estimés (écart +25 %)')
})

test('part CI PAR RANG (sonde du juge de mesure #2497) : seules les durées CI de CE rang s’annulent, les rangs précédents gardent les leurs', () => {
  const retenus = new Map([['scripts/a.test.mjs', { rang: 1 }], ['scripts/b.test.mjs', { rang: 2 }], ['scripts/c.test.mjs', { rang: 2 }]])
  const estimations = new Map([['scripts/a.test.mjs', { ms: 100_000, source: 'ci' }], ['scripts/b.test.mjs', { ms: 100_000, source: 'locale' }], ['scripts/c.test.mjs', { ms: 50_000, source: 'ci' }]])
  const plan = planDExecution(retenus, { budget: 300, estimations, workers: { node: 2 } })
  const [, second] = plan.rangs
  assert.deepEqual([plan.murMs, second.murMs, second.murCiMs], [150_000, 50_000, 150_000 - 100_000], 'annuler c seul baisse le mur de 150 s à 100 s')
  assert.equal(texteDuMur(second.murMs, second), '50.0 s, dont 50.0 s estimées depuis la CI (1 test(s))')
  assert.equal(texteDuMur(plan.murMs, plan), '150.0 s, dont 50.0 s estimées depuis la CI (2 test(s))')
})

test('part CI NÉGATIVE (anomalie d’ordonnancement) : « non séparable », jamais planchée en 0 ni dite absorbée', () => {
  assert.equal(texteDuMur(180_000, { murCiMs: -1702, nCi: 54 }), '180.0 s, part CI non séparable (54 test(s) estimés depuis la CI)')
})
