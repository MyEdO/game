/** Les écrivains de la porte git, et ses bornes refusées. */
import { after, test } from 'node:test'
import { Buffer } from 'node:buffer'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { BorneAbsente, GitIndisponible, reussi } from './git/verdict.mjs'
import { INDEX, OPTIONS_DE_L_HOTE, SUIVI, TRAVAIL } from './git/reperes.mjs'
import {
  abandonnerFusion,
  ajouterOrigine,
  ajouterWorktree,
  approfondir,
  avancerArbre,
  commitDe,
  conclureFusionSansChemins,
  elaguerWorktrees,
  fetchOrigin,
  fusionner,
  initialiserDepot,
  lancerHook,
  poserDansIndex,
  poserRef,
  pousser,
  rafraichirIndex,
  reglerDepot,
  retirerWorktree,
  supprimerBranche,
  transactionDeRefs,
} from './git/ecriture.mjs'
import {
  arbreVide,
  baseCommune,
  branchesDe,
  ceriseDe,
  combienDe,
  divergenceDe,
  estAncetre,
  histoireDeHead,
  journalDe,
  parentsDe,
  shaDe,
} from './git/histoire.mjs'
import {
  ajoutDe,
  attributDe,
  attributsDe,
  cheminsEnConflit,
  contenuDuBlob,
  entreesDe,
  eolsDe,
  estIgnore,
  etatDeLArbre,
  fichiersDuGrep,
  fusionDeTextes,
  fusionDiff3,
  lireEnLot,
  listerImage,
  shasDuTravail,
} from './git/images.mjs'
import { brancheDe, cheminGit, depotDe, dossierDesHooks, estSuperficiel, origineDe, racineDe, worktreesDe } from './gitPorte.mjs'
import { ceQuEmporteLIndex, ceQueFaitLeCommit, ceQuiChange } from './git/changements.mjs'
import { envDeDepotForge, envDeLUtilisatrice, instanceDeDepot } from './depotGabarit.mjs'
import { gitDe } from '../../test/gitDeBanc.mjs'
import { depot, depotDeFusions, depotFeint, forge, jeter } from './gitPorte.testkit.mjs'

/** Les réglages de l'utilisateur qui changent ce que rend une PORCELAINE, mesurés au jugement du lot
 *  #85 (#1806) : chaque lecteur de l'hôte doit rendre sous eux ce qu'il rend sous une config vide.
 *  `ATTRIBUTS` et `ORDRE` sont remplacés par des fichiers du dossier de la mesure. */
const REGLAGES_HOSTILES = [
  '[color]', '\tui = always', '\tdiff = always', '\tgrep = always', '\tstatus = always',
  '[diff]', '\texternal = false', '\tnoprefix = true', '\tmnemonicPrefix = true', '\trelative = true',
  '\tinterHunkContext = 50', '\trenames = copies', '\tindentHeuristic = false', '\talgorithm = patience',
  '\tsuppressBlankEmpty = true', '\tcontext = 7', '\torderFile = ORDRE',
  '[diff "tc"]', '\ttextconv = false',
  '[core]', '\tattributesFile = ATTRIBUTS', '\tquotePath = true',
  '[log]', '\tshowSignature = true',
  '[grep]', '\tfullName = true', '\tpatternType = fixed', '\tlineNumber = true',
  '[status]', '\tshowUntrackedFiles = no', '\trenames = copies',
  '[merge]', '\tconflictStyle = diff3', '\trenames = false',
  '[i18n]', '\tlogOutputEncoding = ISO-8859-1',
]

/** Ce que rend CHAQUE lecteur de l'hôte sur `racine`, lu depuis `cwd`, sous `env`. */
function toutCeQueLisentLesLecteurs(racine, cwd, env, shas) {
  const d = depotDe(cwd, { env })
  const change = (c) => ({ base: c.base, chemins: c.chemins(), ad: c.chemins('AD'), numstat: c.numstat(), diff: c.diff(), diffM: c.diff([], { renommages: true }), renommages: [...c.renommages()], pre: c.lirePreImage('f.txt') })
  return {
    fusion: change(ceQueFaitLeCommit(d, shas.resolue)),
    renommage: change(ceQueFaitLeCommit(d, shas.renomme)),
    index: change(ceQuiChange(d, 'HEAD', INDEX)),
    suivi: change(ceQuiChange(d, 'HEAD', SUIVI)),
    plage: change(ceQuiChange(d, shas.propre, 'HEAD')),
    journal: journalDe(d, [`${shas.propre}..HEAD`]),
    grep: ['', '--untracked', '--cached', 'HEAD'].map((p) => fichiersDuGrep(d, p ? [p] : [], 'B-.*', [])),
    etat: etatDeLArbre(d),
    images: ['HEAD', INDEX, SUIVI, TRAVAIL].map((a) => listerImage(d, a, '.')),
    textes: [...lireEnLot(d, 'HEAD', ['f.txt', 'Écran é.txt', 'absent.txt'])],
    eols: eolsDe(d, ['f.txt', 'Écran é.txt']),
    vide: arbreVide(d),
    emporte: change(ceQuEmporteLIndex(d)),
    comptes: [combienDe(d, [`${shas.propre}..HEAD`]), divergenceDe(d, shas.propre, 'HEAD'), baseCommune(d, shas.propre, 'HEAD')],
    refs: [shaDe(d, 'HEAD'), shaDe(d, 'HEAD', { court: true }), brancheDe(d), branchesDe(d)?.map((b) => b.nom)],
    lieux: [racineDe(d), cheminGit(d, 'rebase-merge'), origineDe(d), dossierDesHooks(d), estSuperficiel(d)],
    ignore: [estIgnore(d, 'sous/neuf.txt'), cheminsEnConflit(d)],
    worktrees: worktreesDe(d)?.map((w) => [w.branche, w.principal]),
    racine: relative(racine, cwd),
  }
}

