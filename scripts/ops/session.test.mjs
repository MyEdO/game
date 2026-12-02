import test from 'node:test'
import { createServer } from 'node:net'
import { veillerCodex } from './session-codex.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { EventEmitter, once } from 'node:events'
import { Readable } from 'node:stream'
import { spawnSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { syncBuiltinESMExports } from 'node:module'
import { setTimeout as delai } from 'node:timers/promises'
import {
  creerSessions,
  envAgent,
  planAgent,
  validerRapport,
  lireJsonc,
  ligneControleur,
  mesurerProcessus,
  lirePolitique,
  contratCodex,
  consigneAgent,
  lancerAgent,
  lireRapportDe,
  validateurDeSchema,
  piloterAgent,
  controleur,
  annexeDe,
} from './session-runtime.mjs'
import { racineDuCwd } from './cachePromptDonnee.mjs'
import { rejouer, refusSession } from './session-rejeu.mjs'
import {
  lancerSession,
  optionsSession,
  profilTerminal,
  executableNatif,
  verifierContratAgent,
  commandeSession,
  argsTerminal,
  outilsSession,
  attendreSuivi,
} from './session.mjs'
import { lancerDetache } from '../guards/lib/lancerDetache.mjs'
import { BORNE_D_APPEL_MS } from '../hooks/appel-borne-guard.mjs'
import { BORNE_DE_SONDE_S } from './sonde.mjs'
import { preflightSessionStart } from './session-start.mjs'
import { dossierSessions } from './session-carte.mjs'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { mesurerProcessusWorktrees } from '../guards/lib/processusWorktrees.mjs'
import { finDeTour } from '../hooks/fin-de-tour.mjs'
import { ajouterTransition, lireTransitions } from './session-transitions.mjs'
import { aplatirHooks } from '../agents/compat-core.mjs'
import { estPidVivantDepuis } from '../guards/lib/pid.mjs'
import { IDENTITE_MESUREE } from '../test/identiteMesuree.mjs'
import { prefixeDeRefus } from '../guards/lib/categorieDeRefus.mjs'
import { choisirCodex } from './session-version.mjs'
import { projeter, surfaceDe } from '../hooks/repartition.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'

const racineScripts = fileURLToPath(new URL('../../', import.meta.url))
const CODEX_GLOBAL = { choisir: (globale) => ({ executable: globale(), version: null }), miseAJour: () => {} }
const hooksBanc = { claude: await preflightSessionStart(racineScripts, 'claude'), codex: await preflightSessionStart(racineScripts, 'codex') }
const identite = (pid) => ({ pid, creation: `date-${pid}` })
/** Une horloge factice que chaque `dormir(ms)` avance de `ms` : les bornes de rejeu (#3150) passent sans attente réelle. */
const horlogeFactice = () => { let instant = 0; return { horloge: () => instant, dormir: async (ms) => { instant += ms } } }

test('veille IPC réelle : borne identifiée et raccord sans transition perdue', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex' }), id = r.carte.sessionId
  const adresse = process.platform === 'win32' ? `\\\\.\\pipe\\wfrp-codex-${id}` : join(b.dossier, `${id}.codex.sock`)
  const sockets = new Set(), fin = { sessionId: id, type: 'fin', etat: 'inactif', seq: 1, curseur: 1 }
  let connexions = 0
  const serveur = createServer((socket) => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); if (++connexions === 2) socket.end(JSON.stringify(fin) + '\n') })
  await new Promise((ok, non) => { serveur.once('error', non); serveur.listen(adresse, ok) })
  t.after(async () => { for (const socket of sockets) socket.destroy(); await new Promise((ok) => serveur.close(ok)) })
  await assert.rejects(veillerCodex({ dossier: b.dossier, sessionId: id, timeoutMs: 50 }), (e) => e.code === 'BORNE_IPC_CODEX')
  assert.deepEqual(await attendreSuivi({ attendre: (_c, o) => veillerCodex({ dossier: b.dossier, sessionId: id, ...o }), etat: () => ({ etat: 'vivante' }) }, id, { timeoutMs: 200, depuis: 0 }, { parentVivant: () => true }), fin)
})

test('veille suivie : bornes et aucune réarment avec curseur ; pannes et parent terminent', async () => {
  const appels = [], fin = { type: 'fin', etat: 'inactif', curseur: 9 }
  const reponses = [Object.assign(new Error('borne'), { code: 'BORNE_IPC_CODEX' }), { type: 'aucune', etat: 'indeterminee', curseur: 8 }, fin]
  const sessions = { etat: () => ({ etat: 'vivante' }), attendre: async (_c, o) => { appels.push(o); const r = reponses.shift(); if (r instanceof Error) throw r; return r } }
  assert.equal(await attendreSuivi(sessions, 'cible', { timeoutMs: 10, depuis: 7 }, { parentVivant: () => true, horloge: () => 0 }), fin)
  assert.deepEqual(appels.map((o) => o.depuis), [7, 7, 8])
  for (const code of ['EOF', 'EACCES', 'EPROTO', undefined]) {
    const panne = Object.assign(new Error('Borne IPC Codex atteinte'), { code })
    await assert.rejects(attendreSuivi({ attendre: async () => { throw panne } }, 'cible', { timeoutMs: 10 }, { parentVivant: () => true }), (e) => e === panne)
  }
  const transitoire = () => new Error(`${prefixeDeRefus('transitoire')} [verrou] sessions : tenu`)
  let essais = 0, instant = 0
  const pause = async () => { instant += 4 }, reprise = [transitoire(), transitoire(), fin]
  assert.equal(await attendreSuivi({ attendre: async () => { essais++; const r = reprise.shift(); if (r instanceof Error) throw r; return r } }, 'cible', { timeoutMs: 10 }, { parentVivant: () => true, horloge: () => instant, dormir: pause }), fin)
  assert.ok(essais > 1 && reprise.length === 0, 'les refus transitoires sont retentés jusqu’à la transition')
  for (const refus of [new Error(`${prefixeDeRefus('panne')} CARTE INVALIDE`), new Error(`${prefixeDeRefus('métier')} NON INSCRIT`)]) {
    essais = 0
    await assert.rejects(attendreSuivi({ attendre: async () => { essais++; throw refus } }, 'cible', { timeoutMs: 10 }, { parentVivant: () => true, dormir: async () => assert.fail('aucune pause') }), (e) => e === refus)
    assert.equal(essais, 1)
  }
  for (const [nom, panneDe] of [['attendre', (s) => { s.attendre = async () => { throw (s.dernier = transitoire()) } }], ['etat', (s) => { s.etat = () => { throw (s.dernier = transitoire()) } }]]) {
    const sessions = { essais: 0, attendre: async () => ({ type: 'aucune', etat: 'indeterminee' }), etat: () => ({ etat: 'vivante' }) }
    panneDe(sessions)
    const attendre = sessions.attendre
    sessions.attendre = async (...args) => { sessions.essais++; return attendre(...args) }
    instant = 0
    await assert.rejects(attendreSuivi(sessions, 'cible', { timeoutMs: 10 }, { parentVivant: () => true, horloge: () => instant, dormir: pause }), (e) => e === sessions.dernier, nom)
    assert.ok(sessions.essais > 1 && instant > 10, `${nom} : relevé après plus d’un essai, une fois la borne passée`)
  }
  let tours = 0
  assert.deepEqual(await attendreSuivi({ attendre: async () => { throw transitoire() } }, 'cible', { timeoutMs: 1_000_000 }, { parentVivant: () => ++tours < 3, horloge: () => instant, dormir: pause }), { etat: 'indeterminee', raison: 'PARENT DISPARU' })
  assert.equal((await attendreSuivi({}, 'cible', { timeoutMs: 10 }, { parentVivant: () => false })).raison, 'PARENT DISPARU')
  assert.equal(optionsSession(['attendre', 'cible', '--suivre']).suivre, true)
})

/** Un AUTRE processus prend `registre.lock` de `dossier` et le rend après `ms` ; résolu une fois le verrou pris (#3138). */
async function tenirRegistre(t, dossier, ms) {
  const verrou = new URL('../test/verrou.mjs', import.meta.url).href
  const code = `import { prendreVerrou } from ${JSON.stringify(verrou)}; const p = prendreVerrou({ chemin: ${JSON.stringify(join(dossier, 'registre.lock'))}, libelle: 'banc', commande: 'banc', cwd: ${JSON.stringify(dossier)} }); process.stdout.write(p.etat + '\\n'); setTimeout(() => { p.liberer(); process.exit(0) }, ${ms})`
  const enfant = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] })
  const fin = new Promise((ok) => enfant.once('exit', ok))
  t.after(async () => { enfant.kill(); await fin })
  const etat = await new Promise((ok, non) => { enfant.once('error', non); enfant.stdout.once('data', (d) => ok(String(d).trim())) })
  assert.equal(etat, 'pris')
}

test('#3138 : une veille --suivre survit au verrou du registre tenu plus de 5 s par un autre processus', { timeout: 60_000 }, async (t) => {
  const b = banc(t), r = b.reserver(), id = r.carte.sessionId
  b.avance(61_000)
  await tenirRegistre(t, b.dossier, 6_000)
  const debut = Date.now()
  const refus = []
  const sessions = new Proxy(b.sessions, { get: (cible, cle) => cle !== 'attendre' ? cible[cle] : async (...args) => { try { return await cible.attendre(...args) } catch (e) { refus.push(e.message); throw e } } })
  const resultat = await attendreSuivi(sessions, id, { timeoutMs: 30_000, depuis: 0 }, { parentVivant: () => true })
  assert.equal(resultat.etat, 'echec-reservation')
  assert.equal(resultat.carte.raison, 'RÉSERVATION EXPIRÉE')
  assert.ok(refus.length >= 1 && refus.every((m) => m.startsWith(prefixeDeRefus('transitoire'))), JSON.stringify(refus))
  assert.ok(Date.now() - debut >= 5_000, `verrou tenu ${Date.now() - debut} ms`)
})

test('#3138 : sans transition due, lister ne prend pas le verrou du registre', { timeout: 30_000 }, async (t) => {
  const b = banc(t), r = b.reserver()
  await tenirRegistre(t, b.dossier, 20_000)
  const debut = Date.now(), liste = b.sessions.lister()
  assert.ok(Date.now() - debut < 2_000, `lister a attendu ${Date.now() - debut} ms`)
  assert.equal(liste.cartes.find((c) => c.sessionId === r.carte.sessionId).etat, 'reservee')
})

test('#3138 : archiver déplace les cartes invalides mortes et leurs annexes, conserve celles dont une identité vit', async (t) => {
  const b = banc(t), r = b.reserver(), valide = readFileSync(join(b.dossier, `${r.carte.sessionId}.json`), 'utf8')
  writeFileSync(join(b.dossier, 'morte.json'), JSON.stringify({ producteur: 'ops:session', sessionId: 'morte', etat: 'vivante', controleur: identite(77), jobHost: { pid: 10, creation: 'recyclee' } }))
  for (const annexe of ['morte.stderr', 'morte.jobhost.log']) writeFileSync(join(b.dossier, annexe), 'x')
  writeFileSync(join(b.dossier, 'tenue.json'), JSON.stringify({ producteur: 'ops:session', sessionId: 'tenue', etat: 'vivante', jobHost: identite(30) }))
  writeFileSync(join(b.dossier, 'casse.json'), 'pas du json')
  writeFileSync(join(b.dossier, 'abc.json'), JSON.stringify({ producteur: 'ops:session', sessionId: 'abc' }))
  const voisins = { 'abc.x.json': JSON.stringify({ producteur: 'presence', sessionId: 'abc.x' }), 'abc.x.rapport': 'r', 'morte.inconnu': 'hors registre' }
  for (const [nom, contenu] of Object.entries(voisins)) writeFileSync(join(b.dossier, nom), contenu)
  let sortie = ''
  assert.equal(await commandeSession(['archiver'], { cwd: b.dossier, stdout: { write: (texte) => { sortie += texte } }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions }), 0)
  const rendu = JSON.parse(sortie)
  assert.deepEqual(rendu.archivees.sort(), ['abc.json', 'casse.json', 'morte.jobhost.log', 'morte.json', 'morte.stderr'])
  for (const [nom, contenu] of Object.entries(voisins)) assert.equal(readFileSync(join(b.dossier, nom), 'utf8'), contenu, `${nom} n’appartient pas à une carte archivée`)
  assert.deepEqual(rendu.conservees.map((c) => c.fichier), ['tenue.json'])
  assert.ok(rendu.conservees[0].raison.startsWith(`${prefixeDeRefus('panne')} CARTE INVALIDE : tenue.json`))
  for (const fichier of rendu.archivees) { assert.ok(existsSync(join(b.dossier, 'archive', fichier))); assert.ok(!existsSync(join(b.dossier, fichier))) }
  const liste = b.sessions.lister()
  assert.deepEqual(liste.anomalies.map((a) => a.fichier), ['tenue.json'])
  assert.equal(readFileSync(join(b.dossier, `${r.carte.sessionId}.json`), 'utf8'), valide)
  assert.throws(() => optionsSession(['archiver', 'cible']), /OPTION REFUSÉE/)
})

test('#3138 : archiver conserve une carte dont la lecture est refusée EBUSY sous verrou, refus transitoire', async (t) => {
  const b = banc(t), r = b.reserver(), fichier = `${r.carte.sessionId}.json`, carte = join(b.dossier, fichier)
  const saine = readFileSync(carte, 'utf8'), lireVrai = fs.readFileSync
  t.mock.method(fs, 'readFileSync', (chemin, ...reste) => {
    if (chemin === carte) throw Object.assign(new Error(`EBUSY: resource busy or locked, open '${carte}'`), { code: 'EBUSY' })
    return lireVrai(chemin, ...reste)
  })
  const rendu = b.sessions.archiver()
  t.mock.restoreAll()
  assert.deepEqual(rendu.archivees, [])
  assert.deepEqual(rendu.conservees.map((c) => c.fichier), [fichier])
  assert.ok(rendu.conservees[0].raison.startsWith(`${prefixeDeRefus('transitoire')} CARTE TENUE : ${fichier}`), rendu.conservees[0].raison)
  assert.equal(readFileSync(carte, 'utf8'), saine)
  assert.equal(existsSync(join(b.dossier, 'archive', fichier)), false)
})

/** Une carte invalide morte `morte.json` et ses annexes `morte.stderr`, `morte.jobhost.log` dans le registre de `b`. */
function carteMorte(b) {
  writeFileSync(join(b.dossier, 'morte.json'), JSON.stringify({ producteur: 'ops:session', sessionId: 'morte', etat: 'vivante', controleur: identite(77) }))
  for (const annexe of ['morte.stderr', 'morte.jobhost.log']) writeFileSync(join(b.dossier, annexe), annexe)
  return ['morte.jobhost.log', 'morte.json', 'morte.stderr']
}

/** `fs.renameSync` remplacé par `faux` pour tout importeur de `node:fs`, restauré à la fin de `t`. */
function renommageSimule(t, faux) {
  const vrai = fs.renameSync
  t.mock.method(fs, 'renameSync', (source, cible) => faux(source, cible, vrai))
  syncBuiltinESMExports()
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports() })
}

test('#3138 : archiver rejoue le déplacement d’une carte refusé EBUSY une fois, et l’archive entière', async (t) => {
  const b = banc(t), noms = carteMorte(b)
  let refus = 0
  renommageSimule(t, (source, cible, vrai) => {
    if (source === join(b.dossier, 'morte.json') && !refus++) throw Object.assign(new Error('EBUSY: resource busy or locked, rename'), { code: 'EBUSY' })
    return vrai(source, cible)
  })
  const rendu = b.sessions.archiver()
  assert.equal(refus, 2)
  assert.deepEqual(rendu.archivees.sort(), noms)
  assert.deepEqual(rendu.conservees, [])
  for (const nom of noms) { assert.ok(existsSync(join(b.dossier, 'archive', nom)), nom); assert.ok(!existsSync(join(b.dossier, nom)), nom) }
})

test('#3138 : un déplacement d’annexe refusé laisse la carte au registre, jamais une annexe orpheline, et l’archivage suivant solde', async (t) => {
  const b = banc(t), noms = carteMorte(b)
  let panne = true
  renommageSimule(t, (source, cible, vrai) => {
    if (panne && source === join(b.dossier, 'morte.stderr')) throw Object.assign(new Error('EIO: i/o error, rename'), { code: 'EIO' })
    return vrai(source, cible)
  })
  const rendu = b.sessions.archiver()
  assert.ok(existsSync(join(b.dossier, 'morte.json')), 'la carte reste au registre tant qu’une annexe y reste')
  assert.ok(existsSync(join(b.dossier, 'morte.stderr')))
  assert.ok(!rendu.archivees.includes('morte.json'), rendu.archivees.join(', '))
  assert.deepEqual(rendu.conservees.map((c) => c.fichier), ['morte.json'])
  assert.ok(rendu.conservees[0].raison.startsWith(`${prefixeDeRefus('panne')} ARCHIVAGE INTERROMPU : morte.json`), rendu.conservees[0].raison)
  panne = false
  const suite = b.sessions.archiver()
  assert.deepEqual([...rendu.archivees, ...suite.archivees].sort(), noms)
  for (const nom of noms) { assert.ok(existsSync(join(b.dossier, 'archive', nom)), nom); assert.ok(!existsSync(join(b.dossier, nom)), nom) }
})

test('#3138 : archiver refuse d’écraser une entrée déjà sous archive/ et conserve la carte entière', async (t) => {
  const b = banc(t), noms = carteMorte(b)
  mkdirSync(join(b.dossier, 'archive'))
  writeFileSync(join(b.dossier, 'archive', 'morte.stderr'), 'ancienne')
  const rendu = b.sessions.archiver()
  assert.deepEqual(rendu.archivees, [])
  assert.deepEqual(rendu.conservees.map((c) => c.fichier), ['morte.json'])
  assert.ok(rendu.conservees[0].raison.startsWith(`${prefixeDeRefus('métier')} ARCHIVE OCCUPÉE : archive/morte.stderr`), rendu.conservees[0].raison)
  assert.equal(readFileSync(join(b.dossier, 'archive', 'morte.stderr'), 'utf8'), 'ancienne')
  for (const nom of noms) assert.ok(existsSync(join(b.dossier, nom)), nom)
})

test('suivi : parent et instant capturés une fois malgré le réarmement', async () => {
  let lecturesParent = 0, lecturesHorloge = 0, attentes = 0
  const mesures = [], fin = { type: 'fin', etat: 'inactif', curseur: 2 }
  const sessions = {
    attendre: async () => ++attentes === 1 ? { type: 'aucune', etat: 'indeterminee' } : fin,
    etat: () => ({ etat: 'vivante' }),
  }
  assert.equal(await attendreSuivi(sessions, 'cible', { timeoutMs: 10 }, {
    lireParent: () => ++lecturesParent === 1 ? process.pid : 0,
    horloge: () => lecturesHorloge++ === 0 ? 100 : 50,
    identite: { lireCreation: (pid) => { mesures.push(pid); return 99 }, toleranceMs: 0 },
  }), fin)
  assert.equal(lecturesParent, 1)
  assert.ok(lecturesHorloge > 1, 'l’échéance relit l’horloge ; l’instant du parent reste sa première lecture')
  assert.deepEqual(mesures, [process.pid, process.pid])
})

test('suivi : parent disparu ou PID réutilisé termine avant toute attente', async () => {
  for (const pid of [0, process.pid]) {
    let mesures = 0
    const resultat = await attendreSuivi({ attendre: async () => ({ type: 'fin', etat: 'inactif' }) }, 'cible', { timeoutMs: 10 }, {
      lireParent: () => pid,
      horloge: () => 100,
      identite: { lireCreation: () => { mesures++; return 101 }, toleranceMs: 0 },
    })
    assert.deepEqual(resultat, { etat: 'indeterminee', raison: 'PARENT DISPARU' })
    assert.equal(mesures, pid === 0 ? 0 : 1)
  }
})

test('suivi : parentVivant injecté évite toute mesure native', async () => {
  const interdit = () => { throw new Error('mesure native indue') }
  const fin = { type: 'fin', etat: 'inactif' }
  assert.equal(await attendreSuivi({ attendre: async () => fin }, 'cible', { timeoutMs: 10 }, {
    parentVivant: () => true,
    lireParent: interdit,
    horloge: () => 0,
    identite: { lireCreation: interdit, toleranceMs: 0 },
  }), fin)
})

test('signal natif compilé : seul CTRL_CLOSE écrit le témoin', { skip: process.platform !== 'win32' }, (t) => {
  const b = banc(t), script = join(b.dossier, 'signal.ps1'), temoin = join(b.dossier, 'signal.json')
  const source = readFileSync(new URL('./session-process.ps1', import.meta.url), 'utf8').match(/Add-Type -TypeDefinition @'\r?\n([\s\S]*?)\r?\n'@/)[1]
  const ps = (s) => `'${s.replaceAll("'", "''")}'`
  writeFileSync(script, `Add-Type -TypeDefinition @'\n${source}\n'@\n$f=[Reflection.BindingFlags]'NonPublic,Static'\n[SessionTerminal].GetField('path',$f).SetValue($null,${ps(temoin)})\n[SessionTerminal].GetField('contenu',$f).SetValue($null,'preuve')\nforeach($s in @(0,1,5,6)){ [void][SessionTerminal].GetMethod('OnSignal',$f).Invoke($null,@([uint32]$s)); if(Test-Path -LiteralPath ${ps(temoin)}){throw "Signal $s a écrit"} }\n[void][SessionTerminal].GetMethod('OnSignal',$f).Invoke($null,@([uint32]2))\nif(!(Test-Path -LiteralPath ${ps(temoin)})){throw 'CTRL_CLOSE sans témoin'}\n`)
  const vu = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-File', script], { encoding: 'utf8', windowsHide: true, timeout: 20_000 })
  assert.equal(vu.status, 0, vu.stderr)
  assert.equal(readFileSync(temoin, 'utf8'), 'preuve')
})

