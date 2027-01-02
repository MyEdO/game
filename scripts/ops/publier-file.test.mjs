// L'étape `file` du train : demande, courses, éjections, conflits et bornes.
import { refusDEnfileur } from '../guards/lib/fusionPr.mjs'
import { PLAFOND_RELANCES } from '../guards/lib/coursesCi.mjs'
import { REFUS_DE_FILE } from './fixtures/github-refus-file.mjs'
import { ENTREE_2495, JEUNE_2495, PR_2495 } from './fixtures/github-2495-file.mjs'
import test, { mock } from 'node:test'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { classer } from '../guards/lib/git/verdict.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { GENERATORS } from '../docs/build-all.mjs'
import { ligneDePublication } from './publicationDonnee.mjs'
import { RACINE, contexteDe } from './publierTrain.mjs'
import { BORNE_EJECTIONS, ETAPES, MOTIF_REPRISE, PERIODE_SONDE_MS, prDeRest } from './etapesDuTrain.mjs'
import { journalPush, REST } from './publierDeBanc.mjs'

const etapeFile = ETAPES.find((e) => e.nom === 'file')

const courseDeBrancheVerte = { headSha: 'ttttttttt', status: 'completed', conclusion: 'success', databaseId: 40, workflowName: 'CI' }

/** Le contexte de l'étape `file` : la PR lue (`prs` : ses lectures successives), les courses de branche et de file, les jobs rouges, et
 *  la réponse de la demande de fusion (`demande`, #2626). */
const ctxFile = ({ pr, prs = [pr], branche = [courseDeBrancheVerte], branches = [branche], file = [], fileAvant = [], files = [fileAvant, file], jobs = [], annules = [], motif = null, fusion = { disponible: true, valeur: { status: 0, stdout: '', stderr: '' } }, conflits = [], conclusion = { disponible: true, valeur: { status: 0, stdout: '', stderr: '' } }, demande = { ok: true, statut: 'enqueued' }, parents = ['m'.repeat(40), 'ttttttttt'], ancetres = [], fileTimeoutMin = 30 } = {}) => {
  const gestes = []
  const lignes = []
  let lectureDeBranche = 0
  let lectureDeFile = 0
  let lectureDePr = 0
  let ms = JEUNE_2495
  const sommeils = []
  const ctx = {
    racine: RACINE,
    branche: 'chantier/2178',
    options: { fileTimeoutMin },
    maintenant: () => ms,
    dormir: (pas) => { sommeils.push(pas); ms += pas },
    journaliser: (ligne) => { lignes.push(ligne) },
    tete: 'nnnnnnnnn',
    lirePr: () => {
      const lue = prs[Math.min(lectureDePr++, prs.length - 1)]
      return { ok: true, prs: lue ? [prDeRest(lue)] : [] }
    },
    coursesCi: () => ({ disponible: true, valeur: branches[Math.min(lectureDeBranche++, branches.length - 1)] }),
    coursesDeFile: () => ({ disponible: true, valeur: files[Math.min(lectureDeFile++, files.length - 1)] }),
    parentsDe: () => ({ ok: true, parents }),
    jobsEnEchec: (id) => { gestes.push(['jobs', id]); return { disponible: true, valeur: { rouges: jobs, annules, motif } } },
    demanderFusion: (p) => { gestes.push(['demander', p]); return demande },
    etatFileDePr: () => ({ ok: true, ...(gestes.some((g) => g[0] === 'demander') ? { statut: 'enqueued' } : {}) }),
    tronc: () => { gestes.push(['tronc']); return { disponible: true, sha: 'm'.repeat(40) } },
    fusionner: ({ message }) => { gestes.push(['fusionner', message]); return fusion },
    abandonnerFusion: () => { gestes.push(['abandonner']); return fusion },
    conclureFusionSansCiblesPures: (p) => { gestes.push(['conclure', p]); return conclusion },
    genCode: () => { gestes.push(['genCode']); return { status: 0, stderr: '' } },
    npm: () => ({ status: 0 }),
    generators: GENERATORS,
    questions: {
      commitsDeLaPlage: () => [{ sha: 'c'.repeat(40), message: 'feat(ops): refs #2178 — x' }],
      cheminsEnConflit: () => conflits,
      baseAuTronc: () => 'm'.repeat(40),
      cheminsSales: () => [],
      attributsDeFusion: () => new Map(),
      estAncetre: (a, d) => ({ disponible: true, valeur: a === d || ancetres.some(([x, y]) => x === a && y === d) }),
    },
  }
  return { ctx, gestes, lignes, sommeils }
}

for (const differe of [false, true]) test(`#2626 file conflit ${differe ? 'jugé après un calcul différé, sans demande' : 'visible avant armement'} : fusion canonique puis relance`, () => {
  const sale = REST({ mergeable_state: 'dirty' })
  const { ctx, gestes } = ctxFile({ prs: differe ? [REST({ mergeable_state: 'unknown' }), sale] : [sale], demande: { ok: false, raison: 'conflit calculé' } })
  const journal = journalPush()
  const vu = etapeFile.jouer(ctx, journal)
  assert.equal(vu.ok, true, vu.raison)
  assert.deepEqual(vu.relancer, ['push-branche', 'pr', 'file'])
  assert.deepEqual(gestes.map((g) => g[0]), ['tronc', 'fusionner'])
  assert.equal(journal.ejections, 1)
  assert.equal(journal.tete, ctx.tete)
})

const courseDeFileRouge = { headBranch: 'gh-readonly-queue/main/pr-7-abc', headSha: 'g'.repeat(40), status: 'completed', conclusion: 'failure', databaseId: 99, workflowName: 'CI' }

