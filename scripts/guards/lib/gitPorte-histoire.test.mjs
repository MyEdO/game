/** L'histoire lue par la porte git : commits, fusions, graphe, citations. */
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GitIndisponible } from './git/verdict.mjs'
import { ceQueFaitLeCommit, ceQueFontLesCommits, patchsParChemin } from './git/changements.mjs'
import { commitsNommes, grapheDe, histoireDeHead } from './git/histoire.mjs'
import { depotDe, fusionnesEnCours, rebaseEntame } from './gitPorte.mjs'
import { envDeDepotForge, instanceDeDepot } from './depotGabarit.mjs'
import { listerDossier, parUnitesDeCode } from './lister.mjs'
import { gitDe, lancerGit, lancesDeGit, sousCommande } from '../../test/gitDeBanc.mjs'
import { depot, depotDeFusions, depotDHistoire, depotFeint, forge, jeter, muet, poserUnePaireAmbigue, ZERO } from './gitPorte.testkit.mjs'

test('ceQueFaitLeCommit : une fusion PROPRE n’apporte rien — ni le fichier ni les lignes de la branche fusionnée', () => {
  const { racine, auteurDeH, propre } = depotDeFusions()
  try {
    const d = forge(racine)
    assert.deepEqual(ceQueFaitLeCommit(d, propre).chemins(), [])
    assert.equal(ceQueFaitLeCommit(d, propre).diff(['h.txt']), '')
    assert.deepEqual(ceQueFaitLeCommit(d, auteurDeH).chemins(), ['h.txt'], 'le commit d’ORIGINE, lui, porte h.txt')
  } finally {
    jeter(racine)
  }
})

test('ceQueFaitLeCommit : une fusion qui RÉSOUT un conflit apporte sa résolution, lue contre la fusion automatique', () => {
  const { racine, resolue } = depotDeFusions()
  try {
    const fait = ceQueFaitLeCommit(forge(racine), resolue)
    assert.deepEqual(fait.chemins(), ['f.txt'])
    assert.match(fait.diff(['f.txt']), /^\+B-resolu$/m)
    const deBase = fait.lirePreImage('f.txt')
    assert.match(deBase, /^<<<<<<< /m, 'la base est la fusion AUTOMATIQUE, marqueurs de conflit compris')
    assert.match(deBase, /^B-main$/m)
    assert.match(deBase, /^B-cote$/m)
    assert.equal(fait.lirePreImage('g.txt'), 'x\n', 'un fichier que le commit ne touche pas a dans la base son texte du commit')
  } finally {
    jeter(racine)
  }
})

test('ceQueFaitLeCommit : une fusion « maléfique » apporte la ligne qu’aucun parent ne porte, et seulement elle', () => {
  const { racine, malefique } = depotDeFusions()
  try {
    const fait = ceQueFaitLeCommit(forge(racine), malefique)
    assert.deepEqual(fait.chemins(), ['g.txt'])
    assert.deepEqual(fait.diff().split('\n').filter((l) => /^[+-][^+-]/.test(l)), ['+MAL'])
    assert.equal(fait.lirePreImage('g.txt'), 'x\ny\n')
  } finally {
    jeter(racine)
  }
})

test('ceQueFaitLeCommit : la base d’une fusion se lit SANS pilote de fusion ni attribut — aucun processus lancé, rien écrit dans l’arbre', () => {
  const { racine } = depotDeFusions()
  try {
    const g = gitDe(racine)
    writeFileSync(join(racine, '.gitattributes'), 'f.txt merge=pilote\n'); g('add', '.gitattributes'); g('commit', '-q', '-m', 'attributs')
    g('checkout', '-q', '-b', 'pilotee')
    writeFileSync(join(racine, 'f.txt'), 'a\nB-pilotee\nc\n'); g('commit', '-q', '-am', 'pilotee : f')
    g('checkout', '-q', 'main')
    writeFileSync(join(racine, 'f.txt'), 'a\nB-tronc\nc\n'); g('commit', '-q', '-am', 'tronc : f')
    try { g('merge', '-q', 'pilotee') } catch { /* conflit attendu, résolu ci-dessous */ }
    writeFileSync(join(racine, 'f.txt'), 'a\nB-fusion\nc\n'); g('commit', '-q', '-am', 'fusion pilotée')
    const fusion = g('rev-parse', 'HEAD').trim()
    const marque = join(racine, 'MARQUE')
    g('config', 'merge.pilote.driver', `echo JOUE >> '${marque}'; exit 1`)
    const fait = ceQueFaitLeCommit(forge(racine), fusion)
    assert.deepEqual(fait.chemins(), ['f.txt'])
    assert.equal(existsSync(marque), false, 'le pilote de fusion de la configuration a été JOUÉ')
    assert.deepEqual(listerDossier(racine).filter((n) => n.startsWith('.merge_file_')), [])
    assert.match(fait.lirePreImage('f.txt'), /^<<<<<<< /m, 'la base est la fusion AUTOMATIQUE de git, sans le pilote')
  } finally {
    jeter(racine)
  }
})

