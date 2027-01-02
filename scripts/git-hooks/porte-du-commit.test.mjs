// Bancs de la porte du commit (`scripts/git-hooks/porte-du-commit.mjs`) : la fermeture de ticket au
// commit exige un SOLDE écrit conforme, avec sa propre réfutation adversariale (demande 2026-07-14). Les
// évaluateurs lisent le MESSAGE que git enregistre (`lectureDuMessage`) ; les bancs de bout en bout,
// `git commit` réel compris, vivent dans `scripts/git-hooks/commit-msg.test.mjs`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import {
  evaluate,
  evaluateAntiEsquive,
  evaluatePorteDuTicket,
  analyzeDiffDuCommit,
  validateJugeFile,
  validateJugeVisionFile,
  evaluateJuge,
  diffDuCommit,
  jugerOuConfier,
  refusDesPannes,
  evaluateBudgetContexte,
  evaluateReclassementsCss,
  evaluateComptesDuCommit,
  fichiersCitantTickets,
  listeurDuBudget,
  jugerLeCommit,
} from './porte-du-commit.mjs'
import { estFichierEcran } from '../guards/lib/livraison.mjs'
import { tombalesDansSource, evaluateTombale, EXEMPTIONS_TOMBALE } from './solde-tombale.mjs'
import { cleDeLigne, lignesDuContenu } from '../guards/lib/stock.mjs'
import { GitIndisponible, reussi } from '../guards/lib/git/verdict.mjs'
import { INDEX } from '../guards/lib/git/reperes.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { histoireDeHead } from '../guards/lib/git/histoire.mjs'
import { ecrireBlob, poserDansIndex } from '../guards/lib/git/ecriture.mjs'
import { envDeDepotForge, instanceDeDepot, sousGitFeint } from '../guards/lib/depotGabarit.mjs'
import { gitDe, lancerGit } from '../test/gitDeBanc.mjs'
import { entree, parTicket, RACINE, refFile, solde, stderr2285, TODAY } from './porteDuCommit.testkit.mjs'

for (const nom of ['JUGE', 'REFUTATION', 'JUGE-VISION']) {
  test(`#2767 commit : ${nom} exige sa propre ligne`, () => {
    const preuve = `${nom === 'JUGE' ? '1 ronde ; ' : ''}preuve adversariale assez longue pour couvrir le diff relu complètement`
    const evaluer = (texte) => {
      const message = `chore: refs #2767\n\n${nom === 'JUGE-VISION' ? `JUGE: 1 ronde ; ${preuve}\n` : ''}${texte}`
      return (nom === 'REFUTATION' ? evaluateAntiEsquive : evaluateJuge)({ message, stagedSrcLines: 10, stagedTouchesUi: nom === 'JUGE-VISION' })
    }
    for (const texte of [`Sonde du ${nom}: ${preuve}`, `${nom.toLowerCase()}: ${preuve}`, `${nom}:\n${preuve}`, `${nom}\n: ${preuve}`, `${nom}: bref`]) {
      assert.match(evaluer(texte)?.reason ?? '', /^\[validation · non retentable\]/, texte)
    }
    for (const texte of [`Sonde du ${nom}: bref\n${nom}: ${preuve}`, `${nom}: bref\n${nom}: ${preuve}`, `\t${nom} : ${preuve}\r\n`]) {
      assert.equal(evaluer(texte), null, texte)
    }
  })
}

