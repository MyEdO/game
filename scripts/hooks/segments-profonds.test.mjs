// Tests du SOCLE de reconnaissance de commande partagé par les gardes PreToolUse (#1679 L1a T1) :
// `segmentsProfonds` (sous-shells + enrobeurs de tête), `cibleDeLaCommande` (répertoire cible réel),
// et le contrat de sortie du point d'entrée.
//
// Les formes couvertes ici viennent de sondes jouées contre les évaluateurs RÉELS avant écriture :
// onze formes que le tokenizer voyait déjà par accident, dix-sept qu'il laissait passer (flags avant
// `-c`, `/k`, abréviation `-com`, `-EncodedCommand`, `timeout -k`, `winpty`, `npx` et `npx -c`,
// `time`, `stdbuf`, `nice`, `sudo`, `setsid`), et cinq qui restent HORS PORTÉE — nommées.
//
// Cross-OS : `test:hooks` tourne aussi sur `ubuntu-latest` (.github/workflows/ci.yml). Tout attendu
// de chemin s'ancre donc sur la base FOURNIE à la fonction, jamais sur le cwd du process — un
// `resolve('C:/…')` est absolu sur win32 et RELATIF au cwd sur POSIX (classe payée en 13c9a4bd7).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix, win32 } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  segmentsProfonds,
  finAvantOperateur,
  pipelinesProfonds,
  pipelinesDeJetons,
  texteDuSegment,
  sansRedirections,
  affectationsDEnvironnement,
  scriptsNpm,
  citeArgument,
} from '../guards/lib/commandeShell.mjs'
import { versCheminNatif, ciblesDeRedirection, cibleDeLaCommande } from '../guards/lib/cibleDeCommande.mjs'
import { commandeDeLecture } from '../guards/lib/commandeDeLecture.mjs'
import { gitSubcommand } from '../guards/lib/commandeGit.mjs'
import { argumentChaine } from '../guards/lib/enrobeursDeCommande.mjs'
import { numerosFermes } from '../guards/lib/fermetures.mjs'
import { decisionCumulee } from '../guards/lib/contratGarde.mjs'
import { lancerHook } from '../guards/lib/lancerHook.mjs'
import { sousRacineNpm } from '../guards/lib/racineNpm.mjs'
import { evaluate as evaluateLabel } from './issue-label-guard.mjs'
import { evaluate as evaluateGates } from './codeur-gates-guard.mjs'
import { evaluate as evaluatePiege } from './commande-piege-guard.mjs'

// Lecteurs Windows et racines de profil ASSEMBLÉS à l'exécution : ce fichier ne porte aucun chemin
// absolu littéral, il reste donc soumis à `src/portable-paths-guard.test.ts` comme `scripts/**`.
const BS = String.fromCharCode(92)
const REPO = fileURLToPath(new URL('../..', import.meta.url))

/** `true` si un segment RÉELLEMENT exécuté de `command` est un `git commit` (`segmentsProfonds`, `gitSubcommand`). */
const executeUnCommit = (command) => segmentsProfonds(command).some((s) => gitSubcommand(s)?.sub === 'commit')
/** Les numéros que ferment (`numerosFermes`) les segments `git commit` réellement exécutés de `command`. */
const fermesDuCommit = (command) => segmentsProfonds(command).filter((s) => gitSubcommand(s)?.sub === 'commit').flatMap((s) => numerosFermes(s.join(' ')))
/** Le répertoire où s'exécute la commande (`cibleDeLaCommande`), `base` sans cible prouvée. */
const lieuDuCommit = (command, base, platform, opts) => cibleDeLaCommande(command, base, platform, opts).dir ?? base
const LECTEUR_C = 'C' + ':'
const LECTEUR_D = 'D' + ':'
const PROFIL_WIN = ['/c/Users', 'x'].join('/')
const PROFIL_NATIF = [LECTEUR_C + '/Users', 'x'].join('/')
const PROFIL_RUNNER = ['/home', 'runner/work/game/game'].join('/')

// ── Les DEUX évaluateurs réels doivent voir la même commande derrière le même enrobage ────────────
// Un garde qui verrait `sh -c "git commit …"` mais pas `sh -c "gh issue create …"` (ou l'inverse)
// signerait un socle dédoublé : les deux portes se mesurent sur les MÊMES formes.
/** Argument d'un `-EncodedCommand` PowerShell tel que l'hôte l'attend : base64 d'UTF-16LE. */
const encodePourPowerShell = (commande) => Buffer.from(commande, 'utf16le').toString('base64')

/** Une forme d'enrobage : `git` = le patron portant un `git commit`, `gh` = celui d'un
 *  `gh issue create` SANS label. `{ nom, git, gh }`. */
