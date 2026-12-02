import { test } from 'node:test'
import assert from 'node:assert/strict'
import { etatsAAuteur } from './gen-etats-a-auteur.mjs'

const ops = (...liste) => [{ trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } } }]

test('retient les États hors de combat, ceux qui blessent et ceux dont une pose y mène, chaîne suivie dans l’ordre de la donnée', () => {
  const etats = [
    { id: 'fuite', effects: ops({ op: 'condition', id: { id: 'montee' } }) },
    { id: 'montee', effects: ops({ op: 'condition', id: { id: 'coule' } }) },
    { id: 'coule' },
    { id: 'brule', effects: ops({ op: 'wounds', amount: 1 }) },
    { id: 'tue', effects: ops({ op: 'kill' }) },
    { id: 'gene', effects: ops({ op: 'condition', id: { id: 'lourd' } }) },
    { id: 'lourd' },
    { id: 'ko' },
  ]
  assert.deepEqual(etatsAAuteur(etats, ['ko', 'coule']), ['fuite', 'montee', 'coule', 'brule', 'tue', 'ko'])
})
