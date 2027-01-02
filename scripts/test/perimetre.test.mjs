// Banc du périmètre de tests (#2400) : un dépôt git FORGÉ par classe de lien, sous mkdtempSync.
import { test } from 'node:test'
import { createHash, randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { envDeDepotForge } from '../guards/lib/depotGabarit.mjs'
import { VITEST_DE_PARTIE } from './vitestDePartie.testkit.mjs'
import { fermetureSurDisque } from '../guards/lib/porteDEre.mjs'
import { sitesDuDepot } from '../guards/lib/gitHorsHote.mjs'
import {
  SURCOUTS,
  apprendre,
  lignesDeDelegation,
  executerLancements,
  principal,
  ligneDeRelance,
  derivationBornee,
  lintDesTouches,
  paliersDe,
  perimetreDuDepot,
  planDExecution,
  rapportDuLancement,
} from './perimetre.mjs'
import { exportsTouches, signalDe, versionDesMemosDeDerivation } from './perimetreDerivation.mjs'
import { memosDe } from '../guards/lib/memosDAnalyse.mjs'
import { lireArguments } from './argumentsPerimetre.mjs'
import { collecterMemoire, lancerNodeMesure } from './memoire.mjs'
import { dossierDesMesures, mesuresDe } from './mesures.mjs'
import { VARIABLE_PARTIE } from './partition.mjs'
import { CODE_DIFFERE } from '../guards/lib/codesDeSortie.mjs'
import { fichiersDeLaSuite } from '../guards/lib/suiteVitest.mjs'
import { lancerTests } from './run.mjs'
import { prendreVerrou } from './verrou.mjs'
import { annoncerLeTenant, verrouGestesLourds } from './verrouGestesLourds.mjs'
import { bancDeCloture, deriver, forger, lancerVitest, lienDe, moduleVitest } from './perimetre.testkit.mjs'

test('clôture non confirmée : stoppe tous les lancements et conserve les rapports sans apprendre, même code zéro ou arrêt absent', async (t) => {
  for (const famille of ['node', 'vitest', null]) {
    for (const arret of [{ etat: 'indetermine' }, undefined]) {
      for (const code of [0, 1]) {
        const b = bancDeCloture(t, 'scripts/a.test.mjs', [famille, 'vitest', 'node', null])
        for (const charge of b.options.lancements.slice(1)) if (charge.sortie) writeFileSync(charge.sortie, 'rapport suivant intact')
        const lancer = b.lancer({ code, arret })
        const rendu = await executerLancements(b.options, { lancer, lancerNode: lancer })
        assert.deepEqual(b.spawns, [famille])
        assert.equal(b.retenues(), 1)
        assert.notEqual(rendu.code, 0)
        assert.deepEqual(b.ecritures, [])
        assert.deepEqual(rendu.reels, {})
        assert.equal(rendu.joues.length, 1)
        assert.notEqual(rendu.joues[0].code, 0)
        assert.match(b.journal[0], /clôture non confirmée/)
        assert.match(ligneDeRelance({ code: rendu.code, lancements: rendu.joues, lint: { code: 0, defauts: [] } }), /^rouge/)
        if (b.options.lancements[0].sortie) assert.equal(readFileSync(b.options.lancements[0].sortie, 'utf8'), b.rapport)
        for (const charge of b.options.lancements.slice(1)) if (charge.sortie) assert.equal(readFileSync(charge.sortie, 'utf8'), 'rapport suivant intact')
      }
    }
  }
})

test('clôture morte : autorise les familles suivantes et les docs, apprend puis retire leurs rapports', async (t) => {
  const b = bancDeCloture(t, 'scripts/a.test.mjs', ['vitest', 'node', null])
  const lancer = b.lancer({ code: 0, arret: { etat: 'mort' } })
  const rendu = await executerLancements(b.options, { lancer, lancerNode: lancer })
  assert.deepEqual(b.spawns, ['vitest', 'node', null])
  assert.equal(b.retenues(), 0)
  assert.equal(rendu.code, 0)
  assert.equal(rendu.joues.length, 3)
  assert.deepEqual(Object.keys(rendu.reels), ['vitest', 'node'])
  assert.equal(b.ecritures.filter(([nom]) => nom === 'durees.json').length, 2)
  for (const charge of b.options.lancements) if (charge.sortie) assert.equal(existsSync(charge.sortie), false)
})

test('apprentissage du surcoût (#3412) : le lancement vitest simule son mur sous les environnements du plan', async (t) => {
  const b = bancDeCloture(t, 'src/a.test.tsx', ['vitest'])
  const lus = []
  b.options.environnementDe = (test) => { lus.push(test); return test.endsWith('.tsx') ? 'jsdom' : 'node' }
  const durees = { [join(b.options.racine, 'src/a.test.tsx')]: 3, [join(b.options.racine, 'src/b.test.ts')]: 2 }
  const lancer = async () => { writeFileSync(b.options.lancements[0].sortie, JSON.stringify({ workers: 1, durees, echecs: [] })); return { code: 0, arret: { etat: 'mort' } } }
  await executerLancements(b.options, { lancer })
  assert.deepEqual([...new Set(lus)].sort(), ['src/a.test.tsx', 'src/b.test.ts'])
  assert.equal(b.ecritures.filter(([nom]) => nom === SURCOUTS).length, 1)
})

test('#3163 : le verdict du périmètre suit les résumés Node quand la collecte échoue', async (t) => {
  const fichier = 'scripts/mesure.test.mjs'
  const fichierAbsent = 'scripts/absent.test.mjs'
  const script = (attendu) => `import { test } from 'node:test'
import assert from 'node:assert/strict'
test('assertion', () => assert.equal(1, ${attendu}))
`
  const couper = `test('interruption', async () => {
    await new Promise((resolve) => setTimeout(resolve, 100))
    process.exit(0)
  })
`
  const imbrique = (todo) => `import { test } from 'node:test'
import assert from 'node:assert/strict'
test('parent', { todo: ${todo} }, async (t) => {
  await t.test('enfant rouge', () => assert.fail())
  await new Promise((resolve) => setTimeout(resolve, 150))
  process.exit(0)
})
`
  const cas = [
    { nom: 'vert attesté', source: script(1), code: 0, texte: /vert attesté, mesure mémoire indisponible/ },
    { nom: 'assertion rouge attestée', source: script(2), code: 1, texte: /rouge attesté, mesure mémoire indisponible/ },
    { nom: 'sortie zéro sans suite', source: 'process.exit(0)', code: 2, texte: /résultat Node non attesté/ },
    { nom: 'sortie un sans assertion', source: 'process.exit(1)', code: 2, statut: 1, texte: /résultat Node non attesté/ },
    { nom: 'clôture engagée par l’hôte', source: script(1), fermer: true, code: 2, texte: /lancement interrompu/ },
    { nom: 'source modifiée pendant le lancement', source: script(1), modifier: true, code: 2, texte: /source modifiée pendant la mesure/ },
    { nom: 'assertion rouge et fichier non attesté', source: script(2), incomplet: true, code: 1, texte: /résultat Node non attesté/ },
    { nom: 'assertion suivie d’une interruption du même fichier', source: script(2) + couper, code: 1, rejeu: true, texte: /résultat Node non attesté/ },
    { nom: 'panne avant les assertions', source: "throw new Error('amorce')", code: 2, statut: 1, texte: /résultat Node non attesté/ },
    { nom: 'assertion imbriquée suivie d’une interruption du parent', source: imbrique(false), code: 1, rejeu: true, texte: /résultat Node non attesté/ },
    { nom: 'todo imbriqué suivi d’une interruption', source: imbrique(true), code: 2, texte: /résultat Node non attesté/ },
  ]
  for (const { nom, source, fermer, incomplet, modifier, code, statut = code === 1 ? 1 : 0, rejeu, texte } of cas) await t.test(nom, async (s) => {
    const b = bancDeCloture(s, fichier, ['node'])
    const [{ sortie, args }] = b.options.lancements
    mkdirSync(join(b.options.racine, 'scripts'))
    writeFileSync(join(b.options.racine, fichier), source)
    if (incomplet) {
      b.options.node.push(fichierAbsent)
      args.push(fichierAbsent)
      writeFileSync(join(b.options.racine, fichierAbsent), 'process.exit(0)')
    }
    args.unshift('--test', `--test-reporter=${new URL('./dureesNodeTest.mjs', import.meta.url).href}`, `--test-reporter-destination=${sortie}`)
    b.options.platform = 'win32'
    const vueVide = { metriqueMemoire: 'working-set', processus: [] }
    const collecter = (options) => {
      if (modifier) writeFileSync(join(b.options.racine, fichier), source + '// version suivante')
      const id = randomUUID()
      writeFileSync(join(options.dossier, 'emissions', id + '.json'), JSON.stringify({ version: 1, generation: options.generation, id, pid: 2147483647 }))
      const controle = { mesurerDomaine() {
        if (fermer) options.controle.demanderArret(new Error('arrêt du contrôle'))
        return vueVide
      } }
      return collecterMemoire({ ...options, controle })
    }
    let natif
    const lancerNode = async (options) => {
      natif = await lancerNodeMesure(options, { collecter })
      return natif
    }
    const rendu = await executerLancements(b.options, { lancerNode })
    const relance = ligneDeRelance({ ...rendu, lancements: rendu.joues, lint: { code: 0, defauts: [] } })
    assert.equal(rendu.code, code, JSON.stringify(b.journal))
    assert.match(b.journal.join('\n'), texte)
    assert.match(b.journal.join('\n'), /MESURE_MEMOIRE_INCOMPLETE.*émission sans instance native vivante/)
    assert.equal(b.ecritures.some(([nom]) => nom === 'memoire-node.json'), false)
    if (code === 1) assert.match(relance, /node --test scripts\/mesure.test.mjs/)
    if (code === 2 || incomplet || rejeu) {
      assert.match(relance, /relancer npm run test:perimetre/)
      assert.doesNotMatch(relance, /rouge sans fichier nommé/)
      assert.equal(b.ecritures.length, 0)
    }
    if (code === 2) assert.match(relance, /^erreur d’outillage/)
    if (incomplet || rejeu) assert.match(relance, /^rouge/)
    if (!fermer) {
      assert.equal(natif.arret?.etat, 'mort', JSON.stringify(b.journal))
      assert.equal(natif.status, statut)
      assert.equal(natif.annulee, false)
    } else {
      assert.equal(natif.annulee, true)
    }
  })
})

test('#3163 : une annulation avant la collecte demande le rejeu', async (t) => {
  const b = bancDeCloture(t, 'scripts/a.test.mjs', ['node'])
  const rendu = await executerLancements({ ...b.options, platform: 'win32', signal: AbortSignal.abort() })
  const relance = ligneDeRelance({ ...rendu, lancements: rendu.joues, lint: { code: 0, defauts: [] } })
  assert.equal(rendu.code, 2)
  assert.match(relance, /^erreur d’outillage — node : MESURE_MEMOIRE_INCOMPLETE — lancement annulé avant démarrage/)
  assert.deepEqual(b.ecritures, [])
})

test('#3163 : le rejeu d’une collecte ne masque pas une assertion précédente après refus', async (t) => {
  const fichier = 'scripts/a.test.mjs'
  const b = bancDeCloture(t, fichier, ['node', 'node', 'node'])
  const arret = { etat: 'mort' }
  const tenter = [
    { code: CODE_DIFFERE, arret, message: 'mémoire insuffisante' },
    { code: 1, arret },
    { code: 1, arret, annulee: true, defautCollecte: { code: 'MESURE_MEMOIRE_INCOMPLETE', message: 'défaut' } },
  ]
  let i = 0
  const lancerNode = async () => {
    if (i === 1) writeFileSync(b.options.lancements[i].sortie, JSON.stringify({ echecs: [join(b.options.racine, fichier)] }))
    return tenter[i++]
  }
  const rendu = await executerLancements(b.options, { lancerNode })
  const relance = ligneDeRelance({ ...rendu, lancements: rendu.joues, lint: { code: 0, defauts: [] } })
  assert.equal(rendu.code, 1)
  assert.match(relance, /^rouge — .*MESURE_MEMOIRE_INCOMPLETE.*relancer npm run test:perimetre.*node --test scripts\/a.test.mjs/)
})

test('refus d’admission : un lanceur qui rend `CODE_DIFFERE` est nommé avec sa raison, jamais compté rouge sans fichier', async (t) => {
  const b = bancDeCloture(t, 'scripts/a.test.mjs', ['vitest', 'node'])
  const ligne = '[memoire] MEMOIRE_INSUFFISANTE : minimum 5408 Mo, disponible 4656 Mo'
  const lancer = async () => { b.spawns.push('vitest'); return { code: CODE_DIFFERE, sortie: '[verrou] attente\n' + ligne + '\n', arret: { etat: 'mort' } } }
  const lancerNode = async () => { b.spawns.push('node'); return { code: CODE_DIFFERE, message: ligne.replace('5408', '3328'), arret: { etat: 'mort' } } }
  const rendu = await executerLancements(b.options, { lancer, lancerNode })
  assert.deepEqual(b.spawns, ['vitest', 'node'])
  assert.equal(rendu.code, CODE_DIFFERE)
  assert.deepEqual(rendu.joues.map((j) => j.refus), [ligne, ligne.replace('5408', '3328')])
  const relance = ligneDeRelance({ code: rendu.code, lancements: rendu.joues, lint: { code: 0, defauts: [] } })
  assert.equal(relance, `rouge — refus d'admission, aucun test joué : vitest : ${ligne} ; node : ${ligne.replace('5408', '3328')}`)
})

test('principal : annonce le propriétaire du verrou pendant son attente', async (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-attente-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const chemin = join(racine, 'verrou')
  const tenant = { pid: process.pid, cwd: racine, commande: 'charge propriétaire', date: '2026-10-16T10:51:24Z' }
  writeFileSync(chemin, JSON.stringify(tenant))
  const journal = []
  t.mock.method(console, 'error', (texte) => { journal.push(texte) })
  let instant = 0
  const code = await principal([], racine, { env: {}, verrou: { chemin, libelle: 'banc', horloge: () => instant++, attente: { echeanceMs: 3, pasMs: 1, annoncer: annoncerLeTenant } } })
  assert.equal(code, CODE_DIFFERE)
  assert.ok(journal.some((texte) => texte.startsWith('[verrou] PID ' + tenant.pid + ' · ') && texte.includes(tenant.commande) && texte.includes(tenant.cwd) && texte.includes(tenant.date)))
})

test('#4621 --liste diffère la consultation si la prise est inaccessible', async (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-admission-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const chemin = join(racine, 'gestes-lourds.verrou')
  const erreurs = []
  const sortie = []
  t.mock.method(console, 'error', (texte) => erreurs.push(texte))
  t.mock.method(console, 'log', (texte) => sortie.push(texte))
  const lancer = (args, code) => principal(args, racine, {
    env: {},
    verrou: {
      chemin,
      libelle: 'banc',
      fs: {
        mkdirSync() { throw Object.assign(new Error('accès au dossier Git refusé'), { code }) },
      },
    },
  })
  for (const code of ['EROFS', 'EACCES', 'EPERM']) {
    assert.equal(await lancer(['--liste'], code), CODE_DIFFERE)
    const diagnostic = erreurs.at(-1)
    assert.match(diagnostic, /\[verrou\].*jeton.*détenteur/)
    assert.ok(diagnostic.includes(chemin) && diagnostic.includes(code), diagnostic)
  }
  await assert.rejects(lancer(['--liste'], 'EIO'), { code: 'EIO' })
  await assert.rejects(lancer([], 'EROFS'), { code: 'EROFS' })
  assert.deepEqual(sortie, [])
})

test('#4621 --liste borne l’attente malgré un changement de génération vivante', async (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-rotation-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const chemin = join(racine, 'gestes-lourds.verrou')
  const erreurs = []
  const sortie = []
  t.mock.method(console, 'error', (texte) => erreurs.push(texte))
  t.mock.method(console, 'log', (texte) => sortie.push(texte))
  const premier = prendreVerrou({ chemin, libelle: 'banc', commande: 'premier détenteur' })
  assert.equal(premier.etat, 'pris')
  let instant = 0
  try {
    const code = await principal(['--liste'], racine, {
      env: {},
      verrou: {
        chemin, libelle: 'banc',
        attente: { echeanceMs: 30, pasMs: 10, annoncer: annoncerLeTenant },
        horloge: () => instant,
        dormir: async (ms) => {
          instant += ms
          if (instant === 10) {
            premier.liberer()
            // Un preneur sans file (#5573) : un `verrou.mjs` d'un autre worktree, qui prend sans s'inscrire.
            writeFileSync(chemin, JSON.stringify({ pid: process.pid, commande: 'second détenteur', cwd: racine, date: new Date().toISOString(), generation: 'second' }), { flag: 'wx' })
          }
        },
      },
    })
    assert.equal(code, CODE_DIFFERE)
    assert.equal(instant, 30)
    assert.match(erreurs.join('\n'), /premier détenteur[\s\S]*second détenteur/)
    assert.equal(JSON.parse(readFileSync(chemin, 'utf8')).commande, 'second détenteur')
    assert.deepEqual(sortie, [])
  } finally {
    premier.liberer()
    rmSync(chemin, { force: true })
  }
})

test('dérivation échouée : diagnostic depuis la sortie bornée sans relire le journal', async () => {
  const erreur = Object.assign(new Error('capture supérieure à 5 octets'), { code: 'ENOBUFS' })
  let traces
  await assert.rejects(derivationBornee({ racine: tmpdir() }, {
    limiteMs: 123,
    lancer: async ({ argv }) => {
      traces = dirname(argv.at(-1))
      writeFileSync(argv.at(-1), JSON.stringify({ stade: 'lectures', module: 'module-du-banc' }))
      return { code: 1, sortie: 'préfixe capturé', error: erreur, arret: { etat: 'indetermine' } }
    },
  }), (e) => {
    assert.equal(e.cause, erreur)
    assert.match(e.message, /stade lectures, module module-du-banc, durée \d+ ms, limite 123 ms, code 1, arrêt indetermine/)
    assert.match(e.message, /ENOBUFS : capture supérieure à 5 octets\npréfixe capturé$/)
    return true
  })
  assert.ok(existsSync(traces), 'arrêt indéterminé conserve les traces')
  rmSync(traces, { recursive: true, force: true })
})

test('#2586 périmètre : corpus touché ou importé retenu, gate CI explicite, partition sans doublon', () => {
  const corpus = ['scripts/corpus/ops/un.test.mjs', 'scripts/corpus/guards/deux.test.mjs', 'scripts/corpus-isole/guards/trois.test.mjs']
  const local = 'scripts/test/local.test.mjs'
  const retenus = new Map([[corpus[0], { rang: 0 }], [corpus[1], { rang: 2 }], [corpus[2], { rang: 3 }], [local, { rang: 0 }]])
  for (const [cas, estimations] of [
    ['durées connues', new Map([...retenus.keys()].map((t) => [t, { ms: 1 }]))],
    ['audit sans durée', new Map([[local, { ms: 1 }]])],
  ]) {
    const plan = planDExecution(retenus, { budget: 100, estimations })
    assert.deepEqual(plan.lances, [local], cas)
    assert.deepEqual(plan.aLaCI, corpus, cas)
    assert.deepEqual([...plan.lances, ...plan.aLaCI].sort(), [...retenus.keys()].sort(), cas)
    assert.equal(new Set([...plan.lances, ...plan.aLaCI]).size, retenus.size, cas)
    assert.deepEqual(plan.causes, { budget: 0, audit: 3, 'durée inconnue': 0 }, `${cas} : un audit se renvoie pour sa cause, jamais pour son budget ni sa durée (#2651)`)
    assert.deepEqual(plan.rangs.map((r) => r.inconnues), plan.rangs.map(() => 0), `${cas} : un audit n'est pas une durée inconnue`)
  }
})

// #2586
test('garde réelle des instruments : ajout et modification sous scripts, sélection avant budget', async (t) => {
  const garde = 'scripts/guards/lib/gitHorsHote.test.mjs'
  const fermeture = Object.fromEntries(fermetureSurDisque(garde).filter(([, texte]) => texte !== null))
  const texte = `import { execFileSync } from 'node:child_process'\n${'execFileSync'}('git', ['status'])\n`
  for (const modification of [false, true]) {
    const probe = 'scripts/selection-probe.test.mjs'
    const racine = forger(t, { ...fermeture, ...(modification ? { [probe]: 'export const avant = true\n' } : {}) }, { [probe]: texte })
    assert.deepEqual(sitesDuDepot(racine), [{ chemin: probe, ligne: 2, forme: 'lanceur', extrait: texte.trim().split('\n')[1] }])
    const perimetre = await deriver(racine)
    assert.deepEqual(perimetre.toolchain, [])
    assert.equal(perimetre.retenus.get(probe)?.rang, 0)
    const lien = lienDe(perimetre, garde)
    assert.deepEqual([lien.nature, lien.touche, lien.rang], ['racine balayée', probe, 1], JSON.stringify(lien))
    assert.ok(['.', 'scripts'].includes(lien.racine), JSON.stringify(lien))
    const site = lien.site.match(/^(.+):(\d+) (.+)$/)
    assert.ok(site, lien.site)
    const source = fermeture[site[1]]
    assert.equal(typeof source, 'string', lien.site)
    assert.ok(source.split('\n')[Number(site[2]) - 1].includes(site[3]), lien.site)
    const estimations = new Map([...perimetre.retenus.keys()].map((f) => [f, { ms: 1000 }]))
    for (const [budget, local] of [[2, true], [0.5, false]]) {
      const plan = planDExecution(perimetre.retenus, { budget, estimations, workers: { node: 1 }, surcouts: { node: 0 } })
      assert.equal(plan.lances.includes(garde), local)
      assert.equal(plan.aLaCI.includes(garde), !local)
      assert.ok(plan.lances.includes(probe))
      const union = [...plan.lances, ...plan.aLaCI]
      assert.deepEqual([...union].sort(), [...perimetre.retenus.keys()].sort())
      assert.equal(new Set(union).size, perimetre.retenus.size)
    }
  }
  const probe = 'src/selection-probe.test.mjs'
  const racine = forger(t, fermeture, { [probe]: texte })
  assert.deepEqual(sitesDuDepot(racine), [])
  const perimetre = await deriver(racine)
  assert.deepEqual(perimetre.toolchain, [])
  assert.equal(perimetre.retenus.has('scripts/temoin.test.mjs'), false)
})

test('import direct : le test qui importe le fichier touché est retenu, distance 1', async (t) => {
  const racine = forger(t, { 'scripts/a.test.mjs': "import './lib.mjs'\n", 'scripts/lib.mjs': 'export const a = 1\n' },
    { 'scripts/lib.mjs': 'export const a = 2\n' })
  const lien = lienDe((await deriver(racine)), 'scripts/a.test.mjs')
  assert.deepEqual([lien.nature, lien.distance, lien.chaine], ['import', 1, ['scripts/a.test.mjs', 'scripts/lib.mjs']])
})

test('import transitif : la chaîne la plus courte et sa distance', async (t) => {
  const racine = forger(t, {
    'scripts/b.test.mjs': "import './mid.mjs'\n",
    'scripts/mid.mjs': "export { f } from './feuille.mjs'\n",
    'scripts/feuille.mjs': 'export const f = 1\n',
  }, { 'scripts/feuille.mjs': 'export const f = 2\n' })
  const lien = lienDe((await deriver(racine)), 'scripts/b.test.mjs')
  assert.deepEqual([lien.nature, lien.distance, lien.chaine], ['import', 2, ['scripts/b.test.mjs', 'scripts/mid.mjs', 'scripts/feuille.mjs']])
})

test('importeur pendu vers un fichier SUPPRIMÉ : la résolution contre la base garde l’arc', async (t) => {
  const racine = forger(t, {
    'scripts/c.test.mjs': "import './importeur.mjs'\n",
    'scripts/importeur.mjs': "import './parti.mjs'\n",
    'scripts/parti.mjs': 'export const p = 1\n',
  }, { 'scripts/parti.mjs': null })
  const lien = lienDe((await deriver(racine)), 'scripts/c.test.mjs')
  assert.deepEqual([lien.nature, lien.distance, lien.touche], ['import', 2, 'scripts/parti.mjs'])
})

test('fichier AJOUTÉ, non suivi, sous une racine balayée littérale', async (t) => {
  const racine = forger(t, { 'scripts/d.test.mjs': "import { readdirSync } from 'node:fs'\nreaddirSync('donnees')\n", 'donnees/un.json': '{}' },
    { 'donnees/deux.json': '{}' }, { commiter: false })
  const lien = lienDe((await deriver(racine, { base: 'HEAD' })), 'scripts/d.test.mjs')
  assert.deepEqual([lien.nature, lien.racine, lien.site, lien.touche], ['racine balayée', 'donnees', 'scripts/d.test.mjs:2 readdirSync', 'donnees/deux.json'])
})

test('racine portée par une constante IMPORTÉE', async (t) => {
  const racine = forger(t, {
    'scripts/e.test.mjs': "import { RACINES_SCAN } from './scan.mjs'\nimport { readdirSync } from 'node:fs'\nreaddirSync(RACINES_SCAN)\n",
    'scripts/scan.mjs': "export const RACINES_SCAN = ['corpus']\n",
    'corpus/x.ts': 'export const x = 1\n',
  }, { 'corpus/x.ts': 'export const x = 2\n' })
  const lien = lienDe((await deriver(racine)), 'scripts/e.test.mjs')
  assert.deepEqual([lien.nature, lien.racine, lien.site], ['racine balayée', 'corpus', 'scripts/e.test.mjs:3 readdirSync'])
})

test('import.meta.glob à motif littéral : arc vers chaque fichier visé', async (t) => {
  const racine = forger(t, {
    'src/f.test.ts': "const jeux = import.meta.glob('./jeux/*.json', { eager: true })\nexport default jeux\n",
    'src/jeux/a.json': '{}',
  }, { 'src/jeux/a.json': '{"a":1}' })
  const lien = lienDe((await deriver(racine)), 'src/f.test.ts')
  assert.deepEqual([lien.nature, lien.distance, lien.chaine], ['import', 1, ['src/f.test.ts', 'src/jeux/a.json']])
})

test('setupFiles : chaque test Vitest est retenu au rang `setup`, sans distance propagée par eux', async (t) => {
  const racine = forger(t, {
    'vitest.config.ts': "import { fileURLToPath } from 'node:url'\nexport default { test: { setupFiles: [fileURLToPath(new URL('./src/setup.ts', import.meta.url))] } }\n",
    'src/setup.ts': "import './store'\n",
    'src/store.ts': 'export const s = 1\n',
    'src/g.test.ts': 'export const g = 1\n',
    'src/h.test.ts': "import './store'\n",
  }, { 'src/store.ts': 'export const s = 2\n' })
  const perimetre = (await deriver(racine))
  const g = lienDe(perimetre, 'src/g.test.ts')
  assert.deepEqual([g.nature, g.touche], ['setup', 'src/store.ts'])
  const h = lienDe(perimetre, 'src/h.test.ts')
  assert.deepEqual([h.nature, h.distance, h.chaine], ['import', 1, ['src/h.test.ts', 'src/store.ts']])
  const estimations = new Map([['src/h.test.ts', { ms: 1000 }], ['src/g.test.ts', { ms: 1000 }]])
  assert.deepEqual(planDExecution(perimetre.retenus, { budget: 1, estimations }).aLaCI, ['src/g.test.ts'])
  assert.deepEqual(paliersDe(perimetre.retenus), { 'touché': 0, 'racine balayée': 0, 'import d=1': 1, 'import d=2': 0, 'import d=3': 0, 'import d≥4': 0, 'setup seul': 1, 'toolchain seule': 0 })
})

// #2586
test('setupFiles : une lambda locale de configuration conserve son lexique autonome', async (t) => {
  const racine = forger(t, {
    'vitest.config.ts': "const holder={rappel:(nom='src/setup.ts')=>nom};const rappel=holder.rappel;export default {test:{setupFiles:[rappel()]}}",
    'src/setup.ts': "import './store'",
    'src/store.ts': 'export const s = 1',
    'src/g.test.ts': 'export const g = 1',
  }, { 'src/store.ts': 'export const s = 2' })
  const lien = lienDe((await deriver(racine)), 'src/g.test.ts')
  assert.deepEqual([lien.nature, lien.touche], ['setup', 'src/store.ts'])
})

test('racine balayée dont le site n’est atteint que par les setupFiles : rang `setup`', async (t) => {
  const racine = forger(t, {
    'vitest.config.ts': "export default { test: { setupFiles: ['src/setup.ts'] } }\n",
    'src/setup.ts': "import { readdirSync } from 'node:fs'\nreaddirSync('donnees')\n",
    'donnees/x.json': '{}',
    'src/g.test.ts': 'export const g = 1\n',
  }, { 'donnees/x.json': '{"x":1}' })
  const g = lienDe((await deriver(racine)), 'src/g.test.ts')
  assert.deepEqual([g.nature, g.racine, g.site, g.touche], ['setup', 'donnees', 'src/setup.ts:2 readdirSync', 'donnees/x.json'])
})

test('relais de la clôture des setupFiles appelé par un test : la racine s’attribue au site où elle devient concrète, rang racine balayée', async (t) => {
  const racine = forger(t, {
    'vitest.config.ts': "export default { test: { setupFiles: ['src/setup.ts'] } }\n",
    'src/setup.ts': "import '../scripts/lib/corpus.mjs'\n",
    'scripts/lib/corpus.mjs': "import { readdirSync } from 'node:fs'\nimport { join } from 'node:path'\n" +
      "export function lireCorpus(dirs) {\n  const bases = dirs.map((d) => join('.', d))\n  return bases.flatMap((b) => readdirSync(b))\n}\n",
    'src/n.test.ts': "import { lireCorpus } from '../scripts/lib/corpus.mjs'\nlireCorpus(['donnees'])\n",
    'src/g.test.ts': 'export const g = 1\n',
    'donnees/x.json': '{}',
  }, { 'donnees/x.json': '{"x":1}' })
  const perimetre = (await deriver(racine))
  const n = lienDe(perimetre, 'src/n.test.ts')
  assert.deepEqual([n.nature, n.rang, n.racine, n.site], ['racine balayée', 1, 'donnees', 'src/n.test.ts:2 lireCorpus'])
  assert.equal(perimetre.retenus.has('src/g.test.ts'), false)
})

test('mémo d’évaluation par module : un module CONSULTÉ qui change invalide l’évaluation de son appelant, mémos internes compris', async (t) => {
  const depot = (corps) => forger(t, {
    'scripts/lib/r.mjs': "import { readdirSync } from 'node:fs'\nimport { base } from './q.mjs'\nexport function lister(d) { return readdirSync(base(d)) }\n",
    'scripts/lib/q.mjs': `import { join } from 'node:path'\nexport const base = (d) => ${corps}\n`,
    'scripts/a.test.mjs': "import { lister } from './lib/r.mjs'\nlister('donnees')\n",
    'scripts/b.test.mjs': "import { lister } from './lib/r.mjs'\nlister('donnees')\n",
    'autre/donnees/x.json': '{}',
  }, { 'autre/donnees/x.json': '{"x":1}' })
  const memos = mkdtempSync(join(tmpdir(), 'perimetre-memos-'))
  t.after(() => rmSync(memos, { recursive: true, force: true }))
  const avecMemos = (racine) => perimetreDuDepot(racine, { base: 'HEAD~1', tete: 'HEAD' }, { dossierDesMemos: memos })
  const premier = (await avecMemos(depot('d'))).retenus
  assert.deepEqual(['scripts/a.test.mjs', 'scripts/b.test.mjs'].map((f) => premier.has(f)), [false, false])
  const { retenus } = (await avecMemos(depot("join('autre', d)")))
  assert.deepEqual(['scripts/a.test.mjs', 'scripts/b.test.mjs'].map((f) => [retenus.get(f)?.nature, retenus.get(f)?.racine]),
    [['racine balayée', 'autre/donnees'], ['racine balayée', 'autre/donnees']])
})

test('toolchain touchée (lectures des dépendances comprises) ⇒ toute la suite que la CI joue est retenue, la même pour la dérivation, les parties de run.mjs et les gardes (#2651)', async (t) => {
  // Dedans : `src` en .ts, suivi ou non suivi, sous un dossier pointé. Dehors : .tsx, bench,
  // hors racine (`docs`), ignoré, suivi mais supprimé du disque, suivi sous un `node_modules`.
  const racine = forger(t, {
    '.gitignore': '/node_modules/\nsrc/ign/\n', 'tsconfig.json': '{}', 'server/package.json': '{}',
    'src/noyau/voyage-cadence.test.ts': 'export {}\n', 'src/b.test.tsx': 'export {}\n', 'server/src/c.test.tsx': 'export {}\n',
    'src/d.bench.ts': 'export {}\n', 'docs/e.test.ts': 'export {}\n', 'src/z.test.ts': 'export {}\n',
    'src/.x/h.test.ts': 'export {}\n', 'src/node_modules/y.test.ts': 'export {}\n',
  }, {
    'tsconfig.json': '{ "compilerOptions": {} }', 'server/package.json': '{ "private": true }',
    'src/f.test.ts': 'export {}\n', 'src/ign/g.test.ts': 'export {}\n',
  }, { commiter: false })
  rmSync(join(racine, 'src/z.test.ts'))
  const suite = ['src/.x/h.test.ts', 'src/f.test.ts', 'src/noyau/voyage-cadence.test.ts']

  const perimetre = await deriver(racine, { base: 'HEAD' })
  assert.deepEqual(perimetre.toolchain, ['server/package.json', 'tsconfig.json'])
  assert.deepEqual([...perimetre.vitest].sort(), suite)
  assert.deepEqual([...perimetre.retenus.keys()].filter((f) => f.startsWith('src/')).sort(), suite)
  assert.equal(perimetre.retenus.get('src/noyau/voyage-cadence.test.ts').nature, 'toolchain')

  assert.deepEqual(fichiersDeLaSuite(racine, { env: envDeDepotForge() }).map((f) => f.rel), suite)

  mkdirSync(join(racine, 'node_modules/vitest'), { recursive: true })
  writeFileSync(join(racine, 'node_modules/vitest/vitest.mjs'), VITEST_DE_PARTIE)
  const base = racine.split('\\').join('/') + '/'
  const parties = []
  for (const i of [1, 2, 3]) {
    const trace = join(racine, `include-${i}.json`)
    const env = { ...envDeDepotForge(), GITHUB_RUN_ATTEMPT: '1', [VARIABLE_PARTIE]: `${i}/3`, TRACE_INCLUDE: trace, WFRP_TEST_COEURS: '4', WFRP_TEST_MEMOIRE_MO: '65536' }
    assert.equal(await lancerTests({ racine, env, argv: [], verrou: { chemin: join(racine, 'geste.verrou'), libelle: 'fixture' } }), 0)
    parties.push(...JSON.parse(readFileSync(trace, 'utf8')).map((f) => f.replace(base, '')))
  }
  assert.deepEqual(parties.sort(), suite)
})


test('exportsTouches : modifié, ajouté, supprimé, renommé ; inchangé exclu ; module neuf = tout', () => {
  const avant = 'export const a = 1\nexport function b() { return 1 }\nexport const c = 3\nexport const d = 4\nconst e = 5\nexport { e }\n'
  const apres = 'export const a = 2\nexport function b() { return 1 }\nexport const f = 6\nexport const d2 = 4\nconst e = 5\nexport { e }\n'
  assert.deepEqual([...exportsTouches('m.ts', avant, apres)].sort(), ['a', 'c', 'd', 'd2', 'f'])
  assert.deepEqual([...exportsTouches('m.ts', null, 'export const x = 1\nexport default 2\n')].sort(), ['default', 'x'])
})

test('signalDe : symbole touché importé par nom, module sinon ; espace de noms = module ; d≥2 module ou reste', () => {
  const nommee = (nom) => ({ forme: 'nommee', importe: { nom } })
  const touches = new Set(['a'])
  assert.deepEqual(signalDe({ distance: 1 }, [nommee('a'), nommee('b')], touches), { signal: 'symbole', noms: ['a'] })
  assert.deepEqual(signalDe({ distance: 1 }, [nommee('b')], touches), { signal: 'module', noms: [] })
  assert.deepEqual(signalDe({ distance: 1 }, [{ forme: 'espace', importe: { nom: '*' } }], touches), { signal: 'module', noms: [] })
  assert.deepEqual(signalDe({ distance: 2 }, [nommee('a')], touches), { signal: 'module', noms: ['a'] })
  assert.deepEqual(signalDe({ distance: 2 }, [{ forme: 'espace', importe: { nom: '*' } }], touches), { signal: 'reste', noms: [] })
})

test('signal dérivé sur un dépôt : l’import par nom d’un export modifié est un SYMBOLE', async (t) => {
  const racine = forger(t, {
    'scripts/lib.mjs': 'export const a = 1\nexport const b = 1\n',
    'scripts/s.test.mjs': "import { a } from './lib.mjs'\n",
    'scripts/m.test.mjs': "import { b } from './lib.mjs'\n",
    'scripts/e.test.mjs': "import * as lib from './lib.mjs'\nexport default lib\n",
  }, { 'scripts/lib.mjs': 'export const a = 2\nexport const b = 1\n' })
  const { signaux } = (await deriver(racine))
  assert.deepEqual(['scripts/s.test.mjs', 'scripts/m.test.mjs', 'scripts/e.test.mjs'].map((f) => signaux.get(f)),
    [{ signal: 'symbole', noms: ['a'] }, { signal: 'module', noms: [] }, { signal: 'module', noms: [] }])
})

test('mémos signés par le tsconfig : le même blob sous deux tsconfig ne partage pas son mémo (T3)', (t) => {
  const [a, b, c] = ['{}', '{ "compilerOptions": { "verbatimModuleSyntax": true } }', '{}'].map((tsconfig) => {
    const racine = mkdtempSync(join(tmpdir(), 'perimetre-tsconfig-'))
    t.after(() => rmSync(racine, { recursive: true, force: true }))
    writeFileSync(join(racine, 'tsconfig.json'), tsconfig)
    return racine
  })
  const dossier = mkdtempSync(join(tmpdir(), 'perimetre-memos-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const ecrits = memosDe(dossier, versionDesMemosDeDerivation(a))
  ecrits.ecrire('specificateurs', '.ts:blob', [])
  ecrits.sauver()
  assert.equal(memosDe(dossier, versionDesMemosDeDerivation(b)).lire('specificateurs', '.ts:blob'), undefined)
  assert.deepEqual(memosDe(dossier, versionDesMemosDeDerivation(c)).lire('specificateurs', '.ts:blob'), [])
})

test('mémos signés par la fermeture du propriétaire, hors CLI (C2)', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-versionnant-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const meme = { fermeture: () => [['scripts/test/perimetreDerivation.mjs', 'texte']] }
  const autre = { fermeture: () => [['scripts/test/perimetreDerivation.mjs', 'autre texte']] }
  assert.equal(versionDesMemosDeDerivation(racine, meme), versionDesMemosDeDerivation(racine, meme))
  assert.notEqual(versionDesMemosDeDerivation(racine, autre), versionDesMemosDeDerivation(racine, meme))
})

test('lint : lancé sur les fichiers touchés PRÉSENTS à extension lintée, son code de sortie compte', () => {
  const appels = []
  const lancer = (racine, fichiers, { cwd }) => { appels.push([racine, fichiers, cwd]); return { defauts: [], codeSortie: 1 } }
  const lint = lintDesTouches('/r', ['a.ts', 'b.json', 'parti.mjs', 'c.mjs'], ['a.ts', 'b.json', 'c.mjs'], lancer)
  assert.deepEqual([appels, lint.code], [[['/r', ['a.ts', 'c.mjs'], '/r']], 1])
  assert.deepEqual(lintDesTouches('/r', ['b.json'], ['b.json'], lancer), { fichiers: [], defauts: [], code: 0 })
})

test('lireArguments : --tete exige --base, --budget exige un entier de secondes, --famille vitest ou node', () => {
  assert.deepEqual(lireArguments(['--liste', '--base', 'b', '--tete', 't', '--budget', '40', '--famille', 'node', '--docs']), { liste: true, base: 'b', tete: 't', budget: 40, famille: 'node', docs: true })
  assert.throws(() => lireArguments(['--famille', 'jest']), /--famille attend vitest ou node/)
  assert.throws(() => lireArguments(['--tete', 't']), /--tete exige --base/)
  assert.throws(() => lireArguments(['--budget', 'beaucoup']), /--budget attend un entier/)
})

test('dureesVitest : le rapport porte les workers résolus de la config (`maxWorkers`), `null` sans eux, et les modules en échec', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'perimetre-reporter-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const sortie = join(dossier, 'rapport.json')
  lancerVitest(sortie, [moduleVitest('/r/a.test.ts', 12)], 3)
  assert.deepEqual(JSON.parse(readFileSync(sortie, 'utf8')), { workers: 3, durees: { '/r/a.test.ts': 12 }, echecs: [] })
  lancerVitest(sortie, [moduleVitest('/r/a.test.ts', 12), moduleVitest('/r/b.test.ts', 3, 'failed')], null)
  assert.deepEqual(JSON.parse(readFileSync(sortie, 'utf8')), { workers: null, durees: { '/r/a.test.ts': 12, '/r/b.test.ts': 3 }, echecs: ['/r/b.test.ts'] })
})

test('apprendre : un rapport vitest SANS workers valides apprend ses durées, et aucun workers servis', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-sans-workers-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const rapport = rapportDuLancement(racine, 7)
  const ecrits = []
  const mesures = { lire: () => ({}), ecrire: (nom, e) => { ecrits.push([nom, e]) } }
  for (const [i, workers] of [[0, null], [1, 0], [2, 2.5], [3, '4']]) {
    writeFileSync(rapport('vitest', i), JSON.stringify({ workers, durees: { [join(racine, 'src', 'a.test.ts')]: 10 } }))
    assert.deepEqual(apprendre(racine, rapport('vitest', i), mesures, 'vitest', 3), { appris: { 'src/a.test.ts': 10 }, workers: null, echecs: [] }, JSON.stringify(workers))
  }
  assert.equal(ecrits.length, 4)
})

