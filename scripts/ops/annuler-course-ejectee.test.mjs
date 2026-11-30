// La course de file d'une PR sortie de file s'annule (#5041). Sans réseau : les courses sont littérales.
//   node --test scripts/ops/annuler-course-ejectee.test.mjs   (chaîné dans `npm run test:ops`)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coursesEnCoursDeLEntree } from './annuler-course-ejectee.mjs'

const course = (databaseId, headBranch, status) => ({ databaseId, headBranch, status })

test('seules les courses NON CONCLUES de l’entrée de file de la PR s’annulent, jamais celles d’une PR au numéro préfixe', () => {
  const courses = [
    course(1, 'gh-readonly-queue/main/pr-5397-ed98dc52c3', 'in_progress'),
    course(2, 'gh-readonly-queue/main/pr-5397-7b463f36af', 'queued'),
    course(3, 'gh-readonly-queue/main/pr-5397-0c60249286', 'completed'),
    course(4, 'gh-readonly-queue/main/pr-53970-ed98dc52c3', 'in_progress'),
    course(5, 'gh-readonly-queue/main/pr-5380-ed98dc52c3', 'in_progress'),
  ]
  assert.deepEqual(coursesEnCoursDeLEntree(courses, 5397).map((c) => c.databaseId), [1, 2])
})
