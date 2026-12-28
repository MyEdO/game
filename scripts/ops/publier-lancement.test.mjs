// Le détachement du train : lancement par plateforme, filet de l'enfant et priorité.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { constants, tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { EventEmitter } from 'node:events'
import { createServer } from 'node:net'
import { ABAISSER_PRIORITE, citerArgv, lancerDetache } from '../guards/lib/lancerDetache.mjs'
import {
  CODE_ARRET_MOTEUR,
  ENV_LANCEMENT,
  envDeLancement,
  idDeRun,
  lancementDe,
  filetDuTrainEnfant,
  ligneDeDetachement,
  cheminDeTrace,
} from './publicationDonnee.mjs'
import { LANCEMENT_DU_RUN } from './publierDeBanc.mjs'

test('ligneDeDetachement : la trace MACHINE que le parent laisse dans le log', () => {
  assert.equal(
    ligneDeDetachement({ pid: 4242, log: '/c/.cache/publication/chantier_1736-publier.log', args: ['--reprendre'] }),
    '[publier] détaché — pid=4242 log=/c/.cache/publication/chantier_1736-publier.log args=--reprendre\n',
  )
  assert.equal(ligneDeDetachement({ pid: 7, log: 'x.log', args: [] }), '[publier] détaché — pid=7 log=x.log args=\n')
})

test('citerArgv : un token que `CommandLineToArgvW` relit comme UN argument', () => {
  // Contrat : TOUJOURS entouré de guillemets — un token unique, quelles que soient ses espaces.
  assert.equal(citerArgv('--reprendre'), '"--reprendre"')
  assert.equal(citerArgv('arg avec espace'), '"arg avec espace"')
  assert.equal(citerArgv('/dossier avec espace/publier.mjs'), '"/dossier avec espace/publier.mjs"')
  // Guillemet interne : échappé par un backslash.
  assert.equal(citerArgv('dit "oui"'), '"dit \\"oui\\""')
  // Backslashes AVANT un guillemet : doublés, sinon ils échapperaient le guillemet.
  assert.equal(citerArgv('a\\\\"b'), '"a\\\\\\\\\\"b"')
  // Backslash FINAL : doublé, sinon il échapperait le guillemet fermant du token.
  assert.equal(citerArgv('dep\\'), '"dep\\\\"')
  // L'apostrophe n'est PAS l'affaire de Win32 : elle traverse (c'est la citation PowerShell qui la double).
  assert.equal(citerArgv("d'ops"), '"d\'ops"')
})

const LANCEMENT = { script: '/dep/scripts/ops/publier.mjs', args: ['--reprendre'], cwd: '/dep', fdLog: 9, node: '/bin/node' }

/** #2603 */
const PRECHARGE = ABAISSER_PRIORITE.map(citerArgv).join(' ')

test('lancerDetache : sous win32, console cachée et données séparées du programme PowerShell', () => {
  let capture
  const pid = lancerDetache({...LANCEMENT, plateforme:'win32',envSupplementaire:{WFRP_PUBLIER_ENFANT:'1'},executerSync:(exe,args,options)=>{
    capture={exe,args,options}
    return {status:0,stdout:'{"ReturnValue":0,"ProcessId":4242}'}
  }})
  assert.equal(pid,4242)
  assert.equal(capture.exe,'powershell.exe')
  assert.equal(capture.options.windowsHide,true)
  assert.ok(JSON.parse(capture.options.input).environment.includes('WFRP_PUBLIER_ENFANT=1'))
  const donnees=JSON.parse(capture.options.input)
  assert.equal(donnees.commande, ['"/bin/node"',PRECHARGE,'"/dep/scripts/ops/publier.mjs"','"--reprendre"'].join(' '))
  assert.equal(donnees.cwd,'/dep')
})

for (const script of ["/dep d'ops/publier.mjs", '/dep/dossier avec espace/publier.mjs']) {
  test('lancerDetache : chemin transmis en JSON et cité Win32 '+script,()=>{
    lancerDetache({...LANCEMENT,script,plateforme:'win32',executerSync:(_exe,_args,options)=>{
      assert.ok(JSON.parse(options.input).commande.includes(citerArgv(script)))
      return {status:0,stdout:'{"ReturnValue":0,"ProcessId":7}'}
    }})
  })
}