test('#2774 commit : seule la substance sous src déclenche les deux preuves', async () => {
  const { racine } = instanceDeDepot({ fichiers: { 'README.md': 'socle\n' }, message: 'socle' })
  const git = gitDe(racine)
  const lignes = (n) => Array.from({ length: n }, (_, i) => `export const x${i} = ${i}\n`).join('')
  try {
    mkdirSync(join(racine, 'src'), { recursive: true })
    mkdirSync(join(racine, 'scripts'), { recursive: true })
    writeFileSync(join(racine, 'scripts', 'outil.mjs'), lignes(50))
    writeFileSync(join(racine, 'src', 'a.ts'), lignes(1))
    git('add', 'src/a.ts', 'scripts/outil.mjs')
    const evaluer = (message) => jugerLeCommit({ message, dir: racine, today: TODAY })
    assert.equal(await evaluer('chore: refs #2774'), null)
    writeFileSync(join(racine, 'src', 'a.ts'), lignes(10))
    git('add', 'src/a.ts')
    const refus = (await evaluer('chore: refs #2774'))?.reason ?? ''
    assert.match(refus, /sans réfutation/)
    assert.match(refus, /sans juge/)
    assert.match(refus, /\[validation · non retentable\]/)
    assert.match(refus, /lignes changées sous src\//)
    const preuve = 'preuve indépendante sur le diff complet et les contournements discriminants'
    assert.equal(await evaluer(`chore: refs #2774\n\nJUGE: 1 ronde ; ${preuve}\nREFUTATION: ${preuve}`), null)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2948 commit : un détecteur modifié sans stock délègue les comptes de l’INDEX, pas le WIP', async () => {
  const point = 'scripts/guards/lib/corpusDesComptes.mts'
  const { racine } = instanceDeDepot({ fichiers: { [point]: 'export const base = 1;\n', 'src/donnee.json': '["base"]\n' }, message: 'socle' })
  const git = gitDe(racine)
  try {
    writeFileSync(join(racine, point), 'export const base = 2;\n')
    git('add', point)
    writeFileSync(join(racine, 'src/donnee.json'), '["WIP non emporte"]\n')
    const message = 'chore: refs #2948\n\nFAUX-POSITIF: ["C","site",1] — preuve ciblée du site refusé'
    const appels = []
    const verdict = await jugerLeCommit({
      message, dir: racine, today: TODAY,
      mesurerComptes: (entree) => {
        appels.push(entree)
        assert.equal(lancerGit(['show', ':src/donnee.json'], { cwd: racine }), '["base"]\n')
        return { ok: false, texte: 'refus canonique : le détecteur retire le site' }
      },
    })
    assert.equal(appels.length, 1)
    assert.equal(appels[0].base, git('rev-parse', 'HEAD').trim())
    assert.equal(appels[0].message, message)
    assert.match(verdict?.reason ?? '', /refus canonique : le détecteur retire le site/)
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2948 commit : seuls les modules de la fermeture du détecteur et les faux positifs lancent la mesure', async () => {
  const point = 'scripts/guards/lib/corpusDesComptes.mts'
  const intermediaire = 'scripts/guards/lib/classer.mjs'
  const classeur = 'src/classement.mjs'
  const donnee = 'src/data/donnee.json'
  const fichiers = {
    [point]: "export { classer } from './classer.mjs';\nimport donnees from '../../../src/data/donnee.json';\n",
    [intermediaire]: "export { classer } from '../../../src/classement.mjs';\n",
    [classeur]: 'export const classer = () => 1;\n',
    [donnee]: '[1]\n',
    'src/hors-fermeture.mjs': 'export const autre = 1;\n',
  }
  const { racine } = instanceDeDepot({ fichiers, message: 'socle' })
  const depot = depotDe(racine, { env: envDeDepotForge() })
  const poser = (rel, texte) => {
    writeFileSync(join(racine, rel), texte)
    const blob = ecrireBlob(depot, texte)
    assert.ok(reussi(blob))
    assert.ok(reussi(poserDansIndex(depot, { index: join(racine, '.git/index'), entrees: [{ chemin: rel, mode: '100644', sha: blob.valeur.stdout.trim() }] })))
  }
  let appels = 0
  const mesurerComptes = () => { appels++; return { ok: true, texte: 'mesure canonique' } }
  const juger = (message = 'chore: refs #2948') => jugerLeCommit({ message, dir: racine, today: TODAY, mesurerComptes })
  try {
    poser(donnee, '[2]\n')
    const debut = performance.now()
    assert.equal(await juger(), null)
    console.log(JSON.stringify({ banc: 'commit-donnee-seule', dureeMs: performance.now() - debut, mesures: appels }))
    assert.equal(appels, 0, 'la donnée JSON importée est hors des modules exécutés')

    poser(classeur, 'export const classer = () => 2;\n')
    writeFileSync(join(racine, point), "export const sansImport = true;\n")
    assert.equal(await juger(), null)
    assert.equal(appels, 1, 'la fermeture est celle de l’index, pas du WIP')

    poser(classeur, fichiers[classeur])
    poser('src/hors-fermeture.mjs', 'export const autre = 2;\n')
    assert.equal(await juger(), null)
    assert.equal(appels, 1, 'un module extérieur ne déclenche aucune mesure')

    poser(point, "export const sansImport = true;\n")
    assert.equal(diffDuCommit(racine).toucheLeDetecteur([classeur]), true, 'la fermeture de base reste prise en compte après retrait de l’import')
    assert.equal(await juger('chore: refs #2948\n\nFAUX-POSITIF: ["C","site",1] — preuve explicite de cette occurrence'), null)
    assert.equal(appels, 2, 'un trailer impose la mesure indépendamment des fichiers')
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

test('#2948 commit : les comptes refusent une mesure absente, ses erreurs et les faux positifs sans univers', () => {
  const entree = { message: 'refs #2948', fichiers: ['scripts/docs/lib/redeclarations.mts'], disponible: () => true, baseDesComptes: () => ({ base: 'base', repli: null }), toucheLeDetecteur: () => true }
  assert.deepEqual(evaluateComptesDuCommit({ ...entree, mesurer: () => ({ ok: false, texte: 'refus exact du canonique' }) }), { reason: 'refus exact du canonique' })
  const enRepli = { ...entree, baseDesComptes: () => ({ base: 'commune', repli: 'repli nommé' }) }
  assert.deepEqual(evaluateComptesDuCommit({ ...enRepli, mesurer: ({ base }) => ({ ok: false, texte: `refus contre ${base}` }) }), { reason: 'refus contre commune\n  repli nommé' })
  assert.deepEqual(evaluateComptesDuCommit({ ...enRepli, baseDesComptes: () => ({ base: null, repli: 'repli nommé' }), mesurer: () => assert.fail('aucune borne') }),
    { reason: '⛔ Comptes de l’index injugeables : les parents de la fusion n’ont aucune base commune.\n  repli nommé' })
  assert.equal(evaluateComptesDuCommit({ ...entree, mesurer: () => ({ ok: true, texte: 'vert' }) }), null)
  assert.match(evaluateComptesDuCommit({ ...entree, mesurer: () => { throw new Error('spawn indisponible') } }).reason, /spawn indisponible/)
  assert.match(evaluateComptesDuCommit({ ...entree, mesurer: () => undefined }).reason, /aucun verdict canonique/)
  const sansUnivers = { ...entree, fichiers: [], disponible: () => false, mesurer: () => assert.fail('univers absent') }
  assert.equal(evaluateComptesDuCommit(sansUnivers), null)
  assert.match(evaluateComptesDuCommit({ ...sansUnivers, message: 'refs #2948\nFAUX-POSITIF: ["C","site",1] — preuve assez longue du site' }).reason, /sans porte des comptes/)
  assert.equal(evaluateComptesDuCommit({ ...sansUnivers, message: 'refs #2948\n# FAUX-POSITIF: ["C","site",1] — commentaire ignoré' }), null)
})

// ── evaluate (intégration pure, readSoldes injecté) ────────────────────────────────
test('evaluate : sans mot-clef de fermeture → silence total', () => {
  const d = evaluate({ message: 'wip', today: TODAY, readSoldes: () => { throw new Error('ne doit pas être appelé') } })
  assert.equal(d, null)
})

test('evaluate : solde conforme → silence (commit passe)', () => {
  const d = evaluate({ message: 'corrige #99', today: TODAY, readSoldes: parTicket(() => solde()) })
  assert.equal(d, null)
})

test('evaluate : solde absent → deny actionnable', () => {
  const d = evaluate({ message: 'corrige #99', today: TODAY, readSoldes: parTicket(() => null) })
  assert.ok(d && typeof d.reason === 'string')
  assert.match(d.reason, /#99/)
  assert.match(d.reason, /\.claude\/soldes\/99\.md/)
  assert.match(d.reason, /fichier absent/)
})

test('evaluate : `#N` nus énumérés après une clause de fermeture → refus qui les NOMME (92f57ea33)', () => {
  const d = evaluate({
    message: 'fix(tests): corrige #2225 #2114 + #2151/#2191 — lot',
    today: TODAY,
    readSoldes: parTicket(() => solde()),
  })
  assert.ok(d && typeof d.reason === 'string')
  assert.match(d.reason, /#2114, #2151, #2191 suit une clause de fermeture/)
  assert.match(d.reason, /`corrige #2114`, `corrige #2151`, `corrige #2191`/)
  assert.match(d.reason, /`refs #2114 #2151 #2191`/)
  assert.equal(evaluate({ message: 'corrige #99, refs #1 #2', today: TODAY, readSoldes: parTicket(() => solde()) }), null)
})

test('evaluate : multi-fermeture — un seul solde manquant listé nommément', () => {
  const d = evaluate({
    message: 'corrige #1, ferme #2',
    today: TODAY,
    readSoldes: parTicket((n) => (n === 1 ? solde() : null)),
  })
  assert.ok(d)
  assert.doesNotMatch(d.reason, /#1 \(/)
  assert.match(d.reason, /#2 \(/)
})

test('evaluate : verdict RÉFUTÉ → deny même si le reste du solde est conforme', () => {
  const d = evaluate({ message: 'corrige #5', today: TODAY, readSoldes: parTicket(() => solde({ verdict: 'RÉFUTÉ' })) })
  assert.ok(d)
  assert.match(d.reason, /réfuté ne se ferme pas/)
})
test('analyzeDiffDuCommit : conserve les chemins src et docs', () => {
  const raw = [entree(5, 2, 'src/engine/character.ts'), entree(1, 0, 'docs/plans/truc.md')]
  assert.deepEqual(analyzeDiffDuCommit(raw), { fichiers: ['src/engine/character.ts', 'docs/plans/truc.md'] })
})

test('analyzeDiffDuCommit : inventorie les documents', () => {
  const raw = [entree(10, 3, 'docs/architecture.md')]
  assert.deepEqual(analyzeDiffDuCommit(raw), { fichiers: ['docs/architecture.md'] })
})

test('analyzeDiffDuCommit : entrée vide ou absente → inventaire vide', () => {
  assert.deepEqual(analyzeDiffDuCommit([]), { fichiers: [] })
  assert.deepEqual(analyzeDiffDuCommit(undefined), { fichiers: [] })
})

test('analyzeDiffDuCommit : inventorie les composants src/ui', () => {
  const raw = [entree(3, 1, 'src/ui/RollShell.tsx')]
  const r = analyzeDiffDuCommit(raw)
  assert.deepEqual(r.fichiers, ['src/ui/RollShell.tsx'])
})

test('analyzeDiffDuCommit : inventorie les modules src/engine', () => {
  const raw = [entree(3, 1, 'src/engine/combat.ts')]
  const r = analyzeDiffDuCommit(raw)
  assert.deepEqual(r.fichiers, ['src/engine/combat.ts'])
})

// ── Le lot est celui de l'index que git a préparé (#591 défaut 1) ─────────────────────────────────
test('analyzeDiffDuCommit : lit le numstat TEL QUEL, sans second filtrage de chemins', () => {
  const raw = [
    entree(50, 20, 'src/ui/RollShell.tsx'),
    entree(3, 1, 'scripts/git-hooks/porte-du-commit.mjs'),
    entree(1, 0, '.claude/settings.json'),
  ]
  const r = analyzeDiffDuCommit(raw)
  assert.deepEqual(
    r, { fichiers: ['src/ui/RollShell.tsx', 'scripts/git-hooks/porte-du-commit.mjs', '.claude/settings.json'] },
    'le numstat que git a rendu EST la portée : rien ne s’y retranche après coup',
  )
})

// ── evaluatePorteDuTicket (porte du ticket, option retenue le 2026-09-11) ───────────────────
const porte = (message, ...fichiersEmportes) => evaluatePorteDuTicket({ message, fichiersEmportes })

test('porte du ticket : un commit qui touche src/ sans aucun ticket est REFUSÉ, fichier nommé', () => {
  const d = porte('chore: une ligne de rien', 'src/noyau/combat/registre.ts')
  assert.ok(d, 'un commit de substance sans ticket doit être refusé')
  assert.match(d.reason, /src\/noyau\/combat\/registre\.ts/)
  assert.match(d.reason, /refs #N/)
  assert.match(d.reason, /2026-09-11/, 'le refus porte le verbatim daté du régime')
})

test('porte du ticket : `scripts/` est de la substance au même titre que `src/`', () => {
  assert.ok(porte('chore: outillage', 'scripts/guards/lib/lister.mjs'))
})

test('porte du ticket : `refs #N` suffit, `corrige #N` aussi', () => {
  assert.equal(porte('feat: x (refs #1709)', 'src/x.ts'), null)
  assert.equal(porte('feat: x (corrige #1709)', 'src/x.ts'), null)
})

test('porte du ticket : docs/ et .claude/ seuls passent sans ticket (docs dérivés, mémoire)', () => {
  assert.equal(porte('chore(docs): régénéré', 'docs/architecture.md'), null)
  assert.equal(porte('chore: fiche', '.claude/memory/feedback-x.md', 'public/qc/a.png'), null)
})

test('porte du ticket : un fichier GÉNÉRÉ de src/ reste de la substance', () => {
  const d = porte('chore: regen', 'src/data/schemas/_registry.generated.ts')
  assert.ok(d, 'un dérivé committé sous src/ est du contenu de src/ : il cite son ticket')
  assert.match(d.reason, /_registry\.generated\.ts/)
})

// ── evaluateAntiEsquive ──────────────────────────────────────────────────────────────────────────
const REFUTATION_LINE_OK = 'REFUTATION: un juge adversarial a rejoué le diff et tenté 2 contournements, aucun ne passe.'

test('evaluateAntiEsquive : diff ne touche pas src → silence', () => {
  const d = evaluateAntiEsquive({ message: 'ref #371 doc', stagedSrcLines: 0 })
  assert.equal(d, null)
})

test('evaluateAntiEsquive : diff < 10 lignes → silence (one-liner sur la suite verte)', () => {
  const d = evaluateAntiEsquive({ message: 'fix: typo, ref #371', stagedSrcLines: 9 })
  assert.equal(d, null)
})

test('evaluateAntiEsquive : fermeture déjà couverte par evaluate() → silence', () => {
  const d = evaluateAntiEsquive({ message: 'corrige #9', stagedSrcLines: 100 })
  assert.equal(d, null)
})

test('evaluateAntiEsquive : "ref #N" src touché sans réfutation → deny', () => {
  const d = evaluateAntiEsquive({
    message: 'feat: truc, ref #371',
    stagedSrcLines: 100,
    readRefFile: () => null,
  })
  assert.ok(d)
  assert.match(d.reason, /#371/)
  assert.match(d.reason, /ref-371\.md/)
})

test('evaluateAntiEsquive : "ref #N" avec ligne REFUTATION: inline valide → pass', () => {
  const d = evaluateAntiEsquive({
    message: `feat: truc, ref #371\n\n${REFUTATION_LINE_OK}`,
    stagedSrcLines: 100,
  })
  assert.equal(d, null)
})

test('evaluateAntiEsquive : "ref #N" avec ligne REFUTATION: trop courte → deny', () => {
  const d = evaluateAntiEsquive({
    message: 'feat: truc, ref #371\n\nREFUTATION: vu.',
    stagedSrcLines: 100,
    readRefFile: () => null,
  })
  assert.ok(d)
})

test('evaluateAntiEsquive : "ref #N" avec fichier ref-N.md conforme → pass', () => {
  const d = evaluateAntiEsquive({
    message: 'feat: truc, ref #371',
    stagedSrcLines: 100,
    readRefFile: (n) => (n === 371 ? refFile() : null),
  })
  assert.equal(d, null)
})

test('evaluateAntiEsquive : "ref #N" avec fichier ref-N.md non conforme → deny', () => {
  const d = evaluateAntiEsquive({
    message: 'feat: truc, ref #371',
    stagedSrcLines: 100,
    readRefFile: (n) => (n === 371 ? refFile({ desc: 'ok.' }) : null),
  })
  assert.ok(d)
  assert.match(d.reason, /trop maigre/)
})

// Scope tranché #591 (2026-07-17) : le déclencheur REFUTATION ne porte QUE sur le ticket
// explicitement rattaché (fermeture ou `ref #N`) — un commit sans AUCUN ticket, même src/**
// substantiel, reste hors du mécanisme (ce n'était PAS le déclencheur d'origine, cf. en-tête).
test('evaluateAntiEsquive : aucun ticket rattaché (ni fermeture, ni ref #N), src touché → silence (#591)', () => {
  const d = evaluateAntiEsquive({
    message: 'feat: refonte truc',
    stagedSrcLines: 100,
    readRefFile: () => { throw new Error('ne doit pas être appelé — aucun ticket rattaché') },
  })
  assert.equal(d, null)
})

// ── validateJugeFile / validateJugeVisionFile ───────────────────────────────────────────────────────
const JUGE_OK = '1 ronde ; un agent juge adversarial a rejoué le diff contre le DoD, tenté 2 contournements, aucun ne passe.'
const jugeFile = ({ desc = JUGE_OK } = {}) => `## Juge\n${desc}\n`
const jugeVisionFile = ({ desc = JUGE_OK } = {}) => `## Juge-Vision\n${desc}\n`

test('validateJugeFile : conforme', () => {
  const r = validateJugeFile(jugeFile())
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateJugeFile : fichier absent', () => {
  assert.equal(validateJugeFile(null).ok, false)
})

test('validateJugeFile : section absente', () => {
  const r = validateJugeFile('## Réfutation\nverdict: CONFIRMÉ\nblabla suffisamment long pour passer.\n')
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /"## Juge" absente/)
})

test('validateJugeFile : section trop maigre', () => {
  const r = validateJugeFile(jugeFile({ desc: 'ok.' }))
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /trop maigre/)
})

test('validateJugeVisionFile : conforme', () => {
  const r = validateJugeVisionFile(jugeVisionFile())
  assert.equal(r.ok, true, r.problems.join(' ; '))
})

test('validateJugeVisionFile : section absente', () => {
  const r = validateJugeVisionFile(jugeFile())
  assert.equal(r.ok, false)
  assert.match(r.problems.join(' ; '), /"## Juge-Vision" absente/)
})

// ── evaluateJuge (extension REFUTATION → JUGE adversarial, générale à tout domaine) ────────────────
const JUGE_LINE_OK = 'JUGE: 1 ronde ; un agent juge adversarial a rejoué le diff contre le DoD, aucun contournement ne passe.'
const JUGE_VISION_LINE_OK = 'JUGE-VISION: captures fraîches jugées contre l\'attendu, mécanisme et pixels vérifiés.'

test('evaluateJuge : diff ne touche pas src → silence', () => {
  assert.equal(evaluateJuge({ message: 'ref #371 doc', stagedSrcLines: 0 }), null)
})

test('evaluateJuge : diff < 10 lignes → silence', () => {
  assert.equal(evaluateJuge({ message: 'fix: typo', stagedSrcLines: 9 }), null)
})

test('evaluateJuge : fermeture de ticket → silence (déjà couverte par le solde)', () => {
  assert.equal(evaluateJuge({ message: 'corrige #9', stagedSrcLines: 100 }), null)
})

// Scope tranché #591 : évaluateJuge partage EXACTEMENT le déclencheur d'evaluateAntiEsquive — un
// `ref #N` rattaché, jamais un commit sans ticket du tout.
test('evaluateJuge : aucun ticket rattaché, src touché → silence (#591)', () => {
  const d = evaluateJuge({
    message: 'feat: refonte truc',
    stagedSrcLines: 100,
    stagedTouchesUi: false,
    readRefFile: () => { throw new Error('ne doit pas être appelé — aucun ticket rattaché') },
  })
  assert.equal(d, null)
})

test('evaluateJuge : "ref #N" src touché sans ligne JUGE → deny', () => {
  const d = evaluateJuge({ message: 'feat: refonte truc, ref #501', stagedSrcLines: 100, stagedTouchesUi: false })
  assert.ok(d)
  assert.match(d.reason, /JUGE:/)
})

test('evaluateJuge : "ref #N" src touché avec ligne JUGE: valide, hors UI → pass', () => {
  const d = evaluateJuge({
    message: `feat: refonte truc, ref #501\n\n${JUGE_LINE_OK}`,
    stagedSrcLines: 100,
    stagedTouchesUi: false,
  })
  assert.equal(d, null)
})

test('#3223 evaluateJuge : au-delà de deux rondes → deny qui dit la forme ; « aucun juge » et sa preuve → pass', () => {
  const preuve = ' ; relecture de l’orchestrateur et suite du périmètre rejouée, verte'
  const refus = evaluateJuge({ message: `feat: truc, ref #501\n\nJUGE: 3 rondes${preuve}`, stagedSrcLines: 100 })
  assert.match(refus?.reason ?? '', /aucun juge ; <preuve>.*<1\|2> ronde/)
  assert.equal(evaluateJuge({ message: `feat: truc, ref #501\n\nJUGE: aucun juge${preuve}`, stagedSrcLines: 100 }), null)
})

test('evaluateJuge : "ref #N" ligne JUGE: trop courte → deny', () => {
  const d = evaluateJuge({ message: 'feat: truc, ref #501\n\nJUGE: vu.', stagedSrcLines: 100 })
  assert.ok(d)
})

test('evaluateJuge : "ref #N" src/ui touché avec JUGE: seul (sans JUGE-VISION) → deny', () => {
  const d = evaluateJuge({
    message: `feat: bouton, ref #501\n\n${JUGE_LINE_OK}`,
    stagedSrcLines: 100,
    stagedTouchesUi: true,
  })
  assert.ok(d)
  assert.match(d.reason, /JUGE-VISION/)
})

test('evaluateJuge : "ref #N" src/ui touché avec JUGE: et JUGE-VISION: → pass', () => {
  const d = evaluateJuge({
    message: `feat: bouton, ref #501\n\n${JUGE_LINE_OK}\n${JUGE_VISION_LINE_OK}`,
    stagedSrcLines: 100,
    stagedTouchesUi: true,
  })
  assert.equal(d, null)
})

test('evaluateJuge : "ref #N" avec fichier ref-N.md portant "## Juge" conforme, hors UI → pass', () => {
  const d = evaluateJuge({
    message: 'feat: truc, ref #371',
    stagedSrcLines: 100,
    stagedTouchesUi: false,
    readRefFile: (n) => (n === 371 ? jugeFile() : null),
  })
  assert.equal(d, null)
})

test('evaluateJuge : "ref #N" UI touchée, fichier ref-N.md sans "## Juge-Vision" → deny', () => {
  const d = evaluateJuge({
    message: 'feat: truc, ref #371',
    stagedSrcLines: 100,
    stagedTouchesUi: true,
    readRefFile: (n) => (n === 371 ? jugeFile() : null),
  })
  assert.ok(d)
  assert.match(d.reason, /Juge-Vision/)
})

test('evaluateJuge : "ref #N" UI touchée, fichier ref-N.md avec "## Juge" ET "## Juge-Vision" → pass', () => {
  const d = evaluateJuge({
    message: 'feat: truc, ref #371',
    stagedSrcLines: 100,
    stagedTouchesUi: true,
    readRefFile: (n) => (n === 371 ? `${jugeFile()}\n${jugeVisionFile()}` : null),
  })
  assert.equal(d, null)
})

// ── Solde STAGÉ : la preuve citée par le message de commit doit entrer dans git ────────────────────
// Les messages de commit citent les soldes par chemin (`.claude/soldes/<N>.md`) ; un solde qui ne
// part pas dans le commit laisse une citation morte. La porte lit donc l'INDEX, et nomme le cas
// « écrit mais non stagé » séparément de « jamais écrit ».
test('evaluate : solde STAGÉ conforme → silence (le commit passe)', () => {
  const d = evaluate({
    message: 'corrige #77',
    today: TODAY,
    readSoldes: parTicket(() => solde()),
    soldeOnDisk: () => solde(),
  })
  assert.equal(d, null)
})

test('evaluate : solde conforme sur le DISQUE mais absent de l\'index → deny actionnable (git add)', () => {
  const d = evaluate({
    message: 'corrige #77',
    today: TODAY,
    readSoldes: parTicket(() => null),
    soldeOnDisk: () => solde(),
  })
  assert.ok(d, 'un solde non emporté disparaîtrait après consommation : la citation du commit mourrait')
  assert.match(d.reason, /#77/)
  assert.match(d.reason, /NON EMPORTÉ par ce commit/)
  assert.match(d.reason, /git add \.claude\/soldes\/77\.md/)
  assert.match(d.reason, /pathspec n'emporte QUE ces chemins/, 'le geste du commit par pathspec est dit')
})

test('evaluate : ni index ni disque → "fichier absent" (jamais le message de staging)', () => {
  const d = evaluate({
    message: 'corrige #77',
    today: TODAY,
    readSoldes: parTicket(() => null),
    soldeOnDisk: () => null,
  })
  assert.ok(d)
  assert.match(d.reason, /fichier absent/)
  assert.doesNotMatch(d.reason, /NON STAGÉ/)
})

test('diffDuCommit : `diff()` rend en UN diff ce que l’INDEX emporte, et `images` lit par lot ce qui part et ce qui était', () => {
  const { racine: repo } = instanceDeDepot({ fichiers: { 'src/a.ts': 'export const a = 1\n', 'src/b.ts': 'export const b = 1\n' }, message: 'socle' })
  try {
    const git = gitDe(repo)
    writeFileSync(join(repo, 'src', 'a.ts'), 'export const a = 3\n', 'utf8')
    writeFileSync(join(repo, 'src', 'b.ts'), 'export const b = 2\n', 'utf8')
    git('add', 'src/a.ts', 'src/b.ts')
    writeFileSync(join(repo, 'src', 'a.ts'), 'export const a = 2\n', 'utf8')
    const ajouts = (d) => d.split('\n').filter((l) => /^\+[^+]/.test(l)).sort()

    const commit = diffDuCommit(repo)
    assert.deepEqual(ajouts(commit.diff()), ['+export const a = 3', '+export const b = 2'], 'l’index, jamais l’arbre de travail')
    assert.deepEqual(ajouts(commit.diff(['src/a.ts'])), ['+export const a = 3'])
    assert.equal(commit.diff([]), '')
    const images = commit.images(['src/a.ts', 'src/b.ts', 'src/absent.ts'])
    assert.deepEqual(['src/a.ts', 'src/b.ts', 'src/absent.ts'].map(images.lirePostImage), ['export const a = 3\n', 'export const b = 2\n', null])
    assert.deepEqual(['src/a.ts', 'src/b.ts', 'src/absent.ts'].map(images.lirePreImage), ['export const a = 1\n', 'export const b = 1\n', null])
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})

// ── Anti-tombale : le SCAN porte sur les COMMENTAIRES, jamais sur les chaînes ─────────────────────
const SRC_COMMENTAIRE = ['// Dette : le cas B reste à traiter (#4242)', 'export const x = 1', ''].join('\n')
const SRC_CHAINE = ["export const fixture = ['- dette : #4242']", ''].join('\n')
const SRC_PROVENANCE = ['// Contrat posé par #4242 : la table est ordonnée par identité.', 'export const y = 2', ''].join('\n')

test('tombalesDansSource : un commentaire de dette citant le ticket fermé est TROUVÉ', () => {
  const t = tombalesDansSource([4242], { fichiers: ['src/a.ts'], lire: () => SRC_COMMENTAIRE })
  assert.equal(t.length, 1)
  assert.equal(t[0].fichier, 'src/a.ts')
  assert.equal(t[0].ligne, 1)
})

test('tombalesDansSource : le MÊME motif dans une CHAÎNE n\'est pas un commentaire', () => {
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['src/b.ts'], lire: () => SRC_CHAINE }), [])
})

test('tombalesDansSource : citer la PROVENANCE d\'un choix (sans motif de dette) est toléré', () => {
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['src/c.ts'], lire: () => SRC_PROVENANCE }), [])
})

test('tombalesDansSource : hors périmètre de fichier (racine ou extension) → rien', () => {
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['server/relay.ts'], lire: () => SRC_COMMENTAIRE }), [])
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['src/data/spells.json'], lire: () => SRC_COMMENTAIRE }), [])
})

test('evaluateTombale : deny NOMMÉ fichier:ligne ; silence sans fermeture', () => {
  const d = evaluateTombale({ issuesFermees: [4242], fichiers: ['src/a.ts'], lire: () => SRC_COMMENTAIRE })
  assert.ok(d)
  assert.equal(d.decision, 'deny')
  assert.match(d.reason, /src\/a\.ts:1/)
  assert.equal(evaluateTombale({ issuesFermees: [], fichiers: ['src/a.ts'], lire: () => SRC_COMMENTAIRE }), null)
})

// ── Écran touché : capture de recette visuelle (E1) ───────────────────────────────────────────────
test('estFichierEcran : src/ui et src/gameIso, jamais leurs tests', () => {
  assert.equal(estFichierEcran('src/ui/RollShell.tsx'), true)
  assert.equal(estFichierEcran('src/gameIso/stage/GameStage3D.tsx'), true)
  assert.equal(estFichierEcran('src/ui/RollShell.test.tsx'), false)
  assert.equal(estFichierEcran('src/ui/ligneDeJet.testkit.tsx'), false)
  assert.equal(estFichierEcran('src/engine/combat.ts'), false)
})

test('analyzeDiffDuCommit : inventorie les composants src/gameIso', () => {
  const r = analyzeDiffDuCommit([entree(40, 5, 'src/gameIso/stage/GameStage3D.tsx')])
  assert.deepEqual(r.fichiers, ['src/gameIso/stage/GameStage3D.tsx'])
})

// Un en-tête de fichier énonce couramment une dette D'UN sujet et cite AILLEURS le ticket d'un
// AUTRE : les juger au BLOC rapprochait 206 paires dans l'arbre (mesuré 2026-09-02), à la LIGNE 57.
const SRC_ENTETE_MIXTE = [
  '/**',
  ' * Rapport GÉNÉRÉ. Le volet B reste non implémenté (#4242).',
  ' * Le classement par identité est celui posé par #4243.',
  ' */',
  'export const z = 3',
  '',
].join('\n')

test('tombalesDansSource : la dette et le ticket doivent tenir sur la MÊME ligne de commentaire', () => {
  const t = tombalesDansSource([4242, 4243], { fichiers: ['src/d.ts'], lire: () => SRC_ENTETE_MIXTE })
  assert.deepEqual(t.map((x) => `#${x.n}@${x.ligne}`), ['#4242@2'])
})

test('EXEMPTIONS_TOMBALE : stock NOMINATIF au site, borné, chaque entrée justifiée, ni périmée ni ambiguë', () => {
  assert.ok(EXEMPTIONS_TOMBALE.length <= 3, `stock d'exemption à ${EXEMPTIONS_TOMBALE.length} — il DÉCROÎT`)
  const sites = new Set()
  for (const { fichier, ancre, raison, date } of EXEMPTIONS_TOMBALE) {
    const site = cleDeLigne(fichier, ancre)
    assert.match(fichier, /^[\w./-]+$/)
    assert.ok(ancre.trim())
    assert.ok(raison.length >= 30, `exemption "${site}" sans raison lisible`)
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/)
    const porteurs = lignesDuContenu(fichier, readFileSync(join(RACINE, fichier), 'utf8'), site)
    assert.notEqual(porteurs.length, 0, `exemption PÉRIMÉE : "${site}" ne désigne plus aucune ligne`)
    assert.equal(porteurs.length, 1, `exemption AMBIGUË : "${site}" désigne les lignes ${porteurs.join(', ')}`)
    assert.ok(!sites.has(site), `exemption déclarée deux fois : "${site}"`)
    sites.add(site)
  }
})

