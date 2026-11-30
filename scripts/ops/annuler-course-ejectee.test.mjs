// La course de file d'une PR sortie de file s'annule (#5041). Sans réseau : les courses sont littérales.
//   node --test scripts/ops/annuler-course-ejectee.test.mjs   (chaîné dans `npm run test:ops`)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coursesEnCoursDeLEntree } from './annuler-course-ejectee.mjs'

const course = (databaseId, headBranch, status, createdAt = '2026-11-30T08:30:13Z') => ({ databaseId, headBranch, status, createdAt })
const SORTIE = '2026-11-30T08:44:32Z'

test('seules les courses NON CONCLUES de l’entrée de file de la PR, nées avant sa sortie, s’annulent ; jamais celles d’une PR au numéro préfixe', () => {
  const courses = [
    course(1, 'gh-readonly-queue/main/pr-5397-ed98dc52c3', 'in_progress'),
    course(2, 'gh-readonly-queue/main/pr-5397-7b463f36af', 'queued'),
    course(3, 'gh-readonly-queue/main/pr-5397-0c60249286', 'completed'),
    course(4, 'gh-readonly-queue/main/pr-53970-ed98dc52c3', 'in_progress'),
    course(5, 'gh-readonly-queue/main/pr-5380-ed98dc52c3', 'in_progress'),
    course(6, 'gh-readonly-queue/main/pr-5397-5e4d0f8804', 'queued', '2026-11-30T08:46:00Z'),
  ]
  assert.deepEqual(coursesEnCoursDeLEntree(courses, 5397, SORTIE).map((c) => c.databaseId), [1, 2], 'la course de la PR ré-enfilée court')
})
