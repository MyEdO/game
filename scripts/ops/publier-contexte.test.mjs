// Le contexte du train : ses gestes nommés, git indisponible, son amorce et la source de ses appels GitHub.
import { REFUS_DE_FILE } from './fixtures/github-refus-file.mjs'
import { ENTREE_2495, JEUNE_2495 } from './fixtures/github-2495-file.mjs'
import { remplacerCleJson } from '../agents/compat-core.mjs'
import test, { after, describe, mock } from 'node:test'
import childProcess, { spawnSync } from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { codeSeul } from '../guards/lib/commentPoison.mjs'
import { ast, typescript } from '../guards/lib/dialecte.mjs'
import { numerosCites } from '../guards/lib/fermetures.mjs'
import { refusDeSujet, sujetDuMessage } from '../guards/lib/sujetDeCommit.mjs'
import { GitIndisponible, classer, reussi } from '../guards/lib/git/verdict.mjs'
import { MARQUE_FEINTE } from '../guards/lib/git/reperes.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { envDeDepotForge, envGitFeint, instanceDeDepot, sousLEnvDeLUtilisatrice } from '../guards/lib/depotGabarit.mjs'
import { GENERATORS } from '../docs/build-all.mjs'
import { CODE_ARRET_MOTEUR, cheminsDeJournal, journalVide, lancementNpm, lireJournal } from './publicationDonnee.mjs'
import { RACINE, contexteDe } from './publierTrain.mjs'
import { ETAPES, MOTIF_REPRISE, MOTIF_MIROIRS, MOTIF_STOCKS, PLAGE_DE_CITATIONS, finaliserFusion, finDeSortie, messageDuTrain } from './etapesDuTrain.mjs'
import { gitDe } from '../test/gitDeBanc.mjs'
import { NOMS, implantationDuCli } from './publierDeBanc.mjs'