test('diagnostic terminal : course sortie, première cause et purge après absence complète', (t) => {
  for (const chemin of ['sortie', 'sortie-avant-temoin', 'nettoyage', 'controle', 'controle-avant-temoin']) {
    for (const premiere of [undefined, 'première cause', 'AGENT SORTI EN 1']) {
      const b = banc(t), r = b.reserver(); b.revendiquer(r)
      const id = r.carte.sessionId, signal = join(b.dossier, `${id}.terminal-close`), log = join(b.dossier, `${id}.jobhost.log`)
      if (premiere) b.sessions.muter(id, (c) => { c.raison = premiere })
      if (chemin === 'nettoyage') b.sessions.sortie(id, { codeAgent: 0 })
      if (chemin === 'sortie-avant-temoin') b.sessions.sortie(id, { codeAgent: 1, raison: 'AGENT SORTI EN 1', raisonOrigine: 'generique' })
      if (chemin === 'controle-avant-temoin') { b.vivants.clear(); b.sessions.lister() }
      writeFileSync(signal, JSON.stringify({ sessionId: id, jobHost: identite(30) }))
      writeFileSync(log, '[session JobHost] création impossible')
      if (chemin === 'sortie') b.sessions.sortie(id, { codeAgent: 1, raison: 'AGENT SORTI EN 1' })
      assert.equal(existsSync(signal), true)
      b.vivants.clear()
      const c = b.sessions.lister().cartes[0]
      assert.equal(c.raison, premiere ?? 'terminal fermé')
      assert.equal(c.issueSortie, 'echec')
      assert.equal(c.diagnosticJobHost, '[session JobHost] création impossible')
      assert.equal(existsSync(signal), false); assert.equal(existsSync(log), false)
      assert.ok(c.observations.includes('[session JobHost] création impossible'))
      if (chemin.startsWith('sortie') && premiere !== 'AGENT SORTI EN 1') assert.equal(c.observations.filter((o) => o === 'AGENT SORTI EN 1').length, 1)
      if (!premiere) assert.equal(c.observations.includes('terminal fermé'), false)
      assert.equal(b.sessions.lister().cartes[0].raison, c.raison)
    }
  }
})

test('diagnostic terminal : origine portée par la supervision réelle et cause native préservée', async (t) => {
  for (const cause of ['', 'AGENT SORTI EN 1']) {
    const b = banc(t), r = b.reserver(); b.revendiquer(r)
    const id = r.carte.sessionId
    const fin = await b.sessions.superviser(id, {
      lancer: () => spawn(process.execPath, ['-e', 'process.exit(1)'], { windowsHide: true, stdio: 'ignore' }),
      causeSortie: async () => cause,
      lireRapport: () => assert.fail('rapport lu'),
    })
    assert.equal(fin.raisonOrigine, cause ? 'diagnostic' : 'generique')
    writeFileSync(join(b.dossier, `${id}.terminal-close`), JSON.stringify({ sessionId: id, jobHost: identite(30) }))
    b.vivants.clear()
    assert.equal(b.sessions.lister().cartes[0].raison, cause ? fin.raison : 'terminal fermé')
  }
})

test('diagnostic terminal : témoin écrit pendant la mesure finale des processus', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  const id = r.carte.sessionId, signal = join(b.dossier, `${id}.terminal-close`)
  b.sessions.sortie(id, { codeAgent: 1, raison: 'AGENT SORTI EN 1', raisonOrigine: 'generique' })
  let mesures = 0
  const sessions = creerSessions({ dossier: b.dossier, inventaire: () => {
    mesures++
    writeFileSync(signal, JSON.stringify({ sessionId: id, jobHost: identite(30) }))
    return []
  } })
  const carte = sessions.lister().cartes[0]
  assert.equal(mesures, 1)
  assert.equal(carte.etat, 'fermee'); assert.equal(carte.raison, 'terminal fermé')
  assert.equal(existsSync(signal), false)
  assert.equal(JSON.parse(readFileSync(join(b.dossier, `${id}.json`), 'utf8')).raison, 'terminal fermé')
})

test('Codex : cible canonique, envoi authentifié, veille native sans sondage et état sans secret', async (t) => {
  const appels = []
  const b = banc(t, { envoyer: async (p) => { appels.push(p); return { ok: true } }, veiller: async (p) => { appels.push(p); return { seq: 4, etat: 'inactif', type: 'fin' } }, auSommeil: () => assert.fail('veille par sondage') })
  const r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
  await assert.rejects(b.sessions.envoyer('banc', 'faux', { message: 'corriger' }), /\[permission · non retentable\]/)
  assert.equal(appels.length, 0)
  assert.deepEqual(await b.sessions.envoyer('2461', r.jeton, { message: 'corriger', requestId: r.carte.sessionId, timeoutMs: 123 }), { ok: true, requestId: r.carte.sessionId })
  assert.equal(appels[0].sessionId, r.carte.sessionId); assert.equal(appels[0].message, 'corriger'); assert.equal(appels[0].jeton, r.jeton)
  assert.equal((await b.sessions.attendre('banc', { depuis: 3, timeoutMs: 456 })).type, 'fin')
  assert.deepEqual(appels[1], { dossier: b.dossier, sessionId: r.carte.sessionId, depuis: 3, timeoutMs: 456 })
  const etat = b.sessions.etat(r.carte.sessionId)
  for (const cle of ['empreinteJeton', 'empreinteNonce', 'empreinteNonceHook']) assert.equal(cle in etat, false)
  assert.throws(() => b.sessions.etat('thread-libre'), /\[métier · non retentable\].*NON INSCRIT/)
  rmSync(join(b.dossier, `${r.carte.sessionId}.sessionstart`))
  assert.throws(() => b.sessions.projectionCodex(r.carte.sessionId, { rapport: { sessionId: r.carte.sessionId, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' } }), /REÇU SESSIONSTART ABSENT/)
})

test('envoyer : une session Claude vivante est refusée pour son agent, pas pour son état (#3138)', async (t) => {
  const appels = []
  const b = banc(t, { envoyer: async (p) => { appels.push(p); return { ok: true } } })
  const r = b.reserver(); b.revendiquer(r)
  assert.equal(b.sessions.lister().cartes[0].etat, 'vivante')
  await assert.rejects(b.sessions.envoyer(r.carte.sessionId, r.jeton, { message: 'corriger' }), (e) => e.message.startsWith(prefixeDeRefus('validation')) && /NON CODEX/.test(e.message) && /claude/.test(e.message))
  assert.equal(appels.length, 0)
})

test('envoyer : une session Codex non vivante est refusée pour son état (#3138)', async (t) => {
  const appels = []
  const b = banc(t, { envoyer: async (p) => { appels.push(p); return { ok: true } } })
  const r = b.reserver({ agent: 'codex' })
  assert.notEqual(b.sessions.lister().cartes[0].etat, 'vivante')
  await assert.rejects(b.sessions.envoyer(r.carte.sessionId, r.jeton, { message: 'corriger' }), (e) => e.message.startsWith(prefixeDeRefus('métier')) && /NON VIVANTE/.test(e.message))
  assert.equal(appels.length, 0)
})

test('CLI : envoi sans requestId génère une identité réutilisable à la couture canonique', async (t) => {
  const appels = []
  const b = banc(t, { envoyer: async (p) => {
    assert.match(p.requestId ?? '', /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    appels.push(p)
    return { ok: true }
  } })
  const r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
  const appeler = async (options) => {
    let texte = ''
    const code = await commandeSession(['envoyer', 'banc', '--message', 'ajuste', '--json', ...options], { stdout: { write: (m) => { texte += m } }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions, env: {}, stdin: (async function* () { yield JSON.stringify({ jeton: r.jeton }) })() })
    assert.equal(code, 0)
    return JSON.parse(texte)
  }
  const premier = await appeler([])
  assert.equal(premier.requestId, appels[0].requestId)
  const rejoue = await appeler(['--request-id', premier.requestId])
  assert.equal(rejoue.requestId, premier.requestId)
  assert.equal(appels[1].requestId, appels[0].requestId)
})

test('CLI : envoi reçoit la capacité stdin ; outils expose le contrat et refuse options étrangères', async () => {
  const id = 'd4afafad-8b29-4df4-9847-8f8f15e58a5c', appels = []
  const sessions = { envoyer: async (...p) => { appels.push(p); return { ok: true } }, etat: (cible) => ({ sessionId: cible }) }
  const dependances = { stdout: { write() {} }, contexte: () => ({ gitCommun: racineScripts }), sessionsDe: () => sessions, stdin: (async function* () { yield '{"jeton":"capacité"}' })(), env: {} }
  assert.equal(await commandeSession(['envoyer', id, '--message', 'ajuste', '--request-id', id, '--timeout-ms', '12'], dependances), 0)
  assert.deepEqual(appels[0], [id, 'capacité', { message: 'ajuste', requestId: id, timeoutMs: 12 }])
  const outils = outilsSession()
  assert.deepEqual(outils.outils.map((o) => o.name), ['codex_envoyer', 'codex_attendre', 'codex_etat'])
  assert.ok(outils.outils.every((o) => o.description.length > 100 && o.inputSchema.additionalProperties === false))
  assert.match(outils.refusTechnique, /^\[panne · non retentable\]/)
  assert.deepEqual(refusSession(new Error('[permission · non retentable] Jeton incorrect')), { prefixe: '[permission · non retentable]', categorie: 'permission', retentable: false, raison: 'Jeton incorrect' })
  assert.equal(refusSession(new Error('I/O inconnu')).categorie, 'panne')
  assert.deepEqual(outils.prefixesDeRefus.length, 5)
  assert.equal(outils.outils.find((o) => o.name === 'codex_attendre').inputSchema.properties.timeoutMs.maximum, 240_000)
  assert.equal(await commandeSession(['outils', '--json'], { stdout: { write() {} }, contexte: () => assert.fail('registre requis') }), 0)
  let reponse = ''
  assert.equal(await commandeSession(['attendre', id, '--json'], { ...dependances, stdout: { write: (m) => { reponse += m } }, sessionsDe: () => ({ attendre: async () => ({ etat: 'indeterminee' }) }) }), 3)
  assert.equal(JSON.parse(reponse).refus.categorie, 'transitoire')
  for (const argv of [['etat', id, '--message', 'x'], ['envoyer', id, '--message', ' '], ['attendre', id, '--depuis', '-1'], ['envoyer', id, '--message', 'x', '--request-id', 'thread-libre']]) assert.throws(() => optionsSession(argv), /\[validation · non retentable\]/)
})

test('lanceur Codex : version complète choisie, mise à jour planifiée sans attente avant contrat, aucune sur un exécutable explicite', async (t) => {
  const b = banc(t), consigne = join(b.dossier, '2528.md'); writeFileSync(consigne, 'faire')
  const appels = [], versionnee = join(b.dossier, 'versions', '0.167.0', 'codex.exe')
  const contexte = () => ({ worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) })
  const lancement = lancerSession({ ticket: 2528, agent: 'codex', consigne }, {
    contexte, natif: () => b.fichiers.codex,
    choisir: (globale) => { appels.push(`choisir ${globale()}`); return { executable: versionnee, version: '0.167.0' } },
    miseAJour: (meilleure) => { appels.push(`miseAJour ${meilleure}`); return new Promise(() => {}) },
    contrat: (_, exe) => { appels.push(`contrat ${exe}`); throw new Error('contrat atteint') },
  })
  await assert.rejects(Promise.race([lancement, delai(2000, undefined, { ref: false }).then(() => { throw new Error('lancement suspendu à la mise à jour') })]), /contrat atteint/)
  assert.deepEqual(appels, [`choisir ${b.fichiers.codex}`, 'miseAJour 0.167.0', `contrat ${versionnee}`])
  await assert.rejects(lancerSession({ ticket: 2528, agent: 'codex', consigne, executable: b.fichiers.codex }, { contexte, natif: (_, explicite) => explicite, choisir: () => assert.fail('choix d’un exécutable explicite'), miseAJour: () => assert.fail('mise à jour d’un exécutable explicite'), contrat: (_, exe) => { appels.push(`contrat ${exe}`); throw new Error('contrat atteint') } }), /contrat atteint/)
  assert.equal(appels.at(-1), `contrat ${b.fichiers.codex}`)
  const amorces = []
  await assert.rejects(lancerSession({ ticket: 2528, agent: 'codex', consigne }, { contexte, natif: () => { throw new Error('AGENT NATIF ABSENT : codex.exe') }, choisir: (globale, executerChoix) => choisirCodex({ globale, executer: executerChoix, dossier: join(b.dossier, 'aucune') }), miseAJour: (meilleure) => amorces.push(meilleure), contrat: () => assert.fail('contrat sans version Codex'), sessionsDe: () => assert.fail('réservation sans version Codex') }), /AGENT NATIF ABSENT : codex.exe ; aucune version Codex en cache : mise à jour planifiée en tâche détachée/)
  assert.deepEqual(amorces, [null])
})

test('environnement agent : contrôle parent sans casse, projection Codex et configuration préservée', () => {
  const configuration = { CODEX_HOME: 'configuration-utilisateur', GH_TOKEN: 'jeton-banc', WFRP_SESSION_START: 'contexte-enfant' }
  const controles = ['WFRP_SESSION_JETON', 'WFRP_SESSION_REVENDICATION', 'CLAUDE_CODE_CHILD_SESSION', 'CLAUDE_PROJECT_DIR']
  const env = Object.freeze({ ...configuration, ...tableTotale(controles.flatMap((cle) => [cle, cle.toLowerCase(), cle[0] + cle.slice(1).toLowerCase()]), () => 'parent') })
  const avant = { ...env }, propre = envAgent(env)
  assert.equal(surfaceDe(propre), 'codex')
  assert.deepEqual(propre, configuration)
  assert.deepEqual(env, avant)
  assert.deepEqual(projeter({ decision: { decision: 'deny', reason: 'refus du banc' }, contexte: null }, 'PreToolUse', surfaceDe(propre)), {
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'refus du banc' },
  })
})

test('préflights Codex : chaque exécuteur reçoit le même environnement nettoyé et garde les réglages utilisateur', async (t) => {
  const b = banc(t), consigne = join(b.dossier, '2528.md'); writeFileSync(consigne, 'faire')
  const env = { WFRP_SESSION_JETON: 'parent', WFRP_SESSION_REVENDICATION: 'nonce', CLAUDE_CODE_CHILD_SESSION: '1', WFRP_SESSION_START: 'reçu-parent', GH_TOKEN: 'github-conservé', CODEX_HOME: 'config-utilisateur' }
  const propre = { GH_TOKEN: 'github-conservé', CODEX_HOME: 'config-utilisateur' }, appels = []
  env.CLAUDE_PROJECT_DIR = 'projet-parent'
  const executer = (exe, args, options) => {
    assert.equal(options.env.CLAUDE_PROJECT_DIR, undefined)
    assert.equal(exe, b.fichiers.codex)
    assert.deepEqual(options.env, propre)
    appels.push(args.join(' '))
    return { status: 0, stdout: args[0] === '--version' ? 'codex-cli 0.166.0' : args[0] === '--help' ? 'app-server --dangerously-bypass-hook-trust --config' : '--listen' }
  }
  await assert.rejects(lancerSession({ ticket: 2528, agent: 'codex', consigne }, {
    contexte: () => ({ worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }), natif: () => b.fichiers.codex, env, executer,
    choisir: (globale, executerChoix) => choisirCodex({ globale, executer: executerChoix, dossier: join(b.dossier, 'versions') }), miseAJour: (meilleure) => appels.push(`miseAJour ${meilleure}`),
    preflight: async () => hooksBanc.codex, terminal: () => { throw new Error('préflights terminés') },
  }), /préflights terminés/)
  assert.deepEqual(appels, ['--version', 'miseAJour 0.166.0', '--help', 'app-server --help'])
  assert.equal(env.WFRP_SESSION_JETON, 'parent')
})

function banc(t, { auSommeil = () => {}, envoyer, veiller, processus = (mesure, pid) => mesure(pid), inventaire = (mesure) => mesure() } = {}) {
  const dossier = mkdtempSync(join(process.env.WFRP_SESSION_TEST_FIXTURES ?? tmpdir(), 'sessions-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const fixtures = join(dossier, 'fixtures'); mkdirSync(fixtures)
  for (const surface of ['claude', 'codex']) mkdirSync(join(dossier, `.${surface}`), { recursive: true })
  fs.copyFileSync(join(racineScripts, '.claude/credo.md'), join(dossier, '.claude/credo.md'))
  for (const surface of ['claude', 'codex']) {
    const rel = surface === 'claude' ? '.claude/settings.json' : '.codex/hooks.json'
    fs.copyFileSync(join(racineScripts, rel), join(dossier, rel))
    for (const hook of aplatirHooks(JSON.parse(readFileSync(join(dossier, rel), 'utf8')), rel)) {
      mkdirSync(join(dossier, 'scripts/hooks'), { recursive: true })
      fs.copyFileSync(join(racineScripts, 'scripts/hooks', hook.script), join(dossier, 'scripts/hooks', hook.script))
    }
  }
  const fichiers = { codex: join(fixtures, 'codex.exe'), claude: join(fixtures, 'claude.exe'), rapport: join(fixtures, 'rapport.json'), schema: join(fixtures, 'schema.json') }
  for (const fichier of Object.values(fichiers)) writeFileSync(fichier, '')
  let maintenant = 1000
  const vivants = new Map([[10, identite(10)], [20, identite(20)], [30, identite(30)]])
  const sessions = creerSessions({ dossier, horloge: () => maintenant, processus: (pid) => processus((p) => vivants.get(p) ?? null, pid), inventaire: () => inventaire(() => [...vivants.values(), { ...identite(99), nom: 'codex.exe' }]), dormir: async () => { maintenant += 50; await auSommeil(sessions, vivants) }, lanceur: () => identite(99), envoyer, veiller, maison: join(dossier, 'maison') })
  const claim = sessions.revendiquer
  sessions.revendiquer = (...args) => {
    const carte = claim(...args)
    const { chemin, ...contexte } = JSON.parse(readFileSync(join(dossier, `${carte.sessionId}.hook-context`), 'utf8'))
    writeFileSync(chemin, JSON.stringify({ ...contexte, version: 1, date: carte.date, nativeSessionId: 'native-banc' }))
    return carte
  }
  const reserver = (p = {}) => sessions.reserver({ ticket: 2461, nom: 'banc', agent: 'claude', hooks: hooksBanc[p.agent ?? 'claude'], consigne: join(dossier, 'consigne.md'), worktree: dossier, racine: dossier, branche: 'chantier/2461', head: 'a'.repeat(40), ...p })
  const revendiquer = (r) => sessions.revendiquer(r.carte.sessionId, r.nonce, { controleur: identite(10), jobHost: identite(30) })
  return { sessions, reserver, revendiquer, vivants, dossier, fichiers, avance: (ms) => { maintenant += ms } }
}

const COUPURE = { type: 'assistant', timestamp: '2026-12-02T00:57:27.115Z', message: { model: '<synthetic>', content: [{ type: 'text', text: "You've hit your 5-hour limit · resets 4:40am (Europe/Paris)" }] }, error: 'rate_limit', isApiErrorMessage: true, quotaLimits: { status: 'rejected', resetsAt: 1796182800 } }

test('#5573 : une session Claude vivante dont le transcript est coupé par la limite est mesurée « coupee-par-la-limite », en liste, en état et en attente', async (t) => {
  const b = banc(t), r = b.reserver(), id = r.carte.sessionId
  b.revendiquer(r)
  b.sessions.agentDemarre(id, identite(20))
  assert.equal(b.sessions.constaterRecu(id).ok, true)
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'vivante')
  const derive = join(racineDuCwd(b.dossier, join(b.dossier, 'maison')), 'native-banc.jsonl')
  mkdirSync(dirname(derive), { recursive: true })
  writeFileSync(derive, `${JSON.stringify(COUPURE)}\n`)
  const limite = { depuis: '2026-12-02T00:57:27.115Z', repriseA: '2026-12-02T03:40:00.000Z', texte: "You've hit your 5-hour limit · resets 4:40am (Europe/Paris)", relanceProgrammee: false }
  const carte = b.sessions.lister().cartes[0]
  assert.deepEqual([carte.etat, carte.etatMesure, carte.limite], ['vivante', 'coupee-par-la-limite', limite])
  const lue = b.sessions.etat(id)
  assert.deepEqual([lue.etatMesure, lue.limite], ['coupee-par-la-limite', limite])
  const attente = await b.sessions.attendre(id, { timeoutMs: 1_000 })
  assert.deepEqual([attente.etat, attente.limite], ['coupee-par-la-limite', limite])
  const neuf = join(b.dossier, 'neuf.jsonl')
  writeFileSync(neuf, `${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: 'repris' }] } })}\n`)
  ajouterTransition(annexeDe(b.dossier, id, 'journalClaude'), id, 'inactif', { etat: 'inactif', transcript: neuf })
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'vivante')
})

test('#5573 : fin en douceur, la coupure que porte la queue du transcript gagne sur la transition `inactif` du hook Stop', async (t) => {
  const b = banc(t), r = b.reserver(), id = r.carte.sessionId
  b.revendiquer(r)
  b.sessions.agentDemarre(id, identite(20))
  assert.equal(b.sessions.constaterRecu(id).ok, true)
  const transcript = join(b.dossier, 'grace.jsonl')
  const avertissement = { type: 'user', isMeta: true, usageLimitNote: 'wrap_up', message: { role: 'user', content: '[Usage limit reached; a short grace allowance remains.]' }, timestamp: '2026-12-01T21:11:28.955Z' }
  const grace = { type: 'assistant', timestamp: '2026-12-01T21:11:40.000Z', message: { content: [{ type: 'text', text: 'Je consigne le point de reprise.' }] } }
  writeFileSync(transcript, `${JSON.stringify(avertissement)}
${JSON.stringify(grace)}
`)
  ajouterTransition(annexeDe(b.dossier, id, 'journalClaude'), id, 'inactif', { etat: 'inactif', transcript })
  const attente = await b.sessions.attendre(id, { timeoutMs: 1_000 })
  assert.deepEqual([attente.etat, attente.limite], ['coupee-par-la-limite', { depuis: '2026-12-01T21:11:28.955Z', repriseA: null, texte: '', relanceProgrammee: false }])
})

test('cycle réservé, revendiqué, mesuré, arrêt puis ACK seulement après sortie observée', async (t) => {
  const b = banc(t), r = b.reserver()
  assert.equal(r.carte.etat, 'reservee')
  assert.ok(!JSON.stringify(b.sessions.lister()).includes(r.jeton))
  b.revendiquer(r)
  b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'vivante')
  const demande = b.sessions.demanderArret('2461', r.jeton)
  assert.equal(demande.etat, 'arret-demande')
  assert.equal(b.sessions.ackArret(r.carte.sessionId, demande.demandeId), null)
  b.vivants.delete(20)
  b.sessions.sortie(r.carte.sessionId, { codeAgent: null, signal: 'SIGTERM', arret: true })
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'nettoyage-en-cours')
  assert.equal(b.sessions.ackArret(r.carte.sessionId, demande.demandeId), null)
  b.vivants.delete(10); b.vivants.delete(30)
  assert.equal(b.sessions.ackArret(r.carte.sessionId, demande.demandeId).codeEnveloppe, 0)
  assert.equal(b.sessions.lister().evenements.length, 2)
  assert.equal(b.sessions.lister().nonInscrits[0].etatMesure, 'NON INSCRIT')
})

test('autorité refuse absent, étranger, ambigu, jeton absent/faux, PID recyclé et contrôle perdu', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  assert.throws(() => b.sessions.demanderArret('ailleurs', r.jeton), /NON INSCRIT/)
  assert.throws(() => b.sessions.demanderArret('banc'), /JETON ABSENT/)
  assert.throws(() => b.sessions.demanderArret('banc', 'faux'), /JETON INCORRECT/)
  b.vivants.set(10, { pid: 10, creation: 'recycle' })
  assert.throws(() => b.sessions.demanderArret('banc', r.jeton), /PID RECYCLÉ/)
  b.vivants.delete(10)
  assert.throws(() => b.sessions.demanderArret('banc', r.jeton), /CONTRÔLE PERDU/)
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'orpheline')
  b.sessions.ecrireCarte({ sessionId: 'etrangere', producteur: 'autre', ticket: 111, nom: 'autre' })
  assert.throws(() => b.sessions.demanderArret('autre', r.jeton), /ÉTRANGÈRE/)
  assert.ok(b.sessions.lister().cartes.some((c) => c.sessionId === 'etrangere'))
  b.sessions.ecrireCarte({ sessionId: 'ambigue', producteur: 'autre', ticket: 2461, nom: 'autre2' })
  assert.throws(() => b.sessions.demanderArret('2461', r.jeton), /AMBIGUË/)
})