test('config HOSTILE : chaque lecteur de l’hôte rend sous les réglages de l’utilisateur ce qu’il rend sous une config vide', () => {
  const { racine, resolue, propre } = depotDeFusions()
  const mesure = mkdtempSync(join(tmpdir(), 'config-hostile-'))
  try {
    const g = gitDe(racine)
    writeFileSync(join(racine, 'r.txt'), 'une ligne assez longue pour qu’un renommage se détecte\n')
    writeFileSync(join(racine, 'Écran é.txt'), 'é\n')
    g('add', '-A'); g('commit', '-q', '-m', 'pose')
    g('mv', 'r.txt', 'r2.txt'); g('commit', '-q', '-m', 'renommé, déplacé')
    const renomme = g('rev-parse', 'HEAD').trim()
    writeFileSync(join(racine, 'g.txt'), 'x\ny\nMAL\nindexé\n'); g('add', 'g.txt')
    writeFileSync(join(racine, 'x.txt'), 'x\ntravail\n')
    mkdirSync(join(racine, 'sous'))
    writeFileSync(join(racine, 'sous', 'neuf.txt'), 'B-neuf\n')
    writeFileSync(join(mesure, 'attributs'), '* diff=tc\n')
    writeFileSync(join(mesure, 'ordre'), 'x.txt\n')
    const hostile = join(mesure, 'hostile.gitconfig')
    writeFileSync(hostile, `${REGLAGES_HOSTILES.join('\n').replace('ATTRIBUTS', join(mesure, 'attributs').replace(/\\/g, '/')).replace('ORDRE', join(mesure, 'ordre').replace(/\\/g, '/'))}\n`)
    const shas = { resolue, propre, renomme }
    for (const cwd of [racine, join(racine, 'sous')]) {
      const vide = toutCeQueLisentLesLecteurs(racine, cwd, envDeDepotForge(), shas)
      const sous = toutCeQueLisentLesLecteurs(racine, cwd, { ...envDeDepotForge(), GIT_CONFIG_GLOBAL: hostile }, shas)
      assert.deepEqual(sous, vide, `depuis ${relative(racine, cwd) || '.'}`)
      assert.match(vide.fusion.pre, /^<<<<<<< [^\n]*\nB-main\n=======\nB-cote\n>>>>>>> /m, 'la base d’une fusion en conflit : le style `merge`')
      assert.match(vide.suivi.diff, /^\+\+\+ b\/x\.txt$/m, 'les préfixes a/ b/ du patch')
      assert.match(vide.plage.diff, /^\+\+\+ b\/Écran é\.txt\t?$/m, 'un chemin non-ASCII en clair dans le patch')
      assert.deepEqual(vide.journal.at(-1).message, 'renommé, déplacé\n', 'le message en UTF-8')
      assert.ok(vide.etat.some((e) => e.etat === '??' && e.chemins[0] === 'sous/neuf.txt'), 'le non-suivi est dans l’état')
    }
    assert.ok(g('-c', `include.path=${hostile}`, 'grep', '-l', '-e', 'B-').includes('\u001b['), 'témoin : la porcelaine, elle, se colore sous ces réglages')
  } finally {
    jeter(racine)
    jeter(mesure)
  }
})

// ── Les ÉCRIVAINS : la configuration de l'utilisateur fait foi (#1806, juge du lot #85, H2 point 5) ──

/** Le cwd de l'ESPION : un répertoire neuf et vide, propre à ce banc, jeté en fin de fichier. */
let cwdEspion
/** Un dépôt ESPION : chaque argv reçu par git est journalisé dans `vus`, et git répond 0 à vide. */
function espion(cwd) {
  if (!cwd) {
    if (!cwdEspion) { cwdEspion = mkdtempSync(join(tmpdir(), 'espion-')); after(() => jeter(cwdEspion)) }
    cwd = cwdEspion
  }
  const vus = []
  const d = depotDe(cwd, { spawn: (_git, args) => { vus.push(args); return { status: 0, stdout: '', stderr: '' } } })
  return { d, vus }
}

