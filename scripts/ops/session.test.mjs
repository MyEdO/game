import test from 'node:test'
import { createServer } from 'node:net'
import { veillerCodex } from './session-codex.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { mkdirSync, rmSync, readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { once } from 'node:events'
import { Readable } from 'node:stream'
import { spawnSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { syncBuiltinESMExports } from 'node:module'
import { setTimeout as delai } from 'node:timers/promises'
import { creerSessions, envAgent, planAgent, validerRapport, lireJsonc, lirePolitique, piloterAgent, annexeDe } from './session-runtime.mjs'
import { racineDuCwd } from './cachePromptDonnee.mjs'
import { refusSession } from './session-rejeu.mjs'
import { lancerSession, optionsSession, commandeSession, argsTerminal, outilsSession, attendreSuivi } from './session.mjs'
import { dossierSessions } from './session-carte.mjs'
import { instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { mesurerProcessusWorktrees } from '../guards/lib/processusWorktrees.mjs'
import { finDeTour } from '../hooks/fin-de-tour.mjs'
import { ajouterTransition, lireTransitions } from './session-transitions.mjs'
import { prefixeDeRefus } from '../guards/lib/categorieDeRefus.mjs'
import { choisirCodex } from './session-version.mjs'
import { projeter, surfaceDe } from '../hooks/repartition.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { banc, hooksBanc, horlogeFactice, identite, racineScripts } from './session.testkit.mjs'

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
