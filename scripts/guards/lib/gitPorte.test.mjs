// L'UNION À TROIS ISSUES, mesurée contre git RÉEL sur un dépôt jetable — jamais sur un double :
// c'est le CLASSEMENT des sorties de git qui doit être juste, et git seul dit ce qu'il écrit.
import { test } from 'node:test'
import { Buffer } from 'node:buffer'
import assert from 'node:assert/strict'
import { DEPOT } from './ticketsGh.mjs'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { STATUS_DLL_INIT_FAILED } from './spawnResilient.mjs'
import { ENV_GIT_FEINT, INDEX, OPTIONS_DE_L_HOTE, SUIVI, TRAVAIL } from './git/reperes.mjs'
import { GitIndisponible, classer, raisonCourte, reussi } from './git/verdict.mjs'
import {
  arbrePrincipal,
  brancheDe,
  cheminGit,
  depotDe,
  dossierDesHooks,
  dossierGitCommun,
  estSuperficiel,
  origineDe,
  racineDe,
  refsDistantes,
  shasDistants,
  tetesDistantes,
  urlOrigineAcceptee,
} from './gitPorte.mjs'
import {
  attributDe,
  eolsDe,
  estIgnore,
  etatDeLArbre,
  enfantsDirects,
  fichiersDuGrep,
  lireEnLot,
  listerImage,
  nonSuivisIgnoresDe,
  politiqueExclusionsDe,
} from './git/images.mjs'
import { branchesDe, combienDe, divergenceDe, estAncetre, journalDe, parentsDe, objetsNommes, shaDe } from './git/histoire.mjs'
import { ceQueFaitLeCommit, ceQuiChange } from './git/changements.mjs'
import { appliquerCorrectif, fetchOrigin, pousser } from './git/ecriture.mjs'
import { estRepertoire, natureDuChemin } from './natureDuChemin.mjs'
import { envDeDepotForge, instanceDeDepot, sousGitFeint } from './depotGabarit.mjs'
import { sourceGit } from './cssImages.mjs'
import { parUnitesDeCode } from './lister.mjs'
import { gitDe, lancerGit, lancesDeGit } from '../../test/gitDeBanc.mjs'
import { relireRequeteMesuree } from './gitPorte.mjs'
import { normaliserRequeteMesuree } from './requeteMesuree.mjs'
import { depot, depotDHistoire, depotFeint, forge, jeter, muet, poserUnePaireAmbigue, ZERO } from './gitPorte.testkit.mjs'

test('mesure 2456 : requêtes de cache hostiles refusées avant tout processus', () => {
  let appels = 0
  const d = depotDe(tmpdir(), { spawn: () => { appels++; return { status: 0, stdout: '', stderr: '' } } })
  for (const args of [['add', 'a'], ['log', '--output=sortie'], ['ls-files', '--with-tree=HEAD'], ['-c', 'alias.x=!echo danger', 'x'], ['log', '--ext-diff'], ['rev-parse', '--git-path', '../x']]) {
    assert.throws(() => relireRequeteMesuree(d, { args, cwd: '', status: 0, stdout: '', stderr: '' }), /non certifiable/)
  }
  for (const cwd of ['../dehors', '/dehors', '..\\dehors']) assert.throws(() => relireRequeteMesuree(d, { args: ['ls-files'], cwd, status: 0, stdout: '', stderr: '' }), /non certifiable/)
  assert.equal(appels, 0)
})

test('mesure 2456 : les racines dans arguments et résultats sont relatives au dépôt', () => {
  const q = (racine) => normaliserRequeteMesuree(racine, { args: ['ls-files', '--', `${racine}/a.md`], cwd: '', status: 0, stdout: `${racine}/a.md\n`, stderr: '' })
  assert.deepEqual(q(join(tmpdir(), 'un')), q(join(tmpdir(), 'deux')))
  const d = depotDe(tmpdir(), { spawn: () => ({ status: 0, stdout: 'lu', stderr: 'avertissement jamais lu' }) })
  const stdoutSeul = { args: ['ls-files'], cwd: '', canal: 'stdout', status: 0, stdout: 'lu', stderr: '' }
  assert.deepEqual(relireRequeteMesuree(d, stdoutSeul), stdoutSeul)
  assert.equal(relireRequeteMesuree(d, { ...stdoutSeul, canal: undefined }).stderr, 'avertissement jamais lu')
})

// #2475 / #2477
test('politique Git : absent, vide, valeurs multiples et chemins relatifs sont distincts', t => {
  const { racine } = instanceDeDepot({ fichiers: { '.gitignore': '', 'suivi.log': 'suivi' } })
  t.after(() => jeter(racine))
  writeFileSync(join(racine, '.gitignore'), '*.log\n')
  const env = { ...envDeDepotForge(), HOME: join(racine, 'home distinct'), XDG_CONFIG_HOME: join(racine, 'xdg avec espaces') }
  const d = depotDe(racine, { env })
  const standard = politiqueExclusionsDe(d)
  assert.deepEqual(standard.global, { configuration: [], origine: 'standard', chemin: join(env.XDG_CONFIG_HOME, 'git', 'ignore') })
  assert.equal(standard.exclude.chemin, join(racine, '.git', 'info', 'exclude'))
  const valeurs = ['premier avec espaces', 'second\navec retour']
  for (const valeur of valeurs) lancerGit(['config', '--add', 'core.excludesFile', valeur], { cwd: racine, env })
  assert.deepEqual(politiqueExclusionsDe(d).global, { configuration: valeurs, origine: 'configuree', chemin: join(racine, valeurs[1]) })
  lancerGit(['config', '--add', 'core.excludesFile', ''], { cwd: racine, env })
  assert.deepEqual(politiqueExclusionsDe(d).global, { configuration: [...valeurs, ''], origine: 'desactivee', chemin: null })
  writeFileSync(join(racine, 'non-suivi.log'), 'ignoré')
  assert.deepEqual([...nonSuivisIgnoresDe(d)], ['non-suivi.log'])
})

// #2475 / #2477
test('politique Git : HOME, XDG et expansion Git partagent un environnement injecté ou fourni', t => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a' } })
  t.after(() => jeter(racine))
  const env = { ...envDeDepotForge(), HOME: join(racine, 'home injecté') }
  delete env.XDG_CONFIG_HOME
  assert.equal(politiqueExclusionsDe(depotDe(racine, { env })).global.chemin, join(env.HOME, '.config', 'git', 'ignore'))
  lancerGit(['config', 'core.excludesFile', '~/exclusion avec espaces'], { cwd: racine, env })
  assert.equal(politiqueExclusionsDe(depotDe(racine, { env })).global.chemin.replaceAll('\\', '/'), join(env.HOME, 'exclusion avec espaces').replaceAll('\\', '/'))
  let resolutions = 0
  const vus = []
  const d = depotDe(racine, { env: () => { resolutions++; return { HOME: env.HOME, XDG_CONFIG_HOME: 'xdg relatif' } }, spawn: (_git, args, opts) => {
    vus.push(opts.env)
    return { status: 0, stdout: args.includes('config') ? '' : (args.includes('--show-toplevel') ? racine : join(racine, '.git', 'info', 'exclude')) + '\n', stderr: '' }
  } })
  assert.equal(politiqueExclusionsDe(d).global.chemin, join(racine, 'xdg relatif', 'git', 'ignore'))
  assert.equal(resolutions, 1)
  assert.equal(vus.length, 3)
  for (const v of vus) assert.deepEqual(v, { HOME: env.HOME, XDG_CONFIG_HOME: 'xdg relatif', LC_ALL: 'C' })
})

// #2475 / #2477
test('politique Git : info/exclude du common worktree est un chemin effectif absolu', t => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a' } })
  const lie = join(mkdtempSync(join(tmpdir(), 'politique-lie-')), 'arbre')
  t.after(() => { jeter(join(lie, '..')); jeter(racine) })
  lancerGit(['worktree', 'add', '--detach', lie, 'HEAD'], { cwd: racine })
  const premier = politiqueExclusionsDe(forge(racine))
  const second = politiqueExclusionsDe(forge(lie))
  assert.equal(second.exclude.chemin, premier.exclude.chemin)
})

