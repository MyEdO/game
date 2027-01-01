// Ce que `exportsEnValeurs.mjs` pose en valeurs. MyEdO/game#5041
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAst } from 'vite'
import { exportsConstants, exportsEnValeurs } from './exportsEnValeurs.mjs'

const constantsDe = (code) => exportsConstants(parseAst(code))

test('une constante, une fonction, une classe et l’export par défaut du module sont constants', () => {
  assert.deepEqual(constantsDe('export const a = 1, { b, c: [d = 2, ...e], ...f } = {}; export function g() {} export class H {} export default 3'), ['a', 'b', 'd', 'e', 'f', 'g', 'H', 'default'])
  assert.deepEqual(constantsDe('const i = 1; function j() {} export { i, j as k, j as "l m" }'), ['i', 'k', 'l m'])
})

test('un `let`, un `var` et l’export d’un autre module se lisent où ils vivent', () => {
  assert.deepEqual(constantsDe('export let a = 1; export var b = 2; let c = 3; export { c }; import { d } from "./d"; export { d }; export { e } from "./e"; export * from "./f"; export * as g from "./g"'), [])
})

test('le module évalué lit ses exports constants en valeurs, un `let` par son accesseur', () => {
  const source = 'export const a = 1; export let b = 1; b = 2'
  const { code } = exportsEnValeurs().transform.call({ parse: parseAst }, source)
  const exports = {}
  for (const nom of ['a', 'b']) Object.defineProperty(exports, nom, { enumerable: true, configurable: true, get: () => nom })
  new Function('__vite_ssr_exports__', code.slice(source.length))(exports)
  assert.deepEqual([Object.getOwnPropertyDescriptor(exports, 'a').value, typeof Object.getOwnPropertyDescriptor(exports, 'b').get], ['a', 'function'])
  assert.equal(exportsEnValeurs().transform.call({ parse: parseAst }, 'export let c = 1'), null)
})