test('ligneDeRelance : un run rouge nomme la commande qui ne relance QUE ses fichiers en échec, par famille, lint compris ; rien sur un run vert', () => {
  const vert = { code: 0, defauts: [] }
  const appelLint = () => ['node', 'lanceur.mjs', 'oxlint', '--', 'oxlint', '--config', 'c.mjs']
  const tete = 'rouge — relancer les SEULS fichiers en échec, puis un dernier test:perimetre : '
  const rouge = (famille, ...echecs) => ({ famille, code: 1, echecs, args: [] })
  assert.equal(ligneDeRelance({ code: 0, lancements: [{ famille: 'vitest', code: 0, echecs: [], args: [] }], lint: vert, appelLint }), null)
  assert.equal(ligneDeRelance({ code: 1, lancements: [rouge('vitest', 'src/b.test.ts', 'src/a.test.ts'), rouge('node', 'scripts/n.test.mjs'), rouge('vitest', 'src/b.test.ts')], lint: vert, appelLint }),
    `${tete}npm test -- src/a.test.ts src/b.test.ts ; node --test scripts/n.test.mjs`)
  assert.equal(ligneDeRelance({ code: 1, lancements: [rouge('node', 'scripts/un dossier/n.test.mjs')], lint: vert, appelLint }),
    `${tete}node --test "scripts/un dossier/n.test.mjs"`)
  const lint = { code: 1, defauts: [
    { site: 'src/b.ts:3:1', gravite: 'erreur', regle: 'r', message: 'm' },
    { site: 'src/a.ts:1:2', gravite: 'avertissement', regle: 'r', message: 'm' },
    { site: 'src/b.ts:9:4', gravite: 'erreur', regle: 'r', message: 'm' },
  ] }
  assert.equal(ligneDeRelance({ code: 1, lancements: [], lint, appelLint }), `${tete}node lanceur.mjs oxlint -- oxlint --config c.mjs src/a.ts src/b.ts`)
  assert.equal(ligneDeRelance({ code: 1, lancements: [], lint: vert, appelLint }), 'rouge — aucun rapport ne nomme de fichier en échec')
})