test('#2586 file : pas de trente secondes et dernier pas borné par l’échéance locale', () => {
  const { ctx, sommeils } = ctxFile({ pr: REST(), fileTimeoutMin: 65 / 60, branches: [[]] })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.indetermine, true)
  assert.deepEqual(sommeils, [30_000, 30_000, 5_000])
  assert.equal(vu.detail.attenteSecondes, 65)
})

for (const variante of ['redemande', 'plafond', 'courses illisibles']) test(`#2499 sortie de file sans course rouge : ${variante}`, () => {
  const { ctx, lignes } = ctxFile({ pr: REST() })
  let demandes = 0
  ctx.demanderFusion = () => (++demandes === 2 && variante === 'redemande')
    ? { ok: true, statut: 'merged', fusion: 'f'.repeat(40) }
    : { ok: true, statut: 'enqueued', compte: 'cgauche', entree: ENTREE_2495 }
  ctx.etatFileDePr = () => ({ ok: true, id: 'PR7', compte: 'cgauche' })
  if (variante === 'courses illisibles') ctx.coursesDeFile = () => ({ disponible: false, raison: 'HTTP 403' });
  {
    const journal = journalPush()
    const vu = etapeFile.jouer(ctx, journal)
    if (variante === 'redemande') {
      assert.equal(vu.ok, true)
      assert.equal(vu.detail.fusion, 'f'.repeat(40))
      assert.equal(demandes, 2)
      assert.equal(journal.ejections, 1)
      assert.ok(lignes.some((l) => /PR #7 sortie de la file sans course en échec.*nouvelle demande/.test(l)))
    } else if (variante === 'plafond') {
      assert.equal(vu.ok, false)
      assert.match(vu.raison, /sortie de la file sans course en échec.*au-delà de la borne/)
      assert.equal(demandes, BORNE_EJECTIONS + 1)
    } else {
      assert.equal(vu.indetermine, true)
      assert.equal(demandes, 1)
      assert.ok(lignes.some((l) => l.includes('courses de file illisibles : HTTP 403')))
      assert.ok(lignes.includes('[publier] file — PR #7 : courses de file illisibles : HTTP 403\n'))
    }
  }
})

test('file : une branche REST indisponible maintient la PR armée en attente', () => {
  const sha = PR_2495.headRefOid
  const api = mock.method(childProcess, 'spawnSync', (executable, args) => {
    assert.equal(executable, 'gh')
    const route = `repos/${DEPOT}/actions/workflows/ci.yml/runs`
    if (args[1] === `${route}?event=merge_group&exclude_pull_requests=true&per_page=30&page=1`)
      return { status: 0, stdout: '{"total_count":0,"workflow_runs":[]}', stderr: '' }
    assert.deepEqual(args, ['api', `${route}?head_sha=${sha}&exclude_pull_requests=true&per_page=30&page=1`])
    return { status: 1, stdout: '{"message":"Resource not accessible"}', stderr: 'gh: Resource not accessible (HTTP 403)' }
  })
  syncBuiltinESMExports()
  try {
    const reel = contexteDe({ racine: RACINE, branche: 'chantier/2499', options: {}, journaliser: () => {}, fdLog: 'ignore' })
    const { ctx, gestes, lignes } = ctxFile({ pr: REST({ head: { sha } }), fileTimeoutMin: 1 / 60 })
    ctx.etatFileDePr = () => ({ ok: true, statut: 'armed' })
    ctx.coursesCi = reel.coursesCi
    ctx.coursesDeFile = reel.coursesDeFile
    const vu = etapeFile.jouer(ctx, { ...journalPush(), tete: sha })
    assert.equal(vu.indetermine, true)
    assert.equal(vu.detail.fusion, undefined)
    assert.ok(lignes.some((l) => l.includes('course de la branche illisible : gh: Resource not accessible (HTTP 403)')))
    assert.ok(gestes.every(([geste]) => geste !== 'demander'))
    assert.ok(api.mock.callCount() >= 1)
  } finally { api.mock.restore(); syncBuiltinESMExports() }
})

test('#2499 train composé : entrée jeune puis absence de groupe nommée sans nouvelle demande', () => {
  const sha = PR_2495.headRefOid
  let horloge = JEUNE_2495, lectures = 0, demandes = 0
  const api = mock.method(childProcess, 'spawnSync', (executable, args, options) => {
    assert.equal(executable, 'gh')
    if (args.includes('graphql')) {
      const payload = JSON.parse(options.input)
      assert.ok(!payload.query.startsWith('mutation'))
      const data = { repository: { pullRequest: { ...PR_2495, id: 'PR7', merged: false,
        mergeCommit: null, mergeQueueEntry: ENTREE_2495 } }, viewer: { login: 'cgauche' } }
      if (lectures++ === 2) horloge += 10 * 60_000
      return { status: 0, stdout: JSON.stringify({ data }), stderr: '' }
    }
    assert.ok(!args.includes('PUT'))
    assert.ok(args.some((a) => a.includes(`head_sha=${ENTREE_2495.headCommit.oid}`)))
    return { status: 0, stdout: readFileSync(new URL('./fixtures/github-2495-absence.json', import.meta.url), 'utf8'), stderr: '' }
  })
  syncBuiltinESMExports()
  try {
    const reel = contexteDe({ racine: RACINE, branche: 'chantier/2499', options: {}, journaliser: () => {}, fdLog: 'ignore', maintenant: () => horloge, env: {} })
    const { ctx } = ctxFile({ pr: REST({ head: { sha } }), branche: [{ ...courseDeBrancheVerte, headSha: sha }], fileTimeoutMin: 30 })
    ctx.demanderFusion = (p) => { demandes++; return reel.demanderFusion(p) }
    ctx.etatFileDePr = reel.etatFileDePr
    const vu = etapeFile.jouer(ctx, { ...journalPush(), tete: sha })
    assert.equal(vu.ok, false)
    assert.match(vu.raison, /PR #7.*REFUSÉE.*cgauche.*aucun run CI merge_group/)
    assert.match(vu.raison, /retirer cette entrée/)
    assert.equal(vu.detail.compte, 'cgauche')
    assert.equal(demandes, 0)
    assert.ok(lectures >= 4)
  } finally { api.mock.restore(); syncBuiltinESMExports() }
})

for (const cas of [
  'fusion', 'déjà armée', 'reprise en vol', 'courses illisibles', 'parents illisibles', 'refus du PUT',
  'tête changée avant le PUT', 'tête changée après le PUT', 'course rouge immédiate', 'course annulée',
]) {
  test(`#5234 file distante : ${cas} via REST avec le proxy qui refuse GraphQL`, () => {
    const sha = PR_2495.headRefOid
    const commitDeFusion = 'f'.repeat(40)
    const pr = REST({ head: { sha }, merged: false, auto_merge: null })
    const fusionnee = { ...pr, state: 'closed', merged: true, merge_commit_sha: commitDeFusion }
    const dejaArmee = { ...pr, auto_merge: { enabled_at: '2026-11-28T16:00:00Z', enabled_by: { login: 'cgauche' } } }
    const divergente = { ...pr, head: { sha: 'b'.repeat(40) } }
    const lu = (stdout) => ({ status: 0, stdout: JSON.stringify(stdout), stderr: '' })
    const refus = (stderr) => ({ status: 1, stdout: '', stderr })
    const lectures = {
      fusion: [pr, pr, pr, pr, fusionnee],
      'déjà armée': [dejaArmee, pr, fusionnee],
      'reprise en vol': [pr, pr, fusionnee],
      'courses illisibles': [pr, pr, fusionnee],
      'parents illisibles': [pr, pr],
      'refus du PUT': [pr, pr],
      'tête changée avant le PUT': [pr, divergente],
      'tête changée après le PUT': [pr, pr, divergente],
      'course rouge immédiate': [pr, pr, pr],
      'course annulée': [pr, pr, pr, pr, pr, pr, fusionnee],
    }[cas]
    const gestes = []
    const route = `repos/${DEPOT}/pulls/7`
    const api = mock.method(childProcess, 'spawnSync', (executable, args) => {
      assert.equal(executable, 'gh')
      if (args.includes('graphql') || args[0] === 'pr') return refus('gh: GitHub GraphQL is not available from Claude Code sessions')
      if (args.includes('PUT')) {
        assert.deepEqual(args, ['api', '-X', 'PUT', `${route}/ccr/auto_merge`])
        gestes.push('PUT')
        return ['refus du PUT', 'reprise en vol', 'courses illisibles', 'parents illisibles'].includes(cas)
          ? refus('gh: auto-merge indisponible') : lu({ enabled: true, merge_method: 'merge' })
      }
      assert.deepEqual(args, ['api', route])
      assert.ok(lectures.length, 'lecture REST supplémentaire')
      gestes.push('GET')
      return lu(lectures.shift())
    })
    syncBuiltinESMExports()
    try {
      const reel = contexteDe({
        racine: RACINE, branche: 'chantier/5234', options: {}, journaliser: () => {}, fdLog: 'ignore',
        env: { CLAUDE_CODE_REMOTE: 'true' },
      })
      const course = {
        headBranch: 'gh-readonly-queue/main/pr-7-abc', headSha: 'c'.repeat(40), status: 'completed',
        conclusion: cas === 'course annulée' ? 'cancelled' : 'failure', databaseId: 99, workflowName: 'CI',
      }
      const ancienne = { ...course, databaseId: 98 }
      const enVol = { ...course, status: 'in_progress', conclusion: null }
      const files = {
        fusion: [[ancienne]],
        'reprise en vol': [[enVol, ancienne]],
        'parents illisibles': [[enVol]],
        'course annulée': [[], [], [course]],
      }[cas] ?? [[]]
      const { ctx, lignes } = ctxFile({
        pr, branche: [{ ...courseDeBrancheVerte, headSha: sha }],
        files, parents: ['m'.repeat(40), sha], jobs: cas === 'course rouge immédiate' ? ['suite'] : [],
        fileTimeoutMin: ['course rouge immédiate', 'parents illisibles'].includes(cas) ? 0.002 : 30,
      })
      if (cas === 'course rouge immédiate')
        ctx.coursesDeFile = () => ({ disponible: true, valeur: gestes.includes('PUT') ? [course, ancienne] : [ancienne] })
      if (cas === 'courses illisibles')
        ctx.coursesDeFile = () => ({ disponible: false, raison: 'lecture des courses refusée' })
      if (cas === 'parents illisibles')
        ctx.parentsDe = () => ({ ok: false, raison: 'lecture des parents refusée' })
      ctx.demanderFusion = reel.demanderFusion
      ctx.etatFileDePr = reel.etatFileDePr
      const journal = { ...journalPush(), tete: sha }
      const vu = etapeFile.jouer(ctx, journal)
      assert.equal(journal.ejections ?? 0, cas === 'course annulée' ? 1 : 0)
      if (cas === 'parents illisibles') {
        assert.deepEqual(gestes, ['GET'])
        assert.equal(vu.indetermine, true)
        assert.ok(lignes.some((ligne) => ligne.includes('parents du groupe illisibles avant la demande : lecture des parents refusée')), lignes.join(''))
        return
      }
      if (['fusion', 'déjà armée', 'reprise en vol', 'courses illisibles', 'course annulée'].includes(cas)) {
        assert.equal(vu.ok, true, vu.raison)
        assert.equal(vu.detail.fusion, commitDeFusion)
        const observation = {
          'reprise en vol': 'course de file en-vol',
          'courses illisibles': 'courses de file illisibles avant la demande : lecture des courses refusée',
        }[cas] ?? 'course de file absente'
        assert.ok(lignes.some((ligne) => ligne.includes(observation)), lignes.join(''))
      } else {
        assert.equal(vu.ok, false)
        const motif = {
          'refus du PUT': /auto-merge indisponible/,
          'tête changée avant le PUT': /tête de PR changée/,
          'tête changée après le PUT': /tête de PR changée/,
          'course rouge immédiate': /éjectée par la course .*\/runs\/99.*jobs rouges : suite/,
        }[cas]
        assert.match(vu.raison, motif)
      }
      const attendus = {
        fusion: ['GET', 'GET', 'PUT', 'GET', 'GET', 'GET'],
        'déjà armée': ['GET', 'GET', 'GET'],
        'reprise en vol': ['GET', 'GET', 'GET'],
        'courses illisibles': ['GET', 'GET', 'GET'],
        'refus du PUT': ['GET', 'GET', 'PUT'],
        'tête changée avant le PUT': ['GET', 'GET'],
        'tête changée après le PUT': ['GET', 'GET', 'PUT', 'GET'],
        'course rouge immédiate': ['GET', 'GET', 'PUT', 'GET'],
        'course annulée': ['GET', 'GET', 'PUT', 'GET', 'GET', 'GET', 'GET', 'PUT', 'GET'],
      }[cas]
      assert.deepEqual(gestes, attendus)
    } finally { api.mock.restore(); syncBuiltinESMExports() }
  })
}

test('file : une PR FUSIONNÉE rend vert, avec le commit de fusion et le temps d’ATTENTE', () => {
  const { ctx } = ctxFile({ pr: REST({ state: 'closed', merged_at: 'x', merge_commit_sha: 'f'.repeat(40) }) })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, true)
  assert.deepEqual([vu.detail.pr, vu.detail.fusion], [7, 'f'.repeat(40)])
  assert.equal(typeof vu.detail.attenteSecondes, 'number', 'le temps d’attente de GitHub se compte à part du temps machine locale')
})

test('file : une course de BRANCHE rouge — aucune demande de fusion, et le train la NOMME par ses jobs rouges', () => {
  const { ctx, gestes } = ctxFile({ pr: REST(), jobs: ['suite'], branche: [{ headSha: 'ttttttttt', status: 'completed', conclusion: 'failure', databaseId: 41, workflowName: 'CI' }] })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, false)
  assert.ok(vu.raison.includes(`course CI rouge de la branche sur ttttttttt (jobs rouges : suite) — la PR #7 n’entre pas dans la file : https://github.com/${DEPOT}/actions/runs/41`), vu.raison)
  assert.deepEqual(gestes, [['jobs', 41]], 'aucune demande de fusion')
})

for (const issue of ['verte', 'rouge']) test(`#5103 file : course de BRANCHE en vol puis ${issue} — ${issue === 'verte' ? 'une seule demande, après le vert, sur la tête' : 'aucune demande'}`, () => {
  const enVol = { headSha: 'ttttttttt', status: 'in_progress', conclusion: null, databaseId: 41, workflowName: 'CI' }
  const fin = { ...enVol, status: 'completed', conclusion: issue === 'verte' ? 'success' : 'failure' }
  const { ctx, gestes } = ctxFile({ pr: REST(), branches: [[enVol], [enVol], [fin]], demande: { ok: true, statut: 'merged', fusion: 'f'.repeat(40) } })
  const lire = ctx.coursesCi
  ctx.coursesCi = (sha) => { const vu = lire(sha); gestes.push(['branche', vu.valeur[0].status]); return vu }
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, issue === 'verte', vu.raison)
  const lus = gestes.filter((g) => g[0] !== 'jobs').map((g) => (g[0] === 'demander' ? ['demander', g[1].sha] : g))
  assert.deepEqual(lus, [['branche', 'in_progress'], ['branche', 'in_progress'], ['branche', 'completed'], ...(issue === 'verte' ? [['demander', journalPush().tete]] : [])])
  if (issue === 'rouge') assert.match(vu.raison, /course CI rouge de la branche sur ttttttttt.*n’entre pas dans la file/)
})

