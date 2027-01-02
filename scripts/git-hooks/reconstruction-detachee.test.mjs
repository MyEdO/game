/** La reconstruction détachée : coalescence, réveil, PID réutilisé, nettoyage des détachés. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { CODE_DIFFERE, CODE_SOURCE_MODIFIEE } from '../guards/lib/codesDeSortie.mjs'
import { cheminsDeLEcrivain, epoqueDe } from '../docs/lib/ecrivain-derives.mjs'
import { lancerDetache } from '../guards/lib/lancerDetache.mjs'
import { attendreSync } from '../guards/lib/spawnResilient.mjs'
import { codeDeLaPasse } from './docs-rebuild.mjs'
import {
  ATTENTE_DU_TENANT,
  attendreLaReconstruction,
  cheminsDeLaReconstruction,
  CODE_MORT_SANS_VERDICT,
  demanderLaReconstruction,
  demandesDe,
  passeDesDerives,
  REJEUX_SUR_SOURCE_MODIFIEE,
  servirLesDemandes,
} from './reconstruction.mjs'
import { gitDe } from '../test/gitDeBanc.mjs'
import { attendreLibre, prendreVerrou, tenantDe } from '../test/verrou.mjs'
import { estPidDeProcessus, estPidVivantDepuis, NAISSANCE_ABSENTE } from '../guards/lib/pid.mjs'
import { IDENTITE_MESUREE, lireIdentiteMesuree } from '../test/identiteMesuree.mjs'
import { attendreLesDetaches, demanderSansDetache, pidsFictifs, RACINE } from './docsRebuild.testkit.mjs'

/** Un dépôt jetable, sa reconstruction vierge. */
const depotDeReconstruction = () => instanceDeDepot({ fichiers: { 'a.txt': 'a\n' } }).racine

/** L'état de la reconstruction de `racine`, lu sur disque. */
const etatDe = (racine) => JSON.parse(readFileSync(cheminsDeLaReconstruction(racine).etat, 'utf8'))

/** L'attente de tenant des bancs qui injectent `dormir` : une prise attend au plus 1 s, au lieu de l'échéance de `ATTENTE_DU_TENANT`. */
const ATTENTE_DU_TENANT_DU_BANC = Object.freeze({ ...ATTENTE_DU_TENANT, echeanceMs: 1_000, pasMs: 10 })

/** L'identité d'un pid factice : né à l'epoch, donc jamais postérieur à sa `date` d'inscription. */
const IDENTITE_DU_BANC = Object.freeze({ lireCreation: () => 0, toleranceMs: 0 })

