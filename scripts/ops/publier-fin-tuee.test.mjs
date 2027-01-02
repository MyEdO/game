// La `fin` tuée du témoin 6 et la veille composite tuée sous bash (#2493), avec leur harnais de processus (#2491).
import test, { mock } from 'node:test'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { tuerArbre } from '../guards/lib/processusBorne.mjs'
import { lancerProcessusSupervise } from '../guards/lib/superviserProcessus.mjs'
import { BACKOFFS_MS, STATUS_DLL_INIT_FAILED } from '../guards/lib/spawnResilient.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ajouterOrigine, commitDe } from '../guards/lib/git/ecriture.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { reussi } from '../guards/lib/git/verdict.mjs'
import { shaDe } from '../guards/lib/git/histoire.mjs'
import { envDeDepotForge, envGitFeint, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { ecrireJsonAtomique } from '../guards/lib/ecritureJsonAtomique.mjs'
import { mesurerPrincipal, synchroniserPrincipal } from './synchroniser.mjs'
import { CODE_ARRET_MOTEUR, commandeDeVeille, cheminsDeJournal, idDeRun, lireJournal } from './publicationDonnee.mjs'
import { veillerLeTrain, constaterLaMort, contexteDe, executerPublication } from './publierTrain.mjs'
import { gitDe } from '../test/gitDeBanc.mjs'
import { implantationDuCli } from './publierDeBanc.mjs'

/** Le témoin 6 de #2493 (2026-10-08) : journal et log du train `42408`, tué en `fin` PR fusionnée (provenance :
 *  `fixtures/temoin-2493-fin-tuee/provenance.json`). */
const TEMOIN_6 = Object.freeze({
  dossier: fileURLToPath(new URL('./fixtures/temoin-2493-fin-tuee/', import.meta.url)),
  run: '42408-1791457996063',
  tete: '565f26dfc4784f5a237d97cedb80df14c72eb4ee',
  empreintes: {
    'chantier_2497.json': 'e9239e833c54857198c759029b8dbe7b0de6c6fca1be1a9ad2a559a91e3653f9',
    'chantier_2497.log': '96bd327017afdc9e985d0e614fc5405cbda1164302907877303e3dca160308e5',
  },
})

/** Le journal et le log du témoin 6, empreintes vérifiées, copiés sous un dossier jetable. */
function copieDuTemoin6() {
  const dossier = mkdtempSync(join(tmpdir(), 'temoin-2493-'))
  for (const [nom, empreinte] of Object.entries(TEMOIN_6.empreintes)) {
    const source = join(TEMOIN_6.dossier, nom)
    assert.equal(createHash('sha256').update(readFileSync(source)).digest('hex'), empreinte, `${nom} : fixture altérée`)
    copyFileSync(source, join(dossier, nom))
  }
  return { dossier, json: join(dossier, 'chantier_2497.json'), log: join(dossier, 'chantier_2497.log') }
}

/** Un principal laissé `interrompu` après « commit » (journal à `avance`, HEAD = U), et son U. */
async function principalInterrompu() {
  const env = envDeDepotForge()
  const amont = instanceDeDepot({ fichiers: { 'a.md': 'a\n' } })
  const principal = instanceDeDepot({ fichiers: { 'a.md': 'a\n' } })
  const jeter = () => { for (const d of [amont.racine, principal.racine]) rmSync(d, { recursive: true, force: true }) }
  assert.ok(reussi(ajouterOrigine(depotDe(principal.racine, { env }), amont.racine)))
  writeFileSync(join(amont.racine, 'a.md'), 'b\n')
  assert.ok(reussi(commitDe(depotDe(amont.racine, { env }), { message: 'amont', chemins: ['a.md'] })))
  const U = /** @type {string} */ (shaDe(depotDe(amont.racine, { env }), 'HEAD'))
  const vu = await synchroniserPrincipal({ depuis: principal.racine, env, gestes: { etape: (nom) => { if (nom === 'commit') throw new Error('mort après commit') } } })
  assert.equal(vu.etat, 'interrompu', JSON.stringify(vu))
  return { racine: principal.racine, U, env, jeter }
}

test('#2493 T2 : la `fin` tuée du témoin 6 — la veille CONSTATE au journal : vert INTERROMPUE, principal re-mesuré, une seule fois', async () => {
  const chemins = copieDuTemoin6()
  const monde = await principalInterrompu()
  try {
    // Ce processus est né à `performance.timeOrigin` ; tout autre pid, dont le train 42408, est né après le témoin : réutilisé.
    const identite = { lireCreation: (pid) => (pid === process.pid ? performance.timeOrigin : Date.now()), toleranceMs: 1_000 }
    const mesurer = () => mesurerPrincipal({ depuis: monde.racine, visee: monde.U, env: monde.env, identite })
    const par = `veille ${process.pid}`
    const lignes = []
    const code = veillerLeTrain({
      run: TEMOIN_6.run, fileTimeoutMin: 120, journal: chemins.json, ecrire: (l) => lignes.push(l), dormir: () => {}, identite,
      lire: () => lireJournal(chemins.json, 'chantier/2497'),
      constater: () => constaterLaMort({ chemins, par, identite, mesurer }),
    })
    assert.equal(code, 0, lignes.join('\n'))
    const fin = new RegExp(`^#13 fin — vert — INTERROMPUE : train 42408 mort sans verdict \\(constat : ${par}, \\d{4}-[\\d:.TZ-]+\\) ; principal interrompu : avance \\w{9}\\.\\.\\w{9} entamée \\(étape avance\\), HEAD \\w{9} — reprise due \\(journal .+\\) ; post-merge \\w{9}\\.\\.\\w{9} dû depuis .+, aucun consommateur vivant$`)
    assert.match(lignes.at(-2), fin)
    assert.equal(lignes.at(-1), `PUBLICATION: vert ${TEMOIN_6.tete}`)
    const journal = JSON.parse(readFileSync(chemins.json, 'utf8'))
    assert.deepEqual([journal.verdict.etat, journal.verdict.constat.par, journal.etapes.fin.seq, journal.etapes.fin.etat], ['vert', par, 13, 'vert'])
    const log = readFileSync(chemins.log, 'utf8').trimEnd().split('\n')
    assert.match(log.at(-2), /^\[publier\] fin — INTERROMPUE : train 42408 mort sans verdict \(constat : /)
    assert.equal(log.at(-1), `PUBLICATION: vert ${TEMOIN_6.tete}`)
    const avant = [readFileSync(chemins.json, 'utf8'), readFileSync(chemins.log, 'utf8')]
    assert.equal(constaterLaMort({ chemins, par: 'second constat', identite, mesurer }), null)
    assert.deepEqual([readFileSync(chemins.json, 'utf8'), readFileSync(chemins.log, 'utf8')], avant, 'un second constat n’ajoute rien')
  } finally {
    monde.jeter()
    rmSync(chemins.dossier, { recursive: true, force: true })
  }
})

test('#2493 T2 variante : le même train mort pendant `file` — `rouge moteur`, code 4', () => {
  const chemins = copieDuTemoin6()
  try {
    const journal = JSON.parse(readFileSync(chemins.json, 'utf8'))
    delete journal.etapes.pilotage
    delete journal.etapes.fin
    Object.assign(journal.etapes.file, { etat: 'en-vol', fin: undefined, detail: null, seq: 8 })
    journal.seq = 8
    ecrireJsonAtomique(chemins.json, journal)
    const lignes = []
    const code = veillerLeTrain({
      run: TEMOIN_6.run, fileTimeoutMin: 120, journal: chemins.json, ecrire: (l) => lignes.push(l), dormir: () => {}, vivant: () => false,
      lire: () => lireJournal(chemins.json, 'chantier/2497'),
      constater: () => constaterLaMort({ chemins, par: 'veille 1', vivant: () => false, mesurer: () => assert.fail('aucune mesure hors de `fin`') }),
    })
    assert.equal(code, CODE_ARRET_MOTEUR)
    assert.match(lignes.at(-1), /^PUBLICATION: rouge moteur — train 42408 mort pendant file \(constat : veille 1, .+\)$/)
  } finally {
    rmSync(chemins.dossier, { recursive: true, force: true })
  }
})

function observerSortie(enfant, { controle } = {}) {
  let annonceLue = -1
  const changements = new EventEmitter()
  let sortie = '', diagnostic = '', ferme = false, erreur = null
  const veilles = new Set()
  const recevoir = (texte) => {
    sortie += texte
    for (const vu of sortie.matchAll(/^\[veille\] PID (\d+) veille le run /gm)) {
      const pid = Number(vu[1])
      if (vu.index <= annonceLue) continue
      annonceLue = vu.index
      veilles.add(pid)
    }
    changements.emit('changement')
  }
  const recevoirDiagnostic = (texte) => { diagnostic += texte }
  enfant.stdout.setEncoding('utf8')
  enfant.stdout.on('data', recevoir)
  enfant.stderr?.setEncoding('utf8')
  enfant.stderr?.on('data', recevoirDiagnostic)
  let echouer, fermer
  const fini = new Promise((ok, non) => {
    echouer = (cause) => {
      erreur = cause
      changements.emit('changement')
      non(cause)
    }
    fermer = (code) => {
      ferme = true
      enfant.stdout.off('data', recevoir)
      enfant.stderr?.off('data', recevoirDiagnostic)
      enfant.off('error', echouer)
      changements.emit('changement')
      ok(code)
    }
    if (controle) controle.fin.then((fin) => fermer(fin.resultatCible.status), echouer)
    else { enfant.once('close', fermer); enfant.once('error', echouer) }
  })
  fini.catch(() => {})
  const attendre = (motif, signal) => new Promise((ok, non) => {
    const retirer = () => {
      changements.off('changement', verifier)
      signal?.removeEventListener('abort', abandonner)
    }
    const abandonner = () => { retirer(); non(signal.reason) }
    const verifier = () => {
      const vu = motif.exec(sortie)
      if (vu) { retirer(); ok(vu) }
      else if (erreur || ferme) { retirer(); non(erreur ?? new Error('fermeture avant motif : ' + motif + '\n' + sortie + diagnostic)) }
    }
    changements.on('changement', verifier)
    signal?.addEventListener('abort', abandonner, { once: true })
    if (signal?.aborted) abandonner()
    else verifier()
  })
  const detacher = () => {
    erreur ??= new Error('observateur détaché')
    changements.emit('changement')
    changements.removeAllListeners()
    enfant.stdout.off('data', recevoir)
    enfant.stderr?.off('data', recevoirDiagnostic)
    enfant.off('error', echouer)
    enfant.off('close', fermer)
    enfant.stdout.destroy?.()
    enfant.stderr?.destroy?.()
    enfant.stdin?.destroy?.()
    enfant.unref?.()
  }
  return { attendre, fini, veilles, controle, detacher, texte: () => sortie }
}

function nettoyageDeVeille({ observe, trainObserve, controles = [observe?.controle, trainObserve?.controle].filter(Boolean), retirer, retirerObservateurs, arreter = tuerArbre }) {
  let nettoyage
  return () => nettoyage ??= (async () => {
    const erreurs = []; const arrets = new Map()
    try {
      for (const controle of controles) controle.demanderArret()
      const fins = await Promise.all(controles.map(async (controle) => {
        try { return { controle, arret: await arreter(controle) } }
        catch (cause) { erreurs.push(cause); return { controle } }
      }))
      for (const { controle, arret } of fins) {
        arrets.set(controle, arret)
        if (!arret || arret.etat !== 'mort' || arret.erreurs.length) erreurs.push(new Error('arrêt indéterminé PID ' + controle.pid, { cause: arret }))
      }
      await Promise.all([observe, trainObserve].filter((vu) => vu?.controle).map((vu) => vu.fini.catch((cause) => { erreurs.push(cause) })))
      if (!erreurs.length) retirer?.()
    } catch (cause) { erreurs.push(cause) }
    finally {
      for (const detacher of [() => observe?.detacher(), () => trainObserve?.detacher(), () => retirerObservateurs?.()]) {
        try { detacher() } catch (cause) { erreurs.push(cause) }
      }
    }
    if (erreurs.length) throw new AggregateError(erreurs, erreurs.map((e) => e.message).join('; '), { cause: erreurs[0] })
    return arrets
  })()
}

async function harnaisDeVeille(t, signal) {
  const { racine, sha: fusion } = implantationDuCli()
  let train, shell, trainObserve, observe, nettoyage, abandonner
  const controles = []
  const fermer = () => {
    nettoyage ??= nettoyageDeVeille({ controles, observe, trainObserve, retirerObservateurs: () => signal.removeEventListener('abort', abandonner), retirer: () => {
      rmSync(racine, { recursive: true, force: true })
    } })
    return nettoyage()
  }
  t.after(fermer)
  try {
    const instant = 1_700_000_000_000
    const branche = 'chantier/2493-t3-' + process.pid + '-' + Date.now()
    const chemins = cheminsDeJournal(racine, branche)
    const temoin = join(racine, 'train-temoin.mjs')
    writeFileSync(temoin, 'process.stdin.resume()\n')
    const lancementTrain = await lancerProcessusSupervise(process.execPath, [temoin], { cwd: racine, stdio: ['pipe', 'pipe', 'pipe'] })
    train = lancementTrain.controle; controles.push(train)
    await train.pret
    trainObserve = observerSortie(lancementTrain.hote, { controle: train })
    const run = idDeRun({ pid: train.pid, lancement: instant })
    const tete = 'c'.repeat(40)
    mkdirSync(chemins.dossier, { recursive: true })
    ecrireJsonAtomique(chemins.json, {
      branche, base: null, tete, ejections: 0, run, pid: train.pid, fileTimeoutMin: 10, seq: 2, verdict: null,
      etapes: {
        file: { etat: 'vert', detail: { fusion }, tete, run, seq: 1 },
        fin: { etat: 'en-vol', debut: new Date(instant).toISOString(), detail: null, tete, run, seq: 2 },
      },
    })
    writeFileSync(chemins.log, '')
    const wrapper = join(racine, 'scripts/ops/veille-horloge.mjs')
    const entree = executerPublication.name
    const arreterVeille = join(racine, 'arreter-premiere-veille')
    writeFileSync(wrapper, "import { " + entree + " } from './publierTrain.mjs'\nimport { writeSync, existsSync, unlinkSync } from 'node:fs'\nlet dit = false\nprocess.exit(await " + entree + "({ maintenant: () => " + instant + ", dormir: (ms) => { if (existsSync(" + JSON.stringify(arreterVeille) + ")) { unlinkSync(" + JSON.stringify(arreterVeille) + "); process.kill(process.pid, 'SIGKILL') } if (!dit) { dit = true; writeSync(1, '[horloge] dormir PID ' + process.pid + ' ms=' + ms + '\\n') } } }))\n")
    const env = { ...envDeDepotForge(), ...envGitFeint([{ si: ['symbolic-ref', '--quiet', '--short', 'HEAD'], stdout: branche, status: 0 }]), WFRP_PUBLIER_ENFANT: '' }
    shell = await lancerProcessusSupervise(gitDe(racine, { net: true })('var', 'GIT_SHELL_PATH'), ['-c', commandeDeVeille({ script: wrapper, run })], { cwd: racine, env, stdio: ['ignore', 'pipe', 'pipe'] })
    controles.push(shell.controle)
    observe = observerSortie(shell.hote, { controle: shell.controle })
    abandonner = () => { fermer().catch(() => {}) }
    signal.addEventListener('abort', abandonner, { once: true })
    observe.fini.finally(() => signal.removeEventListener('abort', abandonner)).catch(() => {})
    return { train, shell, run, tete, observe, fermer, arreterVeille }
  } catch (cause) {
    await epreuveAvecCloture(() => { throw cause }, fermer)
  }
}

test('observations de veille : le relais conserve les annonces distinctes sans adopter leurs PID', async () => {
  const enfant = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough() })
  const observe = observerSortie(enfant)
  enfant.stdout.write('[veille] PID 42 veille le run x\n')
  enfant.stdout.write('bruit\n[veille] PID 43 veille le run x\n')
  assert.deepEqual([...observe.veilles], [42, 43])
  enfant.emit('close', 0)
  assert.equal(await observe.fini, 0)
})