const FORMES_VUES = [
  // Onze formes déjà couvertes par le tokenizer de surface — non-régression.
  { nom: 'direct (témoin)', git: 'git commit -m "corrige #42"', gh: 'gh issue create --title x' },
  { nom: 'env VAR=1', git: 'env FOO=1 git commit -m "corrige #42"', gh: 'env FOO=1 gh issue create --title x' },
  { nom: 'affectation nue VAR=1', git: 'FOO=1 git commit -m "corrige #42"', gh: 'FOO=1 gh issue create --title x' },
  { nom: 'nohup', git: 'nohup git commit -m "corrige #42"', gh: 'nohup gh issue create --title x' },
  { nom: 'timeout <durée>', git: 'timeout 60 git commit -m "corrige #42"', gh: 'timeout 30 gh issue create --title x' },
  { nom: 'PowerShell & { … }', git: '& { git commit -m "corrige #42" }', gh: '& { gh issue create --title x }' },
  { nom: 'command', git: 'command git commit -m "corrige #42"', gh: 'command gh issue create --title x' },
  { nom: 'eval "…"', git: 'eval "git commit -m \'corrige #42\'"', gh: 'eval "gh issue create --title x"' },
  { nom: 'Invoke-Expression "…"', git: 'Invoke-Expression "git commit -m \'corrige #42\'"', gh: 'Invoke-Expression "gh issue create --title x"' },
  { nom: 'xargs -I{}', git: 'echo x | xargs -I{} git commit -m "corrige #42"', gh: 'echo x | xargs -I{} gh issue create --title {}' },
  { nom: 'sh -c "…"', git: 'sh -c "git commit -m \'corrige #42\'"', gh: 'sh -c "gh issue create --title x"' },
  { nom: 'cmd /c "…"', git: 'cmd /c "git commit -m \'corrige #42\'"', gh: 'cmd /c "gh issue create --title x"' },
  // Douze formes que la sonde v2 mesurait PASSANTES : flags de tête avant le porteur, graphies
  // alternatives du porteur, enrobeurs de tête non couverts.
  { nom: 'bash -euo pipefail -c', git: 'bash -euo pipefail -c "git commit -m \'corrige #42\'"', gh: 'bash -euo pipefail -c "gh issue create --title x"' },
  { nom: 'bash --login -c', git: 'bash --login -c "git commit -m \'corrige #42\'"', gh: 'bash --login -c "gh issue create --title x"' },
  { nom: 'sh -ex -c', git: 'sh -ex -c "git commit -m \'corrige #42\'"', gh: 'sh -ex -c "gh issue create --title x"' },
  { nom: 'powershell -NoProfile -Command', git: 'powershell -NoProfile -Command "git commit -m \'corrige #42\'"', gh: 'powershell -NoProfile -Command "gh issue create --title x"' },
  { nom: 'cmd /k', git: 'cmd /k "git commit -m \'corrige #42\'"', gh: 'cmd /k "gh issue create --title x"' },
  { nom: 'powershell -com (abréviation)', git: 'powershell -com "git commit -m \'corrige #42\'"', gh: 'powershell -com "gh issue create --title x"' },
  { nom: 'timeout -k 5 30', git: 'timeout -k 5 30 git commit -m "corrige #42"', gh: 'timeout -k 5 30 gh issue create --title x' },
  { nom: 'winpty', git: 'winpty git commit -m "corrige #42"', gh: 'winpty gh issue create --title x' },
  { nom: 'npx', git: 'npx git commit -m "corrige #42"', gh: 'npx gh issue create --title x' },
  { nom: 'time', git: 'time git commit -m "corrige #42"', gh: 'time gh issue create --title x' },
  { nom: 'stdbuf -oL', git: 'stdbuf -oL git commit -m "corrige #42"', gh: 'stdbuf -oL gh issue create --title x' },
  { nom: 'nice -n 10', git: 'nice -n 10 git commit -m "corrige #42"', gh: 'nice -n 10 gh issue create --title x' },
  // Trouvées par le juge de diff : `npx -c` AVALAIT sa chaîne (flag à valeur) au lieu de la
  // déployer ; `sudo`/`setsid` manquaient (la CI est Linux) ; `-EncodedCommand` porte la commande
  // en base64 d'UTF-16LE, le contrat de l'hôte PowerShell.
  { nom: 'npx -c "…"', git: 'npx -c "git commit -m \'corrige #42\'"', gh: 'npx -c "gh issue create --title x"' },
  { nom: 'npx --call "…"', git: 'npx --call "git commit -m \'corrige #42\'"', gh: 'npx --call "gh issue create --title x"' },
  { nom: 'sudo', git: 'sudo git commit -m "corrige #42"', gh: 'sudo gh issue create --title x' },
  { nom: 'sudo -u alice', git: 'sudo -u alice git commit -m "corrige #42"', gh: 'sudo -u alice gh issue create --title x' },
  { nom: 'setsid', git: 'setsid git commit -m "corrige #42"', gh: 'setsid gh issue create --title x' },
  {
    nom: 'powershell -EncodedCommand (base64 UTF-16LE)',
    git: `powershell -EncodedCommand ${encodePourPowerShell('git commit -m "corrige #42"')}`,
    gh: `powershell -EncodedCommand ${encodePourPowerShell('gh issue create --title x')}`,
  },
  // L'hôte PowerShell lit sa ligne selon SA grammaire (#2292) : préfixes ordonnés, caractère de paramètre,
  // positionnel de 5.1.
  { nom: 'pwsh -co (préfixe de l\'hôte)', git: 'pwsh -co "git commit -m \'corrige #42\'"', gh: 'pwsh -co "gh issue create --title x"' },
  {
    nom: 'pwsh -ec (alias de -EncodedCommand)',
    git: `pwsh -ec ${encodePourPowerShell('git commit -m "corrige #42"')}`,
    gh: `pwsh -ec ${encodePourPowerShell('gh issue create --title x')}`,
  },
  { nom: 'pwsh /c', git: 'pwsh /c "git commit -m \'corrige #42\'"', gh: 'pwsh /c "gh issue create --title x"' },
  { nom: 'pwsh \u2013c (tiret demi-cadratin)', git: 'pwsh \u2013c "git commit -m \'corrige #42\'"', gh: 'pwsh \u2013c "gh issue create --title x"' },
  { nom: 'pwsh -cwa', git: 'pwsh -cwa "git commit -m \'corrige #42\'"', gh: 'pwsh -cwa "gh issue create --title x"' },
  {
    nom: 'powershell positionnel (5.1)',
    git: 'powershell -NoProfile "git commit -m \'corrige #42\'"',
    gh: 'powershell -NoProfile "gh issue create --title x"',
  },
]

for (const { nom, git, gh } of FORMES_VUES) {
  test(`forme VUE — ${nom} : le git commit est reconnu ET la création sans label refusée`, () => {
    assert.equal(executeUnCommit(git), true, `git commit invisible derrière « ${nom} »`)
    assert.deepEqual(fermesDuCommit(git), ['42'])
    assert.ok(evaluateLabel(gh), `gh issue create sans label invisible derrière « ${nom} »`)
  })
}

// ── Troisième consommateur du socle : le verrou des gates du train (#1768) ────────────────────────
// `codeur-gates-guard` décide sur les MÊMES segments profonds. Deux formes suffisent à le dire : un
// enrobeur (la chaîne d'un `sh -c` est re-tokenisée) et la RÉSOLUTION npm (`npm run gates` n'est pas
// une clé du train, son corps `node scripts/gates/toutes.mjs` l'est).
test('consommateur — codeur-gates-guard voit la gate derrière un enrobeur ET derrière `npm run`', () => {
  const pourCodeur = (commande) => evaluateGates({ agentType: 'codeur', commande })
  assert.ok(pourCodeur('sh -c "npm run lint"'), 'gate invisible derrière `sh -c`')
  assert.ok(pourCodeur('npm run gates'), 'le corps du script npm n’a pas été résolu')
  for (const lanceur of ['node --run gates', 'pnpm run gates', 'yarn gates', 'bun run gates', 'corepack pnpm gates']) assert.ok(pourCodeur(lanceur), `le corps du script n’a pas été résolu derrière « ${lanceur} »`)
  assert.equal(pourCodeur('node --test scripts/hooks/segments-profonds.test.mjs'), null)
})

// ── Hors portée : ce que le socle ne prétend PAS voir ─────────────────────────────────────────────
// L'exécutable réel n'est pas dans la commande (fichier, variable d'environnement, substitution) :
// aucune analyse STRUCTURELLE ne peut le rendre, et un grep de sous-chaîne serait le retour du
// faux positif #591. Ces formes PASSENT, et c'est le contrat.
const FORMES_HORS_PORTEE = [
  ['node script.mjs (la commande vit dans un fichier)', 'node scripts/tmp-open.mjs'],
  ['npm run x INCONNU du package.json (aucun corps à lire)', 'npm run open-ticket'],
  ['$VAR en exécutable (vient de l\'environnement)', '$GH issue create --title x'],
  ['pwsh -File (script)', 'pwsh -File ./ouvre.ps1'],
  ['bash -c "$(cat …)" (substitution)', 'bash -c "$(cat script.sh)"'],
]

for (const [nom, cmd] of FORMES_HORS_PORTEE) {
  test(`forme HORS PORTÉE — ${nom} : passe, dit`, () => {
    assert.equal(executeUnCommit(cmd), false)
    assert.equal(evaluateLabel(cmd), null)
  })
}

// ── `npm run <x>` : le corps du script est LU dans package.json (abstention D6/b1 levée) ─────────
const SCRIPTS_FIXTURE = {
  'open-ticket': 'gh issue create --title "reste" --body-file corps.md',
  typecheck: 'node scripts/lancer-local.mjs typescript -- tsc --noEmit',
  test: 'node scripts/test/run.mjs',
}

test('npm run <x> : le script résolu est re-tokenisé, sa création sans label est VUE', () => {
  const options = { scripts: SCRIPTS_FIXTURE }
  assert.deepEqual(
    segmentsProfonds('npm run open-ticket', 0, options)[0].slice(0, 3),
    ['gh', 'issue', 'create'],
  )
  assert.ok(evaluateLabel('npm run open-ticket', options), 'création sans label invisible derrière npm run')
  assert.equal(evaluateLabel('npm run open-ticket'), null, 'script ABSENT du package.json réel : silence')
})