// #2475 / #2477
test('politique Git : panne, signal et statut inattendu lèvent même sous enPanne', () => {
  for (const resultat of [{ status: 1, stdout: '', stderr: '' }, { status: null, signal: 'SIGTERM', stdout: '', stderr: 'interrompu' }, { status: 128, stdout: '', stderr: 'configuration malformée' }, { status: null, stdout: '', stderr: '' }]) {
    for (const question of [politiqueExclusionsDe, nonSuivisIgnoresDe]) {
      const pannes = []
      const d = depotFeint(tmpdir(), () => resultat, (raison) => pannes.push(raison))
      assert.throws(() => question(d), e => e instanceof GitIndisponible && e.diagnostic.status === resultat.status && (resultat.signal ? e.diagnostic.signal === resultat.signal : true))
      assert.deepEqual(pannes, [])
    }
  }
})

// #2475 / #2477
test('politique Git : NUL conserve espaces et retours, config invalide reste une panne réelle', t => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a' } })
  t.after(() => jeter(racine))
  const d = depotFeint(racine, args => ({ status: 0, stdout: args[0] === 'ls-files' ? 'avec espaces\0avec\nretour\0cache/\0' : 'core.excludesfile\nincomplet', stderr: '' }))
  assert.deepEqual([...nonSuivisIgnoresDe(d)], ['avec espaces', 'avec\nretour', 'cache'])
  assert.throws(() => politiqueExclusionsDe(d), e => e instanceof GitIndisponible && e.diagnostic.status === 0 && e.diagnostic.stdout === 'core.excludesfile\nincomplet')
  writeFileSync(join(racine, '.git', 'config'), '[section invalide\n')
  assert.throws(() => politiqueExclusionsDe(forge(racine)), e => e instanceof GitIndisponible && /bad config|config.*invalid|invalid.*config/i.test(e.message) && e.diagnostic.status !== 0)
})

// #2475 / #2477
test('politique Git : bare sans égal est invalide, vide avec égal désactive réellement', t => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a' } })
  t.after(() => jeter(racine))
  const fichier = join(racine, '.git', 'config')
  const original = readFileSync(fichier)
  writeFileSync(fichier, Buffer.concat([original, Buffer.from('\n[core]\nexcludesFile\n')]))
  const predicate = e => e instanceof GitIndisponible && e.diagnostic.status === 128 && /missing value.*core.excludesfile/.test(e.diagnostic.stderr)
  assert.throws(() => politiqueExclusionsDe(forge(racine)), predicate)
  assert.throws(() => nonSuivisIgnoresDe(forge(racine)), predicate)
  writeFileSync(fichier, Buffer.concat([original, Buffer.from('\n[core]\nexcludesFile =\n')]))
  assert.deepEqual(politiqueExclusionsDe(forge(racine)).global, { configuration: [''], origine: 'desactivee', chemin: null })
  assert.deepEqual([...nonSuivisIgnoresDe(forge(racine))], [])
})

// #2475 / #2477
test('racineDe stricte : aucune panne, réponse relative ou vide ne replie sur le cwd', () => {
  for (const resultat of [{ status: 1, stdout: '', stderr: '' }, { status: 128, stdout: '', stderr: 'racine refusée' }, { status: 0, stdout: 'relatif\n', stderr: '' }, { status: 0, stdout: '', stderr: '' }]) {
    const pannes = []
    const d = depotFeint(tmpdir(), () => resultat, raison => pannes.push(raison))
    assert.throws(() => racineDe(d, { strict: true, environnement: {} }), e => e instanceof GitIndisponible && e.diagnostic.status === resultat.status && e.diagnostic.stdout === resultat.stdout)
    assert.deepEqual(pannes, [])
  }
  const chemin = join(tmpdir(), 'racine avec espace final ')
  assert.equal(racineDe(depotFeint(tmpdir(), () => ({ status: 0, stdout: chemin + '\n', stderr: '' })), { strict: true }), chemin)
})

test('appliquerCorrectif garde ses arguments et distingue application et présence inverse', () => {
  const cible = { patch: 'patches/correctif.patch', include: 'node_modules/paquet/fichier.js' }
  for (const [statuses, attendu] of [[[0, 0], true], [[1, 0], false]]) {
    const appels = []
    const d = depotDe(tmpdir(), { env: {}, spawn: (commande, args, options) => {
      appels.push({ commande, args, options })
      return { status: statuses[appels.length - 1], stderr: 'diagnostic conservé', stdout: '' }
    } })
    assert.equal(appliquerCorrectif(d, cible), attendu)
    assert.equal(appels.length, 2)
    for (const appel of appels) {
      assert.equal(appel.commande, 'git')
      assert.equal(appel.options.cwd, tmpdir())
      assert.deepEqual(appel.args.slice(0, 5), ['-c', 'core.autocrlf=false', 'apply', '--whitespace=error', `--include=${cible.include}`])
      assert.deepEqual(appel.args.slice(-2), ['--', cible.patch])
    }
    assert.deepEqual(appels[0].args.slice(5, -2), ['--check'])
    assert.deepEqual(appels[1].args.slice(5, -2), attendu ? [] : ['--reverse', '--check'])
  }
})

test('appliquerCorrectif refuse incompatibilité, application échouée et statuts anormaux', () => {
  const cible = { patch: 'patches/correctif.patch', include: 'paquet/fichier.js' }
  for (const statuses of [[1, 1], [0, 1], [0, 2], [2], [128], [null], [undefined], [1, 128]]) {
    let appels = 0
    const d = depotDe(tmpdir(), { env: {}, spawn: () => ({ status: statuses[appels++], stderr: `diagnostic ${appels}`, stdout: `sortie ${appels}` }) })
    assert.throws(() => appliquerCorrectif(d, cible), erreur => {
      if (statuses[0] === 1 && statuses[1] === 1) {
        assert.equal(erreur.name, 'AggregateError')
        assert.deepEqual(erreur.errors.map(e => [e.status, e.stderr]), [[1, 'diagnostic 1'], [1, 'diagnostic 2']])
        assert.equal(erreur.cause, erreur.errors[1])
      } else {
        assert.equal(erreur.name, 'CorrectifRefuse')
        assert.equal(erreur.status, statuses[appels - 1])
        assert.equal(erreur.stderr, `diagnostic ${appels}`)
        assert.equal(erreur.stdout, `sortie ${appels}`)
      }
      return true
    })
    assert.equal(appels, statuses.length)
  }
})

test('appliquerCorrectif refuse les chemins hors portée et les motifs avant tout lancement', () => {
  const d = depotDe(tmpdir(), { spawn: () => assert.fail('Chemin refusé avant Git') })
  for (const chemin of ['', '../ailleurs', 'a/../ailleurs', '/absolu', 'C' + ':/absolu', 'a\\b', '-p0', 'a/*', 'a/?', 'a/[bc]', 'a/{b,c}', 'a\nfin', 'a//b', './a']) {
    assert.throws(() => appliquerCorrectif(d, { patch: chemin, include: 'paquet/fichier.js' }), /chemins relatifs littéraux bornés/)
    assert.throws(() => appliquerCorrectif(d, { patch: 'patches/correctif.patch', include: chemin }), /chemins relatifs littéraux bornés/)
  }
})

