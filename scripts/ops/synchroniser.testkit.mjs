/** Le monde des bancs de la synchronisation. */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { after } from 'node:test'
import { pathToFileURL } from 'node:url'
import { INDEX } from '../guards/lib/git/reperes.mjs'
import { ajouterOrigine, commitDe, ecrireBlob, poserDansIndex, reglerDepot } from '../guards/lib/git/ecriture.mjs'
import { ceQuiChange } from '../guards/lib/git/changements.mjs'
import { contenuDuBlob, entreesDe } from '../guards/lib/git/images.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { reussi } from '../guards/lib/git/verdict.mjs'
import { shaDe } from '../guards/lib/git/histoire.mjs'
import { envDeDepotForge, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { synchroniserPrincipal } from './synchroniser.mjs'
import { verrouDuConsommateur } from './consommateurs-dus.mjs'
import { attendreLibre, sousEcheanceAsync } from '../test/verrou.mjs'
import { NAISSANCE_ABSENTE, estPidDeProcessus, estPidVivantDepuis } from '../guards/lib/pid.mjs'
import { IDENTITE_MESUREE } from '../test/identiteMesuree.mjs'
import { cheminsDeLaReconstruction } from '../git-hooks/reconstruction.mjs'

export const ENV = envDeDepotForge()
export const ATTENTE = { echeanceMs: 3_000, pasMs: 20 }
const TMP = realpathSync(tmpdir())
export const jetables = []

after(() => {
  for (const racine of jetables) {
    const vrai = resolve(racine)
    if (!vrai.startsWith(TMP + sep) && !vrai.startsWith(resolve(tmpdir()) + sep)) throw new Error(`nettoyage hors de tmpdir refusé : ${racine}`)
    rmSync(racine, { recursive: true, force: true })
  }
})

export const depot = (racine) => depotDe(racine, { env: ENV })
export const exiger = (union, geste) => assert.ok(reussi(union), `${geste} : ${JSON.stringify(union.disponible ? union.valeur?.stderr ?? union : union.raison)}`)

/** Deux instances du même gabarit : `amont` (l'origine) et `principal` (sur B), reliés par `origin`. */
export function monde(fichiers) {
  const amont = instanceDeDepot({ fichiers })
  const principal = instanceDeDepot({ fichiers })
  jetables.push(amont.racine, principal.racine)
  exiger(ajouterOrigine(depot(principal.racine), amont.racine), 'remote add')
  return { amont: amont.racine, principal: principal.racine, B: /** @type {string} */ (principal.sha) }
}

/** Les fichiers écrits (`null` = supprimé) puis committés dans `racine` : le sha du commit. */
export function committer(racine, changements, message = 'amont') {
  for (const [p, contenu] of Object.entries(changements)) {
    const chemin = join(racine, p)
    if (contenu === null) rmSync(chemin, { force: true })
    else {
      mkdirSync(dirname(chemin), { recursive: true })
      writeFileSync(chemin, contenu)
    }
  }
  exiger(commitDe(depot(racine), { message, chemins: Object.keys(changements) }), 'commit')
  return /** @type {string} */ (shaDe(depot(racine), 'HEAD'))
}

export const ecrireTravail = (racine, p, contenu) => {
  mkdirSync(dirname(join(racine, p)), { recursive: true })
  writeFileSync(join(racine, p), contenu)
}
export const travail = (racine, p) => (existsSync(join(racine, p)) ? readFileSync(join(racine, p), 'utf8') : null)

/** `texte` posé dans l'index de `racine` à `p`, sans toucher l'arbre de travail. */
export function indexer(racine, p, texte) {
  const blob = ecrireBlob(depot(racine), texte)
  exiger(blob, 'hash-object')
  exiger(poserDansIndex(depot(racine), { index: join(racine, '.git', 'index'), entrees: [{ chemin: p, mode: '100644', sha: String(blob.valeur.stdout).trim() }] }), 'update-index')
}

/** Le texte de `p` dans l'index, `null` s'il n'y est pas. */
export function indexe(racine, p) {
  const e = entreesDe(depot(racine), INDEX, [p]).get(p)
  return e ? contenuDuBlob(depot(racine), e.sha).toString('utf8') : null
}

/** Ce que l'index emporte face à HEAD (`git diff --cached`, chemins). */
export const stage = (racine) => ceQuiChange(depot(racine), 'HEAD', INDEX).chemins().sort()
export const head = (racine) => shaDe(depot(racine), 'HEAD')
export const traces = (racine) => ({ verrouIndex: existsSync(join(racine, '.git', 'index.lock')), synchro: existsSync(join(racine, '.git', 'synchro')) })

/** Le script du consommateur, celui de CET arbre : le principal d'une fixture n'en porte pas. */
export const SYNCHRONISEUR = join(import.meta.dirname, 'synchroniser.mjs')

/** Le log du consommateur `pid` du principal `principal`. */
export const logDe = (principal, pid) => join(principal, '.git', 'synchro-consommateurs', `${pid}.log`)

/** La plage due du principal `principal`, `null` sans plage. */
export const duDe = (principal) => {
  const chemin = join(principal, '.git', 'synchro-consommateurs', 'du.json')
  try {
    return JSON.parse(readFileSync(chemin, 'utf8'))
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
}

/** Le processus `pid` NÉ à sa mesure (`IDENTITE_MESUREE`), prise dès que le banc le reçoit, `NAISSANCE_ABSENTE`
 *  indéterminée (#2603) ; `null` sans PID de processus. @param {number | undefined} pid */
export const neMesure = (pid) => (estPidDeProcessus(pid) ? { pid: /** @type {number} */ (pid), naissance: IDENTITE_MESUREE.lireCreation(/** @type {number} */ (pid)) ?? NAISSANCE_ABSENTE } : null)

/** Le processus `ne` (`neMesure`) vit-il encore ? `estPidVivantDepuis` à sa naissance. @param {ReturnType<typeof neMesure>} ne */
export const vitEncore = (ne) => ne !== null && estPidVivantDepuis(ne.pid, ne.naissance, IDENTITE_MESUREE)

/**
 * La plage due du principal `principal` SOLDÉE : son verrou de consommateur libre, chaque processus de `nes`
 * (`neMesure`) mort et, sous `solde`, `du.json` absent ou en `echec`, sous 60 s ; aucun consommateur détaché ne
 * survit au test. REND la plage restante.
 * @param {string} principal @param {readonly ReturnType<typeof neMesure>[]} [nes] @param {{ solde?: boolean }} [p]
 */
export async function consommationFinie(principal, nes = [], { solde: exige = true } = {}) {
  const chemin = verrouDuConsommateur(join(principal, '.git'))
  const solde = await sousEcheanceAsync({
    attente: { echeanceMs: 60_000, pasMs: 50 },
    essai: () => {
      let du
      try {
        du = duDe(principal)
      } catch (e) {
        if (e.code === 'EPERM') return false
        throw e
      }
      return attendreLibre({ chemin }).etat === 'libre' && (!exige || du === null || du.echec != null) && !nes.some(vitEncore)
    },
    abouti: (fini) => fini,
  })
  assert.equal(solde, true, `consommateur toujours vivant ou plage due non soldée : ${JSON.stringify({ du: duDe(principal), pids: nes.map((ne) => ne?.pid) })}`)
  return duDe(principal)
}

/** Une synchronisation en processus depuis `p.depuis`, le consommateur (`SYNCHRONISEUR`) du principal `principal`
 *  attendu jusqu'au solde. */
export async function synchroniserEtConsommer(p, principal = /** @type {string} */ (p.depuis)) {
  const vu = await synchroniserPrincipal({ consommateur: SYNCHRONISEUR, ...p })
  await consommationFinie(principal, [neMesure(vu.consommateurs?.pid)], { solde: vu.consommateurs?.etat === 'en-cours' })
  return vu
}

export const sync = (racine, gestes = {}, principal = racine) => synchroniserEtConsommer({ depuis: racine, env: ENV, gestes: { attente: ATTENTE, ...gestes } }, principal)

/** Le script d'un processus synchroniseur réel : s'arrête (SIGKILL) après l'étape `argv[3]`. */
const ENFANT = `
import { synchroniserPrincipal } from ${JSON.stringify(pathToFileURL(SYNCHRONISEUR).href)}
const [principal, arret] = process.argv.slice(2)
const vu = await synchroniserPrincipal({ depuis: principal, env: process.env, consommateur: ${JSON.stringify(SYNCHRONISEUR)}, gestes: {
  attente: { echeanceMs: 10000, pasMs: 20 },
  etape: (nom) => { if (nom === arret) process.kill(process.pid, 'SIGKILL') },
} })
process.stdout.write(JSON.stringify(vu))
`
export const SCRIPT_ENFANT = join(TMP, `synchro-enfant-${process.pid}.mjs`)
writeFileSync(SCRIPT_ENFANT, ENFANT)
jetables.push(SCRIPT_ENFANT)

/**
 * Une boucle de `git status` RÉELLE sur `racine`, dans un processus à part : sans `--no-optional-locks`,
 * chaque passage prend `index.lock` (`git help status`, « BACKGROUND REFRESH »). REND, une fois la boucle
 * lancée, `arreter()` qui l'arrête et rend le nombre de passages ; bornée à 120 s.
 */
export async function boucleGitStatus(racine) {
  const arret = join(racine, '.git', 'arret-boucle')
  const boucle = spawn(process.execPath, ['--input-type=module', '-e', `
    import { existsSync } from 'node:fs'
    import { lancerGit } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, '..', 'test', 'gitDeBanc.mjs')).href)}
    const fin = Date.now() + 120000
    let n = 0
    process.stdout.write('pret ')
    while (!existsSync(${JSON.stringify(arret)}) && Date.now() < fin) {
      try {
        lancerGit(['-C', ${JSON.stringify(racine)}, 'status', '--porcelain'], { env: process.env })
      } catch {
        /* un passage en échec compte aussi : la boucle ne mesure que la concurrence sur index.lock */
      }
      n += 1
    }
    process.stdout.write(String(n))
  `], { env: ENV, stdio: ['ignore', 'pipe', 'inherit'] })
  let lus = ''
  boucle.stdout.on('data', (d) => { lus += d })
  const fini = new Promise((ok) => boucle.on('close', ok))
  const limite = Date.now() + 30_000
  while (!lus.startsWith('pret ') && boucle.exitCode === null && Date.now() < limite) await new Promise((ok) => setTimeout(ok, 10))
  const arreter = async () => {
    writeFileSync(arret, '')
    const borne = setTimeout(() => boucle.kill(), 30_000)
    await fini
    clearTimeout(borne)
    rmSync(arret, { force: true })
    return Number(lus.slice('pret '.length))
  }
  if (!lus.startsWith('pret ')) {
    await arreter()
    assert.fail(`la boucle git status n'a pas démarré (sortie ${boucle.exitCode})`)
  }
  return arreter
}

/** Le hook `post-merge` de fixture de `racine` : `corps` sous `#!/bin/sh`, posé par `core.hooksPath`. */
export function hookDeFixture(racine, corps) {
  mkdirSync(join(racine, 'hooks-fixture'), { recursive: true })
  writeFileSync(join(racine, 'hooks-fixture', 'post-merge'), `#!/bin/sh\n${corps}`)
  chmodSync(join(racine, 'hooks-fixture', 'post-merge'), 0o755)
  exiger(reglerDepot(depot(racine), 'core.hooksPath', 'hooks-fixture'), 'hooksPath')
}

/** Le post-merge de fixture de `racine` qui DEMANDE la reconstruction par la couture du hook réel
 *  (`demanderLaReconstruction`, sa ligne `ligneDeDemande` sur stdout) et rend 0 ; le détaché demandé sert les
 *  demandes (`servirLesDemandes`) par une passe qui rend `codePasse`. */
export function hookReconstruisant(racine, codePasse) {
  const dossier = join(racine, 'hooks-fixture')
  const url = (rel) => JSON.stringify(pathToFileURL(join(import.meta.dirname, '..', rel)).href)
  mkdirSync(dossier)
  const serveur = join(dossier, 'serveur.mjs')
  writeFileSync(serveur, `import { servirLesDemandes } from ${url('git-hooks/reconstruction.mjs')}\nservirLesDemandes({ racine: process.cwd(), passe: () => ${codePasse} })\n`)
  const demande = join(dossier, 'demande.mjs')
  writeFileSync(demande, [
    `import { demanderLaReconstruction, ligneDeDemande } from ${url('git-hooks/reconstruction.mjs')}`,
    `process.stdout.write(ligneDeDemande(demanderLaReconstruction(process.cwd(), { script: ${JSON.stringify(serveur)} })))`,
  ].join('\n'))
  const posix = (chemin) => chemin.replaceAll(sep, '/')
  hookDeFixture(racine, `"${posix(process.execPath)}" "${posix(demande)}"\n`)
}

/** Un vrai post-merge demande la passe en fond ; le banc ne remplace que le registre des générateurs. */
export function bancSourceModifiee(mode) {
  const url = (rel) => JSON.stringify(pathToFileURL(join(import.meta.dirname, '..', rel)).href)
  const cible = ['docs', 'a.md'].join('/')
  const cheminDuBuild = 'scripts/docs/build-all.mjs'
  const cheminDeDemande = 'demande.mjs'
  const registre = JSON.stringify([{ runner: 'node', script: 'g/reconstruire.mjs', targets: [cible] }])
  const generateur = String.raw`import { appendFileSync, readFileSync } from 'node:fs'
export function* produire() {
  const source = readFileSync('source.txt', 'utf8')
  const mode = readFileSync('mode.txt', 'utf8')
  if (mode === 'toujours' || (mode === 'une fois' && source === 'initiale\n')) {
    appendFileSync('source.txt', 'changement\n')
  }
  yield { out: source, path: ${JSON.stringify(cible)}, staleMsg: 'périmé', rerunMsg: 'relancer' }
}
`
  const build = `import { executer } from ${url('docs/build-all.mjs')}
process.exitCode = await executer({ cwd: process.cwd(), generateurs: ${registre}, verificateurs: [] })
`
  const demande = `import { reconstruireApresGit } from ${url('git-hooks/docs-rebuild.mjs')}
import { ligneDeDemande } from ${url('git-hooks/reconstruction.mjs')}
const { code, seq } = reconstruireApresGit({ cwd: process.cwd(), hook: 'post-merge', avant: '0', generateurs: ${registre} })
if (seq !== null) process.stdout.write(ligneDeDemande(seq))
process.exitCode = code
`
  const { principal, amont, B } = monde({
    '.gitignore': '/docs/\n',
    'version.txt': 'avant\n',
    'source.txt': 'initiale\n',
    'mode.txt': mode,
    'g/reconstruire.mjs': generateur,
    [cheminDuBuild]: build,
    [cheminDeDemande]: demande,
  })
  const U = committer(amont, { 'version.txt': 'après\n' })
  hookDeFixture(principal, `"${process.execPath.replaceAll(sep, '/')}" ${cheminDeDemande}\n`)
  mkdirSync(join(principal, 'docs'))
  symlinkSync(import.meta.dirname, join(principal, 'scripts/ops'), 'junction')
  appendFileSync(join(principal, '.git', 'info', 'exclude'), '/scripts/ops\n')
  const cli = (...args) => spawnSync(process.execPath, [SYNCHRONISEUR, ...args], { cwd: principal, env: ENV, encoding: 'utf8', timeout: 30_000 })
  const passer = async ({ solde = true } = {}) => {
    const passage = cli('--json')
    assert.equal(passage.status, 0, `${passage.stdout}\n${passage.stderr}`)
    const vu = JSON.parse(passage.stdout)
    assert.equal(vu.consommateurs.etat, 'en-cours', passage.stdout)
    const du = await consommationFinie(principal, [neMesure(vu.consommateurs.pid)], { solde })
    return { vu, du }
  }
  const etatDeLaReconstruction = () => JSON.parse(readFileSync(cheminsDeLaReconstruction(principal).etat, 'utf8'))
  return { principal, B, U, cible, cli, passer, etatDeLaReconstruction }
}

/** Les détachés de reconstruction de `racine` (leurs journaux `<pid>.log`, chacun NÉ à sa première vue, `neMesure`)
 *  attendus jusqu'à leur fin, bornée : REND ceux encore vivants à l'échéance. */
export async function reconstructionsFinies(racine) {
  const { logs } = cheminsDeLaReconstruction(racine)
  /** @type {Map<number, ReturnType<typeof neMesure>>} */
  const nes = new Map()
  const vit = (/** @type {number} */ pid) => {
    if (!nes.has(pid)) nes.set(pid, neMesure(pid))
    return vitEncore(nes.get(pid) ?? null)
  }
  const vivants = () => (existsSync(logs) ? readdirSync(logs) : []).map((f) => Number.parseInt(f, 10)).filter((pid) => pid !== process.pid && vit(pid))
  await sousEcheanceAsync({ attente: { echeanceMs: 60_000, pasMs: 50 }, essai: vivants, abouti: (v) => v.length === 0 })
  return vivants()
}

export function barriereDuConsommateur(principal) {
  const marque = join(principal, '.git', 'consommateur-pret')
  const liberation = join(principal, '.git', 'consommateur-libre')
  const barriere = join(principal, '.git', 'post-merge-barriere.mjs')
  writeFileSync(barriere, `
import { existsSync, writeFileSync } from 'node:fs'
import { sousEcheanceAsync } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, '..', 'test', 'verrou.mjs')).href)}
writeFileSync(${JSON.stringify(marque)}, '')
const libere = await sousEcheanceAsync({ attente: { echeanceMs: 60000, pasMs: 20 }, essai: () => existsSync(${JSON.stringify(liberation)}), abouti: (vu) => vu })
process.exitCode = libere ? 0 : 1
`)
  hookDeFixture(principal, `'${process.execPath.replaceAll('\\', '/')}' '${barriere.replaceAll('\\', '/')}'\necho "post-merge $1" >&2\n`)
  return { marque, liberation }
}
