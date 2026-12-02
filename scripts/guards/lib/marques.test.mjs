// LES MARQUES D'ORIGINE se dérivent des déclarations (#5509) : `marquesDuTexte` sur des textes fixtures.
import test from 'node:test'
import assert from 'node:assert/strict'
import { marquesDuTexte } from './marques.mjs'

const marques = (texte) => marquesDuTexte(texte, 'src/sonde/marques.ts')

test('un alias indexé par un `declare const S: unique symbol` du fichier est une marque, à toute profondeur', () => {
  assert.deepEqual(marques([
    'declare const S: unique symbol;',
    'export type Directe = string & { readonly [S]: true };',
    'type Profonde = { a: { b: string & { [S]: 1 } } };',
  ].join('\n')), ['Directe', 'Profonde'])
})

test('une interface au membre `[S]` requis est une marque', () => {
  assert.deepEqual(marques('declare const S: unique symbol;\nexport interface Compte { n: number; readonly [S]: true }'), ['Compte'])
})

test('un membre `[S]` OPTIONNEL ne marque pas : un littéral sans lui reste assignable', () => {
  assert.deepEqual(marques('declare const S: unique symbol;\nexport interface Portee<K> { readonly [S]?: K }'), [])
})

test('un symbole employé par `typeof` ou en paramètre de type, sans membre indexé, ne marque pas', () => {
  assert.deepEqual(marques([
    'declare const L: unique symbol;',
    'type Lien = typeof L;',
    'type Choix<V> = V extends typeof L ? 1 : 2;',
    'type Applique = Choix<typeof L>;',
  ].join('\n')), [])
})

test('une classe au membre `[S]` requis, `S` initialisé par `Symbol()`, est une marque', () => {
  assert.deepEqual(marques([
    "const S: unique symbol = Symbol('s');",
    'export class Issue { private readonly [S] = true; private constructor() {} }',
    'export type Repere = { readonly [S]: true };',
  ].join('\n')), ['Issue', 'Repere'])
})

test('un symbole d’EXÉCUTION employé seulement en clé d’objet ou en membre optionnel ne marque rien', () => {
  assert.deepEqual(marques([
    "const R: unique symbol = Symbol('r');",
    'export const issue = { params: { [R]: 1 } };',
    'type Lue = { readonly params?: { readonly [R]?: number } };',
    'class Facultative { [R]?: number }',
  ].join('\n')), [])
})

test('un symbole d’un AUTRE fichier ne marque pas : seule la déclaration du même texte compte', () => {
  assert.deepEqual(marques("import type { S } from './ailleurs';\nexport type Etrangere = string & { readonly [S]: true };"), [])
})
