// La porte des projets (#5037) : les passerelles (`lister.mjs`, `sourceCorpus.mjs`, `clotureDImports`, `repoProgram`,
// les lecteurs d'arbre et de contenu de `gitPorte.mjs`)
// refusent `projets/` de ce dépôt sans une passe que frappe la porte, avant leur mémo ; une passe forgée ou d'un autre
// projet ne l'ouvre pas ; une lecture récursive d'un de ses ancêtres l'exclut (#5573).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { listerArbre, listerDossier, listerEntrees } from './lister.mjs'
import { entreeDe, readCorpus } from './sourceCorpus.mjs'
import { INDEX, TRAVAIL } from './git/reperes.mjs'
import { depotDe } from './gitPorte.mjs'
import {
  ecartsDuTravail,
  entreesDe,
  eolsDe,
  etatDeLArbre,
  fichiersDuGrep,
  fichiersIgnoresDe,
  lireEnLot,
  listerImage,
  nonSuivisIgnoresDe,
  shasDuTravail,
} from './git/images.mjs'
import { envDeDepotForge, instanceDeDepot } from './depotGabarit.mjs'
import { clotureDImports } from './importGraph.mjs'
import { repoProgram } from './tsProgram.mjs'
import { porteDeTousLesProjets, porteDuProjet } from './porteDesProjets.mjs'
import { ARMEMENT_DU_SOURCE, exigerLaPorte, sceauDeLaPorte } from './serrureDesProjets.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
const DEPOT = join(ICI, '..', '..', '..')
const PROJETS = join(DEPOT, 'projets')
const SOURCES_DU_ROGUELITE = 'projets/roguelite/src'
const REFUS = /couvre projets\/ sans passe qui l'admette/
const MODULE_DU_ROGUELITE = 'projets/roguelite/src/ui/lieux.ts'
/** Le chemin local `p` par le partage d'administration de son lecteur (`\\localhost\C$\…`). */
const parLePartage = (p) => `\\\\localhost\\${p[0]}$${p.slice(2)}`
/** Le partage d'administration de ce poste est-il joignable ? Sondé hors de toute zone gardée. */
const PARTAGE_JOIGNABLE = process.platform === 'win32' && existsSync(parLePartage(join(DEPOT, 'package.json')))

test('sans passe, chaque passerelle refuse un chemin sous projets/', () => {
  assert.throws(() => listerDossier(PROJETS), REFUS)
  assert.throws(() => listerEntrees(join(PROJETS, 'roguelite')), REFUS)
  assert.throws(() => listerArbre(join(DEPOT, SOURCES_DU_ROGUELITE)), REFUS)
  assert.throws(() => readCorpus([SOURCES_DU_ROGUELITE]), REFUS)
})

/** La marche de `racine` qui ne descend que vers le module du roguelite, sous `porte`. */
const marcheVersLeRoguelite = (racine, porte) => listerArbre(racine, { porte, descendre: (rel) => 'projets/roguelite/src/ui'.startsWith(rel) })

test('une racine qui contient projets/ : la serrure rend la zone que la passe n\'admet pas entière, la marche l\'exclut', () => {
  const projets = (lieux) => lieux.filter(({ zone }) => zone.nom === 'projets').map(({ dedans, sous }) => [dedans, sous])
  assert.deepEqual(projets(exigerLaPorte(DEPOT, undefined, 'sonde', { ancetres: true })), [[false, 'projets']])
  assert.deepEqual(projets(exigerLaPorte(DEPOT, porteDuProjet('roguelite'), 'sonde', { ancetres: true })), [[false, 'projets']], 'la passe d\'un projet n\'admet pas la zone entière')
  assert.deepEqual(projets(exigerLaPorte(DEPOT, porteDeTousLesProjets, 'sonde', { ancetres: true })), [])
  assert.deepEqual(exigerLaPorte(DEPOT, undefined, 'sonde'), [], 'sans `ancetres`, rien à exclure')
  assert.throws(() => exigerLaPorte(PROJETS, undefined, 'sonde', { ancetres: true }), REFUS, 'la zone même reste refusée')
  assert.deepEqual(marcheVersLeRoguelite(DEPOT).filter((rel) => rel.startsWith('projets/')), [], 'la marche saute la zone')
  assert.deepEqual(marcheVersLeRoguelite(DEPOT, porteDuProjet('roguelite')).filter((rel) => rel.startsWith('projets/')), [])
  assert.ok(marcheVersLeRoguelite(DEPOT, porteDeTousLesProjets).includes(MODULE_DU_ROGUELITE), 'la passe de tous les projets y descend')
  assert.ok(marcheVersLeRoguelite(DEPOT).includes('package.json'))
  assert.ok(listerDossier(DEPOT).includes('projets'), 'nommer le dossier des projets n\'est pas le lire')
})

