// Checks requis du sha poussé sur `main` (#2178) : `fermetures.yml` ne ferme aucun ticket tant que
// chacun n'a pas une course TERMINÉE et `success`. Sans réseau : les réponses de l'API sont littérales.
//   node --test scripts/ops/checks-requis.test.mjs   (chaîné dans `npm run test:ops`)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checksDeFile, contextesDeFile, refusDesChecks } from './checks-requis.mjs'
import { SI_DE_COURSE } from '../gates/gatesDeCi.mjs'

const SHA = 'f'.repeat(40)
const vert = (name) => ({ name, status: 'completed', conclusion: 'success' })

test('tous les checks requis VERTS : aucun refus, et un check non requis ne compte pas', () => {
  const checks = [vert('docs'), vert('types'), { name: 'autre', status: 'completed', conclusion: 'failure' }]
  assert.deepEqual(refusDesChecks({ checks, contextes: ['docs', 'types'], sha: SHA }), [])
})

test('un check requis ABSENT refuse et se nomme — le sha n’a été jugé par aucun commit de file', () => {
  assert.deepEqual(refusDesChecks({ checks: [vert('docs')], contextes: ['docs', 'suite'], sha: SHA }), [
    'check requis « suite » ABSENT sur fffffffff : aucun commit de file ne l’a jugé',
  ])
})

test('un check requis EN VOL, ROUGE, ANNULÉ ou SAUTÉ refuse — seul `success` est vert', () => {
  const checks = [
    { name: 'docs', status: 'in_progress', conclusion: null },
    { name: 'types', status: 'completed', conclusion: 'failure', html_url: 'https://x/1' },
    { name: 'suite', status: 'completed', conclusion: 'cancelled' },
    { name: 'migrations', status: 'completed', conclusion: 'skipped' },
  ]
  assert.deepEqual(refusDesChecks({ checks, contextes: ['docs', 'types', 'suite', 'migrations'], sha: SHA }), [
    'check requis « docs » EN VOL (in_progress) sur fffffffff',
    'check requis « types » de conclusion « failure » sur fffffffff — https://x/1',
    'check requis « suite » de conclusion « cancelled » sur fffffffff',
    'check requis « migrations » de conclusion « skipped » sur fffffffff',
  ])
})

test('les contextes attendus sur `main` sont ceux de la course de FILE : le job de la course de branche, sauté en file, n’en est pas', () => {
  const texte = 'on:\n  push:\n  merge_group:\njobs:\n' +
    `  branche:\n    if: ${SI_DE_COURSE.branche}\n    runs-on: x\n` +
    `  docs:\n    if: ${SI_DE_COURSE.file}\n    runs-on: x\n` +
    '  suite:\n    name: suite ${{ matrix.partie }}/${{ strategy.job-total }}\n    runs-on: x\n    strategy:\n      fail-fast: false\n      matrix:\n        partie: [1, 2]\n'
  assert.deepEqual(contextesDeFile({ texte }), ['docs', 'suite 1/2', 'suite 2/2'])
})

/** L'API d'un dépôt dont le sha porte les courses `runs` : chacune a son workflow, son événement et ses jobs. */
const depotDe = (runs) => ([, chemin]) => {
  const url = new URL(chemin, 'https://api')
  const [, workflow] = /workflows\/([^/]+)\/runs$/.exec(url.pathname) ?? []
  const [, id, essai] = /runs\/(\d+)\/attempts\/(\d+)\/jobs$/.exec(url.pathname) ?? []
  if (workflow) {
    const vus = runs.filter((r) => r.workflow === workflow && r.event === url.searchParams.get('event') && url.searchParams.get('head_sha') === SHA)
    return { ok: true, stdout: JSON.stringify({ total_count: vus.length, workflow_runs: vus }) }
  }
  const jobs = runs.find((r) => r.id === Number(id) && r.run_attempt === Number(essai))?.jobs
  return jobs ? { ok: true, stdout: JSON.stringify({ total_count: jobs.length, jobs }) } : { ok: false, raison: `route inattendue : ${chemin}` }
}
const course = (id, sur) => ({
  id, run_attempt: 1, created_at: `2026-12-30T05:0${id}:00Z`, head_sha: SHA, head_branch: 'main', status: 'completed',
  conclusion: 'success', name: 'CI', workflow: 'ci.yml', event: 'merge_group', jobs: [vert('pages')], ...sur,
})

test('#8030 le job homonyme d’un autre workflow, ou d’une autre course de `ci.yml`, ne se lit pas : seule la course de file juge', () => {
  const enVol = [{ name: 'pages', status: 'in_progress', conclusion: null }]
  const appel = depotDe([course(1), course(2, { workflow: 'pages.yml', event: 'push', jobs: enVol }), course(3, { event: 'workflow_dispatch', jobs: enVol })])
  assert.deepEqual(checksDeFile({ sha: SHA, appel }), { ok: true, jobs: [vert('pages')] })
})

test('la dernière course de file juge, à son dernier essai ; sans course de file, aucun job', () => {
  const rouge = [{ name: 'pages', status: 'completed', conclusion: 'failure' }]
  assert.deepEqual(checksDeFile({ sha: SHA, appel: depotDe([course(1), course(2, { run_attempt: 2, jobs: rouge })]) }), { ok: true, jobs: rouge })
  assert.deepEqual(checksDeFile({ sha: SHA, appel: depotDe([]) }), { ok: true, jobs: [] })
})

test('une lecture refusée ou des jobs non exhaustifs se disent, jamais un vert', () => {
  assert.deepEqual(checksDeFile({ sha: SHA, appel: () => ({ ok: false, raison: 'HTTP 502' }) }), { ok: false, raison: 'HTTP 502' })
  const appel = (args) => (args[1].includes('/jobs?') ? { ok: true, stdout: JSON.stringify({ total_count: 2, jobs: [vert('pages')] }) } : depotDe([course(1)])(args))
  assert.deepEqual(checksDeFile({ sha: SHA, appel }), { ok: false, raison: 'jobs non exhaustifs : 1 lus pour 2 annoncés' })
})