test('npm run <x> : les trois graphies, les arguments de la ligne, et un script inconnu', () => {
  const options = { scripts: SCRIPTS_FIXTURE }
  for (const cmd of ['npm run open-ticket', 'npm run-script open-ticket', 'npm run --silent open-ticket']) {
    assert.ok(evaluateLabel(cmd, options), cmd)
  }
  assert.deepEqual(
    segmentsProfonds('npm test -- --reporter=dot', 0, options)[0],
    ['node', 'scripts/test/run.mjs', '--reporter=dot'],
  )
  assert.deepEqual(segmentsProfonds('npm run inconnu', 0, options), [['npm', 'run', 'inconnu']])
})

test('chaque lanceur de `package.json#scripts` déplie son script comme npm — `node --run`, pnpm, yarn, bun, sous `corepack` ; un nom qui n’est pas un script reste la commande du lanceur (#2721)', () => {
  const options = { scripts: SCRIPTS_FIXTURE }
  for (const cmd of ['node --run open-ticket', 'node --no-warnings --run open-ticket', 'pnpm run open-ticket', 'pnpm open-ticket', 'yarn open-ticket', 'yarn run open-ticket', 'bun run open-ticket', 'bun open-ticket', 'corepack npm run open-ticket', 'corepack pnpm open-ticket', 'corepack yarn open-ticket']) {
    assert.ok(evaluateLabel(cmd, options), cmd)
  }
  assert.deepEqual(segmentsProfonds('pnpm test -- --reporter=dot', 0, options)[0], ['node', 'scripts/test/run.mjs', '--reporter=dot'])
  for (const cmd of ['yarn install', 'bun x open-ticket', 'node open-ticket', 'npm open-ticket']) assert.equal(evaluateLabel(cmd, options), null, cmd)
})

test('npm run <x> : chaque argument recollé GARDE ses citations — le tokeniseur UNIQUE relit le segment déplié au MÊME argv, depuis des citations doubles comme simples ; une redirection reste un opérateur', () => {
  const options = { scripts: { suivi: 'node scripts/ops/suivi.mjs' } }
  const argv = ['665', '--ajouter-etape', '2400', 'tour 10 publié', '--signaler', 'a "b" \\c `d` $(e) $f', '']
  const deplie = (cmd) => pipelinesDeJetons(cmd, 0, options).flat().find((s) => s.jetons[0]?.text === 'node')
  for (const cmd of [
    'npm run suivi -- 665 --ajouter-etape 2400 "tour 10 publié" --signaler \'a "b" \\c `d` $(e) $f\' ""',
    "npm run suivi -- 665 --ajouter-etape 2400 'tour 10 publié' --signaler 'a \"b\" \\c `d` $(e) $f' ''",
  ]) assert.deepEqual(deplie(cmd).jetons.map((j) => j.text), ['node', 'scripts/ops/suivi.mjs', ...argv], cmd)
  assert.equal(citeArgument('tour 10 publié'), '"tour 10 publié"')
  assert.equal(citeArgument('--lot'), '--lot', 'un mot nu reste nu')
  const redirige = deplie('npm run suivi -- 665 "a b" > sortie.txt')
  assert.deepEqual(redirige.jetons.map((j) => j.text), ['node', 'scripts/ops/suivi.mjs', '665', 'a b', '>', 'sortie.txt'])
  assert.equal(finAvantOperateur(redirige.jetons.map((j) => j.text)), 4, 'la redirection reste un opérateur du segment déplié')
})

test('commandeDeLecture : les lecteurs PowerShell (`Get-Content`/`gc`, `Select-String`/`sls`, `Test-Path`, `Get-Item`/`gi`) LISENT comme `cat` ; un écrivain PowerShell n’est pas une lecture', () => {
  for (const cmd of ['Get-Content .git/suivi/665.json', 'gc a.txt', 'Select-String juge a.txt', 'sls x a.txt', 'Test-Path a.txt', 'Get-Item a.txt', 'gi a.txt', 'cat a.txt']) {
    assert.equal(commandeDeLecture(cmd), true, cmd)
  }
  for (const cmd of ['Set-Content -Path a.txt -Value x', 'Get-Content a.txt > b.txt', 'Out-File a.txt']) assert.equal(commandeDeLecture(cmd), false, cmd)
})

test('ciblesDeRedirection : le complément de `sansRedirections` — les fichiers ouverts en ÉCRITURE, collés ou séparés ; ni duplication, ni entrée, ni argument CITÉ', () => {
  const cibles = (cmd) => ciblesDeRedirection(pipelinesDeJetons(cmd).flat()[0].jetons)
  assert.deepEqual(cibles('echo x > a.txt 2>err.txt >>b.txt 2>&1'), ['a.txt', 'err.txt', 'b.txt'])
  assert.deepEqual(cibles('node s.mjs < entree.txt ">x" --rendu'), [])
})

test('npm run <x> : la résolution suit le dépôt ANCRÉ, pas celui du hook', () => {
  const base = mkdtempSync(join(tmpdir(), 'npm-ancre-'))
  try {
    writeFileSync(join(base, 'package.json'), JSON.stringify({ scripts: { ferme: 'gh issue close 1679' } }), 'utf8')
    assert.deepEqual(scriptsNpm(base), { ferme: 'gh issue close 1679' })
    // Sans ancrage : le dépôt du hook, qui ne porte aucun script `ferme`.
    assert.deepEqual(segmentsProfonds('npm run ferme'), [['npm', 'run', 'ferme']])
    assert.deepEqual(
      sousRacineNpm(base, () => segmentsProfonds('npm run ferme')),
      [['gh', 'issue', 'close', '1679'], ['npm', 'run', 'ferme']],
    )
    assert.deepEqual(segmentsProfonds('npm run ferme'), [['npm', 'run', 'ferme']], 'la portée a fui hors de son appel')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('pipelinesDeJetons déplie les scripts du manifeste de chaque portée, y compris en récursion', (t) => {
  const base = mkdtempSync(join(tmpdir(), 'manifeste-npm-portee-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  const sous = join(base, 'sous')
  mkdirSync(sous)
  for (const [dir, mot] of [[base, 'racine'], [sous, 'imbrique']]) {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { verifier: 'npm run interne', interne: `echo ${mot}` } }))
  }

  const executer = () => pipelinesDeJetons('npm run verifier').flat().map(texteDuSegment)
  const attendu = (mot) => [`echo ${mot}`, 'npm run interne', 'npm run verifier']
  assert.deepEqual(executer(), ['npm run verifier'])
  sousRacineNpm(base, () => {
    assert.deepEqual(executer(), attendu('racine'))
    assert.deepEqual(sousRacineNpm(sous, executer), attendu('imbrique'))
    assert.deepEqual(executer(), attendu('racine'))
  })
  assert.deepEqual(executer(), ['npm run verifier'])
})

test('pipelinesDeJetons mémorise le manifeste absent dès une analyse sans scripts fournis', (t) => {
  const base = mkdtempSync(join(tmpdir(), 'manifeste-npm-absent-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  sousRacineNpm(base, () => {
    pipelinesDeJetons('echo sans-script')
    writeFileSync(join(base, 'package.json'), JSON.stringify({ scripts: { verifier: 'echo disque' } }))
    assert.deepEqual(pipelinesDeJetons('npm run verifier').flat().map(texteDuSegment), ['npm run verifier'])
  })
})

test('pipelinesDeJetons préserve une table explicite, y compris null, et lit le manifeste pour undefined', (t) => {
  const base = mkdtempSync(join(tmpdir(), 'manifeste-npm-fourni-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  for (const [nom, scripts, attendu] of [
    ['table', { verifier: 'npm run interne', interne: 'echo fourni' }, ['echo fourni', 'npm run interne', 'npm run verifier']],
    ['null', null, ['npm run verifier']],
  ]) {
    const dir = join(base, nom)
    mkdirSync(dir)
    sousRacineNpm(dir, () => {
      const executer = (options) => pipelinesDeJetons('npm run verifier', 0, options).flat().map(texteDuSegment)
      assert.deepEqual(executer({ scripts }), attendu)
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { verifier: 'echo disque' } }))
      assert.deepEqual(executer({ scripts: undefined }), ['echo disque', 'npm run verifier'])
    })
  }
})