test('le refus précède le mémo : un corpus déjà lu par la porte reste refusé sans elle', () => {
  const lu = readCorpus([SOURCES_DU_ROGUELITE], { porte: porteDuProjet('roguelite') })
  assert.ok(lu.length > 0)
  assert.equal(readCorpus([SOURCES_DU_ROGUELITE], { porte: porteDeTousLesProjets }), lu, 'même clé, même tableau')
  assert.throws(() => readCorpus([SOURCES_DU_ROGUELITE]), REFUS)
})

test('chaque passe n\'admet que ce qu\'elle dit lire', () => {
  assert.ok(listerArbre(join(DEPOT, SOURCES_DU_ROGUELITE), { porte: porteDuProjet('roguelite') }).length > 0)
  assert.throws(() => listerDossier(join(PROJETS, 'jeu-de-role'), { porte: porteDuProjet('roguelite') }), REFUS)
  assert.throws(() => listerDossier(PROJETS, { porte: porteDuProjet('roguelite') }), REFUS)
  assert.ok(listerDossier(PROJETS, { porte: porteDeTousLesProjets }).includes('roguelite'))
})

test('une passe se frappe par la seule porte : la copie de sa forme et le sceau d\'un autre module sont refusés', () => {
  assert.throws(() => listerDossier(PROJETS, { porte: { lit: 'tous' } }), REFUS)
  assert.throws(() => listerDossier(PROJETS, { porte: Object.freeze({ ...porteDeTousLesProjets }) }), REFUS)
  assert.throws(() => sceauDeLaPorte(import.meta.url), /ne se remet qu'à/)
  assert.throws(() => sceauDeLaPorte(pathToFileURL(join(ICI, 'porteDesProjets.mjs')).href), /ne se remet qu'à/, 'l\'URL de la porte déclarée n\'est pas l\'appelant')
})

test('un partage d\'administration vers le dossier des projets ne l\'ouvre pas', { skip: !PARTAGE_JOIGNABLE && 'partage d\'administration win32 injoignable' }, () => {
  assert.throws(() => listerDossier(parLePartage(PROJETS)), REFUS)
  assert.throws(() => listerDossier(parLePartage(join(PROJETS, 'absent')), { absent: 'vide' }), REFUS, 'un absent se juge par son plus proche ancêtre présent')
  assert.deepEqual(marcheVersLeRoguelite(parLePartage(DEPOT)).filter((rel) => rel.startsWith('projets/')), [], 'la marche d\'un partage saute la zone')
  assert.throws(() => listerDossier(parLePartage(join(PROJETS, 'jeu-de-role')), { porte: porteDuProjet('roguelite') }), REFUS)
  assert.ok(listerDossier(parLePartage(join(PROJETS, 'roguelite')), { porte: porteDuProjet('roguelite') }).length > 0, 'la passe d\'un projet se juge sur son chemin local')
})

test('la casse d\'un chemin n\'ouvre pas projets/', { skip: process.platform !== 'win32' && 'système de fichiers sensible à la casse' }, () => {
  assert.throws(() => listerDossier(join(DEPOT, 'PROJETS')), REFUS)
  assert.throws(() => listerDossier(join(DEPOT, 'Projets', 'ROGUELITE')), REFUS)
})

test('une jonction vers le dossier des projets ne l\'ouvre pas', async () => {
  const racine = mkdtempSync(join(tmpdir(), 'serrure-jonction-'))
  try {
    const copie = join(racine, 'depot')
    mkdirSync(join(copie, 'scripts', 'guards', 'lib'), { recursive: true })
    mkdirSync(join(copie, 'projets', 'p'), { recursive: true })
    writeFileSync(join(copie, 'projets', 'p', 'a.txt'), 'a\n')
    const module = join(copie, 'scripts', 'guards', 'lib', 'serrureDesProjets.mjs')
    copyFileSync(join(ICI, 'serrureDesProjets.mjs'), module)
    symlinkSync(join(copie, 'projets'), join(racine, 'lien'), 'junction')
    const serrure = await import(pathToFileURL(module).href)
    assert.throws(() => serrure.exigerLaPorte(join(racine, 'lien', 'p', 'a.txt'), undefined, 'sonde'), REFUS)
    assert.throws(() => serrure.exigerLaPorte(join(racine, 'lien', 'p', 'absent.txt'), undefined, 'sonde'), REFUS, 'un absent se juge par son parent réel')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

/** Le verdict de chaque sonde, jouée par un enfant node dont l'environnement arme (`'1'`) ou non la zone Source. Les
 *  sondes visent un dossier ABSENT du Source (`SONDE`) : aucune ne lit le Source vivant, armée ou non. */
function sondesDuSource(arme, sondes) {
  const dossier = mkdtempSync(join(tmpdir(), 'serrure-du-source-'))
  try {
    const url = (module) => pathToFileURL(join(ICI, module)).href
    writeFileSync(join(dossier, 'sonde.mjs'), `import { listerArbre, listerDossier } from '${url('lister.mjs')}'
import { porteDeTousLesProjets } from '${url('porteDesProjets.mjs')}'
const DEPOT = ${JSON.stringify(DEPOT)}, SONDE = ${JSON.stringify(join(DEPOT, 'Source', 'sonde-de-la-serrure'))}
const PARTAGE = ${JSON.stringify(parLePartage(join(DEPOT, 'Source', 'sonde-de-la-serrure')))}
const sondes = { ${sondes.map(([nom, corps]) => `${JSON.stringify(nom)}: () => ${corps}`).join(', ')} }
const verdicts = {}
for (const [nom, sonde] of Object.entries(sondes)) { try { sonde(); verdicts[nom] = 'admis' } catch (e) { verdicts[nom] = e.message } }
console.log(JSON.stringify(verdicts))
`)
    const env = { ...process.env, [ARMEMENT_DU_SOURCE]: arme ? '1' : '' }
    const enfant = spawnSync(process.execPath, [join(dossier, 'sonde.mjs')], { encoding: 'utf8', env })
    assert.equal(enfant.status, 0, enfant.stderr)
    return JSON.parse(enfant.stdout)
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

const SONDES_DU_SOURCE = [
  ['Source', "listerDossier(SONDE, { absent: 'vide' })"],
  ['casse', "listerDossier(SONDE.toUpperCase(), { absent: 'vide' })"],
  ['passe des projets', "listerDossier(SONDE, { absent: 'vide', porte: porteDeTousLesProjets })"],
  ['marche qui y descend', "listerArbre(DEPOT, { descendre: (rel) => rel === 'Source', filtre: (rel) => rel.startsWith('Source/') }).length === 0 || (() => { throw new Error('Source lu') })()"],
  ['dépôt nommé', 'listerDossier(DEPOT)'],
  ['partage', "listerDossier(PARTAGE, { absent: 'vide' })"],
  ['vidée en cours', `(process.env[${JSON.stringify(ARMEMENT_DU_SOURCE)}] = '', listerDossier(SONDE, { absent: 'vide' }))`],
  ['supprimée en cours', `(delete process.env[${JSON.stringify(ARMEMENT_DU_SOURCE)}], listerDossier(SONDE, { absent: 'vide' }))`],
]
const REFUS_DU_SOURCE = /couvre Source\/ sans passe qui l'admette/

test('armée, la zone Source refuse toute passerelle sans passe du Source, passe des projets comprise', () => {
  const verdicts = sondesDuSource(true, SONDES_DU_SOURCE)
  assert.match(verdicts.Source, REFUS_DU_SOURCE)
  if (process.platform === 'win32') assert.match(verdicts.casse, REFUS_DU_SOURCE)
  assert.match(verdicts['passe des projets'], REFUS_DU_SOURCE)
  assert.equal(verdicts['marche qui y descend'], 'admis', 'une marche qui y descend rend sans la zone')
  assert.equal(verdicts['dépôt nommé'], 'admis', 'nommer le Source n\'est pas le lire')
  if (PARTAGE_JOIGNABLE) assert.match(verdicts.partage, REFUS_DU_SOURCE, 'un partage d\'administration se juge par identité')
  assert.match(verdicts['vidée en cours'], REFUS_DU_SOURCE, 'l\'armement est collant')
  assert.match(verdicts['supprimée en cours'], REFUS_DU_SOURCE, 'l\'armement est collant')
})

test('désarmée, la zone Source est hors serrure', () => {
  const verdicts = sondesDuSource(false, SONDES_DU_SOURCE.slice(0, 1))
  assert.equal(verdicts.Source, 'admis')
})

test('un dossier « projets » hors de ce dépôt n\'est pas celui des projets', () => {
  const ailleurs = join(tmpdir(), 'porte-des-projets-hors-du-depot', 'projets')
  assert.deepEqual(listerDossier(ailleurs, { absent: 'vide' }), [])
  assert.equal(listerEntrees(join(ailleurs, 'p'), { absent: 'vide' }).nature, 'absent')
})

test('clotureDImports refuse, avant son mémo, une racine sous projets/ et un module qu\'elle y atteint', () => {
  const cache = new Map()
  assert.ok(clotureDImports([MODULE_DU_ROGUELITE], { racine: DEPOT, cache, porte: porteDuProjet('roguelite') }).has(MODULE_DU_ROGUELITE))
  assert.throws(() => clotureDImports([MODULE_DU_ROGUELITE], { racine: DEPOT, cache }), REFUS)
  const importeur = join(DEPOT, 'scripts', 'importeur-du-roguelite.mjs').split('\\').join('/')
  const cible = join(DEPOT, MODULE_DU_ROGUELITE).split('\\').join('/')
  const arbre = {
    existe: (abs) => abs === importeur || abs === cible,
    lire: (abss) => new Map(abss.map((abs) => [abs, { [importeur]: "import '../projets/roguelite/src/ui/lieux.ts'\n", [cible]: 'export const f = 1\n' }[abs] ?? null])),
  }
  assert.throws(() => clotureDImports(['scripts/importeur-du-roguelite.mjs'], { racine: DEPOT, arbre }), REFUS)
  assert.ok(clotureDImports(['scripts/importeur-du-roguelite.mjs'], { racine: DEPOT, arbre, porte: porteDeTousLesProjets }).has(MODULE_DU_ROGUELITE))
})

test('repoProgram refuse une racine sous projets/ et un module du programme qui y mène', () => {
  const racine = (rel) => () => [join(DEPOT, rel)]
  assert.throws(() => repoProgram(DEPOT, racine(MODULE_DU_ROGUELITE)), REFUS)
  const sonde = { 'scripts/sonde-de-la-porte.ts': "import '../projets/roguelite/src/ui/lieux';\n" }
  assert.throws(() => repoProgram(DEPOT, racine('scripts/sonde-de-la-porte.ts'), sonde), REFUS)
  const session = repoProgram(DEPOT, racine('scripts/sonde-de-la-porte.ts'), sonde, {}, { porte: porteDuProjet('roguelite') })
  try {
    assert.ok(session.program.getSourceFileNames().some((f) => f.endsWith(MODULE_DU_ROGUELITE)))
  } finally {
    session.dispose()
  }
})

test('entreeDe refuse, avant son mémo, un fichier sous projets/ sans passe qui l\'admette', () => {
  const abs = join(DEPOT, MODULE_DU_ROGUELITE)
  assert.match(entreeDe(abs, { porte: porteDuProjet('roguelite') }).text, /\S/)
  assert.throws(() => entreeDe(abs), REFUS)
  assert.throws(() => entreeDe(abs, { porte: porteDuProjet('jeu-de-role') }), REFUS)
})

test('listerImage refuse une image dans projets/ sans la passe du dépôt, et exclut projets/ d\'une image qui le contient', () => {
  const nu = depotDe(DEPOT)
  const sansProjets = (chemins) => chemins.length > 0 && !chemins.some((c) => c.startsWith('projets/'))
  assert.ok(sansProjets(listerImage(nu, INDEX)), 'sans dossier : tout l\'arbre, hors de la zone')
  assert.ok(sansProjets(listerImage(nu, 'HEAD')), 'une ref (`ls-tree`, sans magie d\'exclusion) se filtre')
  assert.ok(sansProjets(listerImage(nu, TRAVAIL)), 'l\'arbre de travail et ses perdus')
  assert.throws(() => listerImage(nu, INDEX, 'projets/roguelite'), REFUS)
  assert.ok(sansProjets(listerImage(nu, INDEX, '*.json')), 'un joker de tête traverse projets/')
  assert.ok(sansProjets(listerImage(nu, INDEX, ':(glob)src/**')), 'un pathspec magique couvre la racine')
  assert.ok(sansProjets(listerImage(depotDe(join(DEPOT, 'src')), 'HEAD', '..')), 'l\'exclusion se lit depuis la racine')
  assert.throws(() => listerImage(depotDe(join(DEPOT, 'src')), INDEX, '../projets'), REFUS, 'un pathspec se lit depuis le cwd du dépôt')
  assert.ok(listerImage(nu, INDEX, 'scripts/guards/lib').includes('scripts/guards/lib/porteDesProjets.mjs'), 'hors de projets/ : aucune passe')
  assert.ok(listerImage(depotDe(DEPOT, { porte: porteDuProjet('roguelite') }), INDEX, 'projets/roguelite').includes(MODULE_DU_ROGUELITE))
  assert.ok(sansProjets(listerImage(depotDe(DEPOT, { porte: porteDuProjet('roguelite') }), INDEX)), 'la passe d\'un projet n\'ouvre pas l\'arbre')
  assert.ok(listerImage(depotDe(DEPOT, { porte: porteDeTousLesProjets }), INDEX).includes(MODULE_DU_ROGUELITE))
})

test('les lecteurs d\'arbre et de contenu de gitPorte refusent projets/ sans la passe du dépôt, et l\'excluent d\'une lecture qui le contient', () => {
  const nu = depotDe(DEPOT)
  const tous = depotDe(DEPOT, { porte: porteDeTousLesProjets })
  const dansProjets = (chemins) => chemins.some((c) => c.startsWith('projets/'))
  for (const portee of [['HEAD'], ['--cached']]) {
    assert.ok(dansProjets(fichiersDuGrep(tous, portee, 'roguelite', [])), `témoin ${portee} : la passe de tous les projets y cherche`)
    const sans = fichiersDuGrep(nu, portee, 'roguelite', [])
    assert.ok(sans.length > 0 && !dansProjets(sans), `fichiersDuGrep ${portee} : tout l'arbre, hors de la zone`)
  }
  assert.throws(() => fichiersDuGrep(nu, ['--cached'], 'roguelite', ['projets/roguelite']), REFUS)
  assert.throws(() => ecartsDuTravail(nu, 'projets/roguelite'), REFUS)
  assert.throws(() => fichiersIgnoresDe(nu, 'projets'), REFUS)
  assert.throws(() => etatDeLArbre(depotDe(join(DEPOT, SOURCES_DU_ROGUELITE))), REFUS, 'etatDeLArbre : un dépôt ouvert dans la zone')
  assert.ok(Array.isArray(etatDeLArbre(depotDe(join(DEPOT, SOURCES_DU_ROGUELITE), { porte: porteDuProjet('roguelite') }))))
  assert.throws(() => eolsDe(nu, ['package.json', MODULE_DU_ROGUELITE]), REFUS)
  assert.deepEqual(eolsDe(tous, [MODULE_DU_ROGUELITE]).map((e) => e.chemin), [MODULE_DU_ROGUELITE])
  const eols = (depot) => eolsDe(depot, []).map((e) => e.chemin)
  assert.ok(dansProjets(eols(tous)), 'témoin eolsDe : la passe de tous les projets lit tout l\'index')
  const eolsSans = eols(nu)
  assert.ok(eolsSans.length > 0 && !dansProjets(eolsSans), 'eolsDe : tout l\'index, hors de la zone')
  /** Les argv que `lecteur` pose à git sur ce dépôt, sous `porte` : l'exclusion se lit à l'argv, que l'arbre porte ou non
   *  un chemin sous projets/ à cet instant. */
  const argvs = (lecteur, porte) => {
    const vus = []
    lecteur(depotDe(DEPOT, { porte, spawn: (_git, args) => { vus.push(args); return { status: 0, stdout: '', stderr: '' } } }))
    return vus.flat()
  }
  for (const [nom, lecteur] of Object.entries({
    ecartsDuTravail: (d) => ecartsDuTravail(d),
    nonSuivisIgnoresDe: (d) => nonSuivisIgnoresDe(d),
    fichiersIgnoresDe: (d) => fichiersIgnoresDe(d, ':(glob)**/*.mjs'),
    etatDeLArbre: (d) => etatDeLArbre(d, { ignores: true }),
    eolsDe: (d) => eolsDe(d, []),
  })) {
    assert.ok(argvs(lecteur).includes(':(top,exclude)projets'), `${nom} : sans passe, la lecture exclut projets/`)
    assert.ok(!argvs(lecteur, porteDeTousLesProjets).includes(':(top,exclude)projets'), `${nom} : la passe de tous les projets n'exclut rien`)
  }
})

test('lireEnLot refuse un chemin sous projets/ sans la passe du dépôt', () => {
  assert.throws(() => lireEnLot(depotDe(DEPOT), INDEX, ['package.json', MODULE_DU_ROGUELITE]), REFUS)
  assert.throws(() => lireEnLot(depotDe(DEPOT, { porte: porteDuProjet('jeu-de-role') }), INDEX, [MODULE_DU_ROGUELITE]), REFUS)
  assert.match(lireEnLot(depotDe(DEPOT, { porte: porteDuProjet('roguelite') }), INDEX, [MODULE_DU_ROGUELITE]).get(MODULE_DU_ROGUELITE), /\S/)
})

test('entreesDe et shasDuTravail refusent un chemin sous projets/ sans la passe du dépôt', () => {
  const nu = depotDe(DEPOT)
  const tous = depotDe(DEPOT, { porte: porteDeTousLesProjets })
  assert.throws(() => entreesDe(nu, INDEX, ['package.json', MODULE_DU_ROGUELITE]), REFUS)
  assert.throws(() => entreesDe(nu, 'HEAD', [MODULE_DU_ROGUELITE]), REFUS)
  assert.throws(() => entreesDe(depotDe(DEPOT, { porte: porteDuProjet('jeu-de-role') }), INDEX, [MODULE_DU_ROGUELITE]), REFUS)
  assert.ok(entreesDe(tous, INDEX, [MODULE_DU_ROGUELITE]).has(MODULE_DU_ROGUELITE))
  assert.ok(entreesDe(nu, INDEX, ['package.json']).has('package.json'), 'hors de projets/ : aucune passe')
  assert.throws(() => shasDuTravail(nu, ['package.json', MODULE_DU_ROGUELITE]), REFUS)
  assert.match(shasDuTravail(depotDe(DEPOT, { porte: porteDuProjet('roguelite') }), [MODULE_DU_ROGUELITE]).get(MODULE_DU_ROGUELITE), /^[0-9a-f]{40}$/)
})

test('un dépôt d\'une autre racine n\'a pas de projets à garder', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'projets/p/a.txt': 'a\n' } })
  try {
    const fixture = depotDe(racine, { env: envDeDepotForge() })
    assert.deepEqual(listerImage(fixture, 'HEAD'), ['projets/p/a.txt'])
    assert.equal(lireEnLot(fixture, 'HEAD', ['projets/p/a.txt']).get('projets/p/a.txt'), 'a\n')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