// #2603
test('(b) coalescence : 3 demandes pendant une passe donnent 2 passes, et `soldees === demandes`', () => {
  const racine = depotDeReconstruction()
  let lances = 0
  const demander = () => demanderLaReconstruction(racine, { detacher: () => { lances++; return process.pid } })
  const cibles = []
  try {
    demander()
    const passes = servirLesDemandes({ racine, passe: () => {
      cibles.push(demandesDe(racine))
      if (cibles.length === 1) for (let i = 0; i < 3; i++) demander()
      return 0
    } })
    assert.equal(passes, 2)
    assert.deepEqual(cibles, [1, 4])
    const etat = etatDe(racine)
    assert.deepEqual([etat.demandes, etat.soldees, etat.dernier.seq, etat.dernier.code], [4, 4, 4, 0])
    assert.equal(lances, 4, 'chaque demande lance un détaché')
    assert.deepEqual(etat.lances, [], 'le servant se retire de `lances` en sortant')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

/** Un générateur dont aucune attestation n'existe : sa passe a toujours à construire. */
const generateursPerimes = () => [{ runner: 'node', script: 'g/jamais.mjs', targets: ['sortie/jamais.md'] }]

test('#6149 le créneau : deux arbres d’un dépôt demandent chacun une passe, une seule `build-all` court à la fois', () => {
  const racine = depotDeReconstruction()
  const autre = `${racine}-autre`
  gitDe(racine)('worktree', 'add', '-q', '--detach', autre)
  const courues = []
  /** Sert l'arbre `cible` ; `pendant` se joue dans sa construction. */
  const servir = (cible, pendant = () => {}) => servirLesDemandes({ racine: cible, passe: (p) => passeDesDerives({
    ...p, generateurs: generateursPerimes(), attenteCreneau: { echeanceMs: 100, pasMs: 10 },
    construire: () => { courues.push(cible); pendant(); return 0 },
  }) })
  try {
    demanderSansDetache(racine)
    demanderSansDetache(autre)
    servir(racine, () => {
      servir(autre)
      assert.deepEqual(courues, [racine], 'le second arbre attend le créneau sans construire')
      assert.equal(etatDe(autre).dernier.code, CODE_DIFFERE)
      assert.match(readFileSync(etatDe(autre).dernier.log, 'utf8'), /créneau du dépôt attendu : PID \d+/, 'le journal nomme le tenant')
    })
    assert.equal(etatDe(racine).dernier.code, 0)
    demanderSansDetache(autre)
    servir(autre)
    assert.deepEqual([courues, etatDe(autre).dernier.code], [[racine, autre], 0], 'le créneau rendu, le second arbre construit')
  } finally {
    rmSync(autre, { recursive: true, force: true })
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#6149 la demande la plus récente préempte : la passe en cours change d’époque et se rejoue pour elle ; celle qui attend le créneau ne construit rien', () => {
  const racine = depotDeReconstruction()
  const ecrivain = cheminsDeLEcrivain(join(racine, '.git'))
  const passes = []
  let construites = 0
  try {
    demanderSansDetache(racine)
    assert.equal(epoqueDe(ecrivain), '', 'sans passe en cours, une demande ne préempte rien')
    servirLesDemandes({ racine, passe: (p) => {
      if (!passes.length) demanderSansDetache(racine)
      const code = passeDesDerives({ ...p, generateurs: generateursPerimes(), construire: () => { construites += 1; return 0 } })
      passes.push(code)
      return code
    } })
    assert.deepEqual([passes, construites], [[CODE_DIFFERE, 0], 1])
    assert.deepEqual([etatDe(racine).soldees, etatDe(racine).dernier.seq], [2, 2])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('F2 : une passe en `CODE_SOURCE_MODIFIEE` puis 0 se solde à 0, en deux passes', () => {
  const racine = depotDeReconstruction()
  const codes = [CODE_SOURCE_MODIFIEE, 0]
  try {
    demanderLaReconstruction(racine, { detacher: () => process.pid })
    assert.equal(servirLesDemandes({ racine, passe: () => codes.shift() }), 2)
    const etat = etatDe(racine)
    assert.deepEqual([etat.demandes, etat.soldees, etat.dernier.seq, etat.dernier.code], [1, 1, 1, 0])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('F2 : une source modifiée à chaque passe se solde, à la borne, de `CODE_SOURCE_MODIFIEE`', () => {
  const racine = depotDeReconstruction()
  try {
    demanderLaReconstruction(racine, { detacher: () => process.pid })
    assert.equal(servirLesDemandes({ racine, passe: () => CODE_SOURCE_MODIFIEE }), REJEUX_SUR_SOURCE_MODIFIEE + 1)
    const etat = etatDe(racine)
    assert.deepEqual([etat.demandes, etat.soldees, etat.dernier.seq, etat.dernier.code], [1, 1, 1, CODE_SOURCE_MODIFIEE])
    assert.notEqual(CODE_SOURCE_MODIFIEE, CODE_DIFFERE)
    assert.notEqual(CODE_SOURCE_MODIFIEE, 1)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#2629 : coalescence, différé et changement de tête comptent les reconstructions effectivement épuisées', () => {
  const racine = depotDeReconstruction()
  const git = gitDe(racine)
  const sourceModifiee = () => CODE_SOURCE_MODIFIEE
  const servir = (passe) => servirLesDemandes({ racine, passe })
  const demander = () => demanderSansDetache(racine)
  try {
    const tete = git('rev-parse', 'HEAD').trim()
    demander()
    demander()
    demander()
    assert.equal(servir(sourceModifiee), REJEUX_SUR_SOURCE_MODIFIEE + 1)
    assert.deepEqual(etatDe(racine).conflitsDeSource, { tete, demandes: 1 })
    assert.equal(etatDe(racine).dernier.sourceModifieePersistante, undefined)

    demander()
    assert.equal(servir(() => CODE_DIFFERE), 1)
    assert.deepEqual(etatDe(racine).conflitsDeSource, { tete, demandes: 1 })

    demander()
    let passes = 0
    assert.equal(servir(() => {
      if (++passes === 2) git('commit', '--allow-empty', '-m', 'nouvelle tête')
      return CODE_SOURCE_MODIFIEE
    }), REJEUX_SUR_SOURCE_MODIFIEE + 3)
    assert.deepEqual(etatDe(racine).conflitsDeSource, { tete: git('rev-parse', 'HEAD').trim(), demandes: 1 })
    assert.equal(etatDe(racine).dernier.sourceModifieePersistante, undefined)

    demander()
    assert.equal(servir(sourceModifiee), REJEUX_SUR_SOURCE_MODIFIEE + 1)
    assert.deepEqual(etatDe(racine).dernier.sourceModifieePersistante, { raison: null }, 'le diagnostic reste indépendant de l’échec')
    demander()
    assert.equal(servir(() => 0), 1)
    assert.equal(etatDe(racine).conflitsDeSource, null)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#2629 : un autre détaché solde pendant l’opération Git, la nouvelle demande a tous ses rejeux', () => {
  const racine = depotDeReconstruction()
  const mergeHead = join(racine, '.git', 'MERGE_HEAD')
  const demander = () => demanderSansDetache(racine)
  const module = pathToFileURL(join(RACINE, 'scripts/git-hooks/reconstruction.mjs')).href
  let passes = 0
  try {
    const tete = gitDe(racine)('rev-parse', 'HEAD')
    demander()
    servirLesDemandes({
      racine,
      attenteTenant: ATTENTE_DU_TENANT_DU_BANC,
      passe: () => {
        if (++passes === REJEUX_SUR_SOURCE_MODIFIEE) writeFileSync(mergeHead, tete)
        return CODE_SOURCE_MODIFIEE
      },
      dormir: () => {
        assert.ok(existsSync(mergeHead), 'le premier détaché a rendu son verrou pendant l’opération')
        rmSync(mergeHead)
        const tiers = spawnSync(process.execPath, ['--input-type=module', '-e',
          `import { servirLesDemandes } from ${JSON.stringify(module)}; servirLesDemandes({ racine: process.cwd(), passe: () => 0 })`,
        ], { cwd: racine, encoding: 'utf8', timeout: 10_000 })
        assert.equal(tiers.status, 0, tiers.stderr)
        assert.deepEqual([etatDe(racine).soldees, etatDe(racine).dernier.code], [1, 0])
        assert.equal(demander(), 2)
      },
    })
    assert.equal(passes, 2 * REJEUX_SUR_SOURCE_MODIFIEE + 1)
    assert.deepEqual([etatDe(racine).soldees, etatDe(racine).dernier.code], [2, CODE_SOURCE_MODIFIEE])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('(c) réveil : une demande faite pendant qu’un tenant vit encore lance quand même un détaché, qui la sert après lui', async () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  mkdirSync(chemins.logs, { recursive: true })
  const pris = join(racine, '.git', 'tenant-pris')
  const liberer = join(racine, '.git', 'tenant-libere')
  const verrou = pathToFileURL(join(RACINE, 'scripts/test/verrou.mjs')).href
  const tenant = spawn(process.execPath, ['--input-type=module', '-e', [
    `import { prendreVerrou } from ${JSON.stringify(verrou)}`,
    "import { existsSync, renameSync, writeFileSync } from 'node:fs'",
    `const prise = prendreVerrou({ chemin: ${JSON.stringify(chemins.verrou)}, libelle: 'tenant du banc', commande: 'banc', cwd: ${JSON.stringify(racine)} })`,
    `writeFileSync(${JSON.stringify(`${pris}.part`)}, prise.etat)`,
    `renameSync(${JSON.stringify(`${pris}.part`)}, ${JSON.stringify(pris)})`,
    'const fin = Date.now() + 30_000',
    `while (!existsSync(${JSON.stringify(liberer)}) && Date.now() < fin) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20)`,
    'prise.liberer()',
  ].join('\n')], { stdio: 'ignore' })
  const sortie = once(tenant, 'exit')
  try {
    const fin = Date.now() + 30_000
    while (!existsSync(pris) && Date.now() < fin) attendreSync(20)
    assert.equal(readFileSync(pris, 'utf8'), 'pris')
    const lances = []
    assert.equal(demanderLaReconstruction(racine, { detacher: (opts) => { lances.push(opts.args); return process.pid } }), 1)
    assert.deepEqual(lances, [['--servir']], 'un tenant vivant ne dispense pas de lancer')
    writeFileSync(liberer, '')
    assert.equal(servirLesDemandes({ racine, passe: () => 0 }), 1)
    assert.deepEqual([etatDe(racine).demandes, etatDe(racine).soldees], [1, 1])
  } finally {
    writeFileSync(liberer, '')
    await sortie
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('(e) fenêtre de lancement : le hook a rendu la main, le détaché n’a pas encore pris son verrou — l’attente le voit EN COURS', () => {
  const racine = depotDeReconstruction()
  const [lance] = pidsFictifs(1)
  const vivants = new Set([lance])
  const estVivant = (pid) => vivants.has(pid)
  try {
    assert.equal(demanderLaReconstruction(racine, { detacher: () => lance }), 1)
    assert.deepEqual(attendreLaReconstruction(racine, 1, { echeanceMs: 50, pasMs: 10, estVivant, identite: IDENTITE_DU_BANC }), { etat: 'en-cours' })
    assert.equal(servirLesDemandes({ racine, passe: () => 0, estVivant, identite: IDENTITE_DU_BANC }), 1)
    const passe = attendreLaReconstruction(racine, 1, { echeanceMs: 0, estVivant, identite: IDENTITE_DU_BANC })
    assert.deepEqual([passe.etat, passe.seq, passe.code], ['soldee', 1, 0])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('(f) mort sans verdict : ni tenant ni lancé vivant, demande non soldée — code nommé, journal du dernier lancé', () => {
  const racine = depotDeReconstruction()
  const [lance] = pidsFictifs(1)
  try {
    demanderLaReconstruction(racine, { detacher: () => lance })
    const vu = attendreLaReconstruction(racine, 1, { echeanceMs: 500, pasMs: 10, estVivant: () => false })
    assert.deepEqual(vu, { etat: 'mort', code: CODE_MORT_SANS_VERDICT, log: join(cheminsDeLaReconstruction(racine).logs, `${lance}.log`) })
    assert.equal(codeDeLaPasse(vu), CODE_MORT_SANS_VERDICT)
    assert.equal(codeDeLaPasse({ etat: 'en-cours' }), CODE_DIFFERE)
    assert.equal(codeDeLaPasse({ etat: 'soldee', code: 3 }), 3)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('pid réutilisé : un lancé vivant né APRÈS sa `date` d’inscription est mort — verdict immédiat, sous la tolérance en cours, mesure indéterminée vivante', () => {
  const racine = depotDeReconstruction()
  const sommeils = []
  const horloge = () => Date.parse('2026-10-16T10:00:00.000Z')
  const [lance] = pidsFictifs(1)
  try {
    demanderLaReconstruction(racine, { detacher: () => lance, horloge })
    const date = Date.parse(etatDe(racine).lances[0].date)
    const attendre = (lireCreation) => attendreLaReconstruction(racine, 1, {
      echeanceMs: 60_000, pasMs: 10, dormir: () => sommeils.push('dormi'), estVivant: (pid) => pid === lance,
      identite: { lireCreation, toleranceMs: 1_000 },
    })
    assert.deepEqual(attendre(() => date + 1_001), { etat: 'mort', code: CODE_MORT_SANS_VERDICT, log: join(cheminsDeLaReconstruction(racine).logs, `${lance}.log`) })
    assert.deepEqual(sommeils, [], 'verdict immédiat, sans attendre l’échéance')
    let tours = 0
    const enCours = (lireCreation) => attendreLaReconstruction(racine, 1, {
      echeanceMs: 30, pasMs: 10, horloge: () => tours * 10, dormir: () => { tours += 1 }, estVivant: (pid) => pid === lance,
      identite: { lireCreation, toleranceMs: 1_000 },
    })
    assert.deepEqual(enCours(() => date + 1_000), { etat: 'en-cours' })
    tours = 0
    assert.deepEqual(enCours(() => null), { etat: 'en-cours' })
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('pid réutilisé : un verrou de reconstruction tenu par un pid vivant né après sa `creation` est libre — verdict mort ; sous la tolérance, en cours', () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  const [lance, tenant] = pidsFictifs(2)
  try {
    demanderLaReconstruction(racine, { detacher: () => lance })
    writeFileSync(chemins.verrou, JSON.stringify({ pid: tenant, creation: 1_000_000, date: new Date().toISOString() }))
    const attendre = (creation) => attendreLaReconstruction(racine, 1, {
      echeanceMs: 0, estVivant: (pid) => pid === tenant, identite: { lireCreation: () => creation, toleranceMs: 1_000 },
    })
    assert.equal(attendre(1_001_001).etat, 'mort')
    assert.equal(attendre(1_001_000).etat, 'en-cours')
    writeFileSync(chemins.verrou, JSON.stringify({ pid: tenant, date: new Date().toISOString() }))
    assert.equal(attendre(1_001_001).etat, 'en-cours', 'tenant pris sans identité : `NAISSANCE_ABSENTE`, l’existence seule')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('pid réutilisé : le servant retire de `lances` le lancé vivant né après sa `date`, garde celui sous la tolérance', () => {
  const racine = depotDeReconstruction()
  const [neApres, sousTolerance] = pidsFictifs(2)
  try {
    demanderLaReconstruction(racine, { detacher: () => neApres })
    demanderLaReconstruction(racine, { detacher: () => sousTolerance })
    const naissances = Object.fromEntries(etatDe(racine).lances.map((l) => [l.pid, Date.parse(l.date)]))
    const creations = { [neApres]: naissances[neApres] + 501, [sousTolerance]: naissances[sousTolerance] + 500 }
    servirLesDemandes({
      racine, passe: () => 0, estVivant: (pid) => pid === process.pid || pid in creations,
      identite: { lireCreation: (pid) => creations[pid] ?? null, toleranceMs: 500 },
    })
    assert.deepEqual(etatDe(racine).lances.map((l) => l.pid), [sousTolerance])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('P1 : un second détaché meurt pendant que le premier attend l’opération — verrou libre, attente en cours, demande soldée après sous l’identité', () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  const vivants = new Set([process.pid])
  const estVivant = (pid) => vivants.has(pid)
  const pendant = []
  const [second] = pidsFictifs(1)
  let tours = 0
  try {
    demanderLaReconstruction(racine, { detacher: () => process.pid })
    const passes = servirLesDemandes({
      racine, estVivant, identite: IDENTITE_DU_BANC, operation: () => (tours < 3 ? 'MERGE_HEAD' : null), attenteArbre: { echeanceMs: 60_000, pasMs: 10 },
      attenteTenant: ATTENTE_DU_TENANT_DU_BANC,
      passe: () => {
        assert.ok(Number.isFinite(tenantDe(chemins.verrou)?.creation), 'la reprise porte l’identité mesurée')
        return 0
      },
      dormir: () => {
        tours += 1
        if (tours === 1) {
          vivants.add(second)
          demanderLaReconstruction(racine, { detacher: () => second })
        }
        if (tours === 2) vivants.delete(second)
        pendant.push([attendreLibre({ chemin: chemins.verrou }).etat, attendreLaReconstruction(racine, 2, { echeanceMs: 0, estVivant, identite: IDENTITE_DU_BANC }).etat])
      },
    })
    assert.equal(passes, 1)
    assert.deepEqual(pendant, [['libre', 'en-cours'], ['libre', 'en-cours'], ['libre', 'en-cours']])
    const vu = attendreLaReconstruction(racine, 2, { echeanceMs: 0, estVivant, identite: IDENTITE_DU_BANC })
    assert.deepEqual([vu.etat, vu.seq, vu.code], ['soldee', 2, 0])
    assert.deepEqual(etatDe(racine).lances, [])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('P2 : un pid fantôme de `lances` ne prend jamais le verrou — aucune famine, la demande est soldée après l’opération', () => {
  const racine = depotDeReconstruction()
  const [fantome] = pidsFictifs(1)
  const vivants = new Set([process.pid, fantome])
  const estVivant = (pid) => vivants.has(pid)
  let tours = 0
  try {
    demanderLaReconstruction(racine, { detacher: () => fantome })
    demanderLaReconstruction(racine, { detacher: () => process.pid })
    const passes = servirLesDemandes({
      racine, estVivant, identite: IDENTITE_DU_BANC, operation: () => (tours < 2 ? 'MERGE_HEAD' : null), attenteArbre: { echeanceMs: 60_000, pasMs: 10 },
      attenteTenant: ATTENTE_DU_TENANT_DU_BANC,
      passe: () => 0, dormir: () => { tours += 1 },
    })
    assert.equal(passes, 1)
    const vu = attendreLaReconstruction(racine, 2, { echeanceMs: 0, estVivant, identite: IDENTITE_DU_BANC })
    assert.deepEqual([vu.etat, vu.seq, vu.code], ['soldee', 2, 0])
    assert.deepEqual(etatDe(racine).lances.map((l) => l.pid), [fantome],'le servant s’est retiré ; le fantôme, vu vivant, reste inscrit')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// #2603
test('l’opération finie pendant la reprise du verrou : relue après la reprise, la demande arrivée entre-temps est servie par une passe', async () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  const tenant = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30_000)'], { stdio: 'ignore' })
  const sortie = once(tenant, 'exit')
  let operation = 'MERGE_HEAD'
  let tiers = null
  let libere = false
  let echeance = Infinity
  const vuesALaPasse = []
  try {
    demanderLaReconstruction(racine, { detacher: () => process.pid })
    const passes = servirLesDemandes({
      racine, attenteArbre: { echeanceMs: 300, pasMs: 20 }, attenteTenant: ATTENTE_DU_TENANT_DU_BANC,
      operation: () => operation,
      passe: () => { vuesALaPasse.push(operation); return 0 },
      dormir: (ms) => {
        if (echeance === Infinity) echeance = Date.now() + 300
        tiers ??= prendreVerrou({ chemin: chemins.verrou, libelle: 'tenant tiers', commande: 'tenant tiers', pid: /** @type {number} */ (tenant.pid) })
        if (!libere && Date.now() > echeance + 50) {
          operation = null
          demanderLaReconstruction(racine, { detacher: () => process.pid })
          tiers.liberer()
          libere = true
        }
        attendreSync(ms)
      },
    })
    assert.equal(tiers?.etat, 'pris', 'le tenant tiers a pris le verrou rendu pendant l’attente')
    assert.ok(libere, 'l’opération a fini pendant la reprise')
    assert.equal(passes, 1)
    assert.deepEqual(vuesALaPasse, [null])
    const etat = etatDe(racine)
    assert.deepEqual([etat.demandes, etat.soldees, etat.dernier.seq, etat.dernier.code], [2, 2, 2, 0])
    assert.doesNotMatch(readFileSync(join(chemins.logs, `${process.pid}.log`), 'utf8'), /toujours en cours/)
  } finally {
    if (tiers?.etat === 'pris' && !libere) tiers.liberer()
    tenant.kill()
    await sortie
    rmSync(racine, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
  }
})

// #2603
test('l’opération encore en cours à l’échéance de l’attente : la demande se solde de `CODE_DIFFERE` sans passe, verrou libre', () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  let tours = 0
  let passes = 0
  try {
    demanderLaReconstruction(racine, { detacher: () => process.pid })
    servirLesDemandes({
      racine, operation: () => 'MERGE_HEAD', attenteArbre: { echeanceMs: 200, pasMs: 20 }, attenteTenant: ATTENTE_DU_TENANT_DU_BANC,
      passe: () => { passes += 1; return 0 },
      dormir: (ms) => {
        tours += 1
        if (tours > 500) throw new Error('attente sans fin : l’échéance n’est jamais vue')
        attendreSync(ms)
      },
    })
    assert.equal(passes, 0, 'aucune passe jouée sous l’opération')
    const etat = etatDe(racine)
    assert.deepEqual([etat.demandes, etat.soldees, etat.dernier.seq, etat.dernier.code], [1, 1, 1, CODE_DIFFERE])
    assert.deepEqual(etat.lances, [])
    assert.equal(attendreLibre({ chemin: chemins.verrou }).etat, 'libre')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

/** Un détaché RÉEL de la reconstruction de `racine`, sous une échéance d'arbre de 120 s. */
const detacheDuBanc = (racine) => spawn(process.execPath, ['--input-type=module', '-e', [
  `import { servirLesDemandes } from ${JSON.stringify(pathToFileURL(join(RACINE, 'scripts/git-hooks/reconstruction.mjs')).href)}`,
  'servirLesDemandes({ racine: process.cwd(), attenteArbre: { echeanceMs: 120_000, pasMs: 50 }, passe: () => 0 })',
].join('\n')], { cwd: racine, stdio: 'ignore' })

// #2603
test('(g) deux détachés sous `MERGE_HEAD` : le second prend le verrou sans attendre l’échéance du premier ; le premier tué, le survivant solde après l’opération', async () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  const mergeHead = join(racine, '.git', 'MERGE_HEAD')
  /** @type {{ enfant: import('node:child_process').ChildProcess, sortie: Promise<unknown> }[]} */
  const detaches = []
  const demander = () => demanderLaReconstruction(racine, { detacher: () => {
    const enfant = detacheDuBanc(racine)
    detaches.push({ enfant, sortie: once(enfant, 'exit') })
    return /** @type {number} */ (enfant.pid)
  } })
  const journalDe = (pid) => {
    const log = join(chemins.logs, `${pid}.log`)
    return existsSync(log) ? readFileSync(log, 'utf8') : ''
  }
  const RENDU = /MERGE_HEAD en cours : verrou de l’arbre rendu pendant l’attente/
  const attendreLeRendu = (pid) => {
    const fin = Date.now() + 30_000
    while (!RENDU.test(journalDe(pid)) && Date.now() < fin) attendreSync(50)
    return journalDe(pid)
  }
  try {
    writeFileSync(mergeHead, `${'0'.repeat(40)}\n`)
    demander()
    const [premier] = detaches
    assert.match(attendreLeRendu(premier.enfant.pid), RENDU)
    demander()
    const [, second] = detaches
    assert.match(attendreLeRendu(second.enfant.pid), RENDU, 'le second a pris le verrou pendant l’attente du premier')
    assert.equal(attendreLibre({ chemin: chemins.verrou }).etat, 'libre', 'personne ne tient le verrou pendant l’opération')
    assert.deepEqual(etatDe(racine).lances.map((l) => l.pid), [premier.enfant.pid, second.enfant.pid])
    premier.enfant.kill()
    await premier.sortie
    rmSync(mergeHead)
    const vu = attendreLaReconstruction(racine, 2, { echeanceMs: 60_000, pasMs: 50 })
    assert.deepEqual([vu.etat, vu.seq, vu.code], ['soldee', 2, 0])
    await second.sortie
    assert.equal(second.enfant.exitCode, 0)
    assert.deepEqual(etatDe(racine).lances, [])
  } finally {
    for (const { enfant, sortie } of detaches) {
      if (enfant.exitCode === null && enfant.signalCode === null) enfant.kill()
      await sortie
    }
    rmSync(racine, { recursive: true, force: true, maxRetries: 40, retryDelay: 250 })
  }
})

// #2603
test('(i) le détaché de la reconstruction naît sans `GIT_INDEX_FILE` ni jeton de verrou, sur les deux plateformes', () => {
  const racine = depotDeReconstruction()
  const avant = { GIT_INDEX_FILE: process.env.GIT_INDEX_FILE, WFRP_VERROU_BANC: process.env.WFRP_VERROU_BANC }
  process.env.GIT_INDEX_FILE = '.git/index'
  process.env.WFRP_VERROU_BANC = 'jeton'
  const [enfant] = pidsFictifs(1)
  try {
    for (const plateforme of ['linux', 'win32']) {
      const envs = [], helpers = []
      demanderLaReconstruction(racine, { detacher: (opts) => lancerDetache({ ...opts, plateforme,
        detacher: (_node, _argv, options) => { envs.push(options.env); return { pid: enfant, unref: () => {} } },
        executerSync: (_cmd, _args, options) => {
          helpers.push(options.env)
          envs.push(Object.fromEntries(JSON.parse(options.input).environment.map((entree) => {
            const egal = entree.indexOf('=')
            return [entree.slice(0, egal), entree.slice(egal + 1)]
          })))
          return { status: 0, stdout: JSON.stringify({ ReturnValue: 0, ProcessId: enfant }), stderr: '' }
        },
      }) })
      assert.equal(envs.length, 1, plateforme)
      const pathDe = (env) => Object.entries(env).find(([cle]) => cle.toUpperCase() === 'PATH')?.[1]
      assert.ok(pathDe(process.env), 'PATH du processus de test')
      for (const env of [...envs, ...helpers]) {
        assert.deepEqual(['GIT_INDEX_FILE' in env, 'WFRP_VERROU_BANC' in env, pathDe(env) === pathDe(process.env)], [false, false, true], plateforme)
      }
    }
  } finally {
    for (const [cle, valeur] of Object.entries(avant)) {
      if (valeur === undefined) delete process.env[cle]
      else process.env[cle] = valeur
    }
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#2586 nettoyage des détachés : un zombie Linux présent est déjà terminé', { skip: process.platform !== 'linux' }, async (t) => {
  const enfant = spawn(process.execPath, ['-e', 'process.exit(0)'], { stdio: 'ignore' })
  const fin = once(enfant, 'close')
  const { pid } = enfant
  try {
    assert.ok(estPidDeProcessus(pid))
    const echeance = performance.now() + 5_000
    let etat
    // Le parent récolte l'enfant quand le test rend la main à la boucle Node.
    do {
      etat = lireIdentiteMesuree(pid)?.etat
      if (etat === 'Z') break
      attendreSync(5)
    } while (performance.now() < echeance)
    assert.equal(etat, 'Z')
    assert.equal(estPidVivantDepuis(pid, NAISSANCE_ABSENTE, IDENTITE_MESUREE), true)
    const debut = performance.now()
    assert.deepEqual(attendreLesDetaches([pid], { echeanceMs: 100 }), [])
    assert.equal(estPidVivantDepuis(pid, NAISSANCE_ABSENTE, IDENTITE_MESUREE), true)
    t.diagnostic(JSON.stringify({ pid, etat, ms: Math.round(performance.now() - debut) }))
  } finally {
    assert.deepEqual(await fin, [0, null])
  }
})

test('#2586 nettoyage des détachés : vivant et indéterminé restent bloquants, PID réutilisé et disparu sont écartés', () => {
  const [vivant, illisible, reutilise, disparu, sansEtat, finitAuDernierPas] = pidsFictifs(6)
  const ancien = new Date(Date.now() - 60_000).toISOString()
  const recent = new Date(Date.now() + 60_000).toISOString()
  const entree = (pid, creation, etat, erreurs = []) => ({ pid, creation, etat, erreurs })
  const mesures = new Map([
    [vivant, entree(vivant, ancien, 'S')],
    [illisible, entree(illisible, ancien, 'Z', ['identite illisible : [instable] identité modifiée'])],
    [reutilise, entree(reutilise, recent, 'S')],
    [sansEtat, entree(sansEtat, ancien, undefined)],
    [finitAuDernierPas, entree(finitAuDernierPas, ancien, 'S')],
  ])
  let encorePresent = true
  let maintenant = 0
  const instantsDesMesures = []
  const mesurer = ({ pids: [pid] }) => {
    instantsDesMesures.push(maintenant)
    if (pid === disparu) encorePresent = false
    return { processus: mesures.has(pid) ? [mesures.get(pid)] : [] }
  }
  const estVivant = (pid) => (pid !== disparu || encorePresent) && (pid !== finitAuDernierPas || maintenant === 0)
  const pids = [vivant, illisible, reutilise, disparu, finitAuDernierPas, NaN]
  const attendus = [{ pid: vivant, etat: 'vivant' }, { pid: illisible, etat: 'indetermine' }, { pid: NaN, etat: 'indetermine' }]
  if (process.platform === 'linux') {
    pids.push(sansEtat)
    attendus.push({ pid: sansEtat, etat: 'indetermine' })
  }
  const bloquants = attendreLesDetaches(pids, {
    echeanceMs: 100,
    mesurer,
    estVivant,
    horloge: () => maintenant,
    dormir: (ms) => { maintenant += ms },
  })
  assert.equal(maintenant, 100)
  assert.deepEqual(bloquants, attendus)
  assert.deepEqual(instantsDesMesures, pids.filter(estPidDeProcessus).map(() => 0))
})

// #2493 #2603
test('reconstruction : le verrou de l’arbre laissé par un PID mort est repris, et NOMMÉ orphelin au journal de la passe', () => {
  const racine = depotDeReconstruction()
  const chemins = cheminsDeLaReconstruction(racine)
  const [mort] = pidsFictifs(1)
  try {
    assert.equal(demanderLaReconstruction(racine, { detacher: () => process.pid }), 1)
    mkdirSync(dirname(chemins.verrou), { recursive: true })
    writeFileSync(chemins.verrou, JSON.stringify({ pid: mort, generation: 'g', date: '2026-10-17T00:00:00.000Z' }))
    assert.equal(servirLesDemandes({ racine, passe: () => 0, estVivant: (pid) => pid !== mort, identite: IDENTITE_DU_BANC }), 1)
    const nom = chemins.verrou.slice(dirname(chemins.verrou).length + 1)
    const journal = readFileSync(join(chemins.logs, `${process.pid}.log`), 'utf8')
    assert.ok(journal.includes(`verrou orphelin repris : ${nom} (PID ${mort} mort depuis 2026-10-17T00:00:00.000Z, PID mort)`), journal)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
