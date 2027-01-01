/** La requête native du superviseur, et la supervision imbriquée. MyEdO/game#2586 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { superviserProcessus, lancerProcessusSupervise } from './superviserProcessus.mjs'
import { mesurerArbreProcessus } from './arbreProcessus.mjs'
import { bancSupervision, jouerPilote } from './superviserProcessus.testkit.mjs'

test('#2586 requête native : une clôture publiée sans réponse lève FERMETURE avant l’échéance de la requête', { timeout: 15000 }, async (t) => {
  const b = bancSupervision(t)
  const atomique = new URL('./ecritureJsonAtomique.mjs', import.meta.url).href
  const lister = new URL('./lister.mjs', import.meta.url).href
  const superviseur = new URL('./superviserProcessus.mjs', import.meta.url).href
  const hoteFixture = b.script('hote-cloture-sans-reponse', `
import { spawn } from 'node:child_process'
import { connect } from 'node:net'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ecrireJsonAtomique, publierJsonSiAbsent } from ${JSON.stringify(atomique)}
import { listerDossier } from ${JSON.stringify(lister)}
const [adresse, jeton, dossier] = process.argv.slice(2)
const configuration = JSON.parse(readFileSync(join(dossier, 'configuration.json'), 'utf8'))
const canal = connect(adresse); canal.setEncoding('utf8')
canal.once('connect', () => canal.write(JSON.stringify({type:'pret',jeton})+'\\n'))
let tampon = ''; let lance = false
canal.on('data', (d) => {
  tampon += d
  if (lance || !tampon.includes('\\n')) return
  lance = true
  const enfant = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {stdio:'ignore'})
  enfant.once('spawn', () => canal.write(JSON.stringify({type:'cible',pid:enfant.pid,instanceCible:'fixture-cloture'})+'\\n'))
  const veille = setInterval(() => {
    if (!listerDossier(join(dossier, 'requetes')).some((nom) => nom.endsWith('.json'))) return
    clearInterval(veille)
    publierJsonSiAbsent(join(dossier, 'cloture.json'), {version:1,generation:configuration.generation,echeance:Date.now()+configuration.delaiArretMs})
    enfant.kill()
  }, 5)
  enfant.once('close', (status, signal) => {
    const cloture = JSON.parse(readFileSync(join(dossier, 'cloture.json'), 'utf8'))
    ecrireJsonAtomique(join(dossier, 'certificat.json'), {version:1,generation:configuration.generation,methode:process.platform==='win32'?'job-windows':'subreaper-linux',zero:true,echeance:cloture.echeance,erreurs:[]})
    canal.end(JSON.stringify({type:'resultat',instanceCible:'fixture-cloture',resultat:{status,signal,pid:enfant.pid}})+'\\n', () => process.exit(0))
  })
})
`)
  const pilote = b.script('pilote-cloture-sans-reponse', `
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
const spawn = childProcess.spawn
let hote
childProcess.spawn = (_commande, args, options) => {
  const windows = args.includes('-ControlDirectory')
  const dossier = windows ? args[args.indexOf('-ControlDirectory')+1] : args[6]
  const commandeWorker = windows ? /"([^"]+)" "([^"]+)"$/.exec(args[args.indexOf('-CommandLine')+1]) : null
  const adresseIPC = windows ? commandeWorker[1] : args[4]
  const jeton = windows ? commandeWorker[2] : args[5]
  hote = spawn(process.execPath, [${JSON.stringify(hoteFixture)}, adresseIPC, jeton, dossier], options)
  return hote
}
syncBuiltinESMExports()
const { lancerProcessusSupervise } = await import(${JSON.stringify(superviseur)})
const { controle } = await lancerProcessusSupervise(process.execPath, ['--version'], {delaiArretMs:2000})
hote.stdin.end(); hote.stdout.resume(); hote.stderr.resume()
await controle.pret
const debut = Date.now()
let cause
try { controle.mesurerDomaine({ timeout: 5000 }) } catch (e) { cause = e }
const duree = Date.now() - debut
assert.equal(controle.estFermeture(cause), true, cause?.code + ' : ' + cause?.message)
assert.ok(duree < 5000, duree + ' ms')
const fin = await controle.fin
assert.equal(fin.arret.etat, 'mort', JSON.stringify(fin))
await controle.finPhysique
`)
  await jouerPilote(b, pilote)
})

test('#2586 refus avant l’hôte : un signal déjà annulé rejette avec hoteLance false', async () => {
  const annulation = new AbortController()
  annulation.abort()
  await assert.rejects(lancerProcessusSupervise(process.execPath, ['--version'], { signal: annulation.signal }),
    (e) => e.code === 'ABORT_ERR' && e.hoteLance === false)
})

test('#2586 refus après l’hôte : une panne qui suit le spawn rejette avec hoteLance true', { timeout: 20000 }, async (t) => {
  const b = bancSupervision(t)
  const superviseur = new URL('./superviserProcessus.mjs', import.meta.url).href
  const pilote = b.script('pilote-refus-apres-hote', `
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
const spawn = childProcess.spawn
childProcess.spawn = (_commande, _args, options) => {
  const hote = spawn(process.execPath, ['-e', 'setTimeout(()=>{},200)'], { ...options, stdio: 'ignore' })
  const once = hote.once.bind(hote)
  hote.once = (...args) => { once(...args); throw Object.assign(new Error('panne après lancement'), { code: 'EPANNE' }) }
  return hote
}
syncBuiltinESMExports()
const { lancerProcessusSupervise } = await import(${JSON.stringify(superviseur)})
await assert.rejects(lancerProcessusSupervise(process.execPath, ['--version'], { delaiArretMs: 2000 }),
  (e) => e.code === 'EPANNE' && e.hoteLance === true)
`)
  await jouerPilote(b, pilote)
})

test('#2586 requête native : une réponse tenue sans partage par un tiers se relit sous l’échéance de la requête', { skip: process.platform !== 'win32', timeout: 30000 }, async (t) => {
  const b = bancSupervision(t)
  const atomique = new URL('./ecritureJsonAtomique.mjs', import.meta.url).href
  const lister = new URL('./lister.mjs', import.meta.url).href
  const superviseur = new URL('./superviserProcessus.mjs', import.meta.url).href
  const hoteFixture = b.script('hote-reponse-tenue', `
import { spawn, spawnSync } from 'node:child_process'
import { connect } from 'node:net'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ecrireJsonAtomique } from ${JSON.stringify(atomique)}
import { listerDossier } from ${JSON.stringify(lister)}
const NL = String.fromCharCode(10)
const [adresse, jeton, dossier] = process.argv.slice(2)
const configuration = JSON.parse(readFileSync(join(dossier, 'configuration.json'), 'utf8'))
const canal = connect(adresse); canal.setEncoding('utf8')
canal.once('connect', () => canal.write(JSON.stringify({type:'pret',jeton})+NL))
let tampon = ''; let lance = false
canal.on('data', (d) => {
  tampon += d
  if (lance || !tampon.includes(NL)) return
  lance = true
  const enfant = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {stdio:'ignore'})
  enfant.once('spawn', () => canal.write(JSON.stringify({type:'cible',pid:enfant.pid,instanceCible:'fixture-reponse-tenue'})+NL))
  let repondu = false
  const veille = setInterval(() => {
    if (existsSync(join(dossier, 'cloture.json'))) { clearInterval(veille); enfant.kill(); return }
    if (repondu) return
    const nom = listerDossier(join(dossier, 'requetes')).find((n) => n.endsWith('.json'))
    if (!nom) return
    repondu = true
    const requete = JSON.parse(readFileSync(join(dossier, 'requetes', nom), 'utf8'))
    const reponse = join(dossier, 'reponses', requete.id + '.json')
    const temporaire = reponse + '.tenu'
    writeFileSync(temporaire, JSON.stringify({version:1,generation:configuration.generation,id:requete.id,ok:true,vue:{processus:[],metriqueMemoire:'fixture'}}))
    spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "$h=[IO.File]::Open('" + temporaire + "','Open','Read','Delete'); [IO.File]::Move('" + temporaire + "','" + reponse + "'); Start-Sleep -Milliseconds 1500; $h.Close()"],
      {stdio:'ignore', windowsHide:true, timeout:20000})
  }, 5)
  enfant.once('close', (status, signal) => {
    const cloture = JSON.parse(readFileSync(join(dossier, 'cloture.json'), 'utf8'))
    ecrireJsonAtomique(join(dossier, 'certificat.json'), {version:1,generation:configuration.generation,methode:'job-windows',zero:true,echeance:cloture.echeance,erreurs:[]})
    canal.end(JSON.stringify({type:'resultat',instanceCible:'fixture-reponse-tenue',resultat:{status,signal,pid:enfant.pid}})+NL, () => process.exit(0))
  })
})
`)
  const pilote = b.script('pilote-reponse-tenue', `
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
const spawn = childProcess.spawn
let hote
childProcess.spawn = (_commande, args, options) => {
  const dossier = args[args.indexOf('-ControlDirectory')+1]
  const commandeWorker = /"([^"]+)" "([^"]+)"$/.exec(args[args.indexOf('-CommandLine')+1])
  hote = spawn(process.execPath, [${JSON.stringify(hoteFixture)}, commandeWorker[1], commandeWorker[2], dossier], options)
  return hote
}
syncBuiltinESMExports()
const { lancerProcessusSupervise } = await import(${JSON.stringify(superviseur)})
const { controle } = await lancerProcessusSupervise(process.execPath, ['--version'], {delaiArretMs:2000})
hote.stdin.end(); hote.stdout.resume(); hote.stderr.resume()
await controle.pret
const vue = controle.mesurerDomaine({ timeout: 15000 })
assert.equal(vue.metriqueMemoire, 'fixture')
controle.demanderArret()
await controle.fin
await controle.finPhysique
`)
  await jouerPilote(b, pilote)
})

test('#2586 refus après l’hôte : des écouteurs de l’hôte qui lèvent rejettent sans attendre une fermeture jamais écoutée', { timeout: 20000 }, async (t) => {
  const b = bancSupervision(t)
  const superviseur = new URL('./superviserProcessus.mjs', import.meta.url).href
  const pilote = b.script('pilote-ecouteurs-qui-levent', `
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
const spawn = childProcess.spawn
childProcess.spawn = (_commande, _args, options) => {
  const hote = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { ...options, stdio: 'ignore' })
  hote.unref()
  hote.on = () => { throw Object.assign(new Error('écouteur refusé'), { code: 'EPANNE' }) }
  process.once('exit', () => hote.kill())
  return hote
}
syncBuiltinESMExports()
const { lancerProcessusSupervise } = await import(${JSON.stringify(superviseur)})
await assert.rejects(lancerProcessusSupervise(process.execPath, ['--version'], { delaiArretMs: 2000 }),
  (e) => e.code === 'EPANNE' && e.hoteLance === true)
`)
  await jouerPilote(b, pilote)
})

/** Supervise `niveau.mjs <restant>` depuis ce test : chaque niveau supervise le suivant, le dernier supervise un shell
 *  qui pose un petit-enfant `setsid` et un petit-enfant à double fork, puis demande la vue native. Rend le résultat
 *  externe et les rapports des niveaux internes (#2586 c.6244746949). */