test('appliquerCorrectif réel ne touche que le chemin inclus et reste idempotent', t => {
  const racine = mkdtempSync(join(tmpdir(), 'git-correctif-'))
  t.after(() => jeter(racine))
  mkdirSync(join(racine, 'paquet'))
  for (const nom of ['cible', 'autre']) writeFileSync(join(racine, `paquet/${nom}.txt`), 'avant\n')
  const patch = ['cible', 'autre'].map(nom => `diff --git a/paquet/${nom}.txt b/paquet/${nom}.txt\n--- a/paquet/${nom}.txt\n+++ b/paquet/${nom}.txt\n@@ -1 +1 @@\n-avant\n+apres\n`).join('')
  writeFileSync(join(racine, 'correctif.patch'), patch)
  const d = forge(racine)
  const cible = { patch: 'correctif.patch', include: 'paquet/cible.txt' }
  assert.equal(appliquerCorrectif(d, cible), true)
  assert.equal(readFileSync(join(racine, cible.include), 'utf8'), 'apres\n')
  assert.equal(readFileSync(join(racine, 'paquet/autre.txt'), 'utf8'), 'avant\n')
  assert.equal(appliquerCorrectif(d, cible), false)
  writeFileSync(join(racine, cible.include), 'incompatible\n')
  assert.throws(() => appliquerCorrectif(d, cible), /Correctif inapplicable/)
  assert.equal(readFileSync(join(racine, cible.include), 'utf8'), 'incompatible\n')
})

test('env fournisseur : une résolution par interrogation, objet partagé avec les rejeux et la feinte', () => {
  let resolutions = 0
  let fourni
  const vus = []
  const d = depotDe(tmpdir(), {
    env: () => {
      resolutions += 1
      fourni = { ...envDeDepotForge(), [ENV_GIT_FEINT]: JSON.stringify([{ si: ['--git-path', 'feint'], status: 0, stdout: 'feinte\n' }]) }
      return fourni
    },
    attendre: () => {},
    spawn: (_git, _args, options) => {
      vus.push(options.env)
      return vus.length < 3 ? { status: STATUS_DLL_INIT_FAILED, stdout: '', stderr: '' } : { status: 0, stdout: 'réel\n', stderr: '' }
    },
  })
  assert.equal(cheminGit(d, 'réel'), 'réel')
  assert.equal(resolutions, 1)
  assert.equal(vus.length, 3)
  for (const env of vus) assert.deepEqual(env, { ...fourni, LC_ALL: 'C' })
  const avant = fourni
  assert.equal(cheminGit(d, 'feint'), 'feinte')
  assert.equal(resolutions, 2)
  assert.notEqual(fourni, avant)
  assert.equal(vus.length, 3, 'la décision de feinte lit le fournisseur, sans spawn')
})

test('env fournisseur : absence, promesse et retour invalide sont nommés sans repli ni enPanne', () => {
  for (const retour of [undefined, null, 42, 'env', [], new Date(0), new Map(), { LANG: 1 }, Promise.resolve({}), { then: () => {} }]) {
    let resolutions = 0
    const pannes = []
    const d = depotDe(tmpdir(), {
      env: () => { resolutions += 1; return retour },
      spawn: () => assert.fail('aucun processus pour un fournisseur invalide'),
      enPanne: (raison) => pannes.push(raison),
    })
    assert.throws(() => cheminGit(d, 'x'), (e) => e instanceof TypeError && /gitPorte.*fournisseur.*env/i.test(e.message))
    assert.equal(resolutions, 1)
    assert.deepEqual(pannes, [])
  }
})

const reponseDeFusion = (args, version = 'git version 2.45.1\n') => ({
  status: 0,
  stdout: args.includes('version') ? version
    : args.includes('rev-list') ? 'abc aaaa p1 p2\n'
      : args.includes('hash-object') ? 'vide\n'
        : args.includes('merge-tree') ? '1\0bbbb\0\0' : '',
  stderr: '',
})

test('env fournisseur : versions ancienne/récente dans les deux ordres, même poignée et retour hors contexte', () => {
  for (const ordre of [['2.39', '2.45'], ['2.45', '2.39']]) {
    const d = depotDe(tmpdir(), { env: envDeDepotForge, spawn: (_git, args) => reponseDeFusion(args) })
    const lireFusion = () => ceQueFaitLeCommit(d, 'abc').chemins()
    assert.deepEqual(lireFusion(), [])
    for (const version of ordre) {
      sousGitFeint([{ si: ['version'], status: 0, stdout: `git version ${version}.0\n` }], () => {
        if (version === '2.39') assert.throws(lireFusion, (e) => e instanceof GitIndisponible && /git 2\.39 ne sait pas/.test(e.raison))
        else assert.deepEqual(lireFusion(), [])
      })
      assert.deepEqual(lireFusion(), [], 'hors contexte la version du lanceur fait de nouveau foi')
    }
  }
})

test('env objet ou défaut : version et arbre vide lus une fois par dépôt, environnement de lancement conservé', () => {
  for (const env of [undefined, envDeDepotForge()]) {
    let versions = 0
    let vides = 0
    const d = depotDe(tmpdir(), { env, spawn: (_git, args, options) => {
      assert.deepEqual(options.env, { ...(env ?? process.env), LC_ALL: 'C' })
      if (args.includes('version')) versions += 1
      if (args.includes('hash-object')) vides += 1
      return reponseDeFusion(args)
    } })
    assert.deepEqual(ceQueFaitLeCommit(d, 'abc').chemins(), [])
    assert.deepEqual(ceQueFaitLeCommit(d, 'abc').chemins(), [])
    assert.equal(versions, 1)
    assert.equal(vides, 1)
  }
})

// Le SPAWN QUI N'A PAS DÉMARRÉ (#1729) : node écrit le même « spawnSync git ENOENT » quand le
// binaire manque et quand le `cwd` demandé n'existe pas. Le second est le cas RÉEL mesuré : une
// porte y renvoyait « rejouer depuis un arbre où git répond » alors que git répondait.
test('un dépôt dont le cwd est INEXISTANT se nomme, il ne se confond pas avec un git absent', () => {
  const jamais = join(tmpdir(), `cwd-absent-${process.pid}`)
  const vu = estAncetre(depotDe(jamais), 'HEAD', 'HEAD')
  assert.equal(vu.disponible, false)
  assert.equal(vu.raison, raisonCourte(`cwd inexistant : ${jamais}`))

  const sansGit = classer({ error: new Error('spawnSync git ENOENT') }, { cwd: tmpdir() })
  assert.match(sansGit.raison, /git introuvable/, 'cwd répertoire → la cause restante est le binaire')
})

test('un dépôt dont le cwd EXISTE sans être un répertoire se nomme pour ce qu’il est', () => {
  const { racine } = depot()
  try {
    const fichier = join(racine, 'a.txt')
    assert.equal(natureDuChemin(fichier), 'fichier')
    assert.equal(estRepertoire(fichier), false)
    assert.equal(estRepertoire(racine), true)
    // MÊME verdict sur les deux plateformes, où l'OS ne rend PAS le même code (ENOENT sur win32,
    // ENOTDIR sur POSIX — rouge de CI Linux mesuré sur le run 34815975288).
    const vu = estAncetre(depotDe(fichier), 'HEAD', 'HEAD')
    assert.equal(vu.disponible, false)
    assert.equal(vu.raison, raisonCourte(`cwd qui n'est pas un répertoire : ${fichier}`))
  } finally { jeter(racine) }
})

test('estAncetre : vrai, faux, et un sha inconnu qui rend ABSENT', () => {
  const { racine, premier, second } = depot()
  try {
    assert.deepEqual(estAncetre(forge(racine), premier, second), { disponible: true, valeur: true })
    assert.deepEqual(estAncetre(forge(racine), second, premier), { disponible: true, valeur: false })
    const absent = estAncetre(forge(racine), ZERO, 'HEAD')
    assert.equal(absent.disponible && absent.absent, true)
    assert.equal(absent.diagnostic.status, 128)
  } finally { jeter(racine) }
})