test('$\'…\' (ANSI-C quoting) est un span QUOTÉ : l\'exécutable de tête reste lisible', () => {
  assert.deepEqual(segmentsProfonds("bash -c $'gh issue create --title x'")[0].slice(0, 3), ['gh', 'issue', 'create'])
  assert.ok(evaluateLabel("bash -c $'gh issue create --title x'"))
  assert.equal(executeUnCommit("bash -c $'git commit -m x'"), true)
})

test('imbrication à DEUX niveaux : sh -c "bash -lc \'…\'"', () => {
  assert.equal(executeUnCommit('sh -c "bash -lc \'git commit -m x\'"'), true)
  assert.ok(evaluateLabel('sh -c "bash -lc \'gh issue create --title x\'"'))
})

test('borne DITE de la récursion : au-delà de PROFONDEUR_MAX_ENROBEURS l\'analyse s\'arrête', () => {
  // La borne se mesure sur le paramètre de profondeur, pas sur une chaîne imbriquée à la main :
  // au-delà de deux niveaux, les quotes d'un vrai shell s'épuisent et la chaîne n'imbrique plus
  // rien — un tel cas passerait pour la RAISON D'À CÔTÉ.
  const cmd = 'sh -c "git commit -m x"'
  assert.equal(executeUnCommit(cmd), true)
  assert.ok(segmentsProfonds(cmd, 4).length > 0, 'la borne mord trop tôt')
  assert.deepEqual(segmentsProfonds(cmd, 5), [], 'au-delà de la borne, aucun segment n\'est rendu : la commande PASSE')
})

// 4e juge, BUDGET-CONSOMMATEURS-1 : aucune borne de segments, les gardes consommatrices voient TOUS les
// segments (#1801).
test('les gardes consommatrices voient tous les segments, au-delà de 2000', () => {
  const cmd = `${'true ; '.repeat(2100)}gh issue create --title t --body b`
  assert.deepEqual(segmentsProfonds(cmd).at(-1), ['gh', 'issue', 'create', '--title', 't', '--body', 'b'])
  assert.ok(evaluateLabel(cmd), 'la création sans label au 2101e segment est refusée')
})

test('#591 : un `git commit` CITÉ dans le corps d\'un gh issue create reste une citation', () => {
  const cmd = 'gh issue create --label sev:mineur --title "x" --body "reproduire avec git commit -m corrige #42"'
  assert.equal(executeUnCommit(cmd), false)
  assert.deepEqual(fermesDuCommit(cmd), [])
  assert.equal(evaluateLabel(cmd), null)
})

test('un label présent DANS le sous-shell suffit (le refus porte sur le manque, pas sur l\'enrobage)', () => {
  assert.equal(evaluateLabel('sh -c "gh issue create --title x --label sev:mineur"'), null)
})

test('`command -v git` ne lance rien : aucun flag n\'est épluché derrière `command`', () => {
  assert.equal(executeUnCommit('command -v git commit'), false)
})

test('le segment ENROBANT est rendu après le segment qu\'il porte (`cmd /c mklink …`)', () => {
  const segments = segmentsProfonds('cmd /c mklink /J node_modules cible')
  assert.ok(segments.some((s) => s[0] === 'cmd'), 'le segment cmd a disparu : la règle des liens devient aveugle')
  assert.deepEqual(segments[0], ['mklink', '/J', 'node_modules', 'cible'], '`cmd /c` porte le RESTE de la ligne')
})

// ── cibleDeLaCommande : le répertoire où le commit s'exécute VRAIMENT ──────────────────────────────
// Ces attendus mesurent la RÉSOLUTION de chemin (graphies, pliage des `cd`, priorité du `-C`) sur des
// chemins FABRIQUÉS : la sonde d'existence du disque y est donc injectée à vrai. Qu'un chemin
// INEXISTANT ne serve pas de cwd est un AUTRE contrat, mesuré plus bas (#1729).
const TOUT_EXISTE = { existe: () => true }

test('cibleDeLaCommande : un chemin POSIX de disque (`/c/…`) devient natif sur win32, inchangé ailleurs', () => {
  const cmd = 'cd ' + PROFIL_WIN + '/dépôt && git commit -m "corrige #42"'
  const baseWin = win32.join(LECTEUR_C, '/base')
  assert.equal(lieuDuCommit(cmd, baseWin, 'win32', TOUT_EXISTE), win32.resolve(baseWin, PROFIL_NATIF + '/dépôt'))
  assert.equal(lieuDuCommit(cmd, '/base', 'linux', TOUT_EXISTE), PROFIL_WIN + '/dépôt')
  assert.notEqual(lieuDuCommit(cmd, '/base', 'linux', TOUT_EXISTE), lieuDuCommit(cmd, baseWin, 'win32', TOUT_EXISTE))
})

test('cibleDeLaCommande : l\'attendu s\'ancre sur la base FOURNIE, jamais sur le cwd du process', () => {
  // `cibleDeLaCommande` résout contre la base qu'on lui passe. Un attendu écrit `resolve(NATIF)`
  // s'ancre, lui, sur le cwd du PROCESS : les deux ne coïncident que là où `C:/…` est ABSOLU,
  // c'est-à-dire sur win32. Rejoué ici sur les DEUX moteurs de `node:path`, la divergence mord sans
  // dépendre de l'hôte : sur POSIX (la CI) l'ancrage fautif décalait l'attendu sous le cwd du runner.
  const NATIF = PROFIL_NATIF + '/dépôt'
  const cwdWin = LECTEUR_C + BS + 'ailleurs'
  const baseWin = win32.resolve(cwdWin, '/base')
  assert.equal(win32.resolve(baseWin, NATIF), win32.resolve(cwdWin, NATIF), 'sur win32 les deux ancrages coïncident : la faute y est INVISIBLE')

  const cwdPosix = PROFIL_RUNNER
  const basePosix = posix.resolve(cwdPosix, '/base')
  assert.equal(posix.resolve(basePosix, NATIF), '/base/' + NATIF)
  assert.notEqual(posix.resolve(basePosix, NATIF), posix.resolve(cwdPosix, NATIF), 'sur POSIX un attendu ancré sur le cwd du process diverge — vert local, ROUGE en CI')
})