test('EXEMPTIONS_TOMBALE : seul le contenu unique reste exempté après un déplacement (#2200)', () => {
  for (const { fichier, ancre } of EXEMPTIONS_TOMBALE) {
    const site = cleDeLigne(fichier, ancre)
    const numeros = [...ancre.matchAll(/#(\d+)/g)].map((m) => Number(m[1]))
    const src = readFileSync(join(RACINE, fichier), 'utf8')
    const [origine] = lignesDuContenu(fichier, src, site)
    const doublon = [src, src.split('\n')[origine - 1]].join('\n')
    const positions = lignesDuContenu(fichier, doublon, site)
    assert.equal(positions.length, 2)
    const refuses = tombalesDansSource(numeros, { fichiers: [fichier], lire: () => doublon })
      .filter(({ ligne }) => positions.includes(ligne))
    assert.deepEqual(refuses.map(({ ligne }) => ligne), positions, 'les deux porteurs ambigus restent fautifs')
    for (const texte of [src, src.replace('\n', '\n\n')]) {
      const exemptee = lignesDuContenu(fichier, texte, site)
      const vues = tombalesDansSource(numeros, { fichiers: [fichier], lire: () => texte }).filter((t) => exemptee.includes(t.ligne))
      assert.deepEqual(vues, [], `"${site}" n'exempte plus son site`)
      const lignes = texte.split('\n')
      for (const l of exemptee) lignes[l - 1] += ' ¤'
      const sansExemption = tombalesDansSource(numeros, { fichiers: [fichier], lire: () => lignes.join('\n') }).filter((t) => exemptee.includes(t.ligne))
      assert.notDeepEqual(sansExemption, [], `exemption INUTILE : sans elle, "${site}" n'est pas une tombale — la retirer`)
    }
  }
})

test('tombalesDansSource : un mot d\'ÉTAT du domaine n\'est pas une dette', () => {
  const etat = ['/** Ouverture cérémonielle EN ATTENTE (#4242) — posée par loadProject. */', 'const x = 1', ''].join('\n')
  const regle = ['/** Départ BLOQUÉ par la porte d\'heure maison (#4242) ? */', 'const y = 2', ''].join('\n')
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['src/a.ts'], lire: () => etat }), [])
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['src/b.ts'], lire: () => regle }), [])
})