test('#3178 : ticket partagé, noms uniques et refus commun des cibles ambiguës', async (t) => {
  const appels = []
  const b = banc(t, { envoyer: async (p) => { appels.push(p); return { ok: true } }, veiller: async (p) => { appels.push(p); return { type: 'fin', sessionId: p.sessionId } } })
  const parent = b.reserver({ nom: 's2461' }); b.revendiquer(parent)
  const enfant = b.reserver({ nom: 's2461-c1', agent: 'codex' }); b.revendiquer(enfant)
  assert.deepEqual(b.sessions.lister().cartes.map((c) => [c.ticket, c.agent, c.etat]).sort(), [[2461, 'claude', 'vivante'], [2461, 'codex', 'vivante']])
  for (const ticket of [2461, 3178]) assert.throws(() => b.reserver({ ticket, nom: 's2461' }), /COLLISION.*s2461.*--nom/)
  const ambigu = (e) => {
    assert.match(e.message, /CIBLE AMBIGUË/)
    for (const r of [parent, enfant]) { assert.ok(e.message.includes(r.carte.nom)); assert.ok(e.message.includes(r.carte.sessionId)) }
    assert.match(e.message, /nom ou l’UUID/)
    return true
  }
  for (const argv of [['etat', '2461'], ['fermer', '2461'], ['envoyer', '2461', '--message', 'ajuste'], ['attendre', '2461', '--timeout-ms', '0']]) {
    await assert.rejects(commandeSession(argv, { stdout: { write() {} }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions, env: {}, stdin: (async function* () { yield JSON.stringify({ jeton: enfant.jeton }) })() }), ambigu)
  }
  assert.equal(appels.length, 0)
  assert.equal(b.sessions.lire(parent.carte.sessionId).etat, 'vivante')
  assert.equal(b.sessions.lire(enfant.carte.sessionId).etat, 'vivante')
  for (const r of [parent, enfant]) for (const cible of [r.carte.nom, r.carte.sessionId]) assert.equal(b.sessions.etat(cible).sessionId, r.carte.sessionId)
  for (const cible of [enfant.carte.nom, enfant.carte.sessionId]) {
    assert.equal((await b.sessions.envoyer(cible, enfant.jeton, { message: 'ajuste' })).ok, true)
    assert.equal((await b.sessions.attendre(cible)).sessionId, enfant.carte.sessionId)
  }
  for (const nom of ['2461', parent.carte.sessionId, parent.carte.sessionId.toUpperCase(), '00000000-0000-0000-0000-000000000000']) assert.throws(() => b.reserver({ ticket: 3178, nom }), /NOM INVALIDE.*--nom/)
  assert.equal(b.sessions.etat(parent.carte.sessionId).sessionId, parent.carte.sessionId)
})

test('#3178 : noms historiques numériques et UUID restent lisibles, résolution par union', async (t) => {
  for (const fermee of [false, true]) {
    const b = banc(t), legacy = b.reserver({ ticket: 3178, nom: 'ancien' })
    b.sessions.muter(legacy.carte.sessionId, (c) => { c.nom = '2461' })
    if (fermee) b.sessions.demanderArret(legacy.carte.sessionId, legacy.jeton)
    else b.revendiquer(legacy)
    const courante = b.reserver({ nom: 's2461' }); b.revendiquer(courante)
    assert.deepEqual(b.sessions.lister().anomalies, [])
    if (fermee) {
      assert.equal(b.sessions.etat('2461').sessionId, courante.carte.sessionId)
      assert.equal((await b.sessions.attendre('2461', { timeoutMs: 0 })).carte.sessionId, courante.carte.sessionId)
      assert.equal(b.sessions.demanderArret('2461', courante.jeton).sessionId, courante.carte.sessionId)
    } else {
      assert.throws(() => b.sessions.etat('2461'), /CIBLE AMBIGUË/)
      await assert.rejects(b.sessions.attendre('2461', { timeoutMs: 0 }), /CIBLE AMBIGUË/)
      assert.throws(() => b.sessions.demanderArret('2461', courante.jeton), /CIBLE AMBIGUË/)
    }
    b.sessions.muter(legacy.carte.sessionId, (c) => { c.nom = courante.carte.sessionId })
    assert.equal(b.sessions.etat(courante.carte.sessionId).sessionId, courante.carte.sessionId)
    assert.deepEqual(b.sessions.lister().anomalies, [])
  }
})

test('#3178 : ticket et PID étranger restent ambigus même après fermeture du ticket', async (t) => {
  const b = banc(t), autre = b.reserver({ ticket: 999, nom: 'autre' })
  b.vivants.set(3176, identite(3176))
  b.sessions.revendiquer(autre.carte.sessionId, autre.nonce, { controleur: identite(3176), jobHost: identite(30) })
  assert.equal(b.sessions.etat('3176').sessionId, autre.carte.sessionId)
  const ticket = b.reserver({ ticket: 3176, nom: 'ticket' })
  b.sessions.demanderArret(ticket.carte.sessionId, ticket.jeton)
  for (const vivant of [false, true]) {
    if (vivant) b.revendiquer(b.reserver({ ticket: 3176, nom: 'nouveau' }))
    assert.throws(() => b.sessions.etat('3176'), /CIBLE AMBIGUË/)
    assert.throws(() => b.sessions.demanderArret('3176', ticket.jeton), /CIBLE AMBIGUË/)
    await assert.rejects(b.sessions.attendre('3176', { timeoutMs: 0, processusSeulement: true }), /CIBLE AMBIGUË/)
  }
})

test('#3178 : réservation retente une carte tenue sous verrou sans écrire de carte', (t) => {
  const b = banc(t), r = b.reserver(), fichier = join(b.dossier, `${r.carte.sessionId}.json`)
  const avant = fs.readdirSync(b.dossier).sort(), lireVrai = fs.readFileSync
  t.mock.method(fs, 'readFileSync', (chemin, ...reste) => {
    if (chemin === fichier && existsSync(join(b.dossier, 'registre.lock'))) throw Object.assign(new Error('tenu'), { code: 'EBUSY' })
    return lireVrai(chemin, ...reste)
  })
  assert.throws(() => b.reserver({ nom: 'autre' }), (e) => refusSession(e).categorie === 'transitoire')
  t.mock.restoreAll()
  assert.deepEqual(fs.readdirSync(b.dossier).sort(), avant)
})

test('#3178 : veille CLI épinglée malgré enfant créé et parent fermé', async (t) => {
  for (const fermerParent of [false, true]) {
    let tours = 0
    const vues = []
    const b = banc(t, { veiller: async (p) => {
      vues.push(p.sessionId)
      if (++tours === 1) {
        if (fermerParent) b.sessions.muter(parent.carte.sessionId, (c) => { c.etat = 'fermee'; c.issueSortie = 'echec'; c.raison = 'parent en échec' })
        b.revendiquer(b.reserver({ nom: 'enfant', agent: 'codex' }))
        return { type: 'aucune', etat: 'indeterminee', curseur: 1 }
      }
      return { type: 'fin', etat: 'inactif', sessionId: p.sessionId, curseur: 2 }
    } })
    const parent = b.reserver({ nom: 'parent', agent: 'codex' }); b.revendiquer(parent)
    let sortie = ''
    const code = await commandeSession(['attendre', '2461', '--suivre', '--timeout-ms', '30000'], { cwd: b.dossier, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions, stdout: { write: (s) => { sortie += s } } })
    assert.ok(vues.length > 0)
    assert.ok(vues.every((id) => id === parent.carte.sessionId), JSON.stringify(vues))
    const fin = JSON.parse(sortie)
    if (fermerParent) {
      assert.equal(code, 1)
      assert.equal(fin.carte.sessionId, parent.carte.sessionId)
      assert.equal(fin.carte.issueSortie, 'echec')
    } else {
      assert.equal(code, 0)
      assert.equal(fin.sessionId, parent.carte.sessionId)
    }
  }
})

test('réservation bornée, nonce distinct, double revendication et collisions', (t) => {
  const b = banc(t), r = b.reserver()
  assert.notEqual(r.nonce, r.jeton)
  assert.throws(() => b.reserver(), /COLLISION/)
  assert.throws(() => b.reserver({ ticket: 2 }), /COLLISION/)
  assert.throws(() => b.sessions.revendiquer(r.carte.sessionId, 'faux', {}), /REVENDICATION/)
  const revendiquee = b.revendiquer(r)
  assert.deepEqual(b.revendiquer(r), revendiquee, 'la même identité de contrôle revendique sans effet')
  assert.throws(() => b.sessions.revendiquer(r.carte.sessionId, r.nonce, { controleur: identite(20), jobHost: identite(30) }), /REVENDICATION REFUSÉE/)
  const tardif = b.reserver({ ticket: 3, nom: 'tardif' })
  b.avance(61_000)
  assert.throws(() => b.revendiquer(tardif), /RÉSERVATION EXPIRÉE/)
  const reprise = b.reserver({ ticket: 3, nom: 'tardif' })
  assert.notEqual(reprise.carte.sessionId, tardif.carte.sessionId)
  assert.equal(b.sessions.lire(tardif.carte.sessionId).raison, 'RÉSERVATION EXPIRÉE')
})

test('réservation sans contrôleur fermée par capacité, même expirée, interdit claim tardif', async (t) => {
  for (const expiree of [false, true]) {
    const b = banc(t), r = b.reserver()
    if (expiree) { b.avance(61_000); b.sessions.lister() }
    await assert.rejects(b.sessions.fermer(r.carte.sessionId), /JETON ABSENT/)
    await assert.rejects(b.sessions.fermer(r.carte.sessionId, 'faux'), /JETON INCORRECT/)
    const fin = await b.sessions.fermer(r.carte.sessionId, r.jeton)
    assert.equal(fin.etat, 'fermee'); assert.equal(fin.carte.etat, 'fermee')
    assert.equal(fin.carte.codeEnveloppe, undefined)
    assert.equal(fin.carte.empreinteNonce, undefined)
    assert.equal(existsSync(join(b.dossier, `${r.carte.sessionId}.bootstrap`)), false)
    assert.throws(() => b.revendiquer(r), /REVENDICATION REFUSÉE/)
  }
})

test('attente démarrage observe revendication et fin naturelle ou libère absence contrôleur', async (t) => {
  const b = banc(t), r = b.reserver()
  b.revendiquer(r)
  assert.equal((await b.sessions.attenteDemarrage(r.carte.sessionId, r.jeton)).etat, 'vivante')
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 }); b.vivants.clear()
  assert.equal((await b.sessions.attenteDemarrage(r.carte.sessionId, r.jeton)).etat, 'fermee')
  const absent = b.reserver({ ticket: 2, nom: 'absent' })
  assert.equal((await b.sessions.attenteDemarrage(absent.carte.sessionId, absent.jeton)).etat, 'echec-reservation')
  assert.equal(existsSync(join(b.dossier, `${absent.carte.sessionId}.bootstrap`)), false)
  assert.equal(b.sessions.lire(absent.carte.sessionId).codeEnveloppe, undefined)
})

test('démarrage sans reçu ou nonce étranger arrête le fils et attend le nettoyage du JobHost', async (t) => {
  for (const panne of ['absent', 'nonce']) {
    let arret = false
    const b = banc(t, { auSommeil: (sessions, vivants) => {
      const c = sessions.lire(id)
      if (c.etat !== 'arret-demande') return
      arret = true
      sessions.sortie(id, { codeAgent: null, arret: true }); vivants.clear()
    } })
    const r = b.reserver(), id = r.carte.sessionId; b.revendiquer(r)
    b.sessions.muter(id, (c) => { c.demarrageJusqua = 1100 })
    const path = join(b.dossier, `${id}.sessionstart`)
    if (panne === 'absent') rmSync(path)
    else { const recu = JSON.parse(readFileSync(path)); recu.nonce = 'f'.repeat(64); writeFileSync(path, JSON.stringify(recu)) }
    const c = await b.sessions.attenteDemarrage(id, r.jeton)
    assert.match(c.raison, new RegExp(panne === 'absent' ? 'REÇU SESSIONSTART ABSENT' : 'NONCE INCORRECT'))
    assert.equal(arret, true); assert.equal(c.etat, 'fermee'); assert.equal(c.issueSortie, 'echec')
    assert.equal(existsSync(join(b.dossier, `${id}.stop`)), true)
  }
})

test('sortie rapide sans reçu natif refuse le succès même avec revendication mesurée', async (t) => {
  const b = banc(t), r = b.reserver(), id = r.carte.sessionId
  b.revendiquer(r); rmSync(join(b.dossier, `${id}.sessionstart`))
  b.sessions.sortie(id, { codeAgent: 0 }); b.vivants.clear()
  const c = await b.sessions.attenteDemarrage(id, r.jeton)
  assert.match(c.raison, /REÇU SESSIONSTART ABSENT/)
  assert.equal(c.issueSortie, 'echec'); assert.equal(c.recuSessionStart, undefined)
})

test('contrôleur refuse une empreinte modifiée juste avant spawn et purge son contexte temporaire', async (t) => {
  const b = banc(t), r = b.reserver({ executable: b.fichiers.claude }), id = r.carte.sessionId
  b.revendiquer(r)
  fs.appendFileSync(join(b.dossier, 'scripts/hooks/bootstrap-conteneur.mjs'), '\n')
  let spawns = 0
  await assert.rejects(piloterAgent({ sessions: b.sessions, dossier: b.dossier, carte: b.sessions.lire(id), consigne: 'faire', lancer: () => { spawns++; throw new Error('spawn atteint') } }), /HOOKS : EMPREINTE CHANGÉE AVANT SPAWN/)
  assert.equal(spawns, 0)
  assert.equal(existsSync(join(b.dossier, `${id}.hook-context`)), false)
  assert.equal(existsSync(join(b.dossier, `${id}.sessionstart`)), false)
})

test('argsTerminal transporte valeurs arbitraires dans PowerShell réel sans interpolation', { skip: process.platform !== 'win32' }, (t) => {
  const b = banc(t), capture = join(b.dossier, "capture ; ' ‘ ’ “ ”.ps1"), sortie = join(b.dossier, 'capture.json')
  writeFileSync(capture, 'param($Node,$CommandLine,$Worktree,$SessionId,$Terminal,$JournalHote)\n@{Node=$Node;CommandLine=$CommandLine;Worktree=$Worktree;SessionId=$SessionId;Terminal=$Terminal;JournalHote=$JournalHote}|ConvertTo-Json -Compress|Set-Content -LiteralPath $Worktree -Encoding UTF8')
  const node = join(b.dossier, 'Node espace ; "quote"', 'node.exe'), commande = JSON.stringify(join(b.dossier, 'script ; apostrophe\' ‘ ’ “ ”', 'x'))
  const sessionId = '35d913d0-8f84-4abb-b52b-970d27e1ebd1', terminal = join(b.dossier, "terminal ; ' ‘ ’ “ ”"), journalHote = join(b.dossier, 'journal ; "quote"')
  const args = argsTerminal({ profil: 'profil ; spécial', nom: 'nom ; spécial', script: capture, node, commande, worktree: sortie, sessionId, terminal, journalHote })
  assert.equal(args[4], 'profil \\; spécial'); assert.equal(args[6], 'nom \\; spécial')
  assert.ok(args.includes('-EncodedCommand')); assert.ok(!args.includes('-File'))
  const debut = args.indexOf('powershell.exe')
  const vu = spawnSync(args[debut], args.slice(debut + 1), { encoding: 'utf8', windowsHide: true, timeout: 10_000 })
  assert.equal(vu.status, 0, vu.stderr); assert.equal(vu.error, undefined)
  assert.deepEqual(JSON.parse(readFileSync(sortie, 'utf8').replace(/^\uFEFF/, '')), { Node: node, CommandLine: commande, Worktree: sortie, SessionId: sessionId, Terminal: terminal, JournalHote: journalHote })
})

test('fermeture concurrente idempotente et fin naturelle refuse arrêt', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  const a = b.sessions.demanderArret('banc', r.jeton)
  assert.equal(b.sessions.demanderArret('10', r.jeton).demandeId, a.demandeId)
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
  assert.throws(() => b.sessions.demanderArret('banc', r.jeton), /DÉJÀ SORTIE/)
})

test('attendre borne, rapporte et accuse consommation après sortie', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  assert.equal((await b.sessions.attendre('banc', { timeoutMs: 100 })).etat, 'indeterminee')
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0, rapport: { resultat: 'ok' } })
  b.vivants.clear()
  const sortie = await b.sessions.attendre('banc', { timeoutMs: 100 })
  assert.equal(sortie.carte.rapport.resultat, 'ok')
  assert.ok(b.sessions.lire(r.carte.sessionId).consommeLe)
})

test('planAgent dérive l’argv Codex de la politique, envAgent retire les secrets, validerRapport juge forme et identité, lireJsonc tolère commentaires et virgules finales', (t) => {
  const b = banc(t)
  const carte = { sessionId: 'id', ticket: 2461, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40), agent: 'codex' }
  const politique = lirePolitique()
  const plan = planAgent(carte, { natif: b.fichiers.codex, consigne: 'faire', rapport: b.fichiers.rapport, schema: b.fichiers.schema, politique })
  assert.equal(plan.shell, false)
  assert.deepEqual(plan.args, ['-c', `model="${politique.model}"`, '-c', `model_reasoning_effort="${politique.reasoningEffort}"`, '-c', 'approval_policy="never"', '-c', 'sandbox_mode="danger-full-access"', '-c', 'features.hooks=true', '--dangerously-bypass-hook-trust', 'app-server', '--listen', 'stdio://'])
  for (const interdit of [/dangerously-bypass-approvals/, /^--add-dir$/, /^--sandbox$/, /^--approve-for-me$/, /^-p$/, /windows\.sandbox/, /network_access/]) assert.ok(!plan.args.some((a) => interdit.test(a)), String(interdit))
  assert.throws(() => planAgent(carte, { natif: 'codex.cmd', politique }), /NATIF/)
  for (const fautive of [{ ...politique, sandbox: 'workspace-write' }, { ...politique, profile: 'wfrp-agent' }, { ...politique, ignoreUserConfig: false }, { ...politique, reasoningEffort: 'banane' }, { ...politique, model: 'gpt-5' }]) assert.throws(() => planAgent(carte, { natif: 'codex.exe', consigne: 'faire', rapport: 'r', schema: 's', politique: fautive }), /POLITIQUE INVALIDE/)
  assert.equal(envAgent({ WFRP_SESSION_JETON: 'secret', WFRP_SESSION_REVENDICATION: 'nonce', CLAUDE_CODE_CHILD_SESSION: '1', OK: 'oui' }).OK, 'oui')
  assert.equal(Object.keys(envAgent({ WFRP_SESSION_JETON: 'secret', CLAUDE_CODE_CHILD_SESSION: '1' })).length, 0)
  assert.deepEqual(envAgent({ GH_TOKEN: 'feint', GITHUB_TOKEN: 'feint', OK: 'oui' }), { GH_TOKEN: 'feint', GITHUB_TOKEN: 'feint', OK: 'oui' })
  const rapport = { sessionId: 'id', ticket: 2461, worktree: b.dossier, atterrissage: 'b'.repeat(40), resume: 'fait' }
  assert.deepEqual(validerRapport(rapport, carte), { ok: true })
  assert.deepEqual(validerRapport({ ...rapport, atterrissage: null }, carte), { ok: true })
  const { atterrissage, ...sansAtterrissage } = rapport
  for (const fautif of [{ ...rapport, atterrissage: 'b'.repeat(7) }, { ...rapport, atterrissage: 'B'.repeat(40) }, { ...rapport, atterrissage: 'b'.repeat(64) }, { ...rapport, atterrissage: 5 }, { ...rapport, publier: true }, { ...rapport, head: atterrissage }, sansAtterrissage, { ...rapport, resume: 3 }, { ...rapport, ticket: '2461' }, { ...rapport, sessionId: 1 }, null]) assert.equal(validerRapport(fautif, carte).raison, 'RAPPORT INVALIDE', JSON.stringify(fautif))
  for (const change of [{ sessionId: 'autre' }, { ticket: 4 }, { worktree: join(b.dossier, 'autre') }]) assert.equal(validerRapport({ ...rapport, ...change }, carte).raison, 'RAPPORT ÉTRANGER', JSON.stringify(change))
  assert.deepEqual(lireJsonc('{"url":"https://x",/* commentaire */"a":1,}'), { url: 'https://x', a: 1 })
  assert.deepEqual(lireJsonc('{"url":"https://x",/* commentaire */"a":1,/* fin */}'), { url: 'https://x', a: 1 })
})