test('ceQueFaitLeCommit : une fusion SANS ANCÊTRE COMMUN se lit comme `git show --remerge-diff` — chemins et patch', () => {
  const { racine, g } = depot()
  try {
    const blob = lancerGit(['hash-object', '-w', '--stdin'], { cwd: racine, input: 'o\n' }).trim()
    const arbre = lancerGit(['mktree'], { cwd: racine, input: `100644 blob ${blob}\to.txt\n` }).trim()
    const racineEtrangere = lancerGit(['commit-tree', arbre, '-m', 'autre histoire'], { cwd: racine, input: '' }).trim()
    g('merge', '-q', '--no-commit', '--allow-unrelated-histories', racineEtrangere)
    writeFileSync(join(racine, 'mal.txt'), 'MAL\n'); g('add', 'mal.txt'); g('commit', '-q', '-m', 'fusion sans ancêtre')
    const fusion = g('rev-parse', 'HEAD').trim()
    const remerge = (...forme) => g('show', '--remerge-diff', '--format=', ...forme, fusion)
    const fait = ceQueFaitLeCommit(forge(racine), fusion)
    assert.deepEqual(fait.chemins(), remerge('--name-only').split('\n').filter(Boolean))
    assert.deepEqual(fait.chemins(), ['mal.txt'], 'o.txt vient de la fusion automatique, mal.txt de la fusion seule')
    const lignes = (patch) => patch.split('\n').filter((l) => /^[+-][^+-]/.test(l))
    assert.deepEqual(lignes(fait.diff()), lignes(remerge('-U0')))
  } finally {
    jeter(racine)
  }
})

test('ceQueFaitLeCommit : un commit à un parent se lit contre lui — chemins, texte de base, naissance et renommage', () => {
  const { racine, premier, second, g } = depot()
  try {
    g('mv', 'a.txt', 'b.txt'); g('commit', '-q', '-m', 'trois')
    const d = forge(racine)
    assert.deepEqual(ceQueFaitLeCommit(d, second).chemins(), ['neuf.txt'])
    assert.equal(ceQueFaitLeCommit(d, second).lirePreImage('neuf.txt'), null, 'un fichier qui NAÎT est absent de la base')
    const trois = ceQueFaitLeCommit(d, g('rev-parse', 'HEAD').trim())
    assert.deepEqual(trois.chemins().sort(), ['a.txt', 'b.txt'], '`--no-renames` : les deux bouts')
    assert.deepEqual([...trois.renommages()], [['a.txt', 'b.txt']])
    assert.equal(trois.lirePreImage('a.txt'), 'a\n')
    assert.deepEqual(ceQueFaitLeCommit(d, premier).chemins(), ['a.txt'], 'une racine se lit contre l’arbre vide')
  } finally {
    jeter(racine)
  }
})


for (const strict of [true, false]) test('#2285 graphe : ' + (strict ? 'lecture obligatoire' : 'lecture optionnelle') + ', refus, versions et programme', () => {
  const sha = 'a'.repeat(40)
  const stdout = 'stdout distinct du graphe\n'
  const stderr = 'note de refus\n'.repeat(50) + 'fatal: cause tardive du graphe\n'
  assert.equal(stderr.includes(String.fromCharCode(10)), true)
  assert.equal(stderr.endsWith(String.fromCharCode(10)), true)
  assert.ok(stderr.length > 400)
  for (const [version, raison] of [
    ['git version 2.45.1\n', stderr],
    ['git version 2.32.0\n', 'git 2.32 ne sait pas git rev-list --no-commit-header (git 2.33 ou plus) : le graphe des commits n’est pas lisible'],
    ['étrange\n', 'version de git illisible (« étrange ») : git rev-list --no-commit-header exige git 2.33'],
  ]) {
    const appels = []
    const pannes = []
    const d = depotFeint(tmpdir(), (args) => {
      appels.push(args[0])
      if (args[0] === 'rev-list') return { status: 128, stdout, stderr }
      if (args[0] === 'version') return { status: 0, stdout: version, stderr: '' }
      if (args[0] === 'cat-file') return { status: 0, stdout: sha + ' commit 1\n', stderr: '' }
      assert.fail('commande inattendue : ' + args.join(' '))
    }, (r, vu) => pannes.push({ r, vu }))
    const verifier = (vu) => {
      assert.equal(vu.issue, 'refus')
      assert.equal(vu.raison, raison)
      assert.equal(vu.diagnostic.status, 128)
      assert.equal(vu.diagnostic.stdout, stdout)
      assert.equal(vu.diagnostic.stderr, stderr)
    }
    if (strict) {
      assert.throws(() => ceQueFaitLeCommit(d, sha), (e) => {
        assert.ok(e instanceof GitIndisponible)
        verifier(e)
        return true
      })
      assert.deepEqual(pannes, [])
    } else {
      assert.equal(grapheDe(d, [sha]), null)
      assert.equal(pannes.length, 1)
      assert.equal(pannes[0].r, raison)
      verifier(pannes[0].vu)
    }
    assert.deepEqual(appels, ['rev-list', 'version'])
  }
  const programme = new TypeError('programme du lecteur de graphe')
  const d = depotFeint(tmpdir(), () => { throw programme }, () => assert.fail('pas de callback pour une erreur de programme'))
  assert.throws(() => strict ? ceQueFaitLeCommit(d, sha) : grapheDe(d, [sha]), (e) => e === programme)
})