test('#2491 nettoyage : arrêt indéterminé conserve la fixture, détachement et idempotence', async () => {
  let demandes = 0; let retraits = 0; let detachements = 0
  const controle = { pid: 1, demanderArret() { demandes++ }, fin: Promise.resolve({ arret: { etat: 'indetermine', erreurs: [] } }) }
  const nettoyer = nettoyageDeVeille({ controles: [controle], retirer: () => { retraits++ }, retirerObservateurs: () => { detachements++ } })
  const fin = nettoyer()
  assert.equal(nettoyer(), fin)
  await assert.rejects(fin, /arrêt indéterminé PID 1/)
  assert.equal(retraits, 0); assert.equal(detachements, 1); assert.ok(demandes >= 1)
})

async function epreuveAvecCloture(corps, fermer) {
  let primaire, secondaire, corpsEchoue = false, fermetureEchouee = false
  try { await corps() } catch (erreur) { primaire = erreur; corpsEchoue = true }
  try { await fermer() } catch (erreur) { secondaire = erreur; fermetureEchouee = true }
  if (fermetureEchouee) {
    if (corpsEchoue) throw new AggregateError([primaire, secondaire], `Épreuve : ${primaire?.message ?? String(primaire)} ; clôture : ${secondaire?.message ?? String(secondaire)}`, { cause: primaire })
    throw secondaire
  }
  if (corpsEchoue) throw primaire
}