test('ligneDeRelance : chaque rouge SANS fichier nommé est nommé, à côté des fichiers d’une autre famille ou d’un autre lot', () => {
  const vert = { code: 0, defauts: [] }
  const appelLint = () => ['oxlint']
  const lintMixte = { code: 1, defauts: [
    { site: 'src/a.ts:1:1', gravite: 'erreur', regle: 'r', message: 'm' },
    { site: '(lint)', gravite: 'erreur', regle: '(outillage)', message: 'oxlint a échoué sans rapport : boum' },
  ] }
  assert.equal(ligneDeRelance({ code: 1, lancements: [{ famille: 'vitest', code: 1, echecs: ['src/a.test.ts'], args: [] }], lint: lintMixte, appelLint }),
    'rouge — relancer les SEULS fichiers en échec, puis un dernier test:perimetre : npm test -- src/a.test.ts ; oxlint src/a.ts'
    + ' — rouge sans fichier nommé : lint (lint) : oxlint a échoué sans rapport : boum')
  assert.equal(ligneDeRelance({ code: 1, lancements: [], lint: { code: 1, defauts: [] }, appelLint }),
    'rouge — rouge sans fichier nommé : lint rouge, son rapport ne nomme aucun défaut')
  const docs = { famille: 'docs', code: 1, echecs: [], args: ['scripts/docs/build-all.mjs', '--check', '--only', 'docs:x'] }
  assert.equal(ligneDeRelance({ code: 1, lancements: [{ famille: 'node', code: 1, echecs: ['scripts/n.test.mjs'], args: [] }, docs], lint: vert, appelLint }),
    'rouge — relancer les SEULS fichiers en échec, puis un dernier test:perimetre : node --test scripts/n.test.mjs'
    + ' — rouge sans fichier nommé : docs dérivés rouges : node scripts/docs/build-all.mjs --check --only docs:x')
  assert.equal(ligneDeRelance({ code: 1, lancements: [{ famille: 'vitest', code: 1, echecs: ['src/a.test.ts'], args: [] }, { famille: 'vitest', code: 1, echecs: [], args: [] }], lint: vert, appelLint }),
    'rouge — relancer les SEULS fichiers en échec, puis un dernier test:perimetre : npm test -- src/a.test.ts'
    + ' — rouge sans fichier nommé : vitest : 1 lancement(s) rouge(s) sans fichier en échec rapporté')
})

