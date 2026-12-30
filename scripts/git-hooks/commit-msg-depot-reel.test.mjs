/** La porte commit-msg sur un dépôt réel : solde cité, stock qui grandit, panne de git. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { envGitFeint, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { MARQUE_FEINTE } from '../guards/lib/git/reperes.mjs'
import { dateLocale } from '../guards/lib/dateLocale.mjs'
import { gitDe, lancerGit } from '../test/gitDeBanc.mjs'
import { DRIVER } from './commitMsg.testkit.mjs'

// ── La porte du commit sur un dépôt réel : le VRAI `commit-msg`, appelé comme git l'appelle ───────────

/** Dépôt jetable dont on juge un WORKTREE lié (`.git` fichier), l'arbre où vivent les chantiers.
 *  `depot` se jette. */
function depotDeChantier(params) {
  const { racine: depot } = instanceDeDepot(params)
  const racine = join(depot, '.wt-chantier')
  lancerGit(['worktree', 'add', '-q', '--detach', racine], { cwd: depot })
  return { racine, depot }
}

/** Le verdict du VRAI `commit-msg` (`DRIVER`) sur `message`, lancé à la racine `cwd` (githooks(5)) sous
 *  `env` (une git feinte, `envGitFeint`) : `null` s'il laisse passer, `{ decision: 'deny', reason }` (son
 *  stderr, sans les traces de la feinte, `MARQUE_FEINTE`) s'il refuse. */