async function jouerImbrication(t, restant) {
  const b = bancSupervision(t)
  writeFileSync(join(b.dossier, 'feuille.sh'), [
    `setsid sh -c 'echo $$ >> "$0"; exec sleep 60' "$1" &`,
    `(sh -c 'echo $$ >> "$0"; exec sleep 60' "$1" &)`,
    'wait',
    '',
  ].join('\n'))
  const url = (chemin) => JSON.stringify(new URL(chemin, import.meta.url).href)
  const niveau = b.script('niveau', `
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lancerProcessusSupervise } from ${url('./superviserProcessus.mjs')}
import { estPidVivantDepuis } from ${url('./pid.mjs')}
import { IDENTITE_MESUREE } from ${url('../../test/identiteMesuree.mjs')}
const restant = Number(process.argv[2]), dossier = process.argv[3]
const rapport = { niveau: restant }
try {
  if (restant > 1) {
    const { controle } = await lancerProcessusSupervise(process.execPath, [fileURLToPath(import.meta.url), String(restant - 1), dossier], { stdio: 'ignore', timeout: 40000 })
    const { resultatCible, arret } = await controle.fin
    Object.assign(rapport, { status: resultatCible.status, erreur: resultatCible.error ?? null, etat: arret.etat, methode: arret.methode })
  } else {
    const fichier = join(dossier, 'pids')
    const { controle } = await lancerProcessusSupervise('/bin/sh', [join(dossier, 'feuille.sh'), fichier], { stdio: 'ignore', timeout: 30000 })
    await controle.pret
    const borne = Date.now() + 10000
    let pids = []
    while ((pids = existsSync(fichier) ? readFileSync(fichier, 'utf8').split(/\\s+/).filter(Boolean).map(Number) : []).length < 2) {
      if (Date.now() > borne) throw new Error('petits-enfants non démarrés')
      await new Promise((r) => setTimeout(r, 10))
    }
    const lu = Date.now()
    rapport.refus = null
    try { controle.mesurerDomaine({ timeout: 5000 }) } catch (e) { rapport.refus = e.code }
    const { arret } = await controle.fin
    Object.assign(rapport, { etat: arret.etat, methode: arret.methode, petitsEnfants: pids,
      survivants: pids.filter((pid) => estPidVivantDepuis(pid, lu, IDENTITE_MESUREE)) })
  }
} catch (e) { rapport.exception = e.code + ' ' + e.message }
writeFileSync(join(dossier, 'rapport-' + restant + '.json'), JSON.stringify(rapport))
`)
  const externe = await superviserProcessus({ commande: process.execPath, args: [niveau, String(restant), b.dossier], timeout: 50000 })
  const rapports = Array.from({ length: restant }, (_, i) => JSON.parse(readFileSync(join(b.dossier, `rapport-${i + 1}.json`), 'utf8')))
  return { externe, rapports }
}