test('ceQueFaitLeCommit : sous git 2.39, un commit ordinaire se lit, une FUSION lève une raison NOMMÉE', () => {
  const lecteur = (version, parents) => depotFeint(tmpdir(), (args) => {
    const stdout = args[0] === 'version' ? version : args[0] === 'rev-list' ? `abc arbre-de-abc ${parents}\n` : args[0] === 'diff-tree' ? '1\t0\ta.txt\0' : null
    return stdout === null ? { status: 1, stdout: '', stderr: '' } : { status: 0, stdout, stderr: '' }
  })
  assert.deepEqual(ceQueFaitLeCommit(lecteur('git version 2.39.0\n', 'p1'), 'abc').chemins(), ['a.txt'])
  assert.throws(() => ceQueFaitLeCommit(lecteur('git version 2.39.0\n', 'p1 p2'), 'abc'), (e) => e instanceof GitIndisponible && /git 2\.39 ne sait pas git merge-tree --write-tree --stdin \(git 2\.40 ou plus\)/.test(e.raison))
  assert.throws(() => ceQueFaitLeCommit(lecteur(null, 'p1 p2'), 'abc'), (e) => e instanceof GitIndisponible && /version de git illisible/.test(e.raison))
  assert.throws(() => ceQueFaitLeCommit(lecteur('git version 2.45.1.windows.1\n', 'p1 p2'), 'abc'), (e) => e instanceof GitIndisponible && /illisible/.test(e.raison), 'windows lu ; git muet : la fusion illisible se NOMME, jamais « sans apport »')
  assert.throws(() => ceQueFaitLeCommit(muet(), 'abc'), (e) => e instanceof GitIndisponible && /ce que fait abc : git ne rend pas le commit/.test(e.raison), 'un commit que git ne rend pas LÈVE, jamais « rien » (#2328)')
  assert.throws(() => ceQueFaitLeCommit(lecteur('git version 2.43.0', 'p1 p2 p3'), 'abc'), (e) => e instanceof GitIndisponible && /à 3 parents/.test(e.raison))
})

/** Dépôt jetable arrêté dans une fusion `--no-commit` de `branches` (une par fichier ajouté) : deux
 *  branches, c'est une fusion octopus. `fusionnes` : le sha de tête de chaque branche, dans l'ordre. */
function depotEnFusion(branches) {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'socle' })
  const g = gitDe(racine, { net: true })
  const fusionnes = branches.map((branche) => {
    g('checkout', '-q', '-b', branche, 'main')
    writeFileSync(join(racine, `${branche}.txt`), `${branche}\n`)
    g('add', `${branche}.txt`); g('commit', '-q', '-m', branche)
    return g('rev-parse', 'HEAD')
  })
  g('checkout', '-q', 'main')
  g('merge', '-q', '--no-commit', '--no-ff', ...branches)
  return { racine, fusionnes, mergeHead: join(racine, '.git', 'MERGE_HEAD') }
}

test('fusionnesEnCours : hors fusion, `[]`', () => {
  const { racine } = depot()
  try {
    assert.deepEqual(fusionnesEnCours(forge(racine)), [])
  } finally { jeter(racine) }
})

test('fusionnesEnCours : une fusion simple rend le commit fusionné', () => {
  const { racine, fusionnes } = depotEnFusion(['cote'])
  try {
    assert.deepEqual(fusionnesEnCours(forge(racine)), fusionnes)
  } finally { jeter(racine) }
})

