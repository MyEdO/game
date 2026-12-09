// La serrure des lectures brutes (#5037, #5573) : une lecture `node:fs` de `projets/` de ce dépôt lève le refus de la
// serrure, sauf par un module dont la clôture d'imports atteint la serrure ou la porte ; armée, une lecture du Source
// n'est admise que par une passerelle du Source. Chaque lecteur est un module de fixture
// hors du dépôt, que la pile désigne comme le module qui lit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { closeSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, openSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import './intercepterLecturesDesProjets.mjs'
import { clotureDImports } from './importGraph.mjs'
import { ARMEMENT_DU_SOURCE } from './serrureDesProjets.mjs'
import { gitDeLArbreReel } from '../../test/gitDeBanc.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
const DEPOT = join(ICI, '..', '..', '..')
/** Un module du roguelite sans import en valeur : le chargeur de modules de node le charge seul, sans résoudre d'autre module. */
const MODULE_DU_ROGUELITE = join(DEPOT, 'projets', 'roguelite', 'src', 'vignettes.ts')
/** Le refus de la serrure. Ce banc n'importe pas la porte, et ne lit rien lui-même : importer la serrure (son armement)
 *  ferait de lui, premier module de la pile, une passerelle qui admet. */
const REFUS = /couvre projets\/ sans passe qui l'admette/
/** Le chemin local `p` par le partage d'administration de son lecteur (`\\localhost\C$\…`). */
const parLePartage = (p) => `\\\\localhost\\${p[0]}$${p.slice(2)}`
/** Le partage d'administration de ce poste est-il joignable ? Sondé hors de toute zone gardée. */
const PARTAGE_JOIGNABLE = process.platform === 'win32' && existsSync(parLePartage(join(DEPOT, 'package.json')))

const LECTEUR = `import fs from 'node:fs'
export const lire = (p) => fs.readFileSync(p, 'utf8')
export const lister = (p, options) => fs.readdirSync(p, options)
export const lirePlusTard = (p) => fs.promises.readFile(p, 'utf8')
export const blob = async (p) => (await fs.openAsBlob(p)).text()
export const flux = (p) => new fs.ReadStream(p).destroy()
export const dossier = (p, options) => fs.opendirSync(p, options).closeSync()
export const motif = (m, cwd) => fs.globSync(m, { cwd })
export const motifPlusTard = async (m, cwd) => { const vus = []; for await (const vu of fs.promises.glob(m, { cwd })) vus.push(vu); return vus }
export const lier = (p, lien) => fs.linkSync(p, lien)
export const marcher = (marche, motifs, cwd) => marche(motifs, { cwd })
`

/** Le module lecteur `nom` de fixture sous `dossier`, hors du dépôt, précédé des imports `imports`. */
async function lecteur(dossier, nom, imports = '') {
  writeFileSync(join(dossier, `${nom}.mjs`), imports + LECTEUR)
  return import(pathToFileURL(join(dossier, `${nom}.mjs`)).href)
}

/** L'import du module `module` de ce dossier, depuis `dossier`. */
const importDe = (dossier, module) => `import '${relative(dossier, join(ICI, module)).split('\\').join('/')}'\n`