test('lancerDetache : PID illisible reste indéterminé',()=>assert.throws(
  ()=>lancerDetache({...LANCEMENT,plateforme:'win32',executerSync:()=>({status:0,stdout:''})}), /EINDETERMINE/
))

test('lancerDetache : hors win32, le détachement reste `detached` + le fd du journal en stdio', () => {
  const appels = []
  const pid = lancerDetache({
    ...LANCEMENT,
    plateforme: 'linux',
    envSupplementaire: { WFRP_PUBLIER_ENFANT: '1' },
    detacher: (exe, args, options) => {
      appels.push({ exe, args, options })
      return { pid: 31, unref: () => appels.push('unref') }
    },
    executerSync: () => assert.fail('hors win32, aucun intermédiaire : le détachement est celui de libuv'),
  })
  assert.equal(pid, 31)
  assert.equal(appels[0].exe, '/bin/node')
  assert.deepEqual(appels[0].args, [...ABAISSER_PRIORITE, '/dep/scripts/ops/publier.mjs', '--reprendre'])
  assert.equal(appels[0].options.detached, true)
  assert.deepEqual(appels[0].options.stdio, ['ignore', 9, 9])
  assert.equal(appels[0].options.env.WFRP_PUBLIER_ENFANT, '1')
  assert.equal(appels[1], 'unref')
})

const processusFactice = () => {
  const branches = {}
  const sorties = []
  return { branches, sorties, on: (nom, f) => { branches[nom] = f }, exit: (code) => sorties.push(code) }
}

test('filetDuTrainEnfant : la chute d’un train détaché va dans la trace de son run, puis DANS son log, avec sa ligne PUBLICATION', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'publier-filet-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const log = join(dossier, 'chantier_1784.log')
  const processus = processusFactice()
  const ecrits = []
  filetDuTrainEnfant({ chemin: log, run: '1784-1790000000000', processus, ecrire: (chemin, texte) => ecrits.push({ chemin, texte }) })
  assert.deepEqual(Object.keys(processus.branches).sort(), ['uncaughtException', 'unhandledRejection'])

  const boum = new Error('ENOENT: dossier de journal introuvable')
  boum.stack = 'Error: ENOENT: dossier de journal introuvable\n    at main (publier.mjs:1)'
  processus.branches.uncaughtException(boum)
  assert.equal(ecrits.length, 2)
  assert.equal(ecrits[0].chemin, cheminDeTrace(dossier, '1784-1790000000000'))
  assert.deepEqual(JSON.parse(ecrits[0].texte), { run: '1784-1790000000000', verdict: { etat: 'rouge', etape: 'moteur', raison: boum.stack } })
  assert.equal(ecrits[1].chemin, log)
  assert.match(ecrits[1].texte, /^\[publier\] ARRÊT INATTENDU hors train : Error: ENOENT/)
  assert.match(ecrits[1].texte, /at main \(publier\.mjs:1\)/)
  assert.match(ecrits[1].texte, /\nPUBLICATION: rouge moteur — Error: ENOENT: dossier de journal introuvable\n$/)
  assert.deepEqual(processus.sorties, [CODE_ARRET_MOTEUR])
})

test('filetDuTrainEnfant : une promesse rompue tombe par le MÊME filet', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'publier-filet-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const log = join(dossier, 'x.log')
  const processus = processusFactice()
  const ecrits = []
  filetDuTrainEnfant({ chemin: log, run: '1784-1790000000000', processus, ecrire: (chemin, texte) => ecrits.push({ chemin, texte }) })
  processus.branches.unhandledRejection('rupture nue')
  assert.equal(ecrits[1].chemin, log)
  assert.match(ecrits[1].texte, /ARRÊT INATTENDU hors train : rupture nue\nPUBLICATION: rouge moteur — rupture nue\n/)
  assert.deepEqual(processus.sorties, [CODE_ARRET_MOTEUR])
})