test('fusionnesEnCours : une fusion OCTOPUS rend ses deux lignes de `MERGE_HEAD`, dans l’ordre', () => {
  const { racine, fusionnes, mergeHead } = depotEnFusion(['un', 'deux'])
  try {
    assert.equal(readFileSync(mergeHead, 'utf8'), `${fusionnes.join('\n')}\n`, 'témoin : git écrit une ligne par commit')
    assert.deepEqual(fusionnesEnCours(forge(racine)), fusionnes)
  } finally { jeter(racine) }
})

test('fusionnesEnCours : une ligne de `MERGE_HEAD` qui ne nomme aucun commit est un dépôt CORROMPU, jamais filtrée', () => {
  const { racine, fusionnes, mergeHead } = depotEnFusion(['cote'])
  try {
    for (const ligne of [ZERO, 'pas-un-commit', '', '-x']) {
      writeFileSync(mergeHead, `${fusionnes[0]}\n${ligne}\n`)
      assert.throws(() => fusionnesEnCours(forge(racine)), (e) => e instanceof GitIndisponible && e.raison.startsWith('dépôt corrompu : MERGE_HEAD'), JSON.stringify(ligne))
      const pannes = []
      assert.deepEqual(fusionnesEnCours(depotDe(racine, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })), [], JSON.stringify(ligne))
      assert.deepEqual(pannes, [`dépôt corrompu : MERGE_HEAD, « ${ligne} » ne nomme aucun commit`], JSON.stringify(ligne))
    }
  } finally { jeter(racine) }
})

test('fusionnesEnCours : un `MERGE_HEAD` illisible est INDISPONIBLE, jamais « hors fusion »', () => {
  const { racine, mergeHead } = depotEnFusion(['cote'])
  try {
    rmSync(mergeHead)
    mkdirSync(mergeHead)
    assert.throws(() => fusionnesEnCours(forge(racine)), (e) => e instanceof GitIndisponible && /^MERGE_HEAD illisible : EISDIR/.test(e.raison))
    const pannes = []
    assert.deepEqual(fusionnesEnCours(depotDe(racine, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })), [])
    assert.equal(pannes.length, 1, JSON.stringify(pannes))
    assert.match(pannes[0], /^MERGE_HEAD illisible : EISDIR/)
  } finally { jeter(racine) }
})

test('fusionnesEnCours : git EN PANNE sur les lignes de `MERGE_HEAD` — UNE requête, UNE panne, la sienne', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'merge-head-panne-'))
  try {
    writeFileSync(join(cwd, 'MERGE_HEAD'), `${'a'.repeat(40)}\n${'b'.repeat(40)}\n`)
    const requetes = []
    const repondre = (args) => {
      requetes.push(args.slice(0, 2))
      return args[1] === '--git-path' ? { status: 0, stdout: `${args[2]}\n`, stderr: '' } : { status: 128, stdout: '', stderr: 'fatal: boum\n' }
    }
    assert.throws(() => fusionnesEnCours(depotFeint(cwd, repondre)), (e) => e instanceof GitIndisponible && e.raison === 'fatal: boum\n')
    const pannes = []
    requetes.length = 0
    assert.deepEqual(fusionnesEnCours(depotFeint(cwd, repondre, (r) => pannes.push(r))), [])
    assert.deepEqual(pannes, ['fatal: boum\n'])
    assert.deepEqual(requetes, [['rev-parse', '--git-path'], ['cat-file', '--batch-check']])
  } finally { jeter(cwd) }
})

test('rebaseEntame : `null` hors rebase, puis le NOM du chemin d’état présent sous le répertoire git', () => {
  const { racine } = depot()
  try {
    const d = forge(racine)
    assert.equal(rebaseEntame(d), null)
    for (const nom of ['rebase-merge', 'rebase-apply']) {
      mkdirSync(join(racine, '.git', nom))
      assert.equal(rebaseEntame(d), nom)
      rmSync(join(racine, '.git', nom), { recursive: true })
    }
  } finally { jeter(racine) }
})

for (const [nom, repondre, raison] of [
  ['panne newline', () => ({ status: 128, stdout: '', stderr: 'fatal: boum\n' }), /^fatal: boum\n$/],
  ['panne cause tardive', () => ({ status: 128, stdout: '', stderr: `${'note de refus\n'.repeat(50)}fatal: cause tardive\n` }), /^note de refus\n(?:note de refus\n){49}fatal: cause tardive\n$/],
  ['NUL', (args) => ({ status: 0, stdout: `x\0/${args[2]}\n`, stderr: '' }), /^rebase-merge illisible : octet nul dans le chemin que git rend/],
]) test(`rebaseEntame : git en panne ou chemin d’état ILLISIBLE — ${nom}`, () => {
    assert.throws(() => rebaseEntame(depotFeint(tmpdir(), repondre)), (e) => e instanceof GitIndisponible && raison.test(e.raison), String(raison))
    const pannes = []
    assert.equal(rebaseEntame(depotFeint(tmpdir(), repondre, (r) => pannes.push(r))), null)
    assert.equal(pannes.length, 1, JSON.stringify(pannes))
    assert.match(pannes[0], raison)
})