function decisionOf(message, cwd, env = process.env) {
  const dossier = mkdtempSync(join(tmpdir(), 'msg-'))
  try {
    const fichier = join(dossier, 'COMMIT_EDITMSG')
    writeFileSync(fichier, `${message}\n`, 'utf8')
    const r = spawnSync(process.execPath, [DRIVER, fichier], { cwd, env: { ...env, GIT_EDITOR: ':' }, encoding: 'utf8' })
    if (r.status === 0) return null
    assert.equal(r.status, 1, `commit-msg a quitté en ${r.status} : ${r.stderr}`)
    return { decision: 'deny', reason: r.stderr.split('\n').filter((l) => !l.startsWith(MARQUE_FEINTE)).join('\n').trim() }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

// Le contexte de solde de la porte n'est pas qu'un branchement : « corrigé par <sha> <fichier>:<ligne> »
// se juge contre l'HISTOIRE GIT du répertoire où le commit s'exécute. On monte un dépôt réel, on y
// pose un commit qui touche UN fichier, et on fait citer par le solde un fichier qu'il ne touche pas.
test('commit-msg, dépôt réel : « corrigé par <sha> » est confronté à l\'histoire git RÉELLE du dépôt cible', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/touche.ts': 'export const a = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    const sha = git('rev-parse', '--short=8', 'HEAD').trim()

    const aujourdhui = new Date()
    const jour = dateLocale(aujourdhui)
    const solde = (site) => [
      'VERIFIE: histoire git du dépôt cible relue commit par commit, fichiers touchés recoupés au numstat.',
      '', '## Restes', `- chemin mort cité -> corrigé par ${sha} ${site}`,
      '', '## Réfutation', 'verdict: CONFIRMÉ',
      'Un juge a rejoué le diff contre le DoD, tenté deux contournements, aucun ne passe sur ce lot.',
      '', `(${jour})`, '',
    ].join('\n')

    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    const ecrireEtStager = (contenu) => {
      writeFileSync(join(repo, '.claude', 'soldes', '4242.md'), contenu, 'utf8')
      git('add', '--force', '.claude/soldes/4242.md')
    }

    ecrireEtStager(solde('src/jamais-touche.ts:12'))
    const faux = decisionOf('corrige #4242', repo)
    assert.ok(faux, 'aucune décision : le site cité n\'a pas été confronté au commit')
    assert.match(faux.reason, /que ce commit ne touche PAS/)

    ecrireEtStager(solde('src/touche.ts:1'))
    const juste = decisionOf('corrige #4242', repo)
    assert.doesNotMatch(juste?.reason ?? '', /ne touche PAS|ANCÊTRE|SOLDE conforme/, 'site conforme refusé')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// Une PANNE de git sur la lecture de la citation n'est pas un « non » : sous `depotAuxPannes`, le patch en
// panne se lisait vide, et le refus disait « ce commit ne touche PAS » — un motif faux (#2294).
test('commit-msg, dépôt réel : une PANNE de git sur « corrigé par <sha> » se NOMME — jamais « ce commit ne touche PAS »', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/touche.ts': 'export const a = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    const sha = git('rev-parse', '--short=9', 'HEAD').trim()
    const aujourdhui = new Date()
    const jour = dateLocale(aujourdhui)
    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(repo, '.claude', 'soldes', '4242.md'), [
      'VERIFIE: histoire git du dépôt cible relue commit par commit, fichiers touchés recoupés au numstat.',
      '', '## Restes', `- chemin mort cité -> corrigé par ${sha} src/touche.ts:1`,
      '', '## Réfutation', 'verdict: CONFIRMÉ',
      'Un juge a rejoué le diff contre le DoD, tenté deux contournements, aucun ne passe sur ce lot.',
      '', `(${jour})`, '',
    ].join('\n'), 'utf8')
    git('add', '--force', '.claude/soldes/4242.md')
    const commande = 'corrige #4242'
    assert.doesNotMatch(decisionOf(commande, repo)?.reason ?? '', /ne touche PAS|SOLDE conforme|indisponible/, 'témoin : sans panne, la citation est conforme')
    for (const sousCommande of ['diff-tree', 'rev-list']) {
      const env = { ...process.env, ...envGitFeint([{ si: [sousCommande], status: 128, stderr: `fatal: panne simulée ${sousCommande}\n` }]) }
      const vu = decisionOf(commande, repo, env)
      assert.equal(vu?.decision, 'deny', sousCommande)
      assert.match(vu.reason, new RegExp(`⛔ lecture git indisponible : .*fatal: panne simulée ${sousCommande}`), sousCommande)
      assert.equal(vu.reason.split('lecture git indisponible').length, 2, `${sousCommande} : une panne, UN refus`)
      assert.doesNotMatch(vu.reason, /ne touche PAS/, `${sousCommande} : une panne n'est pas un motif`)
    }
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// Une base que git ne rend pas (ni HEAD ni l'arbre vide) devenait une révision VIDE passée à git : la
// porte tombait « en panne » et le commit PASSAIT, solde non conforme compris (#2294, C6).
test('commit-msg, dépôt réel : une base ILLISIBLE (`rev-parse` et `hash-object` en panne, ou git absent) est un `deny` NOMMÉ, jamais un passage', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/x.ts': 'export const x = 1\n' }, message: 'socle' })
  try {
    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(repo, '.claude', 'soldes', '1.md'), 'solde non conforme\n', 'utf8')
    gitDe(repo)('add', '-A')
    const commande = 'corrige #1'
    assert.match(decisionOf(commande, repo, process.env)?.reason ?? '', /SOLDE conforme/, 'témoin : sans panne, le solde non conforme est refusé')
    const pannes = {
      'rev-parse et hash-object': [{ si: ['rev-parse'], status: 128, stderr: 'fatal: panne simulée rev-parse\n' }, { si: ['hash-object'], status: 128, stderr: 'fatal: panne simulée hash-object\n' }],
      'git absent': [{ si: [], absent: true }],
    }
    for (const [quoi, regles] of Object.entries(pannes)) {
      const vu = decisionOf(commande, repo, { ...process.env, ...envGitFeint(regles) })
      assert.equal(vu?.decision, 'deny', `${quoi} : ${JSON.stringify(vu)}`)
      assert.match(vu.reason, /⛔ lecture git indisponible : /, quoi)
      assert.match(vu.reason, quoi === 'git absent' ? /git|introuvable|ENOENT/i : /fatal: panne simulée rev-parse/, quoi)
      assert.equal(vu.reason.split('lecture git indisponible').length, 2, `${quoi} : une panne, UN refus`)
    }
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// Stock nominatif qui grandit : la règle vit dans `scripts/guards/lib/stocksNominatifs.mjs`, mais
// c'est la PORTE qui lui apporte l'index du dépôt cible et le message — ce câblage-là se teste ici.
test('commit-msg, dépôt réel : un stock nominatif qui GRANDIT dans l\'index est refusé, sauf CLIQUET au message', () => {
  const { racine: repo, depot } = depotDeChantier({ fichiers: { 'src/state/exemptions.test.ts': 'export const STOCK = [\n]\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    const stock = join(repo, 'src', 'state', 'exemptions.test.ts')

    writeFileSync(stock, ["export const STOCK = [", "  'src/noyau/combat/registre.ts',", "  'src/ui/RollShell.tsx',", ']', ''].join('\n'), 'utf8')
    git('add', 'src/state/exemptions.test.ts')

    const refus = decisionOf('feat: deux exemptions de plus (refs #1806)', repo)
    assert.ok(refus, 'aucune décision : le stock a grossi sans que rien ne le dise')
    assert.equal(refus.decision, 'deny')
    assert.match(refus.reason, /STOCK NOMINATIF qui NAÎT ou GRANDIT/)
    assert.ok(refus.reason.includes('src/state/exemptions.test.ts : +2'), refus.reason)

    const avecCliquet = decisionOf(
      'feat: deux exemptions de plus (refs #1806)' +
      '\n\nCLIQUET: src/state/exemptions.test.ts +2 — deux sites mesurés ce jour, extinction sous #9999',
      repo,
    )
    assert.doesNotMatch(avecCliquet?.reason ?? '', /STOCK NOMINATIF/, 'un CLIQUET nommé et compté doit passer')
  } finally {
    rmSync(depot, { recursive: true, force: true })
  }
})

test('commit-msg, dépôt réel : un stock SOUS LA PORTE `comptes:plage` qui GRANDIT est refusé MÊME sous un `CLIQUET:` au compte exact (#2705)', () => {
  const porteur = 'scripts/guards/lib/structuresStock.mjs'
  const { racine: repo, depot } = depotDeChantier({ fichiers: { [porteur]: 'export const STOCK = [\n]\n' }, message: 'socle' })
  try {
    writeFileSync(join(repo, porteur), ["export const STOCK = [", "  'src/noyau/combat/registre.ts',", "  'src/ui/RollShell.tsx',", ']', ''].join('\n'), 'utf8')
    gitDe(repo)('add', porteur)
    const refus = decisionOf(`feat: deux sites (refs #1806)\n\nCLIQUET: ${porteur} +2 — deux sites mesurés ce jour, compte exact au message`, repo)
    assert.equal(refus?.decision, 'deny', 'un CLIQUET n’admet aucune croissance sous la porte des comptes')
    assert.match(refus.reason, /STOCK SOUS LA PORTE `comptes:plage` qui NAÎT ou GRANDIT : scripts\/guards\/lib\/structuresStock\.mjs : \+2/)
    assert.match(refus.reason, /Migrer vers la forme cible ; la porte comptes:plage refuse toute hausse, aucun `CLIQUET:` ne l'admet/)
  } finally {
    rmSync(depot, { recursive: true, force: true })
  }
})

// La revue se fait PAR TICKET (décision utilisateur du 2026-10-05, #2365) : aucun cumul de commits
// depuis la dernière archive `revue-palier-*` ne conditionne une fermeture.
test('commit-msg, dépôt réel : 12 commits de substance depuis la dernière archive `revue-palier-*`, sans revue neuve, ne bloquent AUCUNE fermeture', () => {
  const registres = readFileSync(new URL('../hooks/registres-porteurs.json', import.meta.url), 'utf8')
  const { racine: repo, sha: socle } = instanceDeDepot({ fichiers: { 'scripts/a.txt': 'a\n', 'notes/d.md': 'd\n', 'scripts/hooks/registres-porteurs.json': registres }, message: 'socle' })
  try {
    const git = gitDe(repo)
    const aujourdhui = new Date()
    const jour = dateLocale(aujourdhui)
    const revue = `# PALIER (${jour})\n\nverdict: CONFIRMÉ\n${'A'.repeat(90)}\n\n\`0000000..${socle}\`\n`
    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(repo, '.claude', 'soldes', `revue-palier-${jour}-0000000-${socle}.md`), revue)
    git('add', '-A'); git('commit', '-q', '-m', 'revue')
    for (let i = 0; i < 12; i += 1) {
      writeFileSync(join(repo, 'scripts', `s${i}.txt`), `${i}\n`); git('add', '-A'); git('commit', '-q', '-m', `s${i} (refs #7)`)
    }
    assert.equal(git('rev-list', '--count', `${socle}..HEAD`).trim(), '13', 'témoin : 12 commits de substance après la revue archivée')
    writeFileSync(join(repo, 'notes', 'd.md'), 'd2\n')
    writeFileSync(join(repo, '.claude', 'soldes', '7.md'), [
      'VERIFIE: relu le diff complet, rejoué les tests du périmètre et vérifié le fichier touché à la main.',
      '', '## Restes', 'RAS', '', '## Réfutation', 'verdict: CONFIRMÉ',
      'Un juge a rejoué le diff contre le DoD, tenté deux contournements, aucun ne passe sur ce lot.',
      '', `(${jour})`, '',
    ].join('\n'))
    git('add', '-A')
    const commande = 'docs: d (corrige #7)'
    assert.equal(decisionOf(commande, repo), null, 'la fermeture à solde conforme passe, quel que soit le cumul depuis l’archive')
    git('rm', '-q', '--cached', '.claude/soldes/7.md')
    assert.match(decisionOf(commande, repo)?.reason ?? '', /SOLDE conforme.*#7/, 'témoin : la fermeture se juge sur SON solde')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// #1720 — DÉPLACEMENT : `git mv` d'un porteur ne fait grandir aucun stock, et la croissance qui
// accompagne le renommage reste vue, au compte près et sur le NOUVEAU chemin. Deux coutures se
// mesurent ici d'un coup : la lecture des porteurs par les DEUX bouts du renommage, et
// l'appariement des entrées parties d'un porteur disparu.
test('commit-msg, dépôt réel : un `git mv` de porteur ne grandit pas ; renommé PLUS une entrée vaut +1', () => {
  const entrees = ["  'src/noyau/combat/registre.ts',", "  'src/ui/RollShell.tsx',", "  'src/ui/Tabs.tsx',"]
  const source = (lignes) => `export const STOCK = [\n${lignes.join('\n')}\n]\n`
  const ancien = 'scripts/guards/lib/ancienStock.mjs'
  const nouveau = 'scripts/guards/lib/nouveauStock.mjs'
  for (const [nom, ajout] of [['renommage pur', []], ['renommage + 1 entrée', ["  'src/ui/Band.tsx',"]]]) {
    const { racine: repo, depot } = depotDeChantier({ fichiers: { [ancien]: source(entrees) }, message: 'socle' })
    try {
      const git = gitDe(repo)
      git('mv', ancien, nouveau)
      if (ajout.length) writeFileSync(join(repo, nouveau), source([...entrees, ...ajout]), 'utf8')
      git('add', '-A')
      const vu = decisionOf('refactor: le porteur change de nom (refs #1806)', repo)
      if (ajout.length === 0) {
        assert.doesNotMatch(
          vu?.reason ?? '', /STOCK NOMINATIF/,
          `${nom} : trois entrées déménagent, le stock n'a pas grandi d'une seule`,
        )
      } else {
        assert.match(vu?.reason ?? '', /STOCK NOMINATIF qui NAÎT ou GRANDIT/, `${nom} : la croissance reste vue`)
        assert.match(vu.reason, /nouveauStock\.mjs : \+1 entrée\(s\) nette\(s\)/, `${nom} : compte et chemin`)
        assert.match(vu.reason, /src\/ui\/Band\.tsx/, `${nom} : l'exemple est l'entrée AJOUTÉE`)
      }
    } finally {
      rmSync(depot, { recursive: true, force: true })
    }
  }
})

test('commit-msg, dépôt réel : un porteur SCINDÉ en deux ne grandit pas ; renommé MOINS une entrée non plus', () => {
  const entrees = ["  'src/noyau/combat/registre.ts',", "  'src/ui/RollShell.tsx',", "  'src/ui/Tabs.tsx',"]
  const source = (lignes) => `export const STOCK = [\n${lignes.join('\n')}\n]\n`
  const ancien = 'scripts/guards/lib/ancienStock.mjs'
  const cas = {
    'scission en deux porteurs neufs': {
      'scripts/guards/lib/gaucheStock.mjs': entrees.slice(0, 2),
      'scripts/guards/lib/droiteStock.mjs': entrees.slice(2),
    },
    // Une DÉCROISSANCE ne se crédite nulle part : elle ne rend aucun droit d'ajouter ailleurs.
    'renommage moins une entrée': { 'scripts/guards/lib/nouveauStock.mjs': entrees.slice(0, 2) },
  }
  for (const [nom, porteurs] of Object.entries(cas)) {
    const { racine: repo } = instanceDeDepot({ fichiers: { [ancien]: source(entrees) }, message: 'socle' })
    try {
      const git = gitDe(repo)
      rmSync(join(repo, ancien))
      for (const [chemin, lignes] of Object.entries(porteurs)) writeFileSync(join(repo, chemin), source(lignes), 'utf8')
      git('add', '-A')
      const vu = decisionOf('refactor: le porteur se redistribue (refs #1806)', repo)
      assert.doesNotMatch(vu?.reason ?? '', /STOCK NOMINATIF/, `${nom} : aucune entrée de plus`)
    } finally {
      rmSync(repo, { recursive: true, force: true })
    }
  }
})

// #1720 — le lot d'un commit de RENOMMAGE est ses DEUX chemins, pour TOUTES les portes de la garde :
// un solde prouve sa correction au NOUVEAU chemin, et un `.tsx` de `src/ui/**` renommé reste un
// ÉCRAN. Le chemin replié `src/ui/{Ancien.tsx => Nouveau.tsx}` du `--numstat`, lui, ne nomme aucun
// fichier : aucune porte ne le cite.
test('commit-msg, dépôt réel : sur un renommage, le lot porte les DEUX chemins (solde au site, écran)', () => {
  const { racine: repo } = instanceDeDepot({
    fichiers: { 'src/ui/Ancien.tsx': 'export const A = 1\n' }, message: 'socle',
  })
  try {
    const git = gitDe(repo)
    git('mv', 'src/ui/Ancien.tsx', 'src/ui/Nouveau.tsx')
    const aujourdhui = new Date()
    const jour = dateLocale(aujourdhui)
    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(repo, '.claude', 'soldes', '1720.md'), [
      'VERIFIE: histoire git du dépôt cible relue commit par commit, fichiers touchés recoupés au numstat.',
      '', '## Restes', '- le composant changeait de nom -> corrigé dans ce commit src/ui/Nouveau.tsx:1',
      '', '## Réfutation', 'verdict: CONFIRMÉ',
      'Un juge a rejoué le diff contre le DoD, tenté deux contournements, aucun ne passe sur ce lot.',
      '', `(${jour})`, '',
    ].join('\n'), 'utf8')
    git('add', '--force', '-A')

    const vu = decisionOf('refactor: le composant change de nom (corrige #1720)', repo)
    assert.doesNotMatch(
      vu?.reason ?? '', /ABSENT de ce que ce commit emporte/,
      'le site cité est le NOUVEAU chemin : il EST dans le lot',
    )
    assert.doesNotMatch(vu?.reason ?? '', /\{Ancien\.tsx => Nouveau\.tsx\}/, 'aucune porte ne cite un chemin replié')
    // Un `.tsx` de `src/ui/**` renommé reste un ÉCRAN : la preuve visuelle est réclamée.
    assert.match(vu?.reason ?? '', /JUGE-VISION|[Rr]ecette visuelle|capture/, 'la porte d’écran doit voir le renommage')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// #1806 D1 — un porteur au chemin NON-ASCII : l'en-tête `+++ b/<chemin>` du patch `-U0` n'a pas de
// `-z`, et git l'y CITE (`core.quotePath`) hors de l'hôte des lectures git (`gitPorte.mjs`).
test('commit-msg, dépôt réel : un stock au chemin NON-ASCII qui grandit est refusé — le patch le nomme en clair', () => {
  const porteur = 'src/ui/Écran.test.ts'
  const { racine: repo, depot } = depotDeChantier({ fichiers: { [porteur]: "export const STOCK = [\n  'src/a.ts',\n]\n" }, message: 'socle' })
  try {
    writeFileSync(join(repo, porteur), "export const STOCK = [\n  'src/a.ts',\n  'src/b.ts',\n]\n", 'utf8')
    lancerGit(['add', '--', porteur], { cwd: repo })
    const refus = decisionOf('feat: une exemption de plus (refs #1806)', repo)
    assert.equal(refus?.decision, 'deny', 'aucune décision : le porteur cité a échappé à la porte')
    assert.ok(refus.reason.includes(`${porteur} : +1`), refus.reason)
  } finally {
    rmSync(depot, { recursive: true, force: true })
  }
})

// Volet ANCÊTRE de la même disposition : un sha qui n'est dans AUCUNE histoire de ce dépôt.
test('commit-msg, dépôt réel : « corrigé par <sha> » dont le commit n\'existe pas dans le dépôt cible → refus', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/touche.ts': 'export const a = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    const d = new Date()
    const jour = dateLocale(d)
    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    writeFileSync(join(repo, '.claude', 'soldes', '4243.md'), [
      'VERIFIE: histoire git du dépôt cible relue commit par commit, fichiers touchés recoupés au numstat.',
      '', '## Restes', '- chemin mort cité -> corrigé par deadbeef1 src/touche.ts:1',
      '', '## Réfutation', 'verdict: CONFIRMÉ',
      'Un juge a rejoué le diff contre le DoD, tenté deux contournements, aucun ne passe sur ce lot.',
      '', `(${jour})`, '',
    ].join('\n'), 'utf8')
    git('add', '--force', '.claude/soldes/4243.md')

    const out = decisionOf('corrige #4243', repo)
    assert.ok(out, 'aucune décision : un sha absent de l\'histoire est passé')
    assert.match(out.reason, /n'est pas un ANCÊTRE de HEAD/)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// Porte du TICKET (option retenue par l'utilisateur le 2026-09-11) : la garde apporte à la porte le
// lot que le commit EMPORTE. Sur un dépôt réel, un commit de substance sans ticket est refusé, et le
// même geste avec `refs #N` ne l'est plus.
test('commit-msg, dépôt réel : un commit de substance sans ticket est refusé ; avec `refs #N`, il passe', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/x.ts': 'export const a = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    writeFileSync(join(repo, 'src', 'x.ts'), 'export const a = 2\n', 'utf8')
    git('add', 'src/x.ts')

    const refus = decisionOf('chore: une ligne de rien', repo)
    assert.ok(refus, 'aucune décision : un commit de substance sans ticket est passé')
    assert.equal(refus.decision, 'deny')
    assert.match(refus.reason, /Commit de SUBSTANCE sans ticket/)
    assert.match(refus.reason, /src\/x\.ts/)

    const avec = decisionOf('chore: une ligne de rien (refs #1709)', repo)
    assert.doesNotMatch(avec?.reason ?? '', /SUBSTANCE sans ticket/, 'un commit qui cite son ticket passe la porte')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('commit-msg, dépôt réel : un commit hors src/ et scripts/ passe sans ticket', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'docs/architecture.md': '# carte\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    writeFileSync(join(repo, 'docs', 'architecture.md'), '# carte\n\nune ligne de plus\n', 'utf8')
    git('add', 'docs/architecture.md')

    const out = decisionOf('chore(docs): régénéré', repo)
    assert.doesNotMatch(out?.reason ?? '', /SUBSTANCE sans ticket/, 'un commit de docs n’a aucun ticket à citer')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// #1806 : une PANNE de lecture du contenu emporté n'est pas « rien n'est emporté ». La feinte ne vise
// que cette lecture (`diff-index --numstat -M`, `ceQuiChange`) : l'ascendance reste lisible, et le
// seul refus est `refusDesPannes`.
test('commit-msg, dépôt réel : une PANNE de lecture du contenu emporté (objet de base CORROMPU, ou `diff-index` en panne) est un `deny` NOMMÉ', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/x.ts': 'export const x = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo, { net: true })
    writeFileSync(join(repo, 'src', 'x.ts'), 'export const x = 2\nexport const y = 3\n', 'utf8')
    git('add', 'src/x.ts')
    const commande = 'feat(x): y (refs #1806)'
    assert.doesNotMatch(decisionOf(commande, repo)?.reason ?? '', /lecture git indisponible/, 'témoin : git répond, aucune panne')

    const parCale = decisionOf(commande, repo, { ...process.env, ...envGitFeint([{ si: ['diff-index', '--numstat', '-M'], status: 128, stderr: 'fatal: panne simulée\n' }]) })
    assert.equal(parCale?.decision, 'deny')
    assert.match(parCale.reason, /^⛔ lecture git indisponible : refus \(status 128\) — fatal: panne simulée/)
    assert.equal(parCale.reason.split('lecture git indisponible').length, 2, 'une panne, UN refus')

    const blob = git('rev-parse', 'HEAD:src/x.ts')
    const objet = join(repo, '.git', 'objects', blob.slice(0, 2), blob.slice(2))
    chmodSync(objet, 0o644)
    writeFileSync(objet, 'x')
    const corrompu = decisionOf(commande, repo)
    assert.equal(corrompu?.decision, 'deny')
    assert.match(corrompu.reason, /⛔ lecture git indisponible : .*too long/)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('#2285 commit-msg, dépôt réel : diagnostic Git complet dans la décision publique', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/x.ts': 'export const x = 1\n' } })
  try {
    const stderr = `${'ligne diagnostique longue\n'.repeat(45)}CAUSE TARDIVE 2285`
    const vu = decisionOf('refs #1806', repo, { ...process.env, ...envGitFeint([{ si: ['diff-index', '--numstat', '-M'], status: 37, stdout: 'stdout distinct 2285', stderr }]) })
    assert.equal(vu?.decision, 'deny')
    assert.ok(vu.reason.includes(`refus (status 37) — ${stderr}\nstdout distinct 2285`), vu.reason)
  } finally { rmSync(repo, { recursive: true, force: true }) }
})

test('commit-msg, dépôt réel : un dépôt SANS premier commit et un commit qui touche `CLAUDE.md` — la base est l’arbre vide, le hook ne tombe pas', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'CLAUDE.md': '# x\n', '.claude/skills/a/SKILL.md': 's\n' }, commit: false })
  try {
    lancerGit(['add', 'CLAUDE.md', '.claude/skills/a/SKILL.md'], { cwd: repo })
    const out = decisionOf('chore: socle', repo)
    assert.doesNotMatch(out?.reason ?? '', /BorneAbsente|lecture git indisponible/)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})