test('clôture : chaque rejet falsy reste observable et conserve son identité', async () => {
  const valeurs = [undefined, null, false, 0, '', NaN]
  const rejetDe = async (promesse) => {
    let rejetee = false, raison
    try { await promesse } catch (erreur) { rejetee = true; raison = erreur }
    assert.equal(rejetee, true, 'le rejet ne doit pas devenir une résolution')
    return raison
  }
  for (const primaire of valeurs) {
    assert.equal(await rejetDe(epreuveAvecCloture(() => { throw primaire }, () => {})), primaire)
    assert.equal(await rejetDe(epreuveAvecCloture(() => {}, () => { throw primaire })), primaire)
    for (const secondaire of valeurs) {
      const erreur = await rejetDe(epreuveAvecCloture(() => { throw primaire }, () => { throw secondaire }))
      assert.ok(erreur instanceof AggregateError)
      assert.equal(erreur.cause, primaire)
      assert.equal(erreur.errors[0], primaire)
      assert.equal(erreur.errors[1], secondaire)
      assert.equal(erreur.errors.length, 2)
    }
  }
})

test('clôture : mort confirmée retire une seule fois ; erreur primaire conservée avec la fermeture', async () => {
  let retraits = 0
  const nettoyer = nettoyageDeVeille({ controles: [{ pid: 1, demanderArret() {}, fin: Promise.resolve({ arret: { etat: 'mort', erreurs: [] } }) }], retirer: () => { retraits++ } })
  await nettoyer()
  await nettoyer()
  assert.equal(retraits, 1)
  const primaire = new Error('primaire'), secondaire = new Error('secondaire')
  await assert.rejects(epreuveAvecCloture(() => { throw primaire }, () => { throw secondaire }), (erreur) => {
    assert.equal(erreur.cause, primaire)
    assert.deepEqual(erreur.errors, [primaire, secondaire])
    return true
  })
})