// #2294

/** Le dépôt des cas bords, et chaque commit nommé. */
function depotDesBords() {
  const { racine, sha: socle } = instanceDeDepot({ fichiers: { 'src/a.txt': 'a\n', README: 'r\n' }, message: 'racine' })
  const ecrire = (rel, texte) => { mkdirSync(join(racine, rel, '..'), { recursive: true }); writeFileSync(join(racine, rel), texte) }
  const g = gitDe(racine, { net: true }); g('config', 'core.fileMode', 'false') // le mode ne vit que dans l'index (`update-index --chmod`) : même banc sous win32 et Linux
  const commit = (message) => { g('add', '-A'); g('commit', '-q', '--no-verify', '-m', message); return g('rev-parse', 'HEAD') }
  const c = { racine: socle }
  g('mv', 'src/a.txt', 'src/b.txt'); c.renommage = commit('renommage')
  g('update-index', '--chmod=+x', 'src/b.txt'); g('commit', '-q', '--no-verify', '-m', 'mode'); c.mode = g('rev-parse', 'HEAD')
  g('commit', '-q', '--no-verify', '--allow-empty', '-m', 'vide'); c.vide = g('rev-parse', 'HEAD')
  ecrire('src/dossier é/fi chier.txt', 'z\n'); ecrire('scripts/ü ñ.md', 'n\n'); c.espaces = commit('espaces')
  g('update-index', '--add', '--cacheinfo', `160000,${c.racine},src/sub`); g('commit', '-q', '--no-verify', '-m', 'gitlink'); c.gitlink = g('rev-parse', 'HEAD')
  g('checkout', '-q', '-b', 'cote'); ecrire('src/x.txt', 'x\n'); c.cote = commit('cote')
  g('checkout', '-q', 'main'); ecrire('notes/z.md', 'z\n'); c.principal = commit('principal')
  g('merge', '-q', '--no-ff', '--no-verify', '-m', 'propre', 'cote'); c.fusionPropre = g('rev-parse', 'HEAD')
  g('checkout', '-q', '-b', 'retouche'); ecrire('notes/r.md', 'r\n'); c.retouche = commit('retouche')
  g('checkout', '-q', 'main'); g('merge', '-q', '--no-ff', '--no-commit', 'retouche'); ecrire('src/ajout.txt', 'e\n'); c.fusionRetouchee = commit('retouchée')
  g('checkout', '-q', '--orphan', 'orpheline'); g('rm', '-rqf', '--cached', '.')
  for (const d of ['src', 'notes', 'scripts', 'README']) rmSync(join(racine, d), { recursive: true, force: true })
  ecrire('autre/o.txt', 'o\n'); c.orpheline = commit('racine orpheline')
  g('checkout', '-q', '-f', 'main'); g('clean', '-qfdx')
  g('merge', '-q', '--no-verify', '--allow-unrelated-histories', '-m', 'sans ancêtre', 'orpheline'); c.fusionSansAncetre = g('rev-parse', 'HEAD')
  for (const n of [1, 2]) { g('checkout', '-q', '-b', `o${n}`, c.fusionSansAncetre); ecrire(`notes/o${n}.md`, `${n}\n`); c[`o${n}`] = commit(`o${n}`) }
  g('checkout', '-q', 'main'); ecrire('notes/o3.md', '3\n'); c.o3 = commit('o3')
  g('merge', '-q', '--no-verify', '-m', 'octopus', 'o1', 'o2'); c.octopus = g('rev-parse', 'HEAD')
  g('tag', '-a', '-m', 'étiquette', 'v1', c.fusionPropre)
  return { racine, c, g }
}

/** Le dépôt des cas bords, forgé une fois pour les bancs qui ne font que le LIRE. */
let bords = null
const lesBords = () => (bords ??= depotDesBords())
after(() => bords && jeter(bords.racine))

