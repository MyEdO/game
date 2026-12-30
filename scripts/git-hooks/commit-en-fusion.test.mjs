/** La porte du commit pendant une fusion. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { analyzeDiffDuCommit, diffDuCommit, mesurerLesComptesDeLIndex, jugerLeCommit } from './porte-du-commit.mjs'
import { apportDeLaResolution } from '../guards/lib/livraison.mjs'
import { patchsParChemin } from '../guards/lib/git/changements.mjs'
import { envGitFeint, ENV_GIT_FEINT, instanceDeDepot, sousGitFeint } from '../guards/lib/depotGabarit.mjs'
import { gitDe, lancerGit, resultatDeGit } from '../test/gitDeBanc.mjs'
import { ecranDe, solde, stderr2285, TODAY } from './porteDuCommit.testkit.mjs'

test('#1463 commit : une fusion qui résout un conflit dans un module du détecteur se mesure contre la base de la CI, en repli NOMMÉ la base commune de ses parents, jamais contre sa fusion automatique à marqueurs', async () => {
  const point = 'scripts/guards/lib/corpusDesComptes.mts'
  const module = 'src/data/schemas/grammaire/ref.ts'
  const feuille = (n) => `export const estFeuilleDId = (noeud: unknown): boolean => noeud === ${n};\n`
  const { racine, git } = depotEnFusion({
    socle: {
      'scripts/hooks/registres-porteurs.json': '[]',
      [point]: "import { estFeuilleDId } from '../../../src/data/schemas/grammaire/ref';\nexport const lu = estFeuilleDId;\n",
      [module]: feuille(1),
    },
    chantier: { [module]: feuille(2) },
    main: { [module]: feuille(3) },
  })
  try {
    assert.match(readFileSync(join(racine, module), 'utf8'), /^<<<<<<< /m, 'témoin : le conflit est dans le module importé')
    writeFileSync(join(racine, module), feuille(4))
    git('add', module)
    const parents = [git('rev-parse', 'HEAD').trim(), git('rev-parse', 'MERGE_HEAD').trim()]
    const commune = git('merge-base', ...parents).trim()
    const appels = []
    const juger = () => jugerLeCommit({
      message: 'merge: refs #1463', dir: racine, today: TODAY,
      mesurerComptes: (entree) => { appels.push(entree); return { ok: false, texte: 'refus canonique' } },
    })
    assert.match((await juger())?.reason ?? '', /refus canonique\n {2}repli sans base de la CI \(`origin\/main` illisible\) : mesuré contre la base commune des parents/)
    assert.deepEqual(appels.map((a) => a.base), [commune], 'sans `origin/main` : en repli, la base commune des parents')
    git('update-ref', 'refs/remotes/origin/main', git('commit-tree', git('hash-object', '-w', '-t', 'tree', '/dev/null').trim(), '-m', 'sans histoire commune').trim())
    assert.match((await juger())?.reason ?? '', /repli sans base de la CI \(`origin\/main` sans base commune avec les parents\)/)
    assert.equal(appels.at(-1).base, commune, '`origin/main` sans base commune avec les parents : le même repli, nommé')
    git('update-ref', 'refs/remotes/origin/main', 'amont')
    assert.doesNotMatch((await juger())?.reason ?? '', /repli/)
    assert.equal(appels.at(-1).base, parents[1], 'le tronc fusionné : la base de la CI est le parent tronc')
    git('update-ref', 'refs/remotes/origin/main', 'amont~1')
    await juger()
    assert.equal(appels.at(-1).base, git('rev-parse', 'amont~1').trim(), 'sans parent tronc : la base de la CI')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2948 commit : l’hôte des comptes transmet base et message, et conserve les deux flux du refus', () => {
  const entree = { dir: 'racine du depot', base: 'arbre-de-fusion', message: 'refs #2948\nFAUX-POSITIF: site exact' }
  assert.deepEqual(mesurerLesComptesDeLIndex(entree, (executable, argv, options) => {
    assert.equal(executable, process.execPath)
    assert.equal(argv[0].endsWith(join('node_modules', 'tsx', 'dist', 'cli.mjs')), true)
    assert.equal(argv[1].endsWith(join('scripts', 'guards', 'comptes-plage.mts')), true)
    assert.deepEqual(argv.slice(2), ['--index', '--base', entree.base])
    assert.equal(options.cwd, entree.dir)
    assert.equal(options.input, entree.message)
    return 'verdict vert\n'
  }), { ok: true, texte: 'verdict vert' })
  assert.deepEqual(mesurerLesComptesDeLIndex(entree, () => { throw Object.assign(new Error('exit 1'), { status: 1, stdout: 'mesure nommée', stderr: 'refus du site' }) }), { ok: false, texte: 'mesure nommée\nrefus du site' })
  assert.match(mesurerLesComptesDeLIndex(entree, () => { throw Object.assign(new Error('spawn absent'), { code: 'ENOENT' }) }).texte, /injugeables.*spawn absent/)
  assert.match(mesurerLesComptesDeLIndex(entree, () => '').texte, /aucun verdict/)
})

/**
 * Un dépôt forgé arrêté EN FUSION de main dans le chantier : `socle` commité, `main` sur la branche
 * `amont`, `chantier` sur la branche courante (HEAD), puis `git merge --no-commit --no-ff amont` ; un
 * conflit est laissé à l'appelant, qui résout et stage. Rend `{ racine, git, evaluer(message) }`.
 */