test('ÉCRIVAINS : l’argv EXACT que git reçoit de chacun — aucune option de l’hôte, aucun geste forçant', () => {
  const { racine } = instanceDeDepot({ fichiers: {}, commit: false })
  try {
    const { d, vus } = espion(racine)
    assert.equal(existsSync(join(racine, 'a.txt')), false)
    const ecrivains = [
      ['fetchOrigin', () => fetchOrigin(d), [['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main']]],
      ['approfondir', () => approfondir(d), [['fetch', '--unshallow', 'origin']]],
      ['initialiserDepot', () => initialiserDepot(d, { branche: 'main' }), [['init', '-q', '-b', 'main']]],
      ['reglerDepot', () => reglerDepot(d, 'user.name', 'x'), [['config', '--local', '--', 'user.name', 'x']]],
      ['ajouterOrigine', () => ajouterOrigine(d, '/o'), [['remote', 'add', '--', 'origin', '/o']]],
      ['poserRef', () => poserRef(d, 'refs/x', 'abc'), [['update-ref', '--', 'refs/x', 'abc']]],
      ['commitDe', () => commitDe(d, { message: 'm', chemins: ['a.txt'] }), [[...OPTIONS_DE_L_HOTE, 'ls-files', '-z', '--cached', '--', 'a.txt'], ['--literal-pathspecs', 'add', '--', 'a.txt'], ['--literal-pathspecs', 'commit', '-q', '-F', '-', '--', 'a.txt']]],
      ['commitDe vide', () => commitDe(d, { message: 'm', chemins: [], vide: true }), [['commit', '-q', '--allow-empty', '--only', '-F', '-']]],
      ['fusionner', () => fusionner(d, { de: 'origin/main', message: 'm #1' }), [['merge', '--no-ff', '-m', 'm #1', 'origin/main']]],
      ['abandonnerFusion', () => abandonnerFusion(d), [['merge', '--abort']]],
      ['conclureFusionSansChemins', () => conclureFusionSansChemins(d, { chemins: ['a.txt'], message: 'm' }), [['--literal-pathspecs', 'rm', '-q', '--cached', '--', 'a.txt'], ['commit', '-q', '-F', '-']]],
      ['pousser', () => pousser(d, { vers: 'refs/heads/x' }), [['push', 'origin', 'HEAD:refs/heads/x']]],
      ['pousser bail SHA', () => pousser(d, { vers: 'x', bail: 'a'.repeat(40) }), [['push', `--force-with-lease=refs/heads/x:${'a'.repeat(40)}`, 'origin', 'HEAD:x']]],
      ['pousser ref absente', () => pousser(d, { vers: 'x', bail: '' }), [['push', '--force-with-lease=refs/heads/x:', 'origin', 'HEAD:x']]],
      ['ajouterWorktree', () => ajouterWorktree(d, { chemin: '/w', branche: 'b', depuis: 'origin/main' }), [['worktree', 'add', '-b', 'b', '--', '/w', 'origin/main']]],
      ['ajouterWorktree détaché', () => ajouterWorktree(d, { chemin: '/w', depuis: 'abc', detache: true }), [['worktree', 'add', '--detach', '--', '/w', 'abc']]],
      ['ajouterWorktree sans hooks', () => ajouterWorktree(d, { chemin: '/w', branche: 'b', depuis: 'origin/main', sansHooks: true }), [['-c', 'core.hooksPath=/dev/null', 'worktree', 'add', '-b', 'b', '--', '/w', 'origin/main']]],
      ['retirerWorktree', () => retirerWorktree(d, '/w', { mesurer: () => ({ ok: true }), residu: () => {} }), [['worktree', 'remove', '--', '/w']]],
      ['supprimerBranche', () => supprimerBranche(d, 'b'), [['branch', '-d', '--', 'b']]],
      ['elaguerWorktrees', () => elaguerWorktrees(d), [['worktree', 'prune']]],
    ]
    for (const [nom, ecrire, argv] of ecrivains) {
      vus.length = 0
      assert.equal(reussi(ecrire()), true, nom)
      assert.deepEqual(vus, argv, nom)
    }
  } finally { jeter(racine) }
})

test('commitDe : sans `chemins`, ou à chemins vides hors `vide`, LÈVE avant tout spawn — ni `add -A`, ni commit de tout l’index', () => {
  const { d, vus } = espion()
  for (const p of [{ message: 'm' }, { message: 'm', chemins: null }, { message: 'm', chemins: [] }, { message: 'm', vide: true }]) {
    assert.throws(() => commitDe(d, p), /commitDe : un commit porte des `chemins` explicites/, JSON.stringify(p))
  }
  assert.deepEqual(vus, [])
})

test('commitDe : un chemin qui n’est pas un FICHIER — `.`, `:/`, `*`, un répertoire (sur le disque ou supprimé), `…/` — ne committe jamais l’arbre ; `vide` ne committe pas l’index', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n', 'src/x.ts': 'x\n' }, message: 'socle' })
  try {
    const g = gitDe(racine, { net: true })
    const vus = []
    const d = depotDe(racine, { env: envDeDepotForge(), spawn: (git, args, o) => { vus.push(args); return spawnSync(git, args, o) } })
    const fichiersDeTete = () => g('show', '--name-only', '--format=', 'HEAD').split('\n').filter(Boolean)
    for (const chemins of [['.'], [':/'], ['src'], ['src/'], [''], ['a.txt', 'src']]) {
      assert.throws(() => commitDe(d, { message: 'm', chemins }), /commitDe : un chemin nomme un FICHIER/, JSON.stringify(chemins))
    }
    assert.deepEqual(vus, [], 'aucun spawn avant le refus')
    writeFileSync(join(racine, 'a.txt'), 'a2\n')
    writeFileSync(join(racine, 'non-suivi-secret.txt'), 's\n')
    const tete = g('rev-parse', 'HEAD')
    for (const motif of ['*', '?.txt']) {
      const vu = commitDe(d, { message: 'motif', chemins: [motif] })
      assert.equal(reussi(vu), false, `${motif} est un NOM de fichier, absent : rien n’est stagé`)
      assert.equal(g('rev-parse', 'HEAD'), tete, motif)
    }
    assert.equal(g('diff', '--cached', '--name-only'), '', 'l’index est intact')
    g('add', 'a.txt')
    assert.equal(reussi(commitDe(d, { message: 'vide\n', chemins: [], vide: true })), true)
    assert.deepEqual(fichiersDeTete(), [], 'le commit `vide` n’emporte pas l’index chargé')
    assert.equal(g('diff', '--cached', '--name-only'), 'a.txt', 'l’index reste chargé')
    rmSync(join(racine, 'src'), { recursive: true })
    const avantRepertoire = g('rev-parse', 'HEAD')
    assert.throws(() => commitDe(d, { message: 'm', chemins: ['src'] }), /commitDe : un chemin nomme un FICHIER.*\["src"\]/, 'un répertoire SUPPRIMÉ du disque reste un répertoire de l’index')
    assert.equal(g('rev-parse', 'HEAD'), avantRepertoire)
    assert.equal(g('diff', '--cached', '--name-only'), 'a.txt', 'rien n’est stagé du répertoire')
    rmSync(join(racine, 'a.txt'))
    assert.equal(reussi(commitDe(d, { message: 'suppression\n', chemins: ['a.txt'] })), true, 'témoin : un FICHIER supprimé du disque, entrée exacte de l’index, se committe')
    assert.deepEqual(fichiersDeTete(), ['a.txt'])
  } finally {
    jeter(racine)
  }
})