test('gates déléguées (#3145) : un fichier sous le `lit` d’une gate marquée `delegueeAuPerimetre` la nomme au journal, avec son premier touché', () => {
  const ecritLu = { 'gate:a': { lit: ['outils/a/', 'actifs/m.json'], delegueeAuPerimetre: 'coûteuse' }, 'gate:b': { lit: ['outils/b/'] } }
  assert.deepEqual(lignesDeDelegation(['src/x.ts', 'actifs/m.json', 'outils/a/t.py', 'outils/b/u.py'], ecritLu),
    ['→ CI gate gate:a : déléguée (coûteuse), désignée par actifs/m.json'], 'une gate sans marque ne se délègue pas')
  assert.deepEqual(lignesDeDelegation(['outils/ab.py', 'actifs/m.json.bak'], ecritLu), [], 'un dossier du `lit` est un dossier entier, un fichier un nom exact')
  const reelles = lignesDeDelegation(['hotes/godot/asset/evaluateur/gardes/seuils.json'])
  assert.equal(reelles.length, 1, reelles.join(' | '))
  assert.match(reelles[0],
    /^→ CI gate personnage-3d:tests : déléguée \(.+\), désignée par hotes\/godot\/asset\/evaluateur\/gardes\/seuils\.json$/,
    'le `lit` d’`ECRIT_LU` désigne la gate déléguée')
})