test('versCheminNatif : ne convertit QUE la graphie `/<lettre>/…`', () => {
  assert.equal(versCheminNatif('/usr/local/bin', 'win32'), '/usr/local/bin')
  assert.equal(versCheminNatif('/c/Users', 'linux'), '/c/Users')
  assert.equal(versCheminNatif('/d/wt', 'win32'), LECTEUR_D + '/wt')
})

test('cibleDeLaCommande : un `cd` ou un `git -C` DANS un sous-shell désigne le même répertoire réel', () => {
  const base = '/base'
  assert.equal(lieuDuCommit('sh -c "cd wt && git commit -m x"', base, 'linux', TOUT_EXISTE), posix.resolve(base, 'wt'))
  assert.equal(lieuDuCommit('sh -c "git -C wt commit -m x"', base, 'linux', TOUT_EXISTE), posix.resolve(base, 'wt'))
})

test('cibleDeLaCommande : `git -C` se résout là où tourne son segment, après les `cd` ; ses `-C` se composent comme git', () => {
  const base = '/base'
  const lieu = (command) => lieuDuCommit(command, base, 'linux', TOUT_EXISTE)
  assert.equal(lieu('cd a && git -C b commit -m x'), posix.resolve(base, 'a', 'b'))
  assert.equal(lieu('git -C b commit -m x && cd a'), posix.resolve(base, 'b'))
  assert.equal(lieu('git -C a -C b commit -m x'), posix.resolve(base, 'a', 'b'))
  assert.equal(lieu('cd a && git -C b -C /abs commit -m x'), '/abs')
  assert.equal(lieu('cd a && git -C "" commit -m x'), posix.resolve(base, 'a'))
  assert.equal(lieu('git -Cb commit -m x'), base, '`-Cb` : git le refuse, ce n’est pas un lieu')
  assert.equal(lieu('git.exe -C b commit -m x'), posix.resolve(base, 'b'), 'tête lue par `estGit`')
  assert.equal(lieu('git commit -m x'), base)
})

// ── Driver : le JSON rendu au hook ────────────────────────────────────────────────────────────────
/** Sortie BRUTE d'un point d'entrée réel pour un payload de hook. */
function sortieDriver(script, command, cwd = REPO) {
  const run = lancerHook(script, {
    session_id: 'test', hook_event_name: 'PreToolUse', cwd,
    tool_name: 'mcp__lean-ctx__ctx_shell', tool_input: { command, cwd },
  })
  assert.equal(run.code, 0, `le hook a quitté en ${run.code} : ${run.err}`)
  return run.out
}

test('DRIVER : un refus rend le JSON exact attendu par le hook (deny + raison)', () => {
  const out = sortieDriver('repartiteur.mjs', 'sh -c "gh issue create --title x"')
  const { hookSpecificOutput } = JSON.parse(out)
  assert.equal(hookSpecificOutput.hookEventName, 'PreToolUse')
  assert.equal(hookSpecificOutput.permissionDecision, 'deny')
  assert.match(hookSpecificOutput.permissionDecisionReason, /label/i)
  assert.deepEqual(Object.keys(hookSpecificOutput).sort(), ['hookEventName', 'permissionDecision', 'permissionDecisionReason'])
})

test('DRIVER : une décision NULLE ne produit AUCUNE sortie (silence, jamais un JSON vide)', () => {
  assert.equal(sortieDriver('repartiteur.mjs', 'gh issue list --state open').trim(), '')
  assert.equal(sortieDriver('repartiteur.mjs', 'ls -la').trim(), '')
})

// ── Cumul de refus ──────────────────────────────────────────────────────────────────────────
test('decisionCumulee : tout refus est un `deny` qui porte les raisons jointes ; aucun refus = null', () => {
  const d = decisionCumulee([{ reason: 'a' }, null, { reason: 'b' }])
  assert.equal(d.decision, 'deny')
  assert.equal(d.reason, 'a || b')
  assert.equal(decisionCumulee([null, undefined]), null)
  assert.equal(decisionCumulee([]), null)
})

// ── PIPELINES : ce qu'un `|` chaîne réellement (#1679 L1a T3) ─────────────────────────────────────
// `segmentsProfonds` aplatit ; une garde qui décide sur la SORTIE d'une commande (runner tronqué par
// un filtre) a besoin du groupement, sans quoi deux commandes sans rapport enchaînées par `;`
// passent pour un tube — 3 faux positifs mesurés.
test('pipelinesProfonds : un pipeline par enchaînement, les segments d’un `|` restant groupés', () => {
  assert.deepEqual(
    pipelinesProfonds('npx eslint . ; git log | head -5'),
    [[['eslint', '.']], [['git', 'log'], ['head', '-5']]],
  )
  assert.deepEqual(
    pipelinesProfonds('npx vitest run | cat | tail -5'),
    [[['vitest', 'run'], ['cat'], ['tail', '-5']]],
  )
  assert.deepEqual(
    pipelinesProfonds('tsc --noEmit && tail -f log.txt'),
    [[['tsc', '--noEmit']], [['tail', '-f', 'log.txt']]],
  )
})

test('pipelinesProfonds : un pipeline IMBRIQUÉ est rendu à part, avant son enrobeur', () => {
  assert.deepEqual(
    pipelinesProfonds('sh -c "npx vitest run | tail -5" && git status'),
    [
      [['vitest', 'run'], ['tail', '-5']],
      [['sh', '-c', 'npx vitest run | tail -5']],
      [['git', 'status']],
    ],
  )
})

// #2173 : la commande en tête d'un bloc PowerShell s'exécute ; son corps est rendu à part, avant le
// pipeline qui l'ouvre, comme celui d'un porteur de chaîne.
test('pipelinesProfonds : le corps d’un bloc PowerShell est rendu à part, avant le pipeline qui l’ouvre', () => {
  assert.deepEqual(pipelinesProfonds('1..3 | % { Stop-Process -Name node }'), [
    [['Stop-Process', '-Name', 'node']],
    [['1..3'], ['%', '{', 'Stop-Process', '-Name', 'node', '}']],
  ])
  assert.deepEqual(pipelinesProfonds('try { a x } catch { b } finally { c }').slice(0, 3), [[['a', 'x']], [['b']], [['c']]])
  assert.deepEqual(pipelinesProfonds('for ($i=0; $i -lt 1; $i++) { pkill node }'), [
    [['pkill', 'node']],
    [['for', '($i=0', ';', '$i', '-lt', '1', ';', '$i++)', '{', 'pkill', 'node', '}']],
  ], 'l’en-tête que les `;` coupent se suit jusqu’à sa parenthèse fermante : la boucle est UNE commande')
  assert.deepEqual(pipelinesProfonds('foreach ($p in Get-Process bash) { kill $p.Id }')[0], [['kill', '$p.Id']],
    'l’en-tête du `foreach` n’est pas un corps')
  for (const [cmd, corps] of [
    ['gps node | %{kill $_.Id}', [['kill', '$_.Id']]],
    ['if($true){pkill node}', [['pkill', 'node']]],
    ['ForEach-Object -Begin { a } -Process { b }', [['a']]],
    ['% { cmd /c taskkill /PID $_.Id /F }', [['taskkill', '/PID', '$_.Id', '/F']]],
    ["% { Write-Output '$_.Kill()' }", [['Write-Output', '$_.Kill()']]],
  ]) assert.deepEqual(pipelinesProfonds(cmd)[0], corps, cmd)
  assert.deepEqual(pipelinesProfonds('pgrep node | xargs -I{} kill {}'), [[['pgrep', 'node'], ['kill', '{}']]],
    'hors d’une tête de bloc, une accolade reste dans son jeton')
  assert.deepEqual(pipelinesProfonds('Write-Output "% { pkill node }"'), [[['Write-Output', '% { pkill node }']]],
    'un bloc CITÉ n’est pas un bloc')
})