test('ÉCRIVAINS sous config HOSTILE : l’identité de l’UTILISATEUR signe le commit et la fusion', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'socle' })
  const mesure = mkdtempSync(join(tmpdir(), 'ecrivain-hostile-'))
  try {
    const g = gitDe(racine, { net: true })
    g('config', '--local', '--unset', 'user.name')
    g('config', '--local', '--unset', 'user.email')
    const globale = join(mesure, 'globale.gitconfig')
    writeFileSync(globale, `${REGLAGES_HOSTILES.filter((l) => !/ATTRIBUTS|ORDRE/.test(l)).join('\n')}\n[user]\n\tname = Utilisatrice Hostile\n\temail = hostile@example.invalid\n[commit]\n\tgpgsign = false\n`)
    const d = depotDe(racine, { env: envDeLUtilisatrice(globale) })
    writeFileSync(join(racine, 'a.txt'), 'a2\n')
    assert.equal(reussi(commitDe(d, { message: 'deux\n', chemins: ['a.txt'] })), true)
    assert.equal(g('log', '-1', '--format=%an <%ae>|%s'), 'Utilisatrice Hostile <hostile@example.invalid>|deux')
    g('branch', 'b', 'HEAD~1')
    g('checkout', '-q', 'b')
    writeFileSync(join(racine, 'b.txt'), 'b\n')
    assert.equal(reussi(commitDe(d, { message: 'b\n', chemins: ['b.txt'] })), true)
    assert.equal(reussi(fusionner(d, { de: 'main', message: 'fusion #1' })), true)
    assert.equal(g('log', '-1', '--format=%an|%cn|%s'), 'Utilisatrice Hostile|Utilisatrice Hostile|fusion #1', 'la fusion signe sous l’identité de l’utilisatrice')
    assert.equal(g('rev-parse', 'HEAD^2'), g('rev-parse', 'main'))
  } finally {
    jeter(racine)
    jeter(mesure)
  }
})

test('conclureFusionSansChemins : une fusion en CONFLIT sur des chemins nommés se conclut en les retirant de l’index — le disque les garde', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'gen.md': 'base\n', 'a.txt': 'a\n' }, message: 'socle' })
  try {
    const g = gitDe(racine, { net: true })
    const d = depotDe(racine, { env: envDeDepotForge() })
    g('branch', 'b')
    writeFileSync(join(racine, 'gen.md'), 'main\n')
    g('commit', '-qam', 'main')
    g('checkout', '-q', 'b')
    writeFileSync(join(racine, 'gen.md'), 'b\n')
    g('commit', '-qam', 'b')
    assert.equal(reussi(fusionner(d, { de: 'main', message: 'fusion #1' })), false, 'la fixture n’a pas mis gen.md en conflit')
    assert.deepEqual(cheminsEnConflit(d), ['gen.md'])
    assert.throws(() => conclureFusionSansChemins(d, { chemins: [], message: 'fusion #1' }), /des `chemins` explicites/)
    assert.equal(reussi(conclureFusionSansChemins(d, { chemins: ['gen.md'], message: 'fusion #1\n' })), true)
    assert.equal(g('log', '-1', '--format=%s'), 'fusion #1')
    assert.equal(g('rev-parse', 'HEAD^2'), g('rev-parse', 'main'), 'un commit de FUSION, second parent = main')
    assert.equal(g('ls-files', '--', 'gen.md'), '', 'gen.md est sorti de l’index')
    assert.equal(g('ls-files', '--', 'a.txt'), 'a.txt')
    assert.equal(existsSync(join(racine, 'gen.md')), true, 'le disque garde le fichier')
  } finally {
    jeter(racine)
  }
})

test('pousser : tout push vers le tronc est REFUSÉ avant tout spawn, sous ses deux noms, bail ou non', () => {
  const d = depotDe(tmpdir(), { spawn: () => assert.fail('aucun git ne doit partir') })
  for (const vers of ['main', 'refs/heads/main']) for (const bail of [true, false]) assert.throws(() => pousser(d, { vers, bail }), /main n’avance que par la file de fusion/)
})