test('une lecture brute de projets/ lève le refus de la serrure ; la serrure importée ou la porte atteinte l\'admet', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-'))
  try {
    const nu = await lecteur(dossier, 'nu')
    const porte = await lecteur(dossier, 'porte', importDe(dossier, 'porteDesProjets.mjs'))
    const passerelle = await lecteur(dossier, 'passerelle', importDe(dossier, 'serrureDesProjets.mjs'))
    const relais = await lecteur(dossier, 'relais', "import './porte.mjs'\n")
    const client = await lecteur(dossier, 'client', importDe(dossier, 'lister.mjs'))
    assert.throws(() => nu.lire(MODULE_DU_ROGUELITE), REFUS)
    assert.throws(() => client.lire(MODULE_DU_ROGUELITE), REFUS, 'importer une passerelle n\'est pas passer la porte')
    assert.throws(() => nu.lister(join(DEPOT, 'projets')), REFUS)
    assert.throws(() => nu.lister(DEPOT, { recursive: true }), REFUS, 'une marche récursive d\'un ancêtre y descend')
    await assert.rejects(() => nu.lirePlusTard(MODULE_DU_ROGUELITE), REFUS)
    assert.ok(nu.lister(DEPOT).includes('projets'), 'nommer le dossier des projets n\'est pas le lire')
    assert.match(nu.lire(join(DEPOT, 'package.json')), /\S/, 'hors de projets/ : rien à garder')
    assert.match(porte.lire(MODULE_DU_ROGUELITE), /\S/)
    assert.match(passerelle.lire(MODULE_DU_ROGUELITE), /\S/)
    assert.match(relais.lire(MODULE_DU_ROGUELITE), /\S/, 'la clôture d\'imports qui atteint la porte l\'admet')
    assert.ok(porte.lister(join(DEPOT, 'projets'), { recursive: true }).length > 0, 'la porte atteinte admet la marche récursive de la zone')
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('importer une couture git, la photo de l\'arbre ou le contrôle des écritures n\'admet pas une lecture de projets/ : leur clôture n\'atteint pas la porte', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-coutures-'))
  try {
    for (const module of ['gitPorte.mjs', join('..', '..', 'test', 'gitDeBanc.mjs'), 'photoArbre.mjs', 'controleEcritures.mjs']) {
      const client = await lecteur(dossier, module.replace(/\W/g, '-'), importDe(dossier, module))
      assert.throws(() => client.lire(MODULE_DU_ROGUELITE), REFUS, module)
    }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('chaque lecture de l\'inventaire SANS_ECRITURE_FS est gardée : blob, flux, motif', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-classe-'))
  try {
    const nu = await lecteur(dossier, 'nu')
    await assert.rejects(() => nu.blob(MODULE_DU_ROGUELITE), REFUS)
    assert.throws(() => nu.flux(MODULE_DU_ROGUELITE), REFUS)
    assert.throws(() => nu.dossier(DEPOT, { recursive: true }), REFUS, 'une marche récursive d\'un ancêtre y descend')
    nu.dossier(DEPOT)
    assert.throws(() => nu.motif('projets/roguelite/src/**/*.ts', DEPOT), REFUS)
    assert.throws(() => nu.motif('*/roguelite/**', DEPOT), REFUS, 'un motif à joker de tête descend dans projets/')
    await assert.rejects(() => nu.motifPlusTard('projets/**', DEPOT), REFUS)
    assert.throws(() => nu.lier(MODULE_DU_ROGUELITE, join(dossier, 'lien.ts')), REFUS, 'un lien dur porte le contenu hors de la zone')
    assert.ok(nu.motif('scripts/guards/lib/*.mjs', DEPOT).length > 0, 'hors de projets/ : rien à garder')
    assert.match(await nu.blob(join(DEPOT, 'package.json')), /\S/)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('un partage d\'administration vers le dossier des projets ne l\'ouvre pas à une lecture brute', { skip: !PARTAGE_JOIGNABLE && 'partage d\'administration win32 injoignable' }, async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-partage-'))
  try {
    const nu = await lecteur(dossier, 'nu')
    assert.throws(() => nu.lire(parLePartage(MODULE_DU_ROGUELITE)), REFUS)
    assert.throws(() => nu.lister(parLePartage(DEPOT), { recursive: true }), REFUS)
    assert.match(nu.lire(parLePartage(join(DEPOT, 'package.json'))), /\S/, 'hors de projets/ : rien à garder')
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

test('la casse d\'un chemin n\'ouvre pas projets/ à une lecture brute', { skip: process.platform !== 'win32' && 'système de fichiers sensible à la casse' }, async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-casse-'))
  try {
    const nu = await lecteur(dossier, 'nu')
    assert.throws(() => nu.lire(MODULE_DU_ROGUELITE.toUpperCase()), REFUS)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

/** Le NODE_OPTIONS hérité sans l'import de CETTE serrure, dont l'installation (marque par processus) masquerait celle
 *  d'une copie. */
const sansCetteSerrure = (env) => ({ ...env, NODE_OPTIONS: (env.NODE_OPTIONS ?? '').split(/\s+/).filter((o) => !o.includes('intercepterLecturesDesProjets')).join(' ') })

test('une jonction vers le dossier des projets ne l\'ouvre pas à une lecture brute', () => {
  const racine = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-jonction-'))
  try {
    const copie = join(racine, 'depot')
    const lib = join(copie, 'scripts', 'guards', 'lib')
    mkdirSync(lib, { recursive: true })
    mkdirSync(join(copie, 'projets', 'p'), { recursive: true })
    writeFileSync(join(copie, 'projets', 'p', 'a.txt'), 'a\n')
    for (const module of ['serrureDesProjets.mjs', 'intercepterLecturesDesProjets.mjs', 'operationsFs.mjs']) copyFileSync(join(ICI, module), join(lib, module))
    symlinkSync(join(copie, 'projets'), join(racine, 'lien'), 'junction')
    writeFileSync(join(racine, 'lire.mjs'), "import fs from 'node:fs'\ntry { fs.readFileSync(process.argv[2]); console.log('LU') } catch (e) { console.log(e.message) }\n")
    const lu = spawnSync(process.execPath, ['--import', pathToFileURL(join(lib, 'intercepterLecturesDesProjets.mjs')).href, join(racine, 'lire.mjs'), join(racine, 'lien', 'p', 'a.txt')],
      { encoding: 'utf8', env: sansCetteSerrure(process.env) })
    assert.equal(lu.status, 0, lu.stderr)
    assert.match(lu.stdout, REFUS)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('une ouverture de tube nommé ne s\'y connecte qu\'une fois : juger son chemin ne s\'y connecte pas', { skip: process.platform !== 'win32' && 'tubes nommés win32' }, async () => {
  let connexions = 0
  const serveur = createServer((prise) => { connexions++; prise.destroy() })
  const tube = `\\\\.\\pipe\\serrure-des-lectures-${process.pid}`
  await new Promise((fin) => serveur.listen(tube, fin))
  try {
    closeSync(openSync(tube, 'r+'))
    await new Promise((fin) => setTimeout(fin, 200))
    assert.equal(connexions, 1)
  } finally {
    await new Promise((fin) => serveur.close(fin))
  }
})

/** Le verdict de lecture brute de chaque lecteur, joué par un enfant node sous CETTE serrure, dont l'environnement arme
 *  (`'1'`) ou non la zone Source. La cible est ABSENTE du Source : une lecture admise rend ENOENT, jamais le Source. */
function lecturesDuSource(arme) {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-source-'))
  try {
    writeFileSync(join(dossier, 'nu.mjs'), LECTEUR)
    writeFileSync(join(dossier, 'passerelle.mjs'), importDe(dossier, 'serrureDesProjets.mjs') + LECTEUR)
    writeFileSync(join(dossier, 'porte.mjs'), importDe(dossier, 'porteDesProjets.mjs') + LECTEUR)
    const lecteurFs = pathToFileURL(join(DEPOT, 'scripts', 'source', 'lecteur-fs.mjs')).href
    writeFileSync(join(dossier, 'sonde.mjs'), `import * as nu from './nu.mjs'
import * as passerelle from './passerelle.mjs'
import * as porte from './porte.mjs'
import { readText } from '${lecteurFs}'
const cible = ${JSON.stringify(join(DEPOT, 'Source', 'sonde-de-la-serrure.md'))}
const lecteurs = { nu: nu.lire, passerelle: passerelle.lire, porte: porte.lire, 'lecteur-fs': readText,
  'marche récursive': () => nu.lister(${JSON.stringify(DEPOT)}, { recursive: true }),
  partage: () => nu.lire(${JSON.stringify(parLePartage(join(DEPOT, 'Source', 'sonde-de-la-serrure.md')))}),
  'vidée en cours': (p) => { process.env[${JSON.stringify(ARMEMENT_DU_SOURCE)}] = ''; return nu.lire(p) },
  'supprimée en cours': (p) => { delete process.env[${JSON.stringify(ARMEMENT_DU_SOURCE)}]; return nu.lire(p) } }
const verdicts = {}
for (const [nom, lire] of Object.entries(lecteurs)) { try { lire(cible); verdicts[nom] = 'lu' } catch (e) { verdicts[nom] = e.code ?? e.message } }
console.log(JSON.stringify(verdicts))
`)
    const env = { ...process.env, [ARMEMENT_DU_SOURCE]: arme ? '1' : '' }
    const enfant = spawnSync(process.execPath, ['--import', pathToFileURL(join(ICI, 'intercepterLecturesDesProjets.mjs')).href, join(dossier, 'sonde.mjs')], { encoding: 'utf8', env })
    assert.equal(enfant.status, 0, enfant.stderr)
    return JSON.parse(enfant.stdout)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

const REFUS_DU_SOURCE = /couvre Source\/ sans passe qui l'admette/

test('armée, une lecture brute du Source n\'est admise que par une passerelle du Source, jamais par une clôture d\'imports', () => {
  const verdicts = lecturesDuSource(true)
  assert.match(verdicts.nu, REFUS_DU_SOURCE)
  assert.match(verdicts.passerelle, REFUS_DU_SOURCE, 'importer la serrure n\'est pas être une passerelle du Source')
  assert.match(verdicts.porte, REFUS_DU_SOURCE, 'la porte des projets n\'ouvre pas le Source')
  assert.match(verdicts['marche récursive'], /couvre (projets|Source)\/ sans passe/)
  assert.match(verdicts['lecteur-fs'], /^readText : .*couvre Source\/ sans passe/, 'la passerelle lecteur-fs juge elle-même la lecture, sans passe du Source')
  if (PARTAGE_JOIGNABLE) assert.match(verdicts.partage, REFUS_DU_SOURCE, 'un partage d\'administration se juge par identité')
  assert.match(verdicts['vidée en cours'], REFUS_DU_SOURCE, 'l\'armement est collant')
  assert.match(verdicts['supprimée en cours'], REFUS_DU_SOURCE, 'l\'armement est collant')
})

test('désarmée, une lecture brute du Source est hors serrure', () => {
  assert.equal(lecturesDuSource(false).nu, 'ENOENT')
})

test('un refus levé dans le `lire` d\'un arbre de clotureDImports remonte, jamais lu comme un module illisible', async () => {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-arbre-'))
  try {
    const nu = await lecteur(dossier, 'nu')
    const racine = join(DEPOT, 'scripts', 'sonde-de-la-serrure.mjs').split('\\').join('/')
    const arbre = { existe: (abs) => abs === racine, lire: (abss) => new Map(abss.map((abs) => [abs, nu.lire(MODULE_DU_ROGUELITE)])) }
    assert.throws(() => clotureDImports(['scripts/sonde-de-la-serrure.mjs'], { racine: DEPOT, arbre }), REFUS)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
})

/** Le verdict d'une marche asynchrone de `tinyglobby` depuis le dépôt, appelée par le lecteur `nom` (`nu` ou `porte`),
 *  dans un enfant node sous CETTE serrure dont la sonde n'importe le lecteur que dynamiquement : un refus levé dans un
 *  rappel de la marche est une exception non capturée de l'enfant. */
function marcheDepuisLeDepot(nom) {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-origine-'))
  try {
    writeFileSync(join(dossier, 'nu.mjs'), LECTEUR)
    writeFileSync(join(dossier, 'porte.mjs'), importDe(dossier, 'porteDesProjets.mjs') + LECTEUR)
    const tinyglobby = pathToFileURL(join(DEPOT, 'node_modules', 'tinyglobby', 'dist', 'index.mjs')).href
    writeFileSync(join(dossier, 'sonde.mjs'), `import { glob } from '${tinyglobby}'
const lecteur = await import('./${nom}.mjs')
process.on('uncaughtException', (e) => { console.log(e.message); process.exit(0) })
const lus = await lecteur.marcher(glob, ['projets/roguelite/src/ui/*.ts', 'scripts/guards/lib/porteDesProjets.mjs'], ${JSON.stringify(DEPOT)})
console.log(lus.some((chemin) => chemin.startsWith('projets/')) ? 'projets lus' : 'aucun projet lu')
`)
    const enfant = spawnSync(process.execPath, ['--import', pathToFileURL(join(ICI, 'intercepterLecturesDesProjets.mjs')).href, join(dossier, 'sonde.mjs')], { encoding: 'utf8' })
    assert.equal(enfant.status, 0, enfant.stderr)
    return enfant.stdout.trim()
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

test('sans module du dépôt sur la pile, une lecture de projets/ par le chargeur de modules de node est admise', () => {
  const sonde = `try { require(${JSON.stringify(MODULE_DU_ROGUELITE)}); console.log('lu') } catch (e) { console.log(e.message) }`
  const enfant = spawnSync(process.execPath, ['--import', pathToFileURL(join(ICI, 'intercepterLecturesDesProjets.mjs')).href, '-e', sonde], { encoding: 'utf8' })
  assert.equal(enfant.status, 0, enfant.stderr)
  assert.equal(enfant.stdout.trim(), 'lu')
})

test('une marche asynchrone d\'une bibliothèque, dont les rappels n\'ont aucun module du dépôt sur la pile, se juge sur la lecture d\'origine', () => {
  assert.match(marcheDepuisLeDepot('nu'), REFUS, 'la racine de la marche est le dépôt : seuls ses rappels descendent dans projets/')
  assert.equal(marcheDepuisLeDepot('porte'), 'projets lus')
})

/** Un document du Source que git suit, chemin relatif au dépôt : nommé par git, jamais lu par ce banc. */
const documentDuSource = () => gitDeLArbreReel(DEPOT)('ls-files', '--', 'Source/*.md').split('\n')[0].trim()

/** Les verdicts de lectures SANS module sur la pile, joués par un enfant node sous CETTE serrure, la zone Source armée :
 *  le chargeur de modules de Vite (son module runner, qui lit hors de la chaîne d'attentes de son appelant), celui de
 *  node et une marche asynchrone de `tinyglobby` depuis le dépôt, tous deux lancés par une microtâche, sans lecture
 *  d'origine. La cible de Vite est ABSENTE du Source ; celle de node, qui ne lit qu'un module présent, est un document
 *  que git suit. */
const lecturesSansModule = (() => {
  let verdicts = null
  return () => {
    if (verdicts) return verdicts
    const dossier = mkdtempSync(join(tmpdir(), 'serrure-des-lectures-chargeurs-'))
    try {
      const tinyglobby = pathToFileURL(join(DEPOT, 'node_modules', 'tinyglobby', 'dist', 'index.mjs')).href
      writeFileSync(join(dossier, 'sonde.mjs'), `import { createRequire } from 'node:module'
import { glob } from '${tinyglobby}'
import { createServer, createServerModuleRunner } from '${import.meta.resolve('vite')}'
const depot = ${JSON.stringify(DEPOT)}
const absent = ${JSON.stringify(join(DEPOT, 'Source', 'sonde-de-la-serrure.md'))}
/** Le verdict de \`appel\` (fonction liée, sans site de pile) lancé par une microtâche, sans module sur la pile : son
 *  refus, rejeté ou levé dans un rappel, ou \`lu\`. */
const sansModule = (appel) => new Promise((fin) => {
  const refus = (e) => fin(e.message)
  process.once('uncaughtException', refus)
  Promise.resolve().then(appel).then(() => fin('lu'), refus).finally(() => process.off('uncaughtException', refus))
})
const verdicts = {
  'marche de projets/': await sansModule(glob.bind(null, ['projets/roguelite/src/ui/*.ts', 'package.json'], { cwd: depot })),
  'marche du Source': await sansModule(glob.bind(null, ['Source/*', 'package.json'], { cwd: depot })),
  'node du Source': await sansModule(createRequire(import.meta.url).bind(null, ${JSON.stringify(join(DEPOT, documentDuSource()))})),
}
const serveur = await createServer({ configFile: false, root: depot, logLevel: 'silent', appType: 'custom',
  server: { middlewareMode: true, watch: null, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } })
for (const [nom, module] of [['vite de projets/', ${JSON.stringify(join(DEPOT, 'projets', 'jeu-de-role', 'campagnes', 'diligence', 'diligence-projet.json'))}], ['vite du Source', absent]]) {
  const runner = createServerModuleRunner(serveur.environments.ssr, { hmr: false })
  try { await runner.import(module); verdicts[nom] = 'lu' } catch (e) { verdicts[nom] = e.message } finally { await runner.close() }
}
await serveur.close()
console.log(JSON.stringify(verdicts))
`)
      const enfant = spawnSync(process.execPath, ['--import', pathToFileURL(join(ICI, 'intercepterLecturesDesProjets.mjs')).href, join(dossier, 'sonde.mjs')],
        { encoding: 'utf8', env: { ...process.env, [ARMEMENT_DU_SOURCE]: '1' } })
      assert.equal(enfant.status, 0, enfant.stderr)
      verdicts = JSON.parse(enfant.stdout)
      return verdicts
    } finally {
      rmSync(dossier, { recursive: true, force: true })
    }
  }
})()

test('sans module du dépôt sur la pile, une lecture de projets/ par le chargeur de modules de Vite est admise', () => {
  assert.equal(lecturesSansModule()['vite de projets/'], 'lu')
})

test('armée, une lecture du Source par un chargeur de modules, de node ou de Vite, est refusée : nul module n\'importe le Source', () => {
  const verdicts = lecturesSansModule()
  assert.match(verdicts['vite du Source'], REFUS_DU_SOURCE)
  assert.match(verdicts['node du Source'], REFUS_DU_SOURCE)
})

test('un rappel de bibliothèque sans module du dépôt sur la pile ni lecture d\'origine est refusé, sur projets/ comme sur le Source armé', () => {
  const verdicts = lecturesSansModule()
  assert.match(verdicts['marche de projets/'], REFUS)
  assert.match(verdicts['marche du Source'], REFUS_DU_SOURCE)
})