/** Le lancement `principal` du dépôt `racine` sur son dernier commit, sous la plateforme `platform` (celle du
 *  processus par défaut), en sous-processus HORS du contexte de ce test (`NODE_TEST_CONTEXT` retiré : ses `node --test`
 *  lancent leurs fichiers) : sa sortie et son code. */
const lancerPrincipal = (racine, options = [], platform = process.platform) => {
  const module = pathToFileURL(join(import.meta.dirname, 'perimetre.mjs')).href
  const code = `import { principal } from ${JSON.stringify(module)}; process.exitCode = await principal(['--base', 'HEAD~1', '--tete', 'HEAD', ...${JSON.stringify(options)}], ${JSON.stringify(racine)}, { platform: ${JSON.stringify(platform)} })`
  return spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: racine, encoding: 'utf8', env: { ...envDeDepotForge(), NODE_TEST_CONTEXT: undefined, CI: undefined } })
}

/** Le lint d'un dépôt forgé : le script `lint` de son `package.json` (`appelDuLint`), un lanceur au rapport vide. */
const LINT_FORGE = {
  'package.json': JSON.stringify({ scripts: { lint: 'node scripts/lint-forge.mjs oxlint -- oxlint --config oxlint.config.mjs .' } }),
  'scripts/lint-forge.mjs': 'process.stdout.write(JSON.stringify({ diagnostics: [], number_of_files: 0 }))\n',
}