for (const [nom, reponse, issue, motif] of [
  ['objet absent', { status: 128, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive`, stderr: `${'note stderr\n'.repeat(50)}fatal: bad object — cause stderr tardive` }, 'refus', 'objet absent'],
  ['255 et stderr vide', { status: 255, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive`, stderr: '' }, 'refus', '255'],
  ['256 avec stderr', { status: 256, stdout: `${'note stdout\n'.repeat(50)}cause stdout tardive`, stderr: `${'note stderr\n'.repeat(50)}cause stderr tardive` }, 'refus', 'cause stderr tardive'],
  ['interruption', { status: null, stdout: 'flux interrompu', stderr: 'cause interruption', signal: 'SIGTERM' }, 'interruption', 'SIGTERM'],
]) test(`fusionDeTextes : diagnostic complet — ${nom}`, () => {
  const d = depotFeint(tmpdir(), () => reponse)
  assert.throws(() => fusionDeTextes(d, { ours: 'o', base: 'b', theirs: 't' }, { ours: 'nous', base: 'base', theirs: 'eux' }), (e) => {
    assert.ok(e instanceof Error)
    assert.ok(e instanceof GitIndisponible)
    assert.equal(e.issue, issue)
    assert.ok(e.message.includes(motif))
    assert.equal(e.diagnostic.status, reponse.status)
    for (const flux of ['stdout', 'stderr']) {
      assert.equal(e.diagnostic[flux], reponse[flux])
      if (reponse[flux]) assert.ok(e.message.includes(reponse[flux]), `${flux} intégral dans l'erreur`)
    }
    if (reponse.signal) assert.equal(e.diagnostic.signal, reponse.signal)
    return true
  })
})

test('fusionDeTextes : codes propre et conflictuels inchangés', () => {
  for (const status of [0, 1, 254]) {
    const d = depotFeint(tmpdir(), () => ({ status, stdout: 'texte fusionné complet', stderr: '' }))
    assert.deepEqual(fusionDeTextes(d, { ours: 'o', base: 'b', theirs: 't' }, { ours: 'nous', base: 'base', theirs: 'eux' }), { texte: 'texte fusionné complet', conflit: status > 0 })
  }
})

test('fusionDeTextes : la fusion à trois de `merge-file`, conflit dit par le code de sortie, style `merge`', () => {
  const dossier = mkdtempSync(join(tmpdir(), 'fusion-textes-'))
  try {
    const poser = (nom, texte) => { writeFileSync(join(dossier, nom), texte); return join(dossier, nom) }
    const labels = { ours: 'nous', base: 'base', theirs: 'eux' }
    const propre = fusionDeTextes(depotDe(dossier), { ours: poser('o', 'a\nB\nc\n'), base: poser('b', 'a\nb\nc\n'), theirs: poser('t', 'a\nb\nc\n') }, labels)
    assert.deepEqual(propre, { texte: 'a\nB\nc\n', conflit: false })
    const conflit = fusionDeTextes(depotDe(dossier), { ours: poser('o', 'a\nX\nc\n'), base: poser('b', 'a\nb\nc\n'), theirs: poser('t', 'a\nY\nc\n') }, labels)
    assert.equal(conflit.conflit, true)
    assert.match(conflit.texte, /^<<<<<<< nous\nX\n=======\nY\n>>>>>>> eux$/m)
  } finally {
    jeter(dossier)
  }
})

/** Chaque question et chaque écrivain de l'hôte à qui l'on passe `b` pour révision, ref, nom ou
 *  chemin positionnel. */
const gestesALaBorne = (d, b) => ({
  journalDe: () => journalDe(d, [b]),
  combienDe: () => combienDe(d, [b]),
  divergenceDe: () => divergenceDe(d, b, 'HEAD'),
  baseCommune: () => baseCommune(d, b, 'HEAD'),
  shaDe: () => shaDe(d, b),
  estAncetre: () => estAncetre(d, b, 'HEAD'),
  'histoireDeHead commits': () => histoireDeHead(d).commits([b])[0],
  'ceQuiChange avant': () => ceQuiChange(d, b, 'HEAD'),
  'ceQuiChange apres': () => ceQuiChange(d, 'HEAD', b),
  'ceQuiChange INDEX': () => ceQuiChange(d, b, INDEX),
  'ceQuiChange SUIVI': () => ceQuiChange(d, b, SUIVI),
  ceQueFaitLeCommit: () => ceQueFaitLeCommit(d, b),
  listerImage: () => listerImage(d, b),
  lireEnLot: () => lireEnLot(d, b, ['a.txt']),
  parentsDe: () => parentsDe(d, b),
  fichiersDuGrep: () => fichiersDuGrep(d, [b], 'a', []),
  initialiserDepot: () => initialiserDepot(d, { branche: b }),
  reglerDepot: () => reglerDepot(d, b, 'x'),
  poserRef: () => poserRef(d, b, 'HEAD'),
  'poserRef sha': () => poserRef(d, 'refs/x', b),
  fusionner: () => fusionner(d, { de: b, message: 'm' }),
  'ajouterWorktree branche': () => ajouterWorktree(d, { chemin: '/w', branche: b, depuis: 'HEAD' }),
  'ajouterWorktree depuis': () => ajouterWorktree(d, { chemin: '/w', branche: 'x', depuis: b }),
  supprimerBranche: () => supprimerBranche(d, b),
  pousser: () => pousser(d, { vers: b }),
  fetchOrigin: () => fetchOrigin(d, { branche: b }),
})