test('#5037 file : fusionnabilité pas encore jugée par GitHub — aucune demande avant le jugement', () => {
  const { ctx, gestes, lignes } = ctxFile({ prs: [REST({ mergeable_state: 'unknown' }), REST({ mergeable_state: undefined }), REST()], demande: { ok: true, statut: 'merged', fusion: 'f'.repeat(40) } })
  const lire = ctx.lirePr
  ctx.lirePr = () => { const vu = lire(); gestes.push(['pr', vu.prs[0].conflit]); return vu }
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, true, vu.raison)
  assert.deepEqual(gestes.filter((g) => g[0] !== 'jobs').map((g) => g[0] === 'demander' ? ['demander'] : g), [['pr', null], ['pr', null], ['pr', false], ['demander']])
  assert.equal(lignes.filter((l) => l.includes('fusionnabilité pas encore jugée')).length, 2)
})

const courseDeBrancheAnnulee = (attempt) =>({ headSha: 'ttttttttt', status: 'completed', conclusion: 'failure', databaseId: 41, attempt, workflowName: 'CI' })

const MOTIF_RUNNER = 'The job was not acquired by Runner of type hosted even after multiple attempts'

test('#2392 file : une course de BRANCHE ANNULÉE (aucun job rouge) sous le plafond VEILLE, la dit, puis sa relance VERTE se demande', () => {
  const { ctx, gestes, lignes } = ctxFile({
    pr: REST(), annules: ['docs', 'suite 1/3'], motif: MOTIF_RUNNER,
    branches: [[courseDeBrancheAnnulee(1)], [{ ...courseDeBrancheVerte, databaseId: 41, attempt: 2 }]],
    demande: { ok: true, statut: 'merged', fusion: 'f'.repeat(40) },
  })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.deepEqual([vu.ok, vu.detail.fusion], [true, 'f'.repeat(40)])
  assert.ok(lignes.includes(`[publier] file — course CI annulee de la branche sur ttttttttt (jobs annulés : docs, suite 1/3 ; motif : ${MOTIF_RUNNER}), essai 1/${PLAFOND_RELANCES} : https://github.com/${DEPOT}/actions/runs/41\n`), lignes.join(''))
  assert.deepEqual(gestes.map((g) => g[0]), ['jobs', 'demander'])
})

