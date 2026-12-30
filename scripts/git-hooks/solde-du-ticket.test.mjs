/** Le solde d'un ticket : sa vérification, ses restes, sa réfutation, sa nature, ses captures. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { join } from 'node:path'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { validateSolde, restesItems, restesRoutants, compteSections, verifierCapture, verifierCaptures } from './solde-du-ticket.mjs'
import {
  evaluate,
  validateRefFile,
  evaluateAntiEsquive,
  evaluateJuge,
  diffDuCommit,
  readSoldeFile,
  readRefFile,
  lignesDeHunks,
  soldesEmportes,
  histoireDesCitations,
  jugerOuConfier,
  refusDesPannes,
  jugerLeCommit,
  shasCitesDuSolde,
} from './porte-du-commit.mjs'
import { apportDeLaResolution, sectionDe } from '../guards/lib/livraison.mjs'
import { ceQueFaitLeCommit, patchsParChemin } from '../guards/lib/git/changements.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { depotReel, envDeDepotForge, instanceDeDepot } from '../guards/lib/depotGabarit.mjs'
import { gitDe, gitDeLArbreReel, lancerGit, lancesDeGit, sousCommande } from '../test/gitDeBanc.mjs'
import { ecranDe, parTicket, RACINE, refFile, REFUTATION_OK, solde, TODAY, VERIFIE_OK } from './porteDuCommit.testkit.mjs'

// ── validateSolde ─────────────────────────────────────────────────────────────────────────────────
test('validateSolde : conforme (RAS, verdict CONFIRMÉ)', () => {
  const r = validateSolde(solde(), TODAY)
  assert.equal(r.ok, true, r.problems.join(' ; '))
  assert.equal(r.refuted, false)
})

test('validateSolde : conforme (items avec dispositions variées, verdict PARTIEL)', () => {
  const restes = [
    '- perf du picker signalée par l\'agent -> #512',
    '- typo doc trouvée en route -> corrigé dans ce commit (src/ui/RollShell.tsx:12)',
    '- flakiness test réseau -> RAS : reproduit hors périmètre, déjà connu (#490)',
  ].join('\n')
  const r = validateSolde(solde({ restes, verdict: 'PARTIEL' }), TODAY)
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateSolde : verdict sans accent accepté (CONFIRME/REFUTE)', () => {
  assert.equal(validateSolde(solde({ verdict: 'CONFIRME' }), TODAY).ok, true)
})

test('validateSolde : fichier absent', () => {
  const r = validateSolde(null, TODAY)
  assert.equal(r.ok, false)
  assert.deepEqual(r.problems, ['fichier absent'])
})

test('validateSolde : ligne VERIFIE absente', () => {
  const content = solde().replace(`${VERIFIE_OK}\n\n`, '')
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /VERIFIE.*absente/)
})

test('validateSolde : VERIFIE trop court', () => {
  const content = solde().replace(VERIFIE_OK, 'VERIFIE: relu vite fait.')
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /trop court/)
})

test('validateSolde : section Restes absente', () => {
  const content = `${VERIFIE_OK}\n\n## Réfutation\nverdict: CONFIRMÉ\n${REFUTATION_OK}\n\n(${TODAY})\n`
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /"## Restes" absente/)
})

test('validateSolde : item sans disposition', () => {
  const content = solde({ restes: '- un souci vu par l\'agent, sans suite précisée' })
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /sans disposition valide/)
})

// ── Borne de la section « ## Restes » : une ligne VIDE n'y termine rien (sonde D1/P1.1) ──────────
// Bornée à la première ligne blanche, la section rendait 1 reste vu pour 5 réels dès qu'une liste
// était aérée — le PLAFOND (seul seuil doctrinal du garde) et la grammaire s'évaporaient ensemble.
test('section Restes : 5 restes routants AÉRÉS comptent 5, comme la même liste compacte', () => {
  const compacte = '- a -> #1\n- b -> #2\n- c -> #3\n- d -> #4\n- e -> #5'
  const aeree = '- a -> #1\n\n- b -> #2\n\n- c -> #3\n\n- d -> #4\n\n- e -> #5'
  for (const restes of [compacte, aeree]) {
    assert.equal(restesRoutants(solde({ restes })).length, 5, restes)
    const r = validateSolde(solde({ restes }), TODAY)
    assert.equal(r.ok, false)
    assert.match(r.problems.join(' ; '), /5 restes ROUTÉS vers un ticket neuf \(plafond 1\)/)
  }
})

test('section Restes : une disposition INVALIDE derrière une ligne blanche est toujours vue', () => {
  const restes = '- a -> RAS : rien à router, tout est traité dans le lot.\n\n- b -> on verra plus tard\n- c -> #7'
  const r = validateSolde(solde({ restes }), TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /sans disposition valide.*on verra plus tard/s)
})

test('section Restes : un SOUS-TITRE structure la section — ses items comptent, lui non', () => {
  const restes = '- a -> #1\n\n### Restes secondaires\n- b -> #2\n- c -> #3\n- d -> #4\n- e -> #5'
  const contenu = solde({ restes })
  assert.equal(restesItems(contenu).length, 5)
  assert.equal(restesRoutants(contenu).length, 5)
  const r = validateSolde(contenu, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /5 restes ROUTÉS/)
  assert.doesNotMatch(r.problems.join(' ; '), /Restes secondaires/)
})

test('section Restes : la borne reste le PROCHAIN titre de niveau 2', () => {
  const contenu = solde({ restes: '- a -> #1' })
  assert.deepEqual(restesItems(contenu), ['- a -> #1'])
  assert.equal(sectionDe(contenu, 'Restes').includes('verdict'), false)
  assert.equal(sectionDe(contenu, 'Absente'), null)
})

test('section Restes : un titre DUPLIQUÉ est refusé (la seconde section échapperait au plafond)', () => {
  const contenu = solde({ restes: '- a -> #1\n\n## Restes\n- b -> #2\n- c -> #3\n- d -> #4\n- e -> #5' })
  assert.equal(compteSections(contenu, 'Restes'), 2)
  const r = validateSolde(contenu, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /"## Restes" DUPLIQUÉE \(2 fois\)/)
  assert.equal(compteSections(solde({ restes: '- a -> #1' }), 'Restes'), 1)
})

test('section Restes : « RAS » pour le tout reste conforme, même suivi d\'un pied de fichier', () => {
  const r = validateSolde(solde({ restes: 'RAS' }), TODAY)
  assert.equal(r.ok, true, r.problems.join(' ; '))
  assert.deepEqual(restesItems(solde({ restes: 'RAS' })), [])
})

test('validateSolde : section Réfutation absente', () => {
  const content = `${VERIFIE_OK}\n\n## Restes\nRAS\n\n(${TODAY})\n`
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /"## Réfutation" absente/)
})

test('validateSolde : verdict RÉFUTÉ → refused=true, deny explicite', () => {
  const r = validateSolde(solde({ verdict: 'RÉFUTÉ' }), TODAY)
  assert.equal(r.ok, false)
  assert.equal(r.refuted, true)
  assert.match(r.problems.join(' ; '), /un ticket réfuté ne se ferme pas/)
})

test('validateSolde : verdict REFUTE sans accent → refused=true', () => {
  assert.equal(validateSolde(solde({ verdict: 'REFUTE' }), TODAY).refuted, true)
})

test('validateSolde : ligne verdict absente dans Réfutation', () => {
  const content = solde().replace('verdict: CONFIRMÉ\n', '')
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /ligne "verdict/)
})

test('validateSolde : Réfutation trop maigre', () => {
  const content = solde().replace(REFUTATION_OK, 'ok.')
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /"## Réfutation" trop maigre/)
})

test('validateSolde : date du jour absente', () => {
  const content = solde().replace(`(${TODAY})\n`, '')
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /date du jour/)
})

test('validateSolde : date d\'un autre jour ne compte pas (anti-réchauffé)', () => {
  const content = solde({ date: '2026-06-01' })
  const r = validateSolde(content, TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /date du jour/)
})

test('validateRefFile : conforme', () => {
  const r = validateRefFile(refFile())
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateRefFile : fichier absent', () => {
  assert.equal(validateRefFile(null).ok, false)
})

test('validateRefFile : section Réfutation trop maigre', () => {
  const r = validateRefFile(refFile({ desc: 'ok.' }))
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /trop maigre/)
})

test('#2785 — mode seul, renommage pur et seuil absent à la porte réelle', async () => {
  const ecran = 'src/ui/E.tsx'
  const { racine } = instanceDeDepot({ fichiers: { [ecran]: ecranDe(12), 'scripts/hooks/registres-porteurs.json': '[]' }, message: 'socle' })
  const git = gitDe(racine)
  try {
    mkdirSync(join(racine, '.claude/soldes'), { recursive: true })
    writeFileSync(join(racine, '.claude/soldes/42.md'), solde())
    git('add', '.claude/soldes/42.md')
    git('update-index', '--chmod=+x', ecran)
    assert.deepEqual(apportDeLaResolution(patchsParChemin(diffDuCommit(racine).diff())), { lignesChangees: 0, ecran: false })
    assert.equal(await jugerLeCommit({ message: 'corrige #42', dir: racine, today: TODAY }), null)
    git('mv', ecran, 'src/ui/Renomme.tsx')
    assert.deepEqual(apportDeLaResolution(patchsParChemin(diffDuCommit(racine).diff())), { lignesChangees: 24, ecran: true })
    assert.match((await jugerLeCommit({ message: 'corrige #42', dir: racine, today: TODAY }))?.reason ?? '', /Recette visuelle/)
    for (const evaluer of [evaluateAntiEsquive, evaluateJuge]) {
      for (const stagedSrcLines of [undefined, null, NaN, Infinity, '100']) assert.equal(evaluer({ message: 'refs #42', stagedSrcLines }), null)
      assert.ok(evaluer({ message: 'refs #42', stagedSrcLines: 10 }))
    }
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2356 — refs écran puis solde seul, cumul isolé par ticket', async () => {
  const { racine } = instanceDeDepot({ fichiers: { 'README.md': 'socle\n', 'scripts/hooks/registres-porteurs.json': '[]' }, message: 'socle' })
  const git = gitDe(racine)
  try {
    mkdirSync(join(racine, 'src/ui'), { recursive: true })
    writeFileSync(join(racine, 'src/ui/E.tsx'), ecranDe(12))
    git('add', 'src/ui/E.tsx'); git('commit', '-qm', 'refs #42')
    writeFileSync(join(racine, 'src/a.ts'), ecranDe(12))
    git('add', 'src/a.ts'); git('commit', '-qm', 'refs #43')
    mkdirSync(join(racine, '.claude/soldes'), { recursive: true })
    for (const n of [42, 43]) writeFileSync(join(racine, '.claude/soldes', n + '.md'), solde())
    git('add', '.claude/soldes')
    assert.equal(await jugerLeCommit({ message: 'corrige #43', dir: racine, today: TODAY }), null)
    const refus = (await jugerLeCommit({ message: 'corrige #42 ; corrige #43', dir: racine, today: TODAY }))?.reason ?? ''
    assert.match(refus, /#42.*Recette visuelle/)
    assert.doesNotMatch(refus, /#43 \(/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

// TOUT ce que la porte lit se lit dans le RÉPERTOIRE où le commit s'exécute, jamais dans le dépôt du
// script : depuis un worktree, un solde ou une réfutation écrits là où l'on committe sont invisibles au
// dépôt qui porte le script, et la porte refuse à tort (mesuré 2026-09-04).
test('readSoldeFile/readRefFile : lisent le RÉPERTOIRE du commit, pas le dépôt du hook', () => {
  const fakeRepo = mkdtempSync(join(tmpdir(), 'solde-guard-fakerepo-'))
  const soldesDir = join(fakeRepo, '.claude', 'soldes')
  mkdirSync(soldesDir, { recursive: true })
  writeFileSync(join(soldesDir, '999.md'), 'solde-999')
  writeFileSync(join(soldesDir, 'ref-999.md'), 'ref-999')

  const elsewhere = mkdtempSync(join(tmpdir(), 'solde-guard-elsewhere-'))
  const cwd = process.cwd()
  try {
    process.chdir(elsewhere)
    assert.equal(readSoldeFile(999, fakeRepo), 'solde-999')
    assert.equal(readRefFile(999, fakeRepo), 'ref-999')
    // Ailleurs, rien : aucun de ces lecteurs ne retombe sur le dépôt qui porte le script.
    assert.deepEqual(
      [readSoldeFile(999, elsewhere), readRefFile(999, elsewhere)],
      [null, null],
    )
    mkdirSync(join(soldesDir, '998.md'))
    assert.throws(() => readSoldeFile(998, fakeRepo), (e) => e.code === 'EISDIR', 'un solde illisible n’est pas un solde absent')
  } finally {
    process.chdir(cwd)
    rmSync(fakeRepo, { recursive: true, force: true })
    rmSync(elsewhere, { recursive: true, force: true })
  }
})

// ── Plafond de restes ROUTÉS (skill orchestrer § Fermeture) ───────────────────────────────────────
// « une fermeture qui émettrait PLUS D'UN ticket de reste n'est PAS fermable : soit le lot GROSSIT
// pour absorber le reste, soit le ticket RESTE OUVERT ».
test('validateSolde : UN reste routé passe', () => {
  const r = validateSolde(solde({ restes: '- perf du picker -> #512' }), TODAY)
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateSolde : DEUX restes routés → le ticket reste ouvert sur ce reste', () => {
  const restes = ['- perf du picker -> #512', '- flakiness réseau -> #513'].join('\n')
  const r = validateSolde(solde({ restes }), TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /2 restes ROUTÉS/)
  assert.match(r.problems.join(' ; '), /le ticket reste ouvert sur ce reste/)
})

test('restesItems / restesRoutants : « RAS » global ne compte aucun item', () => {
  assert.deepEqual(restesItems(solde()), [])
  assert.deepEqual(
    restesRoutants(solde({ restes: '- a -> #1\n- b -> RAS : rien à faire ici, mesuré au grep' })),
    ['- a -> #1'],
  )
})

// ── « corrigé dans ce commit » : la correction se prouve à son SITE ───────────────────────────────
// Cas fondateur : le solde #584 déclarait « corrigé » un site `fichier:ligne` de `src/data/schemas/defs/teintesJeu.ts`
// réparé par un AUTRE commit (4d6e1ff78) que celui qui portait le solde (8a2807134) — le fichier
// n'était pas dans son diff.
test('validateSolde : « corrigé dans ce commit » sans fichier:ligne → refus', () => {
  const r = validateSolde(solde({ restes: '- typo doc -> corrigé dans ce commit' }), TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /sans référence <fichier>:<ligne>/)
})

test('validateSolde : « corrigé dans ce commit » citant un fichier HORS du diff stagé → refus (cas #584)', () => {
  const restes = '- chemin mort cité -> corrigé dans ce commit (src/data/schemas/defs/teintesJeu.ts:88)'
  const r = validateSolde(solde({ restes }), TODAY, { fichiersEmportes: ['.claude/soldes/584.md'] })
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /teintesJeu\.ts, ABSENT de ce que ce commit emporte/)
})

test('validateSolde : « corrigé dans ce commit » citant une ligne HORS des hunks → refus', () => {
  const restes = '- chemin mort cité -> corrigé dans ce commit (src/data/schemas/defs/teintesJeu.ts:88)'
  const ctx = {
    fichiersEmportes: ['src/data/schemas/defs/teintesJeu.ts'],
    lignesEmportees: () => [12, 13],
  }
  const r = validateSolde(solde({ restes }), TODAY, ctx)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /teintesJeu\.ts:88, hors des lignes que ce commit modifie/)
})

test('validateSolde : site cité présent dans le diff ET dans un hunk → passe', () => {
  const restes = '- chemin mort cité -> corrigé dans ce commit (src/data/schemas/defs/teintesJeu.ts:88)'
  const ctx = {
    fichiersEmportes: ['src/data/schemas/defs/teintesJeu.ts'],
    lignesEmportees: () => [87, 88, 89],
  }
  const r = validateSolde(solde({ restes }), TODAY, ctx)
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('lignesDeHunks : les deux côtés du @@ sont recevables (une correction peut SUPPRIMER)', () => {
  const diff = [
    'diff --git a/x.ts b/x.ts',
    '@@ -10,0 +11,2 @@',
    '+une',
    '+deux',
    '@@ -40 +42 @@',
    '+trois',
  ].join('\n')
  // `-10,0` = ZÉRO ligne retirée (insertion APRÈS la 10) : le côté source n'apporte rien ici.
  assert.deepEqual(lignesDeHunks(diff), [11, 12, 40, 42])
  assert.deepEqual(lignesDeHunks(''), [])
})

test('lignesDeHunks : une SUPPRESSION pure rend les lignes DISPARUES (le chemin mort retiré se prouve)', () => {
  // `@@ -10,5 +9,0 @@` : cinq lignes retirées à partir de la 10, rien d'ajouté. Sans le côté source,
  // « corrigé dans ce commit (f:12) » sur ce geste était impossible à prouver.
  assert.deepEqual(lignesDeHunks('@@ -10,5 +9,0 @@\n-mort\n'), [10, 11, 12, 13, 14])
})

// ── Inventaire gaté ───────────────────────────────────────────────────────────────────────────────
test('validateSolde : « inventaire #<épic> » ne compte PAS comme un reste routé', () => {
  const restes = [
    '- classe hors périmètre -> inventaire #1679 : écart mesuré sur 4 sites, converti par classe',
    '- autre classe hors périmètre -> inventaire #1679 : écart mesuré sur 2 sites, converti par classe',
    '- vrai reste -> #512',
  ].join('\n')
  const r = validateSolde(solde({ restes }), TODAY)
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateSolde : « inventaire » sans état lisible → refus', () => {
  const r = validateSolde(solde({ restes: '- classe -> inventaire #1679 : vu' }), TODAY)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /sans état lisible/)
})

test('validateSolde : écart porté à un épic que CE COMMIT ferme → convertir en ticket par classe', () => {
  const restes = '- classe hors périmètre -> inventaire #1679 : écart mesuré sur 4 sites, à convertir'
  const r = validateSolde(solde({ restes }), TODAY, { issuesFermees: [1679] })
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /convertir en ticket par CLASSE avant la clôture/)
})

/** PNG plausible : signature + en-tête IHDR aux dimensions données, rembourré au poids voulu. */
function pngDe(largeur, hauteur, taille) {
  const buf = Buffer.alloc(Math.max(taille, 24))
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0)
  buf.writeUInt32BE(13, 8)
  buf.write('IHDR', 12, 'ascii')
  buf.writeUInt32BE(largeur, 16)
  buf.writeUInt32BE(hauteur, 20)
  return buf
}

