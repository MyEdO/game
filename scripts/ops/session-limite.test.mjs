// Banc de l'état « coupée par la limite » (#5573) sur des lignes RÉELLES abrégées des transcripts du poste
// (v2.1.227 sans `quotaLimits`, v2.1.333 avec), et de sa lecture de queue.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { etatDeLimite, lireQueue, pointDeReprise, transcriptDe } from './session-limite.mjs'
import { editer } from './suivi.mjs'
import { lireLeSuivi } from './suiviFichiers.mjs'

const TRAVAIL = { type: 'assistant', timestamp: '2026-12-02T00:50:11.000Z', message: { model: 'claude-opus-5-5', content: [{ type: 'text', text: 'Je relis le diff.' }] } }
const COUPURE_333 = { type: 'assistant', timestamp: '2026-12-02T00:57:27.115Z', message: { model: '<synthetic>', content: [{ type: 'text', text: "You've hit your 5-hour limit · resets 4:40am (Europe/Paris)" }] }, error: 'rate_limit', isApiErrorMessage: true, apiErrorStatus: 429, quotaLimits: { status: 'rejected', resetsAt: 1796182800, rateLimitType: 'five_hour' }, version: '2.1.333' }
const COUPURE_227 = { type: 'assistant', timestamp: '2026-08-13T19:52:55.441Z', message: { model: '<synthetic>', content: [{ type: 'text', text: "You've hit your session limit · resets 10:30pm (Europe/Paris)" }] }, error: 'rate_limit', isApiErrorMessage: true, apiErrorStatus: 429, version: '2.1.227' }
const PROGRAMMEE = { type: 'system', subtype: 'informational', content: 'Usage limit reached · set to continue automatically at 4:40am', timestamp: '2026-12-02T00:57:27.200Z', level: 'notice' }
const LEVEE = { type: 'system', subtype: 'informational', content: 'Usage limit reset · Continuing automatically', timestamp: '2026-12-02T03:40:01.000Z', level: 'notice' }
const NOTIFICATION = { type: 'user', message: { role: 'user', content: '<task-notification>\n<task-id>afb2086960346b563</task-id>' }, origin: { kind: 'task-notification' }, timestamp: '2026-12-02T01:00:00.000Z' }
const REPRISE_AUTO = { type: 'user', isMeta: true, message: { role: 'user', content: 'Your claude.ai usage limit has reset. Continue the task you were working on when the limit was reached; do not repeat work that is already complete.' }, origin: { kind: 'auto-continuation' }, timestamp: '2026-12-02T03:40:01.050Z' }
const HUMAIN = { type: 'user', message: { role: 'user', content: 'Tu peux reprendre' }, origin: { kind: 'human' }, timestamp: '2026-12-02T04:00:00.000Z' }
const AVERTISSEMENT = { type: 'user', isMeta: true, usageLimitNote: 'wrap_up', message: { role: 'user', content: '[Usage limit reached; a short grace allowance remains, then this turn is cut off without warning.]' }, timestamp: '2026-12-01T21:11:28.955Z' }
const FIN_EN_DOUCEUR = { type: 'system', subtype: 'informational', content: 'Usage limit reached · set to continue automatically at 11:40pm', timestamp: '2026-12-01T21:12:11.736Z', level: 'notice' }

test('coupure v2.1.333 : `quotaLimits.resetsAt` donne la reprise, la ligne système dit la relance programmée', () => {
  assert.deepEqual(etatDeLimite([TRAVAIL, COUPURE_333, PROGRAMMEE]), {
    depuis: '2026-12-02T00:57:27.115Z', repriseA: '2026-12-02T03:40:00.000Z', texte: "You've hit your 5-hour limit · resets 4:40am (Europe/Paris)", relanceProgrammee: true,
  })
})