test(`#2392 file : une course de BRANCHE ANNULÉE à son ${PLAFOND_RELANCES}ᵉ essai est ROUGE, avec le geste humain`, () => {
  const { ctx, gestes } = ctxFile({ pr: REST(), annules: ['docs'], branche: [courseDeBrancheAnnulee(PLAFOND_RELANCES)] })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, false)
  assert.equal(vu.raison, `course CI annulee de la branche sur ttttttttt (jobs annulés : docs), essai ${PLAFOND_RELANCES}/${PLAFOND_RELANCES} — \`gh run rerun 41 --failed\` puis \`npm run ops:publier -- --reprendre\` — la PR #7 n’entre pas dans la file : https://github.com/${DEPOT}/actions/runs/41`)
  assert.deepEqual(gestes.map((g) => g[0]), ['jobs'], 'aucune demande de fusion')
})

test('#2392 file : la demande journalise le COMPTE qui la porte, une fois ; une PR déjà en file le dit « constaté »', () => {
  for (const [demande, ligne] of [
    [{ ok: true, statut: 'merged', fusion: 'f'.repeat(40), compte: 'cgauche' }, '[publier] file — demande de fusion sous le compte « cgauche »\n'],
    [{ ok: true, statut: 'enqueued', deja: true, compte: 'cgauche' }, '[publier] file — déjà en file, constaté sous le compte « cgauche »\n'],
  ]) {
    const { ctx, lignes } = ctxFile({ pr: REST(), demande })
    let lectures = 0
    ctx.etatFileDePr = () => lectures++ === 0 ? { ok: true } : { ok: true, statut: 'merged', fusion: 'f'.repeat(40) }
    const vu = etapeFile.jouer(ctx, journalPush())
    assert.deepEqual(lignes.filter((l) => l.includes('compte')), [ligne])
    assert.equal(vu.detail.compte, 'cgauche', 'l’issue de l’étape porte le compte')
  }
})