// #2173 (juge de diff) : un bloc est UNE commande — son corps se lit d'un tenant, à travers `;` et `|`,
// jusqu'à son `}` ; un énoncé quoté y est une chaîne ; d'autres mots ouvrent un bloc après un `}`.
test('pipelinesProfonds : le corps d’un bloc se prolonge à travers `;` et `|` ; un énoncé quoté n’y est pas une commande', () => {
  assert.deepEqual(pipelinesProfonds('1 | % { npx vitest run | tail -5 }')[0], [['vitest', 'run'], ['tail', '-5']])
  assert.deepEqual(pipelinesProfonds('gps node | % { $_.Id; }; Get-Content p | % { kill $_ }'), [
    [['$_.Id']], [['gps', 'node'], ['%', '{', '$_.Id', ';', '}']],
    [['kill', '$_']], [['Get-Content', 'p'], ['%', '{', 'kill', '$_', '}']],
  ])
  for (const cmd of ["1 | % { 'npx vitest run' }", '1 | % { "PATH=$_" }', 'Get-ChildItem | % { "gh issue create $_" }']) {
    assert.equal(pipelinesProfonds(cmd).length, 1, cmd)
  }
  for (const cmd of [
    'if ($false) { 1 } else { pkill node }', 'if ($false) { 1 } elseif ($true) { pkill node }', 'try { 1 } catch [System.Exception] { pkill node }',
    'switch (1) { 1 { pkill node } }', 'trap { pkill node }', '1 | ? { pkill node }', '1 | Where-Object { pkill node }',
  ]) assert.ok(pipelinesProfonds(cmd).some((p) => p.some((s) => s[0] === 'pkill')), cmd)
})

test('pipelinesDeJetons : un segment vidé par l’épluchage pose ses affectations, valeur décitée ; sa substitution se déplie', () => {
  const [[pgrep], [vide], [kill]] = pipelinesDeJetons('p="$(pgrep node)"; kill $p')
  assert.deepEqual(pgrep.jetons.map((j) => j.text), ['pgrep', 'node'])
  assert.deepEqual(vide.jetons, [])
  assert.deepEqual(vide.valeurs.map(({ nom, valeur }) => ({ nom, valeur })), [{ nom: 'p', valeur: '$(pgrep node)' }])
  assert.deepEqual(vide.deplies.get(vide.valeurs[0].jeton), [ [pgrep] ])
  assert.deepEqual(kill.jetons.map((j) => j.text), ['kill', '$p'])
  assert.deepEqual(kill.valeurs, [], 'un segment qui exécute ne pose pas ses affectations de tête')
  assert.deepEqual(pipelinesProfonds('p=$(pgrep node); kill $p'), [[['pgrep', 'node']], [['kill', '$p']]], '`node)` n’est pas une commande')
  assert.deepEqual(affectationsDEnvironnement('"PATH=x"; echo a'), [], 'un jeton quoté n’est pas une affectation')
  assert.deepEqual(affectationsDEnvironnement('PATH=x; echo a'), ['PATH'])
})

test('pipelinesDeJetons : `export`, `local`, `declare`, `typeset` et `readonly` posent leurs arguments `NOM=val`', () => {
  for (const tete of ['export', 'local', 'declare', 'typeset', 'readonly']) {
    const declaration = pipelinesDeJetons(`${tete} p=$(pgrep node) -x q`).flat().find((s) => s.jetons[0]?.text === tete)
    assert.deepEqual(declaration.valeurs.map(({ nom, valeur }) => ({ nom, valeur })), [{ nom: 'p', valeur: '$(pgrep node)' }], tete)
  }
  assert.deepEqual(pipelinesDeJetons('export -n p=1').flat()[0].valeurs, [], '`export -n` ne pose rien')
})

test('pipelinesProfonds : `$(…)`, `` `…` `` et `@(…)` se déplient en commandes exécutées, nus ou sous quote double', () => {
  for (const [cmd, attendu] of [
    ['x=$(npx vitest run)', [[['vitest', 'run']]]],
    ['echo $(pkill node)', [[['pkill', 'node']], [['echo', '$(pkill node)']]]],
    ['y=`pkill node`', [[['pkill', 'node']]]],
    ['$x = $(Stop-Process -Name node)', [[['Stop-Process', '-Name', 'node']], [['$x', '=', '$(Stop-Process -Name node)']]]],
    ['echo "a $(pkill node) b"', [[['pkill', 'node']], [['echo', 'a $(pkill node) b']]]],
    ['x=$(echo a; pkill node | head)', [[['echo', 'a']], [['pkill', 'node'], ['head']]]],
    ['$a = @(git worktree list)', [[['git', 'worktree', 'list']], [['$a', '=', '@(git worktree list)']]]],
    ["echo '$(pkill node)'", [[['echo', '$(pkill node)']]]],
  ]) assert.deepEqual(pipelinesProfonds(cmd), attendu, cmd)
  assert.deepEqual(pipelinesProfonds("$a = @('npx vitest run', 'b')"), [[['$a', '=', "@('npx vitest run', 'b')"]]],
    'dans `@(…)`, un énoncé quoté est une chaîne')
  assert.deepEqual(pipelinesProfonds("x=$('pkill' node)"), [[['pkill', 'node']]], 'dans `$(…)`, un exécutable cité reste une commande')
})

test('pipelinesProfonds : sous quote double, `` \\` `` et `\\$` sont littéraux, rien ne s’y substitue', () => {
  assert.deepEqual(pipelinesProfonds('gh issue comment 1 --body "voir \\`npm run gates\\` et \\$(pkill node)"'),
    [[['gh', 'issue', 'comment', '1', '--body', 'voir `npm run gates` et $(pkill node)']]])
  assert.deepEqual(pipelinesProfonds('git -C "C:\\Program Files\\x" status'), [[['git', '-C', 'C:\\Program Files\\x', 'status']]])
})

test('pipelinesProfonds : une here-string ne se ferme qu’à la marque qui ouvre sa ligne (about_Quoting_Rules)', () => {
  assert.deepEqual(pipelinesProfonds("$j = @'\nx 'a'@ | % { Stop-Process -Name node }\n'@\necho fin"), [
    [['$j', '=', "\nx 'a'@ | % { Stop-Process -Name node }\n"]],
    [['echo', 'fin']],
  ])
  assert.deepEqual(pipelinesProfonds("$t=@'\na `npx vitest run` b\n'@\nSet-Content x $t"), [
    [['$t=\na `npx vitest run` b\n']],
    [['Set-Content', 'x', '$t']],
  ], 'collée au mot qui la précède, elle reste une donnée')
})

test('pipelinesProfonds : une substitution dans un bloc se déplie dans son corps, accolades détachées autour d’elle', () => {
  assert.deepEqual(pipelinesProfonds('%{kill $(pgrep node)}'), [[['pgrep', 'node']], [['kill', '$(pgrep node)']], [['%{kill', '$(pgrep node)}']]])
})