test('lanceur injecté : Codex sans fichier de profil, capacité une fois, bootstrap nonce consommé, refus natif avant WT, aucun argument jeton', async (t) => {
  const b = banc(t)
  const consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'consigne réelle')
  const options = { ticket: 2461, nom: 'banc', agent: 'codex', worktree: b.dossier, consigne }
  let ouvert = 0, argv, env
  const gestes = {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS', closeOnExit: 'graceful' }), natif: () => b.fichiers.codex, contrat: () => true, ...CODEX_GLOBAL,
    sessionsDe: () => b.sessions, env: { WFRP_SESSION_JETON: 'ancien', GH_TOKEN: 'feint', GITHUB_TOKEN: 'feint' },
    lancerWT: (exe, args, opts) => { ouvert++; argv = args; env = opts.env; assert.equal(exe, 'wt.exe'); const c = b.sessions.lister().cartes.find((c) => c.nom === 'banc'); b.sessions.revendiquer(c.sessionId, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } },
  }
  await assert.rejects(lancerSession(options, { ...gestes, natif: () => { throw new Error('AGENT NATIF ABSENT : banc') } }), /AGENT NATIF ABSENT/)
  assert.equal(ouvert, 0)
  const r = await lancerSession(options, gestes)
  assert.equal('profilExiste' in b.sessions.lire(r.sessionId), false)
  assert.ok(r.jeton); assert.ok(r.veille.includes('attendre'))
  assert.ok(!argv.join(' ').includes(r.jeton)); assert.ok(argv.includes('0'))
  assert.equal(env.WFRP_SESSION_JETON, undefined); assert.equal(env.GH_TOKEN, 'feint'); assert.equal(env.GITHUB_TOKEN, 'feint')
  assert.equal(env.WFRP_SESSION_REVENDICATION, undefined)
  assert.equal(r.etat, 'vivante')
  assert.throws(() => readFileSync(join(b.dossier, `${r.sessionId}.bootstrap`)), /ENOENT/)
  assert.throws(() => optionsSession(['fermer', '2461', '--jeton', 'secret']), /OPTION REFUSÉE/)
})

async function handleLancement(t, argv, broker, cwd) {
  let suivi, enfant
  const statut = await commandeSession(['lancer', ...argv, '--detache'], {
    cwd, stdout: { write: (s) => { suivi = JSON.parse(s) } },
    lancer: () => assert.fail('travail de lancement dans le parent'),
    detacher: (appel) => {
      enfant = appel
      t.after(() => rmSync(appel.args[1], { recursive: true, force: true }))
      return broker ? broker(appel) : 123
    },
  })
  assert.equal(statut, 0)
  assert.equal(enfant.fdLog, 'ignore')
  assert.equal(suivi.etat, 'detache')
  return { suivi, enfant }
}

for (const [agent, fenetre, journalBloque] of [['codex', 340_000, false], ['claude', 355_000, false], ['codex', 340_000, true]]) {
  test(`#3176 — ${agent} : reçu après 270 s, fermeture par la capacité publiée avant WT (journal ${journalBloque ? 'bloqué' : 'lisible'})`, async (t) => {
    let reprise, recu, cheminRecu
    const b = banc(t, { auSommeil: (sessions, vivants) => {
      if (recu) {
        b.avance(280_000)
        writeFileSync(cheminRecu, JSON.stringify({ ...recu, date: new Date(Date.parse(recu.date) + 280_000).toISOString() }))
        recu = undefined
      } else {
        sessions.sortie(reprise.sessionId, { codeAgent: 0, arret: true })
        vivants.delete(10); vivants.delete(30)
      }
    } })
    const argv = ['--nom', 'lot', '--agent', agent, '--consigne', '42.md', '--json', '--executable', b.fichiers[agent], '--profil-wt', 'PS', '--worktree', '.']
    const { suivi, enfant } = await handleLancement(t, argv, undefined, b.dossier)
    assert.deepEqual(enfant.args.slice(2), ['lancer', ...argv])
    assert.equal(enfant.cwd, b.dossier)
    assert.equal(existsSync(suivi.code), false)
    writeFileSync(join(b.dossier, '42.md'), 'consigne')
    if (journalBloque) mkdirSync(suivi.log)
    const lancement = commandeSession(enfant.args, { cwd: enfant.cwd, lancer: (options, gestes) => lancerSession(options, {
      ...gestes, contexte: (worktree) => ({ worktree, gitCommun: b.dossier, branche: 'b', racine: b.dossier, head: 'a'.repeat(40) }),
      natif: (_, executable) => executable, contrat: () => {}, terminal: ({ nom }) => ({ nom }), sessionsDe: () => b.sessions,
      lancerWT: (_exe, args, parametres) => {
        reprise = JSON.parse(readFileSync(suivi.reprise, 'utf8'))
        assert.match(reprise.sessionId, /^[0-9a-f-]{36}$/)
        assert.match(reprise.jeton, /^[0-9a-f]{64}$/)
        assert.equal(reprise.transport, 'stdin'); assert.equal(reprise.action, 'fermer')
        assert.ok(!JSON.stringify([args, parametres.env]).includes(reprise.jeton))
        const carte = b.sessions.revendiquer(reprise.sessionId, undefined, { controleur: identite(10), jobHost: identite(30) })
        assert.equal(carte.demarrageJusqua - Date.parse(carte.date), fenetre)
        cheminRecu = join(b.dossier, `${reprise.sessionId}.sessionstart`)
        recu = JSON.parse(readFileSync(cheminRecu, 'utf8')); rmSync(cheminRecu)
        return { status: 0 }
      },
    }) })
    if (journalBloque) {
      await assert.rejects(lancement)
      assert.equal(existsSync(suivi.code), false)
      assert.equal(b.sessions.etat(reprise.sessionId).etat, 'vivante')
    } else {
      assert.equal(await lancement, 0, readFileSync(suivi.log, 'utf8'))
      const verdict = JSON.parse(readFileSync(suivi.log, 'utf8'))
      assert.equal(verdict.sessionId, reprise.sessionId); assert.equal(verdict.jeton, reprise.jeton)
      assert.equal(verdict.etat, 'vivante'); assert.equal(readFileSync(suivi.code, 'utf8'), '0')
      if (process.platform !== 'win32') assert.equal(fs.statSync(suivi.log).mode & 0o777, 0o600)
    }
    if (process.platform !== 'win32') {
      assert.equal(fs.statSync(dirname(suivi.code)).mode & 0o777, 0o700)
      assert.equal(fs.statSync(suivi.reprise).mode & 0o777, 0o600)
    }
    assert.equal(await commandeSession(['fermer', reprise.sessionId, '--json'], {
      stdin: Readable.from([readFileSync(suivi.reprise)]), env: {}, contexte: () => ({ gitCommun: b.dossier }),
      sessionsDe: () => b.sessions, stdout: { write: (s) => assert.equal(JSON.parse(s).etat, 'sortie') },
    }), 0)
    assert.equal(b.sessions.etat(reprise.sessionId).etat, 'fermee')
  })
}

test('#3176 — erreur du broker avant ou après la revendication du lancement', async (t) => {
  let argsTardifs, enCours
  const erreur = new Error('broker indéterminé')
  await assert.rejects(handleLancement(t, ['42.md'], (appel) => { argsTardifs = appel.args; throw erreur }), (e) => e === erreur)
  assert.equal(await commandeSession(argsTardifs, { lancer: () => assert.fail('lancement annulé') }), 1)
  const { suivi } = await handleLancement(t, ['42.md'], (appel) => {
    enCours = commandeSession(appel.args, { lancer: () => { throw new Error('refus du contrôleur') } })
    throw erreur
  })
  assert.equal(suivi.diagnostic, erreur.message)
  assert.equal(await enCours, 1)
  assert.equal(JSON.parse(readFileSync(suivi.log, 'utf8')).refus.raison, 'refus du contrôleur')
  assert.equal(readFileSync(suivi.code, 'utf8'), '1')
})

test('#3176 — écriture de reprise refusée avant WT, écriture finale refusée après WT', async (t) => {
  for (const fichier of ['reprise', 'log']) {
    const b = banc(t)
    const { suivi, enfant } = await handleLancement(t, ['42.md'], undefined, b.dossier)
    writeFileSync(join(b.dossier, '42.md'), 'consigne')
    mkdirSync(suivi[fichier])
    let ouvert = 0
    const fin = commandeSession(enfant.args, { cwd: b.dossier, lancer: (o, gestes) => lancerSession(o, {
      ...gestes, contexte: (worktree) => ({ worktree, gitCommun: b.dossier, branche: 'b', racine: b.dossier, head: 'a'.repeat(40) }),
      natif: () => b.fichiers.claude, contrat: () => {}, terminal: () => ({ nom: 'PS' }), sessionsDe: () => b.sessions,
      lancerWT: () => { ouvert++; return { status: 1 } },
    }) })
    if (fichier === 'reprise') {
      assert.equal(await fin, 1)
      assert.equal(ouvert, 0)
      assert.equal(readFileSync(suivi.code, 'utf8'), '1')
    } else {
      await assert.rejects(fin)
      assert.equal(ouvert, 1)
      assert.equal(existsSync(suivi.code), false)
      const r = JSON.parse(readFileSync(suivi.reprise, 'utf8'))
      assert.equal(b.sessions.etat(r.sessionId).etat, 'echec-reservation')
    }
    const [carte] = b.sessions.lister().cartes
    assert.equal(carte.etat, 'echec-reservation')
    assert.equal(existsSync(join(b.dossier, `${carte.sessionId}.bootstrap`)), false)
  }
})

test('#3176 — le budget du parent Windows se limite au broker CIM, chaque sonde tient dans un appel', async (t) => {
  let timeoutMs
  await handleLancement(t, ['42.md'], (appel) => lancerDetache({
    ...appel, plateforme: 'win32', executerSync: (_exe, _args, options) => {
      timeoutMs = options.timeout
      return { status: 0, stdout: '{"ReturnValue":0,"ProcessId":42}' }
    },
  }))
  assert.equal(timeoutMs, 10_000)
  assert.ok(timeoutMs < BORNE_D_APPEL_MS && BORNE_DE_SONDE_S * 1000 < BORNE_D_APPEL_MS)
})

test('#3176 — CLI détachée réelle : sonde du handle depuis un cwd extérieur au dépôt', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "hors dépôt d'ops $variable-"))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const env = { ...process.env, TMPDIR: cwd, TMP: cwd, TEMP: cwd }
  const cli = spawnSync(process.execPath, [join(racineScripts, 'scripts/ops/session.mjs'), 'lancer', '42.md', '--worktree', join(cwd, 'absent'), '--detache', '--json'], { cwd, env, encoding: 'utf8', timeout: 20_000 })
  assert.equal(cli.status, 0, cli.stderr)
  const suivi = JSON.parse(cli.stdout)
  const windows = process.platform === 'win32'
  const sonde = spawnSync(windows ? 'powershell.exe' : 'sh', [
    ...(windows ? ['-NoProfile', '-Command'] : ['-c']), (windows ? suivi.sondePowerShell : suivi.sonde) + ' --borne 15' + (windows ? '; exit $LASTEXITCODE' : ''),
  ], { cwd, env, encoding: 'utf8', timeout: 20_000 })
  assert.equal(sonde.status, 1, sonde.stderr)
  assert.match(sonde.stdout, /WORKTREE ABSENT/)
  assert.equal(existsSync(suivi.reprise), false)
})

test('fermer attend cleanup du host ; crash contrôleur avec agent vivant donne orpheline et refuse arrêt', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  const ferme = b.sessions.fermer('banc', r.jeton, { timeoutMs: 100 })
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0, arret: true })
  b.vivants.delete(20); b.vivants.delete(10)
  assert.equal((await ferme).etat, 'indeterminee')
  b.vivants.delete(30)
  assert.equal(b.sessions.ackArret(r.carte.sessionId, b.sessions.lire(r.carte.sessionId).demandeId).codeEnveloppe, 0)
  const autre = b.reserver({ ticket: 2, nom: 'crash' }); b.vivants.set(10, identite(10)); b.vivants.set(20, identite(20)); b.vivants.set(30, identite(30)); b.revendiquer(autre)
  b.sessions.agentDemarre(autre.carte.sessionId, identite(20)); b.vivants.delete(10)
  assert.equal(b.sessions.lister().cartes.find((c) => c.nom === 'crash').etatMesure, 'orpheline')
  assert.throws(() => b.sessions.demanderArret('crash', autre.jeton), /CONTRÔLE PERDU/)
  assert.ok(b.vivants.has(20))
})

test('lanceur WT échoué conserve raison ; carte voisine inchangée', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  b.sessions.ecrireCarte({ sessionId: 'voisine', producteur: '#2281', ticket: 50, nom: 'voisine', metier: { observation: 1 } })
  const avant = readFileSync(join(b.dossier, 'voisine.json'), 'utf8')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', worktree: b.dossier, consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, sessionsDe: () => b.sessions, lancerWT: () => ({ error: new Error('refus banc'), status: null }), env: {},
  }), /WT SPAWN ÉCHOUÉ/)
  assert.match(b.sessions.lister().cartes.find((c) => c.nom === 'banc').raison, /refus banc/)
  assert.equal(readFileSync(join(b.dossier, 'voisine.json'), 'utf8'), avant)
})

test('lanceur : WT thrown libère nonce ; erreur après claim demande arrêt et attend host', async (t) => {
  for (const revendique of [false, true]) {
    let id, attenduHost = false
    const b = banc(t, { auSommeil: (sessions, vivants) => {
      if (!revendique) return
      const c = sessions.lire(id)
      assert.equal(c.etat, 'arret-demande')
      assert.ok(existsSync(join(b.dossier, `${id}.stop`)))
      assert.equal(c.issueSortie, undefined)
      assert.equal(c.codeEnveloppe, undefined)
      attenduHost = true
      sessions.sortie(id, { codeAgent: null, arret: true }); vivants.clear()
    } })
    const consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, sessionsDe: () => b.sessions, env: {},
      lancerWT: () => {
        id = b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId
        if (revendique) { b.sessions.revendiquer(id, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 1, stderr: 'erreur après claim' } }
        throw new Error('throw WT')
      },
    }), /WT SPAWN ÉCHOUÉ/)
    const c = b.sessions.lire(id)
    assert.equal(c.etat, revendique ? 'fermee' : 'echec-reservation')
    assert.equal(attenduHost, revendique)
    assert.equal(existsSync(join(b.dossier, `${id}.bootstrap`)), false)
    if (!revendique) { assert.match(c.raison, /throw WT/); assert.equal(c.codeEnveloppe, undefined) }
  }
})

test('lanceur : absence contrôleur échoue, claim rapide et sortie naturelle rapide observés', async (t) => {
  for (const mode of ['absent', 'vivante', 'sortie']) {
    const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    const lancement = lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, sessionsDe: () => b.sessions, env: {},
      lancerWT: () => {
        const id = b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId
        if (mode !== 'absent') b.sessions.revendiquer(id, undefined, { controleur: identite(10), jobHost: identite(30) })
        if (mode === 'sortie') { b.sessions.sortie(id, { codeAgent: 0 }); b.vivants.clear() }
        return { status: 0 }
      },
    })
    if (mode === 'absent') await assert.rejects(lancement, /DÉMARRAGE ÉCHOUÉ/)
    else assert.equal((await lancement).etat, mode === 'sortie' ? 'fermee' : 'vivante')
  }
})

test('raccord : WT zéro après fermeture sans claim refuse faux succès', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let reservation
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {},
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { reservation = b.sessions.reserver(p); return reservation } }),
    lancerWT: () => { b.sessions.demanderArret(reservation.carte.sessionId, reservation.jeton); return { status: 0 } },
  }), /DÉMARRAGE ÉCHOUÉ/)
})

test('raccord : WT erreur après claim conserve raison et événement unique après sortie superviseur', async (t) => {
  let id
  const b = banc(t, { auSommeil: (sessions, vivants) => {
    assert.equal(sessions.lire(id).etat, 'arret-demande')
    sessions.sortie(id, { codeAgent: null, arret: true, raison: undefined }); vivants.clear()
  } }), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, sessionsDe: () => b.sessions,
    lancerWT: () => { id = b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId; b.sessions.revendiquer(id, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 1, stderr: 'diagnostic WT original' } },
  }), /WT SPAWN ÉCHOUÉ/)
  const c = b.sessions.lire(id)
  assert.equal(c.etat, 'fermee'); assert.equal(c.raison, '[transitoire · retentable] WT SPAWN ÉCHOUÉ : diagnostic WT original'); assert.equal(c.issueSortie, 'echec')
  assert.equal(c.evenements.filter((e) => e.type === 'échec').length, 1)
  assert.equal(c.evenements.filter((e) => e.type === 'clôture').length, 1)
})

test('profil WT JSONC default/override : never refusé, profil absent refusé', (t) => {
  const b = banc(t), chemin = join(b.dossier, 'settings.json')
  writeFileSync(chemin, '{ // mesure\n "defaultProfile":"id", "profiles":{"defaults":{"closeOnExit":"never"}, "list":[{"guid":"id","name":"PS"},{"guid":"autre","name":"Compatible","closeOnExit":"graceful"}]}}')
  assert.throws(() => profilTerminal({ chemin }), /INCOMPATIBLE/)
  assert.equal(profilTerminal({ chemin, nom: 'Compatible' }).closeOnExit, 'graceful')
  assert.throws(() => profilTerminal({ chemin, nom: 'inconnu' }), /ABSENT/)
})

test('JobHost réel borné : child neutre sort42, descendant nettoyé, host sort0', { skip: process.platform !== 'win32', timeout: 30_000 }, (t) => {
  const b = banc(t), fixture = join(b.dossier, 'neutre.mjs'), pids = join(b.dossier, 'pids.json')
  writeFileSync(fixture, `import {spawn} from 'node:child_process'; import fs from 'node:fs'; const enfant=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'inherit',shell:false}); fs.writeFileSync(${JSON.stringify(pids)},JSON.stringify({parent:process.pid,enfant:enfant.pid})); setTimeout(()=>process.exit(42),300);`)
  const commande = ligneControleur({ script: fixture, dossier: b.dossier, id: 'neutre' })
  const host = fileURLToPath(new URL('./session-process.ps1', import.meta.url))
  const vu = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', host, '-Node', process.execPath, '-CommandLine', commande, '-Worktree', b.dossier, '-SessionId', '35d913d0-8f84-4abb-b52b-970d27e1ebd1', '-Terminal', join(b.dossier, 'signal-terminal.json'), '-JournalHote', join(b.dossier, 'journal-hote.log'), '-TimeoutMs', '10000'], { cwd: b.dossier, encoding: 'utf8', windowsHide: true, timeout: 20_000, env: envAgent(process.env) })
  assert.equal(vu.error, undefined, vu.error?.message)
  assert.equal(vu.status, 0, vu.stderr)
  assert.equal(vu.stderr, '', vu.stderr)
  const ids = JSON.parse(readFileSync(pids, 'utf8'))
  assert.equal(mesurerProcessus(ids.parent), null)
  assert.equal(mesurerProcessus(ids.enfant), null)
  console.log(`JOBHOST preuve : host=${vu.status}, parent=${ids.parent} absent, descendant=${ids.enfant} absent`)
})