test('clôture : toutes les demandes précèdent l’attente, un domaine indéterminé interdit le retrait', async () => {
  const demandes = []; let retraits = 0
  const controles = [1, 2].map((pid) => ({ pid, demanderArret() { demandes.push(pid) },
    fin: Promise.resolve({ arret: { etat: pid === 1 ? 'mort' : 'indetermine', erreurs: [] } }) }))
  const nettoyer = nettoyageDeVeille({ controles, arreter: async (controle) => {
    assert.deepEqual(demandes, [1, 2]); return (await controle.fin).arret
  }, retirer: () => { retraits++ } })
  await assert.rejects(nettoyer(), /arrêt indéterminé PID 2/)
  assert.equal(retraits, 0)
})

async function tuerLaPremiereVeille(harnais, signal) {
  const { observe, run } = harnais
  const premiere = await observe.attendre(/^\[veille\] PID (\d+) veille le run /m, signal)
  assert.ok(premiere, observe.texte())
  const veille = Number(premiere[1])
  await observe.attendre(new RegExp('^\\[horloge\\] dormir PID ' + veille + ' ms=5000$', 'm'), signal)
  writeFileSync(harnais.arreterVeille, 'arrêt')
  assert.ok(await observe.attendre(new RegExp('^\\[veille\\] constat du run ' + run + ' après la sortie de sa veille$', 'm'), signal), observe.texte())
  const seconde = await observe.attendre(new RegExp('^\\[veille\\] PID (?!' + veille + '\\b)(\\d+) veille le run ', 'm'), signal)
  await observe.attendre(new RegExp('^\\[horloge\\] dormir PID ' + seconde[1] + ' ms=5000$', 'm'), signal)
  assert.equal(observe.veilles.size, 2)
}