test('fetchOrigin : une origine LOCALE réelle met `origin/main` à jour ; sans origine, INDISPONIBLE', () => {
  const amont = depot()
  const aval = mkdtempSync(join(tmpdir(), 'git-aval-'))
  try {
    lancerGit(['clone', '-q', '--no-local', amont.racine, aval])
    // La ref distante est SUPPRIMÉE localement : seul un fetch réel peut la remettre.
    lancerGit(['update-ref', '-d', 'refs/remotes/origin/main'], { cwd: aval })
    assert.equal(shaDe(forge(aval), 'origin/main'), null)
    const vu = fetchOrigin(forge(aval))
    assert.equal(vu.disponible, true, vu.raison)
    assert.equal(shaDe(forge(aval), 'origin/main'), amont.second)

    const sansOrigine = fetchOrigin(forge(amont.racine))
    assert.equal(sansOrigine.disponible, false)
  } finally {
    jeter(amont.racine)
    jeter(aval)
  }
})

test('#2626 pousser : bail SHA exactement 40 ou 64, aucune longueur intermédiaire', () => {
  const appels = []
  const d = depotFeint(tmpdir(), (args) => { appels.push(args); return { status: 0, stdout: '', stderr: '' } })
  for (const n of [40, 64]) assert.equal(reussi(pousser(d, { vers: 'chantier/2626', bail: 'a'.repeat(n) })), true)
  for (const n of [39, ...Array.from({ length: 23 }, (_, i) => i + 41), 65])
    assert.throws(() => pousser(d, { vers: 'chantier/2626', bail: 'a'.repeat(n) }), /bail SHA explicite invalide/)
  assert.equal(appels.length, 2)
})

test('#2626 fetchOrigin objets : lot exclusif dédupliqué, SHA complets et borne distante', () => {
  const appels = []
  const d = depotDe(tmpdir(), { spawn: (_git, args, opts) => { appels.push({ args, timeout: opts.timeout }); return { status: 0, stdout: '', stderr: '' } } })
  const a = 'a'.repeat(40), b = 'b'.repeat(64)
  assert.equal(reussi(fetchOrigin(d, { objets: [a, b, a] })), true)
  assert.deepEqual(appels, [{ args: ['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--refmap=', 'origin', a, b], timeout: 60000 }])
  for (const opts of [{ objets: [] }, { objets: [a], branche: undefined }, { objets: 'a' }, { objets: [null] }, ...[39, 41, 63, 65].map((n) => ({ objets: ['a'.repeat(n)] }))])
    assert.throws(() => fetchOrigin(d, opts), /objets/)
  assert.equal(appels.length, 1)
})

test('#2626 refsDistantes : une annonce malformée reste illisible', () => {
  for (const stdout of ['illisible\n', `${'a'.repeat(41)}\trefs/heads/x\n`, `${'a'.repeat(40)}\n`, `${'a'.repeat(40)} refs/heads/x surplus\n`]) {
    const d = depotFeint(tmpdir(), () => ({ status: 0, stdout, stderr: '' }))
    assert.equal(refsDistantes(d), null)
  }
  const sha = 'b'.repeat(64)
  const d = depotFeint(tmpdir(), () => ({ status: 0, stdout: `${sha}\trefs/heads/x\n`, stderr: '' }))
  assert.deepEqual(refsDistantes(d), new Map([['refs/heads/x', sha]]))
})

test('#2626 objetsNommes : objet et cible pelée en UN lot — étiquette vers blob, blob, commit, absent, ambigu', () => {
  const d = depotDHistoire()
  try {
    const { dansHead, commun } = poserUnePaireAmbigue(d, d.racine)
    const blob = d.git('rev-parse', 'HEAD:scripts/racine.txt')
    d.git('tag', '-a', 'blob', '-m', 'blob', blob)
    const tag = d.git('rev-parse', 'refs/tags/blob')
    const { valeur, lances } = lancesDeGit(() => objetsNommes(d.depot(), [tag, blob, dansHead, 'f'.repeat(40), dansHead.slice(0, commun)]))
    assert.deepEqual(valeur, [
      { objet: tag, pele: { sha: blob, type: 'blob' } },
      { objet: blob, pele: { sha: blob, type: 'blob' } },
      { objet: dansHead, pele: { sha: dansHead, type: 'commit' } },
      { objet: null, pele: null },
      { objet: null, pele: null },
    ])
    assert.equal(lances.length, 1, `lancements : ${JSON.stringify(lances)}`)
    assert.deepEqual(objetsNommes(d.depot(), []), [])
    assert.equal(shaDe(d.depot(), blob), null)
  } finally { d.jeter() }
})

test('shasDistants : UN `ls-remote` rend le sha de chaque ref de l’origine, `null` pour l’absente, sans poser AUCUNE ref locale', () => {
  const amont = depot()
  const aval = mkdtempSync(join(tmpdir(), 'git-aval-'))
  try {
    lancerGit(['clone', '-q', '--no-local', amont.racine, aval])
    lancerGit(['update-ref', '-d', 'refs/remotes/origin/main'], { cwd: aval })
    const argv = []
    const d = depotDe(aval, { env: envDeDepotForge(), spawn: (git, args, o) => { argv.push(args.slice(OPTIONS_DE_L_HOTE.length)); return spawnSync(git, args, o) } })
    assert.deepEqual(shasDistants(d, ['refs/heads/main', 'refs/heads/jamais']), new Map([['refs/heads/main', amont.second], ['refs/heads/jamais', null]]))
    assert.deepEqual(argv, [['ls-remote', 'origin', 'refs/heads/main', 'refs/heads/jamais']])
    assert.equal(shaDe(forge(aval), 'origin/main'), null, 'une LECTURE : la ref de suivi supprimée le reste')
    assert.throws(() => shasDistants(forge(amont.racine), ['refs/heads/main']), GitIndisponible, 'sans origine : une panne nommée, jamais « absente »')
    assert.throws(() => shasDistants(d, ['--upload-pack=x']), /ni vide ni un drapeau/)
    assert.equal(argv.length, 1, 'une ref-drapeau n’atteint pas git')
  } finally {
    jeter(amont.racine)
    jeter(aval)
  }
})

test('tetesDistantes : UN `ls-remote` rend TOUTES les têtes de l’origine, et elles seules, sans poser AUCUNE ref locale', () => {
  const amont = depot()
  const aval = mkdtempSync(join(tmpdir(), 'git-aval-'))
  try {
    amont.g('branch', 'chantier/9', amont.premier)
    amont.g('tag', 'v1', amont.premier)
    lancerGit(['clone', '-q', '--no-local', amont.racine, aval])
    lancerGit(['update-ref', '-d', 'refs/remotes/origin/main'], { cwd: aval })
    const argv = []
    const d = depotDe(aval, { env: envDeDepotForge(), spawn: (git, args, o) => { argv.push(args.slice(OPTIONS_DE_L_HOTE.length)); return spawnSync(git, args, o) } })
    assert.deepEqual(tetesDistantes(d), new Map([['refs/heads/chantier/9', amont.premier], ['refs/heads/main', amont.second]]))
    assert.deepEqual(argv, [['ls-remote', 'origin', 'refs/heads/*']])
    argv.length = 0
    assert.equal(refsDistantes(d).get('refs/tags/v1'), amont.premier)
    assert.deepEqual(argv, [['ls-remote', 'origin']])
    assert.equal(shaDe(forge(aval), 'origin/main'), null, 'une LECTURE : la ref de suivi supprimée le reste')
    assert.throws(() => tetesDistantes(forge(amont.racine)), GitIndisponible, 'sans origine : une panne nommée, jamais « aucune tête »')
  } finally {
    jeter(amont.racine)
    jeter(aval)
  }
})