test('une BORNE qui commence par `-` est REFUSÉE par chaque question et chaque écrivain, avant d’atteindre git', () => {
  const { racine } = depot()
  try {
    const argv = []
    const d = depotDe(racine, { env: envDeDepotForge(), spawn: (git, args, o) => { argv.push(args); return spawnSync(git, args, o) } })
    for (const [nom, geste] of Object.entries(gestesALaBorne(d, '--output=/dev/null'))) {
      argv.length = 0
      assert.throws(geste, /ni vide ni un drapeau|portée « --output=\/dev\/null » inconnue/, nom)
      assert.ok(argv.every((a) => !a.includes('--output=/dev/null')), `${nom} : « git ${argv.at(-1)?.join(' ')} »`)
    }
  } finally { jeter(racine) }
})

test('une BORNE à caractère de CONTRÔLE ou à `@{` est REFUSÉE par chaque question et chaque écrivain, avant d’atteindre git', () => {
  const { racine } = depot()
  try {
    const argv = []
    const d = depotDe(racine, { env: envDeDepotForge(), spawn: (git, args, o) => { argv.push(args); return spawnSync(git, args, o) } })
    for (const borne of [`HEAD\n${'f'.repeat(40)}`, 'HEAD\r', 'HEAD\0', 'main@{upstream}', 'HEAD@{0}']) {
      for (const [nom, geste] of Object.entries(gestesALaBorne(d, borne))) {
        argv.length = 0
        assert.throws(geste, /caractère de contrôle ou `@\{`|portée « [^»]* » inconnue/s, `${nom} ${JSON.stringify(borne)}`)
        assert.ok(argv.every((a) => !a.some((x) => x.includes(borne))), `${nom} : « git ${argv.at(-1)?.join(' ')} »`)
      }
    }
  } finally { jeter(racine) }
})

test('un CHEMIN à caractère de CONTRÔLE est REFUSÉ par `lireEnLot` avant d’atteindre git : il lirait un autre objet que le fichier', () => {
  const { racine } = depot()
  try {
    const entrees = []
    const d = depotDe(racine, { env: envDeDepotForge(), spawn: (git, args, o) => { entrees.push(o.input); return spawnSync(git, args, o) } })
    assert.equal(lireEnLot(d, 'HEAD', ['a.txt']).get('a.txt'), 'a\n', 'témoin : un chemin sain se lit')
    for (const arbre of ['HEAD', INDEX]) {
      for (const rel of ['nope\nHEAD', 'a.txt\r', 'a\0.txt', 'a\x7f', 'a\t.txt']) {
        entrees.length = 0
        assert.throws(() => lireEnLot(d, arbre, [rel, 'a.txt']), /lireEnLot : un chemin tient sur une ligne du lot/, `${arbre} ${JSON.stringify(rel)}`)
        assert.deepEqual(entrees, [], `${arbre} ${JSON.stringify(rel)} : aucun spawn`)
      }
    }
  } finally { jeter(racine) }
})

test('un `{ cwd }` écrit à la main n’est pas un dépôt : chaque question LÈVE `TypeError` à l’exécution', () => {
  const { racine } = depot()
  try {
    assert.equal(typeof racineDe(depotDe(racine, { env: envDeDepotForge() })), 'string', 'témoin : la poignée de `depotDe` répond')
    for (const faux of [{ cwd: racine }, Object.freeze({ cwd: racine }), null])
      assert.throws(() => racineDe(faux), (e) => e instanceof TypeError && /un dépôt se construit par `depotDe\(cwd\)`/.test(e.message), JSON.stringify(faux))
  } finally { jeter(racine) }
})

test('un NOM dont l’objet MANQUE (dépôt corrompu, refs intactes) : `GitIndisponible` nommée, jamais une absence ni `BorneAbsente`', () => {
  for (const [quoi, cible] of [['commit de tête', 'HEAD'], ['arbre de tête', 'HEAD^{tree}']]) {
    const { racine, premier, g } = depot()
    try {
      const d = forge(racine)
      const blob = g('rev-parse', 'HEAD:a.txt').trim()
      assert.throws(() => listerImage(d, blob), (e) => e.name === 'BorneAbsente', 'témoin : un blob n’est pas un arbre, c’est une absence')
      const sha = g('rev-parse', cible).trim()
      rmSync(join(racine, '.git', 'objects', sha.slice(0, 2), sha.slice(2)), { force: true })
      const questions = {
        listerImage: () => listerImage(d, 'main'),
        'ceQuiChange(…).chemins': () => ceQuiChange(d, premier, 'main').chemins(),
        fichiersDuGrep: () => fichiersDuGrep(d, ['main'], 'a', []),
        ...(cible === 'HEAD' ? {
          shaDe: () => shaDe(d, 'main'),
          baseCommune: () => baseCommune(d, premier, 'main'),
          divergenceDe: () => divergenceDe(d, premier, 'main'),
          combienDe: () => combienDe(d, [`${premier}..main`]),
          journalDe: () => journalDe(d, [`${premier}..main`]),
          'histoireDeHead commits': () => histoireDeHead(d).commits([premier]),
        } : {}),
      }
      for (const [nom, question] of Object.entries(questions))
        assert.throws(question, (e) => e instanceof GitIndisponible && /dépôt corrompu : (main|HEAD) → [0-9a-f]{40}(\^\{\}\^\{tree\})? manquant|unable to read tree/.test(e.raison), `${quoi} — ${nom}`)
      const pannes = []
      const confie = depotDe(racine, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })
      assert.deepEqual(listerImage(confie, 'main'), [], `${quoi} : sous \`enPanne\`, la panne est confiée`)
      assert.match(pannes.join('\n'), /dépôt corrompu : main/, quoi)
    } finally { jeter(racine) }
  }
})