test('principal : un test node touché ROUGE → code non nul et ligne de relance de ce seul fichier ; vert → code 0, aucune ligne rouge ; sous Linux, aucune vue ni profil, concurrence fixe, et --reacquerir-memoire échoue fermé ENONSUPPORTE', (t) => {
  const forgerAvec = (attendu) => forger(t, LINT_FORGE, { 'scripts/n.test.mjs':
    `import { test } from 'node:test'
import assert from 'node:assert/strict'\ntest('n', () => assert.equal(1, ${attendu}))\n` })
  const lignes = (sortie) => sortie.split(/\r?\n/)
  const rouge = lancerPrincipal(forgerAvec(2))
  assert.notEqual(rouge.status, 0, rouge.stdout + rouge.stderr)
  assert.ok(lignes(rouge.stdout).includes('[perimetre] rouge — relancer les SEULS fichiers en échec, puis un dernier test:perimetre : node --test scripts/n.test.mjs'),
    rouge.stdout + rouge.stderr)
  const vert = lancerPrincipal(forgerAvec(1))
  assert.equal(vert.status, 0, vert.stdout + vert.stderr)
  assert.deepEqual(lignes(vert.stdout).filter((l) => l.startsWith('[perimetre] rouge')), [], vert.stdout)
  const sansMesure = '[perimetre] [memoire] mesure indisponible sous linux, concurrence fixe 1 : scripts/n.test.mjs'
  const mesure = (sortie) => lignes(sortie).filter((l) => /^\[perimetre\] \[memoire\] (acquisition|admission|observation|MESURE_MEMOIRE_INCOMPLETE|cause)/.test(l))
  if (process.platform === 'win32') assert.ok(lignes(vert.stdout).some((l) => l.startsWith('[perimetre] [memoire] observation Node : ')), vert.stdout)
  const racineLinux = forgerAvec(1)
  const linux = lancerPrincipal(racineLinux, [], 'linux')
  assert.equal(linux.status, 0, linux.stdout + linux.stderr)
  assert.ok(lignes(linux.stdout).includes(sansMesure), linux.stdout)
  assert.deepEqual(mesure(linux.stdout), [], linux.stdout)
  assert.equal(existsSync(join(racineLinux, '.git', 'perimetre', 'memoire-node.json')), false)
  const force = lancerPrincipal(racineLinux, ['--reacquerir-memoire'], 'linux')
  assert.notEqual(force.status, 0, force.stdout + force.stderr)
  assert.ok(lignes(force.stdout).includes('[perimetre] [memoire] ENONSUPPORTE : --reacquerir-memoire : mesure mémoire indisponible sous linux'), force.stdout)
  assert.deepEqual(mesure(force.stdout), [], force.stdout)
  assert.equal(existsSync(join(racineLinux, '.git', 'perimetre', 'memoire-node.json')), false)
})

