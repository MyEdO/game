// Banc de la fonction `limite` du mod `harnais` (#5573), sous `claude plugin test` : les hooks de test tiennent
// lieu du moteur, servent `session.id`, `session.root` et `process.run` ; le banc lève `turn.complete` comme le
// moteur à la fin d'un tour, de la boucle principale ou d'un sous-agent.
import type { On, TurnCompleteInput } from 'claude-code'
import { expect, test } from 'claude-code/testing'

type Sortie = { exitCode: number; stdout: string; stderr: string }

/** Le monde sous le mod : la session `claude-1` et sa racine, `process.run` qui rend `sortie` pour
 *  `session-limite.mjs` et une panne neutre aux autres scripts du mod ; rend les argv de `session-limite.mjs` et le
 *  journal. */
function monde(on: On, sortie: Sortie = { exitCode: 0, stdout: JSON.stringify({ resultats: [] }), stderr: '' }) {
  const argvs: string[][] = []
  const journal: { text: string; to?: string }[] = []
  on('turn.complete', async (_$, e) => ({ text: e.answer }))
  on('session.id', async () => ({ value: 'claude-1' }))
  on('session.root', async () => ({ value: '/w/.wt-1' }))
  on('process.run', async (_$, e) => {
    if (!e.argv[1]?.endsWith('/scripts/ops/session-limite.mjs')) return { value: { exitCode: 1, stdout: '', stderr: 'hors banc', isStdoutTruncated: false, isStderrTruncated: false } }
    argvs.push([...e.argv])
    return { value: { ...sortie, isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('ui.log', async (_$, e) => {
    journal.push({ text: e.text, to: e.to })
    return { value: undefined } as never
  })
  return { argvs, journal }
}

const FIN_DE_TOUR: TurnCompleteInput = { reason: 'answer', answer: 'Je relis le diff.', durationMs: 1200, isAborted: false, turnId: 't-1' }

test('fin de tour de la boucle principale : `session-limite.mjs --session --racine`, lancé depuis la racine du dépôt', async ($, on) => {
  const vu = monde(on)
  await $.turn.complete(FIN_DE_TOUR)
  expect(vu.argvs.length).toBe(1)
  expect(vu.argvs[0]?.[1]?.endsWith('/../../../scripts/ops/session-limite.mjs')).toBe(true)
  expect(vu.argvs[0]?.slice(2)).toEqual(['--session', 'claude-1', '--racine', '/w/.wt-1'])
  expect(vu.journal).toEqual([{ text: 'harnais, session-limite.mjs : {"resultats":[]}', to: 'debug' }])
})

test('tour mort sur une erreur d’API : même appel, le script lit la coupure au transcript qu’il dérive', async ($, on) => {
  const vu = monde(on)
  await $.turn.complete({ ...FIN_DE_TOUR, reason: 'error', answer: '' })
  expect(vu.argvs.map((a) => a.slice(2))).toEqual([['--session', 'claude-1', '--racine', '/w/.wt-1']])
})

test('fin de tour d’un sous-agent : aucun appel', async ($, on) => {
  const vu = monde(on)
  await $.turn.complete({ ...FIN_DE_TOUR, agentId: 'agent-1' })
  expect(vu.argvs).toEqual([])
})

test('la réponse du tour passe intacte', async ($, on) => {
  monde(on)
  expect((await $.turn.complete(FIN_DE_TOUR)).text).toBe('Je relis le diff.')
})

test('un refus du script va au journal de débogage', async ($, on) => {
  const vu = monde(on, { exitCode: 1, stdout: '', stderr: 'suivi #7 : refus' })
  await $.turn.complete(FIN_DE_TOUR)
  expect(vu.journal).toEqual([{ text: 'harnais, session-limite.mjs : suivi #7 : refus', to: 'debug' }])
})