test('tombalesDansSource : une dette DÉCLARÉE ÉTEINTE sur la ligne n\'en est plus une', () => {
  const eteinte = ['// dette #4242, résorbée par le renommage du champ', 'const x = 1', ''].join('\n')
  const vivante = ['// dette #4242 : le cas B reste à traiter', 'const y = 2', ''].join('\n')
  assert.deepEqual(tombalesDansSource([4242], { fichiers: ['src/a.ts'], lire: () => eteinte }), [])
  assert.equal(tombalesDansSource([4242], { fichiers: ['src/b.ts'], lire: () => vivante }).length, 1)
})

test('estFichierEcran : borné au RENDU — un module de calcul sous src/ui n\'est pas un écran', () => {
  assert.equal(estFichierEcran('src/ui/breakdown.ts'), false)
  assert.equal(estFichierEcran('src/gameIso/builders/walls.ts'), false)
  assert.equal(estFichierEcran('src/ui/styles/tabs.css'), true)
  assert.equal(estFichierEcran('src/engine/tables.ts'), false)
})

// ── L'ASCENDANCE INDISPONIBLE n'est pas un « non » (#1679 L3 T2) ─────────────────────────────────
// `histoireDeHead(depot).commits` rend `null` pour un sha INCONNU, jamais pour une lecture qui n'a
// pas eu lieu : sans cela, hors dépôt ou git absent, le refus dirait « ce commit n'est pas dans cette
// histoire » — un motif faux.
test('histoireDeHead(…).commits HORS dépôt : JETTE une indisponibilité nommée, ne rend pas null', () => {
  const hors = mkdtempSync(join(tmpdir(), 'hors-depot-'))
  try {
    assert.throws(() => histoireDeHead(depotDe(hors)).commits(['4d6e1ff78']), (e) => {
      assert.ok(e instanceof GitIndisponible)
      assert.match(e.raison, /not a git repository/i)
      return true
    })
  } finally {
    rmSync(hors, { recursive: true, force: true })
  }
})

