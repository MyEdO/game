/**
 * `mesurerCanaux` : c'est ce que le champ admet qui décide du canal, jamais son nom. Banc sur schémas FORGÉS : le rendu réel
 * de la carte est gardé par `docs:check`.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { mesurerCanaux } from './canauxMecaniques.mjs'

const op = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('a'), passive: z.array(z.strictObject({ op: z.literal('b') })) }),
  z.strictObject({ op: z.literal('c') }),
])
const declenche = z.strictObject({ trigger: z.string(), flow: z.strictObject({ kind: z.string() }) })
const file = 'faux.json'
const mesurer = (schema) => mesurerCanaux([{ file, schema }])

test('les trois canaux sont relevés au champ qui les porte, avec les clés qu’il admet', () => {
  const [porteur, ...reste] = mesurer(z.array(z.strictObject({
    id: z.string(),
    passive: z.array(op).optional(),
    effects: z.array(declenche).optional(),
    capabilities: z.lazy(() => z.strictObject({ fumbleOn9: z.boolean().optional(), crewedTeam: z.boolean().optional() })).optional(),
  })))
  assert.deepEqual(reste, [])
  assert.deepEqual([porteur.file, porteur.chemin], [file, '[]'])
  assert.deepEqual(Object.entries(porteur.canaux).map(([id, c]) => [id, c.champ]), [['passive', 'passive'], ['effects', 'effects'], ['drapeaux', 'capabilities']])
  assert.deepEqual(porteur.canaux.drapeaux.cles, ['fumbleOn9', 'crewedTeam'])
})

test('un champ au bon NOM qui n’admet pas le canal ne compte pas', () => {
  assert.deepEqual(mesurer(z.array(z.strictObject({
    passive: z.string(),
    effects: z.strictObject({ kind: z.literal('sequence') }),
    combat: z.enum(['melee', 'distance']),
  }))), [])
})

test('un porteur se nomme par son chemin sous l’entrée ; une op n’en est pas un', () => {
  const porteurs = mesurer(z.array(z.strictObject({
    paliers: z.array(z.strictObject({ passive: z.array(op) })),
    ops: z.array(op),
  })))
  assert.deepEqual(porteurs.map((p) => p.chemin), ['[].paliers[]'])
})