test('JobHost erreurs contrôlées : image absente et timeout du child neutre rendent1, journalisent et nettoient', { skip: process.platform !== 'win32', timeout: 30_000 }, (t) => {
  const b = banc(t), fixture = join(b.dossier, 'bloque.mjs'), pids = join(b.dossier, 'pids.json')
  writeFileSync(fixture, `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(pids)},JSON.stringify({pid:process.pid})); setInterval(()=>{},1000);`)
  const host = fileURLToPath(new URL('./session-process.ps1', import.meta.url))
  for (const node of [join(b.dossier, 'absent.exe'), process.execPath]) {
    const commande = ligneControleur({ node, script: fixture, dossier: b.dossier, id: 'neutre' })
    const vu = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', host, '-Node', node, '-CommandLine', commande, '-Worktree', b.dossier, '-SessionId', '35d913d0-8f84-4abb-b52b-970d27e1ebd1', '-Terminal', join(b.dossier, 'signal-terminal.json'), '-JournalHote', join(b.dossier, 'journal-hote.log'), '-TimeoutMs', '3000'], { encoding: 'utf8', windowsHide: true, timeout: 15_000, env: envAgent(process.env) })
    assert.equal(vu.error, undefined)
    assert.equal(vu.status, 1)
    assert.match(vu.stderr, /session JobHost/)
    const diagnostic = readFileSync(join(b.dossier, 'journal-hote.log'), 'utf8')
    const code = node === process.execPath ? 'ETIMEDOUT' : 'ECLOTURE'
    assert.ok(diagnostic.includes(code)); assert.ok(vu.stderr.includes(code)); assert.ok(diagnostic.length <= 4096)
    if (node === process.execPath) { const ids = JSON.parse(readFileSync(pids, 'utf8')); assert.equal(mesurerProcessus(ids.pid), null); console.log(`JOBHOST erreur preuve : host=1, child=${ids.pid} absent après timeout`) }
  }
})

test('JobHost crash : fermeture du handle host tue la descendance kernel sans arrêt par PID', { skip: process.platform !== 'win32', timeout: 30_000 }, async (t) => {
  const b = banc(t), fixture = join(b.dossier, 'crash-host.mjs'), pids = join(b.dossier, 'pids.json')
  writeFileSync(fixture, `import fs from 'node:fs'; import {spawn} from 'node:child_process'; const enfant=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'inherit',shell:false}); fs.writeFileSync(${JSON.stringify(pids)},JSON.stringify({parent:process.pid,enfant:enfant.pid})); setInterval(()=>{},1000);`)
  const commande = ligneControleur({ script: fixture, dossier: b.dossier, id: 'neutre' }), host = fileURLToPath(new URL('./session-process.ps1', import.meta.url))
  const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', host, '-Node', process.execPath, '-CommandLine', commande, '-Worktree', b.dossier, '-SessionId', '35d913d0-8f84-4abb-b52b-970d27e1ebd1', '-Terminal', join(b.dossier, 'signal-terminal.json'), '-JournalHote', join(b.dossier, 'journal-hote.log'), '-TimeoutMs', '10000'], { encoding: 'utf8', stdio: 'ignore', windowsHide: true, env: envAgent(process.env) })
  const fin = new Promise((ok, non) => { child.once('error', non); child.once('exit', ok) })
  t.after(() => child.kill())
  let ids
  for (let i = 0; i < 100; i++) { try { ids = JSON.parse(readFileSync(pids, 'utf8')); break } catch { await new Promise((r) => setTimeout(r, 50)) } }
  assert.ok(ids, 'fixture neutre démarrée')
  child.kill(); await fin
  assert.equal(mesurerProcessus(ids.parent), null)
  assert.equal(mesurerProcessus(ids.enfant), null)
  console.log(`JOBHOST crash preuve : parent=${ids.parent} absent, descendant=${ids.enfant} absent`)
})

test('exécutable natif Codex résolu depuis le shim npm comme le lanceur ; ambiguïté et absence refusées', (t) => {
  const b = banc(t), triples = { x64: 'x86_64-pc-windows-msvc', arm64: 'aarch64-pc-windows-msvc' }
  const installer = (nom, { plateforme = 'imbrique', arch = 'x64', exe = true } = {}) => {
    const racine = join(b.dossier, nom), paquet = join(racine, 'node_modules', '@openai', 'codex')
    mkdirSync(paquet, { recursive: true }); writeFileSync(join(paquet, 'package.json'), '{"name":"@openai/codex"}'); writeFileSync(join(racine, 'codex.cmd'), '')
    const dossierPlateforme = { imbrique: join(paquet, 'node_modules', '@openai', `codex-win32-${arch}`), hisse: join(racine, 'node_modules', '@openai', `codex-win32-${arch}`) }[plateforme]
    if (dossierPlateforme) { mkdirSync(dossierPlateforme, { recursive: true }); writeFileSync(join(dossierPlateforme, 'package.json'), '{}') }
    const binaire = join(dossierPlateforme ?? paquet, 'vendor', triples[arch], 'bin', 'codex.exe')
    if (exe) { mkdirSync(join(binaire, '..'), { recursive: true }); writeFileSync(binaire, '') }
    return { shim: join(racine, 'codex.cmd'), binaire }
  }
  const where = (vus) => (exe, args, options) => { assert.equal(exe, 'where.exe'); assert.ok(options.timeout <= 10_000); const v = vus[args[0]]; return v ? { status: 0, stdout: `${v.join('\r\n')}\r\n` } : { status: 1, stdout: '' } }
  const meme = (a, z) => assert.equal(fs.realpathSync(a), fs.realpathSync(z))
  const imbrique = installer('imbrique'), hisse = installer('hisse', { plateforme: 'hisse', arch: 'arm64' }), repli = installer('repli', { plateforme: null }), vide = installer('vide', { exe: false })
  meme(executableNatif('codex', undefined, where({ 'codex.cmd': [imbrique.shim] }), { arch: 'x64' }), imbrique.binaire)
  meme(executableNatif('codex', undefined, where({ 'codex.cmd': [hisse.shim] }), { arch: 'arm64' }), hisse.binaire)
  meme(executableNatif('codex', undefined, where({ 'codex.cmd': [repli.shim] }), { arch: 'x64' }), repli.binaire)
  assert.equal(executableNatif('codex', undefined, where({ 'codex.exe': [imbrique.binaire], 'codex.cmd': [repli.shim] }), { arch: 'x64' }), imbrique.binaire)
  assert.throws(() => executableNatif('codex', undefined, where({ 'codex.cmd': [vide.shim] }), { arch: 'x64' }), /AGENT NATIF ABSENT/)
  assert.throws(() => executableNatif('codex', undefined, where({}), { arch: 'x64' }), /AGENT NATIF ABSENT/)
  assert.throws(() => executableNatif('codex', undefined, where({ 'codex.cmd': [imbrique.shim, repli.shim] }), { arch: 'x64' }), /AGENT NATIF AMBIGU/)
  assert.throws(() => executableNatif('codex', undefined, where({ 'codex.cmd': [imbrique.shim] }), { arch: 'ia32' }), /AGENT NATIF ABSENT/)
  assert.throws(() => executableNatif('claude', undefined, where({ 'claude.cmd': [imbrique.shim] }), { arch: 'x64' }), /AGENT NATIF ABSENT : claude\.exe/)
})

test('consigne Codex : le contrat ne porte que la phrase du rapport et suit la consigne humaine', () => {
  const carte = { sessionId: 'id-1', ticket: 2501, worktree: 'W', agent: 'codex' }
  const contrat = contratCodex({ sessionId: 'id-1', ticket: 2501, worktree: 'W' })
  assert.equal(contrat, "Rapport final JSON : sessionId=id-1, ticket=2501, worktree=W ; atterrissage = sha du commit d'atterrissage sur main si ta publication est MERGED, sinon null ; resume décrit le résultat.")
  for (const absent of ['réseau', 'Interdits', 'ops:publier']) assert.ok(!contrat.includes(absent), absent)
  const consigne = consigneAgent(carte, 'Ouvre le chantier et publie.')
  assert.ok(consigne.startsWith('Ouvre le chantier et publie.')); assert.ok(consigne.endsWith(contrat))
  assert.equal(consigneAgent({ ...carte, agent: 'claude' }, 'Ouvre le chantier et publie.'), 'Ouvre le chantier et publie.')
})

test('rapport : worktree comparé sans casse ni sens des barres sous win32', { skip: process.platform !== 'win32' }, (t) => {
  const b = banc(t), carte = { sessionId: 'id', ticket: 2461, worktree: b.dossier }
  const rapport = { sessionId: 'id', ticket: 2461, worktree: b.dossier.toUpperCase().replaceAll('\\', '/'), atterrissage: null, resume: 'fait' }
  assert.equal(validerRapport(rapport, carte).ok, true)
  assert.equal(validerRapport({ ...rapport, worktree: join(b.dossier, 'autre') }, carte).raison, 'RAPPORT ÉTRANGER')
})

test('Codex : stderr relayé à l’onglet et journalisé ; sortie non nulle nommée dans la carte avec sa cause ; Claude garde le terminal', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
  const journal = join(b.dossier, `${r.carte.sessionId}.stderr`), echo = []
  const plan = { executable: process.execPath, args: ['-e', "process.stderr.write('bruit\\n\\nerror: the argument --sandbox cannot be used with --approve-for-me\\n'); process.exit(2)"] }
  let cause
  const fin = await b.sessions.superviser(r.carte.sessionId, {
    lancer: (carte) => { const agent = lancerAgent(plan, carte, { journal, echo: (m) => echo.push(String(m)) }); cause = agent.cause; return agent.child },
    causeSortie: () => cause(), lireRapport: () => assert.fail('rapport lu'), periodeMs: 1,
  })
  assert.equal(fin.codeAgent, 2); assert.equal(fin.issueSortie, 'echec')
  assert.equal(b.sessions.lire(r.carte.sessionId).raison, 'AGENT SORTI EN 2 : bruit · error: the argument --sandbox cannot be used with --approve-for-me')
  assert.match(echo.join(''), /cannot be used with/); assert.match(readFileSync(journal, 'utf8'), /cannot be used with/)
  const stdio = (agent) => { let vu; lancerAgent(plan, { agent, worktree: b.dossier }, { journal, lancer: (exe, args, options) => { vu = options.stdio; return new EventEmitter() } }); return vu }
  assert.equal(stdio('claude'), 'inherit'); assert.deepEqual(stdio('codex'), ['inherit', 'inherit', 'pipe'])
})

test('supervision Codex : spawn échoué, arrêt via handle, sortie non nulle ; rapport invalide nommé, rapport valide posé avec son atterrissage ; aucune publication', async (t) => {
  for (const cas of ['spawn', 'error-event', 'arret', 'nonzero', 'rapport', 'atterri', 'non-atterri']) {
    const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
    const child = new EventEmitter(); child.pid = 20
    let kills = 0, lectures = 0
    const rapport = { sessionId: r.carte.sessionId, ticket: 2461, worktree: b.dossier, atterrissage: cas === 'atterri' ? 'b'.repeat(40) : null, resume: 'fait' }
    child.kill = () => { kills++; b.vivants.delete(20); queueMicrotask(() => child.emit('exit', null, 'SIGTERM')); return true }
    const promesse = b.sessions.superviser(r.carte.sessionId, {
      lancer: () => { if (cas === 'spawn') throw new Error('spawn refusé'); return child },
      lireRapport: () => { lectures++; return cas === 'rapport' ? { ...rapport, publier: true } : rapport },
      periodeMs: 1,
    })
    if (cas === 'arret') b.sessions.demanderArret('banc', r.jeton)
    else if (cas === 'error-event') setImmediate(() => child.emit('error', new Error('spawn async refusé')))
    else if (cas !== 'spawn') { b.vivants.delete(20); setImmediate(() => child.emit('exit', cas === 'nonzero' ? 9 : 0, null)) }
    const fin = await promesse
    assert.equal(fin.codeEnveloppe, 0)
    assert.equal(kills, cas === 'arret' ? 1 : 0)
    assert.equal(lectures, ['rapport', 'atterri', 'non-atterri'].includes(cas) ? 1 : 0)
    assert.equal('publication' in fin, false)
    if (cas === 'rapport') { assert.equal(fin.raison, 'RAPPORT INVALIDE'); assert.equal(fin.issueSortie, 'echec'); assert.equal(fin.rapport, undefined) }
    if (['atterri', 'non-atterri'].includes(cas)) { assert.deepEqual(b.sessions.lire(r.carte.sessionId).rapport, rapport); assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.raison, undefined) }
  }
})

test('supervision Codex : rapport absent ou JSON illisible sur sortie 0 nommés, jamais le message brut de Node', async (t) => {
  for (const cas of [{ contenu: null, attendu: 'RAPPORT ABSENT' }, { contenu: '{ casse', attendu: 'RAPPORT INVALIDE' }]) {
    const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
    const chemin = join(b.dossier, `${r.carte.sessionId}.rapport`), child = new EventEmitter(); child.pid = 20; child.kill = () => true
    if (cas.contenu !== null) writeFileSync(chemin, cas.contenu)
    const promesse = b.sessions.superviser(r.carte.sessionId, { lancer: () => child, lireRapport: () => lireRapportDe(chemin), periodeMs: 1 })
    b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null))
    const fin = await promesse
    assert.equal(fin.codeAgent, 0); assert.equal(fin.issueSortie, 'echec'); assert.match(fin.raison, new RegExp(cas.attendu)); assert.equal(fin.rapport, undefined)
  }
})

test('supervision extrait la cause native sans reçu et garde le défaut du reçu séparément', async (t) => {
  for (const panne of ['absent', 'nonce']) for (const sortie of ['nonzero', 'rapport-invalide', 'rapport-valide']) {
    await t.test(`${panne}/${sortie}`, async (t) => {
    const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
    const cheminRecu = join(b.dossier, `${r.carte.sessionId}.sessionstart`)
    if (panne === 'absent') rmSync(cheminRecu)
    else { const recu = JSON.parse(readFileSync(cheminRecu, 'utf8')); recu.nonce = 'f'.repeat(64); writeFileSync(cheminRecu, JSON.stringify(recu)) }
    const child = new EventEmitter(); child.pid = 20; child.kill = () => true
    let lectures = 0
    const rapport = { sessionId: r.carte.sessionId, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
    const promesse = b.sessions.superviser(r.carte.sessionId, {
      lancer: () => child, causeSortie: async () => 'cause secondaire de sortie',
      lireRapport: () => { lectures++; return sortie === 'rapport-invalide' ? { ...rapport, inconnu: true } : rapport },
      periodeMs: 1,
    })
    b.vivants.delete(20); setImmediate(() => child.emit('exit', sortie === 'nonzero' ? 9 : 0, null))
    const fin = await promesse
    const defautRecu = panne === 'absent' ? 'REÇU SESSIONSTART ABSENT' : 'REÇU SESSIONSTART NONCE INCORRECT'
    assert.equal(fin.raison, sortie === 'nonzero' ? 'AGENT SORTI EN 9 : cause secondaire de sortie' : defautRecu, `${panne}/${sortie}`)
    if (sortie === 'nonzero') assert.ok(fin.observations.includes(defautRecu))
    assert.equal(fin.issueSortie, 'echec'); assert.equal(fin.rapport, undefined); assert.equal(lectures, 0)
    assert.equal(b.sessions.lire(r.carte.sessionId).rapport, undefined)
    })
  }
})

test('supervision avec reçu natif valide conserve preuve et rapport normaux', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
  const child = new EventEmitter(); child.pid = 20; child.kill = () => true
  const rapport = { sessionId: r.carte.sessionId, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
  const promesse = b.sessions.superviser(r.carte.sessionId, { lancer: () => child, lireRapport: () => rapport, periodeMs: 1 })
  b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null))
  const fin = await promesse
  assert.equal(fin.raison, undefined); assert.equal(fin.issueSortie, 'sortie'); assert.deepEqual(fin.rapport, rapport)
  assert.equal(fin.recuSessionStart.nativeSessionId, 'native-banc')
})

test('rapport : le schéma est la seule source ; un mot-clé hors de l’interprète lève', () => {
  const schema = JSON.parse(readFileSync(new URL('./session-report.schema.json', import.meta.url), 'utf8'))
  const conforme = validateurDeSchema(schema), rapport = { sessionId: 'id', ticket: 1, worktree: 'W', atterrissage: null, resume: 'fait' }
  assert.equal(conforme(rapport), true); assert.equal(conforme({ ...rapport, atterrissage: 'a'.repeat(40) }), true)
  for (const fautif of [{ ...rapport, atterrissage: 'a'.repeat(39) }, { ...rapport, ticket: 1.5 }, { ...rapport, autre: 1 }, { ...rapport, resume: null }, [], 'texte']) assert.equal(conforme(fautif), false, JSON.stringify(fautif))
  assert.equal(validateurDeSchema({ ...schema, required: [...schema.required, 'publier'] })(rapport), false)
  for (const inconnu of [{ type: 'toString' }, { type: ['string', 'constructor'] }, { ...schema, properties: { ...schema.properties, x: false } }, true, [], null, 3, { ...schema, minProperties: 1 }, { ...schema, properties: { ...schema.properties, resume: { type: 'string', format: 'uri' } } }, { type: 'number' }, { ...schema, additionalProperties: true }]) assert.throws(() => validateurDeSchema(inconnu), /SCHÉMA HORS INTERPRÈTE/, JSON.stringify(inconnu))
})

test('contrôleur : le pont conserve la carte et le rapport entre tours, transporte contexte et diagnostic', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex', executable: b.fichiers.codex }), id = r.carte.sessionId
  b.revendiquer(r)
  const rapport = { sessionId: id, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
  let terminer, notification
  const travail = piloterAgent({ sessions: b.sessions, dossier: b.dossier, carte: b.sessions.lire(id), consigne: 'faire', pont: ({ plan, carte, dossier, consigne, schema, env, notifier }) => {
    assert.ok(plan.args.includes('app-server')); assert.equal(carte.sessionId, id)
    assert.ok(consigne.includes('Rapport final JSON')); assert.ok(existsSync(schema))
    assert.equal(env.WFRP_SESSION_JETON, undefined)
    const contexte = JSON.parse(Buffer.from(env.WFRP_SESSION_START, 'base64').toString())
    assert.equal(contexte.sessionId, id)
    const child = new EventEmitter(); child.pid = 20
    terminer = () => child.emit('exit', 0, null)
    notification = notifier
    const journalDiagnostic = join(dossier, 'trace-du-pont.log')
    writeFileSync(journalDiagnostic, 'trace conservée')
    notifier({ etat: 'inactif', rapport, threadId: 'propre', dureeMs: 42, outils: 3, jetons: { totalTokens: 100 } })
    return { child, cause: async () => '', journalDiagnostic }
  } })
  let fin
  try {
    await new Promise((ok) => setImmediate(ok))
    assert.deepEqual(b.sessions.lire(id).rapport, rapport)
    assert.equal(b.sessions.lire(id).etat, 'vivante')
    assert.equal(b.sessions.lire(id).codex.etat, 'inactif')
    assert.throws(() => notification({ etat: 'inactif', rapport: { ...rapport, ticket: 4 } }), /RAPPORT ÉTRANGER/)
    assert.deepEqual(b.sessions.lire(id).rapport, rapport)
  } finally { terminer(); fin = await travail }
  assert.deepEqual(fin.rapport, rapport); assert.equal(fin.issueSortie, 'sortie')
  assert.equal(existsSync(join(b.dossier, `${id}.rapport`)), false)
  assert.equal(readFileSync(fin.journalDiagnostic, 'utf8'), 'trace conservée')
})

test('contrôleur : démarrage raté conserve stderr primaire, reçu absent secondaire et première cause', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex', executable: b.fichiers.codex }), id = r.carte.sessionId
  b.revendiquer(r)
  rmSync(join(b.dossier, `${id}.sessionstart`))
  const fin = await piloterAgent({ sessions: b.sessions, dossier: b.dossier, carte: b.sessions.lire(id), consigne: 'faire', pont: ({ dossier }) => {
    const child = new EventEmitter(); child.pid = 20
    const journalDiagnostic = join(dossier, 'diagnostic-du-transport.log')
    writeFileSync(journalDiagnostic, 'première erreur native')
    queueMicrotask(() => child.emit('exit', 2, null))
    return { child, cause: async () => 'première erreur native', journalDiagnostic }
  } })
  assert.equal(fin.raison, 'AGENT SORTI EN 2 : première erreur native')
  assert.ok(fin.observations.includes('REÇU SESSIONSTART ABSENT'))
  assert.equal(readFileSync(fin.journalDiagnostic, 'utf8'), 'première erreur native')
  b.vivants.clear()
  const apres = await b.sessions.echecDemarrage(id, r.jeton, 'REÇU SESSIONSTART ABSENT : observation tardive')
  assert.equal(apres.raison, fin.raison)
  assert.ok(apres.observations.includes('REÇU SESSIONSTART ABSENT : observation tardive'))
})

function runSessionJob(t, programme, timeoutMs) {
  const dossier = mkdtempSync(join(tmpdir(), 'session-job-run-')), script = join(dossier, 'worker.mjs'), sonde = join(dossier, 'run.ps1')
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  writeFileSync(script, programme)
  writeFileSync(sonde, [
    'param([string]$Cs, [string]$Node, [string]$Script, [string]$Tmp, [int]$TimeoutMs)',
    "$ErrorActionPreference = 'Stop'",
    '$env:TMP = $Tmp; $env:TEMP = $Tmp',
    'Add-Type -Path $Cs',
    '$chrono = [Diagnostics.Stopwatch]::StartNew(); $erreur = $null',
    'try { [SessionJob]::Run($Node, (\'"\' + $Node + \'" "\' + $Script + \'"\'), $Tmp, $TimeoutMs) } catch { $erreur = $_.Exception.GetBaseException().Message }',
    'ConvertTo-Json -Compress @{ ms = $chrono.ElapsedMilliseconds; erreur = $erreur }',
  ].join('\r\n'))
  const cs = fileURLToPath(new URL('../guards/lib/processusJob.cs', import.meta.url))
  const vu = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-File', sonde, '-Cs', cs, '-Node', process.execPath, '-Script', script, '-Tmp', dossier, '-TimeoutMs', String(timeoutMs)], { encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  assert.equal(vu.error, undefined, vu.error?.message)
  assert.equal(vu.status, 0, vu.stderr)
  return { dossier, ...JSON.parse(vu.stdout) }
}

test('SessionJob.Run lève ETIMEDOUT à l\'échéance du worker au lieu de rendre normalement', { skip: process.platform !== 'win32', timeout: 60_000 }, (t) => {
  const vu = runSessionJob(t, 'setTimeout(() => {}, 10_000)', 500)
  assert.equal(vu.erreur, 'ECLOTURE ETIMEDOUT Node controller timeout')
  assert.ok(vu.ms < 5000, `Run rendu en ${vu.ms} ms`)
})