test('coupure v2.1.227 sans `quotaLimits` : reprise inconnue, le texte « resets … » seul en repli', () => {
  assert.deepEqual(etatDeLimite([TRAVAIL, COUPURE_227]), {
    depuis: '2026-08-13T19:52:55.441Z', repriseA: null, texte: "You've hit your session limit · resets 10:30pm (Europe/Paris)", relanceProgrammee: false,
  })
})

test('une notification de tâche ne lève pas la coupure ; la coupure qu’elle relance garde son début', () => {
  const relance = { ...COUPURE_333, timestamp: '2026-12-02T01:05:32.677Z' }
  assert.equal(etatDeLimite([COUPURE_333, PROGRAMMEE, NOTIFICATION, relance]).depuis, '2026-12-02T00:57:27.115Z')
  assert.equal(etatDeLimite([COUPURE_333, NOTIFICATION]).depuis, '2026-12-02T00:57:27.115Z')
})

test('« Usage limit reset » lève la coupure, la reprise automatique ne la repose pas', () => {
  assert.equal(etatDeLimite([COUPURE_333, PROGRAMMEE, LEVEE]), null)
  assert.equal(etatDeLimite([COUPURE_333, PROGRAMMEE, LEVEE, REPRISE_AUTO]), null)
})

test('un message humain ou une réponse hors erreur lève la coupure', () => {
  assert.equal(etatDeLimite([COUPURE_227, HUMAIN]), null)
  assert.equal(etatDeLimite([COUPURE_227, TRAVAIL]), null)
  assert.equal(etatDeLimite([TRAVAIL]), null)
})

test('fin en douceur (avertissement, tour fini, « Usage limit reached · ») : coupée sans erreur d’API', () => {
  assert.deepEqual(etatDeLimite([AVERTISSEMENT, TRAVAIL, FIN_EN_DOUCEUR]), {
    depuis: '2026-12-01T21:11:28.955Z', repriseA: null, texte: 'Usage limit reached · set to continue automatically at 11:40pm', relanceProgrammee: true,
  })
})

test('fin en douceur, à la fin du tour de grâce (hook `Stop`) : l’avertissement coupe déjà, le tour de grâce ne lève rien, un humain lève', () => {
  const attendu = { depuis: '2026-12-01T21:11:28.955Z', repriseA: null, texte: '', relanceProgrammee: false }
  assert.deepEqual(etatDeLimite([TRAVAIL, AVERTISSEMENT, TRAVAIL]), attendu)
  assert.equal(etatDeLimite([AVERTISSEMENT, TRAVAIL, HUMAIN, TRAVAIL]), null)
  assert.equal(etatDeLimite([AVERTISSEMENT, TRAVAIL, FIN_EN_DOUCEUR, LEVEE, TRAVAIL]), null)
})

test('lireQueue : seuls les derniers octets, première ligne tronquée et ligne illisible écartées ; fichier absent → []', (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'limite-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const chemin = join(dossier, 't.jsonl')
  const longue = JSON.stringify({ type: 'user', bourrage: 'x'.repeat(200) })
  writeFileSync(chemin, `${longue}\n${JSON.stringify(COUPURE_227)}\n{illisible\n${JSON.stringify(PROGRAMMEE)}\n`)
  const octets = Buffer.byteLength(`${JSON.stringify(COUPURE_227)}\n{illisible\n${JSON.stringify(PROGRAMMEE)}\n`) + 10
  assert.deepEqual(lireQueue(chemin, octets), [COUPURE_227, PROGRAMMEE])
  assert.deepEqual(lireQueue(join(dossier, 'absent.jsonl')), [])
})

test('transcriptDe : la dernière transition qui en porte un, sinon la dérivation de Claude Code', () => {
  const transitions = [{ seq: 1, transcript: '/a.jsonl' }, { seq: 2, transcript: '/b.jsonl' }, { seq: 3 }]
  assert.equal(transcriptDe({ transitions, worktree: 'C:\\w\\.wt-1', nativeSessionId: 'n', maison: '/m' }), '/b.jsonl')
  assert.equal(transcriptDe({ transitions: [], worktree: 'C:\\w\\.wt-1', nativeSessionId: 'n', maison: '/m/' }), '/m/.claude/projects/C--w--wt-1/n.jsonl')
  assert.equal(transcriptDe({ transitions: [], worktree: 'C:\\w', nativeSessionId: undefined, maison: '/m' }), null)
})