// L'ARBRE PRINCIPAL : la résolution que trois outils re-posaient à la main. Les formes de réponse
// sont jouées avec un lanceur INJECTÉ (aucun sous-module à fabriquer sur le disque pour cela), puis le
// fait qui compte est mesuré contre git RÉEL : depuis un WORKTREE, la réponse est l'arbre principal.
test('arbrePrincipal : le PARENT du .git commun, séparateurs POSIX, casse CONSERVÉE', () => {
  const gitQuiRend = (cwd, stdout) => depotFeint(cwd, (args) => {
    assert.deepEqual(args, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
    return { status: 0, stdout, stderr: '' }
  })
  assert.deepEqual(arbrePrincipal(gitQuiRend('/x/Game/.wt-42', '/x/Game/.git\n')),
    { disponible: true, valeur: '/x/Game' })
  // La casse rendue sert de `cwd` et de préfixe de cible : l'abaisser casserait un chemin
  // case-sensible (les fixtures `mkdtemp` de ce dépôt en portent, et `test:ops` tourne sur ubuntu).
  assert.deepEqual(arbrePrincipal(gitQuiRend('/tmp/depot-Ab9Z/.wt-42', '/tmp/depot-Ab9Z/.git')),
    { disponible: true, valeur: '/tmp/depot-Ab9Z' })
  assert.deepEqual(arbrePrincipal(gitQuiRend('\\x\\Game', '\\x\\Game\\.git\n')),
    { disponible: true, valeur: '/x/Game' })
})

test('arbrePrincipal : deux refus NOMMÉS, jamais un repli sur le cwd', () => {
  const gitQuiRend = (cwd, stdout) => depotFeint(cwd, () => ({ status: 0, stdout, stderr: '' }))

  // Git MUET : la seule forme que le premier refus garde, et elle s'injecte (git ne la produit pas).
  for (const vide of ['', '   ']) {
    const vu = arbrePrincipal(gitQuiRend('/x/nu.git', vide))
    assert.equal(vu.disponible, false, `« ${JSON.stringify(vide)} » : rien ne se déduit d'une réponse vide`)
    assert.match(vu.raison, /rend une réponse vide/)
    assert.equal(vu.valeur, undefined, 'aucune valeur : surtout pas le cwd')
  }

  // Le DÉPÔT NU est mesuré contre git RÉEL : sous `--path-format=absolute` il rend son chemin ABSOLU
  // (`…/depot.git`), jamais `.` — c'est le second refus qui le NOMME.
  const base = mkdtempSync(join(tmpdir(), 'nu-'))
  const nu = join(base, 'depot.git')
  try {
    lancerGit(['init', '-q', '--bare', nu])
    const vuNu = arbrePrincipal(forge(nu))
    assert.equal(vuNu.disponible, false, "un dépôt nu n'a pas d'arbre principal")
    assert.match(vuNu.raison, /hors d'un arbre/)
    assert.match(vuNu.raison, /dépôt nu/, 'le refus NOMME le dépôt nu')
    assert.equal(vuNu.valeur, undefined, 'aucune valeur : surtout pas le cwd')
  } finally { jeter(base) }

  const sousModule = arbrePrincipal(gitQuiRend('/x/Game/sub', '/x/Game/.git/modules/sub\n'))
  assert.equal(sousModule.disponible, false)
  assert.match(sousModule.raison, /hors d'un arbre/)
  assert.match(sousModule.raison, /sous-module ou --separate-git-dir/)
  assert.match(sousModule.raison, /modules\/sub/, 'le refus porte ce que git a rendu')

  const jamais = join(tmpdir(), `arbre-absent-${process.pid}`)
  const enPanne = arbrePrincipal(depotFeint(jamais, () => ({ error: new Error('spawnSync git ENOENT'), status: null })))
  assert.equal(enPanne.disponible, false)
  assert.match(enPanne.raison, /cwd inexistant : /)
  const court = `/inexistant-${process.pid}`
  const nommeParLeMotif = arbrePrincipal(depotFeint(court, () => ({ error: new Error('spawnSync git ENOENT'), status: null })))
  assert.equal(nommeParLeMotif.raison.split(court).length - 1, 1, `le cwd se nomme une fois : ${nommeParLeMotif.raison}`)

  const horsDepot = arbrePrincipal(depotFeint('/x', () => ({ status: 128, stdout: '', stderr: 'fatal: bad revision' })))
  assert.equal(horsDepot.disponible, false)
  assert.match(horsDepot.raison, /git n'y connaît pas de dépôt/)

  const code = arbrePrincipal(depotFeint('/x', () => ({ status: 128, stdout: '', stderr: '' })))
  assert.equal(code.disponible, false)
  assert.match(code.raison, /rend 128/)
})

for (const [nom, reponse, issue, motif] of [
  ['objet absent', { status: 128, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive`, stderr: `${'note stderr\n'.repeat(50)}fatal: bad revision — cause stderr tardive` }, 'refus', "git n'y connaît pas de dépôt"],
  ['code nonzero et stderr vide', { status: 17, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive`, stderr: '' }, 'refus', 'rend 17'],
  ['lancement', { status: null, stdout: 'flux de lancement', stderr: 'cause de lancement', error: new Error('spawnSync git ENOENT') }, 'lancement', 'git introuvable'],
  ['interruption', { status: null, stdout: 'flux interrompu', stderr: 'cause interruption', signal: 'SIGTERM' }, 'interruption', 'SIGTERM'],
]) test(`arbrePrincipal : diagnostic complet — ${nom}`, () => {
  const vu = arbrePrincipal(depotFeint(tmpdir(), () => reponse))
  assert.equal(vu.disponible, false)
  assert.equal(vu.issue, issue)
  assert.ok(vu.raison.startsWith('arbre principal non résolu :'))
  assert.ok(vu.raison.includes(motif))
  assert.equal(vu.diagnostic.status, reponse.status)
  for (const flux of ['stdout', 'stderr']) {
    assert.equal(vu.diagnostic[flux], reponse[flux])
    if (reponse[flux]) assert.ok(vu.raison.includes(reponse[flux]), `${flux} intégral dans le refus`)
  }
  if (reponse.error) assert.equal(vu.diagnostic.error, reponse.error)
  if (reponse.signal) assert.equal(vu.diagnostic.signal, reponse.signal)
})

test('arbrePrincipal : refus structurel sans fait de processus inventé', () => {
  for (const reponse of [undefined, { status: 0, stdout: '', stderr: '' }, { status: 0, stdout: '/depot.git', stderr: '' }]) {
    const vu = arbrePrincipal(depotFeint(tmpdir(), () => reponse))
    assert.equal(vu.disponible, false)
    assert.equal(vu.issue, 'mesure')
    assert.equal(Object.hasOwn(vu, 'diagnostic'), false)
  }
})

test('arbrePrincipal : sous un cwd de plus de 200 caractères, le refus garde son MOTIF (git réel)', () => {
  const base = mkdtempSync(join(tmpdir(), 'profond-'))
  // 210 : au-delà de RAISON_MAX (gitPorte.mjs), en deçà de MAX_PATH (win32) avec les fichiers d'un `git init --bare`.
  const profond = join(base, 'a'.repeat(209 - join(base, 'depot.git').length))
  const nu = join(profond, 'depot.git')
  try {
    mkdirSync(profond, { recursive: true })
    lancerGit(['init', '-q', '--bare', nu])
    assert.equal(nu.length, 210, `cwd de ${nu.length} caractères`)
    const vuNu = arbrePrincipal(forge(nu))
    assert.equal(vuNu.disponible, false)
    assert.match(vuNu.raison, /^arbre principal non résolu : répertoire git hors d'un arbre — dépôt nu/)

    const vide = arbrePrincipal(depotFeint(nu, () => ({ status: 0, stdout: '', stderr: '' })))
    assert.match(vide.raison, /^arbre principal non résolu : git rev-parse --git-common-dir rend une réponse vide/)

    const jamais = join(profond, 'absent')
    const enPanne = arbrePrincipal(depotFeint(jamais, () => ({ error: new Error('spawnSync git ENOENT'), status: null })))
    assert.match(enPanne.raison, /^arbre principal non résolu : cwd inexistant :/)
  } finally { jeter(base) }
})

test('arbrePrincipal : depuis un WORKTREE RÉEL, la réponse est l’arbre PRINCIPAL (git réel)', () => {
  const { racine, g } = depot()
  const lie = join(racine, '.wt-sonde')
  try {
    g('worktree', 'add', '-q', '-b', 'sonde', lie)
    const depuisLie = arbrePrincipal(forge(lie))
    const depuisPrincipal = arbrePrincipal(forge(racine))
    assert.equal(depuisLie.disponible, true, depuisLie.raison)
    assert.equal(depuisLie.valeur, depuisPrincipal.valeur, 'le worktree et le principal répondent le MÊME arbre')
    assert.equal(depuisLie.valeur.toLowerCase(), racine.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase())
    assert.equal(natureDuChemin(depuisLie.valeur), 'repertoire', 'la valeur est utilisable comme cwd')
  } finally { jeter(racine) }
})

test('dossierGitCommun : namespace administratif réel partagé, refus structurels conservés', () => {
  const { racine, g } = depot()
  const lie = join(racine, '.wt-admin')
  try {
    g('worktree', 'add', '-q', '-b', 'admin', lie)
    const principal = dossierGitCommun(forge(racine))
    const depuisLie = dossierGitCommun(forge(lie))
    assert.equal(principal.disponible, true, principal.raison)
    assert.equal(depuisLie.valeur, principal.valeur)
    assert.equal(principal.valeur.toLowerCase(), join(racine, '.git').replace(/\\/g, '/').toLowerCase())
    assert.equal(natureDuChemin(depuisLie.valeur), 'repertoire')
    for (const stdout of ['', '/x/nu.git', '/x/Game/.git/modules/sub']) {
      const d = () => depotFeint('/x/Game/sub', () => ({ status: 0, stdout, stderr: '' }))
      assert.deepEqual(dossierGitCommun(d()), arbrePrincipal(d()))
    }
  } finally { jeter(racine) }
})

test('listerImage : l’unique listeur d’image — ref, INDEX, SUIVI et TRAVAIL rendent chacun LEURS fichiers ; enfantsDirects en projette les noms', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'd/a.txt': 'a\n', 'd/s/b.txt': 'b\n', 'x.txt': 'x\n' }, message: 'socle' })
  const d = forge(racine)
  try {
    lancerGit(['rm', '-q', '--cached', 'd/a.txt'], { cwd: racine })
    writeFileSync(join(racine, 'd/neuf.txt'), 'n\n')
    assert.deepEqual(listerImage(d, 'HEAD', 'd'), ['d/a.txt', 'd/s/b.txt'])
    assert.deepEqual(listerImage(d, INDEX, 'd'), ['d/s/b.txt'], 'retiré de l’index : hors de ce que le commit emporte')
    assert.deepEqual(listerImage(d, SUIVI, 'd'), ['d/s/b.txt'], 'les chemins suivis : ni le retiré ni le non-suivi')
    assert.deepEqual(listerImage(d, TRAVAIL, 'd').sort(), ['d/a.txt', 'd/neuf.txt', 'd/s/b.txt'], 'l’arbre de travail : non suivis compris')
    assert.deepEqual(enfantsDirects(listerImage(d, 'HEAD', 'd'), 'd'), ['a.txt', 's'])
    assert.deepEqual(listerImage(muet(), 'HEAD', 'd'), [], 'git muet : []')
    assert.deepEqual(listerImage(d, 'HEAD', 'd', 'x.txt'), ['d/a.txt', 'd/s/b.txt', 'x.txt'], 'plusieurs dossiers')
    assert.deepEqual(listerImage(d, 'HEAD'), ['d/a.txt', 'd/s/b.txt', 'x.txt'], 'sans dossier : tout l’arbre')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('listerImage : un suivi SUPPRIMÉ du disque sort de SUIVI et de TRAVAIL (`git commit -a` le supprime), pas de l’INDEX', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'd/a.txt': 'a\n', 'd/Console.tsx': 'c\n' }, message: 'socle' })
  const d = forge(racine)
  try {
    rmSync(join(racine, 'd/Console.tsx'))
    assert.deepEqual(listerImage(d, INDEX, 'd'), ['d/Console.tsx', 'd/a.txt'], 'l’index le porte encore')
    assert.deepEqual(listerImage(d, SUIVI, 'd'), ['d/a.txt'])
    assert.deepEqual(listerImage(d, TRAVAIL, 'd'), ['d/a.txt'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('lireEnLot : un seul `cat-file --batch` rend le texte de chaque chemin, multi-octet compris, `null` pour un absent — ref et INDEX', () => {
  const textes = { 'src/a.ts': 'const é = "→"\n\nexport {}\n', 'src/b.ts': 'const z = 2' }
  const { racine, sha } = instanceDeDepot({ fichiers: textes, message: 'un' })
  try {
    const appels = []
    const d = depotDe(racine, {
      env: envDeDepotForge(),
      spawn: (commande, args, opts) => { appels.push(args[OPTIONS_DE_L_HOTE.length]); return spawnSync(commande, args, opts) },
    })
    for (const arbre of [sha, INDEX]) {
      assert.deepEqual([...lireEnLot(d, arbre, ['src/a.ts', 'src/absent.ts', 'src/b.ts'])],
        [['src/a.ts', textes['src/a.ts']], ['src/absent.ts', null], ['src/b.ts', textes['src/b.ts']]], arbre)
    }
    assert.deepEqual(appels, ['cat-file', 'cat-file'], 'une lecture par lot, pas une par chemin')
    assert.deepEqual([...lireEnLot(d, sha, [])], [], 'lot vide : aucun processus')
    assert.equal(appels.length, 2)
  } finally {
    jeter(racine)
  }
})

test('lireEnLot : un dépôt à `blobs` ne relit pas le texte d’un blob déjà lu, d’un arbre à l’autre, et lit d’avance les chemins retenus ; un chemin absent y reste `null`', () => {
  const { racine, sha } = instanceDeDepot({ fichiers: { 'src/a.ts': 'un', 'src/b.ts': 'deux', 'src/c.ts': 'autre' }, message: 'un' })
  try {
    writeFileSync(join(racine, 'src/b.ts'), 'trois')
    gitDe(racine)('commit', '-qam', 'deux')
    const second = gitDe(racine)('rev-parse', 'HEAD').trim()
    const lots = []
    const d = depotDe(racine, {
      env: envDeDepotForge(), blobs: (chemin) => chemin !== 'src/a.ts' && chemin.endsWith('.ts'),
      spawn: (commande, args, opts) => { if (args.includes('cat-file')) lots.push(opts.input.trim().split('\n').length); return spawnSync(commande, args, opts) },
    })
    const rels = ['src/a.ts', 'src/absent.ts', 'src/b.ts']
    assert.deepEqual([...lireEnLot(d, sha, rels)], [['src/a.ts', 'un'], ['src/absent.ts', null], ['src/b.ts', 'deux']])
    assert.deepEqual([...lireEnLot(d, second, rels)], [['src/a.ts', 'un'], ['src/absent.ts', null], ['src/b.ts', 'trois']])
    assert.deepEqual([...lireEnLot(d, sha, rels)].map(([, t]) => t), ['un', null, 'deux'])
    assert.deepEqual(lots, [2, 1, 1], 'les chemins retenus à l’ouverture, puis l’autre ; le second arbre ne lit que son blob neuf, le premier relu ne lit rien')
  } finally {
    jeter(racine)
  }
})

test('lireEnLot : une sortie de `cat-file` dont le bloc ne finit pas à sa taille LÈVE en nommant le chemin', () => {
  const rendant = (stdout) => depotFeint(tmpdir(), () => ({ status: 0, stdout, stderr: '' }))
  assert.throws(() => lireEnLot(rendant('abc blob 3\nabcX'), 'HEAD', ['src/a.ts']), /illisible à HEAD:src\/a\.ts : « abc blob 3 »/)
  assert.deepEqual([...lireEnLot(rendant('abc blob 3\nabc\n'), 'HEAD', ['src/a.ts'])], [['src/a.ts', 'abc']], 'témoin : le bloc bien formé')
})

test('lireEnLot : un `cat-file` qui ne rend pas son lot est une PANNE — `GitIndisponible`, ou `enPanne` et tout `null` — jamais un fichier absent', () => {
  assert.throws(() => lireEnLot(muet(), 'HEAD', ['src/a.ts']), (e) => e instanceof GitIndisponible && e.raison === '`git cat-file --batch` sans lot (status 1)')
  const pannes = []
  const enPanne = depotFeint(tmpdir(), () => ({ status: 1, stdout: '', stderr: '' }), (r) => pannes.push(r))
  assert.deepEqual([...lireEnLot(enPanne, 'HEAD', ['src/a.ts'])], [['src/a.ts', null]])
  assert.deepEqual(pannes, ['`git cat-file --batch` sans lot (status 1)'])
})

test('listerImage, ceQuiChange, eolsDe, fichiersDuGrep : un chemin non-ASCII ou à espace est rendu EN CLAIR — ls-files, ls-tree, diff-index, numstat, grep -l, --eol', () => {
  const E = 'src/ui/Écran.tsx'
  const B = 'src/mon module.ts'
  const { racine, sha } = instanceDeDepot({ fichiers: { [E]: 'const e = 1\n', [B]: 'const b = 1\n', 'src/a.ts': 'const a = 1\n' }, message: 'socle' })
  const d = forge(racine)
  const g = gitDe(racine)
  try {
    assert.match(g('ls-files'), /^"src\/ui\/\\303\\211cran\.tsx"$/m, 'témoin : hors de l’hôte, la forme ligne CITE le chemin')
    assert.deepEqual(listerImage(d, INDEX, 'src').sort(), [B, 'src/a.ts', E].sort())
    assert.deepEqual(listerImage(d, sha, 'src').sort(), [B, 'src/a.ts', E].sort())
    writeFileSync(join(racine, E), 'const e = 2\n')
    g('mv', B, 'src/renommé.ts')
    const change = ceQuiChange(d, 'HEAD', SUIVI)
    assert.deepEqual(change.chemins().sort(), [B, 'src/renommé.ts', E].sort())
    assert.deepEqual(change.numstat(),
      [{ plus: 0, moins: 0, chemins: [B, 'src/renommé.ts'] }, { plus: 1, moins: 1, chemins: [E] }], 'un renommage : ses deux bouts')
    assert.deepEqual([...change.renommages()], [[B, 'src/renommé.ts']])
    assert.deepEqual(eolsDe(d, [E, 'src/renommé.ts']),
      [{ index: 'lf', travail: 'lf', attr: '', chemin: 'src/renommé.ts' }, { index: 'lf', travail: 'lf', attr: '', chemin: E }], 'la TABULATION coupe, pas l’espace')
    assert.deepEqual(fichiersDuGrep(d, [sha], 'const e', ['src']), [E], 'le préfixe `<ref>:` est retiré')
    assert.deepEqual(fichiersDuGrep(d, ['--cached'], 'const', ['src']).sort(), ['src/a.ts', 'src/renommé.ts', E].sort())
    assert.deepEqual(fichiersDuGrep(d, [], 'rien de tel', ['src']), [], 'aucun match : sortie 1, liste vide')
  } finally {
    jeter(racine)
  }
})

test('etatDeLArbre : `status --porcelain=v2` en `{ etat, chemins }`, renommage en ses deux bouts, non-suivi et chemin non-ASCII EN CLAIR', () => {
  const E = 'src/ui/Écran.tsx'
  const B = 'src/mon module.ts'
  const { racine } = instanceDeDepot({ fichiers: { [E]: 'const e = 1\n', [B]: 'const b = 1\n' }, message: 'socle' })
  const d = forge(racine)
  const g = gitDe(racine)
  try {
    writeFileSync(join(racine, E), 'const e = 2\n')
    g('mv', B, 'src/renommé.ts')
    writeFileSync(join(racine, 'src/neuf é.ts'), 'n\n')
    assert.deepEqual(etatDeLArbre(d), [
      { etat: 'D ', chemins: [B] },
      { etat: 'A ', chemins: ['src/renommé.ts'] },
      { etat: ' M', chemins: [E] },
      { etat: '??', chemins: ['src/neuf é.ts'] },
    ])
    assert.deepEqual(etatDeLArbre(muet()), [], 'git muet : []')
  } finally {
    jeter(racine)
  }
})

test('sourceGit : `citants` ne rend que les MODULES de code de `src/`, `lireTout` leur texte par lot — ref, INDEX, suivi et travail', () => {
  const texte = "import {\n  C,\n} from\n  './Cible'\n"
  const { racine, sha } = instanceDeDepot({
    fichiers: { 'src/a.ts': texte, 'src/n.md': "from './Cible'\n", 'src/d.json': '"./Cible"\n', 'src/z.ts': 'const z = 1\n' },
    message: 'un',
  })
  try {
    for (const arbre of [sha, INDEX, SUIVI, TRAVAIL]) {
      const source = sourceGit({ cwd: racine, arbre })
      const citants = source.citants('/Cible')
      assert.deepEqual(citants, ['src/a.ts'], arbre)
      assert.deepEqual([...source.lireTout(citants)], [['src/a.ts', texte]], arbre)
    }
  } finally {
    jeter(racine)
  }
})

// #1806

test('ceQuiChange.numstat : un chemin à TABULATION entier, un binaire en `null` (git réel)', () => {
  const T = 'src/f\tg.test.ts'
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'socle' })
  try {
    const g = gitDe(racine)
    // Le nom à tabulation vit dans l'INDEX seul, sous `core.protectNTFS=false` (git help config) : NTFS le refuse sur le disque.
    g('config', '--local', 'core.protectNTFS', 'false')
    const indexer = (chemin, contenu) => {
      const blob = lancerGit(['hash-object', '-w', '--stdin'], { cwd: racine, input: contenu }).trim()
      g('update-index', '--add', '--cacheinfo', `100644,${blob},${chemin}`)
    }
    indexer(T, 'un\ndeux\n')
    writeFileSync(join(racine, 'image.bin'), Buffer.from([0, 1, 2, 0, 255]))
    g('add', 'image.bin')
    const d = forge(racine)
    const vu = ceQuiChange(d, 'HEAD', INDEX).numstat().sort((x, y) => parUnitesDeCode(x.chemins[0], y.chemins[0]))
    assert.deepEqual(vu, [
      { plus: null, moins: null, chemins: ['image.bin'] },
      { plus: 2, moins: 0, chemins: [T] },
    ])
    g('commit', '-q', '-m', 'deux')
    g('update-index', '--remove', T)
    indexer('src/h\ti.test.ts', 'un\ndeux\n')
    assert.deepEqual(ceQuiChange(d, 'HEAD', INDEX).numstat(), [{ plus: 0, moins: 0, chemins: [T, 'src/h\ti.test.ts'] }])
  } finally {
    jeter(racine)
  }
})

test('etatDeLArbre : un renommage de l’ARBRE (colonne Y) rend ses deux bouts, `status.renames` n’y fait rien (git réel, `add -N`)', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'contenu assez long pour un renommage\n' }, message: 'socle' })
  try {
    const g = gitDe(racine)
    renameSync(join(racine, 'a.txt'), join(racine, 'b.txt'))
    g('add', '-N', 'b.txt')
    const vu = etatDeLArbre(forge(racine))
    assert.deepEqual(vu, [{ etat: ' D', chemins: ['a.txt'] }, { etat: ' A', chemins: ['b.txt'] }])
  } finally {
    jeter(racine)
  }
})