test('JobHost : le Job tient la descendance détachée du worker et la vide sous la borne de clôture de 2000 ms', { skip: process.platform !== 'win32', timeout: 60_000 }, (t) => {
  const vu = runSessionJob(t, `import { spawn } from 'node:child_process'; import fs from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; const dossier = dirname(fileURLToPath(import.meta.url)); const publier = 'require("fs").writeFileSync(require("path").join(process.argv[1], process.argv[2] + ".json"), JSON.stringify({ pid: process.pid, naissance: performance.timeOrigin }))'; spawn(process.execPath, ['-e', publier + '; setInterval(() => {}, 1000)', dossier, 'enfant'], { detached: true, stdio: 'ignore' }).unref(); fs.writeFileSync(join(dossier, 'worker.json'), JSON.stringify({ pid: process.pid, naissance: performance.timeOrigin })); setInterval(() => {}, 1000)`, 5000)
  assert.equal(vu.erreur, 'ECLOTURE ETIMEDOUT Node controller timeout')
  assert.ok(vu.ms < 5000 + 2000 + 1500, `Run rendu en ${vu.ms} ms`)
  for (const nom of ['worker', 'enfant']) {
    const { pid, naissance } = JSON.parse(readFileSync(join(vu.dossier, `${nom}.json`), 'utf8'))
    assert.equal(estPidVivantDepuis(pid, naissance, IDENTITE_MESUREE), false, nom)
  }
})

test('politique : schéma strict lu une fois ; sandbox et approbation à leur seule valeur prouvée ; clé inconnue, réseau, profil et type faux refusés', (t) => {
  const b = banc(t), chemin = join(b.dossier, 'politique.json')
  const valide = { sandbox: 'danger-full-access', approvalPolicy: 'never', model: 'gpt-6.1-sol', reasoningEffort: 'medium' }
  const sans = (cle) => Object.fromEntries(Object.entries(valide).filter(([k]) => k !== cle))
  assert.deepEqual(Object.keys(lirePolitique()).sort(), Object.keys(valide).sort())
  writeFileSync(chemin, JSON.stringify(valide)); assert.deepEqual(lirePolitique(chemin), valide)
  for (const fautive of [{ ...valide, sandbox: 'workspace-write' }, { ...valide, sandbox: 'read-only' }, { ...valide, inconnue: 1 }, { ...valide, profile: 'wfrp-agent' }, { ...valide, networkAccess: false }, { ...valide, windowsSandbox: 'elevated' }, { ...valide, ignoreUserConfig: 'true' }, { ...valide, ignoreUserConfig: false }, { ...valide, reasoningEffort: 'banane' }, { ...valide, model: 'gpt-5' }, { sandbox: 'danger-full-access' }, sans('model'), sans('reasoningEffort'), { ...valide, model: '' }, { ...valide, reasoningEffort: 'Moyen!' }, { ...valide, approvalPolicy: 'on-request' }, { ...valide, approveForMe: true }, sans('approvalPolicy')]) {
    writeFileSync(chemin, JSON.stringify(fautive)); assert.throws(() => lirePolitique(chemin), /POLITIQUE INVALIDE/, JSON.stringify(fautive))
  }
})

test('#3178 : lanceur refuse le worktree occupé sans carte ni réservation orpheline', async (t) => {
  for (const argv of [
    ['lancer', '2461.md', '--nom', 's2461-c1'],
    ['lancer', '2461.md', '--nom', 's2461-c1', '--worktree', '.'],
    ['lancer', '2461.md', '--ticket', '2462'],
  ]) {
    const b = banc(t), worktree = join(b.dossier, 'W')
    mkdirSync(worktree); writeFileSync(join(worktree, '2461.md'), 'faire')
    const parent = b.reserver({ nom: 's2461', worktree }); b.revendiquer(parent)
    const avant = fs.readdirSync(b.dossier).sort()
    let lances = 0
    await assert.rejects(lancerSession(optionsSession(argv), {
      cwd: worktree, contexte: (w) => ({ racine: b.dossier, gitCommun: b.dossier, worktree: w, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, preflight: async () => hooksBanc.claude,
      sessionsDe: () => b.sessions, lancerWT: () => { lances++; return { status: 0 } }, env: {},
    }), /COLLISION.*--worktree.*ops:chantier/)
    assert.equal(lances, 0)
    assert.deepEqual(fs.readdirSync(b.dossier).sort(), avant)
    assert.equal(b.sessions.lire(parent.carte.sessionId).etat, 'vivante')
  }
  const b = banc(t), worktree = join(b.dossier, 'W')
  mkdirSync(worktree); mkdirSync(join(b.dossier, 'W2'))
  b.reserver({ nom: 'reservee', worktree })
  assert.throws(() => b.reserver({ nom: 'autre', worktree: join(worktree, '.'), ticket: 9 }), /COLLISION.*--worktree/)
  const distinct = b.reserver({ nom: 'distinct', worktree: join(b.dossier, 'W2') })
  assert.equal(distinct.carte.etat, 'reservee')
})

test('correction 2 : lancer consigne relative, Claude défaut depuis main, Codex hors chantier comme Claude, worktree absent refusé aux deux', async (t) => {
  const b = banc(t), consigne = join(b.dossier, '2461.md'); writeFileSync(consigne, 'ouvrir le chantier'); writeFileSync(join(b.dossier, '2462.md'), 'ouvrir le chantier')
  const options = optionsSession(['lancer', '2461.md'])
  let wt = 0
  const gestes = {
    cwd: b.dossier, contexte: (worktree) => ({ racine: b.dossier, gitCommun: b.dossier, worktree, branche: 'main', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, ...CODEX_GLOBAL,
    sessionsDe: () => b.sessions, lancerWT: () => { wt++; const c = b.sessions.lister().cartes.find((c) => c.etat === 'reservee'); b.sessions.revendiquer(c.sessionId, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } }, env: {},
  }
  const r = await lancerSession(options, gestes), c = b.sessions.lire(r.sessionId)
  assert.equal(c.agent, 'claude'); assert.equal(c.nom, 's2461'); assert.equal(c.ticket, 2461); assert.equal(c.worktree, b.dossier); assert.equal(c.branche, 'main')
  assert.equal(wt, 1)
  await assert.rejects(lancerSession(options, gestes), /COLLISION.*s2461.*--nom/)
  assert.equal(wt, 1)
  const worktreeEnfant = join(b.dossier, 'enfant'); mkdirSync(worktreeEnfant)
  const enfant = await lancerSession(optionsSession(['lancer', '2461.md', '--agent', 'codex', '--nom', 's2461-c1', '--worktree', 'enfant']), { ...gestes, natif: () => b.fichiers.codex, preflight: async () => hooksBanc.codex })
  const carteEnfant = b.sessions.lire(enfant.sessionId)
  assert.equal(carteEnfant.ticket, c.ticket); assert.equal(carteEnfant.nom, 's2461-c1'); assert.equal(carteEnfant.worktree, worktreeEnfant)
  assert.equal(b.sessions.lire(r.sessionId).etat, 'vivante'); assert.equal(carteEnfant.etat, 'vivante')
  assert.equal(wt, 2)
  assert.throws(() => optionsSession(['lancer', 'lettre.md']), /TICKET/)
  assert.equal(optionsSession(['lancer', 'lettre.md', '--ticket', '3']).ticket, 3)
  const accepte = { ticket: 2462, consigne: '2462.md', nom: 's2462', agent: 'codex' }, absent = { ticket: 2463, consigne: '2463.md', nom: 's2463', worktree: 'absent' }
  for (const cas of [accepte, { ...absent, agent: 'claude' }, { ...absent, agent: 'codex' }]) {
    const lancement = lancerSession(cas, { ...gestes, natif: () => b.fichiers[cas.agent] })
    if (cas.worktree) await assert.rejects(lancement, /WORKTREE ABSENT/, cas.agent)
    else { const carteCodex = b.sessions.lire((await lancement).sessionId); assert.equal(carteCodex.agent, 'codex'); assert.equal(carteCodex.branche, 'main'); assert.equal(carteCodex.worktree, b.dossier) }
    assert.equal(wt, 3)
  }
})

test('correction 3 : historique ne rend pas le ticket ambigu ; attendre dernière sortie', async (t) => {
  const b = banc(t), ancien = b.reserver(); b.revendiquer(ancien); b.sessions.sortie(ancien.carte.sessionId, { codeAgent: 0 }); b.vivants.clear()
  b.avance(1)
  const nouveau = b.reserver(); b.vivants.set(10, identite(10)); b.vivants.set(30, identite(30)); b.revendiquer(nouveau)
  const ferme = b.sessions.demanderArret('2461', nouveau.jeton)
  assert.equal(ferme.sessionId, nouveau.carte.sessionId)
  assert.equal(b.sessions.lire(ancien.carte.sessionId).demandeId, undefined)
  b.sessions.sortie(nouveau.carte.sessionId, { codeAgent: 0, arret: true }); b.vivants.clear()
  assert.equal((await b.sessions.attendre('2461', { timeoutMs: 0 })).carte.sessionId, nouveau.carte.sessionId)
})

test('correction 4 : sortie locale n’autorise pas relance tant que host vivant', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
  b.vivants.delete(10)
  assert.throws(() => b.reserver(), /COLLISION/)
  b.vivants.clear()
  assert.ok(b.reserver().carte.sessionId)
})

test('correction 5 : réconciliation clôture unique après cleanup ; expiration distincte', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
  assert.equal(b.sessions.lister().evenements.filter((e) => e.type === 'clôture').length, 0)
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'nettoyage')
  b.vivants.clear()
  const l = b.sessions.lister()
  assert.equal(l.evenements.filter((e) => e.type === 'clôture').length, 1)
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'fermee')
  await b.sessions.attendre('banc', { timeoutMs: 0 })
  assert.equal(b.sessions.lister().evenements.filter((e) => e.type === 'clôture').length, 1)
  const expiree = b.reserver({ ticket: 8, nom: 'expiree' }); b.avance(61000)
  b.sessions.lister()
  const carte = b.sessions.lire(expiree.carte.sessionId)
  assert.equal(carte.etat, 'echec-reservation'); assert.equal(carte.codeEnveloppe, undefined)
  assert.equal(carte.evenements.filter((e) => e.type === 'clôture').length, 0)
  assert.equal(carte.evenements.filter((e) => e.type === 'échec').length, 1)
})

test('correction 6 : cartes null/tableau/propres invalides signalées, voisine visible intacte, mutations refusées', async (t) => {
  const b = banc(t), r = b.reserver()
  const invalides = { nul: null, tableau: [], mauvais: { producteur: 'ops:session', sessionId: 'mauvais', ticket: 'texte' } }
  for (const [id, carte] of Object.entries(invalides)) writeFileSync(join(b.dossier, `${id}.json`), JSON.stringify(carte))
  b.sessions.ecrireCarte({ sessionId: 'voisine', producteur: 'presence', champ: 'opaque' })
  const avant = readFileSync(join(b.dossier, 'voisine.json'), 'utf8')
  const liste = b.sessions.lister()
  assert.equal(liste.anomalies.length, 3)
  assert.deepEqual(liste.anomalies.map((a) => a.fichier).sort(), ['mauvais.json', 'nul.json', 'tableau.json'])
  assert.ok(liste.cartes.some((c) => c.sessionId === r.carte.sessionId))
  assert.ok(liste.cartes.some((c) => c.sessionId === 'voisine'))
  for (const id of Object.keys(invalides)) assert.throws(() => b.sessions.muter(id, () => {}), /CARTE INVALIDE/)
  for (const id of Object.keys(invalides)) assert.throws(() => b.sessions.etat(id), (e) => e.message.startsWith(`${prefixeDeRefus('panne')} CARTE INVALIDE : ${id}.json`) && e.message.split(prefixeDeRefus('panne')).length === 2)
  assert.equal(readFileSync(join(b.dossier, 'voisine.json'), 'utf8'), avant)
  let sortie = ''
  assert.equal(await commandeSession(['lister'], { cwd: b.dossier, stdout: { write: (texte) => { sortie += texte } }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions }), 0)
  for (const fichier of liste.anomalies.map((a) => a.fichier)) assert.ok(sortie.includes(`ANOMALIE : ${fichier}`))
})

test('correction 7 : existence exe insuffisante, contrat CLI injecté requis avant réserve/WT', async (t) => {
  const b = banc(t), consigne = join(b.dossier, '2461.md'); writeFileSync(consigne, 'faire')
  let wt = 0, contrats = 0
  const gestes = { cwd: b.dossier, contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }), terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.codex, ...CODEX_GLOBAL, sessionsDe: () => b.sessions, lancerWT: () => { wt++; return { status: 0 } }, env: {}, contrat: () => { contrats++; throw new Error('CONTRAT CLI INCOMPATIBLE') } }
  await assert.rejects(lancerSession({ ticket: 2461, consigne, nom: 'banc', agent: 'codex', worktree: b.dossier }, gestes), /CONTRAT CLI INCOMPATIBLE/)
  assert.equal(contrats, 1); assert.equal(wt, 0); assert.equal(b.sessions.lister().cartes.length, 0)
  const requis = ['--dangerously-bypass-hook-trust', '--config', '--listen']
  const executer = (omis) => (exe, args, options) => { assert.equal(exe, b.fichiers.codex); assert.equal(options.shell, false); assert.ok(options.timeout <= 10000); return { status: 0, stdout: args[0] === '--version' ? 'codex-cli 0.166.0' : args[0] === '--help' ? `Commands: app-server\n${requis.filter((x) => x !== '--listen' && x !== omis).join('\n')}` : omis === '--listen' ? '' : '--listen' } }
  verifierContratAgent('codex', b.fichiers.codex, { executer: executer(), env: {} })
  for (const omis of requis) assert.throws(() => verifierContratAgent('codex', b.fichiers.codex, { executer: executer(omis), env: {} }), new RegExp(`CONTRAT CLI INCOMPATIBLE : ${omis}`))
  assert.throws(() => verifierContratAgent('codex', b.fichiers.codex, { executer: (exe, args) => ({ status: 0, stdout: args[0] === '--version' ? 'codex-cli 0.166.0' : args[0] === '--help' ? `Commands: review\n${requis.join('\n')}` : requis.join('\n') }), env: {} }), /CONTRAT CLI INCOMPATIBLE : app-server/)
})

test('contrat CLI : timeout de mesure retentable, incompatibilité et exécutable absent non retentables', () => {
  const reponses = {
    '--help': 'app-server --dangerously-bypass-hook-trust --config',
    'app-server --help': '--listen',
  }
  for (const commande of ['--help', 'app-server --help']) {
    const message = `spawnSync codex.exe ETIMEDOUT (${commande})`
    assert.throws(() => verifierContratAgent('codex', 'codex.exe', {
      env: {},
      executer: (executable, args, options) => {
        assert.equal(executable, 'codex.exe')
        assert.equal(options.timeout, 10_000)
        const cle = args.join(' ')
        return cle === commande ? { error: Object.assign(new Error(message), { code: 'ETIMEDOUT' }), status: null } : { status: 0, stdout: reponses[cle] }
      },
    }), (e) => {
      assert.deepEqual(refusSession(e), { prefixe: '[transitoire · retentable]', categorie: 'transitoire', retentable: true, raison: `CONTRAT CLI NON MESURÉ : codex ${commande} — ${message}` })
      return true
    })
  }
  for (const vu of [
    { error: Object.assign(new Error('spawnSync codex.exe ENOENT'), { code: 'ENOENT' }), status: null },
    { status: 1, stderr: 'option refusée' },
  ]) {
    assert.throws(() => verifierContratAgent('codex', 'codex.exe', { env: {}, executer: () => vu }), (e) => {
      const refus = refusSession(e)
      assert.equal(refus.categorie, 'validation')
      assert.equal(refus.retentable, false)
      assert.match(refus.raison, /^CONTRAT CLI INCOMPATIBLE : /)
      assert.ok(refus.raison.includes(vu.error?.message ?? vu.stderr))
      return true
    })
  }
})

test('snapshot OS unique par passe pour plusieurs dizaines de cartes historiques', (t) => {
  const b = banc(t)
  for (let i = 0; i < 30; i++) { const r = b.reserver({ ticket: i + 1, nom: `s${i}` }); b.revendiquer(r); b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 }); b.vivants.clear(); b.sessions.lister(); b.vivants.set(10, identite(10)); b.vivants.set(30, identite(30)) }
  let snapshots = 0, sondes = 0
  const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => { snapshots++; return [] }, processus: () => { sondes++; return null } })
  assert.equal(sessions.lister().cartes.length, 30)
  assert.equal(snapshots, 1); assert.equal(sondes, 0)
})

test('mesure hors verrou : réconciliation, revendication et arrêt laissent projeter Codex', (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex' })
  let snapshots = 0
  const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => {
    assert.equal(existsSync(join(b.dossier, 'registre.lock')), false, 'inventaire sans registre.lock')
    b.sessions.projectionCodex(r.carte.sessionId, { seq: ++snapshots })
    return [...b.vivants.values()]
  } })
  sessions.lister()
  sessions.revendiquer(r.carte.sessionId, r.nonce, { controleurPid: 10, jobHostPid: 30 })
  assert.equal(sessions.demanderArret(r.carte.sessionId, r.jeton).etat, 'arret-demande')
  assert.equal(snapshots, 3)
  assert.equal(sessions.lire(r.carte.sessionId).codex.seq, 3)
})

test('mesure périmée : naissance, revendication et changements de chaque identité restent indéterminés', (t) => {
  for (const changement of ['naissance', 'revendication', 'controleur', 'jobHost', 'agentProcessus', 'creation', 'absence']) {
    const b = banc(t), r = b.reserver()
    if (!['naissance', 'revendication'].includes(changement)) { b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20)) }
    let id = r.carte.sessionId, premiere = true
    const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => {
      if (!premiere) return [...b.vivants.values()]
      premiere = false
      if (changement === 'naissance') { const neuve = b.reserver({ ticket: 2462, nom: 'neuve' }); b.revendiquer(neuve); id = neuve.carte.sessionId }
      else if (changement === 'revendication') b.revendiquer(r)
      else b.sessions.muter(id, (c) => {
        if (changement === 'absence') delete c.agentProcessus
        else if (changement === 'creation') { c.jobHost = { pid: 30, creation: 'nouvelle-date' }; b.vivants.set(30, c.jobHost) }
        else { c[changement] = identite(40); b.vivants.set(40, identite(40)) }
      })
      return []
    } })
    const vu = sessions.lister().cartes.find((c) => c.sessionId === id)
    assert.equal(vu.etat, 'vivante', changement)
    assert.equal(vu.etatMesure, 'indeterminee', changement)
    assert.equal(vu.evenements.some((e) => ['échec', 'clôture'].includes(e.type)), false, changement)
    assert.equal(sessions.lister().cartes.find((c) => c.sessionId === id).etatMesure, 'vivante', changement)
  }
})

test('mesure périmée : arrêt refuse une identité changée et nettoyage attend une mesure fraîche', (t) => {
  for (const nettoyage of [false, true]) {
    const b = banc(t), r = b.reserver(); b.revendiquer(r)
    if (nettoyage) b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
    let premiere = true
    const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => {
      if (!premiere) return []
      premiere = false
      b.sessions.muter(r.carte.sessionId, (c) => { c.jobHost = identite(40) })
      return []
    } })
    if (nettoyage) {
      const c = sessions.lister().cartes[0]
      assert.equal(c.etat, 'nettoyage'); assert.equal(c.etatMesure, 'indeterminee')
      assert.equal(c.evenements.some((e) => e.type === 'clôture'), false)
      assert.equal(sessions.lister().cartes[0].etat, 'fermee')
    } else {
      assert.throws(() => sessions.demanderArret(r.carte.sessionId, r.jeton), /\[transitoire · retentable\]/)
      assert.equal(sessions.lire(r.carte.sessionId).etat, 'vivante')
      assert.equal(existsSync(join(b.dossier, `${r.carte.sessionId}.stop`)), false)
      assert.equal(sessions.lister().cartes[0].etat, 'echec-controle')
    }
  }
})

test('crash host : présence garde orpheline ; absence complète donne échec consommable sans code0 ni publication et libère slot', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  b.vivants.delete(10); b.vivants.delete(30)
  assert.equal(b.sessions.lister().cartes[0].etatMesure, 'orpheline')
  assert.throws(() => b.sessions.demanderArret('banc', r.jeton), /CONTRÔLE PERDU/)
  assert.throws(() => b.reserver(), /COLLISION/)
  b.vivants.delete(20)
  const vu = await b.sessions.attendre('banc', { timeoutMs: 0 })
  assert.equal(vu.etat, 'echec-controle')
  assert.equal(vu.carte.etat, 'echec-controle')
  assert.match(vu.carte.raison, /contrôle perdu, sortie inconnue/)
  assert.equal(vu.carte.codeEnveloppe, undefined)
  assert.equal('publication' in vu.carte, false)
  assert.equal(vu.carte.evenements.filter((e) => e.type === 'clôture').length, 0)
  assert.equal(vu.carte.evenements.filter((e) => e.type === 'échec').length, 1)
  const suite = b.reserver(); assert.notEqual(suite.carte.sessionId, r.carte.sessionId)
  assert.equal(b.sessions.lister().evenements.filter((e) => e.type === 'échec').length, 1)
  let sortie = ''
  assert.equal(await commandeSession(['attendre', r.carte.sessionId], { cwd: b.dossier, stdout: { write: (texte) => { sortie += texte } }, contexte: () => ({ gitCommun: b.dossier }), sessionsDe: () => b.sessions }), 1)
  assert.ok(sortie.includes('echec-controle'))
})