test('lancerDetache (#2603) : aucun jeton de verrou `WFRP_VERROU_*` ne passe au détaché, ni hérité ni supplémentaire, sur les deux plateformes', () => {
  const avant = process.env.WFRP_VERROU_HERITE
  process.env.WFRP_VERROU_HERITE = 'jeton'
  try {
    const envs = []
    const supplementaire = { WFRP_VERROU_SUPPLEMENTAIRE: 'jeton', WFRP_PUBLIER_ENFANT: '1' }
    lancerDetache({ ...LANCEMENT, plateforme: 'linux', envSupplementaire: supplementaire, detacher: (_n, _a, o) => { envs.push(o.env); return { pid: 1, unref: () => {} } } })
    lancerDetache({ ...LANCEMENT, plateforme: 'win32', envSupplementaire: supplementaire, executerSync: (_e, _a, o) => {
      assert.deepEqual(Object.keys(o.env).filter((cle) => cle.startsWith('WFRP_VERROU_')), [])
      assert.equal(o.env.WFRP_PUBLIER_ENFANT, process.env.WFRP_PUBLIER_ENFANT)
      envs.push(Object.fromEntries(JSON.parse(o.input).environment.map((ligne) => {
        const index = ligne.indexOf('=')
        return [ligne.slice(0, index), ligne.slice(index + 1)]
      })))
      return { status: 0, stdout: '{"ReturnValue":0,"ProcessId":7}' }
    } })
    for (const env of envs) {
      assert.deepEqual(Object.keys(env).filter((cle) => cle.startsWith('WFRP_VERROU_')), [])
      assert.equal(env.WFRP_PUBLIER_ENFANT, '1')
    }
  } finally {
    if (avant === undefined) delete process.env.WFRP_VERROU_HERITE
    else process.env.WFRP_VERROU_HERITE = avant
  }
})

test('lancerDetache (#2603) : le préchargement RÉEL abaisse le processus en BelowNormal', () => {
  const vu = spawnSync(process.execPath, [...ABAISSER_PRIORITE, '-e', 'process.stdout.write(String(require("node:os").getPriority()))'], { encoding: 'utf8' })
  assert.equal(vu.status, 0, vu.stderr)
  assert.equal(Number(vu.stdout), constants.priority.PRIORITY_BELOW_NORMAL)
})