test('eolsDe : un attribut à ESPACES (`attr/text eol=lf`) est lu entier, un enregistrement hors forme LÈVE en se nommant', () => {
  const { racine } = instanceDeDepot({ fichiers: { '.gitattributes': '*.txt text eol=lf\n', 'a.txt': 'a\n' }, message: 'socle' })
  try {
    const vu = eolsDe(forge(racine), ['a.txt'])
    assert.deepEqual(vu, [{ index: 'lf', travail: 'lf', attr: 'text eol=lf', chemin: 'a.txt' }])
  } finally {
    jeter(racine)
  }
  assert.throws(() => eolsDe(depotFeint(tmpdir(), () => ({ status: 0, stdout: 'pas une colonne\0', stderr: '' })), []), /git ls-files --eol illisible : « pas une colonne »/)
})

// ── Les BORNES : ni drapeau, ni absence confondue avec le vide (#1806) ──────────────────────────

test('parentsDe : les parents de fusion sont ordonnés et un commit racine n’a pas de parent', () => {
  const { racine, sha: socle } = instanceDeDepot({ fichiers: { 'v.txt': 'V = 60\n', 'a.txt': 'a\n' }, message: 'socle' })
  try {
    const g = gitDe(racine, { net: true })
    const ecrire = (fichier, texte, message) => { writeFileSync(join(racine, fichier), texte); g('add', fichier); g('commit', '-q', '-m', message); return g('rev-parse', 'HEAD') }
    const d = forge(racine)
    g('checkout', '-q', '-b', 'cote')
    ecrire('v.txt', 'V = 61\n', 'cote')
    const autre = ecrire('a.txt', 'b\n', 'autre')
    g('checkout', '-q', 'main')
    const tronc = ecrire('v.txt', 'V = 62\n', 'tronc')
    g('checkout', '-q', 'cote')
    try { g('merge', '-q', '--no-ff', 'main') } catch {}
    const fusion = ecrire('v.txt', 'V = 62\n', 'fusion résolue côté tronc')
    assert.deepEqual(parentsDe(d, fusion), [autre, tronc])
    assert.deepEqual(parentsDe(d, socle), [], 'un commit racine n’a pas de parent')
  } finally { jeter(racine) }
})