test('inventaire : PID historique recyclé avec date différente reste Codex NON INSCRIT', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20))
  b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 }); b.vivants.clear(); b.sessions.lister()
  const recycle = { pid: 20, creation: 'autre-date', nom: 'codex.exe' }
  const sessions = creerSessions({ dossier: b.dossier, horloge: () => 2000, inventaire: () => [recycle] })
  const codex = sessions.lister().nonInscrits.find((p) => p.pid === 20)
  assert.ok(codex)
  assert.equal(codex.creation, 'autre-date'); assert.equal(codex.etatMesure, 'NON INSCRIT'); assert.equal(codex.stoppable, false)
})

test('fermeture terminal : témoin concordant conservé sur chaque chemin terminal', (t) => {
  for (const mode of ['valide', 'etranger', 'recycle', 'corrompu', 'absent', 'normal']) {
    const b = banc(t), r = b.reserver(); b.revendiquer(r); b.sessions.agentDemarre(r.carte.sessionId, identite(20))
    const signal = { sessionId: mode === 'etranger' ? 'autre' : r.carte.sessionId, jobHost: mode === 'recycle' ? { ...identite(30), creation: 'recycle' } : identite(30) }
    if (mode !== 'absent') writeFileSync(join(b.dossier, `${r.carte.sessionId}.terminal-close`), mode === 'corrompu' ? '{' : JSON.stringify(signal))
    b.vivants.delete(10); b.vivants.delete(30)
    assert.equal(b.sessions.lister().cartes[0].etatMesure, 'orpheline')
    if (mode === 'normal') b.sessions.sortie(r.carte.sessionId, { codeAgent: 0 })
    b.vivants.delete(20)
    const carte = b.sessions.lister().cartes[0]
    assert.equal(carte.etat, mode === 'normal' ? 'fermee' : 'echec-controle')
    assert.equal(carte.raison, ['normal', 'valide'].includes(mode) ? 'terminal fermé' : 'contrôle perdu, sortie inconnue')
  }
})

test('lanceur mesure transitoire : réservation libérée, claim tardif refusé et catégorie conservée', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let r
  const panne = new Error('[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : spawnSync powershell.exe ETIMEDOUT')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { r = b.sessions.reserver(p); return r }, attenteDemarrage: async () => { throw panne } }), lancerWT: () => ({ status: 0 }), ...horlogeFactice(),
  }), (e) => e === panne && refusSession(e).categorie === 'transitoire' && !e.reprise)
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'echec-reservation')
  assert.equal(existsSync(join(b.dossier, `${r.carte.sessionId}.bootstrap`)), false)
  assert.throws(() => b.revendiquer(r), /RÉSERVATION EXPIRÉE/)
})

test('lanceur catégorie transitoire : carte sortie porte le refus initial', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  await assert.rejects(lancerSession({ ticket: 2461, agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, attenteDemarrage: async () => ({ etat: 'fermee', issueSortie: 'echec', recuSessionStart: {}, revendiqueLe: 'date', raison: '[transitoire · retentable] Borne native thread/start atteinte' }) }), lancerWT: () => ({ status: 0 }),
  }), /\[transitoire · retentable\] DÉMARRAGE ÉCHOUÉ : Borne native thread\/start atteinte/)
})

test('mesure transitoire avant réservation : aucune carte ni fenêtre créée', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  const sessions = creerSessions({ dossier: b.dossier, lanceur: () => identite(99), inventaire: () => { throw new Error('[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : ETIMEDOUT') } })
  await assert.rejects(lancerSession({ ticket: 2461, agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => sessions, lancerWT: () => assert.fail('fenêtre créée'),
  }), /\[transitoire · retentable\].*ETIMEDOUT/)
  assert.equal(fs.readdirSync(b.dossier).filter((n) => /^[0-9a-f-]{36}\.json$/.test(n)).length, 0)
})

test('lanceur nettoyage incomplet : rend la capacité de reprise après délai sans inférer la mort', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let r
  await assert.rejects(lancerSession({ ticket: 2461, agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { r = b.sessions.reserver(p); return r }, attenteDemarrage: async () => { throw new Error('[transitoire · retentable] ETIMEDOUT') }, echecDemarrage: async () => ({ etat: 'arret-demande' }) }), lancerWT: () => ({ status: 0 }), ...horlogeFactice(),
  }), (e) => {
    assert.equal(e.reprise.sessionId, r.carte.sessionId); assert.equal(e.reprise.jeton, r.jeton)
    assert.equal(e.reprise.transport, 'stdin'); assert.match(e.reprise.raison, /NETTOYAGE EN ATTENTE/)
    return true
  })
})

test('lanceur carte active sans reçu : conserve le refus et la capacité après nettoyage indéterminé', async (t) => {
  const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
  let r, retourAttente
  const raison = '[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : ETIMEDOUT'
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => ({ ...b.sessions, reserver: (p) => { r = b.sessions.reserver(p); return r }, attenteDemarrage: async () => {
      retourAttente = await b.sessions.echecDemarrage(r.carte.sessionId, r.jeton, raison)
      return retourAttente
    } }),
    lancerWT: (_executable, args, options) => {
      assert.equal(JSON.stringify({ args, options }).includes(r.jeton), false)
      b.revendiquer(r); rmSync(join(b.dossier, `${r.carte.sessionId}.sessionstart`))
      return { status: 0 }
    },
  }), (e) => {
    const refus = refusSession(e)
    assert.equal(retourAttente.etat, 'arret-demande'); assert.equal(retourAttente.recuSessionStart, undefined)
    assert.equal(refus.categorie, 'métier'); assert.equal(refus.retentable, false)
    assert.match(refus.raison, /DÉMARRAGE ÉCHOUÉ : MESURE WINDOWS INDISPONIBLE : ETIMEDOUT/)
    assert.equal(refus.reprise?.sessionId, r.carte.sessionId); assert.equal(refus.reprise?.jeton, r.jeton)
    assert.equal(refus.reprise.action, 'fermer'); assert.equal(refus.reprise.transport, 'stdin')
    assert.match(refus.reprise.raison, /NETTOYAGE EN ATTENTE/)
    assert.equal(e.message.includes(r.jeton), false)
    return true
  })
  assert.equal(b.sessions.lire(r.carte.sessionId).etat, 'arret-demande')
  await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
    contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
    terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
    sessionsDe: () => b.sessions, lancerWT: () => assert.fail('fenêtre seconde créée'),
  }), /\[métier · non retentable\].*COLLISION/)
})

test('échec démarrage revendiqué : mesure retentée, arrêt propre ; panne persistante rend capacité de reprise', async (t) => {
  for (const persiste of [false, true]) {
    const b = banc(t)
    const consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    let r, mesures = 0, indisponible = false, instant = 1000
    const panne = new Error('[transitoire · retentable] MESURE WINDOWS INDISPONIBLE : ETIMEDOUT')
    const sessions = creerSessions({ dossier: b.dossier, horloge: () => instant, lanceur: () => identite(99), inventaire: () => {
      if (indisponible && (++mesures <= 2 || persiste)) throw panne
      return [...b.vivants.values()]
    }, dormir: async (ms) => { instant += ms; if (sessions.lire(r.carte.sessionId).etat === 'arret-demande') { sessions.sortie(r.carte.sessionId, { codeAgent: null, arret: true }); b.vivants.clear() } } })
    await assert.rejects(lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'b', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude,
      sessionsDe: () => ({ ...sessions, reserver: (p) => { r = sessions.reserver(p); return r }, attenteDemarrage: async () => { indisponible = true; throw panne } }),
      lancerWT: () => { sessions.revendiquer(r.carte.sessionId, r.nonce, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } }, ...horlogeFactice(),
    }), (e) => {
      assert.equal(refusSession(e).categorie, persiste ? 'métier' : 'transitoire')
      assert.equal(persiste ? e.cause : e, panne)
      if (persiste) { assert.equal(e.reprise.sessionId, r.carte.sessionId); assert.equal(e.reprise.jeton, r.jeton); assert.equal(e.reprise.transport, 'stdin') }
      else assert.equal(e.reprise, undefined)
      return true
    })
    assert.equal(sessions.lire(r.carte.sessionId).etat, persiste ? 'vivante' : 'fermee')
    assert.ok(mesures >= 3)
  }
})

const refusTransitoire = (raison) => new Error(`${prefixeDeRefus('transitoire')} ${raison}`)

/** Les lectures de `chemin` refusées par `codes` (un code errno par lecture, dans l'ordre) après `passe` lectures rendues, puis rendues au vrai `fs`. */
function lecturesRefusees(t, chemin, codes, { passe = 0 } = {}) {
  const vrai = fs.readFileSync, file = [...codes]
  let aRendre = passe
  t.mock.method(fs, 'readFileSync', (p, ...reste) => {
    if (p === chemin && file.length && aRendre-- <= 0) { const code = file.shift(); throw Object.assign(new Error(`${code}: simulé, open '${p}'`), { code }) }
    return vrai(p, ...reste)
  })
  t.after(() => t.mock.restoreAll())
  return file
}

test('#3150 rejouer : un refus retentable se rejoue sous sa borne, un refus non retentable ou la borne passée le relève', async () => {
  let instant = 0, essais = 0
  const temps = { horloge: () => instant, dormir: async (ms) => { instant += ms } }
  assert.equal(await rejouer(() => { if (++essais < 4) throw refusTransitoire('tenu'); return 'fait' }, { borneMs: 1000, pasMs: 100, ...temps }), 'fait')
  assert.equal(essais, 4)
  const panne = new Error(`${prefixeDeRefus('panne')} CARTE INVALIDE`)
  essais = 0
  await assert.rejects(rejouer(() => { essais++; throw panne }, { borneMs: 1000, ...temps, dormir: async () => assert.fail('aucune pause') }), (e) => e === panne)
  assert.equal(essais, 1)
  instant = 0; essais = 0
  await assert.rejects(rejouer(() => { essais++; throw refusTransitoire('tenu') }, { borneMs: 250, pasMs: 100, ...temps }), /tenu/)
  assert.ok(instant > 250 && essais === 4, `relevé à ${instant} ms après ${essais} essais`)
})

test('#3150 superviser, veille d’arrêt : une carte tenue se relit, le fils vit ; une carte illisible l’arrête', async (t) => {
  for (const [code, tue] of [['EBUSY', false], ['EIO', true]]) {
    await t.test(code, async (t) => {
      const b = banc(t), r = b.reserver(); b.revendiquer(r)
      const id = r.carte.sessionId, child = new EventEmitter(); child.pid = 20
      let kills = 0
      child.kill = () => { kills++; queueMicrotask(() => child.emit('exit', null, 'SIGTERM')); return true }
      const promesse = b.sessions.superviser(id, { lancer: () => child, lireRapport: () => assert.fail('rapport lu'), periodeMs: 1 })
      await new Promise((ok) => setTimeout(ok, 20))
      writeFileSync(join(b.dossier, `${id}.stop`), JSON.stringify({ sessionId: id, demandeId: 'demande-perimee' }))
      const restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), tue ? [code] : [code, code])
      await new Promise((ok) => setTimeout(ok, 50))
      t.mock.restoreAll()
      assert.equal(restantes.length, 0, 'la veille a lu la carte')
      assert.equal(kills, tue ? 1 : 0)
      if (!tue) { assert.equal(b.sessions.lire(id).etat, 'vivante'); b.vivants.delete(20); child.emit('exit', 0, null) }
      const fin = await promesse
      assert.equal(fin.arret, tue)
    })
  }
})

test('#3150 superviser, lecture du rapport : une lecture transitoire se rejoue jusqu’au rapport ; un rapport invalide termine', async (t) => {
  for (const cas of ['transitoire', 'invalide']) {
    const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
    const child = new EventEmitter(); child.pid = 20; child.kill = () => true
    const rapport = { sessionId: r.carte.sessionId, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
    let lectures = 0
    const lireRapport = () => {
      lectures++
      if (cas === 'invalide') throw new Error(`${prefixeDeRefus('panne')} RAPPORT INVALIDE`)
      if (lectures < 3) throw refusTransitoire('LECTURE RAPPORT : EBUSY')
      return rapport
    }
    const promesse = b.sessions.superviser(r.carte.sessionId, { lancer: () => child, lireRapport, periodeMs: 1 })
    b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null))
    const fin = await promesse
    if (cas === 'transitoire') { assert.equal(lectures, 3); assert.equal(fin.issueSortie, 'sortie'); assert.deepEqual(fin.rapport, rapport) }
    else { assert.equal(lectures, 1); assert.equal(fin.issueSortie, 'echec'); assert.match(fin.raison, /RAPPORT INVALIDE/) }
  }
})

test('#3150 superviser, gestes du registre : une mesure transitoire se rejoue sans tuer l’agent ; une panne de mesure sort en SPAWN/SUPERVISION', async (t) => {
  for (const cas of ['transitoire', 'panne']) {
    let mesures = 0
    const b = banc(t, { processus: (mesure, pid) => {
      if (pid === 20 && ++mesures < 3) throw cas === 'transitoire' ? refusTransitoire('MESURE WINDOWS INDISPONIBLE : ETIMEDOUT') : new Error(`${prefixeDeRefus('panne')} MESURE WINDOWS INCOHÉRENTE`)
      return mesure(pid)
    } })
    const r = b.reserver(); b.revendiquer(r)
    const child = new EventEmitter(); child.pid = 20; child.exitCode = null
    let kills = 0
    child.kill = () => { kills++; b.vivants.delete(20); queueMicrotask(() => child.emit('exit', null, 'SIGTERM')); return true }
    const promesse = b.sessions.superviser(r.carte.sessionId, { lancer: () => child, lireRapport: () => assert.fail('rapport lu'), periodeMs: 1 })
    if (cas === 'transitoire') {
      await new Promise((ok) => setTimeout(ok, 20))
      assert.deepEqual(b.sessions.lire(r.carte.sessionId).agentProcessus, identite(20))
      b.vivants.delete(20); child.emit('exit', 0, null)
    }
    const fin = await promesse
    assert.equal(kills, cas === 'transitoire' ? 0 : 1)
    if (cas === 'transitoire') { assert.equal(mesures, 3); assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.raison, undefined) }
    else { assert.equal(mesures, 1); assert.match(fin.raison, /^SPAWN\/SUPERVISION : .*MESURE WINDOWS INCOHÉRENTE/) }
  }
})

test('#3150 contrôleur : revendication et carte tenues se rejouent jusqu’au pilotage ; une carte illisible sort la session', async (t) => {
  for (const [code, pilote] of [['EBUSY', true], ['EIO', false]]) {
    await t.test(code, async (t) => {
      const b = banc(t), r = b.reserver(); b.revendiquer(r)
      const id = r.carte.sessionId
      writeFileSync(join(b.dossier, 'consigne.md'), 'faire')
      let revendications = 0, pilotages = 0
      const sessions = { ...b.sessions, revendiquer: () => { if (++revendications < 2) throw refusTransitoire('[verrou] sessions : tenu') } }
      const restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), [code])
      const rendu = await controleur({ dossier: b.dossier, id, hostPid: 30, sessions, piloter: async ({ carte }) => { pilotages++; return { pilote: carte.sessionId } }, ...horlogeFactice() })
      t.mock.restoreAll()
      assert.equal(restantes.length, 0)
      assert.equal(revendications, 2)
      assert.equal(pilotages, pilote ? 1 : 0)
      if (pilote) { assert.deepEqual(rendu, { pilote: id }); assert.equal(b.sessions.lire(id).etat, 'vivante') }
      else { assert.equal(rendu.etat, 'nettoyage'); assert.match(rendu.raison, /CARTE INVALIDE/) }
    })
  }
})

test('#3150 lanceur : une attente de démarrage transitoire se rejoue jusqu’à la session vivante ; une panne abandonne', async (t) => {
  for (const cas of ['transitoire', 'panne']) {
    const b = banc(t), consigne = join(b.dossier, 'consigne.md'); writeFileSync(consigne, 'faire')
    let attentes = 0
    const panne = new Error(`${prefixeDeRefus('panne')} CARTE INVALIDE`)
    const lancement = lancerSession({ ticket: 2461, nom: 'banc', agent: 'claude', consigne }, {
      contexte: () => ({ racine: b.dossier, gitCommun: b.dossier, worktree: b.dossier, branche: 'chantier/2461', head: 'a'.repeat(40) }),
      terminal: () => ({ nom: 'PS' }), natif: () => b.fichiers.claude, contrat: () => true, env: {}, preflight: async () => hooksBanc.claude, ...horlogeFactice(),
      sessionsDe: () => ({ ...b.sessions, attenteDemarrage: async (id, jeton) => {
        if (++attentes < 3) throw cas === 'transitoire' ? refusTransitoire('[verrou] sessions : tenu') : panne
        return b.sessions.attenteDemarrage(id, jeton)
      } }),
      lancerWT: () => { if (cas === 'transitoire') b.sessions.revendiquer(b.sessions.lister().cartes.find((c) => c.nom === 'banc').sessionId, undefined, { controleur: identite(10), jobHost: identite(30) }); return { status: 0 } },
    })
    if (cas === 'transitoire') { assert.equal((await lancement).etat, 'vivante'); assert.equal(attentes, 3) }
    else { await assert.rejects(lancement, (e) => e === panne); assert.equal(attentes, 1) }
  }
})

test('#3150 échec de démarrage : l’arrêt se rejoue au-delà de trois mesures transitoires ; une panne de mesure termine au premier essai', async (t) => {
  for (const cas of ['transitoire', 'panne']) {
    let actif = false, refus = 0
    const reservation = {}
    const panne = cas === 'transitoire' ? refusTransitoire('MESURE WINDOWS INDISPONIBLE : ETIMEDOUT') : new Error(`${prefixeDeRefus('panne')} MESURE WINDOWS INCOHÉRENTE`)
    const b = banc(t, {
      inventaire: (mesure) => { if (actif && refus < 5) { refus++; throw panne } return mesure() },
      auSommeil: (sessions, vivants) => { if (sessions.lire(reservation.id).etat === 'arret-demande') { sessions.sortie(reservation.id, { codeAgent: null, arret: true }); vivants.clear() } },
    })
    const r = b.reserver(); b.revendiquer(r)
    const id = reservation.id = r.carte.sessionId
    actif = true
    const echec = b.sessions.echecDemarrage(id, r.jeton, 'REÇU SESSIONSTART ABSENT')
    if (cas === 'transitoire') { assert.equal((await echec).etat, 'fermee'); assert.equal(refus, 5) }
    else { await assert.rejects(echec, (e) => e === panne); assert.equal(refus, 1) }
  }
})

test('#3150 superviser, veille d’arrêt : une demande d’arrêt tenue EBUSY se relit, le fils vit ; une demande illisible l’arrête', async (t) => {
  for (const [code, tue] of [['EBUSY', false], ['EIO', true]]) {
    await t.test(code, async (t) => {
      const b = banc(t), r = b.reserver(); b.revendiquer(r)
      const id = r.carte.sessionId, child = new EventEmitter(); child.pid = 20
      let kills = 0
      child.kill = () => { kills++; queueMicrotask(() => child.emit('exit', null, 'SIGTERM')); return true }
      const promesse = b.sessions.superviser(id, { lancer: () => child, lireRapport: () => assert.fail('rapport lu'), periodeMs: 1 })
      await new Promise((ok) => setTimeout(ok, 20))
      const stop = join(b.dossier, `${id}.stop`)
      writeFileSync(stop, JSON.stringify({ sessionId: id, demandeId: 'demande-perimee' }))
      const restantes = lecturesRefusees(t, stop, [code])
      await new Promise((ok) => setTimeout(ok, 50))
      t.mock.restoreAll()
      assert.equal(restantes.length, 0, 'la veille a lu la demande d’arrêt')
      assert.equal(kills, tue ? 1 : 0)
      if (!tue) { assert.equal(b.sessions.lire(id).etat, 'vivante'); b.vivants.delete(20); child.emit('exit', 0, null) }
      const fin = await promesse
      assert.equal(fin.arret, tue)
    })
  }
})

test('#3150 superviser, reçu SessionStart : un reçu tenu EBUSY se relit et se constate ; un reçu illisible termine en ILLISIBLE', async (t) => {
  for (const [code, constate] of [['EBUSY', true], ['EIO', false]]) {
    await t.test(code, async (t) => {
      const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
      const id = r.carte.sessionId, child = new EventEmitter(); child.pid = 20; child.kill = () => true
      const { chemin } = JSON.parse(readFileSync(join(b.dossier, `${id}.hook-context`), 'utf8'))
      const rapport = { sessionId: id, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
      const restantes = lecturesRefusees(t, chemin, [code])
      const promesse = b.sessions.superviser(id, { lancer: () => child, lireRapport: () => rapport, periodeMs: 1 })
      b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null))
      const fin = await promesse
      assert.equal(restantes.length, 0, 'le reçu a été lu')
      if (constate) { assert.equal(fin.raison, undefined); assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.recuSessionStart.nativeSessionId, 'native-banc') }
      else { assert.equal(fin.issueSortie, 'echec'); assert.match(fin.raison, /^REÇU SESSIONSTART ILLISIBLE : EIO/); assert.equal(fin.recuSessionStart, undefined) }
    })
  }
})

test('#3150 superviser : une erreur du fils pendant un rejeu du registre est prise en charge et rend une sortie', async (t) => {
  let mesures = 0
  const b = banc(t, { auSommeil: () => new Promise((ok) => setImmediate(ok)), processus: (mesure, pid) => {
    if (pid === 20 && ++mesures < 3) throw refusTransitoire('MESURE WINDOWS INDISPONIBLE : ETIMEDOUT')
    return mesure(pid)
  } })
  const r = b.reserver(); b.revendiquer(r)
  const nonGeres = [], ecoute = (raison) => nonGeres.push(raison?.message)
  process.on('unhandledRejection', ecoute)
  t.after(() => process.off('unhandledRejection', ecoute))
  const child = new EventEmitter(); child.pid = 20; child.exitCode = null; child.kill = () => true
  const fin = await b.sessions.superviser(r.carte.sessionId, { lancer: () => { setImmediate(() => child.emit('error', new Error('FILS EN ERREUR'))); return child }, lireRapport: () => assert.fail('rapport lu'), periodeMs: 1 })
  await new Promise((ok) => setImmediate(ok))
  assert.deepEqual(nonGeres, [])
  assert.equal(mesures, 3)
  assert.equal(fin.etat, 'nettoyage'); assert.match(fin.raison, /^SPAWN\/SUPERVISION : FILS EN ERREUR/)
})