test('jugerOuConfier / refusDesPannes : une lecture indisponible va aux pannes, qui font UN refus NOMMÉ ; toute autre erreur remonte', () => {
  const pannes = ['mesure (status ?) — fatal: feinte cat-file']
  assert.equal(jugerOuConfier(() => { throw new GitIndisponible('fatal: feinte cat-file') }, pannes), null)
  assert.equal(jugerOuConfier(() => { throw new GitIndisponible('not a git repository') }, pannes), null)
  const vu = refusDesPannes(pannes)
  assert.deepEqual(Object.keys(vu), ['reason'])
  assert.equal(vu.reason, "⛔ lecture git indisponible : mesure (status ?) — fatal: feinte cat-file ; mesure (status ?) — not a git repository — la porte ne juge pas ce que git n'a pas lu. Geste : rejouer le commit depuis un arbre où git répond.",
    'une cause vue deux fois est nommée une fois, en UN refus')
  assert.equal(refusDesPannes([]), null)
  assert.deepEqual(jugerOuConfier(() => ({ reason: 'r' }), []), { reason: 'r' })
  assert.throws(() => jugerOuConfier(() => { throw new TypeError('un vrai bug') }, []), TypeError)

  const hors = refusDesPannes(['error: unknown option `cached\''], { cwd: '/base/scratchpad', horsDepot: true })
  assert.match(hors.reason, /hors dépôt : \/base\/scratchpad/)
  assert.match(hors.reason, /unknown option/)
  assert.doesNotMatch(hors.reason, /où git répond/)
})
const detail2285 = `refus (status 37) — raison distincte\n${stderr2285}\nstdout distinct 2285`
test('#2285 solde catch : diagnostic Git intégral et identité programme', () => {
  const pannes = []
  const erreur = new GitIndisponible({ disponible: false, issue: 'refus', raison: 'raison distincte', diagnostic: { status: 37, stdout: 'stdout distinct 2285', stderr: stderr2285 } })
  assert.equal(jugerOuConfier(() => { throw erreur }, pannes), null)
  assert.deepEqual(pannes, [detail2285])
  const programme = new TypeError('programme distinct')
  assert.throws(() => jugerOuConfier(() => { throw programme }, []), (e) => e === programme)
})
test('#2285 solde hors dépôt : contexte et causes dédupliquées', () => {
  const vu = refusDesPannes([detail2285, detail2285], { cwd: '/destination/publique', horsDepot: true })
  assert.equal(vu.reason, `⛔ lecture git indisponible : hors dépôt : /destination/publique ; ${detail2285} — la porte ne juge pas ce que git n'a pas lu. Geste : rejouer depuis un arbre git (ce répertoire n’est gouverné par aucun dépôt).`)
})
test('#2285 solde callback : diagnostic Git intégral', () => {
  const pannes = []
  const { racine } = instanceDeDepot({ fichiers: { 'notes/a.md': 'a\n' } })
  try {
    sousGitFeint([{ si: ['diff-index'], status: 37, stdout: 'stdout distinct 2285', stderr: stderr2285 }], () => diffDuCommit(racine, { pannes }).numstat())
    assert.ok(pannes.some((p) => p.includes(`refus (status 37) — ${stderr2285}\nstdout distinct 2285`)), JSON.stringify(pannes))
  } finally { rmSync(racine, { recursive: true, force: true }) }
})