// ── Oracles de VALEUR des questions, sur dépôt forgé (#1806) ─────────────────────────────────

test('divergenceDe, combienDe, branchesDe, journalDe : les VALEURS — la gauche en RETARD, la droite en AVANCE, message sur plusieurs lignes', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'socle' })
  try {
    const g = gitDe(racine, { net: true })
    const d = forge(racine)
    g('checkout', '-q', '-b', 'cote')
    for (const f of ['b', 'c']) { writeFileSync(join(racine, f), `${f}\n`); g('add', f); g('commit', '-q', '-m', `sujet ${f}\n\ncorps ${f}\nsuite ${f}`) }
    g('checkout', '-q', 'main')
    writeFileSync(join(racine, 'm'), 'm\n'); g('add', 'm'); g('commit', '-q', '-m', 'tronc')
    assert.deepEqual(divergenceDe(d, 'main', 'cote'), { avance: 2, retard: 1 })
    assert.deepEqual(divergenceDe(d, 'cote', 'main'), { avance: 1, retard: 2 })
    assert.equal(combienDe(d, ['main..cote']), 2)
    assert.deepEqual(journalDe(d, ['main..cote']).map((c) => c.message), ['sujet b\n\ncorps b\nsuite b\n', 'sujet c\n\ncorps c\nsuite c\n'])
    const branches = branchesDe(d)
    assert.deepEqual(branches.map((b) => b.nom), ['cote', 'main'])
    for (const b of branches) assert.equal(b.sha, g('rev-parse', b.nom))
  } finally { jeter(racine) }
})