test('lancerDetache (#2603) : tuer le parent tue son enfant NON détaché, jamais ses détachés (deux branches)', {
  skip: process.platform !== 'win32' && 'win32 seulement : sous POSIX, tuer un parent laisse vivre ses enfants, détachés ou non — le contraste ne s’y observe pas',
}, async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'detache-survit-'))
  const dormeur = join(dossier, 'dormeur.mjs')
  const canal = '\\\\.\\pipe\\' + basename(dossier)
  writeFileSync(dormeur, `import { connect } from 'node:net'
const lien = connect(${JSON.stringify(canal)}, () => lien.write(process.pid + '\\n'))
lien.on('data', (texte) => { if (String(texte).startsWith('ping')) lien.write('pong\\n'); else process.exit(0) })
lien.on('close', () => process.exit(0))
lien.on('error', () => process.exit(1))
`)
  const liens = new Map()
  const connexions = new EventEmitter()
  const serveur = createServer((lien) => {
    let lu = ''
    const vu = { lien, ferme: new Promise((ok) => lien.once('close', ok)) }
    lien.setEncoding('utf8')
    const inscrire = (texte) => {
      lu += texte
      if (!lu.endsWith('\n')) return
      lien.off('data', inscrire)
      liens.set(Number(lu), vu)
      connexions.emit('lien')
    }
    lien.on('data', inscrire)
  })
  const repond = ({ lien, ferme }) => new Promise((ok) => {
    lien.once('data', () => ok('pong'))
    ferme.then(() => ok('mort'))
    lien.write('ping\n')
  })
  const bornee = (attente, motif) => new Promise((ok, non) => {
    AbortSignal.timeout(10_000).addEventListener('abort', () => non(new Error(motif)), { once: true })
    attente.then(ok, non)
  })
  const erreurs = []
  let parent, fin
  try {
    await new Promise((ok, non) => { serveur.once('error', non); serveur.listen(canal, ok) })
    parent = spawn(process.execPath, ['--input-type=module', '-e', `
import { openSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { lancerDetache } from ${JSON.stringify(new URL('../guards/lib/lancerDetache.mjs', import.meta.url).href)}
const script = ${JSON.stringify(dormeur)}, cwd = process.cwd()
const enfant = spawn(process.execPath, [script], { stdio: 'ignore' })
const fdLog = openSync(${JSON.stringify(join(dossier, 'detache.log'))}, 'a')
const posix = lancerDetache({ script, args: [], cwd, fdLog, plateforme: 'linux' })
const win32 = lancerDetache({ script, args: [], cwd, fdLog })
process.stdout.write(JSON.stringify({ enfant: enfant.pid, posix, win32 }))
process.stdin.on('end', () => process.exit(0)).resume()
`], { stdio: ['pipe', 'pipe', 'inherit'] })
    fin = new Promise((ok) => parent.once('exit', ok))
    const pids = await bornee(new Promise((ok, ko) => {
      let lu = ''
      parent.stdout.on('data', (b) => {
        lu += b
        if (lu.endsWith('}')) ok(JSON.parse(lu))
      })
      parent.once('exit', (code) => ko(new Error(`parent sorti (${code}) avant ses pids`)))
    }), 'pids du parent absents')
    await bornee(new Promise((ok) => {
      const voir = () => { if (Object.values(pids).every((pid) => liens.has(pid))) { connexions.off('lien', voir); ok() } }
      connexions.on('lien', voir)
      voir()
    }), 'dormeurs non connectés : ' + JSON.stringify(pids))
    parent.kill('SIGKILL')
    await fin
    await bornee(liens.get(pids.enfant).ferme, 'l’enfant non détaché survit à son parent')
    for (const [nom, motif] of [['posix', 'le détaché par `spawn({ detached: true })` survit'], ['win32', 'le détaché par `Start-Process` survit']])
      assert.equal(await bornee(repond(liens.get(pids[nom])), motif), 'pong', motif)
  } catch (cause) { erreurs.push(cause) }
  try {
    if (parent && parent.exitCode === null && parent.signalCode === null) parent.kill('SIGKILL')
    for (const { lien } of liens.values()) lien.end('fin\n')
    await bornee(Promise.all([fin, ...[...liens.values()].map((vu) => vu.ferme)]), 'clôture des dormeurs non confirmée ; dossier conservé : ' + dossier)
    rmSync(dossier, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  } catch (cause) { erreurs.push(cause) }
  finally { serveur.close() }
  if (erreurs.length > 1) throw new AggregateError(erreurs, erreurs.map((e) => e.message).join(' ; '))
  if (erreurs.length) throw erreurs[0]
})

test('lancement : le parent de `--detache` et l’enfant nomment le MÊME run', () => {
  const env = { ...process.env, ...envDeLancement(LANCEMENT_DU_RUN) }
  assert.deepEqual(Object.keys(envDeLancement(LANCEMENT_DU_RUN)), [ENV_LANCEMENT])
  // L'enfant (pid 4242, celui que le parent reçoit de `lancerDetache`) relit le lancement du parent.
  assert.equal(idDeRun({ pid: 4242, lancement: lancementDe(env, () => 0) }), idDeRun({ pid: 4242, lancement: LANCEMENT_DU_RUN }))
  // Un run direct, sans parent, prend l'instant présent.
  assert.equal(lancementDe({}, () => 99), 99)
  assert.equal(lancementDe({ [ENV_LANCEMENT]: 'x' }, () => 99), 99)
  // `lancerDetache` passe cet environnement à l'enfant.
  let vuEnv = null
  lancerDetache({
    script: 's.mjs', args: [], cwd: '.', fdLog: 'ignore', plateforme: 'linux', envSupplementaire: envDeLancement(LANCEMENT_DU_RUN),
    detacher: (_n, _a, o) => {
      vuEnv = o.env
      return { pid: 4242, unref: () => {} }
    },
  })
  assert.equal(lancementDe(vuEnv), LANCEMENT_DU_RUN)
})