test('grapheDe : arbre et parents de chaque commit, racine, fusion sans ancêtre commun et octopus compris (#2294)', () => {
  const { racine, c, g } = lesBords()
  const graphe = grapheDe(forge(racine), ['main'])
  const tous = g('rev-list', '--reverse', 'main').split('\n')
  assert.deepEqual(graphe.map((x) => x.sha), tous, 'du plus ancien au plus récent, comme rev-list --reverse')
  for (const commit of graphe) {
    assert.equal(commit.arbre, g('rev-parse', `${commit.sha}^{tree}`), commit.sha)
    assert.deepEqual(commit.parents, g('rev-parse', `${commit.sha}^@`).split('\n').filter(Boolean), commit.sha)
  }
  const de = (sha) => graphe.find((x) => x.sha === sha)
  assert.deepEqual(de(c.racine).parents, [])
  assert.deepEqual(de(c.orpheline).parents, [])
  assert.deepEqual(de(c.fusionSansAncetre).parents, [c.fusionRetouchee, c.orpheline])
  assert.deepEqual(de(c.octopus).parents, [c.o3, c.o1, c.o2])
  assert.equal(grapheDe(forge(racine), ['deadbeef..main']), null, 'une plage que git ne rend pas : null')
})

test('ceQueFontLesCommits : gitlink, mode seul, renommage, commit vide, espaces et non-ASCII — les VALEURS (#2294)', () => {
  const { racine, c } = lesBords()
  const d = forge(racine)
  const simples = grapheDe(d, ['main']).filter((x) => x.parents.length <= 1)
  const chemins = ceQueFontLesCommits(d, simples).chemins()
  const trie = (sha) => [...chemins.get(sha)].sort(parUnitesDeCode)
  assert.deepEqual(trie(c.racine), ['README', 'src/a.txt'])
  assert.deepEqual(trie(c.renommage), ['src/a.txt', 'src/b.txt'], 'un renommage en ses deux bouts')
  assert.deepEqual(trie(c.mode), ['src/b.txt'], 'un changement de mode seul est un chemin touché')
  assert.deepEqual(trie(c.vide), [])
  assert.deepEqual(trie(c.espaces), ['scripts/ü ñ.md', 'src/dossier é/fi chier.txt'])
  assert.deepEqual(trie(c.gitlink), ['src/sub'], 'un gitlink est un chemin')
  assert.deepEqual(trie(c.orpheline), ['autre/o.txt'], 'une seconde racine se lit contre l’arbre vide')
  for (const commit of simples) assert.deepEqual(trie(commit.sha), [...ceQueFaitLeCommit(d, commit.sha).chemins()].sort(parUnitesDeCode), commit.sha)
})

test('ceQueFontLesCommits : fusions et commits simples d’UN lot rendent ce que ceQueFaitLeCommit rend de chacun ; l’octopus LÈVE (#2294)', () => {
  const { racine, c } = lesBords()
  const d = forge(racine)
  const graphe = grapheDe(d, ['main'])
  const lot = graphe.filter((x) => x.parents.length <= 2)
  assert.ok(lot.filter((x) => x.parents.length === 2).length >= 3, 'témoin : propre, sans ancêtre commun, retouchée')
  const fait = ceQueFontLesCommits(d, lot)
  for (const commit of lot) {
    const seul = ceQueFaitLeCommit(d, commit)
    assert.deepEqual([...fait.chemins().get(commit.sha)].sort(parUnitesDeCode), [...seul.chemins()].sort(parUnitesDeCode), commit.sha)
    assert.deepEqual(fait.patchs().get(commit.sha), patchsParChemin(seul.diff()), commit.sha)
  }
  assert.deepEqual(fait.chemins().get(c.fusionRetouchee), ['src/ajout.txt'], 'seule la retouche est l’apport de la fusion')
  assert.throws(() => ceQueFontLesCommits(d, graphe).chemins(), (e) => e instanceof GitIndisponible && /3 parents/.test(e.raison))
})

test('ceQueFaitLeCommit d’une FUSION lue dans le graphe : propre, sans ancêtre commun, retouchée, octopus (#2294)', () => {
  const { racine, c } = lesBords()
  const d = forge(racine)
  const graphe = new Map(grapheDe(d, ['main']).map((x) => [x.sha, x]))
  assert.deepEqual(ceQueFaitLeCommit(d, graphe.get(c.fusionPropre)).chemins(), [])
  assert.deepEqual(ceQueFaitLeCommit(d, graphe.get(c.fusionSansAncetre)).chemins(), [])
  assert.deepEqual(ceQueFaitLeCommit(d, graphe.get(c.fusionRetouchee)).chemins(), ['src/ajout.txt'], 'seule la retouche est l’apport de la fusion')
  assert.throws(() => ceQueFaitLeCommit(d, graphe.get(c.octopus)), (e) => e instanceof GitIndisponible && /3 parents/.test(e.raison))
})