/** La racine d'une session de banc, telle que `$.session.root()` la rend sous win32. */
const RACINE = 'C:\\w\\.wt-1'

/** Écrit sous la `maison` le transcript que Claude Code tient pour la session `session` lancée à `RACINE`. */
function ecrireTranscript(maison, session, lignes) {
  const chemin = join(maison, '.claude', 'projects', 'C--w--wt-1', `${session}.jsonl`)
  mkdirSync(dirname(chemin), { recursive: true })
  writeFileSync(chemin, lignes.map((l) => `${JSON.stringify(l)}\n`).join(''))
}

test('pointDeReprise : heure de coupure, reprise et prochain geste signalés UNE fois au suivi lié, par le geste `signaler` ; le transcript se dérive de la racine et de l’id natif', async (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'limite-suivi-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const maintenant = new Date('2026-12-02T01:00:00.000Z')
  const pose = editer({ numero: 7, dossier, session: 'claude-1', maintenant, mutations: [
    { geste: 'creer', titre: 'Épique' }, { geste: 'ajouter-item', ticket: 41, libelle: 'chantier' }, { geste: 'ajouter-etape', ticket: 41, texte: 'publier le train' },
  ] })
  assert.equal(pose.code, 0, pose.stderr)
  ecrireTranscript(dossier, 'claude-1', [TRAVAIL, COUPURE_333])
  ecrireTranscript(dossier, 'autre', [TRAVAIL, COUPURE_333])
  const attendu = 'coupée par la limite le 2026-12-02T00:57:27.115Z · reprise 2026-12-02T03:40:00.000Z · prochain geste : #41.1 publier le train'
  const appel = (session, racine = RACINE) => pointDeReprise({ session, racine, dossier, maison: dossier, maintenant })
  assert.deepEqual(await appel('claude-1', 'C:\\w\\.wt-2'), [])
  assert.deepEqual(await appel('claude-1'), [{ epique: 7, signale: attendu }])
  assert.deepEqual(await appel('claude-1'), [{ epique: 7, deja: attendu }])
  assert.deepEqual(lireLeSuivi({ dossier, epique: 7 }).suivi.aSignaler.map((x) => x.texte), [attendu])
  assert.deepEqual(await appel('autre'), [])
})

test('pointDeReprise : rien sans coupure au transcript ; le tour de grâce signale avant la coupure', async (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'limite-suivi-'))
  t.after(() => rmSync(dossier, { recursive: true, force: true }))
  const maintenant = new Date('2026-12-01T21:12:00.000Z')
  const pose = editer({ numero: 7, dossier, session: 'claude-1', maintenant, mutations: [
    { geste: 'creer', titre: 'Épique' }, { geste: 'ajouter-item', ticket: 41, libelle: 'chantier' }, { geste: 'ajouter-etape', ticket: 41, texte: 'publier le train' },
  ] })
  assert.equal(pose.code, 0, pose.stderr)
  const appel = () => pointDeReprise({ session: 'claude-1', racine: RACINE, dossier, maison: dossier, maintenant })
  ecrireTranscript(dossier, 'claude-1', [TRAVAIL])
  assert.deepEqual(await appel(), [])
  assert.deepEqual(lireLeSuivi({ dossier, epique: 7 }).suivi.aSignaler, [])
  ecrireTranscript(dossier, 'claude-1', [AVERTISSEMENT, TRAVAIL])
  const attendu = 'coupée par la limite le 2026-12-01T21:11:28.955Z · reprise inconnue · prochain geste : #41.1 publier le train'
  assert.deepEqual(await appel(), [{ epique: 7, signale: attendu }])
})