test('journalDe, branchesDe : la date ISO 8601 stricte en `±hh:mm`, UTC compris, sous toute version de git', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'socle' })
  try {
    const d = forge(racine)
    const dates = { utc: '2026-09-27T21:47:00+00:00', est: '2026-09-27T23:47:00+02:00', ouest: '2026-09-27T16:17:00-05:30' }
    for (const [branche, date] of Object.entries(dates)) {
      lancerGit(['checkout', '-q', '-b', branche, 'main'], { cwd: racine })
      lancerGit(['commit', '-q', '--allow-empty', '-m', branche], { cwd: racine, env: { ...envDeDepotForge(), GIT_COMMITTER_DATE: date } })
    }
    const lues = Object.fromEntries(branchesDe(d).map((b) => [b.nom, b.dernierCommitISO]))
    for (const [branche, date] of Object.entries(dates)) {
      assert.equal(lues[branche], date, `branchesDe ${branche}`)
      assert.equal(journalDe(d, [`${branche}^!`])[0].date, date, `journalDe ${branche}`)
    }
    assert.match(lues.main, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/)
  } finally { jeter(racine) }
})

test('branchesDe, divergenceDe, combienDe : une sortie en fin de ligne CRLF rend les mêmes valeurs', () => {
  const sha = 'a'.repeat(40)
  const reponses = {
    'for-each-ref': `main\u00002026-09-14T09:12:33+0200\u0000${sha}\r\ncote\u00002026-09-01T18:00:00+0200\u0000${sha}\r\n`,
    'rev-list --left-right': '17\t1\r\n',
    'rev-list --count': '3\r\n',
  }
  const d = depotFeint(tmpdir(), (args) => ({ status: 0, stderr: '', stdout: reponses[`${args[0]} ${args[1]}`] ?? reponses[args[0]] }))
  assert.deepEqual(branchesDe(d), [
    { nom: 'main', dernierCommitISO: '2026-09-14T09:12:33+02:00', sha },
    { nom: 'cote', dernierCommitISO: '2026-09-01T18:00:00+02:00', sha },
  ])
  assert.deepEqual(divergenceDe(d, 'main', 'cote'), { retard: 17, avance: 1 })
  assert.equal(combienDe(d, ['main..cote']), 3)
})

test('urlOrigineAcceptee : le dépôt MyEdO/game (#2178), en https comme en ssh, avec ou sans `.git`, casse ignorée', () => {
  for (const url of ['https://github.com/MyEdO/game.git', 'git@github.com:MyEdO/game.git', 'https://github.com/myedo/game', ' https://github.com/MyEdO/game\n'])
    assert.equal(urlOrigineAcceptee(url), true, url)
  for (const url of ['https://github.com/cgauche/game.git', 'https://github.com/MyEdO/game2.git', 'https://github.com/xMyEdO/game', 'https://github.com/MyEdO/game.git/x', '', undefined])
    assert.equal(urlOrigineAcceptee(url), false, String(url))
})

test('estSuperficiel, dossierDesHooks, estIgnore, attributDe, cheminGit, brancheDe, racineDe, origineDe : les VALEURS sur dépôt forgé', () => {
  const origine = `https://github.com/${DEPOT}.git`
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n', '.gitignore': '*.log\n', '.gitattributes': '*.txt merge=stocks\n' }, origin: origine })
  const clone = mkdtempSync(join(tmpdir(), 'superficiel-'))
  try {
    const g = gitDe(racine, { net: true })
    const d = forge(racine)
    assert.equal(estSuperficiel(d), false)
    assert.equal(dossierDesHooks(d), 'hooks-absents')
    assert.deepEqual([estIgnore(d, 'x.log'), estIgnore(d, 'a.txt')], [true, false])
    assert.deepEqual([attributDe(d, 'a.txt', 'merge'), attributDe(d, 'x.log', 'merge')], ['stocks', 'unspecified'])
    assert.equal(cheminGit(d, 'rebase-merge'), '.git/rebase-merge')
    assert.equal(brancheDe(d), 'main')
    assert.equal(racineDe(d), g('rev-parse', '--show-toplevel'))
    assert.equal(origineDe(d), origine)
    g('checkout', '-q', '--detach')
    g('config', '--local', '--unset', 'core.hooksPath')
    g('remote', 'remove', 'origin')
    assert.deepEqual([brancheDe(d), dossierDesHooks(d), origineDe(d)], [null, null, null])
    lancerGit(['clone', '-q', '--depth', '1', `file://${racine}`, join(clone, 'c')])
    assert.equal(estSuperficiel(forge(join(clone, 'c'))), true)
  } finally {
    jeter(racine)
    jeter(clone)
  }
})

test('#1803 : `dossierDesHooks` ne lit que stdout — sous un bruit stderr, les hooks vivants se lisent vivants', () => {
  const d = depotFeint(tmpdir(), () => ({ status: 0, stdout: 'scripts/git-hooks\n', stderr: 'warning: bruit\n' }))
  assert.equal(dossierDesHooks(d), 'scripts/git-hooks')
})