test('#2392 file : un refus d’enfileur nomme le COMPTE et le geste humain sur sa PREMIÈRE ligne', () => {
  const raison = `${refusDEnfileur({ depot: DEPOT, numero: 7, compte: 'gaucheclement', message: REFUS_DE_FILE.concatene })} (repli GraphQL : HTTP 403)`
  const { ctx } = ctxFile({ pr: REST(), demande: { ok: false, raison, compte: 'gaucheclement' } })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.raison, `demande de fusion de la PR #7 REFUSÉE sous le compte « gaucheclement » : ${raison}`)
  assert.deepEqual(vu.detail.pr, 7)
  assert.equal(vu.detail.compte, 'gaucheclement')
  assert.equal(ligneDePublication({ etat: 'rouge', etape: 'file', raison: vu.raison }, 't'), `PUBLICATION: rouge file — ${vu.raison}`)
})

test('file : tête non armée → armement sur la tête jugée ; fusion confirmée rend vert', () => {
  const { ctx, gestes } = ctxFile({ pr: REST(), demande: { ok: true, statut: 'merged', fusion: 'f'.repeat(40) } })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.deepEqual([vu.ok, vu.detail.pr, vu.detail.fusion], [true, 7, 'f'.repeat(40)])
  assert.deepEqual(gestes, [['demander', { numero: 7, sha: 'ttttttttt' }]])
})

test('#2626 file : une PR déjà armée est seulement observée jusqu’à fusion', () => {
  const { ctx, gestes, lignes, sommeils } = ctxFile({ pr: REST() })
  let lectures = 0
  ctx.etatFileDePr = () => ++lectures === 1 ? { ok: true, statut: 'armed' } : { ok: true, statut: 'merged', fusion: 'f'.repeat(40) }
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.detail.fusion, 'f'.repeat(40))
  assert.equal(gestes.length, 0)
  assert.deepEqual(sommeils, [PERIODE_SONDE_MS])
  assert.ok(lignes.some((s) => s.includes('armée, GitHub attend les checks')))
})

test('file : demande REFUSÉE sur une PR relue sans conflit : rouge nommé sans nouvelle demande', () => {
  const refus = ctxFile({ pr: REST(), demande: { ok: false, raison: 'HTTP 403 : Resource not accessible' } })
  assert.equal(etapeFile.jouer(refus.ctx, journalPush()).raison, 'demande de fusion de la PR #7 REFUSÉE : HTTP 403 : Resource not accessible')
  assert.deepEqual(refus.gestes.map((g) => g[0]), ['demander'])
})

// #2525
const REFUS_POUR_CONFLIT = { ok: false, raison: REFUS_DE_FILE.concatene }