test('#2493 T3 : la veille COMPOSITE sous le shell POSIX de Git, sa première veille TUÉE, puis le train : le constat rend le verdict, code 0, jamais 127', async (t) => {
  const signal = AbortSignal.any([t.signal, AbortSignal.timeout(60_000)])
  const harnais = await harnaisDeVeille(t, signal)
  const { train, observe, tete } = harnais
  await epreuveAvecCloture(async () => {
    await tuerLaPremiereVeille(harnais, signal)
    train.demanderArret()
    const code = await observe.fini
    const sortie = observe.texte()
    assert.equal(code, 0, sortie)
    assert.match(sortie, new RegExp('^#3 fin — vert — INTERROMPUE : train ' + train.pid + ' mort sans verdict \\(constat : veille \\d+, .+\\) ; principal ', 'm'))
    assert.equal(sortie.trimEnd().split('\n').at(-1), 'PUBLICATION: vert ' + tete)
  }, harnais.fermer)
})

test('#2491 abandon du harnais après le départ de la seconde veille : tous les PID disparaissent', async (t) => {
  const abandon = new AbortController()
  const signal = AbortSignal.any([t.signal, abandon.signal, AbortSignal.timeout(60_000)])
  const harnais = await harnaisDeVeille(t, signal)
  await epreuveAvecCloture(async () => {
    await tuerLaPremiereVeille(harnais, signal)
    const attente = harnais.observe.attendre(/^jamais$/m, signal)
    abandon.abort(new Error('abandon du harnais'))
    await assert.rejects(attente, /abandon du harnais/)
  }, harnais.fermer)
})

