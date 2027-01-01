// Les étapes du train : push de la branche, PR, tronc, préflight et pilotage.
import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { numerosCites } from '../guards/lib/fermetures.mjs'
import { classer, refusDeGit, sortieDe } from '../guards/lib/git/verdict.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { pousser } from '../guards/lib/git/ecriture.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { sousGitFeint } from '../guards/lib/depotGabarit.mjs'
import { GENERATORS } from '../docs/build-all.mjs'
import { journalVide } from './publicationDonnee.mjs'
import { RACINE, contexteDe } from './publierTrain.mjs'
import {
  ETAPES,
  corpsDePilotage,
  courseDeFile,
  etatDeLaPr,
  marquePublication,
  prDeLaBranche,
  prDeRest,
  refusDeBranche,
  titreDeCommit,
  titreDePr,
} from './etapesDuTrain.mjs'
import { journalPush, REST } from './publierDeBanc.mjs'

const PILOTAGE = {
  numero: '1736',
  base: 'b'.repeat(40),
  tete: 'a'.repeat(40),
  fusion: 'f'.repeat(40),
  commits: [{ sha: 'c'.repeat(40), message: 'feat(ops): corrige #1736 — le train\n\ncorps' }],
  file: { pr: 42, fusion: 'f'.repeat(40), attenteSecondes: 312.5 },
  ferme: true,
}