test('une ÉTIQUETTE annotée dont le commit cible MANQUE : `GitIndisponible` nommée, sous son nom comme sous `^{commit}`, `~n` et `^n`', () => {
  const { racine, g } = depot()
  try {
    const d = forge(racine)
    g('commit', '-q', '--allow-empty', '-m', 'trois')
    g('tag', '-a', 'v1', '-m', 'etiquette')
    assert.deepEqual(listerImage(d, 'v1'), ['a.txt', 'neuf.txt'], 'témoin : une étiquette intacte se lit')
    const cible = g('rev-parse', 'HEAD').trim()
    g('reset', '-q', '--soft', 'HEAD~1')
    rmSync(join(racine, '.git', 'objects', cible.slice(0, 2), cible.slice(2)))
    const questions = {
      listerImage: () => listerImage(d, 'v1'),
      'ceQuiChange(…).chemins': () => ceQuiChange(d, 'HEAD', 'v1').chemins(),
      'shaDe v1^{commit}': () => shaDe(d, 'v1^{commit}'),
      'shaDe v1~1': () => shaDe(d, 'v1~1'),
      'shaDe v1^1': () => shaDe(d, 'v1^1'),
      baseCommune: () => baseCommune(d, 'HEAD', 'v1'),
    }
    for (const [nom, question] of Object.entries(questions))
      assert.throws(question, (e) => e instanceof GitIndisponible && /dépôt corrompu : v1 → [0-9a-f]{40}\^\{\} manquant/.test(e.raison), nom)
  } finally { jeter(racine) }
})

test('un CHEMIN positionnel qui commence par `-` passe APRÈS `--` : git le lit comme un chemin, jamais comme une option', () => {
  const { d, vus } = espion()
  const gestes = {
    retirerWorktree: [() => retirerWorktree(d, '-f', { mesurer: () => ({ ok: true }), residu: () => {} }), ['worktree', 'remove', '--', '-f']],
    ajouterWorktree: [() => ajouterWorktree(d, { chemin: '-f', branche: 'b', depuis: 'HEAD' }), ['worktree', 'add', '-b', 'b', '--', '-f', 'HEAD']],
    ajouterOrigine: [() => ajouterOrigine(d, '-u'), ['remote', 'add', '--', 'origin', '-u']],
    commitDe: [() => commitDe(d, { message: 'm', chemins: ['-A'] }), ['--literal-pathspecs', 'commit', '-q', '-F', '-', '--', '-A']],
    fusionDeTextes: [() => fusionDeTextes(d, { ours: '-o', base: '-b', theirs: '-t' }, { ours: 'o', base: 'b', theirs: 't' }), ['merge-file', '-p', '-L', 'o', '-L', 'b', '-L', 't', '--', '-o', '-b', '-t']],
    estIgnore: [() => estIgnore(d, '-v'), ['check-ignore', '--stdin', '-z']],
    attributDe: [() => attributDe(d, '-v', 'merge'), ['check-attr', '-z', 'merge', '--', '-v']],
    eolsDe: [() => eolsDe(d, ['-z']), ['ls-files', '-z', '--eol', '--cached', '--', '-z']],
  }
  for (const [nom, [geste, attendu]] of Object.entries(gestes)) {
    vus.length = 0
    geste()
    assert.deepEqual(vus.at(-1).slice(vus.at(-1)[0] === '-c' ? OPTIONS_DE_L_HOTE.length : 0), attendu, nom)
  }
})

test('une BORNE ABSENTE : `null` (ou `absent`, `false`) pour une question qui le porte, `BorneAbsente` levée pour une collection — jamais le vide', () => {
  const { racine } = depot()
  try {
    const pannes = []
    const d = depotDe(racine, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })
    const F = 'f'.repeat(40)
    const attendus = {
      journalDe: null, combienDe: null, divergenceDe: null, baseCommune: null, shaDe: null, parentsDe: null,
      estAncetre: { disponible: true, absent: true }, 'histoireDeHead commits': null,
    }
    const questions = Object.entries(gestesALaBorne(d, F)).filter(([nom]) => !/^(initialiserDepot|reglerDepot|poserRef|fusionner|ajouterWorktree|supprimerBranche|pousser|fetchOrigin)/.test(nom))
    assert.equal(questions.length, 16)
    for (const [nom, question] of questions) {
      if (nom === 'estAncetre') {
        const absent = question()
        assert.equal(absent.disponible && absent.absent, true)
        assert.equal(absent.diagnostic.status, 128)
      } else if (nom in attendus) assert.deepEqual(question(), attendus[nom], nom)
      else assert.throws(question, (e) => e instanceof BorneAbsente && e.bornes.includes(F), nom)
    }
    assert.deepEqual(pannes, [], 'une borne absente n’est pas une panne')
    assert.deepEqual(listerImage(d, 'HEAD'), ['a.txt', 'neuf.txt'], 'témoin : une borne présente se lit')
    assert.deepEqual(lireEnLot(d, 'HEAD', ['jamais.txt']).get('jamais.txt'), null, 'témoin : un chemin absent d’une borne présente est un fait')
  } finally { jeter(racine) }
})

// #2187 lot B — lecteurs et écrivains du synchroniseur du principal, contre git RÉEL.