test('#2491 sortie événementielle : tampon présent, clôture et erreur antérieures à l’attente', async () => {
  const enfant = () => Object.assign(new EventEmitter(), { stdout: new PassThrough() })
  const clos = enfant()
  const lu = observerSortie(clos)
  clos.stdout.write('déjà reçu\n')
  clos.emit('close', 0)
  assert.equal((await lu.attendre(/^déjà reçu$/m))[0], 'déjà reçu')
  await assert.rejects(lu.attendre(/^absent$/m), /fermeture avant motif/)
  assert.equal(clos.stdout.listenerCount('data'), 0)
  assert.equal(clos.listenerCount('error'), 0)
  const enErreur = enfant()
  const erreur = observerSortie(enErreur)
  enErreur.emit('error', new Error('échec avant écoute'))
  await assert.rejects(erreur.attendre(/^absent$/m), /échec avant écoute/)
  enErreur.emit('close', null)
})

test('#2491 constat : verrou contendu, échéance et date suivent l’horloge injectée', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'constat-horloge-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const chemins = { json: join(dossier, 'journal.json'), log: join(dossier, 'journal.log') }
  const verrou = chemins.json + '.constat.verrou'
  const instant = 1_700_000_000_000
  const run = idDeRun({ pid: 42408, lancement: instant })
  const journal = { run, pid: 42408, seq: 1, verdict: null, etapes: { fin: { etat: 'en-vol', debut: new Date(instant).toISOString(), run, seq: 1 } } }
  ecrireJsonAtomique(chemins.json, journal)
  writeFileSync(chemins.log, '')
  const occuper = () => writeFileSync(verrou, JSON.stringify({ pid: process.pid, date: new Date(instant).toISOString() }))
  occuper()
  let maintenant = instant
  const sommeils = []
  assert.equal(constaterLaMort({
    chemins, par: 'garde horloge', vivant: () => false, maintenant: () => maintenant,
    dormir: (ms) => {
      sommeils.push(ms)
      assert.ok(sommeils.length <= 100, 'échéance du verrou hors horloge')
      maintenant += ms
    },
    mesurer: () => assert.fail('verrou encore tenu'),
  }), null)
  assert.equal(maintenant, instant + 10_000)
  assert.deepEqual(sommeils, Array(100).fill(100))
  maintenant = instant
  const vu = constaterLaMort({
    chemins, par: 'garde horloge', vivant: () => false, maintenant: () => maintenant,
    dormir: (ms) => { maintenant += ms; rmSync(verrou) },
    mesurer: () => {
      assert.equal(JSON.parse(readFileSync(verrou, 'utf8')).date, new Date(maintenant).toISOString())
      return { etat: 'a-jour', mesure: true, sha: 'a'.repeat(40), visee: 'a'.repeat(40) }
    },
  })
  assert.deepEqual(vu, { etat: 'vert', constat: { par: 'garde horloge', a: new Date(instant + 100).toISOString() } })
})