test('corpsDePilotage : un ticket FERMÉ par la plage l’annonce, la marque porte le commit de FUSION et est la DERNIÈRE ligne', () => {
  const corps = corpsDePilotage(PILOTAGE)
  assert.match(corps, /Ce commit FERME #1736/)
  assert.match(corps, /## Publication fffffffff/)
  assert.ok(corps.includes(`- PR #42 : https://github.com/${DEPOT}/pull/42`), corps)
  assert.equal(corps.trimEnd().split('\n').at(-1), marquePublication(PILOTAGE.fusion))
})

test('corpsDePilotage : un ticket RATTACHÉ le dit, sans promettre de fermeture', () => {
  const corps = corpsDePilotage({ ...PILOTAGE, ferme: false })
  assert.match(corps, /rattaché \(`refs`\)/)
  assert.doesNotMatch(corps, /FERME #1736/)
})

test('corpsDePilotage : fermé par la CI avant le pilotage, et fermé par un AUTRE geste', () => {
  assert.match(corpsDePilotage({ ...PILOTAGE, fermeParCi: true }), /FERMÉ par la CI \(job `fermetures`\)/)
  assert.match(corpsDePilotage({ ...PILOTAGE, fermeAutrement: true }), /déjà FERMÉ par un autre geste/)
})

test('corpsDePilotage : le temps d’ATTENTE de la file est dit COMME TEL, jamais comme du temps machine', () => {
  assert.match(corpsDePilotage(PILOTAGE), /attente de la file : 5\.2 min \(temps d’attente, pas de machine locale\)/)
  assert.doesNotMatch(corpsDePilotage({ ...PILOTAGE, file: { pr: 42 } }), /attente de la file/)
})

test('titreDeCommit : première ligne, coupée AU MOT sous 120 caractères', () => {
  assert.equal(titreDeCommit('un titre\n\ncorps'), 'un titre')
  const titre = titreDeCommit('abcdefgh '.repeat(20).trimEnd())
  assert.ok(titre.length <= 120, titre)
  assert.equal(titre, `${'abcdefgh '.repeat(12)}abcdefgh…`, 'la coupe tombe entre deux mots, jamais dans un mot')
  const tient = `${'mot '.repeat(29)}motx`
  assert.equal(tient.length, 120)
  assert.equal(titreDeCommit(tient), tient, 'un titre de 120 caractères se rend entier')
})

test('sortieDe / refusDeGit : la sortie d’un git en échec, jamais vide', () => {
  // `stderr` VIDE n'est pas nullish : il ne peut pas servir de repli à `??` — `stdout` est lu.
  assert.equal(sortieDe({ disponible: true, valeur: { status: 1, stderr: '', stdout: 'tout sur stdout' } }), 'tout sur stdout')
  // Les deux portent quelque chose : les deux sont dits.
  assert.equal(sortieDe({ disponible: true, valeur: { status: 1, stderr: 'err', stdout: 'out' } }), 'err\nout')
  assert.equal(sortieDe({ disponible: false, raison: 'git absent' }), 'git absent')
  // Rien d'imprimé : `sortieDe` rend '', et `refusDeGit` NOMME le code de sortie.
  assert.equal(sortieDe({ disponible: true, valeur: { status: 1, stderr: '', stdout: '' } }), '')
  assert.match(refusDeGit({ disponible: true, valeur: { status: 1, stderr: '', stdout: '' } }), /status 1/)
  assert.match(refusDeGit({ disponible: true, absent: true }), /status \?/)
})

const etapeBranche = ETAPES.find((e) => e.nom === 'push-branche')

test('push-branche : pousse la TÊTE sur SA branche, par un bail — c’est lui qui déclenche la CI', () => {
  let vus = null
  const ctx = {
    racine: RACINE,
    branche: 'chantier/1776',
    tete: 'ttttttttt',
    journaliser: () => {},
    pousser: (geste) => { vus = geste; return { disponible: true, valeur: { status: 0, stdout: '', stderr: '' } } },
  }
  const vu = etapeBranche.jouer(ctx, journalPush())
  assert.deepEqual(vus, { vers: 'refs/heads/chantier/1776', bail: 'b'.repeat(40) })
  assert.equal(vu.ok, true)
  assert.match(vu.dit, /poussé sur chantier\/1776 — la course de branche juge/)
})

test('#2285 push-branche : écrivain injecté, diagnostic complet après classification', () => {
  const stderr = `${'note pré-push\n'.repeat(60)}cause concrète sans marque de verdict`
  const stdout = 'stdout distinct\nseconde note'
  const commandes = []
  const depot = depotDe(tmpdir(), { spawn: (_git, args) => {
    commandes.push(args)
    return { status: 17, stdout, stderr }
  } })
  const ctx = {
    racine: RACINE,
    branche: 'chantier/1776',
    tete: 'ttttttttt',
    journaliser: () => {},
    pousser: (geste) => pousser(depot, geste),
  }
  const vu = etapeBranche.jouer(ctx, journalPush())
  assert.equal(vu.ok, false)
  assert.match(vu.raison, /push de la branche REFUSÉ/)
  assert.ok(vu.raison.includes(stderr), vu.raison)
  assert.ok(vu.raison.includes(stdout), vu.raison)
  assert.match(vu.raison, /status 17/)
  assert.deepEqual(commandes, [['push', `--force-with-lease=refs/heads/chantier/1776:${'b'.repeat(40)}`, 'origin', 'HEAD:refs/heads/chantier/1776']])
})

test('#2285 rendu : conserve toutes les notes, les deux flux et la distinction des échecs', () => {
  const stderr = `première note\n${'suite\n'.repeat(120)}cause finale`
  const stdout = 'notes stdout'
  const refus = classer({ status: 9, stdout, stderr })
  assert.equal(sortieDe(refus), `${stderr}\n${stdout}`)
  assert.match(refusDeGit(refus), /refus.*status 9/)
  assert.ok(refusDeGit(refus).includes(stderr))
  const tue = classer({ status: null, signal: 'SIGTERM', stdout: 'avant', stderr: '' })
  assert.match(refusDeGit(tue), /interruption.*SIGTERM/)
  const lancement = classer({ status: null, error: new Error('ENOENT'), stdout: '', stderr: '' })
  assert.match(refusDeGit(lancement), /lancement.*ENOENT/)
})

test('#2285 tronc : le fetch conserve le diagnostic classé sans lecture supplémentaire', () => {
  const stderr = `${'note fetch\n'.repeat(65)}cause distante`
  const stdout = 'sortie distante'
  const vu = sousGitFeint([{ si: ['fetch'], status: 23, stdout, stderr }], () => {
    const ctx = contexteDe({ racine: tmpdir(), branche: 'chantier/2285', options: {}, journaliser: () => {}, fdLog: 'ignore' })
    return ctx.tronc()
  })
  assert.equal(vu.disponible, false)
  assert.equal(vu.issue, 'refus')
  assert.equal(vu.raison, stderr)
  assert.deepEqual(vu.diagnostic, { status: 23, stdout, stderr })
})

test('#2285 tronc : fetch muet nonzero refuse avant le SHA, succès avec warning le lit', () => {
  const contexte = () => contexteDe({ racine: tmpdir(), branche: 'chantier/2285', options: {}, journaliser: () => {}, fdLog: 'ignore' })
  const refuse = sousGitFeint([
    { si: ['fetch'], status: 31, stdout: '', stderr: '' },
    { si: [], status: 128, stderr: 'lecture SHA interdite après fetch refusé' },
  ], () => contexte().tronc())
  assert.equal(refuse.disponible, false)
  assert.equal(refuse.issue, 'refus')
  assert.deepEqual(refuse.diagnostic, { status: 31, stdout: '', stderr: '' })
  assert.match(refuse.raison, /status 31/)
  const sha = 'a'.repeat(40)
  const accepte = sousGitFeint([
    { si: ['fetch'], status: 0, stdout: '', stderr: 'warning' },
    { si: ['rev-parse'], status: 0, stdout: `${sha}\n` },
  ], () => contexte().tronc())
  assert.deepEqual(accepte, { disponible: true, sha })
})

test('prDeRest : ouverte, fusionnée (sha de fusion), fermée ; conflit à trois états par `mergeable_state`', () => {
  assert.deepEqual(prDeRest(REST()), { numero: 7, etat: 'ouverte', tete: 'ttttttttt', fusion: null, conflit: false })
  assert.deepEqual(prDeRest(REST({ state: 'closed', merged_at: 'x', merge_commit_sha: 'f'.repeat(40) })).etat, 'fusionnee')
  assert.equal(prDeRest(REST({ state: 'closed', merged_at: 'x', merge_commit_sha: 'f'.repeat(40) })).fusion, 'f'.repeat(40))
  assert.equal(prDeRest(REST({ state: 'closed' })).etat, 'fermee')
  assert.equal(prDeRest(REST({ mergeable_state: 'dirty' })).conflit, true)
  assert.equal(prDeRest(REST({ mergeable_state: 'unknown' })).conflit, null)
  assert.equal(prDeRest(REST({ mergeable_state: undefined })).conflit, null)
  for (const etat of ['clean', 'blocked', 'behind', 'unstable', 'has_hooks']) assert.equal(prDeRest(REST({ mergeable_state: etat })).conflit, false, etat)
})

test('prDeLaBranche / etatDeLaPr : l’OUVERTE d’abord, sinon la FUSIONNÉE de la tête ; une fermée n’est pas la PR', () => {
  const ouverte = prDeRest(REST())
  const fusionnee = prDeRest(REST({ number: 6, state: 'closed', merged_at: 'x', merge_commit_sha: 'f'.repeat(40) }))
  const fermee = prDeRest(REST({ number: 5, state: 'closed' }))
  assert.equal(prDeLaBranche([fusionnee, ouverte], 'ttttttttt'), ouverte)
  assert.equal(prDeLaBranche([fermee, fusionnee], 'ttttttttt'), fusionnee)
  assert.equal(prDeLaBranche([fusionnee], 'autre'), null)
  assert.equal(prDeLaBranche([fermee], 'ttttttttt'), null)
  assert.equal(etatDeLaPr(null, 't'), 'absente')
  assert.equal(etatDeLaPr(fusionnee, 'ttttttttt'), 'fusionnee')
  assert.equal(etatDeLaPr(ouverte, 'autre'), 'tete-changee')
  assert.equal(etatDeLaPr(ouverte, 'ttttttttt'), 'ouverte')
})

test('courseDeFile : la course de la ref d’entrée `gh-readonly-queue/main/pr-<N>-` dont le commit de file a la TÊTE pour parent — jamais celle d’une autre PR, ni d’une entrée antérieure éjectée', () => {
  const parents = { q3: ['m', 'tete'], q2: ['m', 'tete'], q1: ['m', 'ancienne'] }
  const parentsDe = (sha) => (parents[sha] ? { ok: true, parents: parents[sha] } : { ok: false, raison: 'illisible' })
  const courses = [
    { headBranch: 'gh-readonly-queue/main/pr-71-abc', headSha: 'q3', databaseId: 3 },
    { headBranch: 'gh-readonly-queue/main/pr-7-abc', headSha: 'q2', databaseId: 2 },
    { headBranch: 'gh-readonly-queue/main/pr-7-old', headSha: 'q1', databaseId: 1 },
  ]
  assert.equal(courseDeFile(courses, 7, { tete: 'tete', parentsDe }).databaseId, 2)
  assert.equal(courseDeFile(courses, 8, { tete: 'tete', parentsDe }), null)
  assert.equal(courseDeFile(courses.slice(2), 7, { tete: 'tete', parentsDe }), null, 'la course rouge d’une entrée ÉJECTÉE ne juge pas la tête suivante')
  assert.equal(courseDeFile([{ headBranch: 'gh-readonly-queue/main/pr-7-x', headSha: 'q9', databaseId: 9 }], 7, { tete: 'tete', parentsDe }), null, 'parents illisibles : pas la course de la tête')
})

test('titreDePr : aucun mot fermant — la fermeture appartient à `fermetures.yml`', () => {
  assert.equal(titreDePr('chantier/2178'), 'publication chantier/2178')
  assert.deepEqual(numerosCites(titreDePr('chantier/2178')), [])
})

const etapePr = ETAPES.find((e) => e.nom === 'pr')

test('#5103 pr absente : créée, jamais armée — ni demande de fusion, ni lecture de file ou de CI', () => {
  const gestes = []
  let lectures = 0
  const ctx = {
    branche: 'chantier/2178',
    lirePr: () => ({ ok: true, prs: lectures++ === 0 ? [] : [prDeRest(REST())] }),
    ouvrirPr: (p) => { gestes.push(['ouvrir', p.titre]); return { ok: true } },
    demanderFusion: () => assert.fail('pr arme avant le vert de la course de branche'),
    etatFileDePr: () => assert.fail('pr lit la file'),
    coursesCi: () => assert.fail('pr lit la CI'),
  }
  const vu = etapePr.jouer(ctx, journalPush())
  assert.deepEqual(gestes, [['ouvrir', 'publication chantier/2178']])
  assert.deepEqual(vu.detail, { pr: 7 })
})

test('#5103 pr acquise dès que la PR de la tête est ouverte ou fusionnée, armée ou non', () => {
  const avec = (plus = {}) => ({ lirePr: () => ({ ok: true, prs: [prDeRest(REST(plus))] }), etatFileDePr: () => assert.fail('pr lit la file') })
  assert.equal(etapePr.dejaFaite(avec(), journalPush()), true)
  assert.equal(etapePr.dejaFaite(avec({ state: 'closed', merged_at: 'x', merge_commit_sha: 'f'.repeat(40) }), journalPush()), true)
  assert.equal(etapePr.dejaFaite(avec({ head: { sha: 'autre' } }), journalPush()), false)
  assert.equal(etapePr.dejaFaite({ lirePr: () => ({ ok: false, raison: 'x' }) }, journalPush()), false)
})

test('refusDeBranche : une branche qu’aucun filtre `push.branches` de `ci.yml` ne nomme est refusée, filtres nommés', () => {
  assert.equal(refusDeBranche('chantier/2178', ['chantier/**', 'feat/**']), null)
  assert.equal(refusDeBranche('feat/a/b', ['chantier/**', 'feat/**']), null)
  assert.equal(refusDeBranche('claude/x', null), null, 'un `push` sans filtre déclenche toute branche')
  assert.equal(refusDeBranche('claude/x', ['chantier/**', 'feat/**']), 'la branche claude/x ne déclenche pas `ci.yml` (push.branches : chantier/**, feat/**) : aucune course de branche, la file ne l’accepterait pas — publier depuis une branche qu’un de ces filtres nomme')
  assert.match(refusDeBranche('chantier/1', []), /aucun `push`/)
})

test('preflight : une branche hors des filtres `push.branches` est ROUGE avant tout geste ; un `ci.yml` illisible aussi', () => {
  const preflight = ETAPES.find((e) => e.nom === 'preflight')
  const ctxDe = (filtres) => ({
    racine: RACINE,
    branche: 'claude/x',
    get filtresDePush() { if (filtres instanceof Error) throw filtres; return filtres },
    questions: { rebaseEntame: () => null, brancheDe: () => 'claude/x', cheminsSales: () => assert.fail('aucune lecture après le refus') },
  })
  assert.match(preflight.jouer(ctxDe(['chantier/**']), journalVide('claude/x')).raison, /^la branche claude.x ne déclenche pas/)
  assert.equal(preflight.jouer(ctxDe(new Error('ci.yml : filtre illisible')), journalVide('claude/x')).raison, 'ci.yml : filtre illisible')
})

test('preflight #2285 fc1 : fetch refusé conserve le diagnostic et interdit le verdict', () => {
  const preflight = ETAPES.find((e) => e.nom === 'preflight')
  const stderr = `${'note fetch\n'.repeat(50)}fatal: cause tardive fetch\n`
  const stdout = 'stdout fetch distinct\n'
  const vuFetch = classer({ status: 128, stdout, stderr })
  const ctx = {
    racine: RACINE,
    branche: 'chantier/x',
    filtresDePush: ['chantier/**'],
    generators: GENERATORS,
    tronc: () => vuFetch,
    questions: {
      rebaseEntame: () => null,
      brancheDe: () => 'chantier/x',
      cheminsSales: () => [],
      origineDe: () => `https://github.com/${DEPOT}.git`,
      verdictDesFusions: () => assert.fail('aucun verdict après fetch refusé'),
      combienDe: () => assert.fail('aucune lecture après fetch refusé'),
    },
  }
  assert.deepEqual(preflight.jouer(ctx, journalVide('chantier/x')), {
    ok: false,
    raison: `origin non consultable : refus (status 128) — ${stderr}\n${stdout}`,
  })
})

test('preflight #2285 fc1 : fetch et verdict verts poursuivent les lectures', () => {
  const preflight = ETAPES.find((e) => e.nom === 'preflight')
  const appels = []
  const base = 'b'.repeat(40)
  const ctx = {
    racine: RACINE,
    branche: 'chantier/x',
    tete: 'a'.repeat(40),
    filtresDePush: ['chantier/**'],
    generators: GENERATORS,
    tronc: () => { appels.push('fetch'); return { disponible: true } },
    questions: {
      rebaseEntame: () => null,
      brancheDe: () => 'chantier/x',
      cheminsSales: () => [],
      origineDe: () => `https://github.com/${DEPOT}.git`,
      verdictDesFusions: () => { appels.push('verdict'); return { ok: true } },
      combienDe: () => { appels.push('combien'); return 1 },
      attributsDeFusion: () => new Map(),
      baseAuTronc: () => { appels.push('base'); return base },
    },
  }
  const journal = journalVide('chantier/x')
  const vu = preflight.jouer(ctx, journal)
  assert.equal(vu.ok, true)
  assert.deepEqual(vu.detail, { base })
  assert.equal(journal.base, base)
  assert.equal(journal.tete, ctx.tete)
  assert.deepEqual(appels, ['fetch', 'verdict', 'base', 'combien', 'base'])
})

test('preflight : une fusion dont la résolution n’est pas JUGÉE est ROUGE, avec le refus de la porte de publication (#2328)', () => {
  const preflight = ETAPES.find((e) => e.nom === 'preflight')
  const ctx = {
    racine: RACINE,
    branche: 'chantier/x',
    filtresDePush: ['chantier/**'],
    generators: GENERATORS,
    tronc: () => ({ disponible: true }),
    questions: {
      rebaseEntame: () => null,
      brancheDe: () => 'chantier/x',
      cheminsSales: () => [],
      origineDe: () => `https://github.com/${DEPOT}.git`,
      verdictDesFusions: () => ({ ok: false, texte: '⛔ origin/main (base 0123456789 du 2026-10-05T10:00:00+02:00)..HEAD : 1 fusion(s) dont la RÉSOLUTION porte ≥10 lignes changées sous src/ sans juge qui la nomme' }),
      combienDe: () => assert.fail('aucune lecture après le refus'),
    },
  }
  const vu = preflight.jouer(ctx, journalVide('chantier/x'))
  assert.equal(vu.ok, false)
  assert.match(vu.raison, /^⛔ origin\/main \(base 0123456789 du .+\)\.\.HEAD : 1 fusion\(s\) dont la RÉSOLUTION/)
})

test('pilotage : la plage est `fusion^1..fusion^2` (la branche), la marque le commit de FUSION', () => {
  const plages = []
  const poses = []
  const fusion = 'f'.repeat(40)
  const ctx = {
    tete: 'ttttttttt',
    journaliser: () => {},
    tronc: () => ({ disponible: true, sha: fusion }),
    questions: {
      shaDe: (ref) => ({ [`${fusion}^1`]: 'b'.repeat(40), [`${fusion}^2`]: 'a'.repeat(40) })[ref] ?? null,
      commitsDeLaPlage: (plage) => { plages.push(plage); return [{ sha: 'c'.repeat(40), message: 'feat(ops): refs #2178 — x' }] },
    },
    lireTicket: () => ({ ok: true, etat: 'OPEN', corps: [] }),
    commenter: (numero, corps) => { poses.push([numero, corps]); return { ok: true } },
  }
  const journal = { ...journalPush(), etapes: { file: { etat: 'vert', detail: { pr: 7, fusion } } } }
  const vu = ETAPES.find((e) => e.nom === 'pilotage').jouer(ctx, journal)
  assert.equal(vu.ok, true)
  assert.deepEqual(plages, [`${'b'.repeat(40)}..${'a'.repeat(40)}`])
  assert.equal(poses[0][0], '2178')
  assert.equal(poses[0][1].trimEnd().split('\n').at(-1), marquePublication(fusion))
})

test('pilotage : sans commit de fusion au journal, rouge — jamais une plage devinée', () => {
  const vu = ETAPES.find((e) => e.nom === 'pilotage').jouer({ tronc: () => assert.fail('aucune lecture') }, journalPush())
  assert.deepEqual(vu, { ok: false, raison: 'aucun commit de fusion au journal de l’étape `file`' })
})