test('le contexte du train ne porte que des QUESTIONS et des gestes NOMMÉS aux arguments validés : ni poignée du dépôt, ni commande libre', () => {
  const ctx = contexteDe({ racine: '/nulle-part', branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  const cles = Object.getOwnPropertyNames(ctx).sort()
  assert.deepEqual(cles, ['abandonnerFusion', 'branche', 'commenter', 'commit', 'conclureFusionSansCiblesPures', 'coursesCi', 'coursesDeFile', 'demanderFusion', 'dormir', 'etatFileDePr', 'fdLog', 'filtresDePush', 'fusionner', 'genCode', 'generators', 'jobsEnEchec', 'journaliser', 'lirePr', 'lireTicket', 'maintenant', 'npm', 'options', 'ouvrirPr', 'parentsDe', 'pousser', 'publication', 'questions', 'racine', 'synchroniserPrincipal', 'tete', 'tronc'])
  assert.deepEqual(Object.keys(ctx.questions).sort(), ['attributsDeFusion', 'baseAuTronc', 'brancheDe', 'ceQuiChange', 'cheminsEnConflit', 'cheminsSales', 'combienDe', 'commitsDeLaPlage', 'estAncetre', 'origineDe', 'rebaseEntame', 'shaDe', 'textesDe', 'verdictDesFusions'])
  assert.equal(Object.isFrozen(ctx.questions), true)
  assert.equal(ctx.generators, GENERATORS)
  for (const script of ['x; git add -A', 'x && git commit -m libre', 'a b', '$(git add -A)', '', 7])
    assert.throws(() => ctx.npm(script), /ctx\.npm : un NOM de script/, JSON.stringify(script))
  assert.equal(ctx.docs, undefined)
  for (const sha of ['HEAD', 'a'.repeat(39), `${'a'.repeat(40)}\n`, ['a'.repeat(40)], undefined])
  {
    assert.throws(() => ctx.coursesCi(sha), /ctx\.coursesCi : un sha COMPLET/, JSON.stringify(sha))
    assert.throws(() => ctx.demanderFusion({ numero: 7, sha }), /ctx\.demanderFusion : un sha COMPLET/, JSON.stringify(sha))
    assert.throws(() => ctx.etatFileDePr({ numero: 7, sha }), /ctx\.etatFileDePr : un sha COMPLET/, JSON.stringify(sha))
    assert.throws(() => ctx.parentsDe(sha), /ctx\.parentsDe : un sha COMPLET/, JSON.stringify(sha))
  }
  for (const numero of ['0', '7a', undefined])
    assert.throws(() => ctx.demanderFusion({ numero, sha: 'a'.repeat(40) }), /ctx\.demanderFusion : un NUMÉRO/, JSON.stringify(numero))
  for (const id of ['1', 0, -3, 1.5, undefined])
    assert.throws(() => ctx.jobsEnEchec(id), /ctx\.jobsEnEchec : un id de course/, JSON.stringify(id))
  for (const essai of [0, -1, 1.5, '2']) assert.throws(() => ctx.jobsEnEchec(1, essai), /ctx\.jobsEnEchec : un essai de course/, String(essai))
  for (const message of ['', '  ', undefined, ['m']])
    assert.throws(() => ctx.fusionner({ message }), /ctx\.fusionner : un MESSAGE/, JSON.stringify(message))
  for (const titre of ['', undefined])
    assert.throws(() => ctx.ouvrirPr({ titre, corps: 'c' }), /ctx\.ouvrirPr : un TITRE et un corps/, JSON.stringify(titre))
  for (const numero of ['0', '12a', '-1', ' 12', 'api', 1.5, [12], undefined]) {
    assert.throws(() => ctx.lireTicket(numero), /ctx\.lireTicket : un NUMÉRO de ticket/, JSON.stringify(numero))
    assert.throws(() => ctx.commenter(numero, 'corps'), /ctx\.commenter : un NUMÉRO de ticket/, JSON.stringify(numero))
  }
  for (const corps of ['', '  ', undefined, ['x']])
    assert.throws(() => ctx.commenter('1806', corps), /ctx\.commenter : un CORPS de commentaire/, JSON.stringify(corps))
})

// #2586
test('le contexte du train porte une horloge et un sommeil RÉELS : `maintenant` rend un nombre fini qui croît, `dormir` attend', async () => {
  const ctx = contexteDe({ racine: '/nulle-part', branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  const avant = ctx.maintenant()
  assert.equal(Number.isFinite(avant), true)
  await ctx.dormir(1)
  const apres = ctx.maintenant()
  assert.equal(Number.isFinite(apres), true)
  assert.ok(apres >= avant + 1, `${apres} >= ${avant} + 1`)
})

test('lancementNpm : `npm run <script>` sans shell hors win32 ; `npm.cmd` sous shell sous win32', () => {
  assert.deepEqual(lancementNpm('agents:check', 'linux'), { executable: 'npm', args: ['run', 'agents:check'], shell: false })
  assert.deepEqual(lancementNpm('agents:check', 'darwin'), { executable: 'npm', args: ['run', 'agents:check'], shell: false })
  assert.deepEqual(lancementNpm('agents:check', 'win32'), { executable: 'npm.cmd', args: ['run', 'agents:check'], shell: true })
})

test('git INDISPONIBLE : le train LÈVE `GitIndisponible` — ni tête `null`, ni arbre lu propre', () => {
  const ctx = contexteDe({ racine: '/nulle-part', branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  assert.throws(() => ctx.tete, GitIndisponible)
  assert.throws(() => ctx.questions.cheminsSales(), GitIndisponible)
  assert.throws(() => ctx.questions.rebaseEntame(), GitIndisponible)
})

test('git INDISPONIBLE avant le train (racine, branche, tête) : une ligne finale `PUBLICATION: rouge` NOMMÉE, jamais une pile brute', () => {
  const vu = spawnSync(process.execPath, [fileURLToPath(new URL('./publier.mjs', import.meta.url)), '--etapes'], {
    encoding: 'utf8', env: { ...process.env, ...envGitFeint([{ si: [], status: 128, stderr: 'fatal: panne simulée\n' }]), WFRP_PUBLIER_ENFANT: '' },
  })
  assert.equal(vu.status, CODE_ARRET_MOTEUR, vu.stderr)
  const lignes = vu.stderr.split('\n').filter(Boolean)
  assert.equal(lignes.at(-1), 'PUBLICATION: rouge moteur — refus (status 128) — fatal: panne simulée', vu.stderr)
  assert.deepEqual(lignes.filter((l) => !l.startsWith(MARQUE_FEINTE)), [
    'refus (status 128) — fatal: panne simulée',
    'PUBLICATION: rouge moteur — refus (status 128) — fatal: panne simulée',
  ])
  assert.ok(lignes.length > 2, `la panne est FEINTE, et se marque : ${vu.stderr}`)
})

test('#2285 avant train : processus réel, diagnostic complet puis ligne finale de présentation', () => {
  const stderr = `${'notes avant train\n'.repeat(40)}cause concrète tardive`
  const stdout = 'notes stdout distinctes'
  const vu = spawnSync(process.execPath, [fileURLToPath(new URL('./publier.mjs', import.meta.url)), '--etapes'], {
    encoding: 'utf8', env: { ...process.env, ...envGitFeint([{ si: [], status: 19, stdout, stderr }]), WFRP_PUBLIER_ENFANT: '' },
  })
  assert.equal(vu.status, CODE_ARRET_MOTEUR)
  assert.ok(vu.stderr.includes(stderr), vu.stderr)
  assert.ok(vu.stderr.includes(stdout), vu.stderr)
  assert.match(vu.stderr, /refus \(status 19\)/)
  assert.equal(vu.stderr.trimEnd().split('\n').at(-1), 'PUBLICATION: rouge moteur — refus (status 19) — notes avant train')
})

test('#2626 bootstrap : générateur WIP invalide ignoré ; panne de préparation reçoit run et verdict', () => {
  const { racine } = implantationDuCli()
  try {
    const branche = 'chantier/2626-bootstrap'
    const generateur = join(racine, 'scripts/docs/build-all.mjs')
    writeFileSync(generateur, 'const = WIP invalide')
    const vu = spawnSync(process.execPath, [join(racine, 'scripts/ops/publier.mjs')], {
      cwd: racine, encoding: 'utf8', env: { ...envDeDepotForge(), ...envGitFeint([
        { si: ['--show-toplevel'], stdout: racine, status: 0 },
        { si: ['symbolic-ref', '--quiet', '--short', 'HEAD'], stdout: branche, status: 0 },
        { si: ['HEAD^{commit}'], stdout: 'a'.repeat(40), status: 0 },
        { si: ['ls-remote', 'origin', `refs/heads/${branche}`], stderr: 'panne distante attendue', status: 29 },
        { si: [], status: 97, stderr: 'GARDE bootstrap : commande interdite' },
      ]), WFRP_PUBLIER_ENFANT: '', WFRP_PUBLIER_LOG: '' },
    })
    assert.equal(vu.status, CODE_ARRET_MOTEUR, vu.stderr)
    assert.match(vu.stderr, /panne distante attendue/)
    assert.doesNotMatch(vu.stderr, /SyntaxError|GARDE bootstrap/)
    const journal = lireJournal(cheminsDeJournal(racine, branche).json, branche)
    assert.ok(journal.run)
    assert.equal(journal.verdict.etape, 'moteur')
    assert.match(journal.verdict.raison, /panne distante attendue/)
    assert.equal(readFileSync(generateur, 'utf8'), 'const = WIP invalide')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#2285 consommateurs moteur : vrai CLI, journal et log autonomes', () => {
  const { racine } = implantationDuCli()
  try {
    const branche = 'chantier/2285-consommateurs-' + process.pid + '-' + Date.now()
    const chemins = cheminsDeJournal(racine, branche)
    assert.equal(existsSync(chemins.json), false)
    assert.equal(existsSync(chemins.log), false)
    const stderr = 'note moteur\n'.repeat(45) + 'cause moteur tardive\n'
    const stdout = 'stdout moteur distinct'
    assert.ok(stderr.indexOf('cause moteur tardive') > 400)
    assert.ok(stderr.endsWith('\n'))
    const vu = spawnSync(process.execPath, [join(racine, 'scripts/ops/publier.mjs')], {
      cwd: racine, encoding: 'utf8', env: { ...envDeDepotForge(), ...envGitFeint([
        { si: ['--show-toplevel'], stdout: racine, status: 0 },
        { si: ['symbolic-ref', '--quiet', '--short', 'HEAD'], stdout: branche, status: 0 },
        { si: ['HEAD^{commit}'], stdout: 'a'.repeat(40), status: 0 },
        { si: ['ls-remote', 'origin', `refs/heads/${branche}`], stdout, stderr, status: 29 },
        { si: [], status: 97, stderr: 'GARDE consommateurs : commande interdite\n' },
      ]), WFRP_PUBLIER_ENFANT: '', WFRP_PUBLIER_LOG: '' },
    })
    assert.equal(vu.status, CODE_ARRET_MOTEUR, vu.stderr)
    const journal = JSON.parse(readFileSync(chemins.json, 'utf8'))
    const log = readFileSync(chemins.log, 'utf8')
    for (const texte of [journal.verdict.raison, log]) {
      assert.ok(texte.includes(stderr), texte)
      assert.ok(texte.includes(stdout), texte)
      assert.match(texte, /refus \(status 29\)/)
      assert.equal(texte.includes('GARDE consommateurs'), false, texte)
    }
    assert.equal(log.trimEnd().split('\n').at(-1), 'PUBLICATION: rouge moteur — refus (status 29) — note moteur')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('`ctx.commit` sans chemins, ou à chemins vides, LÈVE avant tout spawn : ni `git add -A`, ni commit de tout l’index', () => {
  const ctx = contexteDe({ racine: '/nulle-part', branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  for (const p of [{ message: 'm' }, { message: 'm', chemins: [] }, { message: 'm', chemins: null }]) {
    assert.throws(() => ctx.commit(p), /commitDe : un commit porte des `chemins` explicites/, JSON.stringify(p))
  }
})

test('`pousser` refuse tout push vers `main`, sous ses deux noms, bail ou non, AVANT tout spawn', () => {
  const ctx = contexteDe({ racine: '/nulle-part', branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  for (const vers of ['main', 'refs/heads/main'])
    for (const bail of [true, false])
      assert.throws(() => ctx.pousser({ vers, bail }), /main n’avance que par la file de fusion/, vers)
})

test('#2801 genCode transmet --code --perimes à la CLI de construction', () => {
  const racine = mkdtempSync(join(tmpdir(), 'train-code-perimes-'))
  try {
    const generateur = join(racine, 'scripts/docs/build-all.mjs')
    mkdirSync(dirname(generateur), { recursive: true })
    writeFileSync(generateur, `import { writeFileSync } from 'node:fs'\nwriteFileSync('argv.json', JSON.stringify(process.argv.slice(2)))\n`)
    const ctx = contexteDe({ racine, branche: 'chantier/2801', options: {}, journaliser: () => {}, fdLog: 'ignore' })
    const vu = ctx.genCode()
    assert.equal(vu.status, 0, vu.stderr)
    assert.deepEqual(JSON.parse(readFileSync(join(racine, 'argv.json'), 'utf8')), ['--code', '--perimes'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#2578 — préflight du train sur un `.claude/settings.json` sale : seule la clé `hooks` changée, elle passe ; des `permissions` changées, arbre NON COMMITÉ', () => {
  const tete = `${JSON.stringify({ permissions: { allow: ['Bash(git status)'] }, hooks: { PreToolUse: [] } }, null, 2)}
`
  const { racine } = instanceDeDepot({ fichiers: { '.claude/settings.json': tete }, message: 'socle' })
  try {
    const reel = contexteDe({ racine, branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
    const commits = []
    const ctx = { tete: 'c'.repeat(40),
      commit: (p) => { commits.push(p); return classer({ status: 0, stdout: '', stderr: '' }) },
      questions: { ...reel.questions, baseAuTronc: () => 'b', commitsDeLaPlage: () => [{ message: 'refs #2801' }] } }
    writeFileSync(join(racine, '.claude', 'settings.json'), remplacerCleJson(tete, 'hooks', { PreToolUse: [{ matcher: 'Bash', hooks: [] }] }))
    assert.equal(finaliserFusion(ctx, journalVide('chantier/x')).ok, true)
    assert.deepEqual(commits[0].chemins, ['.claude/settings.json'])
    writeFileSync(join(racine, '.claude', 'settings.json'), tete.replace('Bash(git status)', 'Bash(git push)'))
    assert.deepEqual(finaliserFusion(ctx, journalVide('chantier/x')), { ok: false, raison: 'arbre NON COMMITÉ (1) — on ne publie que du committé :\n    .claude/settings.json' })
    assert.equal(commits.length, 1)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('ÉCRIVAIN sous config HOSTILE : le commit du train est signé par l’identité de l’UTILISATRICE', () => {
  const { racine } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'socle' })
  const mesure = mkdtempSync(join(tmpdir(), 'train-hostile-'))
  const g = gitDe(racine, { net: true })
  try {
    g('config', '--local', '--unset', 'user.name')
    g('config', '--local', '--unset', 'user.email')
    const globale = join(mesure, 'globale.gitconfig')
    writeFileSync(globale, '[user]\n\tname = Utilisatrice Hostile\n\temail = hostile@example.invalid\n[commit]\n\tgpgsign = false\n\tverbose = true\n[core]\n\tquotePath = true\n')
    writeFileSync(join(racine, 'a.txt'), 'a2\n')
    const vu = sousLEnvDeLUtilisatrice(globale, () => {
      const ctx = contexteDe({ racine, branche: 'main', options: {}, journaliser: () => {}, fdLog: 'ignore' })
      return ctx.commit({ message: 'docs: dérivés\n', chemins: ['a.txt'] })
    })
    assert.equal(vu.disponible && vu.valeur.status, 0, JSON.stringify(vu))
    assert.equal(g('log', '-1', '--format=%an <%ae>|%cn|%s'), 'Utilisatrice Hostile <hostile@example.invalid>|Utilisatrice Hostile|docs: dérivés')
  } finally {
    rmSync(racine, { recursive: true, force: true })
    rmSync(mesure, { recursive: true, force: true })
  }
})

/** Les argv LITTÉRAUX passés à `gh`/`appel` dans une source, quelle que soit la graphie de quote. */
function argvDesAppelsGh(code) {
  return [...code.matchAll(/\b(?:gh|appel)\(\s*\[([^\]]*)\]/g)]
    .map((m) => [...m[1].matchAll(/['"`]([^'"`]*)['"`]/g)].map((t) => t[1]))
}

// La SOURCE `gh` du train : le train, ses étapes (#1806) et la couture REST qu'il partage avec les
// autres `ops` (#1813). En lire une partie seulement rendrait le cliquet aveugle.
const SOURCES_GH_DU_TRAIN = ['./publierTrain.mjs', './etapesDuTrain.mjs', './reprendre-file.mjs', '../guards/lib/ticketsGh.mjs', '../guards/lib/fusionPr.mjs', '../guards/lib/coursesCi.mjs']

const DOCUMENTS_GRAPHQL_DU_TRAIN = new Set([
  'query IdentiteDeFusion($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { id headRefOid state merged mergeCommit { oid } autoMergeRequest { enabledAt } isInMergeQueue mergeQueueEntry { id state enqueuedAt enqueuer { login } headCommit { oid } } } } viewer { login } }',
  'mutation EnfilerFusion($input: EnqueuePullRequestInput!) { enqueuePullRequest(input: $input) { mergeQueueEntry { id headCommit { oid } } } }',
])

function verifierGraphqlDuTrain(code) {
  const ts = typescript()
  const sf = ast({ rel: fileURLToPath(import.meta.url), text: code })
  const nue = (n) => {
    while (n && ts.isParenthesizedExpression(n)) n = n.expression
    return n
  }
  const texteLitteral = (n) => {
    const lu = nue(n)
    return lu && (ts.isStringLiteral(lu) || ts.isNoSubstitutionTemplateLiteral(lu)) ? lu.text : null
  }
  const propriete = (objet, nom) => ts.isObjectLiteralExpression(objet)
    ? objet.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === nom)?.initializer : undefined
  let lus = 0
  function visiter(n) {
    if (ts.isCallExpression(n) && ['gh', 'appel'].includes(nue(n.expression).getText(sf))
      && n.arguments[0] && ts.isArrayLiteralExpression(nue(n.arguments[0]))) {
      const args = nue(n.arguments[0]).elements
      if (args.some((a) => texteLitteral(a) === 'graphql')) {
        assert.ok(args.every((a) => ts.isStringLiteral(a)), 'argv GraphQL canonique')
        assert.deepEqual(args.map((a) => ts.isStringLiteral(a) ? a.text : null), ['api', 'graphql', '--input', '-'])
        const input = propriete(n.arguments[1], 'input')
        assert.ok(input && ts.isCallExpression(input) && input.expression.getText(sf) === 'JSON.stringify', 'GraphQL stdin structuré')
        const query = propriete(input.arguments[0], 'query')
        assert.ok(query && ts.isStringLiteral(query) && DOCUMENTS_GRAPHQL_DU_TRAIN.has(query.text), 'document GraphQL interdit')
        assert.ok(propriete(input.arguments[0], 'variables'), 'GraphQL variables structurées')
        lus++
      }
    }
    n.forEachChild(visiter)
  }
  visiter(sf)
  return lus
}

test('la SOURCE du train : REST et deux documents GraphQL fixes, aucun geste de FERMETURE', () => {
  const code = SOURCES_GH_DU_TRAIN
    .map((f) => codeSeul(readFileSync(new URL(f, import.meta.url), 'utf8')))
    .join('\n')
  const argvs = argvDesAppelsGh(code)
  // Sans cette borne, un extracteur cassé rendrait le cliquet VERT en ne lisant plus rien.
  assert.ok(argvs.length >= 3, `le cliquet ne lit plus les appels du train (${argvs.length})`)
  for (const argv of argvs) {
    const dit = `gh ${argv.join(' ')}`
    // #1804 ; #2437
    if (argv[0] === 'pr') {
      assert.deepEqual(argv, ['pr', 'merge', '--auto', '--repo', '--match-head-commit'])
      continue
    }
    assert.equal(argv[0], 'api', `route hors REST : ${dit}`)
    if (argv.indexOf('graphql') === 1) continue
    // La CI ferme (job `fermetures`), jamais le train — ni `gh issue close`, ni son équivalent REST
    // `-X PATCH -f state=closed`, que l'ancienne rédaction de ce cliquet ne voyait pas.
    for (const nom of ['-X', '--method']) {
      const i = argv.indexOf(nom)
      if (i === -1) continue
      const ccr = argv.length === 4 && argv[1] === '-X' && argv[2] === 'PUT' && argv[3] === 'repos/${depot}/pulls/${numero}/ccr/auto_merge'
      const permise = argv[i + 1] === 'POST' || ccr
      assert.ok(permise, `méthode interdite au train : ${dit}`)
    }
    assert.equal(argv.some((a) => /state=closed/.test(a)), false, `geste de fermeture : ${dit}`)
  }
  assert.equal(/issue\s+close|state=closed/.test(code), false, 'aucun geste de fermeture dans le train')
  assert.equal(verifierGraphqlDuTrain(code), 2)
})

test('#2437 garde AST refuse une mutation étrangère et un document dynamique', () => {
  const source = readFileSync(new URL('../guards/lib/fusionPr.mjs', import.meta.url), 'utf8')
  assert.equal(verifierGraphqlDuTrain(source), 2)
  assert.throws(() => verifierGraphqlDuTrain(source.replace('enqueuePullRequest(input: $input)', 'closePullRequest(input: $input)')), /document GraphQL interdit/)
  assert.throws(() => verifierGraphqlDuTrain("appel(['api', 'graphql', '--input', '-'], { input: JSON.stringify({ query: libre, variables: {} }) })"), /document GraphQL interdit/)
})

test('#2437 garde AST détecte les routes template et parenthésées et refuse les queries non canoniques', () => {
  const source = readFileSync(new URL('../guards/lib/fusionPr.mjs', import.meta.url), 'utf8')
  const etranger = "{ input: JSON.stringify({ query: 'mutation Foreign { closePullRequest(input: $input) { clientMutationId } }', variables: {} }) }"
  for (const route of ['`graphql`', "('graphql')", '((`graphql`))'])
    assert.throws(() => verifierGraphqlDuTrain(source + `\nappel(['api', ${route}, '--input', '-'], ${etranger})`), /argv GraphQL canonique/)
  for (const appel of ["(appel)(['api', 'graphql', '--input', '-']", "appel((['api', 'graphql', '--input', '-'])"])
    assert.throws(() => verifierGraphqlDuTrain(source + `\n${appel}, ${etranger})`), /document GraphQL interdit/)
  const query = [...DOCUMENTS_GRAPHQL_DU_TRAIN][0]
  for (const document of ['`' + query + '`', '(' + JSON.stringify(query) + ')', '`query ${libre}`'])
    assert.throws(() => verifierGraphqlDuTrain(source + `\nappel(['api', 'graphql', '--input', '-'], { input: JSON.stringify({ query: ${document}, variables: {} }) })`), /document GraphQL interdit/)
})

test('#2626 contexte du train : refus auto puis repli conserve la tête', () => {
  const sha = 'a'.repeat(40)
  const appels = []
  const entree = ENTREE_2495
  let enfilee = false
  const feinte = mock.method(childProcess, 'spawnSync', (executable, args, options) => {
    assert.equal(executable, 'gh')
    appels.push({ args, options })
    if (args.includes('graphql')) {
      const payload = JSON.parse(options.input)
      let data
      if (payload.query.startsWith('mutation')) {
        enfilee = true
        data = { enqueuePullRequest: { mergeQueueEntry: { id: entree.id, headCommit: entree.headCommit } } }
      } else data = { repository: { pullRequest: { id: 'PR7', headRefOid: sha, state: 'OPEN', merged: false,
        isInMergeQueue: enfilee, mergeQueueEntry: enfilee ? entree : null } }, viewer: { login: 'cgauche' } }
      return { status: 0, stdout: JSON.stringify({ data }), stderr: '' }
    }
    return { status: 1, stdout: `HTTP/2.0 400\r\n\r\n${JSON.stringify({ status: 'failed', details: { message: REFUS_DE_FILE.prefixe } })}`, stderr: 'refus Enqueuer' }
  })
  syncBuiltinESMExports()
  try {
    const ctx = contexteDe({ racine: RACINE, branche: 'chantier/2437', options: {}, journaliser: () => {}, fdLog: 'ignore', maintenant: () => JEUNE_2495, env: {} })
    const vu = ctx.demanderFusion({ numero: 7, sha })
    assert.deepEqual(vu, { ok: true, statut: 'enqueued', deja: true, compte: 'cgauche', entree })
    const mutation = appels.find((a) => a.args.includes('graphql') && JSON.parse(a.options.input).query.startsWith('mutation'))
    assert.deepEqual(JSON.parse(mutation.options.input).variables, { input: { pullRequestId: 'PR7', expectedHeadOid: sha } })
    assert.deepEqual(appels.find((a) => a.args[0] === 'pr').args, ['pr', 'merge', '7', '--auto', '--repo', DEPOT, '--match-head-commit', sha])
  } finally { feinte.mock.restore(); syncBuiltinESMExports() }
})

test('la table des ÉTAPES nomme les six étapes, dans l’ordre du régime — ni rebase, ni attente de CI, ni fast-forward', () => {
  // `push-branche` → `pr` → `file` : le push de la branche DÉCLENCHE la CI de la tête, la PR armée
  // entre dans la file, et le SERVEUR sérialise et fusionne (#2178).
  assert.deepEqual(NOMS, ['preflight', 'push-branche', 'pr', 'file', 'pilotage', 'fin'])
})

test('#2187 #2493 `fin` : le principal synchronisé sur la FUSION, sa ligne au `dit` ; sans état, la cause et la re-mesure ; jamais un train rouge', () => {
  const fin = ETAPES.find((e) => e.nom === 'fin')
  const journal = { tete: 'a'.repeat(40), etapes: { file: { detail: { fusion: 'b'.repeat(40) } } } }
  const visees = []
  const jouer = (rendu) => fin.jouer({ synchroniserPrincipal: ({ visee }) => { visees.push(visee); return rendu } }, journal)
  const avance = { ok: true, vu: { etat: 'avance' }, ligne: 'avancé de ccccccccc à bbbbbbbbb ; post-merge ccccccccc..bbbbbbbbb en fond : PID 7 depuis d (1 s), issue : /l' }
  assert.deepEqual(jouer(avance), { ok: true, detail: { principal: avance }, dit: `publication complète de aaaaaaaaa en bbbbbbbbb ; principal ${avance.ligne}` })
  const illisible = { ok: false, raison: 'spawnSync node ETIMEDOUT', ligne: 'synchroniseur sorti sans état (spawnSync node ETIMEDOUT) ; re-mesure : interrompu : …' }
  assert.equal(jouer(illisible).ok, true)
  assert.equal(jouer(illisible).dit, `publication complète de aaaaaaaaa en bbbbbbbbb ; principal ${illisible.ligne}`)
  assert.deepEqual(visees, ['b'.repeat(40), 'b'.repeat(40), 'b'.repeat(40)])
  const ctx = contexteDe({ racine: mkdtempSync(join(tmpdir(), 'sans-synchro-')), branche: 'chantier/x', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  assert.throws(() => ctx.synchroniserPrincipal({ visee: 'court' }), /ctx\.synchroniserPrincipal : un sha COMPLET/)
  const vu = ctx.synchroniserPrincipal()
  assert.equal(vu.ok, false, 'aucun synchroniseur sous cette racine : aucun état, et aucune exception')
  assert.equal(vu.raison, 'code 1')
  assert.equal(vu.mesure.etat, 'git-indisponible')
  assert.match(vu.ligne, /^synchroniseur sorti sans état \(code 1\) ; re-mesure : refusé \(git-indisponible\) : /)
})

test('messageDuTrain : un SUJET que la règle du dépôt accepte, le motif au CORPS, pour les deux commits du train', () => {
  const douze = Array.from({ length: 12 }, (_, i) => String(1700 + i))
  const formes = [
    { portee: 'chore(config)', titre: 'miroirs de configuration', motif: MOTIF_MIROIRS },
    { portee: 'chore(merge)', titre: 'fusion de origin/main dans chantier/2178', motif: MOTIF_REPRISE },
  ]
  for (const forme of formes)
    for (const numeros of [['1751'], ['1736', '1384'], douze]) {
      const message = messageDuTrain({ ...forme, numeros })
      const dit = `${numeros.length} numéro(s), motif « ${forme.motif} »`
      assert.equal(refusDeSujet(message), null, dit)
      assert.ok(sujetDuMessage(message).startsWith(`${forme.portee}:`), dit)
      assert.ok(message.split(/\r?\n/).slice(1).join('\n').includes(forme.motif), `le motif est au CORPS — ${dit}`)
      for (const n of numeros) assert.match(message, new RegExp(`#${n}\\b`), `#${n} cité — ${dit}`)
    }
  // Les `#N` descendus au corps restent CITÉS : `numerosCites` lit le message entier.
  assert.deepEqual(numerosCites(messageDuTrain({ ...formes[0], numeros: douze })), douze)
})

test('finDeSortie : la FIN de la sortie — les lignes `⛔` si la sortie en porte', () => {
  assert.equal(finDeSortie(`${'docs:check — OK\n'.repeat(40)}⛔ refus`), '⛔ refus')
  const mille = 'a'.repeat(1000)
  assert.equal(finDeSortie(mille), 'a'.repeat(400))
  assert.equal(finDeSortie(`${'b'.repeat(900)}${'c'.repeat(100)}`).endsWith('c'.repeat(100)), true)
  assert.equal(finDeSortie(''), '')
  assert.equal(finDeSortie(null), '')
})

test('PLAGE_DE_CITATIONS : les commits de la branche absents du tronc', () => {
  assert.equal(PLAGE_DE_CITATIONS, 'origin/main..HEAD')
})

describe('finalisation de fusion : stocks et miroirs', () => {
  const STOCK = 'scripts/guards/balayages-non-resolus-stock.json'
  const VERT = { disponible: true, valeur: { status: 0, stdout: '', stderr: '' } }
  const racine = mkdtempSync(join(tmpdir(), 'etape-docs-stocks-'))
  after(() => rmSync(racine, { recursive: true, force: true }))
  mkdirSync(join(racine, 'docs'))
  const journal = () => ({ base: 'b'.repeat(40), tete: 'a'.repeat(40) })

  /** `stocks:regen` salit `ecrits` ; `commit` retire ses chemins de la saleté et avance la tête. */
  const ctxStocks = ({ base = 'm'.repeat(40), codes = {}, ecrits = [STOCK], commit = VERT } = {}) => {
    const gestes = []
    const lignes = []
    let sales = []
    let tete = 'a'.repeat(40)
    const ctx = {
      racine,
      generators: GENERATORS,
      get tete() { return tete },
      journaliser: (l) => { lignes.push(l) },
      npm: (script) => {
        gestes.push(['npm', script])
        if (script === 'stocks:regen') sales = [...ecrits]
        return { status: codes[script] ?? 0 }
      },
      commit: (p) => {
        gestes.push(['commit', p])
        if (reussi(commit)) { sales = sales.filter((c) => !p.chemins.includes(c)); tete = 'c'.repeat(40) }
        return commit
      },
      questions: {
        ceQuiChange: () => ({ chemins: () => [] }),
        cheminsSales: () => sales,
        baseAuTronc: () => base,
        attributsDeFusion: (chemins) => new Map(chemins.map((c) => [c, c === STOCK ? 'stocks' : 'unspecified'])),
        commitsDeLaPlage: () => [{ sha: 'd'.repeat(40), message: 'feat(ops): refs #2525 — x' }],
      },
    }
    return { ctx, gestes, lignes, salir: (chemins) => { sales = chemins } }
  }

  test('base AU TRONC changée pendant le lot : `stocks:regen`, puis commit `chore(stocks)` des seuls stocks écrits', () => {
    const { ctx, gestes, lignes } = ctxStocks()
    const j = journal()
    const vu = finaliserFusion(ctx, j)
    assert.equal(vu.ok, true, vu.raison)
    assert.deepEqual(gestes.map((g) => g[0] === 'npm' ? g[1] : g[0]), ['stocks:regen', 'commit'])
    const { message, chemins } = gestes[1][1]
    assert.deepEqual(chemins, [STOCK])
    assert.ok(message.startsWith('chore(stocks): refs #2525 — stocks de sites\n'), message)
    assert.ok(message.includes(MOTIF_STOCKS))
    assert.ok(!message.includes('CLIQUET:'), 'le train n’écrit jamais de motif de cliquet')
    assert.equal(j.tete, 'c'.repeat(40))
    assert.ok(lignes.includes('[publier] finalisation — 1 stock(s) de sites régénéré(s) commis — tête ccccccccc\n'), lignes.join(''))
  })

  test('base au tronc INCHANGÉE : aucune régénération de stocks', () => {
    const { ctx, gestes } = ctxStocks({ base: 'b'.repeat(40) })
    const vu = finaliserFusion(ctx, journal())
    assert.deepEqual([vu.ok, vu.dit], [true, undefined])
    assert.deepEqual(gestes, [])
  })

  test('finalisation reprise : point fixe conservé entre sondages, un stock resali se remesure', () => {
    const { ctx, gestes, salir } = ctxStocks()
    const j = journal()
    assert.equal(finaliserFusion(ctx, j).ok, true)
    assert.equal(finaliserFusion(ctx, j).ok, true)
    assert.equal(gestes.filter(([g]) => g === 'npm').length, 1)
    salir([STOCK])
    assert.equal(finaliserFusion(ctx, j).ok, true)
    assert.equal(gestes.filter(([g]) => g === 'npm').length, 2)
  })

  test('préflight reprend une fusion manuelle et ses miroirs avant le refus de saleté', () => {
    const { ctx, gestes } = ctxStocks()
    const j = { ...journal(), etapes: {} }
    const preflight = ETAPES.find((e) => e.nom === 'preflight')
    const complet = { ...ctx, racine: RACINE, branche: 'chantier/x', filtresDePush: ['chantier/**'],
      tronc: () => ({ disponible: true }),
      questions: { ...ctx.questions, rebaseEntame: () => null, brancheDe: () => 'chantier/x',
        origineDe: () => `https://github.com/${DEPOT}.git`, verdictDesFusions: () => ({ ok: true }), combienDe: () => 1 } }
    assert.equal(preflight.jouer(complet, j).ok, true)
    assert.equal(gestes.filter(([g]) => g === 'npm').length, 1)
    assert.equal(preflight.jouer(complet, j).ok, true)
    assert.equal(gestes.filter(([g]) => g === 'npm').length, 1)
  })

  test('miroirs seuls : commit borné aux destinations, aucune génération de stock', () => {
    const { ctx, gestes, salir } = ctxStocks({ base: 'b'.repeat(40) })
    salir(['.codex/hooks.json'])
    assert.equal(finaliserFusion(ctx, journal()).ok, true)
    assert.equal(gestes.length, 1)
    assert.deepEqual(gestes[0][1].chemins, ['.codex/hooks.json'])
  })

  test('`stocks:regen` ROUGE : refus nommé, rien de commis', () => {
    const { ctx, gestes } = ctxStocks({ codes: { 'stocks:regen': 1 } })
    const vu = finaliserFusion(ctx, journal())
    assert.equal(vu.ok, false)
    assert.equal(vu.raison, '`npm run stocks:regen` a rendu 1 après la fusion du tronc : stocks de sites non régénérés (sortie au journal du train)')
    assert.ok(!gestes.some((g) => g[0] === 'commit'))
  })

  test('une CROISSANCE refusée par la porte du commit reste ROUGE et nommée : le `CLIQUET:` s’écrit à la main', () => {
    const refus = classer({ status: 1, stdout: '', stderr: '⛔ croissance du stock balayages-non-resolus : CLIQUET: exigé\n' })
    const { ctx } = ctxStocks({ commit: refus })
    const vu = finaliserFusion(ctx, journal())
    assert.equal(vu.ok, false)
    assert.ok(vu.raison.startsWith(`commit des stocks de sites régénérés REFUSÉ par la porte du commit (une croissance née de la fusion du tronc : \`CLIQUET:\` à écrire à la main) :\n    ${STOCK}\n`), vu.raison)
    assert.ok(vu.raison.includes('⛔ croissance du stock balayages-non-resolus'))
  })

  test('un MANUSCRIT hors stock sali par la régénération : rien n’est commis, le contrôle des manuscrits les nomme tous', () => {
    const { ctx, gestes } = ctxStocks({ ecrits: [STOCK, 'src/a.ts'] })
    const vu = finaliserFusion(ctx, journal())
    assert.equal(vu.ok, false)
    assert.equal(vu.raison, `arbre NON COMMITÉ (2) — on ne publie que du committé :\n    ${STOCK}\n    src/a.ts`)
    assert.ok(!gestes.some((g) => g[0] === 'commit'))
  })
})