test('verifierCapture : une capture PLAUSIBLE passe ; les six défauts sont NOMMÉS', () => {
  const base = mkdtempSync(join(tmpdir(), 'solde-capture-'))
  try {
    mkdirSync(join(base, 'public', 'qc'), { recursive: true })
    writeFileSync(join(base, 'public', 'qc', 'ok.png'), pngDe(1280, 720, 4096))
    writeFileSync(join(base, 'public', 'qc', 'entete-seul.png'), pngDe(1280, 720, 24))
    writeFileSync(join(base, 'public', 'qc', 'vignette.png'), pngDe(64, 48, 4096))
    writeFileSync(join(base, 'public', 'qc', 'vide.png'), Buffer.alloc(0))
    writeFileSync(join(base, 'public', 'qc', 'faux.png'), 'ceci est du texte', 'utf8')

    assert.equal(verifierCapture('public/qc/ok.png', { racine: base }).ok, true)
    assert.match(verifierCapture('docs/ok.png', { racine: base }).problemes[0], /hors de public\/qc\//)
    assert.match(verifierCapture('public/qc/absente.png', { racine: base }).problemes[0], /introuvable/)
    assert.match(verifierCapture('public/qc/vide.png', { racine: base }).problemes[0], /ni un PNG ni un JPEG/)
    assert.match(verifierCapture('public/qc/faux.png', { racine: base }).problemes[0], /ni un PNG ni un JPEG/)
    // Le défaut qui passait AVANT le juge : un en-tête PNG de 8 octets était accepté.
    assert.match(verifierCapture('public/qc/entete-seul.png', { racine: base }).problemes.join(' ; '), /trop légère/)
    assert.match(verifierCapture('public/qc/vignette.png', { racine: base }).problemes.join(' ; '), /trop petite \(64×48 px/)
    const futur = Date.now() + 60_000
    assert.match(verifierCapture('public/qc/ok.png', { racine: base, mtimeMin: futur }).problemes[0], /plus ANCIENNE/)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('verifierCapture : une capture IGNORÉE par git est refusée, la même sous public/qc/soldes/ passe', () => {
  const base = mkdtempSync(join(tmpdir(), 'solde-capture-ignore-'))
  try {
    lancerGit(['init', '-q', '-b', 'main'], { cwd: base })
    writeFileSync(join(base, '.gitignore'), 'public/qc/*\n!public/qc/soldes/\n', 'utf8')
    mkdirSync(join(base, 'public', 'qc', 'soldes'), { recursive: true })
    writeFileSync(join(base, 'public', 'qc', 'ignoree.png'), pngDe(1280, 720, 4096))
    writeFileSync(join(base, 'public', 'qc', 'soldes', 'ok.png'), pngDe(1280, 720, 4096))

    // Le fichier EXISTE, est un PNG plausible et vient d'être écrit : seul son sort au commit le refuse.
    assert.match(
      verifierCapture('public/qc/ignoree.png', { racine: base }).problemes[0],
      /IGNORÉE par git/,
    )
    assert.equal(verifierCapture('public/qc/soldes/ok.png', { racine: base }).ok, true)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('validateSolde : un commit qui touche un ÉCRAN exige « ## Recette visuelle » et sa capture', () => {
  const sansSection = validateSolde(solde(), TODAY, { touchesUi: true })
  assert.equal(sansSection.ok, false)
  assert.match(sansSection.problems.join(' ; '), /"## Recette visuelle" absente/)

  const avecCapture = `${VERIFIE_OK}\n\n## Restes\nRAS\n\n## Recette visuelle\ncapture: public/qc/console.png\n\n## Réfutation\nverdict: CONFIRMÉ\n${REFUTATION_OK}\n\n(${TODAY})\n`
  const sansCapture = `${VERIFIE_OK}\n\n## Restes\nRAS\n\n## Recette visuelle\nj'ai regardé l'écran\n\n## Réfutation\nverdict: CONFIRMÉ\n${REFUTATION_OK}\n\n(${TODAY})\n`
  assert.match(
    validateSolde(sansCapture, TODAY, { touchesUi: true }).problems.join(' ; '),
    /sans ligne "capture: /,
  )
  const refuse = validateSolde(avecCapture, TODAY, {
    touchesUi: true,
    verifierCaptureDe: () => ({ ok: false, problemes: ['capture "public/qc/console.png" introuvable sur le disque'] }),
  })
  assert.equal(refuse.ok, false)
  assert.match(refuse.problems.join(' ; '), /introuvable/)
  assert.equal(validateSolde(avecCapture, TODAY, { touchesUi: true }).ok, true)
  assert.equal(validateSolde(solde(), TODAY, { touchesUi: false }).ok, true, 'aucun écran touché : rien n\'est exigé')
})

// ── « corrigé par <sha> <fichier>:<ligne> » : la correction est DÉJÀ dans l'histoire ──────────────
// Cas fondateur : `.claude/soldes/584.md:7` — le fix vit dans 4d6e1ff78, le solde a été écrit dans
// 8a2807134 ; « corrigé dans ce commit » y serait faux, « RAS » tairait une correction réelle.
const CORRIGE_PAR = '- chemin mort cité -> corrigé par 4d6e1ff78 src/data/schemas/defs/teintesJeu.ts:88'
const HISTOIRE_OK = {
  commitEstAncetre: () => true,
  fichiersDuCommit: () => ['src/data/schemas/defs/teintesJeu.ts', '.claude/soldes/revue-palier-2205fde51.md'],
  lignesDuCommit: () => [88],
}

test('validateSolde : « corrigé par <sha> » conforme (ancêtre de HEAD, touche le fichier cité)', () => {
  const r = validateSolde(solde({ restes: CORRIGE_PAR }), TODAY, HISTOIRE_OK)
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateSolde : « corrigé par <sha> » ne compte PAS comme un reste routé', () => {
  assert.deepEqual(restesRoutants(solde({ restes: CORRIGE_PAR })), [])
})

test('validateSolde : « corrigé par <sha> » dont le sha n\'est PAS un ancêtre de HEAD → refus', () => {
  const r = validateSolde(solde({ restes: CORRIGE_PAR }), TODAY, { ...HISTOIRE_OK, commitEstAncetre: () => false })
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /n'est pas un ANCÊTRE de HEAD/)
})

test('validateSolde : « corrigé par <sha> » citant un fichier que le commit ne touche PAS → refus', () => {
  const r = validateSolde(solde({ restes: CORRIGE_PAR }), TODAY, { ...HISTOIRE_OK, fichiersDuCommit: () => ['docs/architecture.md'] })
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /teintesJeu\.ts:88, que ce commit ne touche PAS/)
})

test('validateSolde : « corrigé par <sha> » citant une LIGNE hors des hunks du commit → refus', () => {
  // La ligne se prouvait sur parole : « :999999 » passait tant que le FICHIER était touché (sonde
  // D1/P1.3), là où « corrigé dans ce commit » exigeait déjà le site exact.
  const restes = '- chemin mort cité -> corrigé par 4d6e1ff78 src/data/schemas/defs/teintesJeu.ts:999999'
  const r = validateSolde(solde({ restes }), TODAY, HISTOIRE_OK)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /teintesJeu\.ts:999999, hors des lignes que ce commit y modifie/)
})

test('validateSolde : « corrigé par <sha> » dont le diff du fichier est VIDE ne tranche pas la ligne', () => {
  const r = validateSolde(solde({ restes: CORRIGE_PAR }), TODAY, { ...HISTOIRE_OK, lignesDuCommit: () => [] })
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateSolde : « corrigé par » sans sha ni site reste hors grammaire', () => {
  const r = validateSolde(solde({ restes: '- chemin mort -> corrigé par 4d6e1ff78' }), TODAY, HISTOIRE_OK)
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /item sans disposition valide/)
})

test('validateSolde : « corrigé par <fusion> <fichier>:<ligne> » d’un travail AMENÉ par la fusion → refus (git réel)', () => {
  // Cas b780a99e7 : lue contre son premier parent, la fusion « touchait » 556 fichiers venus de main,
  // et la preuve d’un autre commit passait sous son sha.
  const { racine: depot } = instanceDeDepot({ fichiers: { 'src/a.ts': 'export const a = 1\n' }, message: 'socle' })
  const git = gitDe(depot)
  try {
    git('checkout', '-q', '-b', 'cote')
    writeFileSync(join(depot, 'src/a.ts'), 'export const a = 1\nexport const b = 2\n')
    git('commit', '-q', '-am', 'cote : b')
    const auteur = git('rev-parse', 'HEAD').trim()
    git('checkout', '-q', 'main')
    writeFileSync(join(depot, 'x.txt'), 'x\n')
    git('add', 'x.txt')
    git('commit', '-q', '-m', 'main : x')
    git('merge', '-q', '--no-ff', '-m', 'fusion', 'cote')
    const fusion = git('rev-parse', 'HEAD').trim()
    const histoire = { ...histoireDesCitations(depotDe(depot), [fusion.slice(0, 9), auteur.slice(0, 9)]), commitEstAncetre: () => true }
    const par = (sha) => validateSolde(solde({ restes: `- export b manquant -> corrigé par ${sha.slice(0, 9)} src/a.ts:2` }), TODAY, histoire)
    const refus = par(fusion)
    assert.equal(refus.ok, false)
    assert.match(refus.problems.join(' ; '), /src\/a\.ts:2, que ce commit ne touche PAS/)
    assert.equal(par(auteur).ok, true, 'le commit d’ORIGINE, lui, prouve la ligne')
    assert.equal(ceQueFaitLeCommit(depotDe(depot), fusion).diff(['src/a.ts']), '', 'la fusion n’a aucun hunk propre dans src/a.ts')
  } finally {
    rmSync(depot, { recursive: true, force: true })
  }
})

test('histoireDesCitations : le cas fondateur #584 tient contre git RÉEL', () => {
  // Un clone SUPERFICIEL (CI sans `fetch-depth: 0`) ne porte pas 4d6e1ff78 : le test doit dire QUOI
  // corriger, jamais verdir sur une histoire qu'il n'a pas lue.
  assert.equal(
    gitDeLArbreReel(RACINE, { net: true })('rev-parse', '--is-shallow-repository'),
    'false',
    'dépôt SUPERFICIEL : ce test lit l\'HISTOIRE — poser `fetch-depth: 0` sur le `actions/checkout` du job qui joue `test:hooks`.',
  )
  const histoire = histoireDesCitations(depotDe(RACINE), ['4d6e1ff78', '0000000000000000000000000000000000000000'])
  assert.equal(histoire.commitEstAncetre('4d6e1ff78'), true)
  assert.ok(
    histoire.fichiersDuCommit('4d6e1ff78').includes('src/data/schemas/defs/teintesJeu.ts'),
    '4d6e1ff78 ne touche pas le fichier que le solde #584 lui attribue',
  )
  assert.equal(histoire.commitEstAncetre('0000000000000000000000000000000000000000'), false)
  // La LIGNE que le solde #584 cite est bien dans un hunk de ce commit — lue au diff, pas sur parole.
  const lignes = histoire.lignesDuCommit('4d6e1ff78', 'src/data/schemas/defs/teintesJeu.ts')
  assert.ok(lignes.includes(88), `lignes vues : ${lignes.join(',')}`)
  assert.deepEqual(histoire.lignesDuCommit('4d6e1ff78', 'docs/architecture.md'), [])
})

test('le solde #584 de l\'arbre est CONFORME à sa propre grammaire', () => {
  // Même fail-loud que ci-dessus : sur un clone superficiel, ce solde serait déclaré FAUX alors que
  // c'est l'histoire qui manque.
  assert.equal(
    gitDeLArbreReel(RACINE, { net: true })('rev-parse', '--is-shallow-repository'),
    'false',
    'dépôt SUPERFICIEL : ce test lit l\'HISTOIRE — poser `fetch-depth: 0` sur le `actions/checkout` du job qui joue `test:hooks`.',
  )
  const contenu = readFileSync(join(RACINE, '.claude', 'soldes', '584.md'), 'utf8')
  assert.ok(shasCitesDuSolde(contenu).length > 0, 'témoin : le solde #584 cite par « corrigé par »')
  const r = validateSolde(contenu, '2026-09-02', histoireDesCitations(depotDe(RACINE), shasCitesDuSolde(contenu)))
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

// ── C2/C3/C4/C5 : les règles resserrées après le juge de diff ─────────────────────────────────────
test('histoireDesCitations : un RENOMMAGE rend les deux chemins NUS, jamais « {ancien => nouveau} »', () => {
  // Mesuré sur 26be12347 : `.claude/soldes/revue-palier.md` renommée en `revue-palier-2205fde51.md`.
  // Sans `--no-renames`, `git show --name-only` ne rend que le nouveau chemin — un solde JUSTE au
  // chemin d'origine est refusé.
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/ancien.ts': 'export const a = 1\n'.repeat(20) }, message: 'socle' })
  try {
    const git = gitDe(repo)
    lancerGit(['mv', 'src/ancien.ts', 'src/nouveau.ts'], { cwd: repo })
    git('commit', '-q', '--no-verify', '-am', 'renomme')
    const sha = git('rev-parse', 'HEAD').trim()

    const touches = histoireDesCitations(depotDe(repo), [sha]).fichiersDuCommit(sha)
    assert.ok(touches.includes('src/nouveau.ts'), `chemins rendus : ${JSON.stringify(touches)}`)
    assert.ok(touches.includes('src/ancien.ts'), `chemins rendus : ${JSON.stringify(touches)}`)
    assert.deepEqual(touches.filter((f) => f.includes('=>')), [], 'un chemin agrégé « {a => b} » reste illisible pour un solde')
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('histoireDesCitations : une FUSION propre ne touche rien — le correctif appartient au commit de la branche', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/branche.ts': 'export const b = 1\n', 'src/principal.ts': 'export const p = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    git('checkout', '-q', '-b', 'chantier')
    writeFileSync(join(repo, 'src', 'branche.ts'), 'export const b = 2\n')
    git('commit', '-q', '--no-verify', '-am', 'le correctif')
    git('checkout', '-q', 'main')
    writeFileSync(join(repo, 'src', 'principal.ts'), 'export const p = 2\n')
    git('commit', '-q', '--no-verify', '-am', 'la ligne principale avance')
    git('merge', '-q', '--no-ff', '--no-verify', '-m', 'fusion du chantier', 'chantier')
    const fusion = git('rev-parse', 'HEAD').trim()

    const histoire = histoireDesCitations(depotDe(repo), [fusion, `${fusion}^2`])
    assert.deepEqual(histoire.fichiersDuCommit(fusion), [])
    assert.deepEqual(histoire.fichiersDuCommit(`${fusion}^2`), ['src/branche.ts'])
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('histoireDesCitations : le commit cité se lit UNE fois, pour ses chemins ET ses lignes (#2294)', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/a.ts': 'export const a = 1\n' }, message: 'socle' })
  try {
    writeFileSync(join(repo, 'src', 'a.ts'), 'export const a = 2\n')
    const git = gitDe(repo, { net: true })
    git('commit', '-q', '--no-verify', '-am', 'le correctif')
    const sha = git('rev-parse', 'HEAD')
    const { lances } = lancesDeGit(() => {
      const histoire = histoireDesCitations(depotReel(repo), [sha])
      assert.deepEqual(histoire.fichiersDuCommit(sha), ['src/a.ts'])
      assert.ok(histoire.lignesDuCommit(sha, 'src/a.ts').includes(1))
      assert.throws(() => histoire.fichiersDuCommit('deadbee'), /n'est aucun des shas annoncés/)
    })
    assert.equal(lances.filter((args) => args.includes('rev-list')).length, 1, `lancements : ${JSON.stringify(lances)}`)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('GARDE DE CLASSE : histoireDesCitations lit K = 1 ou 8 shas DISTINCTS cités, chacun cité 1 ou 3 fois, en autant de processus git (#2294)', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/socle.ts': 'export const s = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo, { net: true })
    const shas = Array.from({ length: 8 }, (_, i) => {
      writeFileSync(join(repo, 'src', `f${i}.ts`), `export const a${i} = 1\n`)
      git('add', '-A')
      git('commit', '-q', '--no-verify', '-m', `f${i}`)
      return git('rev-parse', 'HEAD')
    })
    const lectures = (k, fois) => {
      const cites = shas.slice(0, k)
      const { lances } = lancesDeGit(() => {
        const histoire = histoireDesCitations(depotReel(repo), cites.flatMap((sha) => Array(fois).fill(sha)))
        for (let n = 0; n < fois; n += 1) {
          cites.forEach((sha, i) => {
            assert.equal(histoire.commitEstAncetre(sha), true)
            assert.deepEqual(histoire.fichiersDuCommit(sha), [`src/f${i}.ts`])
            assert.deepEqual(histoire.lignesDuCommit(sha, `src/f${i}.ts`), [1], 'témoin : la ligne 1 du fichier est ajoutée')
          })
        }
      })
      assert.ok(lances.length > 0, 'témoin : le compte voit les processus de la lecture')
      return lances.map(sousCommande)
    }
    const un = lectures(1, 1)
    for (const [k, fois] of [[8, 1], [1, 3], [8, 3]]) assert.deepEqual(lectures(k, fois), un, `K = ${k}, cité ${fois} fois`)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('verifierCaptures : le sort au commit de 1 ou 3 captures se lit en UN processus git (#2294)', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { '.gitignore': 'public/qc/*\n!public/qc/soldes/\n' }, message: 'socle' })
  try {
    mkdirSync(join(repo, 'public', 'qc', 'soldes'), { recursive: true })
    const captures = ['public/qc/soldes/a.png', 'public/qc/ignoree.png', 'public/qc/soldes/b.png']
    for (const c of captures) writeFileSync(join(repo, c), pngDe(1280, 720, 4096))
    const juger = (chemins) => {
      const { valeur: vus, lances } = lancesDeGit(() => verifierCaptures(chemins, { racine: repo, depot: depotReel(repo) }))
      return { lances, verdicts: chemins.map((c) => vus.get(c).ok) }
    }
    const une = juger(captures.slice(0, 1))
    const trois = juger(captures)
    assert.deepEqual(une.verdicts, [true])
    assert.deepEqual(trois.verdicts, [true, false, true], 'témoin : la capture ignorée est refusée, les deux autres passent')
    assert.equal(trois.lances.length, 1, `lancements : ${JSON.stringify(trois.lances)}`)
    assert.deepEqual(trois.lances, une.lances)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('une FUSION ILLISIBLE (le blob d’un côté manque) : la citation la NOMME, jamais « sans apport » (#2294)', () => {
  const lignes = (n, i, l) => Array.from({ length: n }, (_, k) => (k === i ? l : `l${k}`)).join('\n') + '\n'
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/m.txt': lignes(9, -1), 'scripts/racine.txt': 'r\n' }, message: 'socle' })
  try {
    const git = gitDe(repo, { net: true })
    const ecrire = (rel, texte) => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), texte) }
    const commit = (m) => { git('add', '-A'); git('commit', '-q', '--no-verify', '-m', m); return git('rev-parse', 'HEAD') }
    // Une fusion SAINE retouchée, puis la fusion MUTILÉE : les deux côtés changent src/m.txt, et le
    // blob du côté `b` manque — git ne sait plus la rejouer.
    git('checkout', '-q', '-b', 'a'); ecrire('notes/a.md', 'a\n'); commit('a')
    git('checkout', '-q', 'main'); ecrire('notes/a2.md', 'a\n'); commit('a2')
    git('merge', '-q', '--no-ff', '--no-commit', 'a'); ecrire('src/retouche.txt', 'r\n'); commit('fusion saine')
    git('checkout', '-q', '-b', 'b'); ecrire('src/m.txt', lignes(9, 0, 'b0')); commit('b')
    const blob = git('rev-parse', 'HEAD:src/m.txt')
    git('checkout', '-q', 'main'); ecrire('src/m.txt', lignes(9, 8, 'm8')); commit('m')
    git('merge', '-q', '--no-ff', '--no-commit', 'b'); ecrire('src/r.txt', 'r\n')
    const mutilee = commit('fusion mutilée')
    rmSync(join(repo, '.git', 'objects', blob.slice(0, 2), blob.slice(2)))
    const illisible = new RegExp(`fusion automatique de fusion [0-9a-f]{9}(?:, fusion [0-9a-f]{9})* illisible : .*unable to read blob object ${blob}`)
    const fermer = { message: 'corrige #1', today: TODAY }

    const pannes = []
    const depot = depotDe(repo, { env: envDeDepotForge(), enPanne: (r) => pannes.push(r) })
    const pannesDeCitation = []
    const jugee = jugerOuConfier(() => evaluate({
      ...fermer,
      readSoldes: parTicket(() => solde({ restes: `- reste -> corrigé par ${mutilee.slice(0, 9)} src/r.txt:1` })),
      contexteSolde: { histoireDe: (shas) => histoireDesCitations(depot, shas) },
    }), pannesDeCitation)
    assert.equal(jugee, null, 'une lecture illisible ne juge rien : elle va aux pannes')
    const parCitation = refusDesPannes(pannesDeCitation)
    assert.match(parCitation?.reason ?? '', /^⛔ lecture git indisponible : /, JSON.stringify(parCitation))
    assert.match(parCitation.reason, illisible)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

test('evaluate : les captures et les shas cités de TOUS les soldes se demandent en UNE question (#2294)', () => {
  const captureDe = (n) => `${VERIFIE_OK}\n\n## Restes\nRAS\n\n## Recette visuelle\ncapture: public/qc/soldes/${n}.png\n\n## Réfutation\nverdict: CONFIRMÉ\n${REFUTATION_OK}\n\n(${TODAY})\n`
  const lots = []
  const avecCaptures = evaluate({
    message: 'corrige #1 ; corrige #2 ; corrige #3',
    today: TODAY,
    readSoldes: parTicket(captureDe),
    contexteSolde: {
      touchesUi: true,
      verifierCapturesDe: (chemins) => { lots.push(chemins); return new Map(chemins.map((c) => [c, { ok: true, problemes: [] }])) },
    },
  })
  assert.equal(avecCaptures, null, 'témoin : les trois soldes sont conformes')
  assert.deepEqual(lots, [[1, 2, 3].map((n) => `public/qc/soldes/${n}.png`)])

  const citesPar = (n) => [`aaaaaaa${n}1`, `aaaaaaa${n}2`]
  const citations = []
  const avecCitations = evaluate({
    message: 'corrige #1 ; corrige #2 ; corrige #3',
    today: TODAY,
    readSoldes: parTicket((n) => solde({ restes: citesPar(n).map((sha) => `- reste ${sha} -> corrigé par ${sha} src/a.ts:2`).join('\n') })),
    contexteSolde: {
      histoireDe: (shas) => {
        citations.push(shas)
        return { commitEstAncetre: () => true, fichiersDuCommit: () => ['src/a.ts'], lignesDuCommit: () => [2] }
      },
    },
  })
  assert.equal(avecCitations, null, 'témoin : les trois soldes sont conformes')
  assert.deepEqual(citations, [[1, 2, 3].flatMap(citesPar)])
})

test('soldesEmportes : 1 ou 3 soldes se lisent en autant de processus git (#2294)', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'README.md': 'r\n' }, message: 'socle' })
  try {
    mkdirSync(join(repo, '.claude', 'soldes'), { recursive: true })
    for (const n of [1, 2, 3]) writeFileSync(join(repo, '.claude', 'soldes', `${n}.md`), `solde ${n}\n`)
    lancerGit(['add', '-A'], { cwd: repo })
    const lire = (lecture) => lancesDeGit(() => lecture(diffDuCommit(repo, { depot: depotReel(repo) })))
    const unSolde = lire((c) => soldesEmportes(c, [1]))
    const troisSoldes = lire((c) => soldesEmportes(c, [1, 2, 4]))
    assert.deepEqual(unSolde.valeur, ['solde 1\n'])
    assert.deepEqual(troisSoldes.valeur, ['solde 1\n', 'solde 2\n', null], 'témoin : un solde absent du commit est null')
    assert.ok(unSolde.lances.length > 0, 'témoin : le compte voit les processus de la lecture des soldes')
    assert.deepEqual(troisSoldes.lances, unSolde.lances, `1 solde : ${unSolde.lances.length} processus ; 3 : ${troisSoldes.lances.length}`)
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// ── NATURE de la fermeture (`scripts/guards/lib/nature.mjs`) : sa preuve au solde (#2561) ──────────
const SHA_SONDE = 'abc1234def'
const SONDE_OK = `\n## Sonde\nNon reproduit à ${SHA_SONDE}.\n\n\`\`\`\nnode scripts/sonde.mjs\n\`\`\`\n\n\`\`\`\n0 trouvaille\n\`\`\`\n`
const DECISION_OK = '\n## Décision\n« On abandonne cette piste. » (utilisateur, 2026-10-09)\n'
/** Un solde conforme qui porte `nature` (ligne `NATURE:` omise si `null`) et `sections` avant « ## Réfutation ». */
const soldeDeNature = (nature, sections = '') =>
  `${VERIFIE_OK}\n${nature === null ? '' : `NATURE: ${nature}\n`}\n## Restes\nRAS\n${sections}\n## Réfutation\nverdict: CONFIRMÉ\n${REFUTATION_OK}\n\n(${TODAY})\n`
const problemesDe = (contenu, ctx) => validateSolde(contenu, TODAY, ctx).problems.join(' ; ')

test('NATURE caduc : sans « ## Sonde » → refus', () => {
  assert.match(problemesDe(soldeDeNature('caduc'), { numero: 10 }), /"NATURE: caduc" sans section "## Sonde"/)
})

test('NATURE caduc : une « ## Sonde » à UN seul bloc de code → refus (la commande PUIS sa sortie)', () => {
  const unBloc = `\n## Sonde\nNon reproduit à ${SHA_SONDE}.\n\n\`\`\`\nnode scripts/sonde.mjs\n\`\`\`\n`
  assert.match(problemesDe(soldeDeNature('caduc', unBloc), { numero: 10 }), /porte 1 bloc\(s\) de code/)
})

test('NATURE caduc : « ## Sonde » dont aucun sha n’est un ANCÊTRE de HEAD → refus', () => {
  const vus = []
  const r = problemesDe(soldeDeNature('caduc', SONDE_OK), { numero: 10, commitEstAncetre: (sha) => { vus.push(sha); return false } })
  assert.match(r, /ne nomme aucun commit ANCÊTRE de HEAD \(abc1234def\)/)
  assert.deepEqual(vus, [SHA_SONDE])
})

test('NATURE caduc : sonde complète, sha ancêtre → conforme ; le sha est ANNONCÉ à l’histoire (`shasCitesDuSolde`)', () => {
  const contenu = soldeDeNature('caduc', SONDE_OK)
  assert.deepEqual(shasCitesDuSolde(contenu), [SHA_SONDE])
  assert.deepEqual(shasCitesDuSolde(soldeDeNature(null, SONDE_OK)), [], 'hors `caduc`, la sonde n’est pas une citation')
  const annonces = []
  const vu = evaluate({
    message: 'corrige #10', today: TODAY, readSoldes: parTicket(() => contenu),
    contexteSolde: { histoireDe: (shas) => { annonces.push(shas); return { commitEstAncetre: (sha) => sha === SHA_SONDE } } },
  })
  assert.equal(vu, null, JSON.stringify(vu))
  assert.deepEqual(annonces, [[SHA_SONDE]])
})

test('NATURE doublon : sans `#M` → refus, et le refus énonce la ligne `NATURE:` et ses sections', () => {
  const vu = evaluate({ message: 'corrige #10', today: TODAY, readSoldes: parTicket(() => soldeDeNature('doublon')) })
  assert.match(vu?.reason ?? '', /#10 \(\.claude\/soldes\/10\.md\) — "NATURE: doublon" sans "#M"/)
  assert.match(vu.reason, /"NATURE: corrigé \| doublon #M \| caduc \| décidé" en tête de ligne/)
  assert.match(vu.reason, /"## Sonde"/)
  assert.match(vu.reason, /"## Décision"/)
})

test('NATURE doublon : `#M` qui nomme le ticket fermé lui-même → refus (le numéro vient d’`evaluate`)', () => {
  const vu = evaluate({ message: 'corrige #12', today: TODAY, readSoldes: parTicket(() => soldeDeNature('doublon #12')) })
  assert.match(vu?.reason ?? '', /"NATURE: doublon #12" nomme le ticket fermé lui-même/)
})

test('NATURE décidé : sans « ## Décision », ou sans date SUR la ligne du verbatim → refus ; complète → conforme', () => {
  assert.match(problemesDe(soldeDeNature('décidé'), { numero: 10 }), /"NATURE: décidé" sans section "## Décision"/)
  const dateAilleurs = '\n## Décision\n« On abandonne cette piste. » (utilisateur)\nle 2026-10-09\n'
  assert.match(problemesDe(soldeDeNature('décidé', dateAilleurs), { numero: 10 }), /sans ligne qui cite la décision « … » ET porte sa date/)
  assert.equal(problemesDe(soldeDeNature('décidé', DECISION_OK), { numero: 10 }), '')
})

test('NATURE : un commit ferme #10 (corrigé) et #12 (doublon #10) — chaque ticket porte la sienne', () => {
  const soldes = { 10: soldeDeNature(null), 12: soldeDeNature('doublon #10') }
  const vu = evaluate({ message: 'corrige #10 ; corrige #12', today: TODAY, readSoldes: parTicket((n) => soldes[n]) })
  assert.equal(vu, null, JSON.stringify(vu))
})