const ECHEC_POUR_CONFLIT = { ok: false, raison: 'Pull request has merge conflicts' }

test('file #2525 : une demande REFUSÉE ou en ÉCHEC, sur une PR relue en CONFLIT, se REPREND : fusion d’origin/main, relance, aucune nouvelle demande', () => {
  for (const demande of [REFUS_POUR_CONFLIT, ECHEC_POUR_CONFLIT]) {
    const { ctx, gestes } = ctxFile({ prs: [REST(), REST({ mergeable_state: 'dirty' })], demande })
    const journal = journalPush()
    const vu = etapeFile.jouer(ctx, journal)
    assert.deepEqual([vu.ok, vu.relancer], [true, ['push-branche', 'pr', 'file']], vu.raison)
    assert.deepEqual(gestes.map((g) => g[0]), ['demander', 'tronc', 'fusionner'])
    assert.match(vu.dit, /^PR #7 en CONFLIT avec la base — origin\/main fusionné/)
    assert.equal(journal.ejections, 1)
  }
})

test('file #2525 : après un refus, une PR dont le conflit n’est pas jugé (`unknown`) s’ATTEND, puis son verdict tranche', () => {
  {
    const inconnue = REST({ mergeable_state: 'unknown' })
    const reprise = ctxFile({ prs: [REST(), inconnue, inconnue, REST({ mergeable_state: 'dirty' })], demande: REFUS_POUR_CONFLIT })
    const vu = etapeFile.jouer(reprise.ctx, journalPush())
    assert.deepEqual([vu.ok, vu.relancer], [true, ['push-branche', 'pr', 'file']], vu.raison)
    assert.deepEqual(reprise.gestes.map((g) => g[0]), ['demander', 'tronc', 'fusionner'])
    assert.equal(reprise.lignes.filter((l) => l.includes('demande refusée, conflit avec la base pas encore jugé')).length, 2)
    const propre = ctxFile({ prs: [REST(), inconnue, REST()], demande: REFUS_POUR_CONFLIT })
    assert.equal(etapeFile.jouer(propre.ctx, journalPush()).raison, `demande de fusion de la PR #7 REFUSÉE : ${REFUS_DE_FILE.concatene}`)
    assert.deepEqual(propre.gestes.map((g) => g[0]), ['demander'])
    const borne = ctxFile({ prs: [REST(), inconnue], demande: REFUS_POUR_CONFLIT, fileTimeoutMin: 0.002 })
    const fin = etapeFile.jouer(borne.ctx, journalPush())
    assert.deepEqual([fin.ok, fin.raison], [false, `demande de fusion de la PR #7 REFUSÉE : ${REFUS_DE_FILE.concatene}`])
    assert.deepEqual(borne.gestes.map((g) => g[0]), ['demander'], 'jamais de nouvelle demande tant que le refus est posé')
  }
})

test('#2626 file : observation divergente refuse sans armer', () => {
  const { ctx, gestes } = ctxFile({ pr: REST() })
  ctx.etatFileDePr = () => ({ ok: false, raison: 'tête de PR changée' })
  assert.match(etapeFile.jouer(ctx, journalPush()).raison, /tête de PR changée/)
  assert.equal(gestes.length, 0)
})

test('file : une course de file rouge sur un GROUPE (G^1 hors d’origin/main) n’est PAS une éjection de la PR — ni rouge, ni reprise : on attend dans la borne', () => {
  for (const jobs of [['suite'], ['docs']]) {
    const { ctx, gestes } = ctxFile({ pr: REST(), file: [courseDeFileRouge], jobs, parents: ['p'.repeat(40), 'ttttttttt'], fileTimeoutMin: 0.002 })
    const vu = etapeFile.jouer(ctx, journalPush())
    assert.equal(vu.indetermine, true, `jobs=${jobs}`)
    assert.ok(!gestes.some((g) => g[0] === 'fusionner'), `jobs=${jobs} : ${JSON.stringify(gestes)}`)
  }
})

test('file #3412 : une course de file rouge dont G^1 est ANCÊTRE d’origin/main est attribuée à la PR : un rouge NOMMÉ, ses jobs et son URL, sans fusion d’origin/main ni relance', () => {
  for (const jobs of [['suite'], ['docs']]) {
    const { ctx, gestes } = ctxFile({ pr: REST(), file: [courseDeFileRouge], jobs, parents: ['p'.repeat(40), 'ttttttttt'], ancetres: [['p'.repeat(40), 'm'.repeat(40)]] })
    const journal = journalPush()
    const vu = etapeFile.jouer(ctx, journal)
    assert.deepEqual([vu.ok, vu.relancer], [false, undefined], `jobs=${jobs}`)
    assert.equal(vu.raison, `PR #7 éjectée par la course https://github.com/${DEPOT}/actions/runs/99 — jobs rouges : ${jobs[0]}`)
    assert.deepEqual(gestes.map((g) => g[0]), ['demander', 'jobs', 'tronc'])
    assert.equal(journal.ejections ?? 0, 0)
  }
})

test('file #4197 : une PR éjectée dont la course de file attribuée est EN VOL avec un job déjà rouge est un rouge NOMMÉ, sans nouvelle demande ; sans job rouge, elle se redemande', () => {
  const enVol = { ...courseDeFileRouge, status: 'in_progress', conclusion: null }
  for (const jobs of [['suite'], []]) {
    const { ctx, gestes } = ctxFile({ pr: REST(), file: [enVol], jobs, parents: ['p'.repeat(40), 'ttttttttt'], ancetres: [['p'.repeat(40), 'm'.repeat(40)]] })
    let demandes = 0
    ctx.demanderFusion = () => (++demandes === 2 ? { ok: true, statut: 'merged', fusion: 'f'.repeat(40) } : { ok: true, statut: 'enqueued', compte: 'cgauche', entree: ENTREE_2495 })
    ctx.etatFileDePr = () => ({ ok: true, id: 'PR7', compte: 'cgauche' })
    const journal = journalPush()
    const vu = etapeFile.jouer(ctx, journal)
    if (jobs.length) {
      assert.equal(vu.ok, false)
      assert.equal(vu.raison, `PR #7 éjectée par la course https://github.com/${DEPOT}/actions/runs/99 — jobs rouges : suite`)
      assert.deepEqual([demandes, journal.ejections ?? 0], [1, 0])
    } else {
      assert.equal(vu.ok, true, vu.raison)
      assert.deepEqual([demandes, journal.ejections], [2, 1])
    }
    assert.ok(!gestes.some((g) => g[0] === 'fusionner'))
  }
})

test('file : une course de file rouge attribuée dont les jobs sont ILLISIBLES est un rouge NOMMÉ, sans fusion', () => {
  const { ctx, gestes } = ctxFile({ pr: REST(), file: [courseDeFileRouge], parents: ['p'.repeat(40), 'ttttttttt'], ancetres: [['p'.repeat(40), 'm'.repeat(40)]] })
  ctx.jobsEnEchec = (id) => { gestes.push(['jobs', id]); return { disponible: false, raison: 'HTTP 502' } }
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, false)
  assert.equal(vu.raison, `PR #7 éjectée par la course https://github.com/${DEPOT}/actions/runs/99 ; jobs illisibles : HTTP 502`)
  assert.deepEqual(gestes.map((g) => g[0]), ['demander', 'jobs', 'tronc'])
})