test('commitsNommes : sha complet ou abrégé, étiquette pelée ; arbre, blob et inconnu ne nomment aucun commit (#2294)', () => {
  const { racine, c, g } = lesBords()
  const noms = [c.principal, c.principal.slice(0, 7), 'v1', g('rev-parse', `${c.octopus}^{tree}`), g('rev-parse', 'HEAD:notes/z.md'), 'deadbee']
  assert.deepEqual(commitsNommes(forge(racine), noms), [c.principal, c.principal, c.fusionPropre, null, null, null])
  assert.deepEqual(commitsNommes(forge(racine), []), [])
})

test('ceQueFontLesCommits, patchs : le patch de chaque commit découpé par chemin, espaces et non-ASCII compris (#2294)', () => {
  const { racine, c } = lesBords()
  const d = forge(racine)
  const graphe = new Map(grapheDe(d, ['main']).map((x) => [x.sha, x]))
  const patchs = ceQueFontLesCommits(d, [graphe.get(c.espaces), graphe.get(c.fusionPropre)]).patchs()
  assert.deepEqual([...patchs.get(c.espaces).keys()].sort(parUnitesDeCode), ['scripts/ü ñ.md', 'src/dossier é/fi chier.txt'])
  assert.match(patchs.get(c.espaces).get('src/dossier é/fi chier.txt'), /\n@@ -0,0 \+1 @@\n\+z(?:\n|$)/)
  assert.deepEqual([...patchs.get(c.fusionPropre)], [], 'une fusion propre n’a aucun patch')
})

test('patchsParChemin : un en-tête CITÉ (core.quotePath) se décode, un changement de type joint ses deux sections, un en-tête hors forme LÈVE (#2294)', () => {
  const cite = 'diff --git "a/x\\"y\\303\\251" "b/x\\"y\\303\\251"\nnew file mode 100644\n@@ -0,0 +1 @@\n+q'
  assert.deepEqual([...patchsParChemin(cite)], [['x"yé', cite]])
  const type = 'diff --git a/l b/l\ndeleted file mode 100644\n@@ -1 +0,0 @@\n-a\ndiff --git a/l b/l\nnew file mode 120000\n@@ -0,0 +1 @@\n+cible'
  assert.deepEqual([...patchsParChemin(type)], [['l', type]])
  assert.throws(() => patchsParChemin('diff --git a/x b/y\n'), /patch illisible/)
})

test('clone SUPERFICIEL : la borne se lit comme une racine (#2294)', () => {
  const { racine } = lesBords()
  const clone = mkdtempSync(join(tmpdir(), 'superficiel-'))
  try {
    lancerGit(['clone', '-q', '--no-local', '--depth', '2', `file://${racine.replace(/\\/g, '/')}`, join(clone, 'c')], { cwd: tmpdir() })
    const d = forge(join(clone, 'c'))
    const graphe = grapheDe(d, ['HEAD'])
    const borne = graphe.find((x) => x.parents.length === 0)
    assert.ok(borne, `graphe : ${JSON.stringify(graphe)}`)
    const tout = lancerGit(['ls-tree', '-r', '-z', '--name-only', borne.sha], { cwd: join(clone, 'c') }).split('\0').filter(Boolean).sort(parUnitesDeCode)
    assert.deepEqual([...ceQueFontLesCommits(d, [borne]).chemins().get(borne.sha)].sort(parUnitesDeCode), tout, 'la borne apporte tout son arbre')
  } finally { jeter(clone) }
})

test('histoireDeHead : un préfixe que git dit AMBIGU n’est pas dans HEAD, même unique parmi ses commits ; un préfixe plus long que le commun l’est', () => {
  const d = depotDHistoire()
  try {
    const { dansHead, commun } = poserUnePaireAmbigue(d, d.racine)
    const depot = d.depot()
    assert.equal((grapheDe(depot, ['HEAD']) ?? []).filter((c) => c.sha.startsWith(dansHead.slice(0, 7))).length, 1, 'témoin : unique parmi les commits de HEAD')
    assert.deepEqual(histoireDeHead(depot).commits([dansHead.slice(0, 7), dansHead.slice(0, commun + 1)]).map((c) => c?.sha ?? null), [null, dansHead])
  } finally { d.jeter() }
})