function depotEnFusion({ socle, chantier, main, messageAmont = 'main' }) {
  const { racine } = instanceDeDepot({ fichiers: socle, message: 'socle' })
  const git = gitDe(racine)
  const courante = git('rev-parse', '--abbrev-ref', 'HEAD').trim()
  const poser = (fichiers, message) => {
    for (const [chemin, texte] of Object.entries(fichiers)) {
      mkdirSync(join(racine, chemin, '..'), { recursive: true })
      writeFileSync(join(racine, chemin), texte)
    }
    git('add', '-A'); git('commit', '-q', '-m', message)
  }
  git('checkout', '-q', '-b', 'amont'); poser(main, messageAmont)
  git('checkout', '-q', courante); poser(chantier, 'chantier')
  const fusion = resultatDeGit(['merge', '--no-commit', '--no-ff', 'amont'], { cwd: racine })
  assert.ok(existsSync(join(racine, '.git', 'MERGE_HEAD')), `témoin : fusion en cours — ${fusion.stdout}${fusion.stderr}`)
  const evaluer = (message) => jugerLeCommit({ message, dir: racine, today: TODAY })
  return { racine, git, evaluer }
}

test('#1463 fusion en cours : le budget du contexte se mesure contre ses deux parents réunis, jamais contre la fusion automatique à marqueurs', async () => {
  const reunis = 'titre\nchantier ajoute\namont ajoute\n'
  const { racine, git, evaluer } = depotEnFusion({
    socle: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', 'CLAUDE.md': 'titre\n' },
    chantier: { 'CLAUDE.md': 'titre\nchantier ajoute\n' },
    main: { 'CLAUDE.md': 'titre\namont ajoute\n' },
  })
  try {
    assert.match(readFileSync(join(racine, 'CLAUDE.md'), 'utf8'), /^<<<<<<< /m, 'témoin : le conflit est dans le contexte')
    writeFileSync(join(racine, 'CLAUDE.md'), reunis)
    git('add', 'CLAUDE.md')
    assert.equal(await evaluer('merge: refs #1463'), null, 'garder les deux côtés n’apporte rien')
    writeFileSync(join(racine, 'CLAUDE.md'), `${reunis}la resolution ajout\n`)
    git('add', 'CLAUDE.md')
    assert.match((await evaluer('merge: refs #1463'))?.reason ?? '', /CONTEXTE PERMANENT qui GRANDIT : .*soit \+20/)
    assert.equal(await evaluer('merge: refs #1463\n\nCLIQUET: scripts/guards/budget-contexte.mjs +20 — la résolution ajoute une consigne'), null)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#1463 fusion en cours : la porte des comptes est disponible dès qu’une base RÉELLE la porte, même absente de la fusion automatique', async () => {
  const point = 'scripts/guards/lib/corpusDesComptes.mts'
  const corps = Array.from({ length: 20 }, (_, i) => `export const ligne${i} = ${i};\n`).join('')
  const { racine } = instanceDeDepot({ fichiers: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', [point]: corps }, message: 'socle' })
  const git = gitDe(racine)
  try {
    const courante = git('rev-parse', '--abbrev-ref', 'HEAD').trim()
    git('checkout', '-q', '-b', 'amont')
    git('mv', point, 'scripts/guards/lib/renomme.mts')
    git('commit', '-q', '-m', 'amont renomme le point')
    git('checkout', '-q', courante)
    writeFileSync(join(racine, point), corps.replace('ligne0 = 0', 'ligne0 = 100'))
    git('commit', '-q', '-am', 'chantier modifie le point')
    resultatDeGit(['merge', '--no-commit', '--no-ff', 'amont'], { cwd: racine })
    assert.ok(existsSync(join(racine, '.git', 'MERGE_HEAD')), 'témoin : fusion en cours')
    assert.equal(lancerGit(['ls-files', '--', point], { cwd: racine }), '', 'témoin : la fusion automatique emporte le point ailleurs')
    const appels = []
    const verdict = await jugerLeCommit({
      message: 'merge: refs #1463\n\nFAUX-POSITIF: ["C","site",1] — preuve explicite de cette occurrence', dir: racine, today: TODAY,
      mesurerComptes: (entree) => { appels.push(entree); return { ok: true, texte: 'mesure canonique' } },
    })
    assert.equal(verdict, null)
    assert.deepEqual(appels.map((a) => a.base), [git('merge-base', 'HEAD', 'MERGE_HEAD').trim()])
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

const PORTEUR_SOUS_LA_PORTE = 'scripts/guards/lib/structuresStock.mjs'
const stockSousLaPorte = (...refs) => `export const STRUCTURES_CIBLES = [\n${refs.map((r) => `  { fichier: 'src/data#activities', ref: '[].${r}', occurrence: 1 },\n`).join('')}]\n`
const GRANDIT_SOUS_LA_PORTE = /STOCK SOUS LA PORTE `comptes:plage` qui NAÎT ou GRANDIT : scripts\/guards\/lib\/structuresStock\.mjs : \+1/

/** Une fusion de `amont` (le TRONC, `origin/main`) en cours dans le chantier, dont le stock sous la porte est en conflit. */
function stockSousLaPorteEnConflit({ socle, chantier, main, conflit = true }) {
  const enFusion = depotEnFusion({
    socle,
    chantier: { [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte(...chantier) },
    main: { [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte(...main) },
  })
  enFusion.git('update-ref', 'refs/remotes/origin/main', 'amont')
  if (conflit) assert.match(readFileSync(join(enFusion.racine, PORTEUR_SOUS_LA_PORTE), 'utf8'), /^<<<<<<< /m, 'témoin : le stock est en conflit')
  const juger = (...refs) => {
    writeFileSync(join(enFusion.racine, PORTEUR_SOUS_LA_PORTE), stockSousLaPorte(...refs))
    enFusion.git('add', PORTEUR_SOUS_LA_PORTE)
    return enFusion.evaluer('merge: refs #3023')
  }
  return { ...enFusion, juger }
}

test('#3023 fusion du tronc en cours : un stock SOUS LA PORTE en conflit, résolu comme le tronc ou sans dépasser son compte, admis ; une entrée de plus, refusée', async () => {
  const { racine, git, juger } = stockSousLaPorteEnConflit({
    socle: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte('a', 'b', 'c', 'd', 'e') },
    chantier: ['a', 'c', 'd', 'e'], main: ['a', 'b', 'e', 'nee-sur-main'],
  })
  try {
    assert.equal(await juger('a', 'b', 'e', 'nee-sur-main'), null, 'identique au tronc, qui garde b que le chantier a soldé')
    assert.equal(await juger('a', 'e', 'nee-sur-main'), null, 'les soldes des deux côtés réunis')
    assert.match((await juger('a', 'b', 'e', 'nee-sur-main', 'neuve'))?.reason ?? '', GRANDIT_SOUS_LA_PORTE)
    assert.equal(await juger('a', 'c', 'd', 'e'), null, 'identique au chantier : sa clé ne dépasse pas le compte du tronc')
    git('update-ref', '-d', 'refs/remotes/origin/main')
    assert.match((await juger('a', 'b', 'e', 'nee-sur-main'))?.reason ?? '', GRANDIT_SOUS_LA_PORTE, 'sans tronc, b que le chantier a soldé renaît')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#3023 fusion du tronc en cours : un stock SOUS LA PORTE dont le tronc solde deux entrées que le chantier retouche, résolu comme le chantier, refusé ; comme le tronc, admis', async () => {
  const { racine, juger } = stockSousLaPorteEnConflit({
    socle: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte('a', 'b', 'c') },
    chantier: ['a', 'b-chantier', 'c'], main: ['a'],
  })
  try {
    assert.match((await juger('a', 'b-chantier', 'c'))?.reason ?? '', /structuresStock\.mjs : \+2/)
    assert.equal(await juger('a'), null)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#3023 fusion du tronc en cours : la réécriture du chantier gardée AVEC l’original du tronc, dédoublée, refusée', async () => {
  const { racine, juger } = stockSousLaPorteEnConflit({
    socle: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte('a', 'b', 'c') },
    chantier: ['a', 'b2', 'c'], main: ['a', 'b', 'c', 'm'], conflit: false,
  })
  try {
    assert.equal(await juger('a', 'b2', 'c', 'm'), null, 'la fusion automatique')
    assert.match((await juger('a', 'b', 'b2', 'c', 'm'))?.reason ?? '', GRANDIT_SOUS_LA_PORTE)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#3023 fusion du tronc en cours : un stock SOUS LA PORTE réécrit des deux côtés, résolu comme le chantier ou comme le tronc, admis ; les deux réécritures gardées, refusées', async () => {
  const { racine, juger } = stockSousLaPorteEnConflit({
    socle: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte('a', 'b', 'c') },
    chantier: ['a', 'b-chantier', 'c'], main: ['a', 'b-main', 'c'],
  })
  try {
    assert.equal(await juger('a', 'b-chantier', 'c'), null, 'identique au chantier')
    assert.equal(await juger('a', 'b-main', 'c'), null, 'identique au tronc')
    assert.match((await juger('a', 'b-chantier', 'b-main', 'c'))?.reason ?? '', GRANDIT_SOUS_LA_PORTE)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#1463 #3023 fusion en cours d’une branche PÉRIMÉE que le tronc a déjà fusionnée : elle n’est pas le tronc, la résurrection d’un solde du tronc est refusée', async () => {
  for (const forgee of [false, true]) {
    const { racine } = instanceDeDepot({ fichiers: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]', [PORTEUR_SOUS_LA_PORTE]: stockSousLaPorte('a', 'b', 'x'), 'p.txt': 'p\n' }, message: 'socle' })
    const git = gitDe(racine)
    const poser = (chemin, texte, message) => { writeFileSync(join(racine, chemin), texte); git('add', '-A'); git('commit', '-q', '--no-verify', '-m', message) }
    try {
      const socle = git('rev-parse', 'HEAD').trim()
      git('checkout', '-q', '-b', 'perimee', socle); poser('p.txt', 'p2\n', 'la branche travaille')
      const perimee = git('rev-parse', 'HEAD').trim()
      git('checkout', '-q', '-b', 'tronc', socle); poser(PORTEUR_SOUS_LA_PORTE, stockSousLaPorte('a', 'b'), 'le tronc solde x')
      const solde = git('rev-parse', 'HEAD').trim()
      git('merge', '-q', '--no-ff', '--no-verify', '-m', 'le tronc fusionne la branche', 'perimee')
      git('update-ref', 'refs/remotes/origin/main', 'HEAD')
      git('checkout', '-q', '-b', 'chantier', forgee ? 'tronc' : solde); poser('autre.txt', 'q\n', 'le chantier travaille')
      if (forgee) writeFileSync(join(racine, '.git', 'MERGE_HEAD'), `${perimee}\n`)
      else resultatDeGit(['merge', '--no-commit', '--no-ff', 'perimee'], { cwd: racine })
      writeFileSync(join(racine, PORTEUR_SOUS_LA_PORTE), stockSousLaPorte('a', 'b', 'x')); git('add', PORTEUR_SOUS_LA_PORTE)
      const verdict = await jugerLeCommit({ message: 'merge: refs #3023', dir: racine, today: TODAY })
      assert.match(verdict?.reason ?? '', GRANDIT_SOUS_LA_PORTE, forgee ? 'MERGE_HEAD ancêtre de HEAD' : 'branche sœur')
    } finally { rmSync(racine, { recursive: true, force: true }) }
  }
})

test('#2356 — fermeture en fusion propre lit le parent entrant, témoin sans écran', async () => {
  for (const ecran of [false, true]) {
    const { racine, git, evaluer } = depotEnFusion({
      socle: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]' },
      chantier: { 'notes/chantier.md': 'branche courante\n' },
      main: { [ecran ? 'src/ui/Entrant.tsx' : 'src/entrant.ts']: ecranDe(12) },
      messageAmont: 'refs #42',
    })
    try {
      assert.equal(diffDuCommit(racine).parents().length, 2)
      assert.deepEqual(apportDeLaResolution(patchsParChemin(diffDuCommit(racine).diff())), { lignesChangees: 0, ecran: false })
      mkdirSync(join(racine, '.claude/soldes'), { recursive: true })
      writeFileSync(join(racine, '.claude/soldes/42.md'), solde())
      git('add', '.claude/soldes/42.md')
      const decision = await evaluer('merge: corrige #42')
      if (ecran) assert.match(decision?.reason ?? '', /Recette visuelle/)
      else assert.equal(decision, null)
    } finally { rmSync(racine, { recursive: true, force: true }) }
  }
})

test('#2356 — fermeture au premier commit sans parent, aucun HEAD à lire', async () => {
  const { racine } = instanceDeDepot({
    fichiers: { 'scripts/hooks/registres-porteurs.json': '[]', '.claude/soldes/42.md': solde() },
    commit: false,
  })
  try {
    gitDe(racine)('add', 'scripts/hooks/registres-porteurs.json', '.claude/soldes/42.md')
    assert.deepEqual(diffDuCommit(racine).parents(), [])
    assert.equal(await jugerLeCommit({ message: 'corrige #42', dir: racine, today: TODAY }), null)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2328 DoD 1 — une fusion en cours dont la RÉSOLUTION insère >10 lignes dans un écran passe en `refs #N` sans JUGE, REFUTATION ni JUGE-VISION ; le même diff en commit ordinaire est refusé', async () => {
  const ecran = 'src/ui/Ecran.tsx'
  const { racine, git, evaluer } = depotEnFusion({
    socle: { [ecran]: ecranDe(3) },
    chantier: { [ecran]: ecranDe(3).replace('= 0', '= 100') },
    main: { [ecran]: ecranDe(3).replace('= 0', '= 200') },
  })
  try {
    const resolu = `${ecranDe(3).replace('= 0', '= 300')}${ecranDe(12, 'r')}`
    writeFileSync(join(racine, ecran), resolu); git('add', ecran)
    const commande = 'merge: refs #42 — intègre main'
    const lu = apportDeLaResolution(patchsParChemin(diffDuCommit(racine).diff()))
    assert.ok(lu.ecran && lu.lignesChangees >= 10, `témoin : la résolution est de la substance d'écran — ${JSON.stringify(lu)}`)
    assert.equal(await evaluer(commande), null, 'sauver une fusion n’est pas une livraison')

    const { racine: ordinaire } = instanceDeDepot({ fichiers: { [ecran]: ecranDe(3) }, message: 'socle' })
    try {
      writeFileSync(join(ordinaire, ecran), resolu); gitDe(ordinaire)('add', ecran)
      const refus = await jugerLeCommit({ message: 'feat: refs #42 — écran', dir: ordinaire, today: TODAY })
      assert.ok(refus, 'test opposé : hors fusion, le même diff exige ses trailers')
      assert.match(refus.reason, /JUGE: /)
      assert.match(refus.reason, /JUGE-VISION: /)
      assert.match(refus.reason, /sans réfutation/)
    } finally { rmSync(ordinaire, { recursive: true, force: true }) }
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2328 — sous une fusion en cours, un commit de SOLDE reste soumis à sa section Réfutation', async () => {
  const { racine, git, evaluer } = depotEnFusion({
    socle: { 'src/a.ts': ecranDe(2) },
    chantier: { 'src/b.ts': ecranDe(2) },
    main: { 'notes/m.md': 'm\n' },
  })
  try {
    mkdirSync(join(racine, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(racine, '.claude', 'soldes', '42.md'), solde().replace(/## Réfutation[\s\S]*$/, ''))
    git('add', '-A')
    const refus = await evaluer('merge: corrige #42 — intègre main')
    assert.match(refus?.reason ?? '', /Réfutation/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2328 A5 — une fusion PROPRE n’apporte rien : la porte du ticket se tait, même quand main apporte `src/` et `scripts/`', async () => {
  const { racine, evaluer } = depotEnFusion({
    socle: { 'notes/a.md': 'a\n' },
    chantier: { 'notes/c.md': 'c\n' },
    main: { 'src/ui/Main.tsx': ecranDe(20), 'scripts/m.mjs': ecranDe(20) },
  })
  try {
    const commande = 'merge: intègre main'
    const c = diffDuCommit(racine)
    assert.equal(c.enFusion(), true)
    assert.deepEqual(analyzeDiffDuCommit(c.numstat()).fichiers, [], 'l’apport d’une fusion propre est vide')
    assert.equal(await evaluer(commande), null)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2785 — une suppression d’écran compte dans l’apport de fusion', () => {
  const patch = 'diff --git a/src/ui/E.tsx b/src/ui/E.tsx\n--- a/src/ui/E.tsx\n+++ /dev/null\n@@ -1 +0,0 @@\n-export const E = 1\n'
  assert.deepEqual(apportDeLaResolution(patchsParChemin(patch)), { lignesChangees: 1, ecran: true })
})

test('#2328 A6 — un CLAUDE.md agrandi par main seul ne demande aucun CLIQUET ; la résolution qui le touche se mesure contre la fusion automatique', async () => {
  const contexte = (n) => `# contexte\n${'x'.repeat(n)}\n`
  const { racine, git, evaluer } = depotEnFusion({
    socle: { 'CLAUDE.md': contexte(50) },
    chantier: { 'notes/c.md': 'c\n' },
    main: { 'CLAUDE.md': contexte(400) },
  })
  try {
    assert.equal(await evaluer('merge: refs #42 — intègre main'), null, 'fusion propre : rien à mesurer')
    writeFileSync(join(racine, 'CLAUDE.md'), contexte(390)); git('add', 'CLAUDE.md')
    assert.equal(await evaluer('merge: refs #42 — intègre main'), null, 'la résolution rétrécit le contexte sous le plafond de main')
    writeFileSync(join(racine, 'CLAUDE.md'), contexte(600)); git('add', 'CLAUDE.md')
    assert.match((await evaluer('merge: refs #42 — intègre main'))?.reason ?? '', /CLIQUET/, 'témoin : la résolution qui dépasse le plafond de main est refusée')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2328 A2 — l’apport d’une fusion en cours se mesure depuis sa FUSION AUTOMATIQUE : ni HEAD, ni la base commune', () => {
  const ecran = 'src/ui/E.tsx'
  const { racine, git } = depotEnFusion({
    socle: { [ecran]: ecranDe(10) },
    chantier: { [ecran]: ecranDe(10).replace('= 0', '= 100') },
    main: { [ecran]: ecranDe(10).replace('= 9', '= 900') },
  })
  try {
    writeFileSync(join(racine, ecran), `${ecranDe(10).replace('= 0', '= 100').replace('= 9', '= 900')}export const resolu = 1\n`); git('add', ecran)
    const c = diffDuCommit(racine)
    assert.deepEqual(c.numstat(), [{ plus: 1, moins: 0, chemins: [ecran] }], 'la seule ligne de la résolution')
    assert.equal(c.apport().parents.length, 2)
    assert.deepEqual(c.apport().change.numstat(), c.numstat(), 'une lecture : l’apport exposé est celui que la garde mesure')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2328 A5 — sous fusion, la Recette visuelle suit les lignes d’écran ajoutées ou supprimées', async () => {
  const ecran = 'src/ui/Ecran.tsx'
  const { racine, git, evaluer } = depotEnFusion({
    socle: { [ecran]: ecranDe(6) },
    chantier: { [ecran]: ecranDe(6).replace('= 0', '= 100') },
    main: { [ecran]: ecranDe(6).replace('= 0', '= 200') },
  })
  try {
    mkdirSync(join(racine, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(racine, '.claude', 'soldes', '42.md'), solde())
    const commande = 'merge: corrige #42 — intègre main'
    const raisonPour = async (resolu) => {
      writeFileSync(join(racine, ecran), resolu); git('add', '-A')
      return (await evaluer(commande))?.reason ?? ''
    }
    assert.match(await raisonPour(ecranDe(6).replace('= 0', '= 100')), /Recette visuelle/, 'la suppression de lignes d’écran demande aussi la recette')
    assert.match(await raisonPour(ecranDe(6).replace('= 0', '= 300')), /Recette visuelle/, 'témoin : la résolution écrit une ligne d’écran')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2285 jugerLeCommit : refus structurel de fusion intégral', async () => {
  const { racine, evaluer } = depotEnFusion({ socle: { 'notes/a.md': 'a\n' }, chantier: { 'notes/c.md': 'c\n' }, main: { 'notes/m.md': 'm\n' } })
  const stderr = `${'diagnostic structurel\n'.repeat(45)}fatal: cause tardive du merge-tree\n`
  const stdout = 'stdout structurel distinct\n'
  const ancienneFeinte = process.env[ENV_GIT_FEINT]
  try {
    Object.assign(process.env, envGitFeint([{ si: ['merge-tree'], status: 37, stdout, stderr }]))
    const verdict = await evaluer('merge')
    assert.deepEqual(verdict, {
      reason: `⛔ lecture git indisponible : refus (status 37) — fusion automatique de fusion en cours illisible : ${stderr} — ${stdout}\n${stderr}\n${stdout} — la porte ne juge pas ce que git n'a pas lu. Geste : rejouer le commit depuis un arbre où git répond.`,
    })
  } finally {
    if (ancienneFeinte === undefined) delete process.env[ENV_GIT_FEINT]
    else process.env[ENV_GIT_FEINT] = ancienneFeinte
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#2285 solde fusion catch : diagnostic Git intégral', () => {
  const { racine } = depotEnFusion({ socle: { 'notes/a.md': 'a\n' }, chantier: { 'notes/c.md': 'c\n' }, main: { 'notes/m.md': 'm\n' } })
  try {
    const pannes = []
    const resultat = sousGitFeint([{ si: ['merge-tree'], status: 37, stdout: 'stdout distinct 2285', stderr: stderr2285 }], () => diffDuCommit(racine, { pannes }).fusion())
    assert.equal(resultat, null)
    assert.ok(pannes.some((p) => p.includes('status 37') && p.includes(stderr2285) && p.includes('stdout distinct 2285')), JSON.stringify(pannes))
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2328 D2 — une fusion en cours qu’aucune fusion automatique ne rejoue est un refus NOMMÉ, jamais le diff contre HEAD', async () => {
  const { racine, git, evaluer } = depotEnFusion({
    socle: { 'notes/a.md': 'a\n' },
    chantier: { 'notes/c.md': 'c\n' },
    main: { 'src/m.ts': ecranDe(20) },
  })
  try {
    const mergeHead = join(racine, '.git', 'MERGE_HEAD')
    writeFileSync(mergeHead, `${readFileSync(mergeHead, 'utf8')}${git('rev-parse', 'HEAD~1').trim()}\n`)
    const refus = await evaluer('merge: intègre main')
    assert.match(refus?.reason ?? '', /⛔ lecture git indisponible : mesure \(status \?\) — fusion en cours à 3 parents/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})