test('#2187 entreesDe, ajoutDe, attributsDe, contenuDuBlob, shasDuTravail : sur un dépôt jetable', (t) => {
  const { racine, premier, second, g } = depot()
  t.after(() => jeter(racine))
  writeFileSync(join(racine, '.gitattributes'), '*.md merge=union\n')
  const d = forge(racine)
  const blobA = g('rev-parse', `${premier}:a.txt`).trim()
  assert.deepEqual([...entreesDe(d, premier, ['a.txt', 'neuf.txt'])], [['a.txt', { mode: '100644', sha: blobA }]])
  assert.deepEqual(entreesDe(d, INDEX, ['neuf.txt']).get('neuf.txt')?.sha, g('rev-parse', `${second}:neuf.txt`).trim())
  assert.equal(ajoutDe(d, premier, second, 'neuf.txt'), second)
  assert.equal(ajoutDe(d, premier, second, 'a.txt'), null)
  assert.deepEqual([...attributsDe(d, ['x.md', 'a.txt'], 'merge')], [['x.md', 'union'], ['a.txt', 'unspecified']])
  assert.deepEqual([...contenuDuBlob(d, blobA)], [...Buffer.from('a\n')])
  assert.equal(shasDuTravail(d, ['a.txt']).get('a.txt'), blobA)
})

test('#2187 ceriseDe : + sans équivalent, - patch déjà en amont', (t) => {
  const { racine, premier, g } = depot()
  t.after(() => jeter(racine))
  const amont = g('rev-parse', 'HEAD').trim()
  g('checkout', '-q', '-b', 'locale', premier)
  writeFileSync(join(racine, 'neuf.txt'), 'n\n')
  g('add', 'neuf.txt'); g('commit', '-q', '-m', 'equivalent')
  writeFileSync(join(racine, 'l.txt'), 'l\n')
  g('add', 'l.txt'); g('commit', '-q', '-m', 'unique')
  const [equivalent, unique] = g('rev-list', '--reverse', `${premier}..HEAD`).trim().split('\n')
  assert.deepEqual(ceriseDe(forge(racine), amont, 'HEAD'), [{ signe: '-', sha: equivalent }, { signe: '+', sha: unique }])
})

test('#2187 fusionDiff3 : base vide visible, binaire rendu au lieu de levé', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'diff3-'))
  t.after(() => jeter(dossier))
  const d = forge(dossier)
  const f = (nom, contenu) => { writeFileSync(join(dossier, nom), contenu); return join(dossier, nom) }
  const labels = { ours: 'local', base: 'base', theirs: 'amont' }
  const fichiers = { ours: f('l', 'titre\nligne a\nligne b\najout local\n'), base: f('b', 'titre\nligne a\n'), theirs: f('a', 'titre\nligne a\nligne b\n') }
  assert.deepEqual(fusionDiff3(d, fichiers, labels, 7), { texte: 'titre\nligne a\n<<<<<<< local\nligne b\najout local\n||||||| base\n=======\nligne b\n>>>>>>> amont\n', conflit: true })
  assert.deepEqual(fusionDiff3(d, fichiers, labels, 8), { texte: 'titre\nligne a\n<<<<<<<< local\nligne b\najout local\n|||||||| base\n========\nligne b\n>>>>>>>> amont\n', conflit: true })
  assert.deepEqual(fusionDiff3(d, { ours: f('x', Buffer.from([0, 1])), base: f('y', Buffer.from([0, 2])), theirs: f('z', Buffer.from([0, 3])) }, labels, 7), { binaire: true })
})

test('#2187 poserDansIndex, rafraichirIndex, avancerArbre : sous un index de transport, .git/index intact', (t) => {
  const { racine, premier, second } = depot()
  t.after(() => jeter(racine))
  const d = forge(racine)
  const g = gitDe(racine)
  g('update-ref', 'HEAD', premier)
  g('read-tree', '-u', '--reset', premier)
  const avant = readFileSync(join(racine, '.git', 'index'))
  const transport = join(racine, '.git', 'transport')
  writeFileSync(transport, avant)
  assert.ok(reussi(rafraichirIndex(d, { index: transport })))
  assert.ok(reussi(avancerArbre(d, { index: transport, de: premier, vers: second })))
  assert.equal(readFileSync(join(racine, 'neuf.txt'), 'utf8'), 'n\n')
  assert.deepEqual(readFileSync(join(racine, '.git', 'index')), avant)
  assert.ok(reussi(poserDansIndex(d, { index: transport, entrees: [{ chemin: 'neuf.txt', retirer: true }] })))
  assert.equal(entreesDe(d, INDEX, ['neuf.txt'], { index: transport }).has('neuf.txt'), false)
})

test('#2187 transactionDeRefs : prepare refuse un ancien sha faux, commit avance HEAD ; lancerHook absent = 0', async (t) => {
  const { racine, premier, second } = depot()
  t.after(() => jeter(racine))
  const d = forge(racine)
  const faux = transactionDeRefs(d, { message: 'sonde' })
  assert.deepEqual(await faux.start(), { ok: true })
  await faux.update('HEAD', premier, premier)
  const refus = await faux.prepare()
  assert.equal(refus.ok, false)
  assert.match(/** @type {{ raison: string }} */ (refus).raison, /cannot lock ref|is at/)
  assert.deepEqual(await faux.abort(), refus)
  const tx = transactionDeRefs(d, { message: 'sonde' })
  for (const ordre of [() => tx.start(), () => tx.update('HEAD', premier, second), () => tx.prepare(), () => tx.commit()]) assert.deepEqual(await ordre(), { ok: true })
  assert.equal(shaDe(d, 'HEAD'), premier)
  assert.equal(brancheDe(d), 'main')
  const hook = lancerHook(d, 'post-merge', ['0'])
  assert.ok(reussi(hook))
})