test('file : une PR relue sur un ANCÊTRE de la tête publiée (push pas encore vu) attend dans la borne ; sur une autre histoire, « push hors du train »', () => {
  const pr = REST({ head: { sha: 'aaaaaaaaa' } })
  const vue = ctxFile({ pr, ancetres: [['aaaaaaaaa', 'ttttttttt']], fileTimeoutMin: 0.002 })
  const attente = etapeFile.jouer(vue.ctx, journalPush())
  assert.equal(attente.indetermine, true)
  assert.deepEqual(vue.gestes, [], 'aucune demande de fusion tant que GitHub n’a pas vu la tête')
  const autre = ctxFile({ pr })
  assert.match(etapeFile.jouer(autre.ctx, journalPush()).raison, /un push hors du train/)
})

test('#2392 file : une course de file ANNULÉE se REDEMANDE sur la même tête, sans fusion d’origin/main ; la vieille course, écartée, n’éjecte plus', () => {
  const { ctx, gestes, lignes } = ctxFile({ pr: REST(), files: [[], [courseDeFileRouge]], annules: ['docs', 'suite 1/3'], parents: ['p'.repeat(40), 'ttttttttt'], ancetres: [['p'.repeat(40), 'm'.repeat(40)]], fileTimeoutMin: 0.002 })
  const journal = journalPush()
  ctx.etatFileDePr = () => ({ ok: true })
  const vu = etapeFile.jouer(ctx, journal)
  assert.equal(vu.indetermine, true, 'la nouvelle demande attend sa course dans la borne')
  assert.deepEqual(gestes.map((g) => g[0]), ['demander', 'jobs', 'tronc', 'demander'])
  assert.equal(journal.ejections, 1)
  assert.ok(lignes.includes(`[publier] file — PR #7 éjectée par la course https://github.com/${DEPOT}/actions/runs/99 ANNULÉE — jobs annulés : docs, suite 1/3 : nouvelle demande de fusion sur ttttttttt\n`), lignes.join(''))
  assert.ok(lignes.includes('[publier] file — PR #7 : course de file absente\n'), 'la course 99, terminée avant la 2ᵉ demande, ne la juge pas')
})

test(`#2392 file : une course de file ANNULÉE au-delà de la borne (${BORNE_EJECTIONS}) est ROUGE et nommée`, () => {
  const neuve = { ...courseDeFileRouge, databaseId: 100 }
  const { ctx, gestes } = ctxFile({ pr: REST(), files: [[], [courseDeFileRouge], [courseDeFileRouge], [neuve, courseDeFileRouge]], annules: ['docs'], parents: ['p'.repeat(40), 'ttttttttt'], ancetres: [['p'.repeat(40), 'm'.repeat(40)]] })
  ctx.etatFileDePr = () => ({ ok: true })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, false)
  assert.equal(vu.raison, `PR #7 éjectée par la course https://github.com/${DEPOT}/actions/runs/100 ANNULÉE — jobs annulés : docs — reprise une 2ᵉ fois, au-delà de la borne (${BORNE_EJECTIONS})`)
  assert.deepEqual(gestes.map((g) => g[0]), ['demander', 'jobs', 'tronc', 'demander', 'jobs', 'tronc'], 'aucune fusion')
})