test('#3150 contrôleur : une revendication écrite dont le retrait du bootstrap est refusé EPERM se rejoue jusqu’au pilotage', async (t) => {
  const b = banc(t), r = b.reserver(), id = r.carte.sessionId
  b.vivants.set(process.pid, identite(process.pid))
  writeFileSync(join(b.dossier, 'consigne.md'), 'faire')
  const bootstrap = join(b.dossier, `${id}.bootstrap`), vrai = fs.rmSync
  let retraits = 0, pilotages = 0
  t.mock.method(fs, 'rmSync', (p, ...reste) => { if (p === bootstrap && !retraits++) throw Object.assign(new Error(`EPERM: simulé, unlink '${p}'`), { code: 'EPERM' }); return vrai(p, ...reste) })
  t.after(() => t.mock.restoreAll())
  const rendu = await controleur({ dossier: b.dossier, id, hostPid: 30, sessions: b.sessions, piloter: async ({ carte }) => { pilotages++; return { pilote: carte.sessionId } }, ...horlogeFactice() })
  t.mock.restoreAll()
  assert.deepEqual(rendu, { pilote: id }); assert.equal(pilotages, 1); assert.equal(retraits, 2)
  const carte = b.sessions.lire(id)
  assert.equal(carte.etat, 'vivante'); assert.deepEqual(carte.controleur, identite(process.pid)); assert.deepEqual(carte.jobHost, identite(30))
  assert.equal(existsSync(bootstrap), false)
})

test('#3150 superviser, lecture initiale : une carte tenue se relit avant le lancement', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  const id = r.carte.sessionId, child = new EventEmitter(); child.pid = 20; child.kill = () => true
  let lancements = 0
  const restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), ['EBUSY'])
  const fin = await b.sessions.superviser(id, { lancer: () => { lancements++; b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null)); return child }, lireRapport: () => assert.fail('rapport lu'), periodeMs: 1 })
  assert.equal(restantes.length, 0); assert.equal(lancements, 1)
  assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.raison, undefined)
})

test('#3150 superviser, inscription de l’agent : une carte tenue se relit sans tuer l’agent', async (t) => {
  let restantes
  const b = banc(t, { processus: (mesure, pid) => { if (pid === 20 && !restantes) restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), ['EBUSY']); return mesure(pid) } })
  const r = b.reserver(); b.revendiquer(r); const id = r.carte.sessionId
  const child = new EventEmitter(); child.pid = 20; child.exitCode = null
  let kills = 0
  child.kill = () => { kills++; queueMicrotask(() => child.emit('exit', null, 'SIGTERM')); return true }
  const promesse = b.sessions.superviser(id, { lancer: () => child, lireRapport: () => assert.fail('rapport lu'), periodeMs: 1 })
  await new Promise((ok) => setTimeout(ok, 20))
  assert.equal(restantes.length, 0)
  assert.deepEqual(b.sessions.lire(id).agentProcessus, identite(20))
  b.vivants.delete(20); child.emit('exit', 0, null)
  const fin = await promesse
  assert.equal(kills, 0); assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.raison, undefined)
})

test('#3150 superviser, pointeur de diagnostic : une carte tenue se relit, une panne de mesure le conserve', async (t) => {
  for (const cas of ['tenue', 'panne']) {
    let restantes
    const b = banc(t, { processus: (mesure, pid) => { if (pid === 20 && cas === 'panne') throw new Error(`${prefixeDeRefus('panne')} MESURE WINDOWS INCOHÉRENTE`); return mesure(pid) } })
    const r = b.reserver(); b.revendiquer(r)
    const id = r.carte.sessionId, journal = join(b.dossier, 'journal-agent.log')
    const child = new EventEmitter(); child.pid = 20; child.exitCode = null
    child.kill = () => { b.vivants.delete(20); queueMicrotask(() => child.emit('exit', null, 'SIGTERM')); return true }
    const fin = await b.sessions.superviser(id, {
      lancer: () => {
        if (cas === 'tenue') { restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), ['EBUSY']); b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null)) }
        return child
      },
      apresLancement: () => b.sessions.muter(id, (c) => { c.journalDiagnostic = journal }),
      lireRapport: () => assert.fail('rapport lu'), periodeMs: 1,
    })
    t.mock.restoreAll()
    assert.equal(fin.journalDiagnostic, journal, cas)
    if (cas === 'tenue') { assert.equal(restantes.length, 0); assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.raison, undefined) }
    else assert.match(fin.raison, /^SPAWN\/SUPERVISION : .*MESURE WINDOWS INCOHÉRENTE/)
  }
})

test('#3150 superviser, sortie : une carte tenue à l’écriture de la sortie se relit, sans basculer en SPAWN/SUPERVISION', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex' }); b.revendiquer(r)
  const id = r.carte.sessionId, child = new EventEmitter(); child.pid = 20; child.kill = () => true
  const rapport = { sessionId: id, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
  let restantes
  const promesse = b.sessions.superviser(id, { lancer: () => child, lireRapport: () => { restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), ['EBUSY']); return rapport }, periodeMs: 1 })
  b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null))
  const fin = await promesse
  assert.equal(restantes.length, 0)
  assert.equal(fin.issueSortie, 'sortie'); assert.equal(fin.raison, undefined); assert.deepEqual(fin.rapport, rapport)
})

test('#3138 superviser, clôture : chaque lecture de la carte après la fin de l’agent, tenue une fois EBUSY, se relit et rend la sortie de référence', async (t) => {
  const scenarios = {
    'rapport Codex': { agent: 'codex', code: 0 },
    'cause de sortie sans reçu': { agent: 'codex', code: 9, sansRecu: true, cause: 'cause secondaire de sortie' },
    'lancement refusé': { agent: 'claude', lancementRefuse: true },
  }
  const champs = ({ etat, issueSortie, raison, raisonOrigine, observations, arret, codeAgent }) => ({ etat, issueSortie, raison, raisonOrigine, observations, arret, codeAgent })
  for (const [nom, s] of Object.entries(scenarios)) {
    await t.test(nom, async (t) => {
      const jouer = async (passe) => {
        const b = banc(t), r = b.reserver({ agent: s.agent }); b.revendiquer(r)
        const id = r.carte.sessionId, child = new EventEmitter(); child.pid = 20; child.kill = () => true
        if (s.sansRecu) rmSync(join(b.dossier, `${id}.sessionstart`))
        const rapport = { sessionId: id, ticket: 2461, worktree: b.dossier, atterrissage: null, resume: 'fait' }
        let restantes = []
        const armer = () => { if (passe !== undefined) restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), ['EBUSY'], { passe }) }
        const promesse = b.sessions.superviser(id, {
          lancer: () => { if (s.lancementRefuse) { armer(); throw new Error('spawn refusé') } return child },
          causeSortie: s.cause && (async () => s.cause), lireRapport: () => rapport, periodeMs: 1,
        })
        if (!s.lancementRefuse) { b.vivants.delete(20); setImmediate(() => { armer(); child.emit('exit', s.code, null) }) }
        const fin = await promesse
        t.mock.restoreAll()
        return { vu: { ...champs(fin), rapport: JSON.stringify(fin.rapport) === JSON.stringify(rapport) }, refusee: passe !== undefined && restantes.length === 0 }
      }
      const reference = (await jouer()).vu
      let relues = 0
      for (let passe = 0; passe < 20; passe++) {
        const { vu, refusee } = await jouer(passe)
        if (!refusee) break
        assert.deepEqual(vu, reference, `${nom} : lecture ${passe + 1} refusée`)
        relues++
      }
      assert.ok(relues > 0 && relues < 20, `${nom} : ${relues} lectures refusées`)
    })
  }
})

test('#3150 contrôleur, sortie : une carte tenue à la sortie d’un pilotage en panne se relit', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  const id = r.carte.sessionId
  writeFileSync(join(b.dossier, 'consigne.md'), 'faire')
  let restantes
  const rendu = await controleur({ dossier: b.dossier, id, hostPid: 30, sessions: { ...b.sessions, revendiquer: () => {} }, piloter: async () => {
    restantes = lecturesRefusees(t, join(b.dossier, `${id}.json`), ['EBUSY'])
    throw new Error(`${prefixeDeRefus('panne')} PILOTAGE ROMPU`)
  }, ...horlogeFactice() })
  assert.equal(restantes.length, 0)
  assert.equal(rendu.etat, 'nettoyage'); assert.match(rendu.raison, /PILOTAGE ROMPU/)
})

test('#3150 contrôleur : une consigne tenue se relit jusqu’au pilotage', async (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  const id = r.carte.sessionId, consigne = join(b.dossier, 'consigne.md')
  writeFileSync(consigne, 'faire')
  const restantes = lecturesRefusees(t, consigne, ['EBUSY'])
  const recues = []
  const rendu = await controleur({ dossier: b.dossier, id, hostPid: 30, sessions: { ...b.sessions, revendiquer: () => {} }, piloter: async (p) => { recues.push(p.consigne); return 'pilote' }, ...horlogeFactice() })
  assert.equal(restantes.length, 0); assert.equal(rendu, 'pilote'); assert.deepEqual(recues, ['faire'])
})

test('#3150 pilotage : un contexte de hook tenu se relit avant le spawn ; une purge tenue se rejoue, une purge en panne se signale panne', async (t) => {
  const b = banc(t), r = b.reserver({ agent: 'codex', executable: b.fichiers.codex }), id = r.carte.sessionId
  b.revendiquer(r)
  const rapport = join(b.dossier, `${id}.rapport`), recu = join(b.dossier, `${id}.sessionstart`)
  const restantes = lecturesRefusees(t, join(b.dossier, `${id}.hook-context`), ['EBUSY'])
  const ecrits = []
  t.mock.method(process.stderr, 'write', (morceau) => { ecrits.push(String(morceau)); return true })
  let ponts = 0, purgesTenues = 0
  const retirer = (fichier) => {
    if (fichier === rapport && ++purgesTenues <= 2) throw Object.assign(new Error('EBUSY: simulé'), { code: 'EBUSY' })
    if (fichier === recu) throw Object.assign(new Error('EIO: simulé'), { code: 'EIO' })
    rmSync(fichier, { force: true })
  }
  try {
    await piloterAgent({ sessions: b.sessions, dossier: b.dossier, carte: b.sessions.lire(id), consigne: 'faire', retirer, ...horlogeFactice(), pont: () => {
      ponts++
      const child = new EventEmitter(); child.pid = 20; child.kill = () => true
      b.vivants.delete(20); setImmediate(() => child.emit('exit', 0, null))
      return { child, cause: async () => '', journalDiagnostic: join(b.dossier, 'trace.log') }
    } })
  } finally { t.mock.restoreAll() }
  assert.equal(restantes.length, 0); assert.equal(ponts, 1)
  assert.equal(purgesTenues, 3)
  assert.deepEqual(ecrits.filter((e) => e.includes('PURGE IMPOSSIBLE')), [`[session] ${prefixeDeRefus('panne')} PURGE IMPOSSIBLE : ${recu} — EIO\n`])
})

test('#3150 diagnostic terminal : un témoin de fermeture tenu EBUSY reporte la transition sans purger, la suivante le constate', (t) => {
  const b = banc(t), r = b.reserver(); b.revendiquer(r)
  const id = r.carte.sessionId, signal = join(b.dossier, `${id}.terminal-close`)
  writeFileSync(signal, JSON.stringify({ sessionId: id, jobHost: identite(30) }))
  b.vivants.clear()
  const restantes = lecturesRefusees(t, signal, ['EBUSY'])
  assert.equal(b.sessions.lister().cartes[0].etat, 'vivante')
  assert.equal(restantes.length, 0); assert.equal(existsSync(signal), true)
  const c = b.sessions.lister().cartes[0]
  assert.equal(c.etat, 'echec-controle'); assert.equal(c.raison, 'terminal fermé'); assert.equal(existsSync(signal), false)
})

test('#3150 lireRapportDe : une lecture tenue est transitoire, une lecture en panne est une panne, une absence est RAPPORT ABSENT', (t) => {
  const b = banc(t), chemin = join(b.dossier, 'rapport.json')
  writeFileSync(chemin, '{}')
  lecturesRefusees(t, chemin, ['EBUSY', 'EIO'])
  assert.throws(() => lireRapportDe(chemin), (e) => refusSession(e).categorie === 'transitoire' && /LECTURE RAPPORT : EBUSY/.test(e.message))
  assert.throws(() => lireRapportDe(chemin), (e) => refusSession(e).categorie === 'panne' && /LECTURE RAPPORT : EIO/.test(e.message))
  assert.throws(() => lireRapportDe(join(b.dossier, 'absent.json')), (e) => refusSession(e).categorie === 'panne' && /RAPPORT ABSENT/.test(e.message))
})

function bancFinDeTour(t, pid = process.ppid) {
  const { racine: worktree } = instanceDeDepot({ commit: false })
  t.after(() => rmSync(worktree, { recursive: true, force: true }))
  const dossier = dossierSessions(join(worktree, '.git'))
  const inventaire = () => mesurerProcessusWorktrees({ identites: true, timeout: 5000 }).processus
  const sessions = creerSessions({ dossier, inventaire })
  const consigne = join(worktree, 'brief.md')
  const reservation = sessions.reserver({
    worktree, racine: worktree, agent: 'claude', ticket: 3261, nom: 'stop',
    consigne, branche: 'test', head: 'a'.repeat(40), hooks: hooksBanc.claude,
  })
  const id = reservation.carte.sessionId
  sessions.revendiquer(id, reservation.nonce, { controleurPid: process.pid, jobHostPid: process.ppid })
  sessions.agentDemarre(id, inventaire().find((p) => p.pid === pid))
  const contexte = JSON.parse(readFileSync(join(dossier, `${id}.hook-context`), 'utf8'))
  const { chemin, ...identiteRecu } = contexte
  writeFileSync(chemin, JSON.stringify({ ...identiteRecu, version: 1, date: reservation.carte.date, nativeSessionId: 'native-banc' }))
  const env = { WFRP_SESSION_START: Buffer.from(JSON.stringify(contexte)).toString('base64'), CLAUDE_PROJECT_DIR: worktree }
  return { id, sessions, worktree, env, journal: join(dossier, `${id}.claude.jsonl`) }
}
const STOP_DU_BANC = { hook_event_name: 'Stop', session_id: 'native-banc', transcript_path: 'transcripts/native-banc.jsonl' }
const INACTIF_DU_BANC = { type: 'inactif', etat: 'inactif', transcript: STOP_DU_BANC.transcript_path }
const stdinDe = (entree) => Readable.from([JSON.stringify(entree)])
const HOOK_FIN_DE_TOUR = fileURLToPath(new URL('../hooks/fin-de-tour.mjs', import.meta.url))

test('#3261 hook Stop : la fin de tour de la session inscrite s’ajoute à son journal ; autre session, SubagentStop, hors inscription : rien', async (t) => {
  const { id, env, journal } = bancFinDeTour(t)
  for (const entree of [{ ...STOP_DU_BANC, session_id: 'native-autre' }, { ...STOP_DU_BANC, hook_event_name: 'SubagentStop' }]) assert.equal(await finDeTour({ env, stdin: stdinDe(entree) }), null, JSON.stringify(entree))
  assert.equal(existsSync(journal), false)
  const premiere = await finDeTour({ env, stdin: stdinDe(STOP_DU_BANC) }), seconde = await finDeTour({ env, stdin: stdinDe(STOP_DU_BANC) })
  assert.deepEqual([premiere, seconde], [1, 2].map((seq) => ({ sessionId: id, seq, curseur: seq, ...INACTIF_DU_BANC })))
  const { transcript_path: _transcript, ...sansTranscript } = STOP_DU_BANC
  for (const entree of [sansTranscript, { ...STOP_DU_BANC, transcript_path: '' }, { ...STOP_DU_BANC, transcript_path: 7 }]) {
    const t = await finDeTour({ env, stdin: stdinDe(entree) })
    assert.deepEqual(t, { sessionId: id, seq: t.seq, curseur: t.seq, type: 'inactif', etat: 'inactif' }, JSON.stringify(entree))
  }
  assert.deepEqual(readFileSync(journal, 'utf8').trim().split('\n').map((l) => JSON.parse(l).transition).slice(0, 2), [premiere, seconde])
  assert.equal(await finDeTour({ env: {}, stdin: new Readable({ read() { assert.fail('stdin lu hors session inscrite') } }) }), null)
})

test('#3261 lireTransitions : une dernière ligne en cours d’écriture, sans saut de ligne final, est ignorée ; une ligne terminée invalide est une panne', (t) => {
  const b = banc(t), journal = join(b.dossier, 'session.claude.jsonl')
  const transitions = [1, 2].map(() => ajouterTransition(journal, 'session', 'inactif', { etat: 'inactif' }))
  appendFileSync(journal, '{"transition":{"sessionId":"sess')
  assert.deepEqual(lireTransitions(journal, 'session'), transitions)
  appendFileSync(journal, '\n')
  assert.throws(() => lireTransitions(journal, 'session'), (e) => refusSession(e).categorie === 'panne' && /Journal de session illisible/.test(e.message))
})

test('#3261 hook Stop, processus réel : hors session inscrite il sort seul, stdin ouvert ; inscrit, il écrit la transition', async (t) => {
  const env = { ...process.env }; delete env.WFRP_SESSION_START
  const debut = Date.now(), enfant = spawn(process.execPath, [HOOK_FIN_DE_TOUR], { env, stdio: ['pipe', 'pipe', 'pipe'] })
  t.after(() => { enfant.stdin.destroy(); enfant.kill() })
  let sortie = ''
  enfant.stdout.on('data', (d) => { sortie += d }); enfant.stderr.on('data', (d) => { sortie += d })
  const fin = await Promise.race([once(enfant, 'close'), delai(2_000).then(() => ['encore vivant'])])
  assert.deepEqual([fin[0], sortie], [0, ''])
  assert.ok(Date.now() - debut < 2_000, `${Date.now() - debut} ms`)
  const inscrit = bancFinDeTour(t, process.pid)
  const vu = spawnSync(process.execPath, [HOOK_FIN_DE_TOUR], { env: { ...env, ...inscrit.env }, cwd: inscrit.worktree, input: JSON.stringify(STOP_DU_BANC), encoding: 'utf8', timeout: 20_000 })
  assert.deepEqual([vu.status, vu.stdout, vu.stderr], [0, '', ''])
  assert.deepEqual(readFileSync(inscrit.journal, 'utf8').trim().split('\n').map((l) => JSON.parse(l).transition), [{ sessionId: inscrit.id, seq: 1, curseur: 1, ...INACTIF_DU_BANC }])
})

test('#3261 attendre Claude : la fin de tour est rendue comme celle de Codex, curseur compris ; carte fermée : sortie', async (t) => {
  const b = bancFinDeTour(t), { id, env } = b
  assert.equal((await b.sessions.attendre(id, { timeoutMs: 100 })).etat, 'indeterminee')
  const fin = await finDeTour({ env, stdin: stdinDe(STOP_DU_BANC) })
  assert.deepEqual(await b.sessions.attendre(id, { timeoutMs: 100 }), fin)
  assert.deepEqual([fin.type, fin.seq, fin.curseur], ['inactif', 1, 1])
  assert.deepEqual(await b.sessions.attendre(id, { timeoutMs: 100, depuis: 0 }), fin)
  assert.equal((await b.sessions.attendre(id, { timeoutMs: 100, depuis: 1 })).etat, 'indeterminee')
  assert.deepEqual(await attendreSuivi(b.sessions, id, { timeoutMs: 1_000, depuis: 0 }, { parentVivant: () => true }), fin)
  b.sessions.muter(id, (c) => { c.etat = 'fermee'; c.issueSortie = 'sortie' })
  assert.equal((await b.sessions.attendre(id, { timeoutMs: 100 })).etat, 'sortie')
})

test('#3261 attendreSuivi borné : à l’échéance, ATTENTE TIMEOUT et sortie ; chaque attente reçoit au plus le temps restant', { timeout: 10_000 }, async () => {
  for (const variante of ['indeterminee', 'BORNE_IPC_CODEX']) {
    const { horloge, dormir } = horlogeFactice(), recus = [], carte = { etat: 'vivante' }, timeoutMs = 1_000, pas = 300
    const sessions = {
      etat: () => carte,
      attendre: async (_cible, o) => {
        recus.push({ timeoutMs: o.timeoutMs, restant: timeoutMs - horloge() })
        await dormir(Math.min(pas, o.timeoutMs))
        await new Promise(setImmediate)
        if (variante === 'BORNE_IPC_CODEX') throw Object.assign(new Error('borne'), { code: 'BORNE_IPC_CODEX' })
        return { type: 'aucune', etat: 'indeterminee', curseur: 0 }
      },
    }
    assert.deepEqual(await attendreSuivi(sessions, 'cible', { timeoutMs, depuis: 0 }, { parentVivant: () => true, horloge, dormir }), { etat: 'indeterminee', raison: 'ATTENTE TIMEOUT', carte }, variante)
    assert.ok(horloge() <= timeoutMs + pas, `${variante} : ${horloge()} ms`)
    assert.ok(recus.length > 1 && recus.every((x) => x.timeoutMs <= Math.max(1, x.restant)), `${variante} : ${JSON.stringify(recus)}`)
  }
})