test('histoireDeHead : une paire qui partage 9 caractères laisse le préfixe de 9 AMBIGU', () => {
  const d = depotDHistoire()
  try {
    // La racine de date 1600000164 donne une paire qui partage 9 caractères.
    const identite = { GIT_AUTHOR_NAME: 'mesure', GIT_AUTHOR_EMAIL: 'mesure@example.invalid', GIT_COMMITTER_NAME: 'mesure', GIT_COMMITTER_EMAIL: 'mesure@example.invalid' }
    const env = { ...envDeDepotForge(), ...identite, GIT_AUTHOR_DATE: '1600000164 +0000', GIT_COMMITTER_DATE: '1600000164 +0000' }
    const racine = gitDe(d.dossier, { env, net: true })('commit-tree', d.git('rev-parse', 'HEAD^{tree}'), '-m', 'racine')
    const { dansHead, commun } = poserUnePaireAmbigue(d, racine)
    assert.equal(commun, 9, 'témoin : la paire partage 9 caractères')
    assert.deepEqual(histoireDeHead(d.depot()).commits([dansHead.slice(0, 9), dansHead.slice(0, commun + 1)]).map((c) => c?.sha ?? null), [null, dansHead])
  } finally { d.jeter() }
})

test('histoireDeHead : 1 ou 3 révisions se jugent dans HEAD en autant de processus git', () => {
  const d = depotDHistoire()
  try {
    const tetes = ['a', 'b'].map((m) => d.commit(m))
    d.git('checkout', '-q', '-b', 'cote', d.racine)
    const horsHead = d.commit('cote')
    d.git('checkout', '-q', 'main')
    const juger = (shas) => {
      const { valeur, lances } = lancesDeGit(() => histoireDeHead(d.depot()).commits(shas))
      assert.ok(lances.length > 0, 'témoin : le compte voit les processus du jugement')
      return { lances: lances.map(sousCommande), dedans: valeur.map((c) => c !== null) }
    }
    const une = juger([tetes[0]])
    const trois = juger([tetes[1].slice(0, 9), horsHead, 'deadbee'])
    assert.deepEqual(une.dedans, [true])
    assert.deepEqual(trois.dedans, [true, false, false], 'témoin : dans HEAD, hors de HEAD, inconnu')
    assert.deepEqual(trois.lances, une.lances, `1 révision : ${une.lances.length} processus ; 3 : ${trois.lances.length}`)
  } finally { d.jeter() }
})

test('histoireDeHead : un git plus ancien que 2.33 ne lit pas le graphe — la question NOMME la version requise', () => {
  const d = depotDHistoire()
  try {
    const tete = d.commit('a')
    // git 2.30 ne connaît pas `rev-list --no-commit-header` : il rend son usage, code 129.
    const spawn = (commande, args, options) => (args.includes('--no-commit-header')
      ? { status: 129, stdout: '', stderr: 'usage: git rev-list [<options>] <commit>... [--] [<path>...]\n' }
      : args.includes('version') ? { status: 0, stdout: 'git version 2.30.2\n', stderr: '' }
        : spawnSync(commande, args, options))
    const depot = depotDe(d.dossier, { env: envDeDepotForge(), spawn })
    assert.throws(() => histoireDeHead(depot).commits([tete]),
      (e) => e instanceof GitIndisponible && /^git 2\.30 ne sait pas git rev-list --no-commit-header \(git 2\.33 ou plus\)/.test(e.raison))
  } finally { d.jeter() }
})

test('GARDE DE CLASSE : ceQueFontLesCommits lit K=2 et K=8 fusions propres en autant de processus git', () => {
  const lancesSur = (k) => {
    const d = depotDHistoire()
    try {
      const socle = d.commit('socle')
      for (let i = 0; i < k; i += 1) {
        d.git('checkout', '-q', '-b', `b${i}`)
        d.commit(`b${i}`)
        d.git('checkout', '-q', 'main')
        d.commit(`m${i}`)
        d.git('merge', '-q', '--no-ff', '-m', `fusion ${i}`, `b${i}`)
      }
      const depot = d.depot()
      const commits = grapheDe(depot, [`${socle}..HEAD`])
      const fusions = commits.filter((c) => c.parents.length === 2)
      assert.equal(fusions.length, k, 'témoin : K fusions dans la plage')
      const { valeur, lances } = lancesDeGit(() => ceQueFontLesCommits(depot, commits).chemins())
      assert.deepEqual(fusions.map((c) => valeur.get(c.sha)), fusions.map(() => []), 'témoin : une fusion propre n’apporte rien')
      assert.equal(lances.filter((x) => sousCommande(x) === 'merge-tree').length, 1, `${k} fusions propres : une seule fusion automatique, en lot`)
      return lances.map(sousCommande)
    } finally { d.jeter() }
  }
  const deux = lancesSur(2)
  const huit = lancesSur(8)
  assert.deepEqual(huit, deux, `K=2 : ${deux.length} processus ; K=8 : ${huit.length}`)
})