function verifierImbrication({ externe, rapports }) {
  const [feuille, ...intermediaires] = rapports
  const diagnostic = JSON.stringify({ externe: { ...externe, stdout: undefined }, rapports })
  assert.equal(feuille.exception, undefined, diagnostic)
  assert.equal(feuille.refus, 'ENONSUPPORTE', diagnostic)
  assert.equal(feuille.etat, 'mort', diagnostic)
  assert.equal(feuille.methode, 'subreaper-linux', diagnostic)
  assert.equal(feuille.petitsEnfants.length, 2, diagnostic)
  assert.deepEqual(feuille.survivants, [], diagnostic)
  for (const r of intermediaires) assert.deepEqual([r.exception, r.status, r.erreur, r.etat, r.methode], [undefined, 0, null, 'mort', 'subreaper-linux'], diagnostic)
  assert.deepEqual([externe.status, externe.error, externe.arret.etat, externe.arret.methode], [0, undefined, 'mort', 'subreaper-linux'], diagnostic)
  const vue = mesurerArbreProcessus()
  assert.ok(!feuille.petitsEnfants.some((pid) => vue.some((p) => p.pid === pid && p.etat !== 'Z')), diagnostic)
}

test('#2586 imbrication Linux : supervisé dans supervisé, petits-enfants setsid et double fork tués, vue refusée ENONSUPPORTE', { skip: process.platform !== 'linux', timeout: 60000 }, async (t) => {
  verifierImbrication(await jouerImbrication(t, 1))
})

test('#2586 imbrication Linux sur 3 niveaux : chaque hôte subreaper certifie son zéro', { skip: process.platform !== 'linux', timeout: 90000 }, async (t) => {
  verifierImbrication(await jouerImbrication(t, 2))
})
