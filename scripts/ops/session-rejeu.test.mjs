/** Un refus transitoire se rejoue ; la supervision d'une session Codex. MyEdO/game#3150 */
import test from 'node:test'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  validerRapport,
  lirePolitique,
  contratCodex,
  consigneAgent,
  lancerAgent,
  lireRapportDe,
  validateurDeSchema,
  piloterAgent,
  controleur,
} from './session-runtime.mjs'
import { rejouer, refusSession } from './session-rejeu.mjs'
import { lancerSession } from './session.mjs'
import { estPidVivantDepuis } from '../guards/lib/pid.mjs'
import { IDENTITE_MESUREE } from '../test/identiteMesuree.mjs'
import { prefixeDeRefus } from '../guards/lib/categorieDeRefus.mjs'
import { banc, hooksBanc, horlogeFactice, identite } from './session.testkit.mjs'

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