test('segmentsProfonds EST l’aplati de pipelinesProfonds (une seule traversée)', () => {
  for (const cmd of [
    'npx eslint . ; git log | head -5',
    'sh -c "npx vitest run | tail -5" && git status',
    'nohup env FOO=1 git commit -m x | tee f.txt',
    '',
  ]) {
    assert.deepEqual(segmentsProfonds(cmd), pipelinesProfonds(cmd).flat(), cmd)
  }
})

test('finAvantOperateur : les arguments d\'un segment s\'arrêtent à sa première redirection (#2233)', () => {
  assert.equal(finAvantOperateur(['node', 's.mjs', '2189', '2>&1']), 3)
  assert.equal(finAvantOperateur(['node', 's.mjs', '2189', '>', 'f.txt']), 3)
  assert.equal(finAvantOperateur(['node', 's.mjs', '2189', '2>/dev/null']), 3)
  assert.equal(finAvantOperateur(['node', 's.mjs', '&>', 'f.txt']), 2)
  assert.equal(finAvantOperateur(['node', 's.mjs', '2189']), 3)
  assert.equal(finAvantOperateur(['>', 'git', 'commit', '>', 'f'], 1), 3, 'à partir de `depart`')
})

// #2173 (juge de diff, 3e passe) : substitutions de processus, here-string double, shell de chaque segment.
test('pipelinesProfonds : `<(…)` et `>(…)` se déplient en commandes exécutées', () => {
  assert.deepEqual(pipelinesProfonds('cat <(pkill node)'), [[['pkill', 'node']], [['cat', '<(pkill node)']]])
  assert.deepEqual(pipelinesProfonds('tee >(gzip) < x'), [[['gzip']], [['tee', '>(gzip)', '<', 'x']]])
  assert.deepEqual(pipelinesProfonds('echo x > f'), [[['echo', 'x', '>', 'f']]], 'une redirection reste une redirection')
})

test('pipelinesProfonds : une here-string double déplie ses `$(…)` ; une here-string simple et une quote simple ne déplient rien', () => {
  assert.deepEqual(pipelinesProfonds('$t = @"\nfoo $(git status)\n"@'), [[['git', 'status']], [['$t', '=', '\nfoo $(git status)\n']]])
  assert.deepEqual(pipelinesProfonds('$t = @"\nfoo `$(git status)\n"@'), [[['$t', '=', '\nfoo `$(git status)\n']]])
  assert.deepEqual(pipelinesProfonds("$t = @'\nfoo $(git status) `git status`\n'@"), [[['$t', '=', '\nfoo $(git status) `git status`\n']]])
  assert.deepEqual(pipelinesProfonds("echo 'a $(git status) `git status`'"), [[['echo', 'a $(git status) `git status`']]])
})

test('pipelinesDeJetons : `shell` = un shell par processus neuf, sous-shell et membre de tube, partagé par les corps de bloc', () => {
  const segments = pipelinesDeJetons('cd a && bash -c "b" && echo $(c) && 1 | % { d } && (e; f) && g').flat()
  const de = (tete) => segments.find((s) => s.jetons[0]?.text === tete).shell
  const racine = de('cd')
  assert.equal(racine.parent, null)
  assert.equal(de('b').parent, racine, 'argument-chaîne')
  assert.equal(de('c').parent, racine, 'substitution')
  assert.equal(de('1').parent, racine, 'membre de tube')
  assert.equal(de('d'), de('%'), 'corps de bloc')
  assert.equal(de('%').parent, racine, 'membre de tube')
  assert.equal(de('e').parent, racine, 'sous-shell')
  assert.equal(de('f'), de('e'), 'même sous-shell')
  assert.equal(de('g'), racine, 'après le sous-shell')
  const evalue = pipelinesDeJetons("eval 'h' && builtin i").flat()
  assert.equal(evalue.find((s) => s.jetons[0]?.text === 'h').shell, evalue.find((s) => s.jetons[0]?.text === 'eval').shell, '`eval` : le shell hôte')
  assert.ok(evalue.some((s) => s.jetons[0]?.text === 'i'), '`builtin` s’épluche')
})

test('sansRedirections : chaque redirection se retire avec sa cible, les arguments qui la suivent restent', () => {
  const textes = (cmd) => sansRedirections(pipelinesDeJetons(cmd).at(-1)[0].jetons).map((j) => j.text)
  assert.deepEqual(textes('tsc >x.txt --noEmit'), ['tsc', '--noEmit'])
  assert.deepEqual(textes('tsc > x.txt --noEmit 2>&1'), ['tsc', '--noEmit'])
  assert.deepEqual(textes('tsc >|x.txt --noEmit'), ['tsc', '--noEmit'], '`>|` (noclobber) est une redirection, pas un tube')
  assert.deepEqual(textes('vitest run <in.txt 2>err.txt src/a.ts'), ['vitest', 'run', 'src/a.ts'])
  assert.deepEqual(textes('diff <(sort a) ">" b'), ['diff', '<(sort a)', '>', 'b'], 'substitution de processus et quote : des arguments')
})

// 7e juge, ENV-S-SUITE-1 et PORTEURS-RESTE-1 : ce que l'hôte lit APRÈS l'argument porteur (#1801).
test('argumentChaine : `env -S` suivi de ses arguments ; `cmd /c`, `-Command`, `eval` prennent le reste', () => {
  for (const commande of [
    "env -S 'git' commit -a -m x", 'env -S git commit -a -m x', "env --split-string='git' commit -a -m x",
    "env -S'git' commit -a -m x",
  ]) {
    assert.equal(executeUnCommit(commande), true, commande)
  }
  const commit = segmentsProfonds(`env -S 'git' commit -a -m "c'est refs #1801"`).find((s) => gitSubcommand(s)?.sub === 'commit')
  assert.equal(commit?.at(-1), 'c\'est refs #1801', 'les arguments suivants gardent leur valeur exacte, quote simple comprise')
  // 8e juge, ENV-PROVENANCE-1 : les arguments suivants gardent leur PROVENANCE (#1801).
  const dernierJeton = (commande) => pipelinesDeJetons(commande).flat().find(({ jetons }) => jetons.some((j) => j.text === 'commit')).jetons.at(-1)
  assert.equal(dernierJeton('env -S git commit -m x -- $F').quote, undefined, 'un jeton nu reste nu')
  assert.equal(dernierJeton('env -S git commit -m x -- "src/a b.ts"').quote, 'double')
  for (const commande of [
    'cmd /c git commit -a -m x', 'cmd /C git commit -a -m x', 'cmd.exe /c git commit -a -m x',
    'powershell -Command git commit -a -m x', 'pwsh -c git commit -a -m x', 'powershell -NoProfile -Command git commit -a -m x',
    'eval git commit -a -m x', 'eval -- git commit -a -m x',
  ]) {
    assert.equal(executeUnCommit(commande), true, commande)
  }
  assert.equal(argumentChaine(['Invoke-Expression', 'echo a', 'b']), 'echo a', '`Invoke-Expression` lit son premier argument')
  assert.equal(argumentChaine(['sh', '-c', 'echo "$1"', '_', 'x']), 'echo "$1"', 'les arguments suivants de `sh -c` sont ses positionnels')
})