test('apprendre : un rapport aux échecs mal formés n’en rapporte aucun', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-echecs-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const rapport = rapportDuLancement(racine, 9)
  const mesures = { lire: () => ({}), ecrire: () => {} }
  for (const [i, echecs] of [[0, null], [1, 'src/a.test.ts'], [2, [3]]]) {
    writeFileSync(rapport('node', i), JSON.stringify({ durees: {}, echecs }))
    assert.deepEqual(apprendre(racine, rapport('node', i), mesures, 'node', 2).echecs, [], JSON.stringify(echecs))
  }
})

test('#4621 --liste produit le même plan avec une prise propre ou empruntée en lecture seule', async (t) => {
  const testDuBalayage = 'scripts/a.test.mjs'
  const testNonSuivi = 'scripts/neuf.test.mjs'
  const racine = forger(t, {
    [testDuBalayage]: "import {readFileSync} from 'node:fs';readFileSync('donnees/a.json')",
    'donnees/a.json': '{}',
  }, {
    'donnees/a.json': '{"a":1}',
    [testNonSuivi]: "throw new Error('la liste ne joue pas ce témoin')\n",
  }, { commiter: false })
  const empreintes = () => new Map(readdirSync(racine, { recursive: true }).filter((r) => statSync(join(racine, r)).isFile())
    .sort().map((r) => [r, createHash('sha256').update(readFileSync(join(racine, r))).digest('hex')]))
  const sortie = []
  const erreurs = []
  t.mock.method(console, 'log', (texte) => sortie.push(texte))
  t.mock.method(console, 'error', (texte) => erreurs.push(texte))
  const args = ['--base', 'HEAD', '--liste', '--budget', '45']
  const env = envDeDepotForge()
  const verrou = verrouGestesLourds(racine)
  const plan = () => sortie.filter((ligne) => /^( {2}scripts\/|\[perimetre\] (base |sélection |budget |bilan ))/.test(ligne))
  const avant = empreintes()
  assert.equal(await principal(args, racine, { env, verrou }), 0, erreurs.join('\n'))
  const planPropre = plan()
  const journalDuPlan = planPropre.join('\n')
  assert.match(journalDuPlan, /sélection : 2 fichier\(s\) retenu\(s\) sur 3/)
  assert.ok(planPropre.some((ligne) => ligne.startsWith('  ' + testDuBalayage + ' ← racine balayée')), journalDuPlan)
  assert.ok(planPropre.some((ligne) => ligne.startsWith('  ' + testNonSuivi + ' ← touché') && ligne.endsWith('→ lancé')), journalDuPlan)
  assert.match(journalDuPlan, /budget 45 s de mur/)
  assert.deepEqual(empreintes(), avant)

  const prise = prendreVerrou({ ...verrou, attente: undefined, env })
  assert.equal(prise.etat, 'pris')
  try {
    const avantEmprunt = empreintes()
    const ecrire = () => assert.fail('la consultation empruntée tente une écriture du verrou')
    const fs = { readFileSync, mkdirSync: ecrire, writeFileSync: ecrire, linkSync: ecrire, rmSync: ecrire }
    sortie.length = 0
    assert.equal(await principal(args, racine, { env: { ...env, ...prise.env }, verrou: { ...verrou, fs } }), 0, erreurs.join('\n'))
    assert.deepEqual(plan(), planPropre)
    assert.deepEqual(empreintes(), avantEmprunt)

    const [cle] = Object.keys(prise.env)
    sortie.length = 0
    assert.equal(await principal(args, racine, { env: { ...env, [cle]: '{}' }, verrou: { ...verrou, fs } }), CODE_DIFFERE)
    assert.match(erreurs.at(-1), /jeton d'emprunt invalide/)
    assert.deepEqual(sortie, [])
    assert.deepEqual(empreintes(), avantEmprunt)
  } finally { prise.liberer() }
  assert.deepEqual(empreintes(), avant)
})

test('bilan en fichiers : joués / retenus / suite par famille, renvois à la CI par cause ; « suite entière » quand tout est joué (#2651)', (t) => {
  const bilan = (racine) => {
    const vu = lancerPrincipal(racine, ['--liste', '--budget', '0'])
    assert.equal(vu.status, 0, vu.stdout + vu.stderr)
    return vu.stdout.split(/\r?\n/).filter((l) => l.startsWith('[perimetre] bilan : '))
  }
  const toutTouche = forger(t, {}, { 'scripts/temoin.test.mjs': "import './seul.mjs'\nexport {}\n", 'src/a.test.ts': 'export {}\n' })
  assert.deepEqual(bilan(toutTouche), ['[perimetre] bilan : à jouer 2 / retenu(s) 2 / suite 2 fichier(s) — suite entière au plan'
    + ' (vitest 1/1/1, node 1/1/1) ; → CI 0 (budget 0, audit 0, durée inconnue 0)'])
  const toolchain = forger(t, { 'tsconfig.json': '{}', 'src/a.test.ts': 'export {}\n' }, { 'tsconfig.json': '{ "compilerOptions": {} }' })
  mesuresDe(dossierDesMesures(toolchain)).ecrire('durees.json', { 'src/a.test.ts': 1000 })
  assert.deepEqual(bilan(toolchain), ['[perimetre] bilan : à jouer 0 / retenu(s) 2 / suite 2 fichier(s)'
    + ' (vitest 0/1/1, node 0/1/1) ; → CI 2 (budget 1, audit 0, durée inconnue 1)'])
})

/** Lanceur Vitest d'un dépôt forgé (`scripts/test/run.mjs`) : son rapport de durées ne mesure que les fichiers reçus
 *  dont le nom ne contient pas `muet`. */
const RUN_AU_RAPPORT_PARTIEL =
  "import fs from 'node:fs'\nimport path from 'node:path'\n" +
  "const sortie = process.argv.find((a) => a.startsWith('--outputFile.durees=')).slice('--outputFile.durees='.length)\n" +
  "const mesures = process.argv.slice(2).filter((a) => a.endsWith('.test.ts') && !a.includes('muet'))\n" +
  "fs.writeFileSync(sortie, JSON.stringify({ workers: 1, durees: Object.fromEntries(mesures.map((f) => [path.resolve(f), 5])), echecs: [] }))\n"

test('bilan après lancement : les fichiers joués sont ceux que les rapports mesurent, jamais ceux du plan ; « suite entière jouée » (#2651)', (t) => {
  const bilan = (racine) => {
    const vu = lancerPrincipal(racine)
    assert.equal(vu.status, 0, vu.stdout + vu.stderr)
    return vu.stdout.split(/\r?\n/).filter((l) => l.startsWith('[perimetre] bilan : '))
  }
  const base = { ...LINT_FORGE, 'scripts/test/run.mjs': RUN_AU_RAPPORT_PARTIEL }
  const unMuet = forger(t, base, { 'src/a.test.ts': 'export {}\n', 'src/muet.test.ts': 'export {}\n' })
  assert.deepEqual(bilan(unMuet), ['[perimetre] bilan : joué(s) 1 / retenu(s) 2 / suite 3 fichier(s)'
    + ' (vitest 1/2/2, node 0/0/1) ; → CI 0 (budget 0, audit 0, durée inconnue 0)'])
  const tout = forger(t, base, { 'scripts/temoin.test.mjs': "import './seul.mjs'\nexport {}\n", 'src/a.test.ts': 'export {}\n' })
  assert.deepEqual(bilan(tout), ['[perimetre] bilan : joué(s) 2 / retenu(s) 2 / suite 2 fichier(s) — suite entière jouée'
    + ' (vitest 1/1/1, node 1/1/1) ; → CI 0 (budget 0, audit 0, durée inconnue 0)'])
})

test('diagnostic périmètre : clôture conserve causes, certificat natif et défaut collecte au journal', async (t) => {
  const b = bancDeCloture(t, 'scripts/a.test.mjs', ['node', 'vitest'])
  const error = new Error('enveloppe', { cause: Object.assign(new Error('lecture native'), { code: 'EIO' }) })
  const lancer = b.lancer({ code: 1, error, defautCollecte: new Error('collecte parallèle'),
    arret: { etat: 'indetermine', pid: 42, echeance: 1234, methode: 'job-windows', zeroNatif: false,
      erreurs: [{ operation: 'constat', pid: 42, code: 'EACCES', message: 'preuve absente' }] } })
  await executerLancements(b.options, { lancer, lancerNode: lancer })
  const texte = b.journal.join('')
  assert.match(texte, /EIO — lecture native/)
  assert.match(texte, /constat PID 42 EACCES — preuve absente/)
  assert.match(texte, /collecte parallèle/)
  assert.match(texte, /"arret":\{"etat":"indetermine","pid":42,"echeance":1234,"methode":"job-windows","zeroNatif":false,/)
  for (const ligne of b.journal) assert.match(ligne, /^[^\n]+$/, `ligne de journal non unique : ${JSON.stringify(ligne)}`)
  assert.equal(b.spawns.length, 1)
  assert.deepEqual(b.ecritures, [])
})

test('apprendre : un rapport illisible lève avec sa cause et s’efface (#2586)', (t) => {
  const racine = mkdtempSync(join(tmpdir(), 'perimetre-apprendre-illisible-'))
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const rapport = rapportDuLancement(racine, 4243)('vitest', 0)
  mkdirSync(dirname(rapport), { recursive: true })
  writeFileSync(rapport, '{ tronqu')
  const mesures = { lire: () => ({}), ecrire: () => { throw new Error('écriture inattendue') } }
  assert.throws(() => apprendre(racine, rapport, mesures, 'vitest', 2), (e) => /rapport .* illisible/.test(e.message) && e.cause instanceof SyntaxError)
  assert.equal(existsSync(rapport), false, 'le rapport illisible survit à son lancement')
})