test('#2491 publisher : les deux dépôts et la re-mesure Git consomment le sommeil injecté', async (t) => {
  const { racine, sha } = implantationDuCli()
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  const entree = join(racine, 'scripts/ops/publierTrain.mjs')
  const { executerPublication } = await import(pathToFileURL(entree).href)
  const original = childProcess.spawnSync
  const rejoues = new Set()
  const attentes = []
  let phase = 'main'
  const feinte = mock.method(childProcess, 'spawnSync', (executable, args, options) => {
    if (executable === process.execPath && args[0] === join(racine, 'scripts/ops/synchroniser.mjs'))
      return { status: 1, stdout: 'sans état', stderr: '' }
    const cible = executable === 'git' && (phase === 'main' && args.includes('--show-toplevel') ? 'main' : phase === 'contexte' && args.includes('--verify') && args.includes('HEAD^{commit}') ? 'contexte' : phase === 'mesure' && args.includes('--git-common-dir') ? 're-mesure' : null)
    if (cible && !rejoues.has(cible)) {
      rejoues.add(cible)
      return { status: STATUS_DLL_INIT_FAILED, stdout: '', stderr: '' }
    }
    return original(executable, args, options)
  })
  const argv = process.argv
  syncBuiltinESMExports()
  try {
    process.argv = [process.execPath, entree, '--etapes']
    assert.equal(await executerPublication({ dormir: (ms) => attentes.push(ms) }), 0)
    const ctx = contexteDe({ racine, branche: 'main', options: {}, journaliser: () => {}, fdLog: 'ignore', dormir: (ms) => attentes.push(ms) })
    phase = 'contexte'
    assert.equal(ctx.tete, sha)
    phase = 'mesure'
    const vu = ctx.synchroniserPrincipal({ visee: sha })
    assert.equal(vu.ok, false)
    assert.equal(vu.mesure.etat, 'a-jour')
    assert.deepEqual([...rejoues], ['main', 'contexte', 're-mesure'])
    assert.deepEqual(attentes, Array(3).fill(BACKOFFS_MS[0]))
  } finally {
    process.argv = argv
    feinte.mock.restore()
    syncBuiltinESMExports()
  }
})