// #2173 : `//c`/`//k` est la graphie Git Bash (MSYS) de `/c`/`/k`.
test('argumentChaine : `cmd //c` et `//k` portent leur chaîne comme `/c` et `/k` ; un chemin UNC n’est pas un porteur', () => {
  assert.equal(argumentChaine(['cmd', '//c', 'taskkill', '//im', 'node.exe']), 'taskkill //im node.exe')
  assert.equal(argumentChaine(['cmd', '//C', 'echo', 'x']), 'echo x')
  assert.equal(argumentChaine(['cmd', '//q', '//k', 'echo']), 'echo')
  assert.equal(argumentChaine(['cmd', '//serveur/partage']), null)
  assert.equal(executeUnCommit('cmd //c git commit -a -m x'), true)
})

// 5e juge, MEMO-ANCRE-1 : la lecture d'un `npm run` dépend du dépôt ancré, le mémo (`segmentsLus`) aussi.
test('cibleDeLaCommande : le mémo de la lecture suit la racine npm de la portée', () => {
  const base = mkdtempSync(join(tmpdir(), 'memo-ancre-'))
  try {
    for (const [d, c] of [['pa', 'cd sous && git status'], ['pb', 'echo rien']]) {
      mkdirSync(join(base, d, 'sous'), { recursive: true })
      writeFileSync(join(base, d, 'package.json'), JSON.stringify({ scripts: { c } }))
    }
    assert.equal(sousRacineNpm(join(base, 'pa'), () => cibleDeLaCommande('npm run c', join(base, 'pa')).dir), join(base, 'pa', 'sous'))
    assert.equal(sousRacineNpm(join(base, 'pb'), () => cibleDeLaCommande('npm run c', join(base, 'pb')).dir), null, 'le résultat lu sous pa ne vaut pas pour pb')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// ── Continuation de ligne : la commande CONTINUE, le saut n'est pas une fin (#1729) ───────────
test('tokenizeCommand : `\\` POSIX et backtick PowerShell en fin de ligne ne coupent pas la commande', () => {
  const LF = '\n'
  const BS = String.fromCharCode(92)
  const BT = String.fromCharCode(96)
  assert.deepEqual(segmentsProfonds(`git commit --amend ${BS}${LF}  -F msg.txt`), [['git', 'commit', '--amend', '-F', 'msg.txt']])
  // Le marqueur lui-même ne devient pas un jeton parasite (`["`"]` mesuré avant correction).
  assert.deepEqual(
    segmentsProfonds(`git commit -m "fix: refs #1729" ${BT}${LF}  -- scripts/hooks/x.mjs`),
    [['git', 'commit', '-m', 'fix: refs #1729', '--', 'scripts/hooks/x.mjs']],
  )
})

// ── Répertoire CIBLE : ce que la commande nomme n'est un cwd que s'il EXISTE (#1729) ─────────────
// Un cwd inexistant et un git absent rendent le MÊME ENOENT de spawn : retenir un chemin non prouvé
// refuserait pour une lecture git indisponible un geste que git exécute (sondes 1-2 du ticket).
test('cibleDeLaCommande : un chemin INEXISTANT ou NON EXPANSÉ n’est pas un cwd, et la raison est dite', () => {
  const base = mkdtempSync(join(tmpdir(), 'cible-'))
  try {
    mkdirSync(join(base, 'wt'))
    assert.deepEqual(
      cibleDeLaCommande('cd wt && git commit -m x', base),
      { dir: join(base, 'wt'), ignore: null },
      'un répertoire RÉEL reste la cible',
    )

    const absent = cibleDeLaCommande('cd .wt-1728-L1 && git commit -m x', base)
    assert.equal(absent.dir, null, 'la cible d’un worktree absente du disque servait de cwd → ENOENT du spawn')
    assert.match(absent.ignore.raison, /inexistant/)
    assert.equal(absent.ignore.chemin, join(base, '.wt-1728-L1'))

    const variable = cibleDeLaCommande('M=/c/x; git -C "$M" merge --ff-only x', base)
    assert.equal(variable.dir, null)
    assert.equal(variable.ignore.chemin, '$M')
    assert.match(variable.ignore.raison, /non expansée/)

    assert.deepEqual(
      cibleDeLaCommande('git worktree add -b wt-1728-L1 .wt-1728-L1 HEAD', base),
      { dir: null, ignore: null },
      'la CIBLE d’un `git worktree add` n’est jamais un cwd : la commande ne nomme aucun répertoire',
    )

    // #2173 (juge de diff, 5e passe) : `popd`/`Pop-Location` dépilent un lieu que la commande ne nomme pas.
    for (const cmd of ['Pop-Location -StackName x; git commit -m y', 'popd +1; git commit -m y']) {
      assert.deepEqual(cibleDeLaCommande(cmd, base), { dir: null, ignore: null }, cmd)
    }
    assert.deepEqual(cibleDeLaCommande('Push-Location wt; git commit -m y', base), { dir: join(base, 'wt'), ignore: null })
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

// ── Le CORPS d’un heredoc est une DONNÉE, pas des commandes (#1729 sonde 6) ───────────────────
test('segmentsProfonds : un heredoc qui ÉCRIT un texte citant « git commit » n’exécute aucun commit', () => {
  const ecriture = [
    "cat > note.md <<'EOF'",
    'Geste joué : `Set-Location .wt-1728-L1; git commit -m \'fix\'` — du texte, pas une commande.',
    'EOF',
  ].join('\n')
  assert.equal(executeUnCommit(ecriture), false)
  assert.equal(executeUnCommit(ecriture.replace("<<'EOF'", '<<-"FIN"').replace(/\nEOF$/, '\nFIN')), false, 'graphies `<<-` et mot entre guillemets doubles')
  // Le `git commit` HORS du corps reste vu, message packé en heredoc compris.
  assert.equal(executeUnCommit('git commit -m "$(cat <<EOF\nfix(x): refs #1729\nEOF\n)"'), true)
  assert.equal(executeUnCommit(`${ecriture}\ngit commit -m "fix(x): refs #1729"`), true, 'la commande qui SUIT le corps est rendue à la lumière')
  // Fidélité au shell : seule la ligne du mot SEUL ferme un `<<MOT` — une ligne de prose INDENTÉE
  // qui cite le mot ne rouvre pas le texte en commandes (sans quoi la prose suivante redevient un
  // commit). Après `<<-`, seules les TABULATIONS de tête sont retirées.
  const indente = ['cat > note.md <<EOF', '  EOF', "git commit -m 'du texte, pas un geste'", 'EOF', 'echo fin'].join('\n')
  assert.equal(executeUnCommit(indente), false)
  assert.equal(executeUnCommit(['cat > note.md <<-EOF', '\tEOF', 'git commit -m "vrai"'].join('\n')), true, '`<<-` ferme sur une tabulation')
})

test('consommateur — commande-piege-guard juge le corps d’une fonction à son APPEL, et la fonction qui masque un exécutable', () => {
  assert.equal(evaluatePiege('k(){ pkill node; }; k')?.decision, 'deny', 'le corps appelé est lu')
  assert.equal(evaluatePiege('k(){ pkill node; }'), null, 'définie, jamais appelée')
  assert.equal(evaluatePiege('k(){ pkill node; }; command k'), null, '`command` lance l’exécutable `k`, pas la fonction')
  assert.equal(evaluatePiege('pkill(){ :; }; pkill node'), null, 'la fonction `pkill` masque l’exécutable')
  assert.equal(evaluatePiege('f(){ echo {; }; ln -s ../Game/node_modules ./node_modules')?.decision, 'deny', 'un `{` argument n’ouvre aucun corps')
  assert.equal(evaluatePiege('k(){ pkill "$@"; }; k node')?.decision, 'deny', '`$@` porte les mots de l’appel')
})