test('file #2525 : une PR en CONFLIT avant la demande — reprise BORNÉE sans demande, même course de branche en vol : FUSION d’origin/main (jamais rebase), relance push → pr → file', () => {
  const enVol = { headSha: 'ttttttttt', status: 'in_progress', conclusion: null, databaseId: 40, workflowName: 'CI' }
  for (const branche of [[courseDeBrancheVerte], [enVol]]) {
    const { ctx, gestes } = ctxFile({ pr: REST({ mergeable_state: 'dirty' }), branche, fileTimeoutMin: 0.002 })
    const journal = journalPush()
    const vu = etapeFile.jouer(ctx, journal)
    assert.equal(vu.ok, true, vu.raison)
    assert.deepEqual(vu.relancer, ['push-branche', 'pr', 'file'])
    const lectures = branche[0] === enVol ? ['jobs'] : []
    assert.deepEqual(gestes.map((g) => g[0]), [...lectures, 'tronc', 'fusionner'], 'aucune demande de fusion')
    assert.match(gestes.at(-1)[1], /^chore\(merge\): refs #2178 — fusion de origin\/main dans chantier\/2178\n/)
    assert.ok(gestes.at(-1)[1].includes(MOTIF_REPRISE))
    assert.deepEqual([journal.ejections, journal.tete], [1, 'nnnnnnnnn'])
  }
})

test(`file : une reprise au-delà de la borne (${BORNE_EJECTIONS}) est rouge, sans fusion ni demande`, () => {
  const { ctx, gestes } = ctxFile({ pr: REST({ mergeable_state: 'dirty' }), fileTimeoutMin: 0.002 })
  const vu = etapeFile.jouer(ctx, { ...journalPush(), ejections: BORNE_EJECTIONS })
  assert.equal(vu.ok, false)
  assert.equal(vu.raison, 'PR #7 en CONFLIT avec la base — reprise une 2ᵉ fois, au-delà de la borne (1) : la cause n’est pas le tronc')
  assert.deepEqual(gestes, [])
})

test('file : une fusion en CONFLIT résiduel, un STOCK sous pilote compris, est ABANDONNÉE et nomme ses fichiers — la main à l’humain, puis `--reprendre`', () => {
  const stdout = `${'note stdout\n'.repeat(50)}cause stdout tardive\n`
  const stderr = `${'note stderr\n'.repeat(50)}cause stderr tardive\n`
  const refus = classer({ status: 17, stdout, stderr })
  const stock = 'scripts/guards/balayages-non-resolus-stock.json'
  const { ctx, gestes } = ctxFile({ pr: REST({ mergeable_state: 'dirty' }), fusion: refus, conflits: [stock] })
  const journal = journalPush()
  const vu = etapeFile.jouer(ctx, journal)
  assert.equal(vu.ok, false)
  assert.ok(vu.raison.includes(`fusion de origin/main REFUSÉE (CONFLIT, abandonnée) — fichiers :\n    ${stock}\n`), vu.raison)
  assert.ok(vu.raison.includes(stdout))
  assert.ok(vu.raison.includes(stderr))
  assert.match(vu.raison, /refus \(status 17\)/)
  assert.deepEqual(gestes.map((g) => g[0]), ['tronc', 'fusionner', 'abandonner'])
  assert.equal(journal.ejections, 0)
})

// #2203
test('file : une fusion dont TOUS les conflits sont des cibles PURES se CONCLUT en les retirant de l’index, puis reprend au push', () => {
  const refus = { disponible: true, valeur: { status: 1, stdout: 'CONFLICT (content)', stderr: '' } }
  const conflits = ['docs/systemes.md', 'src/data/schemas/icones.generated.ts']
  const { ctx, gestes } = ctxFile({ pr: REST({ mergeable_state: 'dirty' }), fusion: refus, conflits })
  const journal = journalPush()
  const vu = etapeFile.jouer(ctx, journal)
  assert.deepEqual([vu.ok, vu.relancer], [true, ['push-branche', 'pr', 'file']], vu.raison)
  assert.deepEqual(gestes.map((g) => g[0]), ['tronc', 'fusionner', 'conclure', 'genCode'])
  assert.equal(gestes[3][0], 'genCode', 'post-merge ne joue pas sur un `git commit` : les cibles de code se produisent ici')
  assert.deepEqual(gestes[2][1], { chemins: conflits, message: gestes[1][1] })
  assert.equal(journal.ejections, 1)
})

// #2203
test('file : un conflit MIXTE (une cible pure ET un manuscrit) n’est jamais conclu — la fusion est abandonnée', () => {
  const stdout = `${'note stdout\n'.repeat(50)}cause stdout mixte tardive\n`
  const stderr = `${'note stderr\n'.repeat(50)}cause stderr mixte tardive\n`
  const refus = classer({ status: 17, stdout, stderr })
  const { ctx, gestes } = ctxFile({ pr: REST({ mergeable_state: 'dirty' }), fusion: refus, conflits: ['docs/systemes.md', 'src/a.ts'] })
  const vu = etapeFile.jouer(ctx, journalPush())
  assert.equal(vu.ok, false)
  assert.ok(vu.raison.includes(stdout))
  assert.ok(vu.raison.includes(stderr))
  assert.match(vu.raison, /refus \(status 17\)/)
  assert.ok(vu.raison.includes('docs/systemes.md'))
  assert.ok(vu.raison.includes('src/a.ts'))
  assert.match(vu.raison, /CONFLIT, abandonnée/)
  assert.deepEqual(gestes.map((g) => g[0]), ['tronc', 'fusionner', 'abandonner'])
})

test('file : la tête de la PR a CHANGÉ hors du train — rouge nommé', () => {
  const { ctx } = ctxFile({ pr: REST({ head: { sha: 'autre' } }) })
  assert.match(etapeFile.jouer(ctx, journalPush()).raison, /la PR #7 porte autre, pas la tête publiée ttttttttt/)
})

test('file : la borne ÉCOULÉE rend INDÉTERMINÉ, jamais un vert — et le dit', () => {
  const { ctx } = ctxFile({ pr: REST() })
  const vu = etapeFile.jouer({ ...ctx, options: { fileTimeoutMin: 0 }, lirePr: () => assert.fail('borne écoulée : aucune lecture') }, journalPush())
  assert.equal(vu.indetermine, true)
  assert.match(vu.raison, /aucune fusion en 0 min pour ttttttttt/)
})