// ── LISTAGE PAR IMAGE des postes du budget (#1728) ──────────────────────────────────────────────

test('un poste SUPPRIMÉ par le commit sort de la mesure et reste dans la RÉFÉRENCE', () => {
  const { racine } = instanceDeDepot({
    fichiers: {
      '.claude/skills/a/SKILL.md': '---\nname: a\ndescription: aaa\n---\n',
      '.claude/skills/b/SKILL.md': '---\nname: b\ndescription: bbb\n---\n',
      '.claude/agents/c.md': '---\nname: c\ndescription: ccc\n---\n',
    },
    message: 'socle',
  })
  try {
    lancerGit(['rm', '-q', '-r', '--cached', '.claude/skills/b'], { cwd: racine })
    const image = listeurDuBudget(INDEX, racine)
    const preImage = listeurDuBudget('HEAD', racine)
    assert.deepEqual(image('.claude/skills'), ['a'], 'la skill retirée de l’index sort de la MESURE')
    assert.deepEqual(preImage('.claude/skills'), ['a', 'b'], 'la pré-image la porte encore — sans quoi « aucun poste ne grossit »')
    assert.deepEqual(image('.claude/agents'), ['c.md'])
    assert.deepEqual(image('.claude/absent'), [])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('hors dépôt, le listeur d’image rend [] — comme le listeur de disque devant un dossier absent', () => {
  const vide = mkdtempSync(join(tmpdir(), 'hors-depot-'))
  try {
    assert.deepEqual(listeurDuBudget(INDEX, vide)('.claude/skills'), [])
  } finally {
    rmSync(vide, { recursive: true, force: true })
  }
})

// ── BUDGET du contexte permanent (#1728) ────────────────────────────────────────────────────────

test('le budget qui grandit sans CLIQUET est refusé, avec CLIQUET il passe', () => {
  const reference = { postes: [{ nom: 'CLAUDE.md', octets: 9127 }], total: 9127 }
  const mesure = { postes: [{ nom: 'CLAUDE.md', octets: 10151 }], total: 10151 }
  const sans = evaluateBudgetContexte({ message: 'docs: une ligne', mesure, reference })
  assert.equal(sans.decision, 'deny')
  assert.match(sans.reason, /CLAUDE\.md \+1024 octets/)
  const avec = 'docs: une ligne\n\nCLIQUET: scripts/guards/budget-contexte.mjs +1024 — une règle de routage neuve'
  assert.equal(evaluateBudgetContexte({ message: avec, mesure, reference }), null)
})

// ── RECLASSEMENT CSS (#1806) ────────────────────────────────────────────────────────────────────

test('reclassement CSS (#1806 D2″) : jugé sur un commit qui touche la frontière ou porte une ligne, module par module', () => {
  const module = 'src/ui/styles/console.css'
  const css = '.c { color: red; gap: 3px }'
  const cote = (reutilisee) => ({
    manifeste: [{ id: 'c', fichier: 'src/ui/Console.tsx', css: module }],
    partagees: [],
    reutilises: new Set(reutilisee ? ['src/ui/Console.tsx'] : []),
    lire: (f) => (f === module ? css : null),
  })
  const franchit = () => ({ base: cote(false), commit: cote(true) })
  const sans = evaluateReclassementsCss({ message: 'feat: second écran', deplace: () => true, cotes: franchit })
  assert.deepEqual(Object.keys(sans), ['reason'])
  assert.ok(sans.reason.includes(`${module} : franchi au prix 2, aucune ligne`), sans.reason)
  const ligne = `RECLASSEMENT: ${module} +2 — la console devient une primitive, refs #1806`
  assert.equal(evaluateReclassementsCss({ message: `feat\n\n${ligne}`, deplace: () => true, cotes: franchit }), null)
  const jamaisLu = () => { throw new Error('côtés lus hors frontière') }
  assert.equal(evaluateReclassementsCss({ message: 'x', deplace: () => false, cotes: jamaisLu }), null)
  const orpheline = evaluateReclassementsCss({
    message: `docs\n\n${ligne}`,
    deplace: () => false,
    cotes: () => ({ base: cote(true), commit: cote(true) }),
  })
  assert.ok(orpheline?.reason.includes(`${module} : ligne \`+2\` sans franchissement`), 'une ligne sans franchissement est refusée, même hors frontière')
  const injugeable = evaluateReclassementsCss({
    message: 'x',
    deplace: () => true,
    cotes: () => { throw new Error('src/data/primitives.manifest.json illisible : x') },
  })
  assert.deepEqual(Object.keys(injugeable ?? {}), ['reason'], 'manifeste illisible : refus nommé, jamais un passage muet')
  assert.match(injugeable.reason, /injugeable : src\/data\/primitives\.manifest\.json illisible/)
})

test('fichiersCitantTickets : les fichiers de l’INDEX sous `src/` et `scripts/` qui citent le ticket, par l’unique `fichiersDuGrep`', () => {
  const { racine } = instanceDeDepot({
    fichiers: {
      'src/a.ts': '// #1806\nexport const a = 1\n',
      'scripts/b.mjs': '// voir #18060 puis #1806.\n',
      'notes/c.txt': '#1806\n',
      'src/d.ts': '// #18061\n',
    },
    message: 'socle',
  })
  try {
    assert.deepEqual(fichiersCitantTickets([1806], racine).sort(), ['scripts/b.mjs', 'src/a.ts'])
    assert.deepEqual(fichiersCitantTickets([4242], racine), [], 'aucun match : `git grep` sort en 1, la liste est vide')
    assert.deepEqual(fichiersCitantTickets([], racine), [])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

// Câblage des pannes sans cale git (#2114) : les `pannes` de l'appel atteignent le verdict.
test('jugerLeCommit : une panne de lecture git portée par `pannes` est un refus NOMMÉ', async () => {
  const { racine } = instanceDeDepot({ fichiers: { 'notes/a.md': '# a\n' }, message: 'socle' })
  try {
    const entree = { message: 'docs: a', dir: racine, today: '2026-09-28' }
    assert.equal(await jugerLeCommit({ ...entree, pannes: [] }), null, 'témoin : sans panne, silence')
    const refus = await jugerLeCommit({ ...entree, pannes: ['fatal: panne simulée'] })
    assert.match(refus?.reason ?? '', /⛔ lecture git indisponible : fatal: panne simulée/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
